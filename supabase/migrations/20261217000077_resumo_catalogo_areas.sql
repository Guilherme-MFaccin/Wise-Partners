-- 17/12/2026: a página /parceiros mostra o catálogo por área. O resumo público da comunidade passa a trazer quantas empresas
-- há em cada área e, só das que autorizaram o uso da marca (parceiros.autorizacao_marca), o nome, o logo e a área.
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
    select p.id, p.nome_fantasia, p.razao_social, p.logo_caminho, p.autorizacao_marca, c.area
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
    'marcas', coalesce((select jsonb_agg(jsonb_build_object('nome', coalesce(nome_fantasia, razao_social), 'logo', logo_caminho, 'area', area)
        order by coalesce(nome_fantasia, razao_social)) from empresas where autorizacao_marca and logo_caminho is not null), '[]'::jsonb))
$function$;
