-- Migração 60 (05/12/2026): imagem de fundo (banner) de cada empresa na vitrine da Comunidade.
-- O cartão e a página da empresa mostram o banner atrás da logo. O que a empresa sobe fica no balde público "logos", na pasta dela;
-- as imagens colhidas pela Wise no site de cada empresa ficam no próprio site, com caminho "/comunidade/<empresa>/...".

alter table public.parceiros add column if not exists banner_caminho text;

-- A própria empresa (ou o time de parcerias) grava o caminho do banner; o arquivo fica na pasta da empresa
create or replace function public.definir_banner_parceiro(p_parceiro uuid, p_caminho text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_parcerias() or p_parceiro = public.parceiro_atual()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if p_caminho is not null and split_part(p_caminho, '/', 1) <> p_parceiro::text then
    raise exception 'O banner precisa estar na pasta da empresa.' using errcode = 'P0001';
  end if;
  update public.parceiros set banner_caminho = nullif(btrim(p_caminho), '') where id = p_parceiro;
end $$;
revoke execute on function public.definir_banner_parceiro(uuid, text) from public, anon;
grant execute on function public.definir_banner_parceiro(uuid, text) to authenticated;

-- Vitrine: a lista devolve também o banner (a assinatura muda, então a função é recriada)
drop function if exists public.comunidade_parceiros();
create function public.comunidade_parceiros()
returns table (parceiro_id uuid, nome text, logo_caminho text, banner_caminho text, tipo text, categoria text, categorias text[], chamada text, o_que_faz text,
               para_quem text, nivel text, cliente_grupo boolean, ofertas int, condicoes int, ano_fundacao int, clientes_ativos int,
               cidade text, uf text, propria boolean)
language sql stable security definer set search_path = public as $$
  with acesso as (select public.is_interno() or public.pode_ver_catalogo() as ver, public.parceiro_atual() as eu),
  oferta as (
    select o.parceiro_id, count(*)::int n, count(*) filter (where nullif(btrim(o.condicao), '') is not null)::int c
      from public.ofertas_hub o
     where o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())
     group by o.parceiro_id),
  base as (select p.*, public._pagina(p) pg from public.parceiros_visiveis() p where public.na_comunidade(p))
  select p.id, p.nome_fantasia, p.logo_caminho, p.banner_caminho, p.tipo_parceria,
         (select c.nome from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
           where pc.parceiro_id = p.id order by pc.principal desc, c.nome limit 1),
         coalesce((select array_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                    join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '{}'),
         p.pg->>'chamada', p.pg->>'o_que_faz', p.pg->>'para_quem',
         case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null then
           case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
         p.cliente_grupo, coalesce(o.n, 0),
         case when a.ver or p.id = a.eu then coalesce(o.c, 0) else 0 end,
         (p.pg->>'ano_fundacao')::int, (p.pg->>'clientes_ativos')::int,
         p.cidade, p.uf, p.id = a.eu
    from acesso a, base p
    left join oferta o on o.parceiro_id = p.id
   where public.is_interno() or a.eu is not null
   order by (p.data_assinatura is not null and p.tipo_parceria = 'comercial') desc, coalesce(o.n, 0) desc, p.nome_fantasia
$$;
revoke execute on function public.comunidade_parceiros() from public, anon;
grant execute on function public.comunidade_parceiros() to authenticated;

-- Página da empresa: o mesmo conteúdo da migração 44, com o banner
create or replace function public.comunidade_parceiro(p_parceiro uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  p public.parceiros;
  v_eu uuid := public.parceiro_atual();
  v_ver boolean := public.is_interno() or public.pode_ver_catalogo();
  pg jsonb;
begin
  if not (public.is_interno() or v_eu is not null) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into p from public.parceiros_visiveis() x where x.id = p_parceiro;
  if p.id is null or not public.na_comunidade(p) then return null; end if;
  pg := public._pagina(p);
  return pg || jsonb_build_object(
    'parceiro_id', p.id, 'nome', p.nome_fantasia, 'logo_caminho', p.logo_caminho, 'banner_caminho', p.banner_caminho, 'site', p.site, 'cidade', p.cidade, 'uf', p.uf,
    'tipo', p.tipo_parceria, 'cliente_grupo', p.cliente_grupo,
    'nivel', case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null then
               case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
    'desde', coalesce(p.data_assinatura, p.created_at::date),
    'categorias', coalesce((select jsonb_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                              join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '[]'::jsonb),
    'cases', public._texto_campo(p.id, 'cases'),
    'certificacoes', public._texto_campo(p.id, 'certificacoes_e_selos'),
    'modelo_cobranca', public._texto_campo(p.id, 'modelo_de_cobranca'),
    'ofertas', coalesce((select jsonb_agg(jsonb_build_object(
                  'oferta_id', o.id, 'titulo', o.titulo, 'descricao', o.descricao, 'para_quem', o.para_quem, 'validade', o.validade,
                  'condicao', case when v_ver or p.id = v_eu then o.condicao end,
                  'como_usar', case when v_ver or p.id = v_eu then o.como_usar end) order by o.validada_em desc nulls last)
                from public.ofertas_hub o
               where o.parceiro_id = p.id and o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())), '[]'::jsonb),
    'condicoes_liberadas', v_ver or p.id = v_eu,
    'propria', p.id = v_eu,
    'pode_contatar', v_eu is not null and p.id <> v_eu
  );
end $$;
