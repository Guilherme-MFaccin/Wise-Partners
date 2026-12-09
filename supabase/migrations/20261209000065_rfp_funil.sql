-- RFP em funil (09/12/2026): o consultor da Wise acompanha cada pedido de RFP de um cliente num quadro por etapa.
-- O cartão é um pedido; os fornecedores que concorrem são os participantes (parceiros da comunidade ou um produto de uma
-- empresa do grupo, como o Tríade OS). Quem vê o quê:
--   * Wise (Gestão e Time do grupo): tudo, inclusive a nota interna de cada participante.
--   * Cliente (usuários da empresa cliente do pedido): o próprio pedido e todos os participantes, sem a nota interna.
--   * Parceiro participante: só a própria participação. Nunca vê os outros participantes nem quantos são.
-- Cliente e parceiro leem só pela função rfp_do_portal(); as tabelas ficam fechadas para eles.
-- O construtor antigo (opções por categoria e página pública por token) continua como estava.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Pedido: etapa do funil, empresa cliente no portal, requisitos e prazo da decisão
-- ---------------------------------------------------------------------------------------------------------------
alter table public.pedidos_rfp
  add column if not exists titulo text check (titulo is null or (length(btrim(titulo)) between 1 and 160 and titulo !~ ('[' || chr(8212) || chr(8211) || ']'))),
  add column if not exists cliente_parceiro_id uuid references public.parceiros(id) on delete set null,
  add column if not exists etapa text not null default 'levantamento'
    check (etapa in ('levantamento', 'convites', 'demonstracoes', 'avaliacao', 'decisao', 'contratado', 'cancelado')),
  add column if not exists etapa_desde timestamptz not null default now(),
  add column if not exists prazo_decisao date,
  add column if not exists requisitos jsonb not null default '[]' check (jsonb_typeof(requisitos) = 'array' and length(requisitos::text) <= 20000),
  add column if not exists investimento text check (investimento is null or length(investimento) <= 500),
  add column if not exists origem_detalhe text check (origem_detalhe is null or length(origem_detalhe) <= 500),
  add column if not exists motivo_cancelamento text check (motivo_cancelamento is null or length(motivo_cancelamento) <= 1000);

comment on column public.pedidos_rfp.requisitos is 'O que o sistema precisa resolver para o cliente: [{titulo, texto}], na ordem de importância.';
comment on column public.pedidos_rfp.cliente_parceiro_id is 'Empresa cliente cadastrada no portal (tipo cliente). Os usuários dela acompanham o pedido.';
create index if not exists pedidos_rfp_etapa on public.pedidos_rfp (etapa, etapa_desde);
create index if not exists pedidos_rfp_cliente on public.pedidos_rfp (cliente_parceiro_id) where cliente_parceiro_id is not null;

-- Time do grupo e Gestão criam e movem os pedidos; só a Gestão apaga
drop policy if exists rfp_criar on public.pedidos_rfp;
drop policy if exists rfp_gerir on public.pedidos_rfp;
drop policy if exists rfp_excluir on public.pedidos_rfp;
-- Quem gere: a Gestão e o consultor dono do pedido. O restante do time interno só acompanha (leitura).
create policy rfp_criar on public.pedidos_rfp for insert to authenticated
  with check (public.is_parcerias() or (public.is_consultor() and consultor_id = auth.uid()));
create policy rfp_gerir on public.pedidos_rfp for update to authenticated
  using (public.pode_gerir_pedido(id))
  with check (public.is_parcerias() or (public.is_consultor() and consultor_id = auth.uid()));
create policy rfp_excluir on public.pedidos_rfp for delete to authenticated using (public.is_parcerias());

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Participantes: quem concorre no pedido
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.rfp_participantes (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos_rfp(id) on delete cascade,
  parceiro_id uuid references public.parceiros(id) on delete cascade,
  empresa_grupo_id uuid references public.empresas_grupo(id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 120),
  solucao text check (solucao is null or length(solucao) <= 1000),
  situacao text not null default 'convidado'
    check (situacao in ('convidado', 'proposta', 'demonstracao', 'finalista', 'escolhido', 'nao_escolhido', 'desistiu')),
  situacao_desde timestamptz not null default now(),
  proposta_valor text check (proposta_valor is null or length(proposta_valor) <= 300),
  proposta_resumo text check (proposta_resumo is null or length(proposta_resumo) <= 4000),
  demonstracao_em timestamptz,
  nota_interna text check (nota_interna is null or length(nota_interna) <= 4000),
  ordem int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(parceiro_id, empresa_grupo_id) = 1),
  check ((nome || coalesce(solucao, '') || coalesce(proposta_valor, '') || coalesce(proposta_resumo, '') || coalesce(nota_interna, ''))
         !~ ('[' || chr(8212) || chr(8211) || ']'))
);
comment on table public.rfp_participantes is 'Fornecedores de um pedido de RFP. Parceiro (parceiro_id) ou produto de empresa do grupo (empresa_grupo_id). O parceiro só vê a própria linha, pela função rfp_do_portal.';
create unique index if not exists rfp_participantes_parceiro on public.rfp_participantes (pedido_id, parceiro_id) where parceiro_id is not null;
create unique index if not exists rfp_participantes_grupo on public.rfp_participantes (pedido_id, empresa_grupo_id) where empresa_grupo_id is not null;
create index if not exists rfp_participantes_do_parceiro on public.rfp_participantes (parceiro_id) where parceiro_id is not null;

alter table public.rfp_participantes enable row level security;
create policy rfpp_ler on public.rfp_participantes for select to authenticated using (public.is_interno_leitura());
create policy rfpp_criar on public.rfp_participantes for insert to authenticated with check (public.pode_gerir_pedido(pedido_id));
create policy rfpp_editar on public.rfp_participantes for update to authenticated
  using (public.pode_gerir_pedido(pedido_id)) with check (public.pode_gerir_pedido(pedido_id));
create policy rfpp_apagar on public.rfp_participantes for delete to authenticated using (public.pode_gerir_pedido(pedido_id));
grant select, insert, update, delete on public.rfp_participantes to authenticated;
revoke all on public.rfp_participantes from anon;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Histórico do pedido: reuniões, notas, propostas e mudanças de etapa. visivel_cliente = o cliente vê no portal.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.rfp_historico (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos_rfp(id) on delete cascade,
  tipo text not null default 'nota' check (tipo in ('etapa', 'participante', 'reuniao', 'nota', 'proposta', 'demonstracao')),
  titulo text not null check (length(btrim(titulo)) between 1 and 200),
  texto text check (texto is null or length(texto) <= 8000),
  visivel_cliente boolean not null default false,
  data timestamptz not null default now(),
  autor_id uuid references public.perfis(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check ((titulo || coalesce(texto, '')) !~ ('[' || chr(8212) || chr(8211) || ']'))
);
create index if not exists rfp_historico_pedido on public.rfp_historico (pedido_id, data desc);
alter table public.rfp_historico enable row level security;
create policy rfph_ler on public.rfp_historico for select to authenticated using (public.is_interno_leitura());
create policy rfph_criar on public.rfp_historico for insert to authenticated with check (public.pode_gerir_pedido(pedido_id) and tipo <> 'etapa');
create policy rfph_editar on public.rfp_historico for update to authenticated
  using (tipo <> 'etapa' and (autor_id = auth.uid() or public.is_parcerias())) with check (public.pode_gerir_pedido(pedido_id));
create policy rfph_apagar on public.rfp_historico for delete to authenticated
  using (tipo <> 'etapa' and (autor_id = auth.uid() or public.is_parcerias()));
grant select, insert, update, delete on public.rfp_historico to authenticated;
revoke all on public.rfp_historico from anon;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Tarefas do consultor: uma por etapa, fechada quando o pedido anda
-- ---------------------------------------------------------------------------------------------------------------
alter table public.tarefas add column if not exists pedido_rfp_id uuid references public.pedidos_rfp(id) on delete cascade;
create index if not exists tarefas_pedido_rfp on public.tarefas (pedido_rfp_id) where pedido_rfp_id is not null;

create or replace function public.rfp_etapa_rotulo(p text) returns text language sql immutable as $$
  select case p when 'levantamento' then 'Levantamento' when 'convites' then 'Convites' when 'demonstracoes' then 'Demonstrações'
                when 'avaliacao' then 'Avaliação' when 'decisao' then 'Decisão' when 'contratado' then 'Contratado'
                when 'cancelado' then 'Cancelado' else p end
$$;

create or replace function public.rfp_situacao_rotulo(p text) returns text language sql immutable as $$
  select case p when 'convidado' then 'Convidado' when 'proposta' then 'Proposta enviada' when 'demonstracao' then 'Demonstração'
                when 'finalista' then 'Finalista' when 'escolhido' then 'Escolhido' when 'nao_escolhido' then 'Não escolhido'
                when 'desistiu' then 'Desistiu' else p end
$$;

create or replace function public.rfp_proxima_tarefa(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  r public.pedidos_rfp;
  v_cli text; v_hoje date := public.hoje();
  v_titulo text; v_desc text; v_prazo date; v_grupo text := 'responder'; v_prio text := 'normal';
  v_chave text; v_id uuid; v_escolhido record;
begin
  select * into r from public.pedidos_rfp where id = p_id;
  if not found then return null; end if;
  v_cli := coalesce((select nome_fantasia from public.parceiros where id = r.cliente_parceiro_id), r.cliente_nome);

  case r.etapa
    when 'levantamento' then
      v_titulo := format('Levantar os requisitos do RFP de %s', v_cli);
      v_desc := 'Registre com o cliente o que o sistema precisa resolver, quem decide, o investimento e a data da decisão.';
      v_prazo := public.dia_util_mais(v_hoje, 2); v_prio := 'alta';
    when 'convites' then
      v_titulo := format('Convidar os fornecedores do RFP de %s', v_cli);
      v_desc := 'Mande a cada fornecedor os requisitos e a data da proposta. Cada um fala só da própria participação.';
      v_prazo := public.dia_util_mais(v_hoje, 2); v_prio := 'alta';
    when 'demonstracoes' then
      v_titulo := format('Agendar as demonstrações do RFP de %s', v_cli);
      v_desc := 'Marque uma demonstração de cada fornecedor com o cliente e registre a data no participante.';
      v_prazo := public.dia_util_mais(v_hoje, 3);
    when 'avaliacao' then
      v_titulo := format('Consolidar a avaliação do RFP de %s', v_cli);
      v_desc := 'Compare propostas e demonstrações com os requisitos e leve a comparação ao cliente.';
      v_prazo := public.dia_util_mais(v_hoje, 3); v_prio := 'alta';
    when 'decisao' then
      v_titulo := format('Apoiar a decisão de %s no RFP', v_cli);
      v_desc := 'Confirme com o cliente a data da decisão, tire as dúvidas finais e registre o escolhido.';
      v_prazo := coalesce(greatest(r.prazo_decisao, v_hoje), public.dia_util_mais(v_hoje, 3)); v_grupo := 'acompanhar'; v_prio := 'alta';
    when 'contratado' then
      select p.parceiro_id, coalesce(pa.nome_fantasia, p.nome) nome into v_escolhido
        from public.rfp_participantes p left join public.parceiros pa on pa.id = p.parceiro_id
       where p.pedido_id = p_id and p.situacao = 'escolhido' order by p.situacao_desde desc limit 1;
      if v_escolhido.parceiro_id is null then
        update public.tarefas set status = 'feito', resolvida_pela_regra = true
         where pedido_rfp_id = p_id and tipo = 'rfp' and status not in ('feito', 'cancelada');
        return null;
      end if;
      v_titulo := format('Registrar a venda de %s para %s em Para os parceiros', v_escolhido.nome, v_cli);
      v_desc := 'O cliente escolheu um parceiro no RFP. Registre a oportunidade em Oportunidades, Para os parceiros, para acompanhar a implantação e a comissão.';
      v_prazo := public.dia_util_mais(v_hoje, 2);
    else
      update public.tarefas set status = 'feito', resolvida_pela_regra = true
       where pedido_rfp_id = p_id and tipo = 'rfp' and status not in ('feito', 'cancelada');
      return null;
  end case;

  v_chave := format('rfp:%s:%s', p_id, r.etapa);
  select id into v_id from public.tarefas where pedido_rfp_id = p_id and chave_regra = v_chave and status not in ('feito', 'cancelada') limit 1;
  if v_id is not null then
    update public.tarefas set responsavel_id = r.consultor_id where id = v_id and responsavel_id is distinct from r.consultor_id;
    return v_id;
  end if;
  update public.tarefas set status = 'feito', resolvida_pela_regra = true
   where pedido_rfp_id = p_id and tipo = 'rfp' and status not in ('feito', 'cancelada');
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo,
                              chave_regra, link, etiquetas, inicio, prazo, pedido_rfp_id)
  values (left(v_titulo, 200), v_desc, 'a_fazer', v_prio, r.consultor_id, null, r.cliente_parceiro_id, 'manual', 'rfp', v_grupo,
          v_chave, '/app/rfp/' || p_id, array['RFP'], least(v_hoje, v_prazo), v_prazo, p_id)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.rfp_proxima_tarefa(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Gatilhos: data da etapa, histórico, tarefa e avisos
--    Avisos: o cliente recebe a mudança de etapa; cada parceiro recebe o convite e a mudança da própria situação,
--    sem nome nem número dos outros. "set local wise.rfp_sem_aviso = 'on'" grava sem avisar (cargas de dados).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public._rfp_avisar() returns boolean language sql stable as $$
  select coalesce(current_setting('wise.rfp_sem_aviso', true), '') <> 'on'
$$;

create or replace function public.trg_pedido_rfp_antes() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' or new.etapa is distinct from old.etapa then new.etapa_desde := now(); end if;
  if new.etapa = 'cancelado' and coalesce(btrim(new.motivo_cancelamento), '') = '' then
    raise exception 'Diga por que o RFP foi cancelado.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists t_pedido_rfp_antes on public.pedidos_rfp;
create trigger t_pedido_rfp_antes before insert or update on public.pedidos_rfp for each row execute function public.trg_pedido_rfp_antes();

create or replace function public.trg_pedido_rfp_depois() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_cli text; v_tit text; r record;
begin
  v_cli := coalesce((select nome_fantasia from public.parceiros where id = new.cliente_parceiro_id), new.cliente_nome);
  v_tit := coalesce(new.titulo, 'RFP de ' || v_cli);
  if tg_op = 'INSERT' then
    insert into public.rfp_historico (pedido_id, tipo, titulo, visivel_cliente, autor_id)
    values (new.id, 'etapa', 'Pedido aberto em ' || public.rfp_etapa_rotulo(new.etapa), true, auth.uid());
    perform public.rfp_proxima_tarefa(new.id);
    return new;
  end if;
  if new.etapa is distinct from old.etapa then
    insert into public.rfp_historico (pedido_id, tipo, titulo, texto, visivel_cliente, autor_id)
    values (new.id, 'etapa', format('Etapa: %s para %s', public.rfp_etapa_rotulo(old.etapa), public.rfp_etapa_rotulo(new.etapa)),
            case when new.etapa = 'cancelado' then new.motivo_cancelamento end, true, auth.uid());
    -- contratado: quem não foi escolhido nem desistiu passa a não escolhido
    if new.etapa = 'contratado' then
      update public.rfp_participantes set situacao = 'nao_escolhido'
       where pedido_id = new.id and situacao not in ('escolhido', 'desistiu', 'nao_escolhido');
    end if;
    if public._rfp_avisar() and new.cliente_parceiro_id is not null
       and not coalesce((select demonstracao from public.parceiros where id = new.cliente_parceiro_id), false) then
      perform public.notificar_parceiro(new.cliente_parceiro_id, 'rfp_etapa', format('%s: %s', v_tit, public.rfp_etapa_rotulo(new.etapa)),
        'O seu pedido de RFP mudou de etapa. Veja os fornecedores e o próximo passo no portal.', '/parceiro/rfp', jsonb_build_object('pedido_id', new.id));
    end if;
  end if;
  if (new.etapa, new.consultor_id, new.prazo_decisao, new.cliente_parceiro_id) is distinct from (old.etapa, old.consultor_id, old.prazo_decisao, old.cliente_parceiro_id) then
    perform public.rfp_proxima_tarefa(new.id);
  end if;
  return new;
end $$;
drop trigger if exists t_pedido_rfp_depois on public.pedidos_rfp;
create trigger t_pedido_rfp_depois after insert or update on public.pedidos_rfp for each row execute function public.trg_pedido_rfp_depois();

create or replace function public.trg_rfp_participante_antes() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' or new.situacao is distinct from old.situacao then new.situacao_desde := now(); end if;
  return new;
end $$;
drop trigger if exists t_rfp_participante_antes on public.rfp_participantes;
create trigger t_rfp_participante_antes before insert or update on public.rfp_participantes for each row execute function public.trg_rfp_participante_antes();

create or replace function public.trg_rfp_participante_depois() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r public.pedidos_rfp; v_cli text; v_demo boolean;
begin
  select * into r from public.pedidos_rfp where id = new.pedido_id;
  v_cli := coalesce((select nome_fantasia from public.parceiros where id = r.cliente_parceiro_id), r.cliente_nome);
  v_demo := coalesce((select demonstracao from public.parceiros where id = new.parceiro_id), false);
  if tg_op = 'INSERT' then
    insert into public.rfp_historico (pedido_id, tipo, titulo, visivel_cliente, autor_id)
    values (new.pedido_id, 'participante', new.nome || ' entrou no RFP', true, auth.uid());
    if public._rfp_avisar() and new.parceiro_id is not null and not v_demo then
      perform public.notificar_parceiro(new.parceiro_id, 'rfp_convite', format('Convite para o RFP de %s', v_cli),
        'A Wise Makers incluiu a sua empresa como fornecedora num RFP. Veja o que o cliente precisa e as próximas datas.', '/parceiro/rfp',
        jsonb_build_object('pedido_id', new.pedido_id));
    end if;
  elsif new.situacao is distinct from old.situacao then
    insert into public.rfp_historico (pedido_id, tipo, titulo, visivel_cliente, autor_id)
    values (new.pedido_id, 'participante', format('%s: %s', new.nome, public.rfp_situacao_rotulo(new.situacao)), true, auth.uid());
    if public._rfp_avisar() and new.parceiro_id is not null and not v_demo then
      perform public.notificar_parceiro(new.parceiro_id, 'rfp_situacao', format('RFP de %s: %s', v_cli, public.rfp_situacao_rotulo(new.situacao)),
        'A sua participação no RFP mudou. Veja os detalhes no portal.', '/parceiro/rfp', jsonb_build_object('pedido_id', new.pedido_id));
    end if;
    if new.situacao = 'escolhido' and r.etapa = 'contratado' then perform public.rfp_proxima_tarefa(new.pedido_id); end if;
  end if;
  return new;
end $$;
drop trigger if exists t_rfp_participante_depois on public.rfp_participantes;
create trigger t_rfp_participante_depois after insert or update on public.rfp_participantes for each row execute function public.trg_rfp_participante_depois();

-- ---------------------------------------------------------------------------------------------------------------
-- 6. O que a empresa logada vê: como cliente (o pedido inteiro) e como fornecedora (só a própria participação)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.rfp_do_portal() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select public.parceiro_atual() id)
  select jsonb_build_object(
    'como_cliente', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'titulo', coalesce(r.titulo, 'RFP de ' || r.cliente_nome), 'necessidade', r.necessidade, 'etapa', r.etapa,
        'etapa_desde', r.etapa_desde, 'prazo_decisao', r.prazo_decisao, 'requisitos', r.requisitos, 'investimento', r.investimento,
        'consultor', (select jsonb_build_object('nome', pf.nome, 'email', pf.email) from public.perfis pf where pf.id = r.consultor_id),
        'participantes', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', p.id, 'nome', p.nome, 'solucao', p.solucao, 'situacao', p.situacao, 'proposta_valor', p.proposta_valor,
            'proposta_resumo', p.proposta_resumo, 'demonstracao_em', p.demonstracao_em,
            'empresa', coalesce(pa.nome_fantasia, eg.nome), 'logo_caminho', pa.logo_caminho, 'site', pa.site)
            order by p.ordem, p.created_at)
            from public.rfp_participantes p
            left join public.parceiros pa on pa.id = p.parceiro_id
            left join public.empresas_grupo eg on eg.id = p.empresa_grupo_id
           where p.pedido_id = r.id), '[]'::jsonb),
        'historico', coalesce((
          select jsonb_agg(jsonb_build_object('titulo', h.titulo, 'texto', h.texto, 'tipo', h.tipo, 'data', h.data) order by h.data desc)
            from public.rfp_historico h where h.pedido_id = r.id and h.visivel_cliente), '[]'::jsonb))
        order by (r.etapa in ('contratado', 'cancelado')), r.etapa_desde desc)
        from public.pedidos_rfp r, eu where eu.id is not null and r.cliente_parceiro_id = eu.id), '[]'::jsonb),
    'como_fornecedor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'participante_id', p.id, 'cliente', coalesce(c.nome_fantasia, r.cliente_nome), 'cliente_logo', c.logo_caminho,
        'titulo', coalesce(r.titulo, 'RFP de ' || r.cliente_nome), 'necessidade', r.necessidade, 'requisitos', r.requisitos,
        'etapa', r.etapa, 'prazo_decisao', r.prazo_decisao,
        'consultor', (select jsonb_build_object('nome', pf.nome, 'email', pf.email) from public.perfis pf where pf.id = r.consultor_id),
        'minha', jsonb_build_object('nome', p.nome, 'solucao', p.solucao, 'situacao', p.situacao, 'situacao_desde', p.situacao_desde,
                                    'proposta_valor', p.proposta_valor, 'proposta_resumo', p.proposta_resumo, 'demonstracao_em', p.demonstracao_em))
        order by (r.etapa in ('contratado', 'cancelado')), p.situacao_desde desc)
        from public.rfp_participantes p join public.pedidos_rfp r on r.id = p.pedido_id
        left join public.parceiros c on c.id = r.cliente_parceiro_id, eu
       where eu.id is not null and p.parceiro_id = eu.id and r.etapa <> 'cancelado'), '[]'::jsonb))
$$;
revoke execute on function public.rfp_do_portal() from public, anon;
grant execute on function public.rfp_do_portal() to authenticated;

-- Para o menu: a empresa logada tem algum RFP (como cliente ou como fornecedora)?
create or replace function public.rfp_tem_portal() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pedidos_rfp r where r.cliente_parceiro_id = public.parceiro_atual())
      or exists (select 1 from public.rfp_participantes p join public.pedidos_rfp r on r.id = p.pedido_id
                  where p.parceiro_id = public.parceiro_atual() and r.etapa <> 'cancelado')
$$;
revoke execute on function public.rfp_tem_portal() from public, anon;
grant execute on function public.rfp_tem_portal() to authenticated;

-- RFPs de uma empresa, para a ficha (Wise): como cliente e como participante
create or replace function public.rfp_da_empresa(p_parceiro uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_interno_leitura() then '[]'::jsonb else coalesce((
    select jsonb_agg(x order by x->>'etapa_desde' desc) from (
      select jsonb_build_object('id', r.id, 'titulo', coalesce(r.titulo, 'RFP de ' || r.cliente_nome), 'etapa', r.etapa,
                                'etapa_desde', r.etapa_desde, 'papel', 'cliente', 'situacao', null) x
        from public.pedidos_rfp r where r.cliente_parceiro_id = p_parceiro
      union all
      select jsonb_build_object('id', r.id, 'titulo', coalesce(r.titulo, 'RFP de ' || r.cliente_nome), 'etapa', r.etapa,
                                'etapa_desde', r.etapa_desde, 'papel', 'fornecedor', 'situacao', p.situacao)
        from public.rfp_participantes p join public.pedidos_rfp r on r.id = p.pedido_id where p.parceiro_id = p_parceiro
    ) s), '[]'::jsonb) end
$$;
revoke execute on function public.rfp_da_empresa(uuid) from public, anon;
grant execute on function public.rfp_da_empresa(uuid) to authenticated;
