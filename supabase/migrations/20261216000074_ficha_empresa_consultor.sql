-- 16/12/2026: área do cliente do parceiro mais completa.
-- 1. Foto de perfil (perfis.foto_caminho, no bucket público logos, pasta perfis/<id da pessoa>/). Cada pessoa troca a própria
--    foto em Minha conta; a Gestão troca a de qualquer um.
-- 2. Ficha da empresa (parceiros.ficha_empresa): o que a Wise já sabe da empresa, compilado do diagnóstico, das respostas e
--    do relatório, em seções com rótulo e valor. A Wise preenche; a empresa lê em Minha empresa.
-- 3. minha_empresa_area e minha_jornada entregam a ficha, o site e o consultor com telefone e foto (botão de WhatsApp).

alter table public.perfis add column if not exists foto_caminho text;
alter table public.parceiros add column if not exists ficha_empresa jsonb not null default '{}'::jsonb;

comment on column public.perfis.foto_caminho is 'Foto da pessoa no bucket logos, pasta perfis/<id>/';
comment on column public.parceiros.ficha_empresa is 'Ficha da empresa cliente: {"secoes":[{"titulo","itens":[{"rotulo","valor"}]}],"fonte","atualizado_em"}';

-- Cada pessoa grava só na própria pasta perfis/<auth.uid()>/ do bucket logos (leitura já é pública)
drop policy if exists st_foto_perfil_enviar on storage.objects;
drop policy if exists st_foto_perfil_trocar on storage.objects;
drop policy if exists st_foto_perfil_apagar on storage.objects;
create policy st_foto_perfil_enviar on storage.objects for insert to authenticated with check (
  bucket_id = 'logos' and (storage.foldername(name))[1] = 'perfis' and (storage.foldername(name))[2] = auth.uid()::text);
create policy st_foto_perfil_trocar on storage.objects for update to authenticated using (
  bucket_id = 'logos' and (storage.foldername(name))[1] = 'perfis' and (storage.foldername(name))[2] = auth.uid()::text);
create policy st_foto_perfil_apagar on storage.objects for delete to authenticated using (
  bucket_id = 'logos' and (storage.foldername(name))[1] = 'perfis' and (storage.foldername(name))[2] = auth.uid()::text);

create or replace function public.minha_empresa_area() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select public.parceiro_atual() id)
  select jsonb_build_object(
    'nome', p.nome_fantasia, 'cnpj', p.cnpj, 'site', p.site,
    'cidade', coalesce(nullif(concat_ws(', ', p.cidade, p.uf), ''), c.formulario #>> '{geral,cidade}'),
    'segmento', c.segmento, 'faturamento_faixa', c.faturamento_faixa, 'vendedores', c.vendedores,
    'caminho', coalesce(c.caminho, case when i.id is not null then 'lead' end),
    'contato', case when c.id is null then null else jsonb_build_object('nome', c.nome, 'cargo', c.cargo, 'email', c.email, 'whatsapp', c.whatsapp) end,
    'desde', p.created_at,
    'ficha', nullif(p.ficha_empresa, '{}'::jsonb),
    'origem', case when o.id is null then null else jsonb_build_object('nome', o.nome_fantasia, 'logo_caminho', o.logo_caminho) end,
    'consultor', case when r.id is null then null else
      jsonb_build_object('nome', r.nome, 'email', r.email, 'telefone', r.telefone, 'foto_caminho', r.foto_caminho) end)
  from eu
  join public.parceiros p on p.id = eu.id and p.tipo_parceria = 'cliente'
  left join public.parceiros o on o.id = p.parceiro_origem_id
  left join lateral (select * from public.cadastros_cliente x where x.empresa_id = p.id order by x.created_at desc limit 1) c on true
  left join lateral (select * from public.indicacoes x where x.empresa_id = p.id order by x.created_at desc limit 1) i on true
  left join public.perfis r on r.id = coalesce(i.responsavel_id, p.consultor_cliente_id)
$$;
revoke execute on function public.minha_empresa_area() from public, anon;
grant execute on function public.minha_empresa_area() to authenticated;

create or replace function public.minha_jornada() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select public.parceiro_atual() id),
  l as (select i.* from public.indicacoes i, eu where i.empresa_id = eu.id and i.sentido = 'parceiro_para_grupo'
         order by (i.etapa <> 'perdida') desc, i.created_at desc limit 1)
  select jsonb_build_object(
    'indicacao_id', l.id,
    'passo', case l.etapa when 'nova' then 1 when 'em_contato' then 1 when 'reuniao' then 1 when 'dados' then 2 when 'plano' then 3
                          when 'perdida' then null else 4 end,
    'situacao', case l.etapa when 'nova' then 'agendar' when 'em_contato' then 'agendar' when 'nutricao' then 'pausa'
                             when 'perdida' then 'encerrado' when 'fechada' then 'cliente' else 'andamento' end,
    'data_reuniao', l.data_reuniao, 'dados_ate', l.dados_ate, 'devolutiva_em', l.devolutiva_em,
    'consultor', (select jsonb_build_object('nome', r.nome, 'email', r.email, 'telefone', r.telefone, 'foto_caminho', r.foto_caminho)
                  from public.perfis r where r.id = l.responsavel_id),
    'parceiro', (select jsonb_build_object('nome', o.nome_fantasia, 'logo_caminho', o.logo_caminho) from public.parceiros o where o.id = l.parceiro_id),
    'grupo', (select jsonb_build_object('nome', g.nome, 'convite', g.convite) from public.whatsapp_grupos g
               where g.indicacao_id = l.id and g.ativo and g.tipo = 'grupo' order by g.ativado_em desc nulls last limit 1),
    'dados', (select jsonb_build_object('total', count(*), 'pendentes', count(*) filter (where status = 'pendente'),
                                        'ajustar', count(*) filter (where status = 'ajustar'),
                                        'enviados', count(*) filter (where status in ('enviado', 'nao_tem')),
                                        'recebidos', count(*) filter (where status = 'recebido'))
                from public.dados_pedidos d where d.indicacao_id = l.id),
    'plano_publicado', exists (select 1 from public.planos_empresa pl, eu where pl.parceiro_id = eu.id and pl.situacao = 'publicado'))
  from l
$$;
revoke execute on function public.minha_jornada() from public, anon;
grant execute on function public.minha_jornada() to authenticated;
