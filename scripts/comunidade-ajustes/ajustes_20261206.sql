-- Ajustes da lista da Comunidade pedidos pelo gerente de parcerias em 06/12/2026 (19 itens).
-- Rodar como sistema, uma vez, em transação. As páginas das empresas vêm de scripts/paginas-comunidade (rodar depois).

-- 1, 3, 4, 13, 16, 17: apagar completamente Elias, Arai Koshiba, a empresa de comércio exterior do Lenon Marcato,
-- Registro Já, Wise e Setto Tecnologia (fica só a Consistem). Tarefas, vínculos e páginas saem em cascata.
create temp table _apagar (id uuid primary key) on commit drop;
insert into _apagar values
  ('d804d9b9-c755-4ce8-93db-a773fa5a04d4'), ('905e67b2-0c8c-451e-800d-612a1ecd8ba8'), ('4f519625-6685-4a5d-9406-52256e948a4b'),
  ('ea2aad03-3cfc-40ba-893c-b86bb0ec788f'), ('a080e13d-2e99-4abe-a909-151fcc1e1651'), ('92bc1c92-a68f-4b58-a0b0-879760bc497f');

-- Contatos que só existem nessas empresas saem junto; o Nilo continua na Consistem e o Lenon na PluggMe Hub.
create temp table _contatos_sozinhos on commit drop as
  select distinct pc.contato_id id from public.parceiro_contatos pc
   where pc.parceiro_id in (select id from _apagar)
     and not exists (select 1 from public.parceiro_contatos o where o.contato_id = pc.contato_id and o.parceiro_id not in (select id from _apagar));

-- O acesso de parceiro criado para a "Wise" sai junto (a conta de administrador do Igor não é tocada).
delete from auth.users u using public.perfis pf
 where pf.id = u.id and pf.parceiro_id = 'a080e13d-2e99-4abe-a909-151fcc1e1651' and pf.papel = 'parceiro';

delete from public.parceiros where id in (select id from _apagar);
delete from public.contatos where id in (select id from _contatos_sozinhos);

-- 18: o Edilson fica só na Bioma Equilíbrio; o registro "Edilson Baccarin" sai da UniveB.
delete from public.parceiro_contatos where parceiro_id = 'ddadb9ec-224b-46ab-aac6-203ba6d9c600' and contato_id = '8c004a7a-2125-4ba3-8202-d7a3d5761a96';
delete from public.contatos c where c.id = '8c004a7a-2125-4ba3-8202-d7a3d5761a96'
   and not exists (select 1 from public.parceiro_contatos o where o.contato_id = c.id);

-- 2, 6, 7, 8, 9, 10, 11: nome, site, cidade, logo e capa
update public.parceiros set nome_fantasia = 'BAS Asesores y Asociados', site = 'basesoria.com.py', cidade = 'Ciudad del Este, Paraguai', uf = null,
  redes_sociais = coalesce(redes_sociais, '{}'::jsonb) || '{"instagram": "https://www.instagram.com/bas_asesores_y_asociados/"}'::jsonb
 where id = '3d53f29a-9417-4b49-953d-8a5cafe4d620';
update public.parceiros set nome_fantasia = 'Ambaction', site = 'ambaction.com.br', cidade = 'Maringá', uf = 'PR' where id = '84e9b27e-3c74-4437-9f3c-43e885d4007f';
update public.parceiros set site = 'capitao.shop' where id = 'd58c038f-9912-43eb-b3a1-ce8fa098dcd0';
update public.parceiros set site = 'ecoty.com.py' where id = 'efae9330-0a34-43df-af0c-c3291f8fbf2f';
update public.parceiros set nome_fantasia = 'InteliDesk', site = 'intelidesk.com.br' where id = 'fc669fee-7cbf-4f5b-ae53-e74a2f00f16c';
update public.parceiros set nome_fantasia = 'Marcomim Advocacia Empresarial', site = 'empresarial.marcomim.adv.br' where id = '21cc54ff-f2da-4dd1-8cb1-4f3c2027f4e6';
update public.parceiros set nome_fantasia = 'Alexandre Alves' where id = 'feb14d29-b983-46f9-8f88-a7aa97e35823';
update public.parceiros set logo_caminho = '/comunidade/' || id || '/logo.png', banner_caminho = '/comunidade/' || id || '/banner.jpg'
 where id in ('3d53f29a-9417-4b49-953d-8a5cafe4d620', '84e9b27e-3c74-4437-9f3c-43e885d4007f', 'd58c038f-9912-43eb-b3a1-ce8fa098dcd0',
              'efae9330-0a34-43df-af0c-c3291f8fbf2f', 'fc669fee-7cbf-4f5b-ae53-e74a2f00f16c', '21cc54ff-f2da-4dd1-8cb1-4f3c2027f4e6');

-- Categorias de quem não tinha nenhuma (a Ambaction continua em ESG)
insert into public.parceiro_categorias (parceiro_id, categoria_id, principal)
select v.p::uuid, c.id, true
  from (values ('3d53f29a-9417-4b49-953d-8a5cafe4d620', 'Comércio exterior e logística internacional'),
               ('efae9330-0a34-43df-af0c-c3291f8fbf2f', 'Comércio exterior e logística internacional'),
               ('271de8f6-0f34-45f9-b9c7-451e1721e836', 'Comércio exterior e logística internacional'),
               ('d58c038f-9912-43eb-b3a1-ce8fa098dcd0', 'CRM / força de vendas'),
               ('fc669fee-7cbf-4f5b-ae53-e74a2f00f16c', 'CRM / força de vendas'),
               ('21cc54ff-f2da-4dd1-8cb1-4f3c2027f4e6', 'Jurídico e tributário')) v(p, nome)
  join public.categorias c on c.nome = v.nome
 where not exists (select 1 from public.parceiro_categorias x where x.parceiro_id = v.p::uuid)
on conflict do nothing;
