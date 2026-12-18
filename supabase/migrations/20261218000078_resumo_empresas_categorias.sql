-- 18/12/2026: a página /parceiros mostra a lista de todas as empresas da comunidade, agrupadas por área, com as categorias
-- de cada área (inclusive as que ainda não têm empresa, para quem quiser ser a primeira). A pedido do patrocinador, a lista
-- mostra o nome e o logo de todas as empresas visíveis com categoria, sem depender de parceiros.autorizacao_marca.
CREATE OR REPLACE FUNCTION public.resumo_comunidade()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with ofertas as (
    select o.*, p.id pid from public.ofertas_hub o join public.parceiros_visiveis() p on p.id = o.parceiro_id
     where o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje()) and public.pode_ofertar(p.id)),
  empresas as (
    select p.id, coalesce(p.nome_fantasia, p.razao_social) nome, p.logo_caminho, p.autorizacao_marca,
           c.area, coalesce(c.nome_curto, c.nome) categoria
      from public.parceiros_visiveis() p
      join public.parceiro_categorias pc on pc.parceiro_id = p.id and pc.principal
      join public.categorias c on c.id = pc.categoria_id)
  select jsonb_build_object(
    'ofertas', (select count(*) from ofertas),
    'empresas_ofertando', (select count(distinct pid) from ofertas),
    'membros', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'cliente' or p.data_assinatura is not null),
    'categorias', coalesce((select jsonb_agg(nome order by n desc, nome) from (
        select c.nome, count(*) n from ofertas o join public.parceiro_categorias pc on pc.parceiro_id = o.pid and pc.principal
          join public.categorias c on c.id = pc.categoria_id group by c.nome order by n desc, c.nome limit 12) x), '[]'::jsonb),
    'areas', coalesce((select jsonb_agg(jsonb_build_object('area', area, 'empresas', n) order by n desc, area) from (
        select area, count(*) n from empresas group by area) a), '[]'::jsonb),
    'marcas', coalesce((select jsonb_agg(jsonb_build_object('nome', nome, 'logo', logo_caminho, 'area', area) order by nome)
        from empresas where autorizacao_marca and logo_caminho is not null), '[]'::jsonb),
    'empresas', coalesce((select jsonb_agg(jsonb_build_object('nome', nome, 'logo', logo_caminho, 'area', area, 'categoria', categoria)
        order by nome) from empresas), '[]'::jsonb),
    'categorias_area', coalesce((select jsonb_agg(jsonb_build_object('area', c.area, 'categoria', coalesce(c.nome_curto, c.nome),
        'empresas', (select count(*) from empresas e where e.area = c.area and e.categoria = coalesce(c.nome_curto, c.nome)))
        order by c.area, coalesce(c.nome_curto, c.nome)) from public.categorias c where c.ativa and c.area is not null), '[]'::jsonb))
$function$;
