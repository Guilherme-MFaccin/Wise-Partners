-- Identidade completa do parceiro na página do link do cliente (/c/:codigo), 18/12/2026.
-- Antes a página trocava só a cor de destaque. Agora cada parceiro pode ter:
--   cor_principal: destaque (botões, números, links), como já era
--   cor_destaque: segunda cor da marca (detalhes e o fundo animado)
--   cor_fundo: cor de base da marca; a página escura ganha um fundo bem escuro nesse tom
--   logo_negativo_caminho: logo para fundo escuro (a versão branca do logo)
--   fonte_titulos e fonte_titulos_caminho: família e arquivo .woff2 da fonte dos títulos
-- Caminhos que começam com "/" são arquivos do próprio site (public/comunidade/<id>/); os demais ficam no balde "logos".
-- Sem nada disso, a página fica na identidade da Wise Makers.

alter table public.parceiros
  add column if not exists cor_fundo text,
  add column if not exists logo_negativo_caminho text,
  add column if not exists fonte_titulos text,
  add column if not exists fonte_titulos_caminho text;

alter table public.parceiros drop constraint if exists parceiros_cor_fundo_formato;
alter table public.parceiros add constraint parceiros_cor_fundo_formato check (cor_fundo is null or cor_fundo ~ '^#[0-9A-Fa-f]{6}$');
alter table public.parceiros drop constraint if exists parceiros_fonte_titulos_formato;
alter table public.parceiros add constraint parceiros_fonte_titulos_formato
  check (fonte_titulos is null or fonte_titulos ~ '^[A-Za-z0-9 ]{1,40}$');

-- As três cores de uma vez. Quem pode: a Gestão de parcerias ou o responsável pela própria parceria.
create or replace function public.definir_identidade_parceiro(p_principal text, p_destaque text, p_fundo text, p_parceiro uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare v uuid := coalesce(p_parceiro, public.parceiro_atual());
begin
  if v is null or not (public.is_parcerias() or (v = public.parceiro_atual() and public.is_responsavel_parceiro())) then
    raise exception 'Só o responsável pela parceria muda a marca.' using errcode = '42501';
  end if;
  if coalesce(btrim(p_principal), '') !~ '^(#[0-9A-Fa-f]{6})?$' or coalesce(btrim(p_destaque), '') !~ '^(#[0-9A-Fa-f]{6})?$'
     or coalesce(btrim(p_fundo), '') !~ '^(#[0-9A-Fa-f]{6})?$' then
    raise exception 'Use a cor no formato #RRGGBB.' using errcode = 'P0001';
  end if;
  update public.parceiros set cor_principal = nullif(btrim(p_principal), ''), cor_destaque = nullif(btrim(p_destaque), ''),
    cor_fundo = nullif(btrim(p_fundo), '') where id = v;
end $$;
revoke execute on function public.definir_identidade_parceiro(text, text, text, uuid) from public, anon;
grant execute on function public.definir_identidade_parceiro(text, text, text, uuid) to authenticated;
