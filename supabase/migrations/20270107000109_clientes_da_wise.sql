-- Clientes indicados para o gerente de parcerias (01/2027): o mesmo quadro que o parceiro usa, com os clientes de todos os parceiros.
-- A regra continua em um lugar só. _passo_do_cliente e _carteira_parceiro viram a visão do parceiro (que respeita o cliente que não
-- autorizou mostrar o andamento) sobre _passo_do_programa e _carteira, que o time da Wise lê por inteiro.

-- 1. A etapa do programa, sem o filtro do que o parceiro pode ver
CREATE OR REPLACE FUNCTION public._passo_do_programa(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  i public.indicacoes; k public.cadastros_cliente; a record;
  v_emp uuid; v_plano boolean; v_uso boolean; v_dados boolean;
  v_hoje date := public.hoje();
begin
  select * into i from public.indicacoes x where x.id = p_id;
  if i.id is null then
    select c.* into k from public.cadastros_cliente c where c.id = p_id;
    if k.id is null then return null; end if;
  else
    if i.sentido <> 'parceiro_para_grupo' or not exists (select 1 from public.empresas_grupo e where e.id = i.empresa_grupo_id and e.codigo = 'wise') then return null; end if;
  end if;

  v_emp := public._empresa_do_cliente(p_id);
  v_plano := exists (select 1 from public.planos_empresa pl where pl.situacao = 'publicado'
                        and (pl.parceiro_id = v_emp or pl.indicacao_id = p_id or pl.cadastro_id = coalesce(i.cadastro_id, k.id)));
  if v_emp is not null and v_plano then
    select * into a from public._aulas_do_programa(v_emp);
    -- Só entrar no portal não conta: usar é abrir uma aula ou mexer em uma tarefa
    v_uso := a.ultima is not null or exists (select 1 from public.tarefas_empresa t where t.parceiro_id = v_emp and t.status <> 'a_fazer');
    if v_uso and a.total > 0 and a.vistas >= a.total and not exists (select 1 from public.tarefas_empresa t where t.parceiro_id = v_emp and t.status <> 'feito') then return 'concluiu'; end if;
    if v_uso then return 'em_uso'; end if;
  end if;

  -- Quem fez o diagnóstico sozinho pelo link não passa pelas reuniões
  if i.id is null then
    return case when v_plano then 'primeiro_uso' when k.formulario_concluido_em is not null or k.iniciado_em is not null then 'diagnostico' else 'indicado' end;
  end if;

  if i.etapa in ('proposta', 'negociacao', 'fechada') or v_plano or i.diagnostico_enviado_em is not null then
    if i.devolutiva_em <= v_hoje or (i.devolutiva_em is null and i.etapa in ('proposta', 'negociacao', 'fechada')) then return 'primeiro_uso'; end if;
    return 'apresentar';
  end if;
  select count(*) > 0 and bool_and(d.status in ('enviado', 'recebido', 'nao_tem')) into v_dados from public.dados_pedidos d where d.indicacao_id = p_id and d.essencial;
  if i.dados_recebidos_em is not null or i.etapa = 'plano' or (v_dados and i.etapa = 'dados') then return 'diagnostico'; end if;
  if i.etapa = 'dados' or i.data_reuniao < v_hoje then return 'dados'; end if;
  -- A resposta vale pelo registro do time ou pela mensagem do cliente na conversa ligada ao cartão
  if i.cliente_respondeu_em is not null
     or exists (select 1 from public.whatsapp_grupos g join public.whatsapp_mensagens m on m.grupo_jid = g.jid
                 where g.indicacao_id = p_id and g.tipo = 'pessoa' and not m.de_mim and m.enviada_em >= coalesce(i.primeiro_contato_em, i.created_at)) or i.data_reuniao is not null or i.etapa = 'reuniao' then return 'reuniao'; end if;
  if i.primeiro_contato_em is not null then return 'sem_resposta'; end if;
  return 'indicado';
end $function$;

create or replace function public._passo_do_cliente(p_id uuid) returns text language sql stable security definer set search_path to 'public' as $$
  select case when x.passo is null then null
              when public.cadastro_mostra_andamento(coalesce((select i.cadastro_id from public.indicacoes i where i.id = p_id), (select c.id from public.cadastros_cliente c where c.id = p_id))) then x.passo
              else 'indicado' end
    from (select public._passo_do_programa(p_id) passo) x
$$;

-- 2. A carteira. p_parceiro nulo: a de todos. p_tudo: mostra também o andamento que o cliente não quis dividir com o parceiro
CREATE OR REPLACE FUNCTION public._carteira(p_parceiro uuid, p_tudo boolean)
 RETURNS TABLE(id uuid, tipo text, cliente text, destino text, destino_codigo text, sentido text, pelo_link boolean, visivel boolean, etapa text, cadastro_situacao text, situacao text, indicado_em date, contato_em date, reuniao_em date, diagnostico_em date, proposta_em date, fechado_em date, etapa_desde timestamp with time zone, ultima_em timestamp with time zone, protecao_ate date, retomar_em date, comissao_valor numeric, comissao_estado text, comissao_pct numeric, comissao_base text, estimativa boolean, aguarda_wise boolean, precisa boolean, parceiro_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with regras as (
    select p.id, p.tipo_parceria, public.config_int('sla_atualizacao_dias', 15) dias from public.parceiros p where p_parceiro is null or p.id = p_parceiro
  ), ind as (
    select i.*, c.razao_social, e.nome destino_nome, e.codigo, p_tudo or public.cadastro_mostra_andamento(i.cadastro_id) ver,
           case when i.etapa = 'fechada' then 'fechado' when i.etapa = 'perdida' then 'encerrado' else 'andamento' end sit
      from public.indicacoes i join public.clientes c on c.id = i.cliente_id join public.empresas_grupo e on e.id = i.empresa_grupo_id
     where p_parceiro is null or i.parceiro_id = p_parceiro
  ), com as (
    select k.indicacao_id, k.parceiro_id,
           sum(k.valor) filter (where k.estado <> 'cancelada') valor,
           sum(k.valor) filter (where k.estado in ('a_pagar', 'nf_recebida', 'paga')) valor_liberado,
           case when bool_or(k.estado = 'a_pagar') then 'a_pagar' when bool_or(k.estado = 'nf_recebida') then 'nf_recebida'
                when bool_or(k.estado = 'aguardando_compensacao') then 'aguardando_compensacao'
                when bool_or(k.estado = 'paga') then 'paga' when bool_or(k.estado = 'aguardando_fechamento') then 'aguardando_fechamento'
                else 'cancelada' end estado,
           min(k.percentual) filter (where k.estado <> 'cancelada') pct,
           (array_agg(k.base_descricao order by k.created_at))[1] base
      from public.comissoes k where (p_parceiro is null or k.parceiro_id = p_parceiro) and k.beneficiario = 'parceiro' group by k.indicacao_id, k.parceiro_id
  )
  select i.id, 'indicacao', i.razao_social, i.destino_nome, i.codigo, i.sentido, i.cadastro_id is not null, i.ver,
         case when i.ver then i.etapa end, null::text,
         case when i.ver then i.sit else 'andamento' end,
         i.data,
         case when i.ver then (i.primeiro_contato_em at time zone 'America/Sao_Paulo')::date end,
         case when i.ver then i.data_reuniao end,
         case when i.ver then (select (min(h.created_at) at time zone 'America/Sao_Paulo')::date from public.historico h
                                where h.tabela = 'indicacoes' and h.registro_id = i.id and h.campo = 'etapa' and h.valor_novo in ('dados', 'plano')) end,
         -- O dia da apresentação vale mais que o histórico: o cartão pode ter passado por Proposta por engano e voltado
         case when i.ver then coalesce(case when i.etapa in ('proposta', 'negociacao', 'fechada') and i.devolutiva_em <= public.hoje() then i.devolutiva_em end,
           (select (min(h.created_at) at time zone 'America/Sao_Paulo')::date from public.historico h
             where h.tabela = 'indicacoes' and h.registro_id = i.id and h.campo = 'etapa' and h.valor_novo in ('proposta', 'negociacao'))) end,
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
           and (i.parceiro_atualizou_em is null or i.parceiro_atualizou_em < now() - make_interval(days => r.dias)),
         i.parceiro_id
    from ind i join regras r on r.id = i.parceiro_id left join com k on k.indicacao_id = i.id and k.parceiro_id = i.parceiro_id
  union all
  -- Cadastro pelo link que ainda não virou uma conversa de venda
  select c.id, 'cadastro', coalesce(nullif(btrim(c.empresa), ''), c.nome), 'Wise Makers', 'wise', 'parceiro_para_grupo', true, c.ver,
         null,
         case when not c.ver then null
              when exists (select 1 from public.planos_empresa pl where pl.cadastro_id = c.id) then 'plano_gerado'
              when c.formulario_concluido_em is not null then 'concluido'
              when c.iniciado_em is not null then 'em_andamento' else 'cadastrado' end,
         'andamento', (c.created_at at time zone 'America/Sao_Paulo')::date, null, null,
         case when c.ver then (c.formulario_concluido_em at time zone 'America/Sao_Paulo')::date end,
         null, null, null, case when c.ver then coalesce(c.ultima_atividade_em, c.created_at) else c.created_at end,
         null, null, null, null, null, null, false, false, false, c.parceiro_id
    from (select x.*, p_tudo or coalesce(x.autoriza_parceiro, false) ver from public.cadastros_cliente x) c
   where (p_parceiro is null or c.parceiro_id = p_parceiro) and c.status <> 'descartado'
     -- O time da Wise também vê quem pediu a reunião ou fez o autodiagnóstico pelo link e ainda não foi atendido
     and (c.caminho in ('solo', 'lead') or (p_tudo and c.status <> 'diagnostico_feito'))
     and not exists (select 1 from public.indicacoes i where i.cadastro_id = c.id)
$function$;

create or replace function public._carteira_parceiro(p_parceiro uuid)
 returns table(id uuid, tipo text, cliente text, destino text, destino_codigo text, sentido text, pelo_link boolean, visivel boolean, etapa text, cadastro_situacao text, situacao text, indicado_em date, contato_em date, reuniao_em date, diagnostico_em date, proposta_em date, fechado_em date, etapa_desde timestamp with time zone, ultima_em timestamp with time zone, protecao_ate date, retomar_em date, comissao_valor numeric, comissao_estado text, comissao_pct numeric, comissao_base text, estimativa boolean, aguarda_wise boolean, precisa boolean)
 language sql stable security definer set search_path to 'public' as $$
  select c.id, c.tipo, c.cliente, c.destino, c.destino_codigo, c.sentido, c.pelo_link, c.visivel, c.etapa, c.cadastro_situacao, c.situacao, c.indicado_em, c.contato_em, c.reuniao_em,
         c.diagnostico_em, c.proposta_em, c.fechado_em, c.etapa_desde, c.ultima_em, c.protecao_ate, c.retomar_em, c.comissao_valor, c.comissao_estado, c.comissao_pct, c.comissao_base,
         c.estimativa, c.aguarda_wise, c.precisa
    from public._carteira(p_parceiro, false) c where p_parceiro is not null
$$;

-- 3. Os cartões do gerente: os do parceiro, mais quem indicou, o contato, a próxima tarefa e se o cliente espera resposta no WhatsApp.
-- Primeiro quem espera resposta, depois a tarefa vencida e quem chegou pelo link e ainda não foi atendido.
-- Valores de comissão ficam fora: o time do grupo lê esta lista e não vê comissão.
create or replace function public._clientes_da_wise(p_id uuid default null) returns table(em_ordem bigint, cartao jsonb)
 language sql stable security definer set search_path to 'public' as $$
  with abertas as (
    select t.indicacao_id, t.titulo, t.prazo, t.link, row_number() over (partition by t.indicacao_id order by t.prazo nulls last, t.created_at) n
      from public.tarefas t where t.indicacao_id is not null and t.status not in ('feito', 'cancelada') and (p_id is null or t.indicacao_id = p_id)
  ), l as (
    select c.*, p.nome_fantasia, p.logo_caminho parceiro_logo, k.id cadastro_id, coalesce(cl.contato_nome, k.nome) contato_nome,
           t.titulo tarefa, t.prazo, coalesce(t.prazo < public.hoje(), false) vencida,
           exists (select 1 from abertas a where a.indicacao_id = c.id and a.link like '/app/mensagens%') esperando
      from public._carteira(null, true) c
      join public.parceiros p on p.id = c.parceiro_id and not public.oculto_demo(p.demonstracao)
      left join public.indicacoes i on i.id = c.id
      left join public.clientes cl on cl.id = i.cliente_id
      left join public.cadastros_cliente k on k.id = coalesce(i.cadastro_id, case when c.tipo = 'cadastro' then c.id end)
      left join abertas t on t.indicacao_id = c.id and t.n = 1
     where p_id is null or c.id = p_id
  )
  select row_number() over (order by l.esperando desc, l.vencida desc, l.tipo = 'cadastro' desc, l.prazo nulls last, l.ultima_em desc nulls last, l.cliente),
         to_jsonb(l) - array['comissao_valor', 'comissao_estado', 'comissao_pct', 'comissao_base', 'estimativa', 'nome_fantasia', 'parceiro_logo', 'parceiro_id', 'cadastro_id', 'tarefa', 'prazo', 'vencida']
         || jsonb_build_object('passo', public._passo_do_programa(l.id), 'logo_caminho', public._logo_do_cliente(l.id), 'empresa_id', public._empresa_do_cliente(l.id),
              'parceiro', jsonb_build_object('id', l.parceiro_id, 'nome', l.nome_fantasia, 'logo', l.parceiro_logo),
              'parceiro_ve', public.cadastro_mostra_andamento(l.cadastro_id),
              'tarefa', case when l.tarefa is not null then jsonb_build_object('titulo', l.tarefa, 'prazo', l.prazo, 'vencida', l.vencida) end)
    from l
$$;

create or replace function public.clientes_da_wise() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(c.cartao order by c.em_ordem) from public._clientes_da_wise() c), '[]'::jsonb);
end $$;

-- Um cliente, com o acompanhamento do programa que o parceiro vê na página dele
create or replace function public.cliente_da_wise(p_id uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v jsonb;
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select c.cartao into v from public._clientes_da_wise(p_id) c;
  if v is null then return null; end if;
  return v || jsonb_build_object('acompanhamento', case when v->>'passo' is not null then public._acompanhamento_do_cliente(p_id) end);
end $$;

-- 4. Consultoria: a lista das empresas com plano ganha a meta e o andamento do projeto (migração 105). A meta principal é o primeiro objetivo
create or replace function public.empresas_da_consultoria() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(e) || jsonb_build_object('projeto', case when e.plano_situacao = 'publicado' then (
      select jsonb_build_object('fase', j->'fase', 'tempo', j->'tempo', 'inicio', j->'inicio', 'fim', j->'fim', 'meta', j->'objetivos'->0,
               'objetivos', jsonb_array_length(j->'objetivos'),
               'atencao', (select count(*) from jsonb_array_elements(j->'objetivos') o where o->>'situacao' in ('atrasado', 'atencao')))
        from (select public._projeto_para_parceiro(e.parceiro_id) j) x) end) order by e.criada_em desc)
    from public.empresas_area_cliente() e), '[]'::jsonb);
end $$;

do $$
declare f text;
begin
  foreach f in array array['public._passo_do_programa(uuid)', 'public._passo_do_cliente(uuid)', 'public._carteira(uuid, boolean)', 'public._carteira_parceiro(uuid)', 'public._clientes_da_wise(uuid)', 'public.clientes_da_wise()', 'public.cliente_da_wise(uuid)', 'public.empresas_da_consultoria()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f !~ '^public\._' then execute format('grant execute on function %s to authenticated', f); end if;
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- A faixa de faturamento do cadastro aparece por extenso no resumo do cliente, e não pelo código ("300k_500k")
create or replace function public._rotulo_faixa(p_valor text) returns text language sql immutable set search_path to 'public' as $f$
  select coalesce(case p_valor
    when 'ate_50k' then 'Até R$ 50 mil' when '50k_100k' then 'De R$ 50 mil a R$ 100 mil' when '100k_200k' then 'De R$ 100 mil a R$ 200 mil'
    when '200k_300k' then 'De R$ 200 mil a R$ 300 mil' when 'acima_500k' then 'Acima de R$ 500 mil' when 'ate_100k' then 'Até R$ 100 mil'
    when '100k_250k' then 'De R$ 100 mil a R$ 250 mil' when 'ate_130k' then 'Até R$ 130 mil' when '130k_250k' then 'De R$ 130 mil a R$ 250 mil'
    when '250k_500k' then 'De R$ 250 mil a R$ 500 mil' when 'ate_150k' then 'Até R$ 150 mil' when '150k_300k' then 'De R$ 150 mil a R$ 300 mil'
    when '300k_500k' then 'De R$ 300 mil a R$ 500 mil' when '500k_1m' then 'De R$ 500 mil a R$ 1 milhão' when '1m_5m' then 'De R$ 1 milhão a R$ 5 milhões'
    when 'acima_5m' then 'Acima de R$ 5 milhões' end, p_valor) $f$;
revoke all on function public._rotulo_faixa(text) from public, anon, authenticated;
grant execute on function public._rotulo_faixa(text) to service_role;
do $$
declare d text := pg_get_functiondef('public._lead_do_cadastro(uuid)'::regprocedure);
  v_de constant text := '%s. Vendedores: %s.'', c.faturamento_faixa, c.vendedores)';
begin
  if position(v_de in d) = 0 then raise exception 'trecho do faturamento nao achado em _lead_do_cadastro'; end if;
  execute replace(d, v_de, '%s. Vendedores: %s.'', public._rotulo_faixa(c.faturamento_faixa), c.vendedores)');
end $$;
-- Só o texto muda: sem os gatilhos, para não marcar o cliente como atualizado hoje nem avisar o parceiro
alter table public.indicacoes disable trigger user;
update public.indicacoes i set necessidade = replace(i.necessidade, 'Faturamento médio: ' || x.codigo || '.', 'Faturamento médio: ' || public._rotulo_faixa(x.codigo) || '.')
  from (select id, substring(necessidade from 'Faturamento médio: ([a-z0-9]+_[a-z0-9]+)\.') codigo from public.indicacoes) x
 where x.id = i.id and x.codigo is not null;
alter table public.indicacoes enable trigger user;
