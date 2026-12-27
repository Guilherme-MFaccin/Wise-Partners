-- Resultados da Gestão (01/2027): o BI do Wise Partners, refeito do zero.
-- Seis visões, uma função para todas (resultados_bi) e uma função que abre a lista por trás de cada número (resultados_bi_lista).
-- Regras que valem para as duas:
--   1. Contas de demonstração ficam fora.
--   2. Cada número tem a sua lista, com a mesma conta. O teste tests/db/resultados_bi.test.ts confere as duas.
--   3. Porcentagem e mediana só com casos suficientes (_bi_minimo). Abaixo disso, o banco devolve nulo e a tela mostra "2 de 3".

-- Quantos casos são precisos para uma porcentagem dizer alguma coisa
create or replace function public._bi_minimo() returns int language sql immutable as $$ select 10 $$;

create or replace function public._bi_taxa(p_parte bigint, p_base bigint) returns numeric language sql immutable as $$
  select case when p_base >= public._bi_minimo() then round(100.0 * p_parte / p_base) end
$$;

create or replace function public._bi_dias(p int) returns text language sql immutable as $$
  select case when p = 0 then 'menos de 1 dia' when p = 1 then '1 dia' else p || ' dias' end
$$;

-- Uma linha por empresa do programa, com o que ela já fez como parceira.
-- grupo: parceiro (está no caminho da parceria), cliente_wise e cliente_parceiro (compram, ainda sem os termos), instituicao.
create or replace function public._bi_parceiros()
returns table (id uuid, nome text, logo text, grupo text, etapa text, perdida boolean, responsavel_id uuid, consultor_id uuid, entrou_em date,
  termos_em date, apto_em date, nivel text, carteira int, indicacoes int, primeira_em date, ultima_em date, contratos int)
language sql stable security definer set search_path to 'public' as $$
  with ind as (
    select i.parceiro_id, count(*)::int n, min(i.data) primeira, max(i.data) ultima, count(*) filter (where i.etapa = 'fechada')::int fechadas
      from public.indicacoes i join public.empresas_grupo e on e.id = i.empresa_grupo_id and e.codigo = 'wise'
     where i.sentido = 'parceiro_para_grupo' group by i.parceiro_id
  ), cad as (
    select c.parceiro_id, count(*)::int n, min((c.created_at at time zone 'America/Sao_Paulo')::date) primeira, max((c.created_at at time zone 'America/Sao_Paulo')::date) ultima
      from public.cadastros_cliente c where c.status <> 'descartado' and not exists (select 1 from public.indicacoes i where i.cadastro_id = c.id)
     group by c.parceiro_id
  ), b as (
    select p.*, public.is_etapa_perda(p.etapa) or p.data_encerramento is not null fora,
      case when p.data_assinatura is not null then coalesce((select min(a.aceito_em at time zone 'America/Sao_Paulo')::date from public.termos_aceites a where a.parceiro_id = p.id), p.data_assinatura) end termos,
      (select min(c.emitido_em at time zone 'America/Sao_Paulo')::date from public.certificados c join public.trilhas t on t.id = c.trilha_id
        where c.parceiro_id = p.id and t.chave = 'como_vender' and c.ativo) prova
    from public.parceiros_visiveis() p
  )
  select b.id, b.nome_fantasia, b.logo_caminho,
    case when b.tipo_parceria = 'institucional' then 'instituicao'
         when b.termos is null and (b.tipo_parceria = 'cliente' or b.parceiro_origem_id is not null) then 'cliente_parceiro'
         when b.termos is null and b.cliente_grupo then 'cliente_wise' else 'parceiro' end,
    b.etapa, b.fora, b.responsavel_id, b.consultor_cliente_id,
    -- Quem assinou antes de ser cadastrado no portal entrou no programa na assinatura
    least((b.created_at at time zone 'America/Sao_Paulo')::date, b.termos),
    b.termos,
    -- Apto a indicar: termos e prova. Quem já era Select antes de a prova virar regra continua apto.
    case when b.termos is not null then coalesce((b.select_desde at time zone 'America/Sao_Paulo')::date, case when b.prova is not null then greatest(b.termos, b.prova) end) end,
    case when b.select_desde is null then 'Aspirante' else case b.nivel when 'A' then 'Elite' when 'B' then 'Premium' else 'Select' end end,
    b.carteira_icp, coalesce(ind.n, 0) + coalesce(cad.n, 0), least(ind.primeira, cad.primeira), greatest(ind.ultima, cad.ultima), coalesce(ind.fechadas, 0)
  from b left join ind on ind.parceiro_id = b.id left join cad on cad.parceiro_id = b.id
$$;

-- Uma linha por cliente indicado à Wise: as indicações e os cadastros pelo link que ainda não viraram cartão.
-- alcancou: 0 indicado, 1 reunião feita, 2 diagnóstico entregue, 3 proposta, 4 contrato, 5 comissão paga ao parceiro.
create or replace function public._bi_clientes()
returns table (id uuid, tipo text, cliente text, parceiro_id uuid, parceiro text, responsavel_id uuid, empresa_id uuid, situacao text, indicado_em date,
  contato_em timestamptz, chegou_em timestamptz, reuniao_em date, diagnostico_em date, proposta_em date, contrato_em date, comissao_em date, alcancou int, passo text, desde date, valor numeric)
language sql stable security definer set search_path to 'public' as $$
  with p as materialized (select x.id, x.nome_fantasia, x.responsavel_id from public.parceiros_visiveis() x),
  ind as (
    select i.*, c.razao_social, p.nome_fantasia, coalesce(i.responsavel_id, p.responsavel_id) dono, public._empresa_do_cliente(i.id) emp,
      case when i.data_reuniao <= public.hoje() then i.data_reuniao end reuniao,
      (select min(pl.publicado_em at time zone 'America/Sao_Paulo')::date from public.planos_empresa pl
        where pl.situacao = 'publicado' and (pl.indicacao_id = i.id or pl.cadastro_id = i.cadastro_id)) plano,
      (select min(h.created_at at time zone 'America/Sao_Paulo')::date from public.historico h where h.tabela = 'indicacoes' and h.registro_id = i.id
        and h.campo = 'etapa' and h.valor_novo in ('proposta', 'negociacao')) proposta,
      -- Quem saiu ou parou no meio: até onde chegou está no histórico das etapas
      case when i.etapa in ('perdida', 'nutricao') then (select array_agg(h.valor_novo) || array_agg(h.valor_anterior) from public.historico h
        where h.tabela = 'indicacoes' and h.registro_id = i.id and h.campo = 'etapa') else array[i.etapa] end etapas,
      (select min(k.paga_em at time zone 'America/Sao_Paulo')::date from public.comissoes k where k.indicacao_id = i.id and k.beneficiario = 'parceiro' and k.estado = 'paga') paga
    from public.indicacoes i join public.empresas_grupo e on e.id = i.empresa_grupo_id and e.codigo = 'wise'
      join p on p.id = i.parceiro_id join public.clientes c on c.id = i.cliente_id
    where i.sentido = 'parceiro_para_grupo'
  ), cad as (
    select c.*, p.nome_fantasia, coalesce(c.consultor_id, p.responsavel_id) dono,
      (select min(pl.publicado_em at time zone 'America/Sao_Paulo')::date from public.planos_empresa pl where pl.situacao = 'publicado' and pl.cadastro_id = c.id) plano
    from public.cadastros_cliente c join p on p.id = c.parceiro_id
    where c.status <> 'descartado' and not exists (select 1 from public.indicacoes i where i.cadastro_id = c.id)
  ), t as (
    select i.id, 'indicacao' tipo, i.razao_social cliente, i.parceiro_id, i.nome_fantasia parceiro, i.dono, i.emp,
      case i.etapa when 'perdida' then 'perdido' when 'nutricao' then 'pausa' else 'aberto' end situacao, i.data, i.primeiro_contato_em, i.created_at,
      i.reuniao, coalesce(i.diagnostico_enviado_em, i.plano, i.proposta) diag, i.proposta,
      case when i.etapa = 'fechada' then coalesce(i.data_fechamento, (i.etapa_desde at time zone 'America/Sao_Paulo')::date) end contrato, i.paga,
      case when i.paga is not null then 5 when i.etapa = 'fechada' then 4 when i.etapas && array['proposta', 'negociacao', 'fechada'] then 3
           when i.diagnostico_enviado_em is not null or i.plano is not null then 2
           when i.reuniao is not null or i.etapas && array['dados', 'plano'] then 1 else 0 end alcancou,
      greatest((i.etapa_desde at time zone 'America/Sao_Paulo')::date, i.data, (i.primeiro_contato_em at time zone 'America/Sao_Paulo')::date, i.cliente_respondeu_em, i.dados_recebidos_em,
        i.diagnostico_enviado_em, i.reuniao, case when i.devolutiva_em <= public.hoje() then i.devolutiva_em end) mexeu,
      -- O que foi informado no fechamento: o total ou, sem ele, a venda pontual mais a primeira mensalidade. Nada de projetar meses.
      coalesce(i.valor_total, nullif(coalesce(i.valor_pontual, 0) + coalesce(i.valor_base, 0), 0)) valor
    from ind i
    union all
    select c.id, 'cadastro', coalesce(nullif(btrim(c.empresa), ''), c.nome), c.parceiro_id, c.nome_fantasia, c.dono, c.empresa_id, 'aberto',
      (c.created_at at time zone 'America/Sao_Paulo')::date, null, c.created_at,
      case when c.status in ('reuniao_feita', 'diagnostico_feito') then (c.reuniao_em at time zone 'America/Sao_Paulo')::date end,
      coalesce((c.plano_enviado_em at time zone 'America/Sao_Paulo')::date, (c.diagnostico_em at time zone 'America/Sao_Paulo')::date, c.plano), null, null, null,
      case when c.status = 'diagnostico_feito' or c.plano_enviado_em is not null or c.diagnostico_em is not null or c.plano is not null then 2 when c.status = 'reuniao_feita' then 1 else 0 end,
      (greatest(c.created_at, c.ultima_atividade_em, c.atualizado_em) at time zone 'America/Sao_Paulo')::date, null
    from cad c
  )
  select t.id, t.tipo, t.cliente, t.parceiro_id, t.parceiro, t.dono, t.emp, t.situacao, t.data, t.primeiro_contato_em, t.created_at, t.reuniao, t.diag, t.proposta, t.contrato, t.paga, t.alcancou,
    case when t.situacao = 'aberto' then coalesce(public._passo_do_cliente(t.id), 'indicado') end,
    greatest(t.mexeu, case when t.emp is not null then (select max(x.updated_at at time zone 'America/Sao_Paulo')::date from public.tarefas_empresa x where x.parceiro_id = t.emp and x.status <> 'a_fazer') end), t.valor
  from t
$$;

-- As empresas em consultoria (plano publicado): uso do portal, tarefas e vendas antes e depois
create or replace function public._bi_consultoria()
returns table (id uuid, nome text, logo text, parceiro text, inicio date, ultimo_uso date, feitas int, tarefas int, vencidas int, antes numeric, depois numeric, meses_depois int)
language sql stable security definer set search_path to 'public' as $$
  select p.id, p.nome_fantasia, p.logo_caminho, o.nome_fantasia, (public._plano_atual(p.id)).inicio,
    (select greatest((a.ultima at time zone 'America/Sao_Paulo')::date, t.uso) from public._aulas_do_programa(p.id) a), t.feitas, t.total, t.vencidas,
    (v.a->>'faturamento')::numeric, (v.d->>'faturamento')::numeric, (v.d->>'meses')::int
  from public.parceiros_visiveis() p left join public.parceiros o on o.id = p.parceiro_origem_id
  cross join lateral (select count(*) filter (where x.status = 'feito')::int feitas, count(*)::int total, count(*) filter (where x.status <> 'feito' and x.prazo < public.hoje())::int vencidas,
      max(x.updated_at at time zone 'America/Sao_Paulo') filter (where x.status <> 'a_fazer')::date uso from public.tarefas_empresa x where x.parceiro_id = p.id) t
  cross join lateral (select public._vendas_periodo(p.id, 'antes') a, public._vendas_periodo(p.id, 'depois') d) v
  where exists (select 1 from public.planos_empresa pl where pl.parceiro_id = p.id and pl.situacao = 'publicado')
$$;

-- Os fornecedores em cada pedido de compra dos clientes da Wise
create or replace function public._bi_rfp()
returns table (id uuid, pedido_id uuid, titulo text, comprador text, fornecedor text, etapa text, aberto boolean, situacao text, convite_em date, respondeu_em date, esperando boolean, resultado_em date)
language sql stable security definer set search_path to 'public' as $$
  select r.id, d.id, coalesce(d.titulo, 'Pedido de ' || d.cliente_nome), coalesce(c.nome_fantasia, d.cliente_nome), coalesce(f.nome_fantasia, g.nome, r.nome),
    d.etapa, d.etapa not in ('contratado', 'cancelado'), r.situacao, r.convite_em,
    x.resposta, d.etapa not in ('contratado', 'cancelado') and r.situacao = 'convidado' and r.convite_em is not null and x.resposta is null, coalesce(r.resultado_em, (r.situacao_desde at time zone 'America/Sao_Paulo')::date)
  from public.rfp_participantes r join public.pedidos_rfp d on d.id = r.pedido_id
    left join public.parceiros c on c.id = d.cliente_parceiro_id left join public.parceiros f on f.id = r.parceiro_id left join public.empresas_grupo g on g.id = r.empresa_grupo_id
    -- Responder é ter a primeira reunião ou mandar a proposta; reunião só marcada ainda não conta
    cross join lateral (select least(case when (r.reuniao_em at time zone 'America/Sao_Paulo')::date <= public.hoje() then (r.reuniao_em at time zone 'America/Sao_Paulo')::date end, r.proposta_em) resposta) x
  where not coalesce(public.oculto_demo(c.demonstracao), false) and not coalesce(public.oculto_demo(f.demonstracao), false)
$$;

-- Os pedidos de compra, um por linha
create or replace function public._bi_pedidos()
returns table (id uuid, titulo text, comprador text, etapa text, aberto boolean, pedido_em date, desde date, contratado_em date, fornecedores int, consultor_id uuid)
language sql stable security definer set search_path to 'public' as $$
  select d.id, coalesce(d.titulo, 'Pedido de ' || d.cliente_nome), coalesce(c.nome_fantasia, d.cliente_nome), d.etapa, d.etapa not in ('contratado', 'cancelado'),
    (d.created_at at time zone 'America/Sao_Paulo')::date, (d.etapa_desde at time zone 'America/Sao_Paulo')::date,
    case when d.etapa = 'contratado' then coalesce((select max(r.resultado_em) from public.rfp_participantes r where r.pedido_id = d.id and r.situacao = 'escolhido'), (d.etapa_desde at time zone 'America/Sao_Paulo')::date) end,
    (select count(*)::int from public.rfp_participantes r where r.pedido_id = d.id), d.consultor_id
  from public.pedidos_rfp d left join public.parceiros c on c.id = d.cliente_parceiro_id
  where not coalesce(public.oculto_demo(c.demonstracao), false)
$$;

-- A categoria de cada pedido, só a que o próprio pedido guarda: a sugerida na criação e a marcada como sem fornecedor.
-- A área de quem foi convidado não serve: um pedido de CRM pode ter um fornecedor de ERP.
create or replace function public._bi_pedido_categorias()
returns table (pedido_id uuid, categoria_id uuid, nome text)
language sql stable security definer set search_path to 'public' as $$
  with ped as (select d.* from public.pedidos_rfp d join public._bi_pedidos() b on b.id = d.id where d.etapa <> 'cancelado')
  select d.id, k.id, coalesce(k.nome_curto, k.nome) from ped d cross join lateral jsonb_array_elements(d.categorias_sugeridas) s join public.categorias k on k.id::text = s->>'categoria_id'
  union select d.id, k.id, coalesce(k.nome_curto, k.nome, s->>'necessidade') from ped d cross join lateral jsonb_array_elements(d.sem_fornecedor) s left join public.categorias k on lower(k.nome) = lower(s->>'categoria_sugerida')
    where k.id is not null or coalesce(s->>'necessidade', '') <> ''
$$;

-- O que os clientes da Wise já pediram e quantas empresas da Comunidade atendem
create or replace function public._bi_categorias()
returns table (nome text, categoria_id uuid, pedidos int, empresas int)
language sql stable security definer set search_path to 'public' as $$
  select c.nome, c.categoria_id, count(distinct c.pedido_id)::int,
    (select count(distinct p.id)::int from public.parceiro_categorias pc join public.parceiros_visiveis() p on p.id = pc.parceiro_id where pc.categoria_id = c.categoria_id and public.na_comunidade(p))
  from public._bi_pedido_categorias() c group by 1, 2
$$;

-- As conversas do programa e dos clientes em que a última mensagem não é da Wise (a mesma conta do filtro Sem resposta, em Mensagens)
create or replace function public._bi_conversas()
returns table (jid text, nome text, desde date, dono uuid)
language sql stable security definer set search_path to 'public' as $$
  select g.jid, coalesce(p.nome_fantasia, cl.razao_social, c.nome, g.nome, g.numero), (u.enviada_em at time zone 'America/Sao_Paulo')::date, coalesce(i.responsavel_id, p.responsavel_id)
    from public.whatsapp_grupos g left join public.parceiros p on p.id = g.parceiro_id left join public.contatos c on c.id = g.contato_id
    left join public.indicacoes i on i.id = g.indicacao_id left join public.clientes cl on cl.id = i.cliente_id
    join lateral (select m.de_mim, m.enviada_em from public.whatsapp_mensagens m where m.grupo_jid = g.jid order by m.enviada_em desc limit 1) u on not u.de_mim
   where g.ativo and (g.situacao is null or g.situacao = 'cliente') and not coalesce(public.oculto_demo(p.demonstracao), false)
$$;

-- As tarefas do time, sem as das contas de demonstração
create or replace function public._bi_tarefas()
returns table (id uuid, titulo text, dono uuid, empresa text, prazo date, feita_em date, estado text)
language sql stable security definer set search_path to 'public' as $$
  select t.id, t.titulo, t.responsavel_id, p.nome_fantasia, t.prazo, case when t.status = 'feito' then (t.concluida_em at time zone 'America/Sao_Paulo')::date end,
    case when t.status = 'feito' then case when t.prazo is null then 'feita' when (t.concluida_em at time zone 'America/Sao_Paulo')::date <= t.prazo then 'no_prazo' else 'com_atraso' end
         when t.prazo < public.hoje() then 'vencida' else 'aberta' end
  from public.tarefas t left join public.parceiros p on p.id = t.parceiro_id
  where t.status <> 'cancelada' and not coalesce(public.oculto_demo(p.demonstracao), false)
$$;

-- As comissões, uma por linha, com quem recebe
create or replace function public._bi_comissoes()
returns table (id uuid, indicacao_id uuid, parceiro text, cliente text, lado text, estado text, valor numeric, paga_em date, parcela text)
language sql stable security definer set search_path to 'public' as $$
  select k.id, k.indicacao_id, p.nome_fantasia, c.razao_social, case k.beneficiario when 'grupo' then 'receber' when 'parceiro' then 'parceiro' else 'time' end,
    k.estado, k.valor, (k.paga_em at time zone 'America/Sao_Paulo')::date, k.parcela
  from public.comissoes k join public.parceiros_visiveis() p on p.id = k.parceiro_id join public.indicacoes i on i.id = k.indicacao_id join public.clientes c on c.id = i.cliente_id
$$;

-- O caminho do dinheiro, do parceiro que entra à comissão paga, com a passagem de uma etapa para a outra
create or replace function public._bi_caminho(p_inicio date, p_fim date) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with p as materialized (select * from public._bi_parceiros() where grupo = 'parceiro'), c as materialized (select * from public._bi_clientes()),
  passos (ordem, chave, lado, total, base, novos) as (
    select 1, 'entrou', 'parceiro', count(*), null::bigint, count(*) filter (where entrou_em between p_inicio and p_fim) from p
    union all select 2, 'termos', 'parceiro', count(*) filter (where termos_em is not null), count(*), count(*) filter (where termos_em between p_inicio and p_fim) from p
    union all select 3, 'apto', 'parceiro', count(*) filter (where apto_em is not null), count(*) filter (where termos_em is not null), count(*) filter (where apto_em between p_inicio and p_fim) from p
    union all select 4, 'indicou', 'parceiro', count(*) filter (where apto_em is not null and indicacoes > 0), count(*) filter (where apto_em is not null), count(*) filter (where apto_em is not null and primeira_em between p_inicio and p_fim) from p
    union all select 5, 'indicado', 'cliente', count(*), null, count(*) filter (where indicado_em between p_inicio and p_fim) from c
    union all select 6, 'reuniao', 'cliente', count(*) filter (where alcancou >= 1), count(*), count(*) filter (where alcancou >= 1 and reuniao_em between p_inicio and p_fim) from c
    union all select 7, 'diagnostico', 'cliente', count(*) filter (where alcancou >= 2), count(*) filter (where alcancou >= 1), count(*) filter (where alcancou >= 2 and diagnostico_em between p_inicio and p_fim) from c
    union all select 8, 'proposta', 'cliente', count(*) filter (where alcancou >= 3), count(*) filter (where alcancou >= 2), count(*) filter (where alcancou >= 3 and proposta_em between p_inicio and p_fim) from c
    union all select 9, 'contrato', 'cliente', count(*) filter (where alcancou >= 4), count(*) filter (where alcancou >= 3), count(*) filter (where alcancou >= 4 and contrato_em between p_inicio and p_fim) from c
    union all select 10, 'comissao', 'cliente', count(*) filter (where alcancou >= 5), count(*) filter (where alcancou >= 4), count(*) filter (where alcancou >= 5 and comissao_em between p_inicio and p_fim) from c
  ), trava as (
    select *, public._bi_taxa(total, base) taxa from passos where base >= public._bi_minimo() and total < base order by total::numeric / base, base desc limit 1
  )
  select jsonb_build_object(
    'passos', (select jsonb_agg(jsonb_build_object('chave', chave, 'lado', lado, 'total', total, 'base', base, 'taxa', public._bi_taxa(total, base), 'novos', novos) order by ordem) from passos),
    'trava', (select chave from trava),
    'frase', coalesce((select case chave
        when 'termos' then format('O caminho trava nos termos: %s de %s empresas que entraram não aceitaram', base - total, base)
        when 'apto' then format('O caminho trava na prova: %s de %s empresas aceitaram os termos e não fizeram a prova', base - total, base)
        when 'indicou' then format('O caminho trava na primeira indicação: %s de %s parceiros aptos nunca indicaram', base - total, base)
        when 'reuniao' then format('O caminho trava na reunião: %s de %s clientes indicados não tiveram a conversa com a Wise', base - total, base)
        when 'diagnostico' then format('O caminho trava no diagnóstico: %s de %s clientes tiveram a reunião e não receberam o diagnóstico', base - total, base)
        when 'proposta' then format('O caminho trava na proposta: %s de %s clientes têm o diagnóstico e não receberam a proposta', base - total, base)
        when 'contrato' then format('O caminho trava no fechamento: %s de %s clientes com proposta não assinaram', base - total, base)
        else format('O caminho trava no pagamento: %s de %s contratos não tiveram a comissão paga ao parceiro', base - total, base) end from trava),
      format('Ainda são poucos casos para dizer onde o caminho trava. A conta começa com %s empresas ou clientes na mesma etapa.', public._bi_minimo())),
    'saidas', jsonb_build_object('empresas', (select count(*) from p where perdida), 'clientes_perdidos', (select count(*) from c where situacao = 'perdido'), 'clientes_pausa', (select count(*) from c where situacao = 'pausa'),
      'indicou_antes', (select count(*) from p where apto_em is null and indicacoes > 0)))
$$;

create or replace function public.resultados_bi(p_visao text, p_inicio date, p_fim date) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_dias int := p_fim - p_inicio + 1; ai date := p_inicio - v_dias; af date := p_inicio - 1; h date := public.hoje(); m0 date := (date_trunc('month', p_fim::timestamp) - interval '11 months')::date;
  v_min int := public._bi_minimo(); v_desde date; d jsonb;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_fim < p_inicio or v_dias > 1100 then raise exception 'Período inválido.' using errcode = 'P0001'; end if;
  select min(entrou_em) into v_desde from public._bi_parceiros();

  if p_visao = 'geral' then
    with p as materialized (select * from public._bi_parceiros()), c as materialized (select * from public._bi_clientes()), t as materialized (select * from public._bi_tarefas()),
      k as materialized (select * from public._bi_comissoes()), r as materialized (select * from public._bi_pedidos())
    select jsonb_build_object(
      'contratos', (select jsonb_build_object('atual', count(*) filter (where contrato_em between p_inicio and p_fim), 'anterior', count(*) filter (where contrato_em between ai and af),
          'valor', coalesce(sum(valor) filter (where contrato_em between p_inicio and p_fim), 0), 'sem_valor', count(*) filter (where contrato_em between p_inicio and p_fim and valor is null),
          'na_mesa', count(*) filter (where alcancou = 3 and situacao = 'aberto'),
          'fecharam', count(*) filter (where alcancou >= 4), 'indicados', count(*), 'conversao', public._bi_taxa(count(*) filter (where alcancou >= 4), count(*))) from c),
      'caminho', public._bi_caminho(p_inicio, p_fim),
      'serie', (select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'), 'indicados', (select count(*) from c where date_trunc('month', c.indicado_em::timestamp) = m),
          'contratos', (select count(*) from c where date_trunc('month', c.contrato_em::timestamp) = m)) order by m) from generate_series(m0::timestamp, date_trunc('month', p_fim::timestamp), interval '1 month') m),
      'lados', jsonb_build_object(
        'aptos', (select count(*) from p where grupo = 'parceiro' and not perdida and apto_em is not null), 'indicando', (select count(*) from p where grupo = 'parceiro' and not perdida and apto_em is not null and ultima_em > h - 90),
        'clientes_abertos', (select count(*) from c where situacao = 'aberto' and passo <> 'concluiu'), 'clientes_parados', (select count(*) from c where situacao = 'aberto' and passo <> 'concluiu' and desde < h - 14),
        'pedidos_abertos', (select count(*) from r where aberto), 'fornecedores_esperando', (select count(*) from public._bi_rfp() where esperando),
        'a_pagar', (select coalesce(sum(valor), 0) from k where lado <> 'receber' and estado in ('a_pagar', 'nf_recebida')), 'a_pagar_n', (select count(*) from k where lado <> 'receber' and estado in ('a_pagar', 'nf_recebida')),
        'vencidas', (select count(*) from t where estado = 'vencida'), 'esperando', (select count(*) from public._bi_conversas()))) into d;

  elsif p_visao = 'parceiros' then
    with p as materialized (select * from public._bi_parceiros() where grupo = 'parceiro' and not perdida), c as materialized (select * from public._bi_clientes()),
    prim as (select primeira_em - apto_em dias from p where apto_em is not null and primeira_em >= apto_em),
    rk as (select p.id, p.nome, p.logo, p.nivel, count(*) filter (where c.indicado_em between p_inicio and p_fim) indicou, count(*) filter (where c.contrato_em between p_inicio and p_fim) fechou, p.ultima_em
             from p join c on c.parceiro_id = p.id group by p.id, p.nome, p.logo, p.nivel, p.ultima_em)
    select jsonb_build_object(
      'indicaram', jsonb_build_object('atual', (select count(distinct c.parceiro_id) from c join p on p.id = c.parceiro_id where c.indicado_em between p_inicio and p_fim),
        'anterior', (select count(distinct c.parceiro_id) from c join p on p.id = c.parceiro_id where c.indicado_em between ai and af)),
      'aptos', (select count(*) from p where apto_em is not null),
      'aptos_periodo', jsonb_build_object('atual', (select count(*) from p where apto_em between p_inicio and p_fim), 'anterior', (select count(*) from p where apto_em between ai and af)),
      'entraram', jsonb_build_object('atual', (select count(*) from public._bi_parceiros() where grupo = 'parceiro' and entrou_em between p_inicio and p_fim), 'anterior', (select count(*) from public._bi_parceiros() where grupo = 'parceiro' and entrou_em between ai and af)),
      -- Mediana pede ao menos 3 casos
      'primeira', (select jsonb_build_object('casos', count(*), 'dias', case when count(*) >= 3 then round(percentile_cont(0.5) within group (order by dias)) end) from prim),
      'ativacao', (select jsonb_build_array(
          jsonb_build_object('chave', 'sem_termos', 'n', count(*) filter (where termos_em is null)),
          jsonb_build_object('chave', 'sem_prova', 'n', count(*) filter (where termos_em is not null and apto_em is null)),
          jsonb_build_object('chave', 'nunca_indicou', 'n', count(*) filter (where apto_em is not null and indicacoes = 0)),
          jsonb_build_object('chave', 'parou', 'n', count(*) filter (where apto_em is not null and indicacoes > 0 and ultima_em <= h - 90)),
          jsonb_build_object('chave', 'indicando', 'n', count(*) filter (where apto_em is not null and ultima_em > h - 90))) from p),
      'niveis', (select jsonb_agg(jsonb_build_object('nivel', n.nivel, 'n', (select count(*) from p where p.nivel = n.nivel)) order by n.o) from (values (1, 'Aspirante'), (2, 'Select'), (3, 'Premium'), (4, 'Elite')) n(o, nivel)),
      'ranking', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'logo', logo, 'nivel', nivel, 'indicou', indicou, 'fechou', fechou) order by indicou desc, fechou desc, nome)
          from (select * from rk where indicou > 0 order by indicou desc, fechou desc, nome limit 10) x), '[]'),
      'pararam', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'logo', logo, 'ultima', ultima_em, 'indicacoes', indicacoes) order by ultima_em desc) from (select * from p where apto_em is not null and indicacoes > 0 and ultima_em <= h - 90 order by ultima_em desc limit 6) x), '[]'),
      -- As metas do Elite vêm da regra vigente do nível
      'elite_meta', (select jsonb_build_object('contratos', (q.regra->>'contratos_wise')::int, 'carteira', (q.regra->>'carteira_perfil')::int) from public.requisito_vigente('A', 'resultado', h) q),
      'elite', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'logo', logo, 'nivel', nivel, 'contratos', contratos, 'carteira', carteira) order by contratos desc, carteira desc nulls last, nome)
          from (select * from p where apto_em is not null and nivel <> 'Elite' and (contratos > 0 or carteira >= 50) order by contratos desc, carteira desc nulls last, nome limit 5) x), '[]')) into d;

  elsif p_visao = 'clientes' then
    with c as materialized (select * from public._bi_clientes()), a as (select * from c where situacao = 'aberto'), e as materialized (select * from public._bi_consultoria()),
    v as (select count(*) n, sum(antes) antes, sum(depois) depois from e where antes > 0 and depois is not null)
    select jsonb_build_object(
      'abertos', (select count(*) from a where passo <> 'concluiu'), 'parados', (select count(*) from a where passo <> 'concluiu' and desde < h - 14),
      'indicados', (select jsonb_build_object('atual', count(*) filter (where indicado_em between p_inicio and p_fim), 'anterior', count(*) filter (where indicado_em between ai and af)) from c),
      'perdidos', (select count(*) from c where situacao = 'perdido'), 'pausa', (select count(*) from c where situacao = 'pausa'),
      'passos', (select jsonb_agg(jsonb_build_object('chave', s.k, 'n', x.n, 'parados', x.parados, 'dias', x.dias) order by s.o)
         from (values (1, 'indicado'), (2, 'sem_resposta'), (3, 'reuniao'), (4, 'dados'), (5, 'diagnostico'), (6, 'apresentar'), (7, 'primeiro_uso'), (8, 'em_uso'), (9, 'concluiu')) s(o, k)
         cross join lateral (select count(*) n, count(*) filter (where s.k <> 'concluiu' and a.desde < h - 14) parados, round(percentile_cont(0.5) within group (order by h - a.desde)) dias from a where a.passo = s.k) x),
      'consultoria', (select jsonb_build_object('empresas', count(*), 'usaram', count(*) filter (where ultimo_uso > h - 30), 'feitas', coalesce(sum(feitas), 0), 'tarefas', coalesce(sum(tarefas), 0),
          'vencidas', coalesce(sum(vencidas), 0), 'taxa', public._bi_taxa(sum(feitas)::bigint, sum(tarefas)::bigint)) from e),
      'lista', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'logo', logo, 'parceiro', parceiro, 'inicio', inicio, 'ultimo_uso', ultimo_uso, 'feitas', feitas, 'tarefas', tarefas, 'vencidas', vencidas,
          'antes', antes, 'depois', depois, 'variacao', public._variacao(antes, depois)) order by vencidas desc, nome) from e), '[]'),
      'vendas', (select jsonb_build_object('empresas', n, 'antes', antes, 'depois', depois, 'variacao', public._variacao(antes, depois), 'so_antes', (select count(*) from e where antes > 0 and depois is null)) from v)) into d;

  elsif p_visao = 'rfp' then
    with r as materialized (select * from public._bi_pedidos()), f as materialized (select * from public._bi_rfp()), g as materialized (select * from public._bi_categorias())
    select jsonb_build_object(
      'abertos', (select count(*) from r where aberto), 'compradores', (select count(distinct comprador) from r where aberto),
      'novos', (select jsonb_build_object('atual', count(*) filter (where pedido_em between p_inicio and p_fim), 'anterior', count(*) filter (where pedido_em between ai and af)) from r),
      'contratados', (select jsonb_build_object('atual', count(*) filter (where contratado_em between p_inicio and p_fim), 'anterior', count(*) filter (where contratado_em between ai and af)) from r),
      'resposta', (select jsonb_build_object('casos', count(*), 'dias', case when count(*) >= 3 then round(percentile_cont(0.5) within group (order by respondeu_em - convite_em)) end) from f where respondeu_em >= convite_em and convite_em between p_inicio and p_fim),
      'esperando', (select count(*) from f where esperando),
      'etapas', (select jsonb_agg(jsonb_build_object('chave', s.k, 'rotulo', public.rfp_etapa_rotulo(s.k), 'n', (select count(*) from r where etapa = s.k)) order by s.o)
         from (values (1, 'levantamento'), (2, 'convites'), (3, 'demonstracoes'), (4, 'avaliacao'), (5, 'decisao'), (6, 'contratado')) s(o, k)),
      'pedidos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titulo', titulo, 'comprador', comprador, 'etapa', public.rfp_etapa_rotulo(etapa), 'dias', h - desde, 'fornecedores', fornecedores) order by desde) from r where aberto), '[]'),
      'fornecedores', coalesce((select jsonb_agg(jsonb_build_object('id', pedido_id, 'nome', fornecedor, 'titulo', titulo, 'dias', h - convite_em) order by convite_em) from (select * from f where esperando order by convite_em limit 6) x), '[]'),
      'sem_categoria', (select count(*) from r where etapa <> 'cancelado' and id not in (select pedido_id from public._bi_pedido_categorias())),
      'categorias', coalesce((select jsonb_agg(jsonb_build_object('nome', nome, 'categoria_id', categoria_id, 'pedidos', pedidos, 'empresas', empresas) order by empresas, pedidos desc, nome) from g), '[]'),
      'comunidade', jsonb_build_object('empresas', (select count(*) from public.parceiros_visiveis() x where public.na_comunidade(x)),
        'categorias', (select count(distinct pc.categoria_id) from public.parceiro_categorias pc join public.parceiros_visiveis() x on x.id = pc.parceiro_id where public.na_comunidade(x)))) into d;

  elsif p_visao = 'dinheiro' then
    with c as materialized (select * from public._bi_clientes() where contrato_em is not null), k as materialized (select * from public._bi_comissoes()),
    meses as (select m from generate_series(m0::timestamp, date_trunc('month', p_fim::timestamp), interval '1 month') m),
    -- Só entram na conta os contratos com valor informado, para a comissão e a receita falarem do mesmo cliente
    rel as (select count(*) n, sum(c.valor) receita, sum((select coalesce(sum(k.valor), 0) from k where k.indicacao_id = c.id and k.lado <> 'receber' and k.estado <> 'cancelada')) comissao from c where c.contrato_em between p_inicio and p_fim and c.valor > 0)
    select jsonb_build_object(
      'contratos', (select jsonb_build_object('n', count(*) filter (where contrato_em between p_inicio and p_fim), 'atual', coalesce(sum(valor) filter (where contrato_em between p_inicio and p_fim), 0),
          'anterior', coalesce(sum(valor) filter (where contrato_em between ai and af), 0), 'sem_valor', count(*) filter (where contrato_em between p_inicio and p_fim and valor is null)) from c),
      'a_pagar', (select jsonb_build_object('valor', coalesce(sum(valor), 0), 'n', count(*)) from k where lado <> 'receber' and estado in ('a_pagar', 'nf_recebida')),
      'paga', (select jsonb_build_object('atual', coalesce(sum(valor) filter (where paga_em between p_inicio and p_fim), 0), 'anterior', coalesce(sum(valor) filter (where paga_em between ai and af), 0)) from k where lado <> 'receber' and estado = 'paga'),
      'receber', (select jsonb_build_object('valor', coalesce(sum(valor), 0), 'n', count(*)) from k where lado = 'receber' and estado in ('aguardando_compensacao', 'a_pagar', 'nf_recebida')),
      'sobre_receita', (select jsonb_build_object('contratos', n, 'receita', coalesce(receita, 0), 'comissao', coalesce(comissao, 0), 'taxa', round(100 * comissao / nullif(receita, 0), 1)) from rel),
      'serie', (select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'), 'contratos', (select coalesce(sum(valor), 0) from c where date_trunc('month', c.contrato_em::timestamp) = m), 'n', (select count(*) from c where date_trunc('month', c.contrato_em::timestamp) = m),
          'parceiro', (select coalesce(sum(valor), 0) from k where lado = 'parceiro' and estado = 'paga' and date_trunc('month', k.paga_em::timestamp) = m), 'time', (select coalesce(sum(valor), 0) from k where lado = 'time' and estado = 'paga' and date_trunc('month', k.paga_em::timestamp) = m)) order by m) from meses),
      'estados', (select jsonb_agg(jsonb_build_object('chave', s.k, 'parceiro', x.parceiro, 'time', x.do_time, 'n', x.n) order by s.o)
         from (values (1, 'aguardando_fechamento'), (2, 'aguardando_compensacao'), (3, 'a_pagar'), (4, 'nf_recebida'), (5, 'paga')) s(o, k)
         cross join lateral (select coalesce(sum(valor) filter (where lado = 'parceiro'), 0) parceiro, coalesce(sum(valor) filter (where lado = 'time'), 0) do_time, count(*) n from k where estado = s.k and lado <> 'receber') x),
      'ultimos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'cliente', cliente, 'parceiro', parceiro, 'data', contrato_em, 'valor', valor) order by contrato_em desc, cliente) from (select * from c order by contrato_em desc, cliente limit 6) x), '[]')) into d;

  elsif p_visao = 'time' then
    with p as materialized (select * from public._bi_parceiros() where not perdida), c as materialized (select * from public._bi_clientes()), t as materialized (select * from public._bi_tarefas()), z as materialized (select * from public._bi_conversas()),
    quem as (select f.id, f.nome, f.papel, f.foto_caminho from public.perfis f where f.papel in ('admin', 'parcerias', 'consultor') and f.ativo and not public.oculto_demo(f.demonstracao)
             union all select null, 'Sem responsável', null, null),
    ct as (select c.*, extract(epoch from c.contato_em - c.chegou_em) / 86400 dias from c where indicado_em between p_inicio and p_fim and contato_em is not null and contato_em >= chegou_em),
    linha as (select q.*,
      (select count(*) from p where case when q.id is null then coalesce(p.responsavel_id, p.consultor_id) is null else q.id in (p.responsavel_id, p.consultor_id) end) empresas,
      (select count(*) from c where c.situacao = 'aberto' and c.passo <> 'concluiu' and c.responsavel_id is not distinct from q.id) clientes,
      (select count(*) from t where t.dono is not distinct from q.id and t.estado = 'no_prazo' and t.feita_em between p_inicio and p_fim) no_prazo,
      (select count(*) from t where t.dono is not distinct from q.id and t.estado = 'com_atraso' and t.feita_em between p_inicio and p_fim) com_atraso,
      (select count(*) from t where t.dono is not distinct from q.id and t.estado = 'vencida') vencidas,
      (select count(*) from t where t.dono is not distinct from q.id and t.estado = 'aberta') abertas,
      (select count(*) from z where z.dono is not distinct from q.id) esperando,
      (select jsonb_build_object('casos', count(*), 'dias', case when count(*) >= 3 then round(percentile_cont(0.5) within group (order by dias)::numeric, 1) end) from ct where ct.responsavel_id is not distinct from q.id) contato
      from quem q)
    select jsonb_build_object(
      'feitas', (select jsonb_build_object('no_prazo', count(*) filter (where estado = 'no_prazo' and feita_em between p_inicio and p_fim), 'com_atraso', count(*) filter (where estado = 'com_atraso' and feita_em between p_inicio and p_fim),
          'taxa', public._bi_taxa(count(*) filter (where estado = 'no_prazo' and feita_em between p_inicio and p_fim), count(*) filter (where estado in ('no_prazo', 'com_atraso') and feita_em between p_inicio and p_fim)),
          'taxa_anterior', public._bi_taxa(count(*) filter (where estado = 'no_prazo' and feita_em between ai and af), count(*) filter (where estado in ('no_prazo', 'com_atraso') and feita_em between ai and af))) from t),
      'vencidas', (select count(*) from t where estado = 'vencida'), 'abertas', (select count(*) from t where estado = 'aberta'), 'esperando', (select count(*) from z),
      'contato', (select jsonb_build_object('casos', count(*), 'dias', case when count(*) >= 3 then round(percentile_cont(0.5) within group (order by dias)::numeric, 1) end) from ct),
      'sem_contato', (select count(*) from c where situacao = 'aberto' and alcancou = 0 and passo = 'indicado' and contato_em is null),
      'sem_dono', (select count(*) from p where responsavel_id is null and consultor_id is null),
      'pessoas', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'papel', papel, 'foto', foto_caminho, 'empresas', empresas, 'clientes', clientes, 'no_prazo', no_prazo, 'com_atraso', com_atraso,
          'vencidas', vencidas, 'abertas', abertas, 'esperando', esperando, 'contato', contato) order by id is null, vencidas desc, empresas desc, nome) from linha where empresas + clientes + no_prazo + com_atraso + vencidas + abertas + esperando > 0), '[]')) into d;
  else
    raise exception 'Visão inválida.' using errcode = 'P0001';
  end if;

  return jsonb_build_object('visao', p_visao, 'minimo', v_min, 'dados', d, 'periodo', jsonb_build_object('inicio', p_inicio, 'fim', p_fim, 'anterior_inicio', ai, 'anterior_fim', af, 'programa_desde', v_desde,
    -- Sem o programa rodando no período anterior inteiro, a comparação não é justa: a tela avisa ou esconde
    'comparacao', case when v_desde is null or v_desde > af then 'sem' when v_desde > ai then 'parcial' else 'completa' end));
end $$;

-- A lista por trás de cada número. p_item: a etapa, a categoria ou a pessoa ('ninguem' para quem está sem responsável).
create or replace function public.resultados_bi_lista(p_chave text, p_inicio date, p_fim date, p_item text default null)
returns table (id text, titulo text, detalhe text, quando date, valor numeric, link text)
language plpgsql stable security definer set search_path to 'public' as $$
declare h date := public.hoje(); v_dono uuid := case when p_item ~ '^[0-9a-f-]{36}$' then p_item::uuid end; v_ord int;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;

  if p_chave = 'caminho_empresas' then
    return query select p.id::text, p.nome, p.nivel || case when p.perdida then ', saiu do programa' else '' end, case p_item when 'entrou' then p.entrou_em when 'termos' then p.termos_em when 'apto' then p.apto_em else p.primeira_em end, null::numeric, '/app/parceiros/' || p.id
      from public._bi_parceiros() p where p.grupo = 'parceiro' and case p_item when 'entrou' then true when 'termos' then p.termos_em is not null when 'apto' then p.apto_em is not null when 'indicou' then p.apto_em is not null and p.indicacoes > 0 else false end order by 4 desc nulls last, 2;
  elsif p_chave in ('caminho_clientes', 'contratos') then
    v_ord := case when p_chave = 'contratos' then 4 else array_position(array['indicado', 'reuniao', 'diagnostico', 'proposta', 'contrato', 'comissao'], p_item) - 1 end;
    return query select c.id::text, c.cliente, 'Indicado por ' || c.parceiro || case c.situacao when 'perdido' then ', não seguiu' when 'pausa' then ', em pausa' else '' end,
        case v_ord when 0 then c.indicado_em when 1 then c.reuniao_em when 2 then c.diagnostico_em when 3 then c.proposta_em when 4 then c.contrato_em else c.comissao_em end, case when v_ord >= 4 then c.valor end,
        case when c.tipo = 'indicacao' then '/app/oportunidades/o/' || c.id else '/app/oportunidades/wise' end
      from public._bi_clientes() c where c.alcancou >= v_ord and (p_chave <> 'contratos' or c.contrato_em between p_inicio and p_fim) order by 4 desc nulls last, 2;
  elsif p_chave in ('clientes_abertos', 'clientes_parados', 'clientes_na_mesa', 'clientes_passo', 'clientes_indicados', 'clientes_sem_contato', 'clientes_dono') then
    return query select c.id::text, c.cliente, 'Indicado por ' || c.parceiro, case when p_chave = 'clientes_indicados' then c.indicado_em else c.desde end, null::numeric,
        case when c.tipo = 'indicacao' then '/app/oportunidades/o/' || c.id else '/app/oportunidades/wise' end
      from public._bi_clientes() c where case p_chave
        when 'clientes_indicados' then c.indicado_em between p_inicio and p_fim
        when 'clientes_passo' then c.situacao = 'aberto' and c.passo = p_item
        when 'clientes_na_mesa' then c.situacao = 'aberto' and c.alcancou = 3
        when 'clientes_sem_contato' then c.situacao = 'aberto' and c.alcancou = 0 and c.passo = 'indicado' and c.contato_em is null
        when 'clientes_dono' then c.situacao = 'aberto' and c.passo <> 'concluiu' and c.responsavel_id is not distinct from v_dono
        else c.situacao = 'aberto' and c.passo <> 'concluiu' and (p_chave = 'clientes_abertos' or c.desde < h - 14) end
      order by case when p_chave = 'clientes_indicados' then h - c.indicado_em else c.desde - h end, 2;
  elsif p_chave in ('parceiros_aptos', 'parceiros_ativacao', 'parceiros_nivel', 'parceiros_indicaram', 'parceiros_aptos_periodo', 'parceiros_primeira', 'empresas_dono') then
    return query select p.id::text, p.nome, case when p_chave = 'parceiros_primeira' then public._bi_dias(p.primeira_em - p.apto_em) || ' entre ficar apto e indicar'
          when p.indicacoes = 1 then p.nivel || ', 1 indicação' when p.indicacoes > 1 then p.nivel || format(', %s indicações', p.indicacoes)
          when p.grupo = 'cliente_wise' then 'Cliente da Wise' when p.grupo = 'cliente_parceiro' then 'Cliente de um parceiro' when p.grupo = 'instituicao' then 'Instituição' else p.nivel || ', nenhuma indicação' end,
        case when p_chave in ('parceiros_aptos', 'parceiros_aptos_periodo') then p.apto_em when p_chave = 'empresas_dono' or p_item in ('sem_termos', 'sem_prova', 'nunca_indicou') then p.entrou_em else coalesce(p.ultima_em, p.entrou_em) end, null::numeric, '/app/parceiros/' || p.id
      from public._bi_parceiros() p where not p.perdida and (p.grupo = 'parceiro' or p_chave = 'empresas_dono') and case p_chave
        when 'parceiros_aptos' then p.apto_em is not null
        when 'parceiros_aptos_periodo' then p.apto_em between p_inicio and p_fim
        when 'parceiros_primeira' then p.apto_em is not null and p.primeira_em >= p.apto_em
        when 'parceiros_nivel' then p.nivel = p_item
        when 'parceiros_indicaram' then exists (select 1 from public._bi_clientes() c where c.parceiro_id = p.id and c.indicado_em between p_inicio and p_fim)
        when 'empresas_dono' then case when v_dono is null then coalesce(p.responsavel_id, p.consultor_id) is null else v_dono in (p.responsavel_id, p.consultor_id) end
        else case p_item when 'sem_termos' then p.termos_em is null when 'sem_prova' then p.termos_em is not null and p.apto_em is null when 'nunca_indicou' then p.apto_em is not null and p.indicacoes = 0
          when 'parou' then p.apto_em is not null and p.indicacoes > 0 and p.ultima_em <= h - 90 when 'indicando' then p.apto_em is not null and p.ultima_em > h - 90 else false end end
      order by 4 desc nulls last, 2;
  elsif p_chave = 'parceiros_entraram' then
    return query select p.id::text, p.nome, p.nivel || case when p.perdida then ', saiu do programa' else '' end, p.entrou_em, null::numeric, '/app/parceiros/' || p.id from public._bi_parceiros() p where p.grupo = 'parceiro' and p.entrou_em between p_inicio and p_fim order by 4 desc, 2;
  elsif p_chave in ('empresas_consultoria', 'empresas_usaram', 'empresas_vencidas', 'empresas_vendas') then
    return query select e.id::text, e.nome, format('%s de %s tarefas feitas', e.feitas, e.tarefas) || case when e.vencidas = 1 then ', 1 vencida' when e.vencidas > 1 then format(', %s vencidas', e.vencidas) else '' end, e.ultimo_uso, null::numeric, '/app/parceiros/' || e.id
      from public._bi_consultoria() e where case p_chave when 'empresas_usaram' then e.ultimo_uso > h - 30 when 'empresas_vencidas' then e.vencidas > 0 when 'empresas_vendas' then e.antes > 0 and e.depois is not null else true end order by e.vencidas desc, e.nome;
  elsif p_chave in ('pedidos_abertos', 'pedidos_novos', 'pedidos_contratados', 'pedidos_etapa', 'pedidos_categoria') then
    return query select r.id::text, r.titulo, r.comprador || ', ' || public.rfp_etapa_rotulo(r.etapa), case p_chave when 'pedidos_novos' then r.pedido_em when 'pedidos_contratados' then r.contratado_em else r.desde end, null::numeric, '/app/rfp/' || r.id
      from public._bi_pedidos() r where case p_chave when 'pedidos_abertos' then r.aberto when 'pedidos_novos' then r.pedido_em between p_inicio and p_fim when 'pedidos_contratados' then r.contratado_em between p_inicio and p_fim
        when 'pedidos_etapa' then r.etapa = p_item else r.etapa <> 'cancelado' and case when p_item = 'sem' then r.id not in (select c.pedido_id from public._bi_pedido_categorias() c)
          else exists (select 1 from public._bi_pedido_categorias() c where c.pedido_id = r.id and coalesce(c.categoria_id::text, c.nome) = p_item) end end
      order by 4 desc nulls last, 2;
  elsif p_chave in ('fornecedores_esperando', 'fornecedores_resposta') then
    return query select f.id::text, f.fornecedor, f.titulo || case when p_chave = 'fornecedores_resposta' then ', respondeu em ' || public._bi_dias(f.respondeu_em - f.convite_em) else '' end, f.convite_em, null::numeric, '/app/rfp/' || f.pedido_id
      from public._bi_rfp() f where case when p_chave = 'fornecedores_esperando' then f.esperando else f.respondeu_em >= f.convite_em and f.convite_em between p_inicio and p_fim end order by 4, 2;
  elsif p_chave in ('comissoes_a_pagar', 'comissoes_pagas', 'comissoes_receber', 'comissoes_estado') then
    return query select k.id::text, k.cliente, k.parceiro || case k.lado when 'time' then ', parte do gerente' when 'parceiro' then ', parte do parceiro' else ', o parceiro paga à Wise' end, k.paga_em, k.valor, '/app/oportunidades/o/' || k.indicacao_id
      from public._bi_comissoes() k where case p_chave when 'comissoes_a_pagar' then k.lado <> 'receber' and k.estado in ('a_pagar', 'nf_recebida') when 'comissoes_pagas' then k.lado <> 'receber' and k.estado = 'paga' and k.paga_em between p_inicio and p_fim
        when 'comissoes_receber' then k.lado = 'receber' and k.estado in ('aguardando_compensacao', 'a_pagar', 'nf_recebida') else k.lado <> 'receber' and k.estado = p_item end order by 4 desc nulls last, 5 desc nulls last, 2;
  elsif p_chave in ('tarefas_vencidas', 'tarefas_abertas', 'tarefas_no_prazo', 'tarefas_com_atraso') then
    return query select t.id::text, t.titulo, coalesce(t.empresa, 'Sem empresa'), coalesce(t.feita_em, t.prazo), null::numeric, '/app?tarefa=' || t.id
      from public._bi_tarefas() t where (p_item is null or t.dono is not distinct from v_dono) and case p_chave when 'tarefas_vencidas' then t.estado = 'vencida' when 'tarefas_abertas' then t.estado = 'aberta'
        else t.estado = substr(p_chave, 9) and t.feita_em between p_inicio and p_fim end order by 4, 2;
  elsif p_chave = 'conversas_esperando' then
    return query select z.jid, z.nome, 'Última mensagem sem resposta da Wise', z.desde, null::numeric, '/app/mensagens?g=' || replace(z.jid, '@', '%40') from public._bi_conversas() z where p_item is null or z.dono is not distinct from v_dono order by 4, 2;
  elsif p_chave = 'primeiro_contato' then
    return query select c.id::text, c.cliente, format('Indicado por %s, contato em %s', c.parceiro, public._bi_dias((extract(epoch from c.contato_em - c.chegou_em) / 86400)::int)), c.indicado_em, null::numeric, '/app/oportunidades/o/' || c.id
      from public._bi_clientes() c where c.indicado_em between p_inicio and p_fim and c.contato_em >= c.chegou_em and (p_item is null or c.responsavel_id is not distinct from v_dono) order by 4 desc, 2;
  else
    raise exception 'Lista inválida.' using errcode = 'P0001';
  end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['_bi_minimo()', '_bi_dias(int)', '_bi_taxa(bigint, bigint)', '_bi_parceiros()', '_bi_clientes()', '_bi_consultoria()', '_bi_rfp()', '_bi_pedidos()', '_bi_categorias()', '_bi_pedido_categorias()', '_bi_conversas()', '_bi_tarefas()', '_bi_comissoes()', '_bi_caminho(date, date)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
revoke all on function public.resultados_bi(text, date, date) from public, anon;
revoke all on function public.resultados_bi_lista(text, date, date, text) from public, anon;
grant execute on function public.resultados_bi(text, date, date) to authenticated;
grant execute on function public.resultados_bi_lista(text, date, date, text) to authenticated;
