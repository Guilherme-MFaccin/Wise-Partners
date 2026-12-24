-- 28/12/2026: em que etapa do programa cada cliente indicado está (nove etapas) e o acompanhamento que o parceiro vê na página do cliente.
-- O parceiro recebe percentuais, contagens e o título das tarefas. Descrição, critério, passo a passo e o conteúdo das aulas nunca saem daqui.

-- 1. Marcos que só o time da Wise sabe -----------------------------------------------------------------------------
alter table public.indicacoes
  add column if not exists cliente_respondeu_em date,
  add column if not exists dados_recebidos_em date,
  add column if not exists diagnostico_enviado_em date;
comment on column public.indicacoes.cliente_respondeu_em is 'Dia em que o cliente respondeu ao primeiro contato da Wise';
comment on column public.indicacoes.dados_recebidos_em is 'Dia em que o cliente terminou de mandar as informações no grupo';
comment on column public.indicacoes.diagnostico_enviado_em is 'Dia em que o diagnóstico foi enviado no grupo';

-- 2. A empresa do cliente e o programa dela ------------------------------------------------------------------------
create or replace function public._empresa_do_cliente(p_id uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select coalesce(i.empresa_id, k.empresa_id, (select pl.parceiro_id from public.planos_empresa pl
              where (pl.indicacao_id = i.id or pl.cadastro_id = i.cadastro_id) and pl.parceiro_id is not null order by pl.publicado_em desc nulls last limit 1))
       from public.indicacoes i left join public.cadastros_cliente k on k.id = i.cadastro_id where i.id = p_id),
    (select k.empresa_id from public.cadastros_cliente k where k.id = p_id))
$$;

-- Aulas do programa: as que as tarefas do plano pedem e, quando o plano pede a imersão, as da trilha da imersão. Vale quem assistiu
-- em qualquer conta da empresa.
create or replace function public._aulas_do_programa(p_empresa uuid) returns table (total int, vistas int, abertas int, ultima timestamptz)
language sql stable security definer set search_path = public as $$
  with aulas as (
    select t.conteudo_id id from public.tarefas_empresa t where t.parceiro_id = p_empresa and t.conteudo_id is not null
    union
    select i.conteudo_id from public.formacao_trilha_itens i join public.formacao_trilhas f on f.id = i.trilha_id
     where f.slug = 'imersao-wise-makers' and exists (select 1 from public.tarefas_empresa t where t.parceiro_id = p_empresa and t.aula_codigo = 'IMS')
  ), prog as (
    select x.conteudo_id, max(x.concluido_em) concluido, max(greatest(x.concluido_em, x.ultimo_acesso)) acesso
      from public.formacao_progresso x join public.perfis f on f.id = x.perfil_id where f.parceiro_id = p_empresa group by x.conteudo_id
  )
  select (select count(*)::int from aulas), (select count(*)::int from aulas a join prog on prog.conteudo_id = a.id where prog.concluido is not null),
         (select count(*)::int from aulas a join prog on prog.conteudo_id = a.id), (select max(acesso) from prog)
$$;

-- 3. A etapa: vale a mais adiantada que os registros provam. Nulo quando a venda não segue o programa da Wise ------------
create or replace function public._passo_do_cliente(p_id uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  i public.indicacoes; k public.cadastros_cliente; a record;
  v_emp uuid; v_plano boolean; v_uso boolean; v_dados boolean;
  v_hoje date := public.hoje();
begin
  select * into i from public.indicacoes x where x.id = p_id;
  if i.id is null then
    select c.* into k from public.cadastros_cliente c where c.id = p_id;
    if k.id is null then return null; end if;
    if not coalesce(k.autoriza_parceiro, false) then return 'indicado'; end if;
  else
    if i.sentido <> 'parceiro_para_grupo' or not exists (select 1 from public.empresas_grupo e where e.id = i.empresa_grupo_id and e.codigo = 'wise') then return null; end if;
    if not public.cadastro_mostra_andamento(i.cadastro_id) then return 'indicado'; end if;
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
end $$;

-- 4. O acompanhamento -------------------------------------------------------------------------------------------------
-- Tarefa igual em várias unidades aparece uma vez, com a quantidade. A tarefa de assistir a uma aula entra sem o nome da aula.
create or replace function public._acompanhamento_do_cliente(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_emp uuid := public._empresa_do_cliente(p_id); a record; v jsonb;
begin
  if v_emp is null or not exists (select 1 from public.planos_empresa pl where pl.parceiro_id = v_emp and pl.situacao = 'publicado') then return null; end if;
  select * into a from public._aulas_do_programa(v_emp);
  with t as (
    select x.id, case when x.titulo ~* '^assistir\M' then 'Assistir a uma aula do programa' else x.titulo end titulo, x.status, x.prazo,
           x.status <> 'feito' and x.prazo < public.hoje() atrasada, x.concluida_em, x.ordem, coalesce(x.mes, 1) mes
      from public.tarefas_empresa x where x.parceiro_id = v_emp
  ), g as (
    select titulo, status, atrasada, mes, min(prazo) prazo, max(concluida_em) concluida, count(*) quantas, min(ordem) ordem from t group by titulo, status, atrasada, mes
  )
  select jsonb_build_object(
    'aulas', jsonb_build_object('total', a.total, 'vistas', a.vistas, 'abertas', a.abertas, 'pct', case when a.total > 0 then round(100.0 * a.vistas / a.total) end),
    'tarefas', (select jsonb_build_object('total', count(*), 'feitas', count(*) filter (where status = 'feito'), 'fazendo', count(*) filter (where status = 'fazendo'),
                  'atrasadas', count(*) filter (where atrasada), 'pct', case when count(*) > 0 then round(100.0 * count(*) filter (where status = 'feito') / count(*)) end,
                  'proximo_prazo', min(prazo) filter (where status <> 'feito' and prazo >= public.hoje())) from t),
    'ultima_atividade', greatest(a.ultima, (select max(concluida_em) from t)),
    'quadro', coalesce((select jsonb_agg(jsonb_build_object('titulo', titulo, 'status', status, 'atrasada', atrasada, 'prazo', prazo, 'quantas', quantas)
                order by case when status = 'feito' then concluida end desc nulls last, atrasada desc, prazo nulls last, ordem) from g), '[]'::jsonb)) into v;
  return v;
end $$;

-- 5. As duas telas do parceiro -------------------------------------------------------------------------------------------
create or replace function public.parceiro_clientes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.parceiro_atual();
begin
  if v is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'clientes', coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object('passo', public._passo_do_cliente(c.id),
         'logo_caminho', case when c.visivel then public._logo_do_cliente(c.id) end) order by c.precisa desc, c.ultima_em desc, c.cliente) from public._carteira_parceiro(v) c), '[]'::jsonb),
    'tabela', public._tabela_comissao());
end $$;

create or replace function public.parceiro_cliente(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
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
    'necessidade', (select i.necessidade from public.indicacoes i where i.id = c.id and c.visivel),
    'logo_caminho', case when c.visivel then public._logo_do_cliente(c.id) end,
    'passo', public._passo_do_cliente(c.id),
    'acompanhamento', case when c.visivel and c.sentido = 'parceiro_para_grupo' and c.destino_codigo = 'wise' then public._acompanhamento_do_cliente(c.id) end);
end $$;

revoke all on function public._empresa_do_cliente(uuid), public._aulas_do_programa(uuid), public._passo_do_cliente(uuid), public._acompanhamento_do_cliente(uuid) from public, anon, authenticated;

-- 6. A ilustração de cada pergunta da prova -----------------------------------------------------------------------------
-- A figura mora no portal (src/components/curso/FigurasProva.tsx); aqui fica só a chave de qual usar. Vale para qualquer prova.
alter table public.trilha_perguntas add column if not exists figura text check (figura ~ '^[a-z0-9-]{2,40}$');
comment on column public.trilha_perguntas.figura is 'Chave do esquema que ilustra a pergunta na tela da prova';
update public.trilha_perguntas p set figura = f.figura
  from (values
    ('O que a Wise Makers faz?', 'o-que-faz'),
    ('No método MCP da Wise, %', 'mcp'),
    ('Quais são os dois ganhos %', 'dois-ganhos'),
    ('Qual destas empresas está no perfil de cliente ideal para %', 'perfil-ideal'),
    ('Uma empresa menor, abaixo do perfil, %', 'empresa-menor'),
    ('Além do faturamento e do número %', 'alem-do-tamanho'),
    ('Um cliente usa pouco a ferramenta %', 'uso-baixo'),
    ('Você presta um serviço e quer achar %', 'conversa-servico'),
    ('Onde você gera o seu link %', 'onde-link'),
    ('Apareceu uma oportunidade. %', 'antes-do-link'),
    ('O cliente preencheu o formulário. %', 'depois-do-formulario'),
    ('Um cliente que fatura R$ 180 mil %', 'caminho-180'),
    ('No caminho com consultor, %', 'grupo-whatsapp'),
    ('Por quanto tempo a sua indicação %', 'protecao'),
    ('Um cliente indicado por você fecha um projeto pontual %', 'comissao-pontual'),
    ('Um cliente fecha um projeto contínuo %', 'comissao-continuo'),
    ('Quando o parceiro passa do nível Select %', 'select-premium'),
    ('O que leva o parceiro ao nível Elite %', 'elite')
  ) f(enunciado, figura), public.trilhas t
 where t.id = p.trilha_id and t.chave = 'como_vender' and p.enunciado like f.enunciado;

-- 7. A página da empresa também aceita as imagens que a Wise guarda no site, só da pasta da própria empresa -------------------
CREATE OR REPLACE FUNCTION public._lista_pagina(v jsonb, p_max integer, p_campos jsonb, p_pasta uuid, p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare x jsonb; o jsonb; k text; t text; r jsonb := '[]'; cheio boolean;
begin
  if jsonb_typeof(v) is distinct from 'array' then raise exception 'Confira %.', p_nome using errcode = 'P0001'; end if;
  for x in select * from jsonb_array_elements(v) loop
    o := '{}'; cheio := false;
    for k in select jsonb_object_keys(p_campos) loop
      t := public._texto_curto(x->>k, (p_campos->>k)::int, 'Um texto de ' || p_nome);
      if k = 'imagem' and t is not null and (position('..' in t) > 0 or not (split_part(t, '/', 1) = p_pasta::text or starts_with(t, '/comunidade/' || p_pasta::text || '/'))) then
        raise exception 'A imagem precisa estar na pasta da empresa.' using errcode = 'P0001';
      end if;
      if k = 'video' and t is not null and not public._video_da_pagina(t, p_pasta) then
        raise exception 'Cole o link de um vídeo do YouTube, do Vimeo, do Instagram ou do TikTok.' using errcode = 'P0001';
      end if;
      if k = 'link' and t is not null and t !~* '^https?://[^\s"<>]+\.[^\s"<>]+$'
         and not (split_part(t, '/', 1) = p_pasta::text and position('..' in t) = 0 and t ~* '^[^/]+/[\w.-]+\.pdf$') then
        raise exception 'Confira o link: ele começa com https://.' using errcode = 'P0001';
      end if;
      cheio := cheio or t is not null;
      o := o || jsonb_build_object(k, t);
    end loop;
    if cheio then r := r || jsonb_build_array(o); end if;
  end loop;
  if jsonb_array_length(r) > p_max then raise exception 'Até % em %.', p_max, p_nome using errcode = 'P0001'; end if;
  return r;
end $function$;
