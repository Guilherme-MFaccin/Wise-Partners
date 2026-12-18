-- Ícone do parceiro na aba do navegador (18/12/2026). Na página do link do parceiro (/c/:codigo) e no formulário que
-- vem dela, a aba mostra o ícone do parceiro no lugar do da Wise. Caminho de arquivo público, como logo_negativo_caminho.
alter table public.parceiros add column if not exists icone_caminho text;

comment on column public.parceiros.icone_caminho is 'Ícone quadrado do parceiro para a aba do navegador na página do link dele (PNG, 192 px).';
