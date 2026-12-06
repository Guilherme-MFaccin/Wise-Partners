-- Categorias organizadas em áreas, com nome curto (06/12/2026, pedido do gerente de parcerias).
-- A coluna de filtro da Comunidade mostrava cerca de 20 nomes longos em ordem alfabética. Agora cada categoria pertence a uma
-- área (o primeiro nível do filtro) e tem um nome curto para o filtro e o cartão. O nome completo continua sendo a chave usada
-- nas fichas, nas campanhas e nas dores da vitrine, por isso não muda.

alter table public.categorias
  add column area text not null default 'outros'
    check (area in ('vendas', 'tecnologia', 'industria', 'gestao', 'financas', 'internacional', 'sustentabilidade', 'ecossistema', 'outros')),
  add column nome_curto text check (nome_curto is null or (length(btrim(nome_curto)) between 2 and 32));

comment on column public.categorias.area is 'Área da categoria no filtro da Comunidade; os rótulos e a ordem das áreas ficam em src/lib/areasCategoria.ts';
comment on column public.categorias.nome_curto is 'Nome curto para o filtro e o cartão da Comunidade; vazio usa o nome';

-- Subcategorias que faltavam para organizar quem já está na vitrine
insert into public.categorias (nome, tipo, ordem) values
  ('Atendimento e WhatsApp', 'comercial', 40),
  ('Instalação no Paraguai', 'comercial', 41)
on conflict (tipo, nome) do nothing;

update public.categorias c set area = v.area, nome_curto = v.curto
  from (values
    ('CRM / força de vendas', 'vendas', 'CRM e vendas'),
    ('Atendimento e WhatsApp', 'vendas', 'Atendimento e WhatsApp'),
    ('Design e tecnologia digital', 'vendas', 'Marketing e digital'),
    ('Mídia B2B', 'vendas', 'Mídia B2B'),
    ('Promotoras de feiras', 'vendas', 'Feiras e eventos'),
    ('ERP', 'tecnologia', 'ERP'),
    ('BPM / automação / IA', 'tecnologia', 'Automação e IA'),
    ('Dados / predição (produtos)', 'tecnologia', 'Dados e predição'),
    ('Consultoria de implementação de data science e IA (serviço)', 'tecnologia', 'Projetos de dados e IA'),
    ('Infraestrutura / datacenter', 'tecnologia', 'Infraestrutura e nuvem'),
    ('Segurança da informação', 'tecnologia', 'Segurança da informação'),
    ('MES / PCP / Indústria 4.0', 'industria', 'Produção e Indústria 4.0'),
    ('Automação industrial e integradores', 'industria', 'Automação industrial'),
    ('Software de gestão da manutenção', 'industria', 'Software de manutenção'),
    ('Consultoria de gestão da manutenção', 'industria', 'Gestão da manutenção'),
    ('Metrologia, qualidade e laboratório', 'industria', 'Qualidade e laboratório'),
    ('Certificação e registro regulatório', 'industria', 'Certificação e registro'),
    ('Consultoria de gestão', 'gestao', 'Consultoria de gestão'),
    ('Recrutamento e RH', 'gestao', 'RH e recrutamento'),
    ('SST (saúde e segurança do trabalho)', 'gestao', 'Segurança do trabalho'),
    ('Grupos de mentoria e conselhos', 'gestao', 'Mentoria e conselhos'),
    ('Contabilidade consultiva', 'financas', 'Contabilidade'),
    ('Crédito, fomento e incentivos fiscais', 'financas', 'Crédito e incentivos'),
    ('Jurídico e tributário', 'financas', 'Jurídico e tributário'),
    ('Cooperativas de crédito', 'financas', 'Cooperativas de crédito'),
    ('Comércio exterior e logística internacional', 'internacional', 'Exportação e logística'),
    ('Instalação no Paraguai', 'internacional', 'Instalação no Paraguai'),
    ('Câmaras de comércio bilaterais', 'internacional', 'Câmaras de comércio'),
    ('ESG', 'sustentabilidade', 'ESG e meio ambiente'),
    ('Eficiência energética', 'sustentabilidade', 'Eficiência energética'),
    ('Aceleradoras', 'ecossistema', 'Aceleradoras'),
    ('Incubadoras', 'ecossistema', 'Incubadoras'),
    ('Parques tecnológicos', 'ecossistema', 'Parques tecnológicos'),
    ('Universidades (extensão, inovação, empresas juniores)', 'ecossistema', 'Universidades'),
    ('Sistema S', 'ecossistema', 'Sistema S'),
    ('IEL e institutos', 'ecossistema', 'Institutos'),
    ('Federações e confederações', 'ecossistema', 'Federações'),
    ('Sindicatos patronais', 'ecossistema', 'Sindicatos patronais'),
    ('Associações comerciais e empresariais com núcleos', 'ecossistema', 'Associações comerciais'),
    ('Associações setoriais', 'ecossistema', 'Associações setoriais'),
    ('Comunidades de empresários', 'ecossistema', 'Comunidades de empresários'),
    ('Cooperativas e centrais de compras', 'ecossistema', 'Centrais de compras'),
    ('Arranjos produtivos locais', 'ecossistema', 'Arranjos produtivos'),
    ('Distritos industriais', 'ecossistema', 'Distritos industriais'),
    ('Entidades de certificação', 'ecossistema', 'Certificadoras'),
    ('Secretarias de indústria, comércio e desenvolvimento', 'ecossistema', 'Secretarias de governo'),
    ('Conselhos de desenvolvimento econômico', 'ecossistema', 'Conselhos de desenvolvimento'),
    ('Agências de desenvolvimento', 'ecossistema', 'Agências de desenvolvimento'),
    ('Agências de fomento', 'ecossistema', 'Agências de fomento'),
    ('Programas de governo para produtividade', 'ecossistema', 'Programas de governo'),
    ('Outra categoria', 'outros', 'Outros')
  ) v(nome, area, curto)
 where c.nome = v.nome;
