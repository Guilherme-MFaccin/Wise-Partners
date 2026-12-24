-- 24/12/2026: quadro de RFP por processo de venda. Um escritório de advocacia não faz demonstração e quem vende software não faz visita
-- técnica, então cada etiqueta aponta para um processo de venda, e o processo diz as colunas. Os textos ficam em src/components/rfp/processos.ts.
-- A regra, sem IA: 1) o processo que a Wise escolheu na ficha; 2) o da etiqueta principal; 3) sem etiqueta principal, o da primeira; 4) o geral.

create or replace function public.rfp_etapas_do_processo(p text) returns text[] language sql immutable as $$
  select case p
    when 'sistema' then array['convite', 'reuniao', 'demonstracao', 'instalado', 'proposta', 'contratado']
    when 'projeto' then array['convite', 'reuniao', 'levantamento', 'escopo', 'proposta', 'contratado']
    when 'instalacao' then array['convite', 'reuniao', 'visita', 'projeto', 'proposta', 'contratado']
    when 'caso' then array['convite', 'reuniao', 'documentos', 'analise', 'proposta', 'contratado']
    when 'consultoria' then array['convite', 'reuniao', 'diagnostico', 'proposta', 'contratado']
    when 'criacao' then array['convite', 'reuniao', 'ideia', 'proposta', 'contratado']
    when 'vaga' then array['convite', 'reuniao', 'proposta', 'contratado']
    when 'geral' then array['convite', 'reuniao', 'proposta', 'contratado'] end
$$;

alter table public.categorias add column processo_venda text not null default 'geral' check (public.rfp_etapas_do_processo(processo_venda) is not null);
alter table public.empresas_grupo add column processo_venda text not null default 'geral' check (public.rfp_etapas_do_processo(processo_venda) is not null);
-- Preenchido só quando a etiqueta não conta como a empresa vende de verdade
alter table public.parceiros add column processo_venda text check (processo_venda is null or public.rfp_etapas_do_processo(processo_venda) is not null);
alter table public.rfp_participantes add column marcos jsonb not null default '{}' check (jsonb_typeof(marcos) = 'object');
comment on column public.rfp_participantes.marcos is 'Data das etapas que não têm coluna própria (levantamento, escopo, visita, projeto, documentos, analise, diagnostico, ideia)';

update public.categorias c set processo_venda = m.processo from (values
  ('sistema', array['ERP', 'CRM / força de vendas', 'Atendimento e WhatsApp', 'MES / PCP / Indústria 4.0', 'Software de gestão da manutenção', 'Dados / predição (produtos)']),
  ('projeto', array['BPM / automação / IA', 'Consultoria de implementação de data science e IA (serviço)', 'Infraestrutura / datacenter', 'Segurança da informação']),
  ('instalacao', array['Automação industrial e integradores', 'Eficiência energética']),
  ('caso', array['Jurídico e tributário', 'Contabilidade consultiva', 'Crédito, fomento e incentivos fiscais', 'Cooperativas de crédito', 'Agências de fomento',
                 'SST (saúde e segurança do trabalho)', 'ESG', 'Certificação e registro regulatório', 'Entidades de certificação', 'Metrologia, qualidade e laboratório',
                 'Comércio exterior e logística internacional', 'Instalação no Paraguai']),
  ('consultoria', array['Consultoria de gestão', 'Consultoria de gestão da manutenção', 'Grupos de mentoria e conselhos']),
  ('criacao', array['Design e tecnologia digital', 'Produção audiovisual']),
  ('vaga', array['Recrutamento e RH'])) m(processo, nomes)
 where c.nome = any (m.nomes);
update public.empresas_grupo set processo_venda = case codigo when 'triade' then 'sistema' when 'wise' then 'consultoria' when 'swallow' then 'criacao' else 'geral' end;

create or replace function public._processo_venda(p_parceiro uuid) returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce(p.processo_venda,
    (select c.processo_venda from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
      where pc.parceiro_id = p.id order by pc.principal desc, c.ordem, c.nome limit 1), 'geral')
    from public.parceiros p where p.id = p_parceiro
$$;
revoke execute on function public._processo_venda(uuid) from public, anon, authenticated;

-- O mesmo processo como campo calculado da empresa, para as telas da Wise. Quem lê a linha da empresa já passou pela regra de acesso dela
create or replace function public.processo_rfp(p public.parceiros) returns text language sql stable security definer set search_path to 'public' as $$
  select public._processo_venda(p.id)
$$;
revoke execute on function public.processo_rfp(public.parceiros) from public, anon;
grant execute on function public.processo_rfp(public.parceiros) to authenticated;

CREATE OR REPLACE FUNCTION public.rfp_do_portal()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with eu as (select public.parceiro_atual() id)
  select jsonb_build_object(
    'contato', (select public._contato_wise(eu.id) from eu where eu.id is not null),
    'processo', (select public._processo_venda(eu.id) from eu where eu.id is not null),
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
            'marcos', p.marcos, 'processo', coalesce(public._processo_venda(p.parceiro_id), eg.processo_venda, 'geral'),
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
                                    'resultado_em', p.resultado_em, 'instalado_em', p.instalado_em, 'pago_em', p.pago_em,
                                    'marcos', p.marcos, 'processo', public._processo_venda(eu.id)))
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
  v_processo text; v_futuro boolean := p_marco in ('demonstracao_agendada', 'visita_agendada');
  v_tit text; v_tipo text; v_quando timestamptz := p_data; v_id uuid;
begin
  select * into v from public.rfp_participantes where id = p_participante;
  if not found then raise exception 'Fornecedor não encontrado no RFP.'; end if;
  if not public.pode_gerir_pedido(v.pedido_id) then
    raise exception 'Só a Gestão e o consultor do pedido registram o andamento.' using errcode = '42501';
  end if;
  if p_marco is null or p_marco not in ('reuniao', 'demonstracao', 'demonstracao_agendada', 'proposta', 'finalista', 'escolhido',
                                       'nao_escolhido', 'desistiu', 'noticia', 'instalado', 'pago', 'levantamento', 'escopo', 'visita', 'visita_agendada', 'projeto',
                                       'documentos', 'analise', 'diagnostico', 'ideia') then
    raise exception 'Escolha o que aconteceu.';
  end if;
  -- Etapa de venda só vale para quem vende assim: um escritório de advocacia não faz demonstração
  v_processo := coalesce(public._processo_venda(v.parceiro_id), (select processo_venda from public.empresas_grupo where id = v.empresa_grupo_id), 'geral');
  if p_marco not in ('finalista', 'escolhido', 'nao_escolhido', 'desistiu', 'noticia', 'pago')
     and not replace(p_marco, '_agendada', '') = any (public.rfp_etapas_do_processo(v_processo)) then
    raise exception 'Esta etapa não faz parte do processo de venda de %.', v.nome;
  end if;
  if p_data is null then raise exception 'Diga quando aconteceu.'; end if;
  if v_futuro then
    if p_data <= now() then raise exception '% precisa de uma data futura. Se já aconteceu, escolha a opção que diz que foi feita.', case p_marco when 'visita_agendada' then 'A visita marcada' else 'A demonstração marcada' end; end if;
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
    when 'visita_agendada' then
      update public.rfp_participantes set marcos = marcos || jsonb_build_object('visita', p_data), noticia_em = now() where id = v.id;
      v_tit := format('%s: visita técnica marcada para %s', v.nome, to_char(p_data at time zone 'America/Sao_Paulo', 'DD/MM/YYYY "às" HH24:MI'));
      v_tipo := 'participante'; v_quando := now();
    when 'noticia' then
      update public.rfp_participantes set noticia_em = now() where id = v.id;
      v_tit := v.nome || ': notícia do cliente'; v_tipo := 'noticia';
    when 'finalista', 'escolhido', 'nao_escolhido', 'desistiu' then
      update public.rfp_participantes set situacao = p_marco, situacao_desde = p_data, noticia_em = now(),
             resultado_em = case when p_marco in ('escolhido', 'nao_escolhido', 'desistiu') then v_dia end
       where id = v.id;
      v_tit := format('%s: %s', v.nome, public.rfp_situacao_rotulo(p_marco)); v_tipo := 'participante';
    else
      update public.rfp_participantes set marcos = marcos || jsonb_build_object(p_marco, p_data), noticia_em = now() where id = v.id;
      v_tit := v.nome || ': ' || case p_marco when 'levantamento' then 'levantamento feito' when 'escopo' then 'escopo aprovado pelo cliente'
        when 'visita' then 'visita técnica feita' when 'projeto' then 'projeto aprovado pelo cliente' when 'documentos' then 'recebeu os documentos'
        when 'analise' then 'análise apresentada' when 'diagnostico' then 'diagnóstico apresentado' else 'ideia aprovada pelo cliente' end;
      v_tipo := 'participante';
  end case;

  insert into public.rfp_historico (pedido_id, participante_id, tipo, titulo, texto, visivel_cliente, data, autor_id)
  values (v.pedido_id, v.id, v_tipo, v_tit, v_texto, coalesce(p_visivel_cliente, true), v_quando, auth.uid())
  returning id into v_id;
  perform set_config('wise.rfp_andamento', '', true);
  return v_id;
end $function$;
