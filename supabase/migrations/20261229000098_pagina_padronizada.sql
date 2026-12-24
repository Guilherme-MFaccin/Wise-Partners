-- 29/12/2026: a página da empresa na Comunidade tem a mesma estrutura para todas. O título e a ordem das partes não mudam mais por empresa;
-- cada uma só escolhe se mostra ou esconde as opcionais. Entra a parte Com o que trabalha (canais, sistemas, marcas, países ou áreas), que serve
-- a qualquer tipo de empresa.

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
    'atuacao', coalesce((select c->'atuacao' from ct), '[]'::jsonb),
    -- Vazios de propósito: a tela antiga ainda aberta em algum navegador lê os dois
    'titulos', '{}'::jsonb, 'ordem', '[]'::jsonb,
    'perguntas', coalesce((select c->'perguntas' from ct), '[]'::jsonb),
    'secoes', coalesce((select c->'secoes' from ct), '{}'::jsonb))
$function$;

CREATE OR REPLACE FUNCTION public.salvar_pagina_comunidade(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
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
    "atuacao": {"max": 12, "campos": {"nome": 60, "imagem": 300, "link": 300}},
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
           where s.key not in ('video', 'passos', 'oferta', 'planos', 'casos', 'depoimentos', 'clientes', 'fotos', 'numeros', 'equipe', 'materiais', 'livres', 'perguntas', 'atuacao') or jsonb_typeof(s.value) <> 'boolean') then
        raise exception 'Confira as partes da página.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, coalesce((select conteudo->'secoes' from public.paginas_comunidade where parceiro_id = v_eu), '{}'::jsonb) || (p->k));
    elsif k in ('titulos', 'ordem') then
      raise exception 'O título e a ordem das partes são os mesmos para todas as empresas. Atualize a tela.' using errcode = 'P0001';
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

-- Os títulos e as ordens escolhidos antes deixam de valer
update public.paginas_comunidade set conteudo = conteudo - 'titulos' - 'ordem' where conteudo ?| array['titulos', 'ordem'];
