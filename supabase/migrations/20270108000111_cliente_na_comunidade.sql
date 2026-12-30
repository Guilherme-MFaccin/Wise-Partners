-- Migração 111 (31/12/2026): a empresa que um parceiro indicou também é uma empresa da Comunidade.
--
-- Ela já aparece na vitrine desde que entra (na_comunidade). Faltava poder ganhar a página dela sem ter aceitado os termos de parceiro, que
-- são só para quem vai indicar.
-- 1. A página abre com os termos aceitos ou quando a empresa veio por um parceiro.
-- 2. A tela Consultoria recebe também o logo de cada empresa e se a página dela já foi montada.
-- 3. consultoria_cliente: a página de um cliente da consultoria em uma leitura só (quanto já foi feito, o que fazer agora, os meses e os
--    objetivos). Os números saem de projeto_empresa e cronograma_empresa, as mesmas contas que a empresa vê.

create or replace function public.trg_pagina_exige_termos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Vale para quem usa o portal. A página que já existe segue editável
  if auth.uid() is not null
     and not exists (select 1 from public.paginas_comunidade g where g.parceiro_id = new.parceiro_id)
     and not exists (select 1 from public.parceiros p where p.id = new.parceiro_id and (p.data_assinatura is not null or p.parceiro_origem_id is not null)) then
    raise exception 'A página na Comunidade abre depois que a empresa aceita os termos de serviço.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.trg_pagina_exige_termos() from public, anon, authenticated;

create or replace function public.empresas_da_consultoria() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(e) || jsonb_build_object(
      'logo', (select p.logo_caminho from public.parceiros p where p.id = e.parceiro_id),
      'pagina', exists (select 1 from public.paginas_comunidade g where g.parceiro_id = e.parceiro_id),
      'projeto', case when e.plano_situacao = 'publicado' then (
        select jsonb_build_object('fase', j->'fase', 'tempo', j->'tempo', 'inicio', j->'inicio', 'fim', j->'fim', 'meta', j->'objetivos'->0,
                 'objetivos', jsonb_array_length(j->'objetivos'),
                 'atencao', (select count(*) from jsonb_array_elements(j->'objetivos') o where o->>'situacao' in ('atrasado', 'atencao')))
          from (select public._projeto_para_parceiro(e.parceiro_id) j) x) end) order by e.criada_em desc)
    from public.empresas_area_cliente() e), '[]'::jsonb);
end $$;

create or replace function public.consultoria_cliente(p_parceiro uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p public.parceiros; pj jsonb; c jsonb; h date := public.hoje();
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = p_parceiro;
  if p.id is null then return null; end if;
  pj := public.projeto_empresa(p.id);
  c := public.cronograma_empresa(p.id);
  return pj || jsonb_build_object(
    'id', p.id, 'logo', p.logo_caminho,
    'origem', (select o.nome_fantasia from public.parceiros o where o.id = p.parceiro_origem_id),
    'indicacao_id', (select i.id from public.indicacoes i where i.empresa_id = p.id order by i.created_at desc limit 1),
    'plano_id', (public._plano_atual(p.id)).id,
    'preparo', exists (select 1 from public.planos_empresa x where x.parceiro_id = p.id and x.situacao in ('gerando', 'rascunho')),
    'na_comunidade', public.na_comunidade(p),
    'pagina', exists (select 1 from public.paginas_comunidade g where g.parceiro_id = p.id),
    'ultimo_acesso', (select max(au.last_sign_in_at) from public.perfis u join auth.users au on au.id = u.id where u.parceiro_id = p.id),
    'mensagens', (select count(*) from public.acompanhamentos m where m.plano_id = (public._plano_atual(p.id)).id),
    -- O que fazer agora: o que passou do prazo, o que já começou e o que vence primeiro. A mesma tarefa em várias contas conta uma vez na lista
    'agora', coalesce((select jsonb_agg(jsonb_build_object('titulo', titulo, 'dono', dono, 'prazo', prazo, 'atrasada', atrasada, 'fazendo', fazendo, 'vezes', vezes) order by n)
        from (select t->>'titulo' titulo, t->>'dono' dono, t->>'prazo' prazo, (t->>'atrasada')::boolean atrasada, t->>'status' = 'fazendo' fazendo, count(*) vezes,
                     row_number() over (order by (t->>'atrasada')::boolean desc, t->>'status' = 'fazendo' desc, t->>'prazo' nulls last, t->>'titulo') n
                from jsonb_array_elements(c->'tarefas') t where t->>'status' <> 'feito' group by 1, 2, 3, 4, 5) x where n <= 6), '[]'::jsonb),
    'meses', coalesce((select jsonb_agg(jsonb_build_object('mes', m->'mes', 'tema', coalesce(m->>'tema', m->>'objetivo'), 'inicio', m->'inicio', 'fim', m->'fim', 'total', k.total, 'feitas', k.feitas, 'atrasadas', k.atrasadas,
          'agora', h between (m->>'inicio')::date and (m->>'fim')::date) order by (m->>'mes')::int)
        from jsonb_array_elements(c->'meses') m
        cross join lateral (select count(*) total, count(*) filter (where t->>'status' = 'feito') feitas, count(*) filter (where (t->>'atrasada')::boolean) atrasadas
                              from jsonb_array_elements(c->'tarefas') t where t->>'mes' = m->>'mes') k), '[]'::jsonb),
    'metas', coalesce((select jsonb_agg(jsonb_build_object('id', o->'id', 'titulo', o->'titulo', 'pct', o->'pct', 'situacao', o->'situacao', 'prazo', o->'prazo') order by n)
        from jsonb_array_elements(public.objetivos_empresa(p.id)) with ordinality x(o, n)), '[]'::jsonb));
end $$;
revoke execute on function public.consultoria_cliente(uuid) from public, anon;
grant execute on function public.consultoria_cliente(uuid) to authenticated;
