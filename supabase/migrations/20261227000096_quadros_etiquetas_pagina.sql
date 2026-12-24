-- 27/12/2026: quadros do parceiro, etiquetas e página da empresa com vídeos e links
-- 1. Clientes: a lista passa a trazer o logo de cada cliente, para o cartão do quadro, e a proposta fica no dia em que foi apresentada.
-- 2. RFP: dois marcos novos depois da proposta (instalado e pago) e o que a página do pedido mostra ao fornecedor.
-- 3. Comunidade: a própria empresa sempre aparece no catálogo dela, a busca lê também as soluções e a empresa escolhe as próprias etiquetas.
-- 4. Página da empresa: vídeo (YouTube, Vimeo, Instagram, TikTok ou arquivo) e link em cada item, partes novas, título e ordem à escolha.

-- 1. Clientes com logo -----------------------------------------------------------------------------------------
create or replace function public._logo_do_cliente(p_id uuid)
 returns text language sql stable security definer set search_path to 'public'
as $function$
  select coalesce(
    (select e.logo_caminho from public.indicacoes i left join public.cadastros_cliente k on k.id = i.cadastro_id
       join public.parceiros e on e.id = coalesce(i.empresa_id, k.empresa_id) where i.id = p_id),
    (select e.logo_caminho from public.cadastros_cliente k join public.parceiros e on e.id = k.empresa_id where k.id = p_id))
$function$;
revoke all on function public._logo_do_cliente(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.parceiro_clientes()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v uuid := public.parceiro_atual();
begin
  if v is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'clientes', coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object('logo_caminho', case when c.visivel then public._logo_do_cliente(c.id) end) order by c.precisa desc, c.ultima_em desc, c.cliente) from public._carteira_parceiro(v) c), '[]'::jsonb),
    'tabela', public._tabela_comissao());
end $function$;

CREATE OR REPLACE FUNCTION public.parceiro_cliente(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    'logo_caminho', case when c.visivel then public._logo_do_cliente(c.id) end);
end $function$;

-- A data da proposta no caminho do cliente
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

-- 2. RFP: instalado e pago --------------------------------------------------------------------------------------
alter table public.rfp_participantes add column if not exists instalado_em date, add column if not exists pago_em date;
comment on column public.rfp_participantes.instalado_em is 'Dia em que a solução ficou instalada e em uso no cliente';
comment on column public.rfp_participantes.pago_em is 'Dia em que o cliente contratou e pagou';

CREATE OR REPLACE FUNCTION public.rfp_do_portal()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with eu as (select public.parceiro_atual() id)
  select jsonb_build_object(
    'contato', (select public._contato_wise(eu.id) from eu where eu.id is not null),
    'como_cliente', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'titulo', coalesce(r.titulo, 'RFP de ' || r.cliente_nome), 'necessidade', r.necessidade, 'etapa', r.etapa,
        'etapa_desde', r.etapa_desde, 'prazo_decisao', r.prazo_decisao, 'requisitos', r.requisitos, 'investimento', r.investimento,
        'consultor', (select jsonb_build_object('nome', pf.nome, 'email', pf.email) from public.perfis pf where pf.id = r.consultor_id),
        'participantes', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', p.id, 'nome', p.nome, 'solucao', p.solucao, 'situacao', p.situacao, 'situacao_desde', p.situacao_desde,
            'proposta_valor', p.proposta_valor, 'proposta_resumo', p.proposta_resumo, 'demonstracao_em', p.demonstracao_em,
            'convite_em', p.convite_em, 'reuniao_em', p.reuniao_em, 'proposta_em', p.proposta_em, 'resultado_em', p.resultado_em, 'instalado_em', p.instalado_em, 'pago_em', p.pago_em,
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
        'cliente_banner', c.banner_caminho, 'cliente_site', c.site, 'cliente_cidade', c.cidade, 'cliente_uf', c.uf,
        'titulo', coalesce(r.titulo, 'RFP de ' || r.cliente_nome), 'necessidade', r.necessidade, 'requisitos', r.requisitos,
        'etapa', r.etapa, 'prazo_decisao', r.prazo_decisao,
        'consultor', (select jsonb_build_object('nome', pf.nome, 'email', pf.email) from public.perfis pf where pf.id = r.consultor_id),
        'minha', jsonb_build_object('nome', p.nome, 'solucao', p.solucao, 'situacao', p.situacao, 'situacao_desde', p.situacao_desde,
                                    'proposta_valor', p.proposta_valor, 'proposta_resumo', p.proposta_resumo, 'demonstracao_em', p.demonstracao_em,
                                    'convite_em', p.convite_em, 'reuniao_em', p.reuniao_em, 'proposta_em', p.proposta_em,
                                    'resultado_em', p.resultado_em, 'instalado_em', p.instalado_em, 'pago_em', p.pago_em))
        order by (r.etapa in ('contratado', 'cancelado')), p.situacao_desde desc)
        from public.rfp_participantes p join public.pedidos_rfp r on r.id = p.pedido_id
        left join public.parceiros c on c.id = r.cliente_parceiro_id, eu
       where eu.id is not null and p.parceiro_id = eu.id and r.etapa <> 'cancelado'), '[]'::jsonb))
$function$;

CREATE OR REPLACE FUNCTION public.rfp_registrar_andamento(p_participante uuid, p_marco text, p_data timestamp with time zone, p_texto text DEFAULT NULL::text, p_visivel_cliente boolean DEFAULT true, p_valor text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
                                       'nao_escolhido', 'desistiu', 'noticia', 'instalado', 'pago') then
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
    when 'instalado' then
      update public.rfp_participantes set instalado_em = v_dia, noticia_em = now() where id = v.id;
      v_tit := v.nome || ': solução instalada e em uso'; v_tipo := 'participante';
    when 'pago' then
      -- Quem pagou foi escolhido: a decisão fica com a mesma data quando ainda não havia uma
      update public.rfp_participantes set pago_em = v_dia, noticia_em = now(), situacao = 'escolhido',
             situacao_desde = case when situacao = 'escolhido' then situacao_desde else p_data end, resultado_em = coalesce(resultado_em, v_dia) where id = v.id;
      v_tit := v.nome || ': contratado e pago'; v_tipo := 'participante';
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
end $function$;

CREATE OR REPLACE FUNCTION public.trg_rfp_participante_depois()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
        'A Wise Makers incluiu a sua empresa como fornecedora num RFP. Veja o que o cliente precisa e as próximas datas.', '/parceiro/rfp/' || new.pedido_id,
        jsonb_build_object('pedido_id', new.pedido_id));
    end if;
  elsif new.situacao is distinct from old.situacao then
    if coalesce(current_setting('wise.rfp_andamento', true), '') <> 'on' then
      insert into public.rfp_historico (pedido_id, participante_id, tipo, titulo, visivel_cliente, autor_id)
      values (new.pedido_id, new.id, 'participante', format('%s: %s', new.nome, public.rfp_situacao_rotulo(new.situacao)), true, auth.uid());
    end if;
    if public._rfp_avisar() and new.parceiro_id is not null and not v_demo then
      perform public.notificar_parceiro(new.parceiro_id, 'rfp_situacao', format('RFP de %s: %s', v_cli, public.rfp_situacao_rotulo(new.situacao)),
        'A sua participação no RFP mudou. Veja os detalhes no portal.', '/parceiro/rfp/' || new.pedido_id, jsonb_build_object('pedido_id', new.pedido_id));
    end if;
    if new.situacao = 'escolhido' and r.etapa = 'contratado' then perform public.rfp_proxima_tarefa(new.pedido_id); end if;
  end if;
  return new;
end $function$;

-- 3. Comunidade ---------------------------------------------------------------------------------------------------
drop function public.comunidade_parceiros();
CREATE OR REPLACE FUNCTION public.comunidade_parceiros()
 RETURNS TABLE(parceiro_id uuid, nome text, logo_caminho text, banner_caminho text, tipo text, categoria text, categorias text[], chamada text, o_que_faz text, para_quem text, nivel text, cliente_grupo boolean, ofertas integer, condicoes integer, ano_fundacao integer, clientes_ativos integer, cidade text, uf text, propria boolean, busca text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with acesso as (select public.is_interno() or public.pode_ver_catalogo() as ver, public.parceiro_atual() as eu),
  oferta as (
    select o.parceiro_id, count(*)::int n, count(*) filter (where nullif(btrim(o.condicao), '') is not null)::int c
      from public.ofertas_hub o
     where o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())
     group by o.parceiro_id),
  base as (select p.*, public._pagina(p) pg from public.parceiros_visiveis() p where public.na_comunidade(p) or p.id = (select public.parceiro_atual()))
  select p.id, p.nome_fantasia, p.logo_caminho, p.banner_caminho, p.tipo_parceria,
         (select c.nome from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
           where pc.parceiro_id = p.id order by pc.principal desc, c.nome limit 1),
         coalesce((select array_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                    join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '{}'),
         p.pg->>'chamada', p.pg->>'o_que_faz', p.pg->>'para_quem',
         case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null and p.select_desde is not null then
           case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
         p.cliente_grupo, coalesce(o.n, 0),
         case when a.ver or p.id = a.eu then coalesce(o.c, 0) else 0 end,
         (p.pg->>'ano_fundacao')::int, (p.pg->>'clientes_ativos')::int,
         p.cidade, p.uf, p.id = a.eu,
         concat_ws(' ', p.pg->>'segmentos', (select string_agg(concat_ws(' ', x->>'titulo', x->>'descricao'), ' ') from jsonb_array_elements(p.pg->'solucoes') x))
    from acesso a, base p
    left join oferta o on o.parceiro_id = p.id
   where public.is_interno() or a.eu is not null
   order by (p.data_assinatura is not null and p.tipo_parceria = 'comercial') desc, coalesce(o.n, 0) desc, p.nome_fantasia
$function$;
revoke all on function public.comunidade_parceiros() from public, anon;
grant execute on function public.comunidade_parceiros() to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.comunidade_parceiro(p_parceiro uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.parceiros;
  v_eu uuid := public.parceiro_atual();
  v_ver boolean := public.is_interno() or public.pode_ver_catalogo();
  pg jsonb;
begin
  if not (public.is_interno() or v_eu is not null) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into p from public.parceiros_visiveis() x where x.id = p_parceiro;
  if p.id is null or not (public.na_comunidade(p) or p.id is not distinct from v_eu) then return null; end if;
  pg := public._pagina(p);
  return pg || jsonb_build_object(
    'parceiro_id', p.id, 'nome', p.nome_fantasia, 'logo_caminho', p.logo_caminho, 'banner_caminho', p.banner_caminho, 'site', p.site, 'cidade', p.cidade, 'uf', p.uf, 'cor_principal', p.cor_principal, 'cor_destaque', p.cor_destaque, 'cor_fundo', p.cor_fundo,
    'tipo', p.tipo_parceria, 'cliente_grupo', p.cliente_grupo,
    'nivel', case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null and p.select_desde is not null then
               case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
    'desde', coalesce(p.data_assinatura, p.created_at::date),
    'categorias', coalesce((select jsonb_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                              join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '[]'::jsonb),
    'cases', public._texto_campo(p.id, 'cases'),
    'certificacoes', public._texto_campo(p.id, 'certificacoes_e_selos'),
    'modelo_cobranca', public._texto_campo(p.id, 'modelo_de_cobranca'),
    'ofertas', coalesce((select jsonb_agg(jsonb_build_object(
                  'oferta_id', o.id, 'titulo', o.titulo, 'descricao', o.descricao, 'para_quem', o.para_quem, 'validade', o.validade,
                  'preco_de', case when v_ver or p.id = v_eu then o.preco_de end, 'preco_por', case when v_ver or p.id = v_eu then o.preco_por end,
                  'condicao', case when v_ver or p.id = v_eu then o.condicao end,
                  'como_usar', case when v_ver or p.id = v_eu then o.como_usar end) order by o.validada_em desc nulls last)
                from public.ofertas_hub o
               where o.parceiro_id = p.id and o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())), '[]'::jsonb),
    'condicoes_liberadas', v_ver or p.id = v_eu,
    'propria', p.id = v_eu,
    'pode_contatar', v_eu is not null and p.id <> v_eu
  );
end $function$;

-- 4. Página da empresa ----------------------------------------------------------------------------------------------
-- Vídeo que a página sabe mostrar: YouTube, Vimeo, Instagram, TikTok ou um arquivo na pasta da empresa
create or replace function public._video_da_pagina(p text, p_pasta uuid)
 returns boolean language sql immutable set search_path to 'public'
as $function$
  select p ~* '^https://((www\.|m\.)?youtube\.com|youtu\.be|(www\.|player\.)?vimeo\.com)/\S{3,250}$'
      or p ~* '^https://(www\.)?instagram\.com/([\w.]+/)?(reel|reels|p|tv)/[\w-]{5,}\S*$'
      or p ~* '^https://(www\.|m\.)?tiktok\.com/@[\w.-]+/video/\d{8,}\S*$'
      or (split_part(p, '/', 1) = p_pasta::text and position('..' in p) = 0 and p ~* '^[^/]+/[\w.-]+\.(mp4|webm|mov)$')
$function$;
revoke all on function public._video_da_pagina(text, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public._pagina(p parceiros)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with pg as (select * from public.paginas_comunidade where parceiro_id = p.id),
  cat as (select c.nome from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
           where pc.parceiro_id = p.id order by pc.principal desc, c.nome limit 1),
  seg as (select nullif(btrim(m.segmento), '') s from public.membros_comunidade m where m.parceiro_id = p.id limit 1),
  ct as (select conteudo c from pg),
  lugar as (select nullif(concat_ws(', ', nullif(btrim(p.cidade), ''), nullif(btrim(p.uf), '')), '') l)
  select jsonb_build_object(
    'chamada', coalesce((select c->>'chamada' from ct), (select chamada from pg), (select nome from cat), (select s from seg)),
    'o_que_faz', coalesce((select c->>'o_que_faz' from ct), public._texto_campo(p.id, 'o_que_faz'), (select o_que_faz from pg),
       case when p.tipo_parceria = 'cliente'
            then format('%s é uma empresa da Comunidade Wise Partners%s%s.', p.nome_fantasia,
                        coalesce(' que atua em ' || lower((select s from seg)), ''), coalesce(', de ' || (select l from lugar), ''))
            when p.tipo_parceria = 'institucional'
            then format('%s é uma entidade parceira do Wise Partners%s%s.', p.nome_fantasia,
                        coalesce(' na área de ' || lower((select nome from cat)), ''), coalesce(', de ' || (select l from lugar), ''))
            else format('%s é uma empresa de %s%s.', p.nome_fantasia, coalesce(lower((select nome from cat)), 'soluções para empresas'),
                        coalesce(', de ' || (select l from lugar), '')) end),
    'para_quem', coalesce((select c->>'para_quem' from ct), public._texto_campo(p.id, 'para_quem'), (select para_quem from pg)),
    'diferenciais', coalesce(public._texto_campo(p.id, 'diferenciais'), public._lista_texto((select diferenciais from pg))),
    'segmentos', coalesce(public._texto_campo(p.id, 'segmentos'), replace(public._lista_texto((select segmentos from pg)), E'\n', ', ')),
    'regioes', coalesce((select c->>'regioes' from ct), public._texto_campo(p.id, 'regioes'), (select regioes from pg)),
    'solucoes', coalesce((select c->'solucoes' from ct), (select solucoes from pg), '[]'::jsonb),
    'ano_fundacao', coalesce((select (c->>'ano_fundacao')::int from ct), case when public._texto_campo(p.id, 'ano_de_fundacao') ~ '^\d{4}$' then public._texto_campo(p.id, 'ano_de_fundacao')::int end,
                             (select ano_fundacao from pg)),
    'clientes_ativos', coalesce((select (c->>'clientes_ativos')::int from ct), case when public._texto_campo(p.id, 'clientes_ativos') ~ '^\d{1,7}$' then public._texto_campo(p.id, 'clientes_ativos')::int end,
                                (select clientes_ativos from pg))) || jsonb_build_object(
    -- 26/12/2026: a página virou uma landing page de ordem fixa. O que a empresa escreve no lugar fica em conteudo e vale primeiro
    'beneficios', coalesce((select c->'beneficios' from ct),
       (select jsonb_agg(jsonb_build_object('titulo', btrim(x), 'texto', null)) from regexp_split_to_table(
          coalesce(public._texto_campo(p.id, 'diferenciais'), public._lista_texto((select diferenciais from pg)), ''), E'\n') x where btrim(x) <> ''), '[]'::jsonb),
    'video', (select c->>'video' from ct),
    'passos', coalesce((select c->'passos' from ct), '[]'::jsonb), 'planos', coalesce((select c->'planos' from ct), '[]'::jsonb),
    'casos', coalesce((select c->'casos' from ct), '[]'::jsonb), 'depoimentos', coalesce((select c->'depoimentos' from ct), '[]'::jsonb),
    'fotos', coalesce((select c->'fotos' from ct), '[]'::jsonb), 'clientes', coalesce((select c->'clientes' from ct), '[]'::jsonb),
    'indicadores', coalesce((select c->'indicadores' from ct), '[]'::jsonb), 'equipe', coalesce((select c->'equipe' from ct), '[]'::jsonb),
    'materiais', coalesce((select c->'materiais' from ct), '[]'::jsonb), 'livres', coalesce((select c->'livres' from ct), '[]'::jsonb),
    'titulos', coalesce((select c->'titulos' from ct), '{}'::jsonb), 'ordem', coalesce((select c->'ordem' from ct), '[]'::jsonb),
    'perguntas', coalesce((select c->'perguntas' from ct), '[]'::jsonb),
    'secoes', coalesce((select c->'secoes' from ct), '{}'::jsonb))
$function$;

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
      if k = 'imagem' and t is not null and (split_part(t, '/', 1) <> p_pasta::text or position('..' in t) > 0) then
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

-- Etiquetas (categorias) que a própria empresa escolhe. A empresa pode estar em várias ao mesmo tempo; a principal só muda se sair da lista
create or replace function public._salvar_etiquetas(p_parceiro uuid, p_nomes jsonb)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare v_ids uuid[]; n int;
begin
  if jsonb_typeof(p_nomes) is distinct from 'array' then raise exception 'Escolha pelo menos uma etiqueta.' using errcode = 'P0001'; end if;
  n := jsonb_array_length(p_nomes);
  if n = 0 then raise exception 'Deixe pelo menos uma etiqueta: é por ela que as empresas acham você.' using errcode = 'P0001'; end if;
  if n > 10 then raise exception 'Escolha até 10 etiquetas.' using errcode = 'P0001'; end if;
  select array_agg(x.id order by x.ordem) into v_ids from (
    select distinct on (t.nome) c.id, t.ordem from jsonb_array_elements_text(p_nomes) with ordinality t(nome, ordem)
      join public.categorias c on c.nome = t.nome
       and (c.ativa and c.tipo = 'comercial' or exists (select 1 from public.parceiro_categorias pc where pc.parceiro_id = p_parceiro and pc.categoria_id = c.id))
     order by t.nome, (c.tipo = 'comercial') desc) x;
  if coalesce(cardinality(v_ids), 0) <> n then raise exception 'Uma das etiquetas não existe mais. Atualize a tela.' using errcode = 'P0001'; end if;
  delete from public.parceiro_categorias where parceiro_id = p_parceiro and not categoria_id = any (v_ids);
  insert into public.parceiro_categorias (parceiro_id, categoria_id, principal) select p_parceiro, x, false from unnest(v_ids) x on conflict do nothing;
  if not exists (select 1 from public.parceiro_categorias where parceiro_id = p_parceiro and principal) then
    update public.parceiro_categorias set principal = true where parceiro_id = p_parceiro and categoria_id = v_ids[1];
  end if;
end $function$;
revoke all on function public._salvar_etiquetas(uuid, jsonb) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.salvar_pagina_comunidade(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c_partes constant text[] := array['video', 'para_quem', 'solucoes', 'beneficios', 'passos', 'oferta', 'planos', 'casos', 'depoimentos', 'clientes', 'fotos',
                                    'numeros', 'equipe', 'livres', 'materiais', 'perguntas'];
  v_eu uuid := public.parceiro_atual(); k text; c jsonb := '{}'; n int;
  c_textos constant jsonb := '{"chamada":120,"o_que_faz":600,"para_quem":400,"regioes":120}';
  c_listas constant jsonb := '{
    "beneficios": {"max": 8, "campos": {"titulo": 80, "texto": 200}},
    "solucoes": {"max": 9, "campos": {"titulo": 80, "descricao": 300, "imagem": 300, "video": 300, "link": 300}},
    "passos": {"max": 6, "campos": {"titulo": 80, "texto": 200}},
    "planos": {"max": 4, "campos": {"nome": 60, "preco": 60, "detalhe": 200, "itens": 400, "link": 300}},
    "casos": {"max": 9, "campos": {"cliente": 80, "numero": 20, "resultado": 300, "detalhe": 800, "imagem": 300, "video": 300, "link": 300}},
    "depoimentos": {"max": 6, "campos": {"texto": 400, "autor": 80, "cargo": 100, "imagem": 300, "video": 300}},
    "clientes": {"max": 12, "campos": {"nome": 60, "imagem": 300, "link": 300}},
    "fotos": {"max": 12, "campos": {"imagem": 300, "video": 300, "legenda": 100, "link": 300}},
    "indicadores": {"max": 4, "campos": {"valor": 20, "rotulo": 60}},
    "equipe": {"max": 8, "campos": {"nome": 60, "cargo": 80, "imagem": 300, "link": 300}},
    "materiais": {"max": 8, "campos": {"titulo": 80, "descricao": 200, "link": 300}},
    "livres": {"max": 4, "campos": {"titulo": 80, "texto": 1200, "imagem": 300, "video": 300, "link": 300, "botao": 40}},
    "perguntas": {"max": 10, "campos": {"pergunta": 140, "resposta": 500}}}';
begin
  if v_eu is null then raise exception 'Só a própria empresa edita a página.' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'Nada para salvar.' using errcode = 'P0001'; end if;
  for k in select jsonb_object_keys(p) loop
    if c_textos ? k then
      c := c || jsonb_build_object(k, public._texto_curto(p->>k, (c_textos->>k)::int, 'O texto'));
    elsif c_listas ? k then
      c := c || jsonb_build_object(k, public._lista_pagina(p->k, (c_listas->k->>'max')::int, c_listas->k->'campos', v_eu, 'esta parte da página'));
    elsif k = 'video' then
      if nullif(btrim(p->>k), '') is not null and not public._video_da_pagina(btrim(p->>k), v_eu) then
        raise exception 'Cole o link de um vídeo do YouTube, do Vimeo, do Instagram ou do TikTok.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, nullif(btrim(p->>k), ''));
    elsif k in ('ano_fundacao', 'clientes_ativos') then
      if nullif(btrim(p->>k), '') is not null and p->>k !~ '^\d{1,7}$' then raise exception 'Use só números.' using errcode = 'P0001'; end if;
      n := nullif(btrim(p->>k), '')::int;
      if k = 'ano_fundacao' and n is not null and n not between 1800 and extract(year from public.hoje())::int then
        raise exception 'Confira o ano de fundação.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, n);
    elsif k = 'secoes' then
      if jsonb_typeof(p->k) is distinct from 'object' or exists (select 1 from jsonb_each(p->k) s
           where s.key not in ('video', 'passos', 'oferta', 'planos', 'casos', 'depoimentos', 'clientes', 'fotos', 'numeros', 'equipe', 'materiais', 'livres', 'perguntas') or jsonb_typeof(s.value) <> 'boolean') then
        raise exception 'Confira as partes da página.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, coalesce((select conteudo->'secoes' from public.paginas_comunidade where parceiro_id = v_eu), '{}'::jsonb) || (p->k));
    elsif k = 'titulos' then
      if jsonb_typeof(p->k) is distinct from 'object' or exists (select 1 from jsonb_object_keys(p->k) x where not x = any (c_partes)) then
        raise exception 'Confira os títulos da página.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, coalesce((select conteudo->'titulos' from public.paginas_comunidade where parceiro_id = v_eu), '{}'::jsonb)
                || (select coalesce(jsonb_object_agg(x.key, public._texto_curto(x.value, 60, 'O título')), '{}'::jsonb) from jsonb_each_text(p->k) x));
    elsif k = 'ordem' then
      if jsonb_typeof(p->k) is distinct from 'array' or exists (select 1 from jsonb_array_elements_text(p->k) x where not x = any (c_partes))
         or (select count(*) <> count(distinct x) from jsonb_array_elements_text(p->k) x) then
        raise exception 'Confira a ordem das partes.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, p->k);
    elsif k = 'etiquetas' then
      perform public._salvar_etiquetas(v_eu, p->k);
    else
      raise exception 'Esta parte da página não existe.' using errcode = 'P0001';
    end if;
  end loop;
  if c = '{}'::jsonb then return; end if;
  -- Texto apagado volta para o que a Wise tem no cadastro
  insert into public.paginas_comunidade (parceiro_id, conteudo, atualizada_em, atualizada_por) values (v_eu, jsonb_strip_nulls(c), now(), auth.uid())
  on conflict (parceiro_id) do update set conteudo = jsonb_strip_nulls(paginas_comunidade.conteudo || c), atualizada_em = now(), atualizada_por = auth.uid();
end $function$;
