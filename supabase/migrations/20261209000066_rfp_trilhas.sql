-- Migração 66 (09/12/2026): a trilha de cada fornecedor no RFP.
-- Cada fornecedor anda no próprio ritmo: um já mandou proposta enquanto outro ainda nem conversou com o cliente.
-- A trilha guarda a data de cada marco (convite, conversa com o cliente, demonstração, proposta e decisão) e a data da
-- última notícia, para o consultor saber sobre quem perguntar ao cliente. O andamento entra pelo que o cliente conta:
-- rfp_registrar_andamento grava o marco com a data em que aconteceu e deixa o registro na linha do tempo do fornecedor.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Marcos do fornecedor
-- ---------------------------------------------------------------------------------------------------------------
alter table public.rfp_participantes
  add column if not exists convite_em date,
  add column if not exists reuniao_em timestamptz,
  add column if not exists proposta_em date,
  add column if not exists resultado_em date,
  add column if not exists noticia_em timestamptz;

-- O que já existe: convite na data de entrada, proposta e resultado na data da situação atual
update public.rfp_participantes set
  convite_em = (created_at at time zone 'America/Sao_Paulo')::date,
  proposta_em = case when proposta_valor is not null or situacao = 'proposta' then (situacao_desde at time zone 'America/Sao_Paulo')::date end,
  resultado_em = case when situacao in ('escolhido', 'nao_escolhido', 'desistiu') then (situacao_desde at time zone 'America/Sao_Paulo')::date end,
  noticia_em = greatest(created_at, situacao_desde)
 where convite_em is null;

alter table public.rfp_participantes
  alter column convite_em set default public.hoje(),
  alter column convite_em set not null,
  alter column noticia_em set default now(),
  alter column noticia_em set not null;

comment on column public.rfp_participantes.convite_em is 'Dia em que o fornecedor entrou no RFP.';
comment on column public.rfp_participantes.reuniao_em is 'Primeira conversa do fornecedor com o cliente.';
comment on column public.rfp_participantes.demonstracao_em is 'Demonstração: no passado foi feita, no futuro está marcada.';
comment on column public.rfp_participantes.proposta_em is 'Dia em que a proposta chegou ao cliente.';
comment on column public.rfp_participantes.resultado_em is 'Dia da decisão: escolhido, não escolhido ou desistiu.';
comment on column public.rfp_participantes.noticia_em is 'Última vez que a Wise soube algo deste fornecedor. Mais de 7 dias: perguntar ao cliente.';

-- Situação em andamento sai das datas (o marco mais recente); finalista, escolhido, não escolhido e desistiu são escolhas.
create or replace function public.rfp_situacao_pelos_marcos(p_situacao text, p_demo timestamptz, p_proposta date) returns text
language sql stable as $$
  select case
    when p_situacao not in ('convidado', 'proposta', 'demonstracao') then p_situacao
    when p_proposta is not null and (p_demo is null or p_demo > now() or p_proposta >= (p_demo at time zone 'America/Sao_Paulo')::date) then 'proposta'
    when p_demo is not null and p_demo <= now() then 'demonstracao'
    else 'convidado' end
$$;

create or replace function public.trg_rfp_participante_antes() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.situacao := public.rfp_situacao_pelos_marcos(new.situacao, new.demonstracao_em, new.proposta_em);
  if tg_op = 'INSERT' then
    new.situacao_desde := now();
  elsif new.situacao is distinct from old.situacao then
    -- Quem registra o andamento informa quando aconteceu; sem isso, vale agora
    if new.situacao_desde is not distinct from old.situacao_desde then new.situacao_desde := now(); end if;
    if new.situacao in ('escolhido', 'nao_escolhido', 'desistiu') then
      if new.resultado_em is not distinct from old.resultado_em then new.resultado_em := public.hoje(); end if;
    else
      new.resultado_em := null;
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Linha do tempo de cada fornecedor: o histórico do pedido aponta para o fornecedor de que fala
-- ---------------------------------------------------------------------------------------------------------------
alter table public.rfp_historico add column if not exists participante_id uuid references public.rfp_participantes(id) on delete cascade;
create index if not exists rfp_historico_participante on public.rfp_historico (participante_id, data desc) where participante_id is not null;
alter table public.rfp_historico drop constraint if exists rfp_historico_tipo_check;
alter table public.rfp_historico add constraint rfp_historico_tipo_check
  check (tipo in ('etapa', 'participante', 'reuniao', 'nota', 'proposta', 'demonstracao', 'noticia'));

-- Registros que já falam de um fornecedor ("X entrou no RFP", "X: Proposta enviada")
update public.rfp_historico h set participante_id = p.id
  from public.rfp_participantes p
 where h.participante_id is null and h.tipo = 'participante' and p.pedido_id = h.pedido_id
   and (h.titulo = p.nome || ' entrou no RFP' or h.titulo like p.nome || ': %');

create or replace function public.trg_rfp_historico_participante() returns trigger language plpgsql as $$
begin
  if new.participante_id is not null and not exists (
       select 1 from public.rfp_participantes p where p.id = new.participante_id and p.pedido_id = new.pedido_id) then
    raise exception 'O fornecedor não faz parte deste RFP.';
  end if;
  return new;
end $$;
drop trigger if exists t_rfp_historico_participante on public.rfp_historico;
create trigger t_rfp_historico_participante before insert or update on public.rfp_historico
  for each row execute function public.trg_rfp_historico_participante();

-- O registro automático de mudança de situação passa a apontar para o fornecedor. Dentro de rfp_registrar_andamento
-- ele não é gravado, porque o andamento já deixa o próprio registro (com a data em que aconteceu e o que o cliente contou).
create or replace function public.trg_rfp_participante_depois() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r public.pedidos_rfp; v_cli text; v_demo boolean;
begin
  select * into r from public.pedidos_rfp where id = new.pedido_id;
  v_cli := coalesce((select nome_fantasia from public.parceiros where id = r.cliente_parceiro_id), r.cliente_nome);
  v_demo := coalesce((select demonstracao from public.parceiros where id = new.parceiro_id), false);
  if tg_op = 'INSERT' then
    insert into public.rfp_historico (pedido_id, participante_id, tipo, titulo, visivel_cliente, autor_id, data)
    values (new.pedido_id, new.id, 'participante', new.nome || ' entrou no RFP', true, auth.uid(),
            -- Convite com data passada (registrado depois) entra na linha do tempo no dia em que aconteceu
            case when new.convite_em < public.hoje() then (new.convite_em + time '12:00') at time zone 'America/Sao_Paulo' else now() end);
    if public._rfp_avisar() and new.parceiro_id is not null and not v_demo then
      perform public.notificar_parceiro(new.parceiro_id, 'rfp_convite', format('Convite para o RFP de %s', v_cli),
        'A Wise Makers incluiu a sua empresa como fornecedora num RFP. Veja o que o cliente precisa e as próximas datas.', '/parceiro/rfp',
        jsonb_build_object('pedido_id', new.pedido_id));
    end if;
  elsif new.situacao is distinct from old.situacao then
    if coalesce(current_setting('wise.rfp_andamento', true), '') <> 'on' then
      insert into public.rfp_historico (pedido_id, participante_id, tipo, titulo, visivel_cliente, autor_id)
      values (new.pedido_id, new.id, 'participante', format('%s: %s', new.nome, public.rfp_situacao_rotulo(new.situacao)), true, auth.uid());
    end if;
    if public._rfp_avisar() and new.parceiro_id is not null and not v_demo then
      perform public.notificar_parceiro(new.parceiro_id, 'rfp_situacao', format('RFP de %s: %s', v_cli, public.rfp_situacao_rotulo(new.situacao)),
        'A sua participação no RFP mudou. Veja os detalhes no portal.', '/parceiro/rfp', jsonb_build_object('pedido_id', new.pedido_id));
    end if;
    if new.situacao = 'escolhido' and r.etapa = 'contratado' then perform public.rfp_proxima_tarefa(new.pedido_id); end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Registrar o andamento de um fornecedor (o que o cliente contou)
-- ---------------------------------------------------------------------------------------------------------------
-- p_marco: reuniao (conversou com o cliente), demonstracao (feita), demonstracao_agendada, proposta (chegou ao cliente),
-- finalista, escolhido, nao_escolhido, desistiu, noticia (outra notícia, sem mudar marco). p_data é quando aconteceu
-- (para a demonstração marcada, quando vai acontecer). Devolve o id do registro na linha do tempo.
create or replace function public.rfp_registrar_andamento(p_participante uuid, p_marco text, p_data timestamptz,
  p_texto text default null, p_visivel_cliente boolean default true, p_valor text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v public.rfp_participantes;
  v_texto text := nullif(btrim(coalesce(p_texto, '')), '');
  v_valor text := nullif(btrim(coalesce(p_valor, '')), '');
  v_dia date := (p_data at time zone 'America/Sao_Paulo')::date;
  v_tit text; v_tipo text; v_quando timestamptz := p_data; v_id uuid;
begin
  select * into v from public.rfp_participantes where id = p_participante;
  if not found then raise exception 'Fornecedor não encontrado no RFP.'; end if;
  if not public.pode_gerir_pedido(v.pedido_id) then
    raise exception 'Só a Gestão e o consultor do pedido registram o andamento.' using errcode = '42501';
  end if;
  if p_marco is null or p_marco not in ('reuniao', 'demonstracao', 'demonstracao_agendada', 'proposta', 'finalista', 'escolhido',
                                       'nao_escolhido', 'desistiu', 'noticia') then
    raise exception 'Escolha o que aconteceu.';
  end if;
  if p_data is null then raise exception 'Diga quando aconteceu.'; end if;
  if p_marco = 'demonstracao_agendada' then
    if p_data <= now() then raise exception 'A demonstração marcada precisa de uma data futura. Se já aconteceu, escolha Demonstração feita.'; end if;
  elsif v_dia > public.hoje() then
    raise exception 'A data do que aconteceu não pode estar no futuro.';
  end if;
  if p_marco = 'noticia' and v_texto is null then raise exception 'Escreva o que o cliente contou.'; end if;
  if v_texto is not null and length(v_texto) > 4000 then raise exception 'O texto passou de 4.000 caracteres.'; end if;

  perform set_config('wise.rfp_andamento', 'on', true);
  case p_marco
    when 'reuniao' then
      update public.rfp_participantes set reuniao_em = p_data, noticia_em = now() where id = v.id;
      v_tit := v.nome || ': conversou com o cliente'; v_tipo := 'reuniao';
    when 'demonstracao' then
      update public.rfp_participantes set demonstracao_em = p_data, noticia_em = now() where id = v.id;
      v_tit := v.nome || ': demonstração feita'; v_tipo := 'demonstracao';
    when 'demonstracao_agendada' then
      update public.rfp_participantes set demonstracao_em = p_data, noticia_em = now() where id = v.id;
      v_tit := format('%s: demonstração marcada para %s', v.nome, to_char(p_data at time zone 'America/Sao_Paulo', 'DD/MM/YYYY "às" HH24:MI'));
      v_tipo := 'demonstracao'; v_quando := now();
    when 'proposta' then
      update public.rfp_participantes set proposta_em = v_dia, proposta_valor = coalesce(v_valor, proposta_valor), noticia_em = now() where id = v.id;
      v_tit := v.nome || ': proposta enviada' || coalesce(' (' || v_valor || ')', ''); v_tipo := 'proposta';
    when 'noticia' then
      update public.rfp_participantes set noticia_em = now() where id = v.id;
      v_tit := v.nome || ': notícia do cliente'; v_tipo := 'noticia';
    else
      update public.rfp_participantes set situacao = p_marco, situacao_desde = p_data, noticia_em = now(),
             resultado_em = case when p_marco in ('escolhido', 'nao_escolhido', 'desistiu') then v_dia end
       where id = v.id;
      v_tit := format('%s: %s', v.nome, public.rfp_situacao_rotulo(p_marco)); v_tipo := 'participante';
  end case;

  insert into public.rfp_historico (pedido_id, participante_id, tipo, titulo, texto, visivel_cliente, data, autor_id)
  values (v.pedido_id, v.id, v_tipo, v_tit, v_texto, coalesce(p_visivel_cliente, true), v_quando, auth.uid())
  returning id into v_id;
  perform set_config('wise.rfp_andamento', '', true);
  return v_id;
end $$;
revoke execute on function public.rfp_registrar_andamento(uuid, text, timestamptz, text, boolean, text) from public, anon;
grant execute on function public.rfp_registrar_andamento(uuid, text, timestamptz, text, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. O portal passa a mostrar a trilha: o cliente vê a de todos os fornecedores, o fornecedor só a própria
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
            'id', p.id, 'nome', p.nome, 'solucao', p.solucao, 'situacao', p.situacao, 'situacao_desde', p.situacao_desde,
            'proposta_valor', p.proposta_valor, 'proposta_resumo', p.proposta_resumo, 'demonstracao_em', p.demonstracao_em,
            'convite_em', p.convite_em, 'reuniao_em', p.reuniao_em, 'proposta_em', p.proposta_em, 'resultado_em', p.resultado_em,
            'empresa', coalesce(pa.nome_fantasia, eg.nome), 'logo_caminho', pa.logo_caminho, 'site', pa.site)
            order by p.ordem, p.created_at)
            from public.rfp_participantes p
            left join public.parceiros pa on pa.id = p.parceiro_id
            left join public.empresas_grupo eg on eg.id = p.empresa_grupo_id
           where p.pedido_id = r.id), '[]'::jsonb),
        'historico', coalesce((
          select jsonb_agg(jsonb_build_object('titulo', h.titulo, 'texto', h.texto, 'tipo', h.tipo, 'data', h.data,
                                              'participante_id', h.participante_id) order by h.data desc)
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
                                    'proposta_valor', p.proposta_valor, 'proposta_resumo', p.proposta_resumo, 'demonstracao_em', p.demonstracao_em,
                                    'convite_em', p.convite_em, 'reuniao_em', p.reuniao_em, 'proposta_em', p.proposta_em,
                                    'resultado_em', p.resultado_em))
        order by (r.etapa in ('contratado', 'cancelado')), p.situacao_desde desc)
        from public.rfp_participantes p join public.pedidos_rfp r on r.id = p.pedido_id
        left join public.parceiros c on c.id = r.cliente_parceiro_id, eu
       where eu.id is not null and p.parceiro_id = eu.id and r.etapa <> 'cancelado'), '[]'::jsonb))
$$;
revoke execute on function public.rfp_do_portal() from public, anon;
grant execute on function public.rfp_do_portal() to authenticated;
