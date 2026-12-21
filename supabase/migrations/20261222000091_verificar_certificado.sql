-- Migração 91 (22/12/2026): a página pública /certificado/:codigo passa a conferir também o certificado da trilha
-- do parceiro (Como vender a Wise Makers), além do certificado da Formação das empresas.
-- Só certificado ativo aparece; a resposta traz o nome da pessoa, a trilha, a data e de onde o certificado vem.
create or replace function public.verificar_certificado(p_codigo text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select jsonb_build_object('origem', 'formacao', 'nome', c.nome, 'trilha', t.titulo, 'emitido_em', c.emitido_em,
              'minutos', (select coalesce(sum(x.minutos), 0) from public.formacao_trilha_itens i
                            join public.formacao_conteudos x on x.id = i.conteudo_id where i.trilha_id = t.id))
       from public.formacao_certificados c join public.formacao_trilhas t on t.id = c.trilha_id
      where c.codigo = upper(btrim(p_codigo))),
    (select jsonb_build_object('origem', 'parceiro', 'nome', c.nome_pessoa, 'trilha', c.titulo_trilha, 'emitido_em', c.emitido_em,
              'versao', c.versao, 'minutos', 0)
       from public.certificados c
      where c.codigo = upper(btrim(p_codigo)) and c.ativo)
  )
$$;

revoke all on function public.verificar_certificado(text) from public;
grant execute on function public.verificar_certificado(text) to anon, authenticated;
