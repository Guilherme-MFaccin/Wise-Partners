-- 26/12/2026: a empresa do grupo que concorre num RFP sem ficha própria (a Tríade OS) aparece com a logo da empresa do grupo,
-- no lugar das iniciais.
alter table public.empresas_grupo add column if not exists logo_caminho text;
comment on column public.empresas_grupo.logo_caminho is 'Logo pública da empresa do grupo, usada quando ela concorre num RFP sem ficha de parceiro';
update public.empresas_grupo set logo_caminho = '/comunidade/16291d5a-8821-4a26-90fc-a85f2e6a1890/logo.png' where codigo = 'triade';

do $$
declare
  d text := pg_get_functiondef('public.rfp_do_portal'::regproc);
  de text := $a$'logo_caminho', pa.logo_caminho, 'site', pa.site, 'pagina'$a$;
begin
  if position(de in d) = 0 then raise exception 'Trecho não encontrado em rfp_do_portal'; end if;
  execute replace(d, de, $b$'logo_caminho', coalesce(pa.logo_caminho, eg.logo_caminho), 'site', pa.site, 'pagina'$b$);
end $$;
