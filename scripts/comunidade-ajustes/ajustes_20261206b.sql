-- Comunidade, segunda rodada de 06/12/2026 (pedido do gerente de parcerias): nome da In Growth, capa para quem não tinha
-- e categorias revistas com as subcategorias novas. Rodar como sistema, em transação, DEPOIS da migração 61
-- (que cria "Atendimento e WhatsApp" e "Instalação no Paraguai"). As páginas vêm de scripts/paginas-comunidade (rodar depois).
begin;

-- O Alexandre Alves é consultor comercial independente e atua com a marca In Growth: a vitrine mostra In Growth.
update public.parceiros set nome_fantasia = 'In Growth' where id = 'feb14d29-b983-46f9-8f88-a7aa97e35823';

-- Nenhuma empresa da vitrine fica sem capa: as quatro que não tinham recebem uma foto ligada ao que fazem
-- (arquivos em public/comunidade/<id>/banner.jpg; créditos em scripts/paginas-comunidade/capas_creditos.json).
update public.parceiros set banner_caminho = '/comunidade/' || id || '/banner.jpg'
 where id in ('f79f57b7-d816-467e-a870-d479b197748f', 'be6d7bf3-8205-483b-945b-b810667fa8bb', '271de8f6-0f34-45f9-b9c7-451e1721e836', 'feb14d29-b983-46f9-8f88-a7aa97e35823');

-- Categorias revistas a partir do que cada empresa faz (a primeira é a principal). Substitui as categorias atuais das 36.
create temp table _cat (p uuid, nome text, principal boolean) on commit drop;
insert into _cat values
  ('feb14d29-b983-46f9-8f88-a7aa97e35823', 'Consultoria de gestão', true),
  ('f79f57b7-d816-467e-a870-d479b197748f', 'Consultoria de gestão', true),
  ('271de8f6-0f34-45f9-b9c7-451e1721e836', 'Comércio exterior e logística internacional', true),
  ('025ff2cf-8c77-416e-b86f-259a87ef0e00', 'ERP', true),
  ('025ff2cf-8c77-416e-b86f-259a87ef0e00', 'CRM / força de vendas', false),
  ('84e9b27e-3c74-4437-9f3c-43e885d4007f', 'ESG', true),
  ('5936c40b-6db9-490a-a870-14fb32faa237', 'ERP', true),
  ('5936c40b-6db9-490a-a870-14fb32faa237', 'BPM / automação / IA', false),
  ('c82f8833-1751-4fe2-a730-3df82b92da54', 'ERP', true),
  ('efae9330-0a34-43df-af0c-c3291f8fbf2f', 'Instalação no Paraguai', true),
  ('957615df-8a7f-4fc0-8bf0-54fbcf149001', 'Consultoria de gestão', true),
  ('957615df-8a7f-4fc0-8bf0-54fbcf149001', 'ERP', false),
  ('aae32bde-3dec-49d3-a153-1d3bd24cf111', 'Atendimento e WhatsApp', true),
  ('aae32bde-3dec-49d3-a153-1d3bd24cf111', 'CRM / força de vendas', false),
  ('11995087-a767-45d6-90ee-92ad53d09852', 'ERP', true),
  ('11995087-a767-45d6-90ee-92ad53d09852', 'CRM / força de vendas', false),
  ('51fc5619-dbfe-4748-999b-6ff918d179c8', 'BPM / automação / IA', true),
  ('51fc5619-dbfe-4748-999b-6ff918d179c8', 'Atendimento e WhatsApp', false),
  ('37d15942-8196-4a75-85a4-7ed9583ee891', 'ERP', true),
  ('38ecb986-ec7d-461d-a8c2-d905cb723c75', 'Secretarias de indústria, comércio e desenvolvimento', true),
  ('2c2375ec-5387-4a74-b4a1-8bfd0d476041', 'Atendimento e WhatsApp', true),
  ('2c2375ec-5387-4a74-b4a1-8bfd0d476041', 'CRM / força de vendas', false),
  ('a7054c20-7831-4b4f-8208-c0bd995f8da4', 'BPM / automação / IA', true),
  ('a7054c20-7831-4b4f-8208-c0bd995f8da4', 'Atendimento e WhatsApp', false),
  ('fca0bc28-0d3a-4b73-834d-64dea58845fb', 'ERP', true),
  ('fca0bc28-0d3a-4b73-834d-64dea58845fb', 'BPM / automação / IA', false),
  ('9f5dbe87-fca6-44e1-a1b3-d130fbba223c', 'Câmaras de comércio bilaterais', true),
  ('9f5dbe87-fca6-44e1-a1b3-d130fbba223c', 'Comércio exterior e logística internacional', false),
  ('2417f2c2-cf72-40b6-810b-a1015c526abf', 'MES / PCP / Indústria 4.0', true),
  ('2417f2c2-cf72-40b6-810b-a1015c526abf', 'ERP', false),
  ('ccbd288b-fc69-4a7e-b865-54ef092198b4', 'Recrutamento e RH', true),
  ('ccbd288b-fc69-4a7e-b865-54ef092198b4', 'Consultoria de gestão', false),
  ('c782f146-68a2-40d7-88e9-716540c13a6c', 'BPM / automação / IA', true),
  ('c782f146-68a2-40d7-88e9-716540c13a6c', 'Consultoria de implementação de data science e IA (serviço)', false),
  ('c136b6db-d4e8-4336-87aa-b4271e57a160', 'ERP', true),
  ('c136b6db-d4e8-4336-87aa-b4271e57a160', 'CRM / força de vendas', false),
  ('d3811789-a193-4cf0-a721-3e1a1cde0089', 'ESG', true),
  ('b3d0d50e-2eb0-4b93-b578-c392d38f9440', 'Consultoria de implementação de data science e IA (serviço)', true),
  ('b3d0d50e-2eb0-4b93-b578-c392d38f9440', 'Dados / predição (produtos)', false),
  ('ee672f79-e583-4de1-acea-c69bf961c187', 'BPM / automação / IA', true),
  ('ee672f79-e583-4de1-acea-c69bf961c187', 'Consultoria de implementação de data science e IA (serviço)', false),
  ('5d4c376f-c422-486e-9675-7ea226204ed2', 'CRM / força de vendas', true),
  ('5d4c376f-c422-486e-9675-7ea226204ed2', 'Atendimento e WhatsApp', false),
  ('3d53f29a-9417-4b49-953d-8a5cafe4d620', 'Instalação no Paraguai', true),
  ('3d53f29a-9417-4b49-953d-8a5cafe4d620', 'Comércio exterior e logística internacional', false),
  ('d58c038f-9912-43eb-b3a1-ce8fa098dcd0', 'CRM / força de vendas', true),
  ('d58c038f-9912-43eb-b3a1-ce8fa098dcd0', 'Atendimento e WhatsApp', false),
  ('2930b942-8f20-40f3-b94f-1e88d957b265', 'Design e tecnologia digital', true),
  ('ffec1f7b-69d9-4d16-af53-e7609b76b932', 'Sistema S', true),
  ('ffec1f7b-69d9-4d16-af53-e7609b76b932', 'IEL e institutos', false),
  ('fc669fee-7cbf-4f5b-ae53-e74a2f00f16c', 'Atendimento e WhatsApp', true),
  ('fc669fee-7cbf-4f5b-ae53-e74a2f00f16c', 'CRM / força de vendas', false),
  ('21cc54ff-f2da-4dd1-8cb1-4f3c2027f4e6', 'Jurídico e tributário', true),
  ('c11786bd-9ef7-4910-a522-a8efc34cb7f4', 'SST (saúde e segurança do trabalho)', true),
  ('969ac282-f078-4db0-ac22-667191d46cec', 'Atendimento e WhatsApp', true),
  ('969ac282-f078-4db0-ac22-667191d46cec', 'CRM / força de vendas', false),
  ('be6d7bf3-8205-483b-945b-b810667fa8bb', 'Cooperativas de crédito', true),
  ('ddadb9ec-224b-46ab-aac6-203ba6d9c600', 'Consultoria de gestão', true);

do $$ begin
  if exists (select 1 from _cat c where not exists (select 1 from public.categorias k where k.nome = c.nome and k.ativa)) then
    raise exception 'Categoria inexistente ou inativa: %', (select string_agg(distinct c.nome, ', ') from _cat c
      where not exists (select 1 from public.categorias k where k.nome = c.nome and k.ativa));
  end if;
  if (select count(distinct p) from _cat) <> (select count(*) from public.parceiros where id in (select p from _cat)) then
    raise exception 'Empresa da lista não encontrada';
  end if;
end $$;

delete from public.parceiro_categorias where parceiro_id in (select p from _cat);
insert into public.parceiro_categorias (parceiro_id, categoria_id, principal)
select c.p, k.id, c.principal from _cat c join public.categorias k on k.nome = c.nome;

commit;
