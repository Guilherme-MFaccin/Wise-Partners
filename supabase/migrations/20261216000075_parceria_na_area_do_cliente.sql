-- Parceria em evidência na área da empresa (16/12/2026): a empresa que chegou por um parceiro vê o que esse parceiro
-- faz, com o texto da página dele na Comunidade, e o site. marca_atual ganha esses campos; o resto fica igual.
create or replace function public.marca_atual() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when m.id is null then null else jsonb_build_object(
    'parceiro_id', m.id, 'nome', m.nome_fantasia, 'logo_caminho', m.logo_caminho, 'banner_caminho', m.banner_caminho,
    'cor_principal', m.cor_principal, 'cor_destaque', m.cor_destaque,
    'site', m.site, 'cidade', m.cidade, 'uf', m.uf,
    'chamada', pc.chamada, 'o_que_faz', pc.o_que_faz, 'para_quem', pc.para_quem,
    'solucoes', coalesce(pc.solucoes, '[]'::jsonb)) end
    from (select public.parceiro_atual() id) eu
    left join public.parceiros p on p.id = eu.id
    left join public.parceiros m on m.id = case when p.tipo_parceria = 'cliente' then p.parceiro_origem_id else p.id end
                                and (m.cor_principal is not null or m.logo_caminho is not null)
    left join public.paginas_comunidade pc on pc.parceiro_id = m.id
$$;
revoke execute on function public.marca_atual() from public, anon;
grant execute on function public.marca_atual() to authenticated;
