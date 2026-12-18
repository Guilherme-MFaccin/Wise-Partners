-- Painel do formulário na Wise (18/12/2026, correção): o tempo por etapa aninhava avg dentro de jsonb_agg
-- e a função falhava inteira. Agora agrupa antes e só depois monta a lista. O resto é igual à migração 86.
create or replace function public.painel_formulario_wise(p_dias int default 90)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_desde timestamptz := now() - make_interval(days => greatest(1, least(p_dias, 3650)));
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'funil', coalesce((select jsonb_agg(f order by f->>'parceiro') from (
        select jsonb_build_object('parceiro', p.nome_fantasia, 'parceiro_id', p.id,
          'visitas', (select count(*) from public.formulario_eventos e where e.parceiro_id = p.id and e.tipo = 'visita' and e.created_at >= v_desde),
          'cadastros', count(c.id),
          'inicios', count(c.id) filter (where c.iniciado_em is not null),
          'conclusoes', count(c.id) filter (where c.formulario_concluido_em is not null),
          'acessos', count(c.id) filter (where c.empresa_id is not null),
          'leads', count(c.id) filter (where c.caminho = 'lead')) f
          from public.parceiros p join public.cadastros_cliente c on c.parceiro_id = p.id and c.created_at >= v_desde
         where not coalesce(p.demonstracao, false)
         group by p.id, p.nome_fantasia) x), '[]'::jsonb),
    'abandono', coalesce((select jsonb_agg(jsonb_build_object('etapa', etapa, 'parados', n) order by n desc) from (
        select coalesce(etapa_atual, 'antes_de_comecar') as etapa, count(*) as n from public.cadastros_cliente
         where formulario_concluido_em is null and caminho in ('solo', 'lead') and created_at >= v_desde
           and parceiro_id not in (select id from public.parceiros where demonstracao)
           and coalesce(ultima_atividade_em, created_at) < now() - interval '24 hours'
         group by 1) a), '[]'::jsonb),
    'tempo', coalesce((select jsonb_agg(jsonb_build_object('etapa', etapa, 'minutos', minutos, 'n', n) order by minutos desc) from (
        select t.key as etapa, round(avg(t.value::text::numeric) / 60, 1) as minutos, count(*) as n
          from public.cadastros_cliente c, jsonb_each(coalesce(c.tempos, '{}'::jsonb)) t
         where c.created_at >= v_desde and jsonb_typeof(t.value) = 'number'
           and c.parceiro_id not in (select id from public.parceiros where demonstracao)
         group by t.key) t), '[]'::jsonb),
    'leads_300k', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'empresa', c.empresa, 'faixa', c.faturamento_faixa,
          'parceiro', p.nome_fantasia, 'em', c.created_at, 'adiantou', c.formulario_concluido_em is not null) order by c.created_at desc)
        from public.cadastros_cliente c left join public.parceiros p on p.id = c.parceiro_id
       where c.caminho = 'lead' and c.created_at >= v_desde and not coalesce(p.demonstracao, false)), '[]'::jsonb),
    'fila', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'empresa', c.empresa, 'parceiro', p.nome_fantasia,
          'media', (c.diagnostico_resultado->>'media')::numeric, 'fraco', c.diagnostico_resultado->>'pilar_mais_fragil',
          'concluido_em', c.formulario_concluido_em, 'empresa_id', c.empresa_id, 'chave', c.chave)
          order by (c.diagnostico_resultado->>'media')::numeric nulls last)
        from public.cadastros_cliente c left join public.parceiros p on p.id = c.parceiro_id
       where c.formulario_concluido_em is not null and c.formulario_concluido_em >= v_desde and not coalesce(p.demonstracao, false)), '[]'::jsonb),
    'pesquisa', jsonb_build_object(
       'aceitaram', (select count(*) from public.cadastros_cliente where pesquisa_aceite and created_at >= v_desde and parceiro_id not in (select id from public.parceiros where demonstracao)),
       'responderam', (select count(*) from public.cadastros_cliente where pesquisa_aceite is not null and created_at >= v_desde and parceiro_id not in (select id from public.parceiros where demonstracao))),
    'toques', (select count(*) from public.formulario_eventos where tipo = 'toque' and created_at >= v_desde and coalesce(parceiro_id, '00000000-0000-0000-0000-000000000000') not in (select id from public.parceiros where demonstracao)));
end $$;
