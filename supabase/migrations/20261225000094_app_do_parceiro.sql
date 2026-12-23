-- Migração 94: a área do parceiro como aplicativo (Início, Clientes, Ganhos).
-- O banco entrega as telas prontas: saldo, lista única de clientes, linha do tempo e extrato de comissões.
-- Privacidade: quem se cadastrou pelo link e não autorizou mostrar o andamento aparece só com o nome e a data. Antes a etapa
-- continuava visível pela tabela de indicações; agora a regra vale também na leitura direta.

create or replace function public.cadastro_mostra_andamento(p_cadastro uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(c.autoriza_parceiro, false) from public.cadastros_cliente c where c.id = p_cadastro), true)
$$;

drop policy if exists ind_ler on public.indicacoes;
create policy ind_ler on public.indicacoes for select to authenticated
  using (public.is_interno() or (parceiro_id = public.parceiro_atual() and public.cadastro_mostra_andamento(cadastro_id)));

-- A comissão liberada ou paga é do parceiro e aparece sempre; antes disso, o estado dela contaria o andamento do cliente
drop policy if exists com_parceiro on public.comissoes;
create policy com_parceiro on public.comissoes for select to authenticated
  using (beneficiario = 'parceiro' and parceiro_id = public.parceiro_atual()
         and (estado in ('a_pagar', 'nf_recebida', 'paga') or exists (select 1 from public.indicacoes i where i.id = indicacao_id)));

-- Quanto uma indicação para a Wise pode render, pela tabela de preços publicada e pelos percentuais em vigor
create or replace function public._tabela_comissao()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'projeto_1_mes', round(c.preco_mes1 * e.pct_parceiro_pontual / 100, 2),
    'projeto_2_meses', round(c.preco_mes2 * e.pct_parceiro_pontual / 100, 2),
    'continuo', round(c.preco_continuidade * e.pct_parceiro / 100, 2),
    'continuo_semanal', round(c.preco_continuidade_semanal * e.pct_parceiro / 100, 2),
    'pct_projeto', e.pct_parceiro_pontual, 'pct_continuo', e.pct_parceiro)
  from public.config_landing_cliente c, public.empresas_grupo e where c.id = 1 and e.codigo = 'wise'
$$;

-- A carteira do parceiro: quem ele indicou, quem a Wise apresentou e quem chegou pelo link, sem repetir
create or replace function public._carteira_parceiro(p_parceiro uuid)
returns table (
  id uuid, tipo text, cliente text, destino text, destino_codigo text, sentido text, pelo_link boolean, visivel boolean,
  etapa text, cadastro_situacao text, situacao text, indicado_em date, contato_em date, reuniao_em date, diagnostico_em date,
  proposta_em date, fechado_em date, etapa_desde timestamptz, ultima_em timestamptz, protecao_ate date, retomar_em date,
  comissao_valor numeric, comissao_estado text, comissao_pct numeric, comissao_base text, estimativa boolean,
  aguarda_wise boolean, precisa boolean)
language sql stable security definer set search_path = public as $$
  with regras as (
    select p.tipo_parceria, public.config_int('sla_atualizacao_dias', 15) dias from public.parceiros p where p.id = p_parceiro
  ), ind as (
    select i.*, c.razao_social, e.nome destino_nome, e.codigo, public.cadastro_mostra_andamento(i.cadastro_id) ver,
           case when i.etapa = 'fechada' then 'fechado' when i.etapa = 'perdida' then 'encerrado' else 'andamento' end sit
      from public.indicacoes i join public.clientes c on c.id = i.cliente_id join public.empresas_grupo e on e.id = i.empresa_grupo_id
     where i.parceiro_id = p_parceiro
  ), com as (
    select k.indicacao_id,
           sum(k.valor) filter (where k.estado <> 'cancelada') valor,
           sum(k.valor) filter (where k.estado in ('a_pagar', 'nf_recebida', 'paga')) valor_liberado,
           case when bool_or(k.estado = 'a_pagar') then 'a_pagar' when bool_or(k.estado = 'nf_recebida') then 'nf_recebida'
                when bool_or(k.estado = 'aguardando_compensacao') then 'aguardando_compensacao'
                when bool_or(k.estado = 'paga') then 'paga' when bool_or(k.estado = 'aguardando_fechamento') then 'aguardando_fechamento'
                else 'cancelada' end estado,
           min(k.percentual) filter (where k.estado <> 'cancelada') pct,
           (array_agg(k.base_descricao order by k.created_at))[1] base
      from public.comissoes k where k.parceiro_id = p_parceiro and k.beneficiario = 'parceiro' group by k.indicacao_id
  )
  select i.id, 'indicacao', i.razao_social, i.destino_nome, i.codigo, i.sentido, i.cadastro_id is not null, i.ver,
         case when i.ver then i.etapa end, null::text,
         case when i.ver then i.sit else 'andamento' end,
         i.data,
         case when i.ver then (i.primeiro_contato_em at time zone 'America/Sao_Paulo')::date end,
         case when i.ver then i.data_reuniao end,
         case when i.ver then (select (min(h.created_at) at time zone 'America/Sao_Paulo')::date from public.historico h
                                where h.tabela = 'indicacoes' and h.registro_id = i.id and h.campo = 'etapa' and h.valor_novo in ('dados', 'plano')) end,
         case when i.ver then (select (min(h.created_at) at time zone 'America/Sao_Paulo')::date from public.historico h
                                where h.tabela = 'indicacoes' and h.registro_id = i.id and h.campo = 'etapa' and h.valor_novo in ('proposta', 'negociacao')) end,
         case when i.ver then i.data_fechamento end,
         case when i.ver then i.etapa_desde end,
         case when i.ver then greatest(i.ultima_atualizacao, i.parceiro_atualizou_em) else i.created_at end,
         case when i.sentido = 'parceiro_para_grupo' and not i.protecao_expirada and i.sit = 'andamento' then i.protecao_ate end,
         case when i.ver then i.nutricao_ate end,
         case when i.sentido <> 'parceiro_para_grupo' then null when i.ver then k.valor else k.valor_liberado end,
         case when i.sentido <> 'parceiro_para_grupo' then null when i.ver then k.estado
              when k.estado in ('a_pagar', 'nf_recebida', 'paga') then k.estado end,
         case when i.sentido = 'parceiro_para_grupo' and i.ver then k.pct end,
         case when i.sentido = 'parceiro_para_grupo' and i.ver then k.base end,
         i.ver and i.sentido = 'parceiro_para_grupo' and i.codigo = 'wise' and i.sit = 'andamento' and i.etapa <> 'nutricao'
           and r.tipo_parceria = 'comercial' and k.valor is null and k.estado = 'aguardando_fechamento',
         i.atualizacao_pendente is not null,
         i.sentido = 'grupo_para_parceiro' and i.sit = 'andamento' and i.atualizacao_pendente is null
           and (i.parceiro_atualizou_em is null or i.parceiro_atualizou_em < now() - make_interval(days => r.dias))
    from ind i cross join regras r left join com k on k.indicacao_id = i.id
  union all
  -- Cadastro pelo link que ainda não virou uma conversa de venda
  select c.id, 'cadastro', coalesce(nullif(btrim(c.empresa), ''), c.nome), 'Wise Makers', 'wise', 'parceiro_para_grupo', true, coalesce(c.autoriza_parceiro, false),
         null,
         case when not coalesce(c.autoriza_parceiro, false) then null
              when exists (select 1 from public.planos_empresa pl where pl.cadastro_id = c.id) then 'plano_gerado'
              when c.formulario_concluido_em is not null then 'concluido'
              when c.iniciado_em is not null then 'em_andamento' else 'cadastrado' end,
         'andamento', (c.created_at at time zone 'America/Sao_Paulo')::date, null, null,
         case when c.autoriza_parceiro then (c.formulario_concluido_em at time zone 'America/Sao_Paulo')::date end,
         null, null, null, case when c.autoriza_parceiro then coalesce(c.ultima_atividade_em, c.created_at) else c.created_at end,
         null, null, null, null, null, null, false, false, false
    from public.cadastros_cliente c
   where c.parceiro_id = p_parceiro and c.caminho in ('solo', 'lead') and c.status <> 'descartado'
     and not exists (select 1 from public.indicacoes i where i.cadastro_id = c.id)
$$;

-- Clientes: a lista única, com o que pede uma ação primeiro e depois o mais recente
create or replace function public.parceiro_clientes()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.parceiro_atual();
begin
  if v is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'clientes', coalesce((select jsonb_agg(to_jsonb(c) order by c.precisa desc, c.ultima_em desc, c.cliente) from public._carteira_parceiro(v) c), '[]'::jsonb),
    'tabela', public._tabela_comissao());
end $$;

-- Quem atende o parceiro na Wise: nome, foto e WhatsApp de trabalho
create or replace function public._contato_wise(p_parceiro uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nome', f.nome, 'email', f.email, 'telefone', nullif(public.somente_digitos(f.telefone), ''), 'foto', f.foto_caminho)
    from public.parceiros p join public.perfis f on f.id = p.responsavel_id and f.ativo where p.id = p_parceiro
$$;

create or replace function public.parceiro_cliente(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v uuid := public.parceiro_atual();
  c record;
begin
  if v is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into c from public._carteira_parceiro(v) x where x.id = p_id;
  -- O aviso e os links antigos podem levar o cadastro que já virou indicação
  if c.id is null then
    select x.* into c from public._carteira_parceiro(v) x join public.indicacoes i on i.id = x.id where i.cadastro_id = p_id;
  end if;
  if c.id is null then return null; end if;
  return to_jsonb(c) || jsonb_build_object(
    'contato', public._contato_wise(v),
    'tabela', public._tabela_comissao(),
    'valor_base', case when c.sentido = 'grupo_para_parceiro' then (select i.valor_base from public.indicacoes i where i.id = c.id) end,
    'necessidade', (select i.necessidade from public.indicacoes i where i.id = c.id and c.visivel));
end $$;

-- O extrato de comissões e o saldo
create or replace function public._ganhos_parceiro(p_parceiro uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  with k as (
    select k.*, public.cadastro_mostra_andamento(i.cadastro_id) ver from public.comissoes k join public.indicacoes i on i.id = k.indicacao_id
     where k.parceiro_id = p_parceiro and k.beneficiario = 'parceiro'
  ), aberto as (
    select count(*) n from public._carteira_parceiro(p_parceiro) c where c.estimativa
  ), t as (select public._tabela_comissao() j)
  select jsonb_build_object(
    'liberado', coalesce(sum(k.valor) filter (where k.estado in ('a_pagar', 'nf_recebida')), 0),
    'falta_nota', coalesce(sum(k.valor) filter (where k.estado = 'a_pagar'), 0),
    'aguardando', coalesce(sum(k.valor) filter (where k.estado = 'aguardando_compensacao' and k.ver), 0),
    'a_receber', coalesce(sum(k.valor) filter (where k.estado in ('a_pagar', 'nf_recebida') or (k.estado = 'aguardando_compensacao' and k.ver)), 0),
    'recebido', coalesce(sum(k.valor) filter (where k.estado = 'paga'), 0),
    'abertos', (select n from aberto),
    'estimativa_min', (select n from aberto) * (select (j->>'projeto_1_mes')::numeric from t),
    'recebe_comissao', (select not (p.tipo_parceria = 'institucional' and p.natureza_juridica is not distinct from 'publica') from public.parceiros p where p.id = p_parceiro))
  from k
$$;

create or replace function public.parceiro_ganhos()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.parceiro_atual();
begin
  if v is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'resumo', public._ganhos_parceiro(v),
    'tabela', public._tabela_comissao(),
    'contato', public._contato_wise(v),
    'itens', coalesce((select jsonb_agg(jsonb_build_object(
        'id', k.id, 'cliente_id', i.id, 'cliente', c.razao_social, 'destino', e.nome, 'parcela', k.parcela, 'percentual', k.percentual,
        'base', k.base_descricao, 'valor', k.valor, 'estado', k.estado,
        'em', (case k.estado when 'paga' then k.paga_em when 'nf_recebida' then k.nf_recebida_em when 'a_pagar' then k.a_pagar_em else i.data_fechamento::timestamptz end))
        order by case k.estado when 'a_pagar' then 0 when 'nf_recebida' then 1 when 'aguardando_compensacao' then 2 else 3 end,
                 coalesce(k.paga_em, k.nf_recebida_em, k.a_pagar_em, i.data_fechamento::timestamptz) desc nulls last, c.razao_social)
      from public.comissoes k join public.indicacoes i on i.id = k.indicacao_id join public.clientes c on c.id = i.cliente_id
           join public.empresas_grupo e on e.id = i.empresa_grupo_id
     where k.parceiro_id = v and k.beneficiario = 'parceiro' and k.valor is not null
       and (k.estado in ('a_pagar', 'nf_recebida', 'paga') or (k.estado = 'aguardando_compensacao' and public.cadastro_mostra_andamento(i.cadastro_id)))), '[]'::jsonb));
end $$;

-- Início: o saldo, um próximo passo e as últimas movimentações
create or replace function public.parceiro_inicio()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v uuid := public.parceiro_atual();
  p public.parceiros;
  v_ganhos jsonb;
  v_passo jsonb;
  v_andamento int;
  v_fechados int;
  v_precisam int;
  r record;
begin
  if v is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = v;
  v_ganhos := public._ganhos_parceiro(v);
  select count(*) filter (where c.situacao = 'andamento'), count(*) filter (where c.situacao = 'fechado'), count(*) filter (where c.precisa)
    into v_andamento, v_fechados, v_precisam from public._carteira_parceiro(v) c;

  -- Um passo só, na ordem do que mais importa: responder um cliente, receber o dinheiro, mandar o link, anunciar, indicar mais
  select c.id, c.cliente into r from public._carteira_parceiro(v) c where c.precisa order by c.ultima_em limit 1;
  if r.id is not null then
    v_passo := jsonb_build_object('chave', 'contar', 'cliente', r.cliente, 'id', r.id, 'mais', v_precisam - 1);
  else
    select i.id, c.razao_social cliente, sum(k.valor) valor into r from public.comissoes k join public.indicacoes i on i.id = k.indicacao_id
      join public.clientes c on c.id = i.cliente_id
     where k.parceiro_id = v and k.beneficiario = 'parceiro' and k.estado = 'a_pagar' group by i.id, c.razao_social order by min(k.a_pagar_em) limit 1;
    if r.id is not null then
      v_passo := jsonb_build_object('chave', 'nota', 'cliente', r.cliente, 'id', r.id, 'valor', r.valor);
    elsif p.tipo_parceria = 'comercial' and p.select_desde is not null
          and not exists (select 1 from public.marcas_onboarding m where m.parceiro_id = v and m.etapa = 'link_enviado')
          and not exists (select 1 from public.cadastros_cliente c where c.parceiro_id = v and c.status <> 'descartado') then
      v_passo := jsonb_build_object('chave', 'mandar_link');
    elsif p.tipo_parceria = 'comercial' and p.select_desde is not null
          and not exists (select 1 from public.marcas_onboarding m where m.parceiro_id = v and m.etapa = 'anuncio') then
      v_passo := jsonb_build_object('chave', 'anuncio');
    else
      v_passo := jsonb_build_object('chave', 'indicar', 'andamento', v_andamento);
    end if;
  end if;

  return jsonb_build_object(
    'ganhos', v_ganhos, 'andamento', v_andamento, 'fechados', v_fechados, 'precisam', v_precisam,
    'proximo', v_passo, 'contato', public._contato_wise(v), 'tabela', public._tabela_comissao(),
    'movimentos', coalesce((select jsonb_agg(to_jsonb(m) order by m.em desc, m.peso desc, m.cliente) from (
        select x.* from (
          select c.id, c.cliente, t.chave, t.em, t.peso, null::numeric valor
            from public._carteira_parceiro(v) c
            cross join lateral (values
              (case when c.tipo = 'cadastro' or c.pelo_link then 'cadastro' when c.sentido = 'grupo_para_parceiro' then 'recebido' else 'indicado' end, c.indicado_em, 1),
              ('contato', case when c.sentido = 'parceiro_para_grupo' then c.contato_em end, 2),
              ('reuniao', c.reuniao_em, 3), ('diagnostico', c.diagnostico_em, 4), ('proposta', c.proposta_em, 5), ('fechado', c.fechado_em, 6)) t(chave, em, peso)
           where t.em is not null and t.em <= public.hoje()
          union all
          select i.id, c.razao_social, case when s.pago then 'pago' else 'liberado' end,
                 (s.em at time zone 'America/Sao_Paulo')::date, 7, k.valor
            from public.comissoes k join public.indicacoes i on i.id = k.indicacao_id join public.clientes c on c.id = i.cliente_id
            cross join lateral (values (false, k.a_pagar_em), (true, k.paga_em)) s(pago, em)
           where k.parceiro_id = v and k.beneficiario = 'parceiro' and k.valor is not null and s.em is not null) x
        order by x.em desc, x.peso desc, x.cliente limit 5) m), '[]'::jsonb));
end $$;

revoke all on function public._tabela_comissao(), public._carteira_parceiro(uuid), public._contato_wise(uuid), public._ganhos_parceiro(uuid) from public, anon, authenticated;
revoke all on function public.parceiro_clientes(), public.parceiro_cliente(uuid), public.parceiro_ganhos(), public.parceiro_inicio(), public.cadastro_mostra_andamento(uuid) from public, anon;
grant execute on function public.parceiro_clientes(), public.parceiro_cliente(uuid), public.parceiro_ganhos(), public.parceiro_inicio(), public.cadastro_mostra_andamento(uuid) to authenticated;
