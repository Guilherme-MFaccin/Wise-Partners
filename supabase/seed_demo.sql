-- =====================================================================================
-- SEED DE DEMONSTRAÇÃO DO PORTAL WISE PARTNERS
--
-- Só para avaliar o visual em banco LOCAL. Dados 100% fictícios (empresas, pessoas, CNPJs, valores).
-- NUNCA entra em migração (supabase/migrations) e NUNCA roda no projeto de produção.
-- Proteção: o script para sozinho se o banco já tiver qualquer parceiro cadastrado.
--
-- Como rodar (banco local recém criado, com todas as migrações aplicadas):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seed_demo.sql
--
-- O script passa pelas mesmas funções e gatilhos que o portal usa (registrar_indicacao, validar_indicacao,
-- aprovação do Diretor, scorecard antes da proposta, onboarding, atualizar_estado_comissao,
-- publicar_pagina_rfp), assumindo a identidade de cada usuário com request.jwt.claims.
-- Datas relativas a hoje: os últimos 9 meses.
-- =====================================================================================

begin;

do $$
begin
  if exists (select 1 from public.parceiros) then
    raise exception 'Este banco já tem parceiros. O seed de demonstração só roda em banco local vazio.';
  end if;
end $$;

select setseed(0.4242);

-- Identidade de quem age (auth.uid() lê request.jwt.claims)
create or replace function pg_temp.como(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', case when p is null then '' else json_build_object('sub', p, 'role', 'authenticated')::text end, true)
$$;

-- CNPJ fictício válido a partir de um número
create or replace function pg_temp.cnpj(n int) returns text language plpgsql as $$
declare
  b text := lpad((10000000 + n * 7919 % 89999999)::text, 8, '0') || '0001';
  p1 int[] := array[5,4,3,2,9,8,7,6,5,4,3,2];
  p2 int[] := array[6,5,4,3,2,9,8,7,6,5,4,3,2];
  s int := 0; d1 int; d2 int; i int;
begin
  for i in 1..12 loop s := s + substr(b, i, 1)::int * p1[i]; end loop;
  d1 := case when s % 11 < 2 then 0 else 11 - s % 11 end;
  b := b || d1; s := 0;
  for i in 1..13 loop s := s + substr(b, i, 1)::int * p2[i]; end loop;
  d2 := case when s % 11 < 2 then 0 else 11 - s % 11 end;
  return b || d2;
end $$;

create or replace function pg_temp.uid(n int) returns uuid language sql immutable as $$
  select ('d0000000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid
$$;

-- -------------------------------------------------------------------------------------
-- Usuários: 3 internos e 6 de parceiros (perfis criados pelo convite, como no portal)
-- -------------------------------------------------------------------------------------
insert into public.convites (email, nome, papel, empresa_grupo_id, is_diretor) values
  ('guilherme@demo.wisemakers.local', 'Guilherme Faccin', 'admin', (select id from public.empresas_grupo where codigo = 'wise'), false),
  ('igor@demo.wisemakers.local', 'Igor (Diretor)', 'admin', (select id from public.empresas_grupo where codigo = 'wise'), true),
  ('mariana@demo.wisemakers.local', 'Mariana Lopes', 'consultor', (select id from public.empresas_grupo where codigo = 'wise'), false);
insert into auth.users (id, email) values
  (pg_temp.uid(1), 'guilherme@demo.wisemakers.local'),
  (pg_temp.uid(2), 'igor@demo.wisemakers.local'),
  (pg_temp.uid(3), 'mariana@demo.wisemakers.local');
-- Telefones fictícios, para o botão de falar com a Wise na área do parceiro
update public.perfis set telefone = case id when pg_temp.uid(1) then '(44) 99999 0001' when pg_temp.uid(2) then '(44) 99999 0002' else '(44) 99999 0000' end
 where id in (pg_temp.uid(1), pg_temp.uid(2), pg_temp.uid(3));

-- Remuneração de referência do Gerente de Parcerias de demonstração (custo-hora do ROI)
insert into public.remuneracoes (perfil_id, valor_mensal, horas_mensais, fator_encargos, vigente_desde)
values (pg_temp.uid(1), 4500, 220, 1.0, (current_date - interval '10 months')::date),
       (pg_temp.uid(3), 6000, 220, 1.0, (current_date - interval '10 months')::date);

-- -------------------------------------------------------------------------------------
-- 40 parceiros
-- -------------------------------------------------------------------------------------
create temp table demo_parceiros (
  n int primary key, nome text, razao text, cidade text, uf text, tipo text, categoria text,
  carteira int, etapa_final text, assinatura_dias int, nivel_previsto text, id uuid
) on commit drop;

insert into demo_parceiros (n, nome, razao, cidade, uf, tipo, categoria, carteira, etapa_final, assinatura_dias, nivel_previsto) values
  (1,  'Sistemas Araucária', 'Araucária Sistemas de Gestão Empresarial Ltda.', 'Curitiba', 'PR', 'comercial', 'ERP', 72, 'parceria_ativa', 250, 'A'),
  (2,  'Horizonte ERP', 'Horizonte Tecnologia e Software Ltda.', 'Maringá', 'PR', 'comercial', 'ERP', 38, 'parceria_ativa', 220, 'B'),
  (3,  'Mantiqueira Gestão Industrial e Integração de Sistemas Corporativos', 'Mantiqueira Gestão Industrial e Integração de Sistemas Corporativos S.A.', 'São José dos Campos', 'SP', 'comercial', 'ERP', 55, 'parceria_ativa', 190, 'A'),
  (4,  'Litoral CRM', 'Litoral Soluções em Relacionamento Ltda.', 'Florianópolis', 'SC', 'comercial', 'CRM / força de vendas', 24, 'parceria_ativa', 170, 'B'),
  (5,  'Vendamais', 'Vendamais Plataformas Comerciais Ltda.', 'Londrina', 'PR', 'comercial', 'CRM / força de vendas', 12, 'parceria_ativa', 160, 'C'),
  (6,  'Fábrica Conectada', 'Fábrica Conectada Automação e Dados Ltda.', 'Joinville', 'SC', 'comercial', 'MES / PCP / Indústria 4.0', 46, 'parceria_ativa', 140, 'B'),
  (7,  'Prevencionista SST', 'Prevencionista Saúde e Segurança Ocupacional Ltda.', 'Cascavel', 'PR', 'comercial', 'SST (saúde e segurança do trabalho)', 9, 'parceria_ativa', 120, 'C'),
  (8,  'Contábil Paraná Consultiva', 'Contábil Paraná Assessoria Contábil e Consultiva Ltda.', 'Maringá', 'PR', 'comercial', 'Contabilidade consultiva', 31, 'parceria_ativa', 110, 'B'),
  (9,  'Escudo Digital', 'Escudo Digital Segurança da Informação Ltda.', 'Campinas', 'SP', 'comercial', 'Segurança da informação', 18, 'parceria_ativa', 100, 'C'),
  (10, 'Pinhão Software', 'Pinhão Software e Serviços Ltda.', 'Ponta Grossa', 'PR', 'comercial', 'ERP', 15, 'onboarding', 60, 'C'),
  (11, 'Talentos do Sul RH', 'Talentos do Sul Recrutamento e Seleção Ltda.', 'Blumenau', 'SC', 'comercial', 'Recrutamento e RH', 26, 'onboarding', 45, 'B'),
  (12, 'Energia Certa', 'Energia Certa Eficiência Energética Ltda.', 'Ribeirão Preto', 'SP', 'comercial', 'Eficiência energética', 8, 'onboarding', 30, 'C'),
  (13, 'Fomento Já', 'Fomento Já Crédito e Incentivos Ltda.', 'Curitiba', 'PR', 'comercial', 'Crédito, fomento e incentivos fiscais', 52, 'onboarding', 12, 'A'),
  (14, 'Trâmite Jurídico Tributário', 'Trâmite Advocacia Empresarial e Tributária', 'Maringá', 'PR', 'comercial', 'Jurídico e tributário', 20, 'fechamento', null, null),
  (15, 'Dados Previsíveis', 'Dados Previsíveis Inteligência Analítica Ltda.', 'São Paulo', 'SP', 'comercial', 'Dados / predição (produtos)', 40, 'proposta_decisor', null, null),
  (16, 'Manutenção Inteligente', 'Manutenção Inteligente Software Industrial Ltda.', 'Caxias do Sul', 'RS', 'comercial', 'Software de gestão da manutenção', 14, 'proposta_decisor', null, null),
  (17, 'Comex Fácil', 'Comex Fácil Logística Internacional Ltda.', 'Itajaí', 'SC', 'comercial', 'Comércio exterior e logística internacional', 11, 'qualificacao', null, null),
  (18, 'Integra Automação', 'Integra Automação Industrial e Integradores Ltda.', 'Sorocaba', 'SP', 'comercial', 'Automação industrial e integradores', 33, 'qualificacao', null, null),
  (19, 'Medida Exata Metrologia', 'Medida Exata Metrologia e Laboratório Ltda.', 'Toledo', 'PR', 'comercial', 'Metrologia, qualidade e laboratório', 6, 'qualificacao', null, null),
  (20, 'Processo Ágil BPM', 'Processo Ágil Automação de Processos Ltda.', 'Maringá', 'PR', 'comercial', 'BPM / automação / IA', 22, 'reuniao_realizada', null, null),
  (21, 'Nuvem Paraná Datacenter', 'Nuvem Paraná Infraestrutura e Datacenter Ltda.', 'Curitiba', 'PR', 'comercial', 'Infraestrutura / datacenter', 17, 'reuniao_realizada', null, null),
  (22, 'Pixel e Código', 'Pixel e Código Design e Tecnologia Digital Ltda.', 'Maringá', 'PR', 'comercial', 'Design e tecnologia digital', 4, 'reuniao_realizada', null, null),
  (23, 'Verde Futuro ESG', 'Verde Futuro Consultoria em Sustentabilidade Ltda.', 'Florianópolis', 'SC', 'comercial', 'ESG', 7, 'reuniao_agendada', null, null),
  (24, 'Gestão em Foco', 'Gestão em Foco Consultoria Empresarial Ltda.', 'Londrina', 'PR', 'comercial', 'Consultoria de gestão', 13, 'reuniao_agendada', null, null),
  (25, 'Algoritmo Certo', 'Algoritmo Certo Ciência de Dados Ltda.', 'São Carlos', 'SP', 'comercial', 'Consultoria de implementação de data science e IA (serviço)', 10, 'reuniao_agendada', null, null),
  (26, 'Manutenção Total Consultoria', 'Manutenção Total Consultoria Industrial Ltda.', 'Arapongas', 'PR', 'comercial', 'Consultoria de gestão da manutenção', 9, 'retornou', null, null),
  (27, 'Cadeia Fria Logística', 'Cadeia Fria Transportes e Logística Ltda.', 'Chapecó', 'SC', 'comercial', 'Comércio exterior e logística internacional', 5, 'retornou', null, null),
  (28, 'Sistema Norte', 'Sistema Norte Tecnologia Ltda.', 'Umuarama', 'PR', 'comercial', 'ERP', 28, 'contato_feito', null, null),
  (29, 'Força Comercial Brasil', 'Força Comercial Brasil Treinamentos e Software Ltda.', 'Bauru', 'SP', 'comercial', 'CRM / força de vendas', 19, 'contato_feito', null, null),
  (30, 'Linha de Produção', 'Linha de Produção Sistemas Industriais Ltda.', 'Jaraguá do Sul', 'SC', 'comercial', 'MES / PCP / Indústria 4.0', 25, 'contato_feito', null, null),
  (31, 'Segura Trabalho', 'Segura Trabalho Medicina e Segurança Ltda.', 'Paranavaí', 'PR', 'comercial', 'SST (saúde e segurança do trabalho)', 3, 'contato_feito', null, null),
  (32, 'Contas Claras', 'Contas Claras Contabilidade Ltda.', 'Campo Mourão', 'PR', 'comercial', 'Contabilidade consultiva', 2, 'sem_contato', null, null),
  (33, 'Proteção de Dados Sul', 'Proteção de Dados Sul Consultoria em Privacidade e Segurança Cibernética Ltda.', 'Porto Alegre', 'RS', 'comercial', 'Segurança da informação', 6, 'sem_contato', null, null),
  (34, 'Gente que Faz RH', 'Gente que Faz Gestão de Pessoas Ltda.', 'Cianorte', 'PR', 'comercial', 'Recrutamento e RH', 4, 'nutricao', null, null),
  (35, 'Sol Nascente Energia', 'Sol Nascente Energia Solar Ltda.', 'Apucarana', 'PR', 'comercial', 'Eficiência energética', 8, 'nutricao', null, null),
  (36, 'Concorrente Consultoria Comercial', 'Concorrente Consultoria Comercial Ltda.', 'Maringá', 'PR', 'comercial', 'Consultoria de gestão', 30, 'nao_elegivel', null, null),
  (37, 'Rede Varejo Tech', 'Rede Varejo Tecnologia Ltda.', 'Curitiba', 'PR', 'comercial', 'ERP', 10, 'sem_interesse', null, null),
  (38, 'Associação Comercial e Empresarial do Norte Pioneiro', 'Associação Comercial e Empresarial do Norte Pioneiro', 'Jacarezinho', 'PR', 'institucional', 'Associações comerciais e empresariais com núcleos', null, 'sem_contato', null, null),
  (39, 'Federação das Indústrias Demo', 'Federação das Indústrias Demo', 'Curitiba', 'PR', 'institucional', 'Federações e confederações', null, 'reuniao_realizada', null, null),
  (40, 'Parque Tecnológico Vale do Ivaí', 'Parque Tecnológico Vale do Ivaí', 'Ivaiporã', 'PR', 'institucional', 'Parques tecnológicos', null, 'contato_feito', null, null);

update demo_parceiros set id = pg_temp.uid(1000 + n);

-- Parceria encerrada: um parceiro antigo, desligado
insert into demo_parceiros (n, nome, razao, cidade, uf, tipo, categoria, carteira, etapa_final, assinatura_dias, nivel_previsto, id)
values (41, 'Antiga Parceira Sistemas', 'Antiga Parceira Sistemas Ltda.', 'Maringá', 'PR', 'comercial', 'ERP', 12, 'parceria_encerrada', 260, 'C', pg_temp.uid(1041));
-- Mantém 40: a encerrada substitui um "sem contato"
delete from demo_parceiros where n = 32;

-- Cadastro (como sistema, igual à importação) e categoria principal
select pg_temp.como(null);
insert into public.parceiros (id, nome_fantasia, razao_social, cnpj, cidade, uf, tipo_parceria, natureza_juridica, carteira_icp,
                              responsavel_id, origem_tipo, origem_detalhe, ultimo_contato, created_at)
select d.id, d.nome, d.razao, case when d.tipo = 'comercial' then pg_temp.cnpj(d.n) end, d.cidade, d.uf, d.tipo,
       case when d.tipo = 'institucional' then 'paraestatal' else 'privada' end, d.carteira,
       case when d.n % 4 = 0 then pg_temp.uid(3) else pg_temp.uid(1) end,
       (array['prospeccao_ativa', 'procura_espontanea', 'indicacao_parceiro', 'indicacao_interna', 'evento'])[1 + d.n % 5],
       'Base de dados de demonstração',
       null, now() - make_interval(days => 270 - d.n * 2)
from demo_parceiros d;
insert into public.parceiro_categorias (parceiro_id, categoria_id, principal)
select d.id, c.id, true from demo_parceiros d join public.categorias c on c.nome = d.categoria;
-- A mesma empresa em várias categorias (migração 96)
insert into public.parceiro_categorias (parceiro_id, categoria_id, principal)
select p.id, c.id, false from (values (1004, 'CRM / força de vendas'), (1004, 'Atendimento e WhatsApp'), (1004, 'BPM / automação / IA'), (1001, 'CRM / força de vendas'), (1002, 'Dados / predição (produtos)'), (1002, 'CRM / força de vendas')) v(n, nome)
  join public.parceiros p on p.id = pg_temp.uid(v.n) join public.categorias c on c.nome = v.nome and c.tipo = 'comercial' on conflict do nothing;

-- Contato responsável pela parceria de cada parceiro
do $$
declare
  d record;
  v uuid;
  v_nomes text[] := array['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio', 'Gabriela', 'Henrique', 'Isabela', 'João',
    'Karina', 'Lucas', 'Marta', 'Nelson', 'Olívia', 'Paulo', 'Renata', 'Sérgio', 'Tatiana', 'Vinícius'];
  v_sobrenomes text[] := array['Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Ferraz', 'Gonçalves', 'Hoffmann', 'Ishikawa', 'Junqueira'];
begin
  for d in select * from demo_parceiros order by n loop
    insert into public.contatos (nome, cargo, email, telefone)
    values (v_nomes[1 + d.n % 20] || ' ' || v_sobrenomes[1 + (d.n * 3) % 10],
            case when d.tipo = 'institucional' then 'Gerente de relacionamento' else 'Diretor comercial' end,
            'contato' || d.n || '@parceiro.demo', '(44) 9' || lpad((d.n * 7331 % 99999999)::text, 8, '0'))
    returning id into v;
    insert into public.parceiro_contatos (parceiro_id, contato_id, papeis, principal)
    values (d.id, v, array['responsavel_parceria', 'decisor'], true);
  end loop;
end $$;

-- -------------------------------------------------------------------------------------
-- Funil: cada parceiro anda pelas etapas com as regras do portal
-- -------------------------------------------------------------------------------------
do $$
declare
  d record;
  v_notas jsonb := '{"base_icp":1,"complementaridade":1,"valores":1,"capacidade_venda":1,"disponibilidade":0.5,"presenca_regional":1,"reputacao":0.5}';
  v_ord text[] := array['sem_contato','contato_feito','retornou','reuniao_agendada','reuniao_realizada','qualificacao','proposta_decisor','fechamento'];
  e text;
  v_ate int;
begin
  for d in select * from demo_parceiros order by n loop
    perform pg_temp.como(pg_temp.uid(1));
    if d.etapa_final in ('nao_elegivel', 'sem_interesse') then
      update public.parceiros set etapa = 'reuniao_realizada' where id = d.id;
      update public.parceiros set etapa = d.etapa_final,
        motivo_perda = case d.etapa_final when 'nao_elegivel' then 'Concorre com a consultoria da Wise' else 'Sem tempo para a parceria neste ano' end
       where id = d.id;
      continue;
    end if;
    if d.etapa_final = 'nutricao' then
      update public.parceiros set etapa = 'reuniao_realizada' where id = d.id;
      update public.parceiros set etapa = 'nutricao', nutricao_ate = current_date + 45 + d.n, nutricao_cadencia_dias = 30 where id = d.id;
      continue;
    end if;
    v_ate := coalesce(array_position(v_ord, case when d.etapa_final in ('onboarding', 'parceria_ativa', 'parceria_encerrada') then 'fechamento' else d.etapa_final end), 1);
    foreach e in array v_ord[2:v_ate] loop
      if e = 'qualificacao' and d.tipo = 'comercial' then
        insert into public.scorecards (parceiro_id, notas) values (d.id,
          case when d.carteira < 15 then v_notas || '{"base_icp":0.5}' else v_notas end);
      end if;
      if e = 'fechamento' then
        perform pg_temp.como(pg_temp.uid(2));
        insert into public.aprovacoes (parceiro_id, aprovado_por, observacao) values (d.id, pg_temp.uid(2), 'Aprovado na reunião semanal');
        perform pg_temp.como(pg_temp.uid(1));
      end if;
      update public.parceiros set etapa = e where id = d.id;
    end loop;
    if d.assinatura_dias is not null then
      update public.parceiros set data_assinatura = current_date - d.assinatura_dias where id = d.id;
      update public.parceiros set etapa = 'onboarding' where id = d.id;
      -- Select com termos, curso e prova (23/12/2026): a Pinhão Software e a Energia Certa ainda estão no caminho; as demais já passaram
      if d.tipo = 'comercial' and d.n not in (10, 12) then
        perform pg_temp.como(null);
        update public.parceiros set select_desde = (current_date - d.assinatura_dias)::timestamptz + interval '3 days' where id = d.id;
        perform public.garantir_link_indicacao(d.id);
        perform pg_temp.como(pg_temp.uid(1));
      end if;
      -- O plano de 90 dias começa na assinatura
      update public.planos_onboarding set inicio = current_date - d.assinatura_dias, prazo_final = current_date - d.assinatura_dias + 90
       where parceiro_id = d.id;
      update public.marcos_onboarding m set prazo = m.prazo - d.assinatura_dias where m.parceiro_id = d.id;
      update public.contrapartidas c set proxima_data = c.proxima_data - least(d.assinatura_dias, 25) where c.parceiro_id = d.id and c.proxima_data is not null;
    end if;
  end loop;
end $$;

-- Ficha publicada (o que aparece na página de RFP) dos assinados
select pg_temp.como(pg_temp.uid(1));
insert into public.parceiro_campos (parceiro_id, campo_id, valor)
select d.id, c.id, to_jsonb(case c.chave
    when 'o_que_faz' then d.nome || ' atende empresas de ' || d.cidade || ' e região com ' || lower(d.categoria) || ', da implantação ao suporte.'
    when 'diferenciais' then 'Equipe própria de implantação' || chr(10) || 'Suporte em português no mesmo dia' || chr(10) || 'Clientes no ICP da Wise'
    when 'visao_wise' then 'Parceiro com histórico de entrega em indústrias de médio porte, acompanhado de perto pela Wise.'
    when 'para_quem' then 'Empresas que estão estruturando a área comercial e precisam de processos e dados confiáveis.'
    when 'whatsapp_comercial' then '(44) 99' || lpad((d.n * 1234567 % 9999999)::text, 7, '0')
    when 'email_comercial' then 'comercial@parceiro' || d.n || '.demo'
  end)
from demo_parceiros d
join public.campos_categoria c on c.escopo = 'comum_comercial'
  and c.chave in ('o_que_faz', 'diferenciais', 'visao_wise', 'para_quem', 'whatsapp_comercial', 'email_comercial')
where d.assinatura_dias is not null;

-- Modelo de atuação e proposta de valor dos assinados
update public.parceiros p set
  modelos_atuacao = case when d.n % 3 = 0 then array['Indicador', 'Co-venda'] else array['Indicador'] end,
  valor_desejado = 'Ampliar a carteira com clientes em fase de estruturação comercial',
  oferta_valor = 'Indicação qualificada e apresentação na prateleira de fornecedores da Wise',
  entrega_valor = 'Reuniões de acompanhamento, grupo de WhatsApp e mentoria mensal',
  valor_criado = case when d.n % 2 = 0 then 'Cliente com processo comercial e sistema implantados juntos' end,
  horas_semana_combinadas = 2 + d.n % 3
from demo_parceiros d where p.id = d.id and d.assinatura_dias is not null;

-- Instrumento de comissão do parceiro para o grupo (indicações da Wise para o parceiro)
update public.parceiros_instrumento i set comissao_pct = 10, comissao_base = 'Primeira mensalidade do cliente'
from demo_parceiros d where i.parceiro_id = d.id and d.assinatura_dias is not null;

-- -------------------------------------------------------------------------------------
-- 6 usuários de parceiros
-- -------------------------------------------------------------------------------------
insert into public.convites (email, nome, papel, parceiro_id, is_responsavel_parceiro) values
  ('ana@araucaria.demo', 'Ana Ribeiro', 'parceiro', pg_temp.uid(1001), true),
  ('bruno@araucaria.demo', 'Bruno Tavares', 'parceiro', pg_temp.uid(1001), false),
  ('carla@horizonte.demo', 'Carla Menezes', 'parceiro', pg_temp.uid(1002), true),
  ('diego@litoral.demo', 'Diego Fontana', 'parceiro', pg_temp.uid(1004), true),
  ('elisa@fabricaconectada.demo', 'Elisa Kowalski', 'parceiro', pg_temp.uid(1006), true),
  ('fabio@pinhao.demo', 'Fábio Nogueira', 'parceiro', pg_temp.uid(1010), true);
insert into auth.users (id, email) values
  (pg_temp.uid(11), 'ana@araucaria.demo'), (pg_temp.uid(12), 'bruno@araucaria.demo'), (pg_temp.uid(13), 'carla@horizonte.demo'),
  (pg_temp.uid(14), 'diego@litoral.demo'), (pg_temp.uid(15), 'elisa@fabricaconectada.demo'), (pg_temp.uid(16), 'fabio@pinhao.demo');

-- -------------------------------------------------------------------------------------
-- 180 pontos de contato nos últimos 9 meses (cada um gera a atividade e o custo das horas)
-- -------------------------------------------------------------------------------------
do $$
declare
  i int;
  p record;
  v_tipos text[] := array['reuniao_online','whatsapp','ligacao','email','reuniao_presencial','whatsapp','documento_enviado','evento'];
  v_ativ text[] := array['checkin_mensal','mensagem','ligacao','mensagem','reuniao_apresentacao','mensagem','documento','evento'];
  v_textos text[] := array[
    'Alinhamos a agenda de indicações do trimestre e o próximo encontro.',
    'Parceiro pediu a minuta revisada com a carteira atualizada.',
    'Conversa sobre dois clientes da carteira que estão sem processo comercial.',
    'Enviado o material da mentoria mensal e o link de indicação.',
    'Reunião de apresentação com o sócio: interesse em co-venda.',
    'Retorno sobre a indicação: cliente marcou reunião para a próxima semana.',
    'Enviada a proposta de parceria com o resumo do programa.',
    'Encontro no evento da associação comercial, com três clientes em comum.'];
  k int;
  v_autor uuid;
  v_dias int;
begin
  for i in 1..180 loop
    select d.* into p from demo_parceiros d
     where d.etapa_final not in ('sem_contato')
     order by (d.n * 31 + i * 17) % 97 limit 1;
    k := 1 + (i * 7) % 8;
    v_autor := case when i % 5 = 0 then pg_temp.uid(3) else pg_temp.uid(1) end;
    v_dias := (i * 37) % 270;
    if p.assinatura_dias is null and v_dias > 200 then v_dias := v_dias - 120; end if;
    perform pg_temp.como(v_autor);
    insert into public.pontos_contato (parceiro_id, tipo, data, texto, resumo, tipo_atividade_id, autor_id)
    values (p.id, v_tipos[k], now() - make_interval(days => v_dias, hours => i % 9),
            v_textos[k], case when i % 3 = 0 then jsonb_build_object('resumo', v_textos[k], 'decisoes', jsonb_build_array('Seguir com a agenda combinada'), 'pendencias_wise', jsonb_build_array(), 'pendencias_parceiro', jsonb_build_array('Enviar os contatos dos clientes interessados')) end,
            (select id from public.tipos_atividade where chave = v_ativ[k]), v_autor);
  end loop;
end $$;

-- -------------------------------------------------------------------------------------
-- 90 indicações nas três empresas, nos dois sentidos e em todas as etapas
-- -------------------------------------------------------------------------------------
create temp table demo_ind (n int primary key, id uuid, parceiro uuid, empresa text, sentido text, etapa text, dias int, valor numeric)
on commit drop;

do $$
declare
  i int;
  p record;
  v_emp text;
  v_sent text;
  v_etapa text;
  v_dias int;
  v_id uuid;
  v_valor numeric;
  v_quem uuid;
  v_icp jsonb;
  v_clientes text[] := array['Metalúrgica', 'Indústria de Embalagens', 'Distribuidora', 'Moveleira', 'Laticínios', 'Têxtil',
    'Agroindustrial', 'Construtora', 'Autopeças', 'Plásticos', 'Alimentos', 'Química Fina', 'Transportadora', 'Gráfica', 'Cerâmica'];
  v_lugares text[] := array['Maringá', 'Londrina', 'Cascavel', 'Joinville', 'Blumenau', 'Curitiba', 'Campinas', 'Sorocaba', 'Chapecó', 'Toledo'];
  v_razao text;
begin
  for i in 1..90 loop
    -- 4 em cada 5 indicações vão para parceiros ativos; 1 em 5 para quem está no onboarding
    if i % 5 = 0 then
      select d.* into p from demo_parceiros d where d.etapa_final = 'onboarding' order by d.n offset (i / 5) % 4 limit 1;
    else
      select d.* into p from demo_parceiros d where d.etapa_final = 'parceria_ativa' order by d.n offset (i * 7) % 9 limit 1;
    end if;
    v_emp := (array['wise', 'wise', 'wise', 'triade', 'swallow'])[1 + i % 5];
    v_sent := case when i % 6 = 0 then 'grupo_para_parceiro' else 'parceiro_para_grupo' end;
    v_etapa := (array['nova', 'em_contato', 'reuniao', 'proposta', 'fechada', 'fechada', 'perdida', 'reuniao', 'em_contato', 'fechada'])[1 + (i * 3) % 10];
    -- Quem ainda está no onboarding não teve indicação no ICP com reunião (senão já estaria ativado)
    if p.etapa_final = 'onboarding' then v_etapa := (array['nova', 'em_contato'])[1 + i % 2]; end if;
    v_dias := least(p.assinatura_dias - 5, 5 + (i * 29) % 260);
    if v_dias < 2 then v_dias := 2; end if;
    v_valor := case v_emp when 'wise' then 4000 + (i % 7) * 1000 when 'triade' then 9000 + (i % 5) * 3500 else 15000 + (i % 4) * 12000 end;
    v_razao := v_clientes[1 + i % 15] || ' ' || (array['Bortolini', 'Schmidt', 'Moreira', 'Takahashi', 'Andrade', 'Rossi', 'Pereira'])[1 + (i / 15) % 7] || ' ' || v_lugares[1 + (i * 7) % 10] || case when i % 9 = 0 then ' Indústria e Comércio de Componentes Metálicos de Precisão Ltda.' else ' Ltda.' end;
    v_icp := case when i % 4 = 3 then '{"vendedores":true,"faturamento":false,"estruturacao":true,"produto":true,"nao_varejo_baixo":true}'
                  else '{"vendedores":true,"faturamento":true,"estruturacao":true,"produto":true,"nao_varejo_baixo":true}' end;
    -- Parte das indicações do parceiro entra pelo portal do próprio parceiro
    v_quem := case when v_sent = 'parceiro_para_grupo' and i % 4 = 1 then
                (select pf.id from public.perfis pf where pf.parceiro_id = p.id and pf.ativo order by pf.is_responsavel_parceiro desc limit 1) end;
    perform pg_temp.como(coalesce(v_quem, pg_temp.uid(1)));
    v_id := public.registrar_indicacao(jsonb_build_object(
      'sentido', v_sent, 'parceiro_id', p.id, 'empresa_grupo_id', (select id from public.empresas_grupo where codigo = v_emp),
      'cliente_razao_social', v_razao, 'cliente_cnpj', pg_temp.cnpj(500 + i),
      'contato_nome', 'Contato ' || i, 'contato_email', 'contato' || i || '@cliente.demo', 'consentimento', true,
      'necessidade', case when i % 5 <> 0 then 'Estruturar o processo comercial e a equipe de vendas' end,
      'aderencia_icp', v_icp,
      'origem', (array['grupo_whatsapp', 'reuniao', 'evento', 'wise_hub', 'outra'])[1 + i % 5],
      'prazo_meses', case when v_emp = 'wise' then 12 end));
    insert into demo_ind values (i, v_id, p.id, v_emp, v_sent, v_etapa, v_dias, v_valor);
  end loop;
end $$;

-- Datas no passado (o registro de demonstração simula 9 meses de uso)
select pg_temp.como(null);
update public.indicacoes i set data = current_date - d.dias, created_at = now() - make_interval(days => d.dias), sla = '{}'
from demo_ind d where i.id = d.id;
update public.indicacoes i set sla = public.calcular_sla(x) from public.indicacoes x where x.id = i.id and i.id in (select id from demo_ind);

-- Validação da Wise e andamento das etapas
do $$
declare d record; v_reun date; v_fech date;
begin
  for d in select * from demo_ind order by n loop
    perform pg_temp.como(pg_temp.uid(1));
    if d.sentido = 'parceiro_para_grupo' and d.etapa <> 'nova'
       and (select etapa_final from demo_parceiros where id = d.parceiro) <> 'onboarding' then
      perform public.validar_indicacao(d.id, jsonb_build_object('icp_confirmado', d.n % 4 <> 3, 'primeiro_contato', true, 'retorno_parceiro', true));
    end if;
    v_reun := current_date - greatest(d.dias - 10, 1);
    v_fech := current_date - greatest(d.dias - 40, 0);
    if d.etapa in ('em_contato') then
      update public.indicacoes set etapa = 'em_contato' where id = d.id;
    elsif d.etapa = 'reuniao' then
      update public.indicacoes set etapa = 'reuniao', data_reuniao = v_reun where id = d.id;
    elsif d.etapa = 'proposta' then
      update public.indicacoes set etapa = 'proposta', data_reuniao = v_reun where id = d.id;
    elsif d.etapa = 'perdida' then
      update public.indicacoes set etapa = 'perdida', observacoes = 'Cliente adiou o projeto para o ano que vem' where id = d.id;
    elsif d.etapa = 'fechada' then
      update public.indicacoes set etapa = 'reuniao', data_reuniao = v_reun where id = d.id;
      update public.indicacoes set etapa = 'fechada', valor_base = d.valor, data_fechamento = v_fech,
        valor_total = case when d.empresa <> 'wise' then d.valor end,
        data_compensacao = case when d.n % 3 <> 0 then least(v_fech + 20, current_date) end
       where id = d.id;
    end if;
  end loop;
end $$;

-- Comissões em todos os estados: nota fiscal recebida e paga pelo fluxo do financeiro
select pg_temp.como(pg_temp.uid(1));
select public.atualizar_estado_comissao(c.id, 'nf_recebida', 'Nota fiscal recebida')
from public.comissoes c where c.estado = 'a_pagar' and c.beneficiario <> 'grupo' and abs(hashtext(c.id::text)) % 3 = 0;
select public.atualizar_estado_comissao(c.id, 'paga', 'Pago por transferência')
from public.comissoes c where c.estado = 'a_pagar' and abs(hashtext(c.id::text)) % 2 = 0;

-- -------------------------------------------------------------------------------------
-- Ativação no onboarding: os "parceria ativa" já tiveram a primeira indicação no ICP com reunião
-- -------------------------------------------------------------------------------------
select pg_temp.como(null);
select public.verificar_ativacao(d.id) from demo_parceiros d where d.etapa_final = 'parceria_ativa';
-- Quem não ativou pela indicação de demonstração ativa por uma reunião registrada agora
do $$
declare d record; v uuid;
begin
  for d in select * from demo_parceiros where etapa_final = 'parceria_ativa'
             and exists (select 1 from public.planos_onboarding pl where pl.parceiro_id = demo_parceiros.id and pl.situacao <> 'ativado') loop
    perform pg_temp.como(pg_temp.uid(1));
    v := public.registrar_indicacao(jsonb_build_object('parceiro_id', d.id, 'empresa_grupo_id', (select id from public.empresas_grupo where codigo = 'wise'),
      'cliente_razao_social', 'Cliente Ativação ' || d.n || ' Ltda.', 'cliente_cnpj', pg_temp.cnpj(900 + d.n), 'necessidade', 'Organizar o funil de vendas',
      'aderencia_icp', '{"vendedores":true,"faturamento":true,"estruturacao":true,"produto":true,"nao_varejo_baixo":true}'));
    perform public.validar_indicacao(v, '{"icp_confirmado": true, "primeiro_contato": true}');
    update public.indicacoes set etapa = 'reuniao', data_reuniao = current_date - (d.assinatura_dias - 50) where id = v;
  end loop;
end $$;
-- Encontros de onboarding já realizados
select pg_temp.como(pg_temp.uid(1));
select public.registrar_encontro_onboarding(m.id, m.prazo - 2, 'Encontro realizado com o responsável do parceiro')
from public.marcos_onboarding m join demo_parceiros d on d.id = m.parceiro_id
where m.tipo like 'encontro_%' and m.prazo < current_date;


-- -------------------------------------------------------------------------------------
-- Base Ativa (migração 107): um ciclo em cada momento do programa.
-- Usa pg_temp.como e pg_temp.uid, que já existem no seed. Tudo fictício.
-- -------------------------------------------------------------------------------------
do $$
declare v uuid;
begin
  -- O Base Ativa é só do nível Elite (migração 113)
  perform pg_temp.como(null);
  update public.parceiros set nivel = 'A', nivel_ajuste_motivo = 'Demonstração' where id in (pg_temp.uid(1001), pg_temp.uid(1002), pg_temp.uid(1004), pg_temp.uid(1006), pg_temp.uid(1008), pg_temp.uid(1009));
  perform pg_temp.como(pg_temp.uid(1));

  -- Concluído, com o evento há 30 dias e um encontro do mês marcado
  v := public.base_ativa_incluir(pg_temp.uid(1002), 'fila');
  perform public.base_ativa_mover(v, 'e1', current_date - 114, '09:00');
  perform public.base_ativa_salvar(v, '{"responsavel_nome":"Carla Gonçalves","responsavel_whatsapp":"44999990002","base_total":180,"grupo_a":30,"grupo_b":65,"grupo_c":85,"canal_tipo":"comunidade_whatsapp","canal_nome":"Clube Horizonte","canal_pessoas":74,"evento_formato":"presencial","evento_local":"Auditório da associação comercial"}');
  perform public.base_ativa_mover(v, 'evento');
  update public.base_ativa_encontros set data = current_date - 114 + (numero - 1) * 14 where ciclo_id = v;
  perform public.base_ativa_evento(v, current_date - 30, 23, 'Café com a carteira, com uma fala sobre rotina de vendas');
  perform public.base_ativa_manutencao(v, current_date - 2, current_date + 26);

  -- No terceiro encontro
  v := public.base_ativa_incluir(pg_temp.uid(1001), 'fila');
  perform public.base_ativa_mover(v, 'e1', current_date - 25, '09:00');
  perform public.base_ativa_salvar(v, '{"responsavel_nome":"Bruno Duarte","responsavel_whatsapp":"44999990001","base_total":126,"grupo_a":22,"grupo_b":41,"grupo_c":63,"observacao":"Prefere falar de manhã. A equipe de suporte ajuda no canal."}');
  perform public.base_ativa_encontro(v, 1, 'feito', current_date - 25, null, null, 'Fala com os clientes só pelo suporte. Cliente A é quem usa três módulos ou mais.');
  perform public.base_ativa_encontro(v, 2, 'feito', current_date - 11, null, null, 'Base separada. Vamos começar pelo grupo A.');
  perform public.base_ativa_encontro(v, 3, 'remarcar', current_date + 3, '09:00');
  perform public.base_ativa_entrega(v, k, true) from unnest(array['mapa', 'criterios', 'base_abc', 'totais', 'canal']) k;

  -- No passo do evento, com data marcada
  v := public.base_ativa_incluir(pg_temp.uid(1004), 'fila');
  perform public.base_ativa_mover(v, 'e1', current_date - 80, '10:00');
  perform public.base_ativa_salvar(v, jsonb_build_object('responsavel_nome', 'Elisa Cardoso', 'responsavel_whatsapp', '44999990004', 'base_total', 95, 'grupo_a', 15, 'grupo_b', 32, 'grupo_c', 48,
    'canal_tipo', 'grupo_whatsapp', 'canal_nome', 'Vendas em dia', 'canal_pessoas', 41, 'evento_previsto', current_date + 9, 'evento_formato', 'presencial', 'evento_local', 'Sede da Litoral CRM', 'evento_inscritos', 17));
  perform public.base_ativa_mover(v, 'evento');
  update public.base_ativa_encontros set data = current_date - 80 + (numero - 1) * 14 where ciclo_id = v;

  -- Na fila, com proposta feita, e um ciclo pausado
  v := public.base_ativa_incluir(pg_temp.uid(1006), 'fila');
  perform public.base_ativa_entrega(v, 'responsavel', true);
  perform public.base_ativa_incluir(pg_temp.uid(1008), 'proposta', current_date - 6, 'Gostou da ideia do evento. Falta falar com a sócia.');
  v := public.base_ativa_incluir(pg_temp.uid(1009), 'fila');
  perform public.base_ativa_mover(v, 'e2', current_date + 2, '14:00');
  perform public.base_ativa_pausar(v, 'A pessoa responsável saiu da empresa. Volta quando houver outra.');

  perform pg_temp.como(null);
end $$;

-- -------------------------------------------------------------------------------------
-- Pedido de RFP publicado (consultora, 3 opções de ERP)
-- -------------------------------------------------------------------------------------
do $$
declare v_pedido uuid; v_cat uuid := (select id from public.categorias where nome = 'ERP');
begin
  perform pg_temp.como(pg_temp.uid(3));
  insert into public.pedidos_rfp (cliente_nome, consultor_id, empresa_grupo_id, necessidade, necessidade_resumida, porte, regiao, prazo, categorias_sugeridas)
  values ('Laticínios Vale do Ivaí', pg_temp.uid(3), (select id from public.empresas_grupo where codigo = 'wise'),
          'O cliente cresceu e controla pedidos, estoque e faturamento em planilhas. Precisa de um ERP para indústria de alimentos.',
          'preciso de um ERP para indústria de alimentos', 'R$ 1 milhão a R$ 5 milhões por mês', 'Norte do Paraná', 'Até 3 meses',
          jsonb_build_array(jsonb_build_object('categoria_id', v_cat, 'nome', 'ERP', 'motivo', 'Controle de pedidos, estoque e faturamento')))
  returning id into v_pedido;
  insert into public.pedido_rfp_opcoes (pedido_id, categoria_id, parceiro_id, ordem, aderencia, justificativa, selecionado) values
    (v_pedido, v_cat, pg_temp.uid(1001), 1, 92, 'Implanta ERP em indústrias de alimentos do Paraná', true),
    (v_pedido, v_cat, pg_temp.uid(1002), 2, 85, 'Atende indústrias de médio porte em Maringá', true),
    (v_pedido, v_cat, pg_temp.uid(1003), 3, 80, 'Integração com sistemas de chão de fábrica', true),
    (v_pedido, v_cat, pg_temp.uid(1010), 4, 60, 'Ainda em onboarding', false);
  perform public.publicar_pagina_rfp(v_pedido, jsonb_build_array(
    jsonb_build_object('tipo', 'abertura', 'titulo', 'Opções de ERP para a Laticínios Vale do Ivaí',
      'texto', 'Separamos três parceiros que já implantaram ERP em indústrias de alimentos. Converse com cada um e compare.'),
    jsonb_build_object('tipo', 'categoria', 'categoria_id', v_cat, 'titulo', 'ERP',
      'texto', 'Um ERP organiza pedidos, estoque e faturamento num só lugar.',
      'parceiros', jsonb_build_array(
        jsonb_build_object('parceiro_id', pg_temp.uid(1001), 'nome', 'Sistemas Araucária', 'texto', 'Implantação com equipe própria e suporte local.', 'destaques', jsonb_build_array('Indústria de alimentos', 'Suporte no mesmo dia')),
        jsonb_build_object('parceiro_id', pg_temp.uid(1002), 'nome', 'Horizonte ERP', 'texto', 'ERP para indústrias de médio porte.', 'destaques', jsonb_build_array('Implantação em 90 dias')),
        jsonb_build_object('parceiro_id', pg_temp.uid(1003), 'nome', 'Mantiqueira Gestão Industrial e Integração de Sistemas Corporativos', 'texto', 'ERP integrado ao chão de fábrica.', 'destaques', jsonb_build_array('Integração com MES', 'Projetos complexos')))),
    jsonb_build_object('tipo', 'aviso', 'texto', 'A Wise Makers mantém parceria comercial com as empresas apresentadas e pode receber comissão.'),
    jsonb_build_object('tipo', 'consultor', 'nome', 'Mariana Lopes', 'email', 'mariana@demo.wisemakers.local', 'telefone', '(44) 99999 0000',
      'texto', 'Fale comigo se quiser ajuda para comparar as propostas.')));
end $$;

-- -------------------------------------------------------------------------------------
-- v2: comprovações, ações da Wise, maturidade, pesquisa, comunicado e custos diretos
-- -------------------------------------------------------------------------------------
-- Contrapartidas comprovadas pelo parceiro e validadas pela Wise
do $$
declare c record; v uuid;
begin
  for c in select ct.* from public.contrapartidas ct join demo_parceiros d on d.id = ct.parceiro_id
           where d.etapa_final = 'parceria_ativa' and ct.periodicidade in ('mensal', 'trimestral', 'unica') and ct.ativa
           order by ct.parceiro_id, ct.nome limit 12 loop
    perform pg_temp.como(null);
    insert into public.comprovacoes (contrapartida_id, parceiro_id, link, observacao)
    values (c.id, c.parceiro_id, 'https://exemplo.demo/post/' || left(c.id::text, 8), 'Publicação feita') returning id into v;
    perform pg_temp.como(pg_temp.uid(1));
    update public.comprovacoes set estado = 'validada', validada_por = pg_temp.uid(1), validada_em = now() where id = v;
  end loop;
end $$;

-- Ações da Wise já feitas
select pg_temp.como(pg_temp.uid(1));
select public.concluir_acao_wise(a.id, jsonb_build_object('comprovacao_link', 'https://exemplo.demo/anuncio', 'alcance', 1200 + (abs(hashtext(a.id::text)) % 900)))
from public.acoes_wise a join demo_parceiros d on d.id = a.parceiro_id
where a.nome like 'Anúncio da parceria%' and d.assinatura_dias > 40;

-- Avaliações de maturidade (8 eixos, notas de 1 a 5)
insert into public.avaliacoes_maturidade (parceiro_id, notas)
select d.id, jsonb_build_object(
  'objetivo', 2 + d.n % 3, 'modelo', 2 + (d.n + 1) % 3, 'aderencia', 3 + d.n % 2, 'capacitacao', 1 + d.n % 3,
  'mercado', 2 + (d.n + 2) % 3, 'programa', 3 + (d.n + 1) % 2, 'relacionamento', 3 + d.n % 3, 'resultado', 1 + (d.n * 2) % 4)
from demo_parceiros d where d.etapa_final = 'parceria_ativa';

-- Pesquisa de satisfação do trimestre
select pg_temp.como(pg_temp.uid(11)); select public.responder_pesquisa(9, 'A mentoria mensal ajuda muito a equipe.');
select pg_temp.como(pg_temp.uid(13)); select public.responder_pesquisa(7, 'Gostaríamos de mais retorno sobre as indicações.');
select pg_temp.como(pg_temp.uid(14)); select public.responder_pesquisa(10, null);

-- Comunicado enviado a todos os parceiros
do $$
declare v uuid;
begin
  perform pg_temp.como(pg_temp.uid(1));
  insert into public.comunicados (titulo, corpo, tipo) values ('Mentoria mensal de novembro',
    'A mentoria mensal de novembro será sobre como reconhecer um cliente no perfil da Wise. Convide a sua equipe.', 'evento')
  returning id into v;
  perform public.enviar_comunicado(v);
end $$;

-- Custos diretos do programa
insert into public.custos_diretos (data, categoria, valor, descricao, parceiro_id) values
  (current_date - 200, 'evento', 1800, 'Café da manhã com parceiros em Maringá', null),
  (current_date - 140, 'kit_brindes', 950, 'Kits de boas vindas dos novos parceiros', null),
  (current_date - 95, 'deslocamento', 420, 'Visita à Mantiqueira em São José dos Campos', pg_temp.uid(1003)),
  (current_date - 60, 'ferramentas', 290, 'Ferramenta de assinatura eletrônica', null),
  (current_date - 20, 'evento', 1200, 'Encontro do Base Ativa da Araucária', pg_temp.uid(1001));

-- Metas do trimestre: programa e a parte do Gerente de Parcerias (o ano é a soma dos trimestres)
insert into public.metas (indicador_chave, periodo, valor) values
  ('clientes_icp', to_char(current_date, 'YYYY-"T"Q'), 6),
  ('assinados', to_char(current_date, 'YYYY-"T"Q'), 8),
  ('ativados', to_char(current_date, 'YYYY-"T"Q'), 4),
  ('nps', to_char(current_date, 'YYYY-"T"Q'), 50);
insert into public.metas_pessoa (perfil_id, trimestre, indicador, valor) values
  (pg_temp.uid(1), to_char(current_date, 'YYYY-"T"Q'), 'clientes_icp', 6),
  (pg_temp.uid(1), to_char(current_date, 'YYYY-"T"Q'), 'assinados', 8),
  (pg_temp.uid(1), to_char(current_date, 'YYYY-"T"Q'), 'ativados', 4),
  (pg_temp.uid(1), to_char(current_date, 'YYYY-"T"Q'), 'reunioes', 12),
  (pg_temp.uid(1), to_char(current_date, 'YYYY-"T"Q'), 'regua_em_dia', 90);

-- -------------------------------------------------------------------------------------
-- Candidatos da página dos parceiros (fila, P-21 a P-25) e clientes dos parceiros (diagnóstico, P-95)
-- -------------------------------------------------------------------------------------
select pg_temp.como(null);
insert into public.cadastros_landing (nome, email, whatsapp, empresa, cnpj, categoria_nome, clientes_ativos, cargo, termo_versao, privacidade_versao,
  status, utm_source, utm_campaign, observacao, created_at, atualizado_em) values
  ('Paula Ribeiro', 'paula@gestaoviva.demo', '44991110001', 'Gestão Viva ERP', pg_temp.cnpj(9101), 'ERP', 180, 'Sócia', 'demo', 'demo', 'fila', 'meta', 'lancamento-parceiros', null, now() - interval '20 hours', null),
  ('Renato Lima', 'renato@segurotrabalho.demo', '44991110002', 'Seguro Trabalho SST', pg_temp.cnpj(9102), 'SST', 95, 'Diretor comercial', 'demo', 'demo', 'fila', 'evento', 'feira-industria', null, now() - interval '2 days', null),
  ('Sofia Martins', 'sofia@contaclara.demo', '44991110003', 'Conta Clara Contabilidade', pg_temp.cnpj(9103), 'Contabilidade consultiva', 240, 'Sócia', 'demo', 'demo', 'contatado', 'meta', 'lancamento-parceiros', 'Mandei a agenda, aguardando resposta', now() - interval '6 days', now() - interval '4 days'),
  ('Tiago Souza', 'tiago@fluxocrm.demo', '44991110004', 'Fluxo CRM', pg_temp.cnpj(9104), 'CRM', 410, 'CEO', 'demo', 'demo', 'reuniao_marcada', 'organico', null, 'Conversa de entrada marcada', now() - interval '5 days', now() - interval '3 days'),
  ('Úrsula Prado', 'ursula@acisul.demo', '44991110005', 'Associação Comercial Sul', pg_temp.cnpj(9105), 'Associações comerciais e empresariais', null, 'Presidente', 'demo', 'demo', 'aprovado', null, null, 'Indicação de um consultor', now() - interval '25 days', now() - interval '18 days'),
  ('Vitor Alves', 'vitor@automacaomais.demo', '44991110006', 'Automação Mais', pg_temp.cnpj(9106), 'Automação industrial', 60, 'Comercial', 'demo', 'demo', 'descartado', 'meta', 'lancamento-parceiros', 'Concorrente de parceiro atual', now() - interval '30 days', now() - interval '28 days');

insert into public.cadastros_cliente (parceiro_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores, segmento, desafio,
  autoriza_parceiro, privacidade_versao, icp, caminho, status, chave, created_at, reuniao_em, plano_enviado_em, consultor_id) values
  ('d0000000-0000-4000-a000-000000001008', 'Marcos Teixeira', 'marcos@moveissul.demo', '44992220001', 'Móveis Sul Planejados', pg_temp.cnpj(9201), 'Diretor', '500k_1m', 8, 'Indústria moveleira', 'O time não segue processo e a meta sai no achismo', true, 'demo', true, 'agenda', 'cadastrado', 'demo1', now() - interval '3 days', null, null, null),
  ('d0000000-0000-4000-a000-000000001012', 'Helena Costa', 'helena@embalaforte.demo', '44992220002', 'Embala Forte', pg_temp.cnpj(9202), 'Sócia', '1m_5m', 14, 'Embalagens', 'Vendedores sem rotina de prospecção', true, 'demo', true, 'agenda', 'reuniao_agendada', 'demo2', now() - interval '4 days', now() + interval '2 days', null, pg_temp.uid(3)),
  ('d0000000-0000-4000-a000-000000001009', 'Otávio Rocha', 'otavio@metalnorte.demo', '44992220003', 'Metal Norte', pg_temp.cnpj(9203), 'Gerente comercial', '300k_500k', 5, 'Metalurgia', 'Muita proposta e pouco fechamento', false, 'demo', true, 'agenda', 'reuniao_feita', 'demo3', now() - interval '9 days', now() - interval '3 days', null, pg_temp.uid(3)),
  ('d0000000-0000-4000-a000-000000001008', 'Lívia Nunes', 'livia@grafprint.demo', '44992220004', 'Graf Print', pg_temp.cnpj(9204), 'Diretora', '500k_1m', 6, 'Gráfica', 'Clientes antigos comprando menos', true, 'demo', true, 'agenda', 'diagnostico_feito', 'demo4', now() - interval '20 days', now() - interval '14 days', now() - interval '12 days', pg_temp.uid(1)),
  ('d0000000-0000-4000-a000-000000001012', 'Caio Mendes', 'caio@docecasa.demo', '44992220005', 'Doce Casa', pg_temp.cnpj(9205), 'Proprietário', '100k_250k', 2, 'Alimentos', 'Depende de mim para vender', false, 'demo', false, 'autodiagnostico', 'cadastrado', 'demo5', now() - interval '1 day', null, null, null);
update public.cadastros_cliente set diagnostico_em = now() - interval '1 day' where chave = 'demo5';

-- -------------------------------------------------------------------------------------
-- Tarefas manuais do gerenciador (as de regra nascem da sincronização ao abrir a tela)
-- -------------------------------------------------------------------------------------
insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, criado_por, parceiro_id, etiquetas, checklist, inicio, prazo) values
  ('Preparar a pauta da revisão trimestral', 'Levar os números do trimestre e a jogada sugerida do tipo.', 'fazendo', 'alta', pg_temp.uid(1), pg_temp.uid(1), 'd0000000-0000-4000-a000-000000001008', '{ritual}',
   '[{"texto": "Puxar o painel da semana", "feito": true}, {"texto": "Separar os casos parados", "feito": false}]', current_date - 2, current_date + 1),
  ('Gravar o vídeo do encontro trimestral', null, 'a_fazer', 'normal', pg_temp.uid(2), pg_temp.uid(1), null, '{comunidade}', '[]', null, current_date + 6),
  ('Revisar a ficha da Prateleira com o parceiro', null, 'aguardando', 'normal', pg_temp.uid(3), pg_temp.uid(1), 'd0000000-0000-4000-a000-000000001012', '{prateleira}', '[]', current_date - 5, current_date - 1),
  ('Montar o comunicado do mês', 'Números do mês e eventos.', 'a_fazer', 'urgente', pg_temp.uid(1), pg_temp.uid(1), null, '{comunidade}', '[]', null, current_date),
  ('Ligar para o parceiro sobre o cruzamento', null, 'feito', 'baixa', pg_temp.uid(3), pg_temp.uid(1), 'd0000000-0000-4000-a000-000000001009', '{}', '[]', current_date - 6, current_date - 3);

-- -------------------------------------------------------------------------------------
-- Catálogo de parceiros (hub): empresa cliente do grupo com acesso, ofertas e um pedido
-- -------------------------------------------------------------------------------------
select pg_temp.como(null);
insert into public.parceiros (id, nome_fantasia, cnpj, tipo_parceria, origem, etapa, cliente_grupo, empresa_grupo_cliente_id, consultor_cliente_id)
values (pg_temp.uid(1100), 'Metalúrgica Sul', pg_temp.cnpj(9301), 'cliente', 'cliente_grupo', 'qualificacao', true,
        (select id from public.empresas_grupo where codigo = 'triade'), pg_temp.uid(3));
insert into public.convites (email, nome, papel, parceiro_id, is_responsavel_parceiro) values
  ('gustavo@metalurgicasul.demo', 'Gustavo Lima', 'parceiro', pg_temp.uid(1100), true);
insert into auth.users (id, email) values (pg_temp.uid(17), 'gustavo@metalurgicasul.demo');

select pg_temp.como(pg_temp.uid(1));
insert into public.ofertas_hub (id, parceiro_id, titulo, descricao, para_quem, condicao, como_usar, validade, estado) values
  (pg_temp.uid(2001), pg_temp.uid(1004), 'Implantação do CRM com treinamento do time', 'CRM com funil, metas por vendedor e integração com o WhatsApp, implantado em 30 dias.',
   'Indústrias com 3 vendedores ou mais', '20% de desconto nos 6 primeiros meses', 'Peça a condição e um consultor da Litoral CRM fala com você em até 2 dias úteis.', current_date + 90, 'publicada'),
  (pg_temp.uid(2002), pg_temp.uid(1006), 'Diagnóstico de automação da linha de produção', 'Levantamento de gargalos da linha e proposta de automação com retorno estimado.',
   'Indústrias de transformação', 'Diagnóstico sem custo para membros', null, null, 'publicada'),
  (pg_temp.uid(2003), pg_temp.uid(1007), 'Programa de segurança do trabalho', 'PGR, treinamentos de NR e acompanhamento mensal.',
   null, '15% de desconto no primeiro ano', null, null, 'em_validacao'),
  (pg_temp.uid(2004), pg_temp.uid(1100), 'Peças usinadas sob medida', 'Usinagem CNC de peças em aço e alumínio, lotes pequenos e médios.',
   'Indústrias que precisam de peças de reposição', 'Frete grátis no primeiro pedido', null, current_date + 60, 'publicada');
update public.ofertas_hub set preco_de = 4800, preco_por = 3840 where id = pg_temp.uid(2001);
-- Página da Litoral CRM na Comunidade como a empresa escreveu (27/12/2026, migração 95). A foto e o vídeo ficam de fora: não há arquivo no banco local
insert into public.paginas_comunidade (parceiro_id, conteudo) values (pg_temp.uid(1004), jsonb_build_object(
  'chamada', 'O CRM que o vendedor usa de verdade',
  'o_que_faz', 'A Litoral CRM organiza o comercial de indústrias e distribuidoras. O funil, as metas e as conversas com o cliente ficam no mesmo lugar, da primeira ligação ao pedido.',
  'para_quem', 'Indústrias e distribuidoras com 3 vendedores ou mais, que hoje controlam as vendas em planilha e querem saber o que vai fechar no mês.',
  'regioes', 'Santa Catarina e Paraná, com implantação remota em todo o Brasil',
  'solucoes', jsonb_build_array(
    jsonb_build_object('titulo', 'Implantação do CRM', 'descricao', 'Funil, metas e cadastro de clientes prontos em 30 dias, com o time treinado.'),
    jsonb_build_object('titulo', 'WhatsApp no funil', 'descricao', 'As conversas de cada vendedor aparecem na ficha do cliente.'),
    jsonb_build_object('titulo', 'Acompanhamento mensal', 'descricao', 'Uma reunião por mês para revisar o funil com o gestor.')),
  'beneficios', jsonb_build_array(
    jsonb_build_object('titulo', 'Equipe própria de implantação', 'texto', 'Quem vende é quem implanta, sem terceiros.'),
    jsonb_build_object('titulo', 'Suporte no mesmo dia', 'texto', 'Atendimento em português, por telefone e WhatsApp.'),
    jsonb_build_object('titulo', 'Integração com o ERP', 'texto', 'Pedido e estoque aparecem para o vendedor.'),
    jsonb_build_object('titulo', 'Sem multa para sair', 'texto', 'Os dados são seus e saem com você.')),
  'passos', jsonb_build_array(
    jsonb_build_object('titulo', 'Conversa inicial', 'texto', 'Entendemos como o seu time vende hoje.'),
    jsonb_build_object('titulo', 'Montagem do funil', 'texto', 'Duas semanas, com os dados da sua planilha.'),
    jsonb_build_object('titulo', 'Treinamento e uso', 'texto', 'O time começa a usar com a gente ao lado.')),
  'perguntas', jsonb_build_array(
    jsonb_build_object('pergunta', 'Preciso trocar o meu ERP?', 'resposta', 'Não. O CRM conversa com o ERP que você já usa.'),
    jsonb_build_object('pergunta', 'Quanto tempo leva para começar?', 'resposta', 'Em 30 dias o time está usando.'))))
on conflict (parceiro_id) do update set conteudo = excluded.conteudo;
-- Migrações 96 e 98: vídeo e link nos itens, partes novas e mais de uma etiqueta por empresa
update public.paginas_comunidade set conteudo = conteudo || jsonb_build_object(
  'video', 'https://youtu.be/8YAQWHJV1cE',
  'casos', jsonb_build_array(
    jsonb_build_object('cliente', 'Tecelagem Itajaí', 'numero', '6 em 10', 'resultado', 'Orçamentos respondidos no mesmo dia', 'detalhe', 'Antes, cada vendedor guardava os orçamentos no próprio celular. Com o funil, o gestor vê o que está parado e cobra na hora.', 'video', 'https://youtu.be/8YAQWHJV1cE'),
    jsonb_build_object('cliente', 'Distribuidora Vale Norte', 'resultado', 'Time de 8 vendedores no mesmo funil em 3 semanas', 'video', 'https://www.instagram.com/reel/C0exemplo01/', 'link', 'https://litoralcrm.example.com/caso-vale-norte')),
  'depoimentos', jsonb_build_array(jsonb_build_object('texto', 'Hoje eu sei na segunda-feira o que vai fechar no mês.', 'autor', 'Renata Dias', 'cargo', 'Gerente comercial, Tecelagem Itajaí')),
  'indicadores', jsonb_build_array(jsonb_build_object('valor', '30 dias', 'rotulo', 'para o time começar a usar')),
  'materiais', jsonb_build_array(jsonb_build_object('titulo', 'Guia de implantação do CRM', 'descricao', 'O passo a passo das quatro primeiras semanas.', 'link', 'https://litoralcrm.example.com/guia')),
  'livres', jsonb_build_array(jsonb_build_object('titulo', 'Integração com o seu ERP', 'texto', 'O pedido fechado no CRM entra no ERP sem digitar de novo. A equipe confere com você quais campos passam de um lado para o outro.', 'link', 'https://litoralcrm.example.com/integracoes', 'botao', 'Ver as integrações')),
  'atuacao', jsonb_build_array(jsonb_build_object('nome', 'WhatsApp'), jsonb_build_object('nome', 'Outlook'), jsonb_build_object('nome', 'ERP Integra'), jsonb_build_object('nome', 'Planilhas')),
  'secoes', jsonb_build_object('equipe', false)) where parceiro_id = pg_temp.uid(1004);
insert into public.pedidos_hub (oferta_id, ofertante_id, solicitante_id, solicitante_perfil_id, ofertante_nome, solicitante_nome, titulo_oferta, condicao, mensagem) values
  (pg_temp.uid(2001), pg_temp.uid(1004), pg_temp.uid(1010), pg_temp.uid(16), 'Litoral CRM', 'Pinhão Software', 'Implantação do CRM com treinamento do time', '20% de desconto nos 6 primeiros meses',
   'Temos 6 vendedores e queremos começar no próximo mês.');
select pg_temp.como(null);

-- -------------------------------------------------------------------------------------
-- Entrada única pela página do portal (26/11/2026): três cadastros na fila (cliente do grupo, comunidade e parceiro)
-- e uma empresa já adicionada pelo gerente à comunidade, com acesso
-- -------------------------------------------------------------------------------------
select pg_temp.como(null);
do $$
declare
  v_wise uuid := (select id from public.empresas_grupo where codigo = 'wise');
  v_cat uuid := (select id from public.categorias where tipo = 'comercial' and ativa order by ordem, nome limit 1);
  r jsonb;
begin
  r := public.entrar_fila_landing(jsonb_build_object(
    'nome', 'Helena Duarte', 'cargo', 'Gerente comercial', 'email', 'helena@embalagenshorizonte.demo', 'whatsapp', '44991230001',
    'empresa', 'Embalagens Horizonte', 'cnpj', pg_temp.cnpj(9401), 'cidade', 'Londrina', 'uf', 'PR', 'segmento', 'Indústria de embalagens flexíveis',
    'faturamento', '1m_5m', 'vendedores', '8', 'cliente_grupo', true, 'empresas_grupo', jsonb_build_array(v_wise),
    'interesses', jsonb_build_array('comprar', 'oferecer'), 'como_conheceu', 'Consultor ou CS de uma empresa do grupo', 'aceite_uso', true, 'aceite_privacidade', true));
  update public.cadastros_landing set created_at = now() - interval '20 hours' where id = (r->>'cadastro_id')::uuid;

  r := public.entrar_fila_landing(jsonb_build_object(
    'nome', 'Lívia Rocha', 'cargo', 'Sócia', 'email', 'livia@rotalog.demo', 'whatsapp', '44991230003',
    'empresa', 'Rota Log Sistemas', 'cnpj', pg_temp.cnpj(9403), 'cidade', 'Curitiba', 'uf', 'PR', 'segmento', 'Software de gestão de frotas',
    'faturamento', '300k_500k', 'vendedores', '3', 'categoria_id', v_cat, 'clientes_ativos', '150', 'aceite_termo', true,
    'interesses', jsonb_build_array('ser_parceiro', 'oferecer'), 'como_conheceu', 'Redes sociais', 'aceite_uso', true, 'aceite_privacidade', true));
  update public.cadastros_landing set created_at = now() - interval '3 hours' where id = (r->>'cadastro_id')::uuid;

  r := public.entrar_fila_landing(jsonb_build_object(
    'nome', 'Caio Menezes', 'cargo', 'Diretor', 'email', 'caio@valenorte.demo', 'whatsapp', '44991230002',
    'empresa', 'Construtora Vale Norte', 'cnpj', pg_temp.cnpj(9402), 'cidade', 'Maringá', 'uf', 'PR', 'segmento', 'Construção de galpões industriais',
    'faturamento', '500k_1m', 'vendedores', '4', 'interesses', jsonb_build_array('comprar', 'conhecer_consultoria'),
    'como_conheceu', 'Indicação de um cliente ou parceiro', 'aceite_uso', true, 'aceite_privacidade', true));
  -- O gerente conferiu e adicionou a construtora como empresa da comunidade; o acesso saiu com senha provisória
  perform pg_temp.como(pg_temp.uid(1));
  r := public.aprovar_cadastro_comunidade((r->>'cadastro_id')::uuid, false);
  perform pg_temp.como(null);
  insert into public.convites (email, nome, papel, parceiro_id, is_responsavel_parceiro) values ('caio@valenorte.demo', 'Caio Menezes', 'parceiro', (r->>'parceiro_id')::uuid, true);
  insert into auth.users (id, email) values (pg_temp.uid(19), 'caio@valenorte.demo');
  update public.membros_comunidade set perfil_id = pg_temp.uid(19) where parceiro_id = (r->>'parceiro_id')::uuid;
end $$;
-- A Metalúrgica Sul entrou pela CS da Tríade; o registro de membro mostra o vínculo confirmado
insert into public.membros_comunidade (parceiro_id, perfil_id, nome, cargo, email, whatsapp, empresa, cnpj, cidade, uf, segmento, faturamento, vendedores,
  vinculo_cliente, empresas_grupo, interesses, termo_uso_versao, privacidade_versao, vinculo_decidido_por, vinculo_decidido_em, created_at)
values (pg_temp.uid(1100), pg_temp.uid(17), 'Gustavo Lima', 'Diretor comercial', 'gustavo@metalurgicasul.demo', '44991230004', 'Metalúrgica Sul', pg_temp.cnpj(9301),
  'Caxias do Sul', 'RS', 'Metalurgia e usinagem', '1m_5m', 5, 'confirmado', array[(select id from public.empresas_grupo where codigo = 'triade')],
  '{comprar,oferecer,indicar}', '2026-11-23', '2026-11-07', pg_temp.uid(3), now() - interval '5 days', now() - interval '6 days');

-- -------------------------------------------------------------------------------------
-- Proposta comercial (26/11/2026): um cliente indicado fechou a jornada da Wise (mês 1 e mês 2, depois o plano mensal),
-- para as comissões mostrarem as duas parcelas; e um link ativo de parceiro para abrir a página do cliente
-- -------------------------------------------------------------------------------------
select pg_temp.como(null);
update public.indicacoes set etapa = 'fechada', data_fechamento = current_date - 20, meses_pontuais = 2, valor_pontual = 9994,
       data_compensacao_pontual = current_date - 15, valor_base = 3997, prazo_meses = 4
 where id = (select i.id from public.indicacoes i join public.empresas_grupo e on e.id = i.empresa_grupo_id
              where e.codigo = 'wise' and i.sentido = 'parceiro_para_grupo' and i.etapa = 'proposta' order by i.created_at limit 1);
insert into public.links_cliente (parceiro_id, codigo)
select p.id, 'demo' || substr(md5(p.id::text), 1, 6) from public.parceiros p
 where p.select_desde is not null and p.tipo_parceria = 'comercial' order by p.nome_fantasia limit 1
on conflict do nothing;

-- -------------------------------------------------------------------------------------
-- Conversas (04/12/2026): uma reunião da Read AI já lida pela IA, um grupo de WhatsApp sem leitura e os grupos do robô
-- -------------------------------------------------------------------------------------
insert into public.whatsapp_grupos (jid, nome, participantes, parceiro_id, ativo, lido_ate, ativado_em) values
  ('120363000000000001@g.us', 'Litoral CRM e Wise Partners', 6, 'd0000000-0000-4000-a000-000000001004', true, now() - interval '1 day', now() - interval '20 days'),
  ('120363000000000002@g.us', 'Parceiros ERP Paraná', 14, null, true, now() - interval '1 day', now() - interval '10 days'),
  ('120363000000000003@g.us', 'Família', 9, null, false, null, null),
  ('120363000000000004@g.us', 'Condomínio Jardim das Flores', 48, null, false, null, null)
on conflict (jid) do nothing;
-- Mensagens (04/12/2026): conversa de demonstração no grupo da Litoral CRM e um envio pelo portal ainda na fila
insert into public.whatsapp_mensagens (id, grupo_jid, autor, autor_numero, de_mim, tipo, texto, enviada_em) values
  ('demo-msg-1', '120363000000000001@g.us', 'Diego Fontana', '5547999110001', false, 'texto', 'Bom dia! Conseguimos fechar a agenda do evento de março com a carteira.', now() - interval '3 hours'),
  ('demo-msg-2', '120363000000000001@g.us', 'Eu', '5544999990000', true, 'texto', 'Que ótimo, Diego! Me manda a lista de empresas confirmadas que eu já preparo o material.', now() - interval '2 hours 50 minutes'),
  ('demo-msg-3', '120363000000000001@g.us', 'Diego Fontana', '5547999110001', false, 'documento', '[documento] Lista de confirmados.pdf', now() - interval '2 hours 40 minutes'),
  ('demo-msg-4', '120363000000000001@g.us', 'Camila Prado', '5547999110002', false, 'texto', 'Pessoal, a sala do evento comporta 40 pessoas. Vale abrir para mais 5 empresas?', now() - interval '35 minutes'),
  ('demo-msg-5', '120363000000000002@g.us', 'Rafael', '5541999220001', false, 'texto', 'Alguém tem indicação de cliente para MES?', now() - interval '5 hours'),
  ('demo-msg-0', '120363000000000001@g.us', 'Camila Prado', '5547999110002', false, 'imagem', '[imagem] Foto da sala do evento', now() - interval '1 day 2 hours')
on conflict (id) do nothing;
-- Uma mensagem que saiu pelo portal (com quem enviou) e um envio que não deu certo
insert into public.whatsapp_mensagens (id, grupo_jid, autor, de_mim, tipo, texto, enviada_em, enviada_por) values
  ('demo-msg-6', '120363000000000002@g.us', 'Eu', true, 'texto', 'Rafael, a Litoral CRM atende MES. Te apresento por aqui.', now() - interval '4 hours 30 minutes', 'd0000000-0000-4000-a000-000000000001')
on conflict (id) do nothing;
insert into public.whatsapp_envios (tipo, grupo_jid, texto, estado, criado_por, erro, created_at) values
  ('mensagem', '120363000000000001@g.us', 'Vale sim, Camila. Já separo os convites.', 'pendente', 'd0000000-0000-4000-a000-000000000001', null, now() - interval '10 seconds'),
  ('mensagem', '120363000000000002@g.us', 'Quem mais tem interesse em MES?', 'erro', 'd0000000-0000-4000-a000-000000000001', 'o robô parou antes de enviar', now() - interval '4 hours');
update public.whatsapp_grupos set convite = 'https://chat.whatsapp.com/DemonstracaoLitoral01', convite_em = now() - interval '20 days'
 where jid = '120363000000000001@g.us';
update public.whatsapp_robo set ultimo_sinal = now() - interval '20 seconds', grupos_vistos = 4, versao = '1.5.0', conexao = 'conectado', conexao_em = now() - interval '2 days', numero = '5544999990000' where id = 1;
-- Conversas particulares, triagem, arquivos e participantes (05/12/2026): a conversa com o contato da Litoral CRM, duas conversas
-- novas para triagem (gente que falou com a Wise depois de 10/11/2026) e uma marcada como possível parceiro
insert into public.whatsapp_grupos (jid, tipo, nome, numero, parceiro_id, ativo, situacao, situacao_em, nota, visto_em) values
  ('5547999110001@s.whatsapp.net', 'pessoa', 'Diego Fontana', '5547999110001', 'd0000000-0000-4000-a000-000000001004', true, null, null, null, now()),
  ('595981440001@s.whatsapp.net', 'pessoa', 'Martín Benítez', '595981440001', null, true, 'triagem', now() - interval '20 days', null, now()),
  ('5545999330002@s.whatsapp.net', 'pessoa', 'Paula Strasser', '5545999330002', null, true, 'triagem', now() - interval '18 days', null, now()),
  ('5543999550003@s.whatsapp.net', 'pessoa', 'Renato Kloss', '5543999550003', null, true, 'prospeccao', now() - interval '5 days',
   'Distribuidora de peças agrícolas, 40 vendedores. Quer indicar clientes de ERP.', now())
on conflict (jid) do nothing;
insert into public.whatsapp_mensagens (id, grupo_jid, autor, autor_numero, de_mim, tipo, texto, enviada_em, midia_estado, midia_nome, midia_mime, midia_tamanho, midia_duracao) values
  ('demo-pv-1', '5547999110001@s.whatsapp.net', 'Diego Fontana', '5547999110001', false, 'texto', 'Oi! Te mando a proposta do evento por aqui mesmo.', now() - interval '6 hours', null, null, null, null, null),
  ('demo-pv-2', '5547999110001@s.whatsapp.net', 'Diego Fontana', '5547999110001', false, 'video', '[vídeo] Apresentação do evento', now() - interval '5 hours 58 minutes', 'grande', 'apresentacao.mp4', 'video/mp4', 48000000, 190),
  ('demo-pv-3', '5547999110001@s.whatsapp.net', 'Eu', '5544999990000', true, 'texto', 'Recebi, obrigado! Vejo com calma e te retorno hoje.', now() - interval '5 hours 30 minutes', null, null, null, null, null),
  ('demo-pv-4', '595981440001@s.whatsapp.net', 'Martín Benítez', '595981440001', false, 'texto', 'Hola! Nos conocimos en la Expo en Hernandarias. Quedé interesado en la consultoría comercial.', now() - interval '20 days', null, null, null, null, null),
  ('demo-pv-5', '595981440001@s.whatsapp.net', 'Eu', '5544999990000', true, 'texto', 'Hola Martín! Qué bueno. Te envío nuestra presentación.', now() - interval '19 days 22 hours', null, null, null, null, null),
  ('demo-pv-6', '595981440001@s.whatsapp.net', 'Martín Benítez', '595981440001', false, 'audio', '[áudio]', now() - interval '2 days', 'baixando', null, 'audio/ogg; codecs=opus', 120000, 42),
  ('demo-pv-7', '5545999330002@s.whatsapp.net', 'Paula Strasser', '5545999330002', false, 'texto', 'Boa tarde! Peguei seu cartão no estande do Paraná. Temos uma indústria de embalagens em Cascavel.', now() - interval '18 days', null, null, null, null, null),
  ('demo-pv-8', '5543999550003@s.whatsapp.net', 'Renato Kloss', '5543999550003', false, 'texto', 'Combinado, mando a lista de clientes que usam ERP na semana que vem.', now() - interval '5 days', null, null, null, null, null)
on conflict (id) do nothing;
-- 05/12/2026: imagem guardada no portal (a captura serve a imagem pelo link assinado)
insert into public.whatsapp_mensagens (id, grupo_jid, autor, autor_numero, de_mim, tipo, texto, enviada_em, midia_estado, midia_nome, midia_mime, midia_tamanho, midia_caminho) values
  ('demo-pv-9', '5547999110001@s.whatsapp.net', 'Diego Fontana', '5547999110001', false, 'imagem', '[imagem] Planta do estande', now() - interval '5 hours 50 minutes', 'ok', null, 'image/png', 52000,
   'midia/5547999110001@s.whatsapp.net/DEMO9.png')
on conflict (id) do nothing;
-- 05/12/2026: áudio guardado (o Safari ouve pela conversão no navegador), áudio que o robô não trouxe e documento
insert into public.whatsapp_mensagens (id, grupo_jid, autor, autor_numero, de_mim, tipo, texto, enviada_em, midia_estado, midia_nome, midia_mime, midia_tamanho, midia_duracao, midia_caminho) values
  ('demo-pv-10', '5547999110001@s.whatsapp.net', 'Diego Fontana', '5547999110001', false, 'audio', '[áudio]', now() - interval '5 hours 48 minutes', 'ok', null, 'audio/ogg; codecs=opus', 9000, 3,
   'midia/5547999110001@s.whatsapp.net/DEMO10.ogg'),
  ('demo-pv-11', '5547999110001@s.whatsapp.net', 'Diego Fontana', '5547999110001', false, 'audio', '[áudio]', now() - interval '5 hours 47 minutes', 'falhou', null, 'audio/ogg; codecs=opus', 64000, 21, null),
  ('demo-pv-12', '5547999110001@s.whatsapp.net', 'Diego Fontana', '5547999110001', false, 'documento', '[documento] proposta-evento.pdf', now() - interval '5 hours 46 minutes', 'ok', 'proposta-evento.pdf', 'application/pdf', 230000, null,
   'midia/5547999110001@s.whatsapp.net/DEMO12.pdf')
on conflict (id) do nothing;
insert into public.whatsapp_participantes (conversa_jid, participante, numero, admin, visto_em) values
  ('120363000000000001@g.us', '5547999110001@s.whatsapp.net', '5547999110001', false, now()),
  ('120363000000000001@g.us', '5547999110002@s.whatsapp.net', '5547999110002', false, now()),
  ('120363000000000001@g.us', '5544999990000@s.whatsapp.net', '5544999990000', true, now())
on conflict do nothing;
update public.whatsapp_grupos set tipo = 'grupo' where jid like '%@g.us';
insert into public.leituras_ia (origem, estado, externo_id, titulo, texto, parceiro_id, ocorrida_em, modelo, resultado) values
  ('readai', 'pendente', 'demo-readai-1', 'Alinhamento trimestral com a Litoral CRM',
   'Reunião: Alinhamento trimestral com a Litoral CRM', 'd0000000-0000-4000-a000-000000001004', now() - interval '2 hours', 'claude-haiku-5-5',
   jsonb_build_object('etapa_atual', 'parceria_ativa', 'leitura', jsonb_build_object(
     'tipo_contato', 'reuniao_online', 'data_contato', to_char(current_date, 'YYYY-MM-DD'), 'participantes', 'Diego Fontana (Litoral CRM), Mariana Lopes (Wise)',
     'resumo', 'Revisão do trimestre. A Litoral indicou dois clientes e quer levar a mentoria mensal para a carteira. Ficou de mandar a lista de eventos do primeiro semestre.',
     'decisoes', jsonb_build_array('Divulgar a mentoria mensal para a carteira da Litoral'), 'pendencias_wise', jsonb_build_array('Mandar o material da mentoria'),
     'pendencias_parceiro', jsonb_build_array('Enviar a lista de eventos'),
     'proximo_passo', jsonb_build_object('descricao', 'Mandar o material da mentoria para a Litoral', 'data', to_char(current_date + 3, 'YYYY-MM-DD'), 'responsavel_id', null),
     'outras_tarefas', jsonb_build_array(jsonb_build_object('titulo', 'Agendar a apresentação da mentoria para a carteira', 'prazo', to_char(current_date + 7, 'YYYY-MM-DD'), 'responsavel_id', null)),
     'tarefas_concluidas', '[]'::jsonb, 'etapa_sugerida', null))),
  ('whatsapp', 'pendente', 'demo-whats-1', 'WhatsApp: Parceiros ERP Paraná (23 mensagens)',
   '[03/12 09:12] Rafael: Bom dia, pessoal. Alguém tem indicação de cliente para MES?', null, now() - interval '5 hours', null, null),
  ('readai', 'solicitacao', 'demo-readai-2', 'Conversa com a Vértice Contabilidade',
   E'Reunião: Conversa com a Vértice Contabilidade\n\nParticipantes: Paula Ramos, Guilherme Souza\n\nTranscrição:\nPaula Ramos: Queria entender como funciona o programa de parceiros.',
   null, now() - interval '1 day', null, null),
  ('readai', 'solicitacao', 'demo-readai-3', 'Mentoria quinzenal da consultoria',
   E'Reunião: Mentoria quinzenal da consultoria\n\nParticipantes: Carla Nunes, Guilherme Souza',
   null, now() - interval '2 days', null, null)
on conflict do nothing;

-- -------------------------------------------------------------------------------------
-- Contrato no portal (05/12/2026): duas empresas ainda sem contrato, para o formulário dos dados e o "Li e concordo"
-- Trâmite (comercial, em fechamento) e a Federação (institucional, espera a parte da Wise)
-- -------------------------------------------------------------------------------------
insert into public.convites (email, nome, papel, parceiro_id, is_responsavel_parceiro) values
  ('tiago@tramite.demo', 'Tiago Prado', 'parceiro', pg_temp.uid(1014), true),
  ('helena@federacao.demo', 'Helena Duarte', 'parceiro', pg_temp.uid(1039), true);
insert into auth.users (id, email) values (pg_temp.uid(20), 'tiago@tramite.demo'), (pg_temp.uid(21), 'helena@federacao.demo');

-- -------------------------------------------------------------------------------------
-- Rotinas: status de atividade, régua, faixas e alertas como no dia a dia
-- -------------------------------------------------------------------------------------
-- Campanhas (28/11/2026): acessos de demonstração às páginas, para a aba Campanhas mostrar números
insert into public.visitas_pagina (pagina, sessao, utm_source, utm_campaign, utm_content, segundos, cliques, created_at)
select 'parceiros-crm-erp', 'demo-crm-erp-' || g, 'meta', 'parceiros-crm-erp', case when g % 2 = 0 then 'video-1' else 'carrossel-2' end,
       30 + g * 7, (g % 3 = 0)::int, now() - make_interval(hours => g * 5)
  from generate_series(1, 24) g;
insert into public.visitas_pagina (pagina, sessao, segundos, cliques, created_at)
select 'parceiros', 'demo-geral-' || g, 40 + g * 3, (g % 4 = 0)::int, now() - make_interval(hours => g * 9)
  from generate_series(1, 9) g;

select pg_temp.como(null);
select public.rotina_diaria();

-- Termos de serviço (07/12/2026, migração 63): a Pinhão Software aceitou no portal; a Trâmite e a Federação ainda não
-- (no primeiro acesso, o Início mostra os termos com o botão de aceite).
insert into public.termos_aceites (parceiro_id, perfil_id, nome, email, versao, hash, frase, ip, navegador, aceito_em)
select pf.parceiro_id, pf.id, pf.nome, pf.email, t.versao, t.hash, 'Aceito os termos de serviço', '200.150.10.20', 'Demonstração',
       (select data_assinatura from public.parceiros where id = pf.parceiro_id)::timestamptz + interval '10 hours'
  from public.perfis pf cross join public.termos_servico t
 where pf.email = 'fabio@pinhao.demo' and t.versao = 1
on conflict (parceiro_id, versao) do nothing;

-- Caminho até o Select (23/12/2026, migração 92): a pessoa da Pinhão já fez duas das seis aulas do curso
insert into public.trilha_progresso (perfil_id, modulo_id, concluido_em)
select pf.id, m.id, now() - make_interval(days => 3 - m.ordem)
  from public.perfis pf join public.trilhas t on t.chave = 'como_vender' join public.trilha_modulos m on m.trilha_id = t.id and m.ordem <= 2
 where pf.email = 'fabio@pinhao.demo'
on conflict do nothing;

commit;

-- Comunidade (05/12/2026, migração 60): logo e banner de alguns parceiros, para a vitrine mostrar a capa e a logo sobre ela.
-- Os arquivos ficam no balde "logos", na pasta de cada empresa; sem o arquivo, o cartão mostra as iniciais e o degradê.
update public.parceiros set logo_caminho = id || '/logo-demo.png', banner_caminho = id || '/banner-demo.jpg'
 where id in ('d0000000-0000-4000-a000-000000001001', 'd0000000-0000-4000-a000-000000001002', 'd0000000-0000-4000-a000-000000001004',
              'd0000000-0000-4000-a000-000000001006', 'd0000000-0000-4000-a000-000000001007', 'd0000000-0000-4000-a000-000000001039');
update public.parceiros set logo_caminho = id || '/logo-demo.png'
 where id in ('d0000000-0000-4000-a000-000000001005', 'd0000000-0000-4000-a000-000000001012');

-- Oportunidades (07/12/2026, migração 62): os dois funis com todas as etapas, um cartão de possível cliente preenchido,
-- o histórico com reunião e conversas e um grupo de WhatsApp com o cliente em Possíveis clientes.
-- Leads Wise (09/12/2026, migração 67): o lead do cartão está na Coleta de dados, com o grupo ligado e uma mensagem do
-- cliente esperando resposta; outro lead está no Plano de ação, com a apresentação marcada.
do $$
declare v_id uuid; v_cli text; v_resp uuid; v_neg uuid; v_nut uuid; v_par uuid; v_pla uuid;
begin
  select i.id, c.razao_social, i.responsavel_id into v_id, v_cli, v_resp
    from public.indicacoes i join public.clientes c on c.id = i.cliente_id
   where i.sentido = 'parceiro_para_grupo' and i.etapa = 'proposta' order by i.created_at limit 1;
  if v_id is null then return; end if;
  select i.id into v_neg from public.indicacoes i where i.sentido = 'parceiro_para_grupo' and i.etapa = 'proposta' and i.id <> v_id order by i.created_at limit 1;
  select i.id into v_nut from public.indicacoes i where i.sentido = 'parceiro_para_grupo' and i.etapa = 'em_contato' order by i.created_at limit 1;
  select i.id into v_par from public.indicacoes i where i.sentido = 'grupo_para_parceiro' and i.etapa in ('reuniao', 'proposta') order by i.created_at limit 1;
  select i.id into v_pla from public.indicacoes i where i.sentido = 'parceiro_para_grupo' and i.etapa = 'reuniao' order by i.created_at limit 1;
  if v_pla is not null then update public.indicacoes set etapa = 'plano', devolutiva_em = current_date + 3 where id = v_pla; end if;
  if v_neg is not null then update public.indicacoes set etapa = 'negociacao' where id = v_neg; end if;
  if v_nut is not null then update public.indicacoes set etapa = 'nutricao', nutricao_ate = current_date + 12 where id = v_nut; end if;
  if v_par is not null then update public.indicacoes set etapa = 'negociacao' where id = v_par; end if;
  update public.indicacoes set etapa = 'dados', dados_ate = current_date + 2, data_reuniao = current_date - 6 where id = v_id;
  update public.indicacoes set etapa_desde = now() - interval '6 days' where id = v_id;

  insert into public.oportunidades_ficha (indicacao_id, resumo, ficha) values (v_id,
    'Indústria de alimentos com duas fábricas e venda para redes regionais. O time comercial cresceu sem rotina e a margem caiu com descontos. Diagnóstico feito; o cliente está mandando os relatórios no grupo para o plano de ação.',
    jsonb_build_object(
      'segmento', 'Indústria de alimentos', 'empresa', 'Duas fábricas, 3 sócios, 9 vendedores', 'local', 'Maringá e Sarandi (PR)',
      'unidades', jsonb_build_array('Maringá', 'Sarandi'), 'sistemas', jsonb_build_array('ERP próprio', 'Planilhas de pedidos'),
      'decisores', jsonb_build_array(
        jsonb_build_object('nome', 'Marcos', 'cargo', 'Sócio, diretor comercial', 'papel', 'Decide. Esteve no diagnóstico'),
        jsonb_build_object('nome', 'Paula', 'cargo', 'Sócia, financeiro', 'papel', 'Aprova o investimento')),
      'numeros', jsonb_build_array(
        jsonb_build_object('rotulo', 'Faturamento mensal', 'valor', 'cerca de R$ 1,8 milhão'),
        jsonb_build_object('rotulo', 'Desconto médio', 'valor', '11%'),
        jsonb_build_object('rotulo', 'Clientes ativos', 'valor', '320'),
        jsonb_build_object('rotulo', 'Conversão de propostas', 'valor', '18%')),
      'dores', jsonb_build_array('Sem rotina de visitas', 'Desconto sem regra', 'Carteira concentrada em 3 redes'),
      'recomendacoes', jsonb_build_array('Rotina semanal com indicadores', 'Política comercial escrita', 'Plano de contas por região'),
      'dados_pedidos', jsonb_build_array('Relatório de vendas por vendedor', 'Tabela de preços e descontos'),
      'proximos_passos', jsonb_build_array('Receber os relatórios no grupo', 'Montar o plano de ação', 'Apresentar o plano aos dois sócios'),
      'fonte', 'Reunião de diagnóstico de demonstração'));

  insert into public.oportunidade_historico (indicacao_id, tipo, data, titulo, resumo, participantes, autor_id) values
    (v_id, 'whatsapp', now() - interval '8 days', 'Reunião confirmada', 'O parceiro apresentou a Wise e a reunião de diagnóstico ficou para a semana seguinte.', array['Parceiro', 'Marcos'], v_resp),
    (v_id, 'reuniao_presencial', now() - interval '6 days', 'Diagnóstico comercial presencial',
     'Duas horas com o sócio comercial. Rotina, metas, política de desconto e carteira. Ficou combinado mandar os relatórios no grupo.', array['Marcos', 'Closer da Wise'], v_resp),
    (v_id, 'whatsapp', now() - interval '5 days', 'Grupo com o cliente criado', 'Grupo para receber os relatórios e marcar a reunião com os sócios.', array['Marcos'], v_resp);

  insert into public.whatsapp_grupos (jid, nome, participantes, ativo, ativado_em, situacao, situacao_em, indicacao_id)
  values ('120363000000000090@g.us', left(v_cli, 40) || ' | Wise Makers', 4, true, now() - interval '5 days', 'cliente', now() - interval '5 days', v_id)
  on conflict (jid) do nothing;
  insert into public.whatsapp_mensagens (id, grupo_jid, autor, autor_numero, de_mim, tipo, texto, enviada_em) values
    ('demo-cli-1', '120363000000000090@g.us', 'Eu', '5544999990000', true, 'texto', 'Marcos, criei o grupo para os relatórios do diagnóstico. Podemos marcar com a Paula na quinta?', now() - interval '5 days'),
    ('demo-cli-2', '120363000000000090@g.us', 'Marcos', '5544999330001', false, 'texto', 'Combinado. Te mando os relatórios até sexta.', now() - interval '4 days'),
    ('demo-cli-3', '120363000000000090@g.us', 'Marcos', '5544999330001', false, 'documento', '[documento] Vendas por vendedor.xlsx', now() - interval '2 hours'),
    ('demo-cli-4', '120363000000000090@g.us', 'Marcos', '5544999330001', false, 'texto', 'Mandei o de vendas. A tabela de descontos sai amanhã, pode ser?', now() - interval '1 hour')
  on conflict (id) do nothing;
  update public.whatsapp_grupos set convite = 'https://chat.whatsapp.com/DemonstracaoCliente01', convite_em = now() - interval '5 days'
   where jid = '120363000000000090@g.us';
  -- A tarefa de registrar o diagnóstico venceu ontem: o cartão mostra em vermelho
  update public.tarefas set prazo = current_date - 1, inicio = current_date - 3
   where indicacao_id = v_id and status = 'a_fazer' and titulo like 'Registrar o diagnóstico%';
end $$;

-- Tarefas (07/12/2026, migração 64): a logo e o banner das empresas das tarefas e a sugestão que a IA interna escreve.
-- A Doce Casa (1012) fica só com a logo, para o cartão mostrar a capa padrão quando a empresa não tem banner.
update public.parceiros set logo_caminho = id || '/logo-demo.png', banner_caminho = id || '/banner-demo.jpg'
 where id in ('d0000000-0000-4000-a000-000000001008', 'd0000000-0000-4000-a000-000000001009');
update public.tarefas set sugestao_em = now() - interval '2 days', sugestao_tentativas = 1, sugestao = jsonb_build_object(
    'passos', jsonb_build_array(
      'Abrir Resultados e copiar os números do trimestre da Graf Print: indicações, reuniões e clientes fechados.',
      'Separar na ficha da empresa, aba Conversas, os casos parados há mais de 30 dias.',
      'Montar a pauta em três blocos: o que andou, o que travou e a jogada do próximo trimestre.'),
    'mensagem', 'Oi, Lívia! Estou preparando a nossa revisão trimestral. Amanhã te mando a pauta com os números do trimestre e os casos que vale destravar juntos. Algum ponto que você quer incluir?')
 where titulo = 'Preparar a pauta da revisão trimestral';
update public.tarefas set sugestao_em = now() - interval '1 day', sugestao_tentativas = 1, sugestao = jsonb_build_object(
    'passos', jsonb_build_array(
      'Abrir a página da Doce Casa na Comunidade e conferir descrição, logo e condição para membros.',
      'Ligar para o Caio e revisar com ele o que mudou na oferta.',
      'Registrar o combinado na ficha da empresa, aba Conversas.'),
    'mensagem', 'Oi, Caio! Quero revisar com você a página da Doce Casa na Comunidade Wise Partners. Tem 15 minutos hoje ou amanhã?')
 where titulo = 'Revisar a ficha da Prateleira com o parceiro';
update public.tarefas set sugestao_em = now() - interval '1 day', sugestao_tentativas = 1, sugestao = jsonb_build_object(
    'passos', jsonb_build_array(
      'Juntar os números do mês em Resultados: empresas novas, indicações e clientes fechados.',
      'Listar os eventos do próximo mês com data e link de inscrição.',
      'Escrever o comunicado em até cinco parágrafos curtos e publicar em Comunidade.'),
    'mensagem', null)
 where titulo = 'Montar o comunicado do mês';

-- RFP (09/12/2026, migrações 65 e 66): três pedidos para o quadro, a visão do cliente (Metalúrgica Sul, gustavo@metalurgicasul.demo)
-- e a visão do fornecedor (Litoral CRM, diego@litoral.demo, que só vê a própria participação). Cada fornecedor anda no próprio
-- ritmo: a Araucária já mandou proposta e está sem notícia há 10 dias, a Litoral tem demonstração marcada e o Tríade OS
-- entrou depois e já mandou proposta.
do $$
declare
  v_wise uuid := (select id from public.empresas_grupo where codigo = 'wise');
  v_triade uuid := (select id from public.empresas_grupo where codigo = 'triade');
  v_metal uuid := pg_temp.uid(1100);
  v_mariana uuid := pg_temp.uid(3);
  v_crm uuid := 'd0000000-0000-4000-a000-0000000a0001';
  v_bi uuid := 'd0000000-0000-4000-a000-0000000a0003';
  v_lit uuid := 'd0000000-0000-4000-a000-0000000b0001';
  v_ara uuid := 'd0000000-0000-4000-a000-0000000b0002';
  v_tri uuid := 'd0000000-0000-4000-a000-0000000b0003';
  v_hor uuid := 'd0000000-0000-4000-a000-0000000b0004';
begin
  perform pg_temp.como(v_mariana);

  insert into public.pedidos_rfp (id, titulo, cliente_nome, cliente_parceiro_id, consultor_id, empresa_grupo_id, necessidade, requisitos,
                                  prazo_decisao, investimento, origem_detalhe, estado, created_at)
  values (v_crm, 'CRM para a Metalúrgica Sul', 'Metalúrgica Sul', v_metal, v_mariana, v_wise,
    'Trocar as planilhas do comercial por um CRM: os três vendedores registrando orçamentos no mesmo lugar e a diretoria vendo o funil sem pedir relatório.',
    jsonb_build_array(
      jsonb_build_object('titulo', 'Orçamentos num lugar só', 'texto', 'Cada orçamento com cliente, valor, próximo passo e data.'),
      jsonb_build_object('titulo', 'Integração com o ERP', 'texto', 'Pedido fechado no CRM entra no ERP sem digitar de novo.'),
      jsonb_build_object('titulo', 'Painel da diretoria', 'texto', 'Funil, conversão e motivos de perda por vendedor.')),
    current_date + 20, 'Até R$ 1.500 por mês', 'Diagnóstico da consultoria', 'publicado', now() - interval '18 days');
  insert into public.rfp_participantes (id, pedido_id, parceiro_id, empresa_grupo_id, nome, solucao, convite_em, ordem)
  values
    (v_lit, v_crm, pg_temp.uid(1004), null, 'Litoral CRM', 'Litoral CRM Indústria', current_date - 15, 1),
    (v_ara, v_crm, pg_temp.uid(1001), null, 'Sistemas Araucária', 'Araucária Vendas', current_date - 15, 2),
    (v_tri, v_crm, null, v_triade, 'Tríade OS', 'CRM do Grupo Tríade', current_date - 8, 3);
  update public.pedidos_rfp set etapa = 'convites' where id = v_crm;

  perform public.rfp_registrar_andamento(v_ara, 'reuniao', ((current_date - 14) + time '10:00') at time zone 'America/Sao_Paulo',
    'Gustavo achou a Araucária bem preparada para indústria.', true);
  perform public.rfp_registrar_andamento(v_ara, 'proposta', ((current_date - 10) + time '12:00') at time zone 'America/Sao_Paulo',
    'Chegou por e-mail, com a integração com o ERP inclusa.', true, 'R$ 1.290 por mês, até 8 usuários');
  perform public.rfp_registrar_andamento(v_lit, 'reuniao', ((current_date - 9) + time '15:00') at time zone 'America/Sao_Paulo',
    'Primeira conversa por vídeo. Pediram os relatórios de vendas para preparar a demonstração.', true);
  perform public.rfp_registrar_andamento(v_tri, 'proposta', ((current_date - 3) + time '12:00') at time zone 'America/Sao_Paulo',
    null, true, 'R$ 497 por mês, até 5 usuários');
  update public.pedidos_rfp set etapa = 'demonstracoes' where id = v_crm;
  perform public.rfp_registrar_andamento(v_lit, 'demonstracao_agendada', ((current_date + 2) + time '14:00') at time zone 'America/Sao_Paulo',
    'Gustavo confirmou a data no grupo.', true);
  update public.rfp_participantes set proposta_resumo = 'Implantação em 30 dias com importação das planilhas e integração com o ERP inclusa.',
         noticia_em = now() - interval '10 days' where id = v_ara;
  update public.rfp_participantes set proposta_resumo = 'Instalação e configuração em duas semanas. Integração com o ERP cobrada à parte.',
         nota_interna = 'Conferir se 5 usuários bastam: a diretoria também quer acesso.' where id = v_tri;
  insert into public.rfp_historico (pedido_id, tipo, titulo, texto, visivel_cliente, data)
  values (v_crm, 'reuniao', 'Reunião de requisitos com a diretoria',
    'Gustavo confirmou os três requisitos e pediu que a integração com o ERP pese mais na escolha.', true, current_date - 16),
         (v_crm, 'nota', 'Prioridade para integração',
    'Araucária já integra com o ERP deles; Litoral precisa de conector. Levar isso para a avaliação.', false, current_date - 3);

  -- O pedido dos Laticínios (criado acima pelo fluxo antigo) ganha título e fica no levantamento.
  update public.pedidos_rfp set titulo = 'ERP para os Laticínios Vale do Ivaí', origem_detalhe = 'Indicação de parceiro'
   where cliente_nome = 'Laticínios Vale do Ivaí';

  perform pg_temp.como(pg_temp.uid(1));
  insert into public.pedidos_rfp (id, titulo, cliente_nome, consultor_id, empresa_grupo_id, necessidade, prazo_decisao, estado, created_at)
  values (v_bi, 'Painéis de BI para a Graf Print', 'Graf Print', pg_temp.uid(1), v_wise,
    'Painéis de vendas e produção atualizados todo dia, sem montar planilha.', current_date - 10, 'publicado', now() - interval '45 days');
  insert into public.rfp_participantes (id, pedido_id, parceiro_id, nome, solucao, convite_em, ordem)
  values (v_hor, v_bi, pg_temp.uid(1002), 'Horizonte ERP', 'Horizonte BI', current_date - 40, 1);
  perform public.rfp_registrar_andamento(v_hor, 'reuniao', ((current_date - 35) + time '10:00') at time zone 'America/Sao_Paulo', null, true);
  perform public.rfp_registrar_andamento(v_hor, 'demonstracao', ((current_date - 30) + time '14:00') at time zone 'America/Sao_Paulo', null, true);
  perform public.rfp_registrar_andamento(v_hor, 'proposta', ((current_date - 25) + time '12:00') at time zone 'America/Sao_Paulo',
    null, true, 'R$ 18.000 de implantação');
  update public.pedidos_rfp set etapa = 'avaliacao' where id = v_bi;
  perform public.rfp_registrar_andamento(v_hor, 'escolhido', ((current_date - 12) + time '12:00') at time zone 'America/Sao_Paulo',
    'A Lívia fechou com a Horizonte.', true);
  update public.pedidos_rfp set etapa = 'contratado' where id = v_bi;
end $$;

-- 27/12/2026 (migração 96): mais dois pedidos com a Araucária como fornecedora, para o quadro do parceiro ter cartões em três colunas
do $$
declare
  v_wise uuid := (select id from public.empresas_grupo where codigo = 'wise');
  v_a uuid := 'd0000000-0000-4000-a000-0000000a0011';
  v_b uuid := 'd0000000-0000-4000-a000-0000000a0012';
  v_pa uuid := 'd0000000-0000-4000-a000-0000000b0011';
  v_pb uuid := 'd0000000-0000-4000-a000-0000000b0012';
begin
  perform pg_temp.como(pg_temp.uid(1));
  insert into public.pedidos_rfp (id, titulo, cliente_nome, consultor_id, empresa_grupo_id, necessidade, requisitos, estado, created_at) values
    (v_a, 'CRM para a Curvatec', 'Curvatec Máquinas', pg_temp.uid(1), v_wise, 'Receber os contatos dos anúncios direto no CRM e responder cada um pelo WhatsApp no mesmo dia.',
     jsonb_build_array(jsonb_build_object('titulo', 'Contatos dos anúncios no CRM', 'texto', 'Cada contato entra sozinho, com a origem.'),
                       jsonb_build_object('titulo', 'Primeira mensagem automática')), 'publicado', now() - interval '40 days'),
    (v_b, 'ERP para a Serraria Bom Corte', 'Serraria Bom Corte', pg_temp.uid(1), v_wise, 'Controlar estoque de madeira e emitir nota sem planilha.', '[]', 'publicado', now() - interval '3 days');
  insert into public.rfp_participantes (id, pedido_id, parceiro_id, nome, solucao, convite_em, ordem) values
    (v_pa, v_a, pg_temp.uid(1001), 'Sistemas Araucária', 'Araucária Vendas', current_date - 38, 1),
    (v_pb, v_b, pg_temp.uid(1001), 'Sistemas Araucária', 'Araucária Gestão', current_date - 2, 1);
  update public.pedidos_rfp set etapa = 'convites' where id in (v_a, v_b);
  perform public.rfp_registrar_andamento(v_pa, 'reuniao', ((current_date - 36) + time '10:00') at time zone 'America/Sao_Paulo', null, true);
  perform public.rfp_registrar_andamento(v_pa, 'demonstracao', ((current_date - 28) + time '16:00') at time zone 'America/Sao_Paulo', null, true);
  perform public.rfp_registrar_andamento(v_pa, 'instalado', ((current_date - 20) + time '12:00') at time zone 'America/Sao_Paulo', null, true);
  perform public.rfp_registrar_andamento(v_pa, 'proposta', ((current_date - 12) + time '12:00') at time zone 'America/Sao_Paulo', null, true, 'R$ 890 por mês');
  update public.pedidos_rfp set etapa = 'decisao' where id = v_a;
end $$;

-- -------------------------------------------------------------------------------------
-- Hub integrado (11/12/2026, migração 68): marca da Litoral CRM, formação, autoavaliações, roteiro e prompts de exemplo,
-- uma empresa fora do perfil com plano publicado (Padaria Estrela, rosa@padariaestrela.demo), um lead no perfil com
-- diagnóstico e plano em rascunho (Metal Forte) e um lead com plano publicado, grupo e mensagens de acompanhamento
-- (Distribuidora Rio Ivaí, joao@distribuidorario.demo). Tudo fictício.
-- -------------------------------------------------------------------------------------
-- Volta todas as datas de um plano de exemplo, para mostrar uma empresa que já está mais adiante
create or replace function pg_temp.voltar_datas(p jsonb, dias int) returns jsonb language plpgsql as $f$
declare t text := p::text; d text;
begin
  for d in select distinct m[1] from regexp_matches(p::text, '(\d{4}-\d{2}-\d{2})', 'g') m order by 1 loop t := replace(t, d, (d::date - dias)::text); end loop;
  return t::jsonb;
end $f$;

do $$
declare
  v_lit uuid := pg_temp.uid(1004);
  v_mariana uuid := pg_temp.uid(3);
  v_link text; r jsonb; v_cad uuid; v_chave text; v_emp uuid; v_pl uuid; v_lead uuid; v_lead2 uuid; v_emp2 uuid; v_pl2 uuid; v_pl3 uuid;
  v_trilha uuid; c record; i int := 0; v_matriz jsonb := '{}'::jsonb; p text; cr text; n int := 0;
  v_conteudo jsonb;
begin
  perform pg_temp.como(null);
  update public.parceiros set cor_principal = '#2563EB', cor_destaque = '#F59E0B' where id = v_lit;

  -- Formação: aulas, materiais e uma trilha com certificado
  insert into public.formacao_conteudos (slug, codigo, tipo, titulo, subtitulo, descricao, corpo, tema, nivel, minutos, destaque, ordem) values
    ('funil-de-vendas', 'A01', 'aula', 'Funil de vendas que o time usa', 'Etapas claras e um lugar para registrar', 'Como desenhar as etapas da venda com critérios de passagem e começar a medir a conversão.', 'Toda venda passa por etapas. Quando o time combina quais são e o que precisa acontecer para passar de uma para a outra, fica fácil ver onde as vendas param.', 'Processo', 'introdutorio', 18, true, 1),
    ('meta-por-vendedor', 'A02', 'aula', 'Meta por vendedor', 'Do número da empresa ao número de cada um', 'Como dividir a meta mensal pelo time considerando carteira, histórico e capacidade.', 'A meta da empresa só vira ação quando cada vendedor sabe o próprio número e o que fazer por semana para chegar nele.', 'Metas', 'introdutorio', 14, false, 2),
    ('reuniao-semanal', 'A03', 'aula', 'Reunião comercial semanal', 'Pauta de 45 minutos que funciona', 'A pauta, os números e as decisões de uma reunião semanal curta.', 'Uma reunião semanal com pauta fixa: números da semana, negócios travados, combinados e próximos passos.', 'Gestão', 'introdutorio', 12, false, 3),
    ('follow-up', 'A04', 'aula', 'Retorno a quem não respondeu', 'Cadência de follow-up', 'Quando e como voltar a falar com o cliente que sumiu.', 'A maior parte das vendas perdidas morre sem resposta. Uma cadência simples resolve boa parte.', 'Processo', 'intermediario', 16, false, 4),
    ('indicadores-essenciais', 'A05', 'aula', 'Cinco números para olhar toda semana', 'Indicadores essenciais', 'Os números que mostram se o mês vai fechar.', 'Contatos novos, propostas, conversão, valor médio e previsão do mês.', 'Números', 'intermediario', 20, true, 5),
    ('playbook-modelo', null, 'playbook', 'Modelo de manual de vendas', null, 'Estrutura de manual com perfil de cliente, etapas, objeções e roteiros.', null, 'Processo', null, 30, false, 6),
    ('planilha-meta', null, 'planilha', 'Planilha de meta e capacidade', null, 'Calcula quantos contatos e propostas cada vendedor precisa por semana.', null, 'Metas', null, 10, false, 7),
    ('insight-dono-vendedor', null, 'insight', 'Quando o dono é o melhor vendedor', null, 'O que muda quando o dono sai da linha de frente.', 'O primeiro passo é escrever como o dono vende. O segundo é medir.', 'Gestão', null, 4, false, 8);
  insert into public.formacao_trilhas (slug, titulo, descricao, certificado) values
    ('imersao-gestao-comercial', 'Imersão em gestão comercial', 'Quatro aulas para organizar funil, metas, rotina e follow-up.', true)
  returning id into v_trilha;
  for c in select id, slug from public.formacao_conteudos where codigo in ('A01', 'A02', 'A03', 'A04') order by codigo loop
    i := i + 1;
    insert into public.formacao_trilha_itens (trilha_id, conteudo_id, posicao, modulo) values (v_trilha, c.id, i, case when i <= 2 then 'Estrutura' else 'Rotina' end);
  end loop;
  insert into public.formacao_metodo (fase, posicao, titulo, descricao, conteudo_id, rota, minutos) values
    ('Diagnosticar', 1, 'Responder a autoavaliação', 'Ver em que pé está o comercial.', null, '/parceiro/ferramentas', 5),
    ('Diagnosticar', 2, 'Calcular a receita de base', 'Quanto a carteira atual sustenta por mês.', null, '/parceiro/ferramentas', 5),
    ('Planejar', 3, 'Desenhar o funil', null, (select id from public.formacao_conteudos where codigo = 'A01'), null, 18),
    ('Planejar', 4, 'Dividir a meta por vendedor', null, (select id from public.formacao_conteudos where codigo = 'A02'), null, 14),
    ('Estruturar', 5, 'Começar a reunião semanal', null, (select id from public.formacao_conteudos where codigo = 'A03'), null, 12),
    ('Estruturar', 6, 'Combinar a cadência de retorno', null, (select id from public.formacao_conteudos where codigo = 'A04'), null, 16),
    ('Escalar', 7, 'Acompanhar os cinco números', null, (select id from public.formacao_conteudos where codigo = 'A05'), null, 20),
    ('Escalar', 8, 'Fazer a trilha completa', null, null, '/parceiro/formacao/trilha/imersao-gestao-comercial', 62);

  -- Autoavaliações rápidas (configuração de exemplo)
  insert into public.diagnosticos_rapidos (slug, titulo, objetivo, minutos, modo, config, ordem) values
    ('maturidade-rapida', 'Maturidade comercial em 3 minutos', 'Ver em que estágio está o comercial e por onde começar.', 3, 'soma',
     jsonb_build_object(
       'questions', jsonb_build_array(
         jsonb_build_object('id', 'q1', 'text', 'As vendas ficam registradas num sistema?', 'pillar', 'dados', 'options', jsonb_build_array(jsonb_build_object('label', 'Não', 'score', 0), jsonb_build_object('label', 'Em parte', 'score', 2), jsonb_build_object('label', 'Sim, todas', 'score', 3))),
         jsonb_build_object('id', 'q2', 'text', 'Cada vendedor tem a sua meta?', 'pillar', 'gestao', 'options', jsonb_build_array(jsonb_build_object('label', 'Não', 'score', 0), jsonb_build_object('label', 'Alguns', 'score', 2), jsonb_build_object('label', 'Sim', 'score', 3))),
         jsonb_build_object('id', 'q3', 'text', 'Existe reunião comercial toda semana?', 'pillar', 'gestao', 'options', jsonb_build_array(jsonb_build_object('label', 'Não', 'score', 0), jsonb_build_object('label', 'Às vezes', 'score', 1), jsonb_build_object('label', 'Sim', 'score', 3))),
         jsonb_build_object('id', 'q4', 'text', 'O time sabe as etapas da venda?', 'pillar', 'processo', 'options', jsonb_build_array(jsonb_build_object('label', 'Não', 'score', 0), jsonb_build_object('label', 'Cada um do seu jeito', 'score', 1), jsonb_build_object('label', 'Sim, escritas', 'score', 3)))),
       'pillars', jsonb_build_array(jsonb_build_object('id', 'dados', 'label', 'Dados'), jsonb_build_object('id', 'gestao', 'label', 'Gestão'), jsonb_build_object('id', 'processo', 'label', 'Processo')),
       'levels', jsonb_build_array(
         jsonb_build_object('min', 0, 'label', 'Inicial', 'summary', 'O comercial depende das pessoas. Comece pelo funil e pelo registro das vendas.'),
         jsonb_build_object('min', 5, 'label', 'Em organização', 'summary', 'O básico existe. Transforme em rotina com a reunião semanal.'),
         jsonb_build_object('min', 9, 'label', 'Estruturado', 'summary', 'Use os números para decidir e divida a meta por vendedor.'))), 1),
    ('planejamento-rapido', 'Planejamento comercial', 'Ver se a empresa tem meta, números e rotina para planejar o trimestre.', 4, 'percentual',
     jsonb_build_object(
       'questions', jsonb_build_array(
         jsonb_build_object('id', 'p1', 'text', 'A meta do trimestre está escrita?', 'pillar', 'metas', 'options', jsonb_build_array(jsonb_build_object('label', 'Não', 'score', 0), jsonb_build_object('label', 'Sim', 'score', 2))),
         jsonb_build_object('id', 'p2', 'text', 'Sabe quantas propostas precisa por mês?', 'pillar', 'metas', 'options', jsonb_build_array(jsonb_build_object('label', 'Não', 'score', 0), jsonb_build_object('label', 'Mais ou menos', 'score', 1), jsonb_build_object('label', 'Sim', 'score', 2))),
         jsonb_build_object('id', 'p3', 'text', 'Os números do mês passado foram analisados?', 'pillar', 'numeros', 'options', jsonb_build_array(jsonb_build_object('label', 'Não', 'score', 0), jsonb_build_object('label', 'Sim', 'score', 2)))),
       'pillars', jsonb_build_array(jsonb_build_object('id', 'metas', 'label', 'Metas'), jsonb_build_object('id', 'numeros', 'label', 'Números')),
       'levels', jsonb_build_array(
         jsonb_build_object('min', 0, 'label', 'Sem base', 'summary', 'Escreva a meta e comece a medir as propostas.'),
         jsonb_build_object('min', 40, 'label', 'Em construção', 'summary', 'Feche a conta de quantas propostas o mês precisa.'),
         jsonb_build_object('min', 80, 'label', 'Pronto para planejar', 'summary', 'Siga para o plano de 3 meses.'))), 2);

  -- Roteiro e prompts de exemplo (os reais ficam só na produção)
  insert into public.roteiros_diagnostico (versao, titulo, conteudo, ativo) values ('demo', 'Roteiro de demonstração',
    jsonb_build_object('versao', 'demo', 'titulo', 'Roteiro de demonstração', 'duracao_min', 120, 'blocos', jsonb_build_array(
      jsonb_build_object('id', '0', 'titulo', 'Abertura', 'minutos', 5, 'objetivo', 'Combinar o objetivo da conversa.', 'tipo', 'perguntas', 'perguntas', jsonb_build_array(
        jsonb_build_object('id', '0.1', 'texto', 'Apresentação e objetivo', 'essencial', true, 'origem', jsonb_build_array(), 'ajuda', 'Quem está na reunião e por que ela existe.', 'nota', ''))),
      jsonb_build_object('id', '1.0', 'titulo', 'Empresa e contexto', 'minutos', 10, 'objetivo', 'Entender o negócio.', 'tipo', 'perguntas', 'perguntas', jsonb_build_array(
        jsonb_build_object('id', '1.0.1', 'texto', 'O que a empresa vende e para quem', 'essencial', true, 'origem', jsonb_build_array('Hub'), 'ajuda', 'Produtos, clientes e regiões.', 'nota', ''),
        jsonb_build_object('id', '1.0.2', 'texto', 'Quem decide no comercial', 'essencial', false, 'origem', jsonb_build_array(), 'ajuda', 'Sócios, gestor, vendedores.', 'nota', ''))),
      jsonb_build_object('id', '1.14', 'titulo', 'Matriz de governança comercial 5x5', 'minutos', 7, 'objetivo', 'O decisor responde de 1 a 5.', 'tipo', 'matriz', 'perguntas', jsonb_build_array()),
      jsonb_build_object('id', '2', 'titulo', 'Dados a enviar', 'objetivo', 'Pelo grupo de WhatsApp em até 5 dias úteis.', 'tipo', 'dados', 'perguntas', jsonb_build_array(
        jsonb_build_object('id', '2.1', 'texto', 'Histórico de vendas mês a mês', 'essencial', true, 'origem', jsonb_build_array(), 'ajuda', 'Últimos 3 anos, por vendedor.', 'nota', ''),
        jsonb_build_object('id', '2.2', 'texto', 'Lista de clientes ativos', 'essencial', false, 'origem', jsonb_build_array(), 'ajuda', 'Com a última compra.', 'nota', ''))))), true);
  insert into public.prompts_ia (chave, texto, modelo) values
    ('conferencia', 'Prompt de demonstração: confira os insumos e devolva o objeto conferencia.', null),
    ('planejamento_consultoria', 'Prompt de demonstração: devolva o JSON do planejamento.', null),
    ('planejamento_solo', 'Prompt de demonstração: plano de 3 meses a partir do formulário.', null),
    ('sugestao_tarefa', 'Prompt de demonstração: como fazer a tarefa em 2 a 4 passos.', null);

  -- Matriz 5x5 de exemplo
  foreach p in array array['identidade', 'demanda', 'conversao', 'expansao', 'governanca'] loop
    foreach cr in array array['estrategia', 'processo', 'dados', 'tecnologia', 'pessoas'] loop
      n := n + 1;
      v_matriz := v_matriz || jsonb_build_object(p || '.' || cr, 1 + (n * 7) % 4);
    end loop;
  end loop;

  -- Empresa fora do perfil: cadastro, formulário guiado, conta e plano publicado
  v_link := public.garantir_link_cliente(v_lit);
  r := public.cadastrar_cliente_parceiro(jsonb_build_object('aceite_acordo', true, 'aceite_pesquisa', true, 'codigo', v_link, 'nome', 'Rosa Andrade', 'email', 'rosa@padariaestrela.demo',
    'whatsapp', '(44) 99811-2233', 'empresa', 'Padaria Estrela', 'cnpj', pg_temp.cnpj(5001), 'cargo', 'Sócia', 'faturamento_faixa', 'ate_150k',
    'vendedores', '2', 'segmento', 'Padaria e confeitaria', 'desafio', 'Vender encomendas para empresas', 'autoriza_parceiro', true, 'aceite_privacidade', true));
  v_cad := (r->>'id')::uuid; v_chave := r->>'chave';
  perform public.formulario_cliente_salvar(v_cad, v_chave, 9, jsonb_build_object(
    'geral', jsonb_build_object('empresa', 'Padaria Estrela', 'segmento', 'Padaria e confeitaria', 'cidade', 'Maringá, PR', 'responsavel', 'Rosa Andrade'),
    'comercial', jsonb_build_object('faturamento_mensal', 95000, 'meta_mensal', 120000, 'ticket_medio', 85, 'ciclo_venda_dias', 3, 'sazonalidade', 'Dezembro e maio são os meses fortes.'),
    'estrutura', jsonb_build_object('qtd_vendedores', 2, 'qtd_gestores', 0, 'tem_sdr', false, 'canais_venda', 'Balcão, WhatsApp e encomendas', 'dificuldades_time', 'Ninguém procura cliente novo.'),
    'marketing', jsonb_build_object('canais_aquisicao', 'Instagram e indicação', 'dependencia_indicacao', true),
    'crm', jsonb_build_object('crm_utilizado', '', 'confiabilidade_dados', 'baixa', 'taxas_conversao_conhecidas', false, 'faz_forecast', false),
    'gestao', jsonb_build_object('tem_reuniao_comercial', false, 'metas_individuais', false, 'cobranca_atividades', false),
    'processo', jsonb_build_object('tem_playbook', false, 'tem_scripts', false, 'padrao_proposta', true),
    'pessoas', jsonb_build_object('tem_onboarding', false, 'maior_gargalo', 'Depender do movimento do balcão.'),
    'matriz', v_matriz));
  v_emp := ((public.concluir_formulario_cliente(v_cad, v_chave))->>'empresa_id')::uuid;
  insert into public.convites (email, nome, papel, parceiro_id, is_responsavel_parceiro) values ('rosa@padariaestrela.demo', 'Rosa Andrade', 'parceiro', v_emp, true);
  insert into auth.users (id, email) values (pg_temp.uid(40), 'rosa@padariaestrela.demo');

  v_conteudo := jsonb_build_object(
    'capa', jsonb_build_object('titulo', 'Plano de ação de 3 meses', 'cliente', 'Padaria Estrela', 'parceiro', 'Litoral CRM'),
    'sumario_executivo', jsonb_build_object('tese', 'As vendas dependem do movimento do balcão: ninguém procura cliente novo nem acompanha números.',
      'estagio', 'Reativo', 'texto', 'A Padaria Estrela vende bem no balcão, mas não tem uma rotina para buscar encomendas de empresas, que é onde quer crescer. Os 3 meses organizam o básico: um lugar para registrar os pedidos, uma meta por pessoa e uma conversa semanal sobre os números.',
      'tres_maiores_riscos', jsonb_build_array('Crescer só quando o movimento ajuda', 'Perder encomendas por falta de retorno', 'Não saber se a meta vai fechar'),
      'o_que_os_3_meses_resolvem', 'Registro das vendas, meta por pessoa, reunião semanal e uma lista de empresas para oferecer encomendas.'),
    'pilares', jsonb_build_object('radar', jsonb_build_array(jsonb_build_object('pilar', 'Gestão', 'nota', 17), jsonb_build_object('pilar', 'Números', 'nota', 0),
      jsonb_build_object('pilar', 'Processo', 'nota', 15), jsonb_build_object('pilar', 'Pessoas', 'nota', 10), jsonb_build_object('pilar', 'Metas', 'nota', 58),
      jsonb_build_object('pilar', 'Demanda', 'nota', 14), jsonb_build_object('pilar', 'Execução', 'nota', 40)), 'pilar_que_limita', 'Números'),
    'prioridades', jsonb_build_array(
      jsonb_build_object('ordem', 1, 'titulo', 'Registrar todas as vendas e encomendas', 'o_que_fazer', 'Uma planilha simples com cliente, valor e data.', 'se_nao_fizer', 'A meta continua sendo palpite.'),
      jsonb_build_object('ordem', 2, 'titulo', 'Meta por pessoa e reunião semanal', 'o_que_fazer', 'Dividir a meta e conversar 30 minutos toda segunda.'),
      jsonb_build_object('ordem', 3, 'titulo', 'Lista de empresas para encomendas', 'o_que_fazer', 'Vinte empresas da região para oferecer café da manhã e eventos.')),
    'roteiro', jsonb_build_array(
      jsonb_build_object('mes', 1, 'inicio', current_date - 20, 'fim', current_date + 10, 'tema', 'Organizar o registro', 'objetivo_de_negocio', 'Saber quanto vende e de onde vem cada venda.',
        'ritual', 'Conversa de 30 minutos toda segunda-feira.', 'frentes', jsonb_build_array(
        jsonb_build_object('nome', 'Registro', 'acoes', jsonb_build_array(
          jsonb_build_object('id', 'M1-A1', 'titulo', 'Criar a planilha de vendas e encomendas', 'o_que_produzir', 'Planilha com cliente, produto, valor, data e canal.', 'responsavel_cargo', 'Sócia', 'prazo', current_date - 12, 'esforco', 'baixo', 'horas_estimadas', 2, 'criterio_pronto', 'Uma semana inteira registrada.', 'aula', 'A01'),
          jsonb_build_object('id', 'M1-A2', 'titulo', 'Registrar as vendas da semana', 'o_que_produzir', 'Todas as vendas da semana na planilha.', 'responsavel_cargo', 'Atendente', 'prazo', current_date - 3, 'esforco', 'baixo', 'criterio_pronto', 'Nenhum pedido fora da planilha.'))),
        jsonb_build_object('nome', 'Meta', 'acoes', jsonb_build_array(
          jsonb_build_object('id', 'M1-A3', 'titulo', 'Dividir a meta do mês por pessoa', 'o_que_produzir', 'Meta de cada atendente por semana.', 'responsavel_cargo', 'Sócia', 'prazo', current_date + 4, 'esforco', 'medio', 'criterio_pronto', 'Cada pessoa sabe o próprio número.', 'aula', 'A02'))))),
      jsonb_build_object('mes', 2, 'inicio', current_date + 11, 'fim', current_date + 40, 'tema', 'Rotina', 'objetivo_de_negocio', 'Acompanhar os números toda semana.',
        'frentes', jsonb_build_array(jsonb_build_object('nome', 'Gestão', 'acoes', jsonb_build_array(
          jsonb_build_object('id', 'M2-A1', 'titulo', 'Fazer a reunião semanal com a pauta fixa', 'o_que_produzir', 'Quatro reuniões com ata curta.', 'responsavel_cargo', 'Sócia', 'prazo', current_date + 25, 'esforco', 'medio', 'criterio_pronto', 'Quatro atas no mês.', 'aula', 'A03'),
          jsonb_build_object('id', 'M2-A2', 'titulo', 'Montar a lista de 20 empresas da região', 'o_que_produzir', 'Nome, contato e quem conhece alguém lá.', 'responsavel_cargo', 'Sócia', 'prazo', current_date + 35, 'esforco', 'medio', 'criterio_pronto', 'Lista com 20 empresas e contato.'))))),
      jsonb_build_object('mes', 3, 'inicio', current_date + 41, 'fim', current_date + 70, 'tema', 'Novos clientes', 'objetivo_de_negocio', 'Fechar as primeiras encomendas de empresas.',
        'frentes', jsonb_build_array(jsonb_build_object('nome', 'Demanda', 'acoes', jsonb_build_array(
          jsonb_build_object('id', 'M3-A1', 'titulo', 'Oferecer o café da manhã para 20 empresas', 'o_que_produzir', 'Mensagem e cardápio enviados.', 'responsavel_cargo', 'Sócia', 'prazo', current_date + 55, 'esforco', 'alto', 'criterio_pronto', '20 ofertas enviadas e respostas anotadas.', 'aula', 'A04'),
          jsonb_build_object('id', 'M3-A2', 'titulo', 'Responder a autoavaliação de novo', 'o_que_produzir', 'Matriz 5x5 respondida no portal.', 'responsavel_cargo', 'Sócia', 'prazo', current_date + 68, 'esforco', 'baixo', 'criterio_pronto', 'Comparação com o início feita.')))))),
    'indicadores', jsonb_build_object('tabela', jsonb_build_array(
      jsonb_build_object('indicador', 'Faturamento do mês', 'linha_base', 95000, 'unidade', 'R$', 'meta_mes3', 120000, 'frequencia', 'semanal', 'responsavel', 'Sócia'),
      jsonb_build_object('indicador', 'Encomendas de empresas', 'linha_base', 0, 'unidade', 'pedidos', 'meta_mes3', 6, 'frequencia', 'semanal', 'responsavel', 'Sócia'))),
    'rituais', jsonb_build_array(jsonb_build_object('nome', 'Conversa da segunda', 'frequencia', 'semanal', 'objetivo', 'Ver os números da semana e combinar a próxima.', 'duracao_min', 30,
      'pauta', jsonb_build_array('Vendas da semana', 'Encomendas em aberto', 'Combinados'))),
    'onde_trava', jsonb_build_object('proximos_passos', 'No fim do mês 3, responda a autoavaliação de novo. Se quiser ajuda para ir além, fale com a Wise Makers ou com a Litoral CRM.'));
  insert into public.planos_empresa (parceiro_id, cadastro_id, origem, situacao, conteudo, feito_por, gerado_em, inicio, fim)
  values (v_emp, v_cad, 'solo', 'rascunho', v_conteudo, 'regras', now() - interval '20 days', current_date - 20, current_date + 70) returning id into v_pl;
  perform public._publicar_plano(v_pl, null);
  update public.planos_empresa set publicado_em = now() - interval '20 days' where id = v_pl;
  update public.tarefas_empresa set status = 'feito', responsavel_nome = 'Rosa' where plano_id = v_pl and acao_id = 'M1-A1';
  update public.tarefas_empresa set status = 'fazendo', responsavel_nome = 'Júlia' where plano_id = v_pl and acao_id = 'M1-A2';
  update public.tarefas_empresa set sugestao = jsonb_build_object('passos', jsonb_build_array(
      'Some as vendas dos últimos 3 meses e tire a média por semana.', 'Divida pelo número de pessoas, considerando quem fica mais no balcão.',
      'Escreva o número de cada pessoa num quadro na cozinha.'), 'mensagem', null), sugestao_em = now()
   where plano_id = v_pl and acao_id = 'M1-A3';
  perform pg_temp.como(pg_temp.uid(40));
  perform public.formacao_marcar((select id from public.formacao_conteudos where codigo = 'A01'), true);
  perform public.formacao_marcar((select id from public.formacao_conteudos where codigo = 'A02'), null, true);
  perform pg_temp.como(null);

  -- Lead no perfil com diagnóstico registrado e plano em rascunho
  r := public.cadastrar_cliente_parceiro(jsonb_build_object('aceite_acordo', true, 'aceite_pesquisa', true, 'codigo', v_link, 'nome', 'Paulo Henrique', 'email', 'paulo@metalforte.demo',
    'whatsapp', '(44) 99700-1122', 'empresa', 'Metal Forte', 'cnpj', pg_temp.cnpj(5002), 'cargo', 'Diretor', 'faturamento_faixa', '500k_1m',
    'vendedores', '6', 'segmento', 'Estruturas metálicas', 'desafio', 'Previsibilidade de vendas', 'autoriza_parceiro', true, 'aceite_privacidade', true));
  select id into v_lead from public.indicacoes where cadastro_id = (r->>'id')::uuid;
  update public.indicacoes set responsavel_id = v_mariana, etapa = 'plano', data_reuniao = current_date - 9 where id = v_lead;
  insert into public.diagnosticos_lead (indicacao_id, roteiro_versao, respostas, matriz, dados, participantes, modalidade, transcricao, realizado_em) values
    (v_lead, 'demo', jsonb_build_object('0.1', 'Feita. Paulo e a gerente comercial Lívia.', '1.0.1', 'Estruturas metálicas para galpões, clientes do agro e da construção no Paraná.',
      '1.0.2', 'Paulo decide tudo. Lívia cuida dos 6 vendedores.'), v_matriz,
     jsonb_build_object('2.1', jsonb_build_object('status', 'recebido', 'nota', 'Planilha de 2023 a 2026.'), '2.2', jsonb_build_object('status', 'pendente', 'nota', '')),
     'Paulo Henrique (diretor), Lívia Prado (gerente comercial), Mariana Lopes (Wise)', 'online',
     'Mariana: Como vocês sabem quanto vão vender no mês? Paulo: Sinceramente, a gente só sabe no fim do mês. Lívia: Cada vendedor tem a planilha dele.', current_date - 9);
  insert into public.planos_empresa (indicacao_id, origem, situacao, conteudo, feito_por, gerado_em, gerado_por, conferencia)
  values (v_lead, 'consultoria', 'rascunho', jsonb_set(jsonb_set(v_conteudo, '{capa,cliente}', '"Metal Forte"'), '{sumario_executivo,tese}',
      '"A venda depende de cada vendedor e de planilhas separadas: ninguém vê o funil inteiro, e a previsão do mês só aparece no fim dele."') ||
      jsonb_build_object('acompanhamento', jsonb_build_array(
        jsonb_build_object('quando', current_date + 7, 'gatilho', 'prazo de M1-A1', 'acoes_ligadas', jsonb_build_array('M1-A1'), 'mensagem', 'Oi, Paulo e Lívia. A planilha única de vendas já está rodando? Se travou em algum ponto, me contem aqui. Mariana'),
        jsonb_build_object('quando', current_date + 21, 'gatilho', 'início do mês 2', 'acoes_ligadas', jsonb_build_array('M2-A1'), 'mensagem', 'Olá, pessoal. Começou o mês 2: a primeira reunião semanal com a pauta nova já aconteceu? Mariana'))),
    'ia', now() - interval '1 day', v_mariana,
    jsonb_build_object('pode_produzir', true, 'faltando_obrigatorio', jsonb_build_array(), 'dados_ausentes', jsonb_build_array(jsonb_build_object('bloco', '2.2', 'dado', 'Lista de clientes ativos', 'efeito', 'rebaixa a confiança da análise de carteira')), 'perguntas_ao_consultor', jsonb_build_array()));

  -- Lead com plano publicado, grupo de WhatsApp e acompanhamentos
  r := public.cadastrar_cliente_parceiro(jsonb_build_object('aceite_acordo', true, 'aceite_pesquisa', true, 'codigo', v_link, 'nome', 'João Ribas', 'email', 'joao@distribuidorario.demo',
    'whatsapp', '(44) 99655-4433', 'empresa', 'Distribuidora Rio Ivaí', 'cnpj', pg_temp.cnpj(5003), 'cargo', 'Sócio', 'faturamento_faixa', '300k_500k',
    'vendedores', '4', 'segmento', 'Distribuição de bebidas', 'desafio', 'Carteira parada', 'autoriza_parceiro', true, 'aceite_privacidade', true));
  select id into v_lead2 from public.indicacoes where cadastro_id = (r->>'id')::uuid;
  update public.indicacoes set responsavel_id = v_mariana, etapa = 'plano', data_reuniao = current_date - 40 where id = v_lead2;
  insert into public.whatsapp_grupos (jid, nome, ativo, ativado_em, indicacao_id) values ('120363000000000977@g.us', 'Rio Ivaí e Wise Makers', true, now() - interval '35 days', v_lead2);
  insert into public.planos_empresa (indicacao_id, origem, situacao, conteudo, feito_por, gerado_em, gerado_por, inicio, fim)
  values (v_lead2, 'consultoria', 'rascunho', jsonb_set(pg_temp.voltar_datas(v_conteudo, 55), '{capa,cliente}', '"Distribuidora Rio Ivaí"') ||
      jsonb_build_object('sumario_executivo', jsonb_build_object(
        'tese', 'Cada vendedor vende do seu jeito e ninguém sabe se o mês vai fechar antes do dia 30.',
        'estagio', 'Reativo',
        'texto', 'A Distribuidora Rio Ivaí tem carteira boa no interior do Paraná, mas cada vendedor guarda os números na própria planilha e a meta é uma só para o time. Os 3 meses organizam o básico: um registro único das vendas, uma meta por vendedor e uma reunião semanal sobre os números.',
        'tres_maiores_riscos', jsonb_build_array('Carteira parada sem ninguém perceber', 'Meta sem dono em cada vendedor', 'Saber do resultado só no fim do mês'),
        'o_que_os_3_meses_resolvem', 'Registro único das vendas, meta por vendedor, reunião semanal e uma lista de clientes parados para reativar.')) ||
      jsonb_build_object('acompanhamento', jsonb_build_array(
        jsonb_build_object('quando', current_date - 6, 'gatilho', 'prazo de M1-A1', 'acoes_ligadas', jsonb_build_array('M1-A1'), 'mensagem', 'Olá, João. A planilha de vendas ficou pronta? Se travou em algum ponto, me conte aqui. Mariana'),
        jsonb_build_object('quando', current_date + 1, 'gatilho', 'prazo de M1-A3', 'acoes_ligadas', jsonb_build_array('M1-A3'), 'mensagem', 'Olá, João. A meta de cada vendedor já foi combinada? A aula Meta por vendedor ajuda nessa conta. Mariana'),
        jsonb_build_object('quando', current_date + 30, 'gatilho', 'início do mês 2', 'acoes_ligadas', jsonb_build_array('M2-A1'), 'mensagem', 'Olá, pessoal. Começou o mês 2: como foi a primeira reunião semanal? Mariana'))),
    'ia', now() - interval '80 days', v_mariana, current_date - 75, current_date + 15) returning id into v_pl3;
  -- O plano só publica com a Matriz 5x5 inteira e o acordo aceito (migração 113). O acordo veio no cadastro
  insert into public.diagnosticos_lead (indicacao_id, matriz, realizado_em, concluido_em, concluido_por)
    select indicacao_id, v_matriz, current_date - 85, now() - interval '85 days', v_mariana from public.planos_empresa where id = v_pl3 and indicacao_id is not null
    on conflict (indicacao_id) do update set matriz = excluded.matriz, realizado_em = excluded.realizado_em, concluido_em = excluded.concluido_em, concluido_por = excluded.concluido_por;
  perform public._publicar_plano(v_pl3, v_mariana);
  v_emp2 := (select parceiro_id from public.planos_empresa where id = v_pl3);
  update public.acompanhamentos set situacao = 'enviada', enviada_em = now() - interval '5 days', enviada_por = v_mariana where plano_id = v_pl3 and quando < current_date;
  update public.tarefas set status = 'feito', concluida_em = now() - interval '5 days'
   where id in (select tarefa_id from public.acompanhamentos where plano_id = v_pl3 and situacao = 'enviada');
  update public.tarefas_empresa set status = 'feito' where plano_id = v_pl3 and acao_id in ('M1-A1', 'M1-A2', 'M1-A3', 'M2-A1');
  -- Consultoria estruturada (01/2027, migração 105): a Rio Ivaí está no mês 3, com os números medidos e as vendas de antes e depois
  update public.tarefas_empresa set prazo = prazo + 9, status = 'fazendo' where plano_id = v_pl3 and acao_id = 'M2-A2';
  update public.resultados_chave set meta = 200000, base = 150000 where fonte = 'faturamento' and objetivo_id in (select id from public.objetivos_empresa where plano_id = v_pl3);
  insert into public.medicoes_resultado (resultado_id, data, valor, nota)
  select k.id, current_date - x.d, x.v, x.n from public.resultados_chave k join public.objetivos_empresa o on o.id = k.objetivo_id and o.plano_id = v_pl3,
    (values (60, 1, null), (40, 2, 'Dois mercados novos'), (12, 4, 'Entrou a rede de padarias')) x(d, v, n) where k.titulo = 'Encomendas de empresas';
  insert into public.resultados_chave (objetivo_id, titulo, tipo, unidade, direcao, base, meta, frequencia, responsavel, prazo, ordem)
  select o.id, x.t, x.tipo, x.u, x.d, x.b, x.m, 'semanal', 'João', o.prazo, x.o from public.objetivos_empresa o join (values
      (1, 'Pedidos com vendedor e canal registrados', 'numero', '%', 'subir', 35, 95, 1), (1, 'Meta de cada vendedor publicada', 'entrega', '', 'subir', 0, 1, 2),
      (2, 'Reuniões semanais feitas no mês', 'numero', '', 'subir', 0, 4, 1), (2, 'Orçamentos sem retorno', 'numero', '%', 'descer', 42, 15, 2),
      (3, 'Clientes parados que voltaram a comprar', 'numero', '', 'subir', 0, 12, 1)) x(mes, t, tipo, u, d, b, m, o) on x.mes = o.mes where o.plano_id = v_pl3;
  insert into public.medicoes_resultado (resultado_id, data, valor)
  select k.id, current_date - x.d, x.v from public.resultados_chave k join public.objetivos_empresa o on o.id = k.objetivo_id and o.plano_id = v_pl3 join (values
      ('Pedidos com vendedor e canal registrados', 60, 48), ('Pedidos com vendedor e canal registrados', 45, 71), ('Pedidos com vendedor e canal registrados', 20, 92), ('Meta de cada vendedor publicada', 48, 1),
      ('Reuniões semanais feitas no mês', 30, 2), ('Reuniões semanais feitas no mês', 5, 4), ('Orçamentos sem retorno', 40, 36), ('Orçamentos sem retorno', 14, 27), ('Clientes parados que voltaram a comprar', 10, 3)) x(t, d, v) on x.t = k.titulo;
  -- Vendas por mês e vendedor: doze meses antes do plano e os meses depois dele
  insert into public.vendas_empresa (parceiro_id, mes, vendedor, valor, vendas, propostas, origem)
  select v_emp2, (date_trunc('month', current_date) - make_interval(months => m))::date, x.nome,
    round((x.base * (1 + 0.06 * sin(m * 1.3 + x.k)) * case when m <= 2 then 1 + x.ganho * (3 - m) / 2.0 else 1 end * case when m = 0 then 0.55 else 1 end)::numeric, -2),
    round(x.base / x.ticket * case when m <= 2 then 1.08 else 1 end * case when m = 0 then 0.55 else 1 end)::int, round(x.base / x.ticket * x.prop * case when m = 0 then 0.55 else 1 end)::int, 'planilha'
    from generate_series(0, 14) m, (values ('Marcos Teles', 62000, 0.22, 3100, 2.6, 0), ('Patrícia Lemos', 48000, 0.34, 2700, 2.9, 1), ('Edson Faria', 29000, 0.12, 2400, 3.8, 2), ('Lívia Ramos', 14000, 0.55, 2000, 4.4, 3)) x(nome, base, ganho, ticket, prop, k)
    where x.nome <> 'Lívia Ramos' or m <= 6;
  insert into public.metas_venda_empresa (parceiro_id, mes, valor)
  select v_emp2, (date_trunc('month', current_date) - make_interval(months => m))::date, 150000 + (3 - m) * 12500 from generate_series(0, 2) m;
  update public.parceiros set compartilha_resultado = true where id = v_emp2;
  insert into public.convites (email, nome, papel, parceiro_id, is_responsavel_parceiro) values ('joao@distribuidorario.demo', 'João Ribas', 'parceiro', v_emp2, true);
  insert into auth.users (id, email) values (pg_temp.uid(41), 'joao@distribuidorario.demo');
  -- O Levantamento da Rio Ivaí pela metade (26/12/2026): parte enviada, um pedido de ajuste e o resto em falta
  insert into public.dados_pedidos (indicacao_id, ordem, grupo, chave, titulo, ajuda, essencial, status, resposta, comentario_wise, enviado_em)
  select v_lead2, x.ordem, x.grupo, 'demo_' || x.ordem, x.titulo, x.ajuda, x.essencial, x.status, x.resposta, x.comentario, case when x.status <> 'pendente' then now() - interval '17 days' end
    from (values
      (1, 'Vendas', 'Vendas dos últimos 12 meses', 'Uma linha por mês com o total vendido.', true, 'recebido', 'Enviado pelo João na primeira semana.', null),
      (2, 'Vendas', 'Vendas por vendedor', 'O total de cada vendedor, mês a mês.', true, 'ajustar', 'Planilha de janeiro a junho.', 'Faltou o segundo semestre. Pode mandar de julho a dezembro?'),
      (3, 'Vendas', 'Orçamentos em aberto', null, false, 'pendente', null, null),
      (4, 'Clientes', 'Lista de clientes ativos', 'Quem comprou nos últimos 6 meses.', true, 'recebido', 'Exportado do sistema.', null),
      (5, 'Clientes', 'Clientes que pararam de comprar', null, true, 'pendente', null, null),
      (6, 'Time', 'Nome e função de cada pessoa do comercial', null, false, 'enviado', 'João, Carla, Rui e Denise.', null),
      (7, 'Time', 'Como a comissão é paga hoje', 'Pode ser um áudio ou um texto curto.', true, 'pendente', null, null),
      (8, 'Time', 'Metas do último trimestre', null, false, 'nao_tem', 'Ainda não trabalhamos com meta.', null)
    ) x(ordem, grupo, titulo, ajuda, essencial, status, resposta, comentario);
end $$;

-- Ferramentas: cálculos salvos e autoavaliações respondidas pela empresa de demonstração
insert into public.calculos_empresa (perfil_id, parceiro_id, tipo, entradas, resultado, created_at)
  select 'd0000000-0000-4000-a000-000000000040', parceiro_id, 'receita_base', '{"clientes":820,"inativos":310,"ticket":180,"compras":12,"reativacao":20}'::jsonb, '{"rotulo":"Receita parada na base inativa (12 meses)","valor":"R$ 669.600","numero":669600,"legenda":"310 clientes sem comprar representam 38% da sua base.","metricas":[{"rotulo":"Cenário de reativação escolhido","valor":"R$ 133.920"},{"rotulo":"Receita média por cliente ativo (ano)","valor":"R$ 2.160"},{"rotulo":"Participação da base inativa","valor":"38%"},{"rotulo":"Receita recuperada por mês","valor":"R$ 11.160"}],"cenarios":[{"rotulo":"Conservador","valor":"R$ 66.960"},{"rotulo":"Realista","valor":"R$ 133.920"},{"rotulo":"Agressivo","valor":"R$ 234.360"}],"leitura":"Mais de um terço da sua base parou de comprar. Isso costuma indicar ausência de rotina de recompra e de responsáveis claros pela carteira. É receita que já foi conquistada e está sendo perdida por falta de gestão.","intensidade":0.76}'::jsonb, now() - interval '9 days' from public.perfis where id = 'd0000000-0000-4000-a000-000000000040';
insert into public.calculos_empresa (perfil_id, parceiro_id, tipo, entradas, resultado, created_at)
  select 'd0000000-0000-4000-a000-000000000040', parceiro_id, 'meta_capacidade', '{"meta":160000,"ticket":900,"conversao":30,"vendedores":2}'::jsonb, '{"rotulo":"Oportunidades necessárias no mês","valor":"593","numero":593,"legenda":"Para faturar R$ 160.000 com ticket de R$ 900 e 30% de conversão.","metricas":[{"rotulo":"Negócios fechados necessários","valor":"178"},{"rotulo":"Meta por vendedor","valor":"R$ 80.000"},{"rotulo":"Oportunidades por vendedor","valor":"297"},{"rotulo":"Oportunidades por vendedor por semana","valor":"69"}],"cenarios":[{"rotulo":"Conversão 5 p.p. menor","valor":"712"},{"rotulo":"Conversão atual","valor":"593"},{"rotulo":"Conversão 5 p.p. maior","valor":"508"}],"leitura":"O ritmo semanal exigido está acima do que um vendedor consultivo costuma sustentar. Normalmente isso indica meta descolada da capacidade instalada: ou o time aumenta, ou a conversão e o ticket melhoram, ou a meta não será batida.","intensidade":1}'::jsonb, now() - interval '6 days' from public.perfis where id = 'd0000000-0000-4000-a000-000000000040';
insert into public.calculos_empresa (perfil_id, parceiro_id, tipo, entradas, resultado, created_at)
  select 'd0000000-0000-4000-a000-000000000040', parceiro_id, 'meta_capacidade', '{"meta":180000,"ticket":950,"conversao":35,"vendedores":2}'::jsonb, '{"rotulo":"Oportunidades necessárias no mês","valor":"542","numero":542,"legenda":"Para faturar R$ 180.000 com ticket de R$ 950 e 35% de conversão.","metricas":[{"rotulo":"Negócios fechados necessários","valor":"190"},{"rotulo":"Meta por vendedor","valor":"R$ 90.000"},{"rotulo":"Oportunidades por vendedor","valor":"271"},{"rotulo":"Oportunidades por vendedor por semana","valor":"63"}],"cenarios":[{"rotulo":"Conversão 5 p.p. menor","valor":"632"},{"rotulo":"Conversão atual","valor":"542"},{"rotulo":"Conversão 5 p.p. maior","valor":"474"}],"leitura":"O ritmo semanal exigido está acima do que um vendedor consultivo costuma sustentar. Normalmente isso indica meta descolada da capacidade instalada: ou o time aumenta, ou a conversão e o ticket melhoram, ou a meta não será batida.","intensidade":1}'::jsonb, now() - interval '2 days' from public.perfis where id = 'd0000000-0000-4000-a000-000000000040';
insert into public.calculos_empresa (perfil_id, parceiro_id, tipo, entradas, resultado, created_at)
  select 'd0000000-0000-4000-a000-000000000041', parceiro_id, 'previsibilidade_funil', '{"oportunidades":42,"ticket":38000,"conversao":25,"ciclo":40,"novasSemana":6}'::jsonb, '{"rotulo":"Faturamento projetado em 90 dias","valor":"R$ 1.140.000","numero":1140000,"legenda":"42 oportunidades abertas mais 78 novas com maturação dentro do período.","metricas":[{"rotulo":"Valor total do funil hoje","valor":"R$ 1.596.000"},{"rotulo":"Negócios previstos no período","valor":"30"},{"rotulo":"Média mensal projetada","valor":"R$ 380.000"},{"rotulo":"Ciclo de venda em meses","valor":"1,3"}],"cenarios":[{"rotulo":"Pessimista","valor":"R$ 798.000"},{"rotulo":"Provável","valor":"R$ 1.140.000"},{"rotulo":"Otimista","valor":"R$ 1.482.000"}],"leitura":"A entrada de novas oportunidades sustenta boa parte da projeção, o que é um bom sinal. O próximo passo é reduzir a variação da conversão entre vendedores.","intensidade":0.35}'::jsonb, now() - interval '5 days' from public.perfis where id = 'd0000000-0000-4000-a000-000000000041';
insert into public.calculos_empresa (perfil_id, parceiro_id, tipo, entradas, resultado, created_at)
  select 'd0000000-0000-4000-a000-000000000041', parceiro_id, 'dependencia_dono', '{"faturamento":1400000,"participacao":60,"horas":25,"clientes":22,"totalClientes":140}'::jsonb, '{"rotulo":"Receita mensal dependente do dono","valor":"R$ 840.000","numero":840000,"legenda":"Nível de risco: Atenção, com 52% de dependência ponderada.","metricas":[{"rotulo":"Receita anual em risco","valor":"R$ 10.080.000"},{"rotulo":"Horas por mês do dono no comercial","valor":"108"},{"rotulo":"Carteira atendida pelo dono","valor":"16%"},{"rotulo":"Nível de dependência","valor":"Atenção"}],"cenarios":[{"rotulo":"Transferir 25%","valor":"R$ 210.000"},{"rotulo":"Transferir 50%","valor":"R$ 420.000"},{"rotulo":"Transferir 75%","valor":"R$ 630.000"}],"leitura":"A dependência está em um patamar administrável, mas ainda existe concentração relevante. Transferir carteira exige processo documentado antes de transferir pessoas.","intensidade":0.52}'::jsonb, now() - interval '3 days' from public.perfis where id = 'd0000000-0000-4000-a000-000000000041';

-- Respostas de demonstração das autoavaliações rápidas, pontuadas pela própria função do banco
do $$
declare r record;
begin
  for r in select * from (values
    ('d0000000-0000-4000-a000-000000000040', 'maturidade-rapida', '{"q1":0,"q2":2,"q3":1,"q4":0}', 30),
    ('d0000000-0000-4000-a000-000000000040', 'maturidade-rapida', '{"q1":2,"q2":2,"q3":3,"q4":1}', 4),
    ('d0000000-0000-4000-a000-000000000041', 'planejamento-rapido', '{"p1":2,"p2":1,"p3":0}', 7)
  ) as t(perfil, slug, resp, dias) loop
    perform set_config('request.jwt.claims', json_build_object('sub', r.perfil, 'role', 'authenticated')::text, true);
    perform public.responder_diagnostico_rapido(r.slug, r.resp::jsonb);
    update public.respostas_diagnostico set created_at = now() - make_interval(days => r.dias)
     where id = (select id from public.respostas_diagnostico where perfil_id = r.perfil::uuid order by created_at desc limit 1);
  end loop;
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Formação: material com link, texto do playbook, a trilha concluída pelo João com o certificado
update public.formacao_conteudos set link_url = 'https://docs.google.com/spreadsheets/d/exemplo' where slug = 'planilha-meta';
update public.formacao_conteudos set corpo = E'Um manual de vendas junta num só lugar o que hoje está na cabeça de cada vendedor.\n\n## O que entra no manual\n\n- Perfil do cliente ideal\n- Etapas da venda e o critério de passagem\n- Objeções mais comuns e como responder\n- Roteiros de primeiro contato e de retorno\n\n## Como usar\n\nRevise o manual a cada trimestre na reunião comercial.' where slug = 'playbook-modelo';
insert into public.formacao_progresso (perfil_id, conteudo_id, concluido_em, ultimo_acesso)
select 'd0000000-0000-4000-a000-000000000041', i.conteudo_id, now() - interval '2 days', now() - interval '2 days'
  from public.formacao_trilha_itens i join public.formacao_trilhas t on t.id = i.trilha_id where t.slug = 'imersao-gestao-comercial'
on conflict (perfil_id, conteudo_id) do update set concluido_em = excluded.concluido_em;
insert into public.formacao_certificados (codigo, perfil_id, trilha_id, nome)
select 'DEMO2026A1', 'd0000000-0000-4000-a000-000000000041', id, 'João Ribas' from public.formacao_trilhas where slug = 'imersao-gestao-comercial'
on conflict do nothing;

-- Empresas da área do cliente: uma usando (João entrou há 2 dias) e uma parada (Rosa há 20 dias)
update auth.users set last_sign_in_at = now() - interval '2 days' where id = 'd0000000-0000-4000-a000-000000000041';
update auth.users set last_sign_in_at = now() - interval '20 days' where id = 'd0000000-0000-4000-a000-000000000040';

-- Clientes da Litoral espalhados pelas etapas do quadro do parceiro (28/12/2026): do indicado ao diagnóstico enviado
do $$
declare
  v_lit uuid := 'd0000000-0000-4000-a000-000000001004'; v_wise uuid := (select id from public.empresas_grupo where codigo = 'wise'); r record; v_cli uuid;
begin
  for r in select * from (values
    ('Autopeças Serra Azul', 'nova', 1, null::int, null::int, null::int, null::int, null::int),
    ('Móveis Araçá', 'em_contato', 6, 5, null, null, null, null),
    ('Vidros Bela Vista', 'em_contato', 9, 8, 6, null, null, null),
    ('Agro Campo Mourão', 'dados', 16, 15, 14, 7, null, null),
    ('Embalagens Tropeiro', 'plano', 24, 23, 22, 15, 10, null),
    ('Tintas Capivari', 'plano', 34, 33, 32, 25, 19, 3)
  ) t(nome, etapa, ha, contato, respondeu, reuniao, dados, diagnostico) loop
    insert into public.clientes (razao_social) values (r.nome) returning id into v_cli;
    insert into public.indicacoes (parceiro_id, empresa_grupo_id, cliente_id, sentido, origem, data, etapa, primeiro_contato_em, cliente_respondeu_em, data_reuniao, dados_recebidos_em, diagnostico_enviado_em)
    values (v_lit, v_wise, v_cli, 'parceiro_para_grupo', 'portal_parceiro', current_date - r.ha, r.etapa, now() - make_interval(days => r.contato), current_date - r.respondeu, current_date - r.reuniao,
            current_date - r.dados, current_date - r.diagnostico);
  end loop;
end $$;

-- O quadro do parceiro com os dois selos de venda (29/12/2026): a Rio Ivaí, que já usa o plano, fechou com a Wise; a Schmidt segue com proposta
update public.indicacoes i set etapa = 'fechada', data_fechamento = current_date - 6, meses_pontuais = 2, valor_pontual = 9994, valor_base = 3997, prazo_meses = 4
  from public.clientes c where c.id = i.cliente_id and c.razao_social = 'Distribuidora Rio Ivaí' and i.etapa = 'plano';

-- Cliente do parceiro que também é parceiro (27/12/2026, migração 104): a Rio Ivaí aceitou os termos e o João passou na prova, e continua
-- com a consultoria. A Padaria Estrela fica antes disso, com a aba Tornar-se parceiro.
do $$
declare v_joao uuid := 'd0000000-0000-4000-a000-000000000041'; v_trilha uuid; v_certas jsonb;
begin
  select id into v_trilha from public.trilhas where chave = 'como_vender';
  select jsonb_object_agg(p.id, g.correta) into v_certas from public.trilha_perguntas p join public.trilha_gabarito g on g.pergunta_id = p.id where p.trilha_id = v_trilha;
  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  perform public.termos_aceitar((public.termos_vigentes()->>'versao')::int, 'Aceito os termos de serviço', jsonb_build_object(
    'pais', 'BR', 'razao_social', 'Distribuidora Rio Ivaí Ltda', 'documento', '11.222.333/0001-81', 'endereco', 'Avenida Paraná, 1200, Centro', 'cidade', 'Ivaiporã', 'uf', 'PR',
    'nome', 'João Ribas', 'cargo', 'Sócio', 'poderes', true, 'ganho', jsonb_build_array(jsonb_build_object('tipo', 'projeto', 'pct', 5))));
  if v_certas is not null then perform public.corrigir_teste(v_trilha, v_certas); end if;
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Fornecedores de outros modelos de venda nos pedidos de demonstração, para ver os chips do quadro de RFP
-- Só Premium e Elite concorrem (migração 113)
update public.parceiros set nivel = 'B', nivel_ajuste_motivo = 'Demonstração' where id in (pg_temp.uid(1022), pg_temp.uid(1024), pg_temp.uid(1008)) and nivel not in ('A', 'B');
insert into public.rfp_participantes (pedido_id, parceiro_id, nome, solucao, situacao, proposta_valor, noticia_em, ordem) values
  ('d0000000-0000-4000-a000-0000000a0011', 'd0000000-0000-4000-a000-000000001024', 'Gestão em Foco', 'Consultoria de processos', 'convidado', null, now() - interval '9 days', 8),
  ('d0000000-0000-4000-a000-0000000a0001', 'd0000000-0000-4000-a000-000000001022', 'Pixel e Código', 'Site e landing page', 'proposta', 'R$ 9.500', now() - interval '1 day', 8),
  ('d0000000-0000-4000-a000-0000000a0012', 'd0000000-0000-4000-a000-000000001008', 'Contábil Paraná Consultiva', 'Contabilidade mensal', 'convidado', null, now(), 8)
on conflict do nothing;

-- Consultoria integral (migração 115): método genérico e duas empresas de demonstração. O método de verdade, as aulas e a carteira nunca vêm
-- para o repositório: são só dos consultores da Wise
insert into public.metodo_pilares (n, nome, para_o_cliente) values (1, 'Direção', 'Direção'), (2, 'Time', 'Time') on conflict do nothing;
insert into public.metodo_passos (n, titulo, pilar, objetivo, para_o_cliente) values
  (1, 'Etapa um', 1, 'Entender a empresa de demonstração', 'Entender onde a empresa está'), (2, 'Etapa dois', 2, 'Combinar a meta de demonstração', 'Definir a meta') on conflict do nothing;
insert into public.metodo_aulas (codigo, fase, ordem, fase_nome, titulo, vimeo_id, segundos, resumo) values ('D1-01', 1, 1, 'Fase de demonstração', 'Aula de demonstração', '1', 60, 'Resumo de demonstração') on conflict do nothing;
insert into public.metodo_passo_aulas (passo, aula, ordem) values (1, 'D1-01', 0) on conflict do nothing;
-- Vídeo de demonstração: filme de licença aberta (Big Buck Bunny), só para a tela ter o que tocar
update public.formacao_conteudos set video_url = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' where codigo in ('A01', 'A02') and video_url is null;
-- A aula aberta que prepara o cliente para cada etapa: as duas primeiras publicadas que têm vídeo
insert into public.metodo_passo_previas (passo, conteudo_id) select x.n, x.id from (select row_number() over (order by codigo nulls last, titulo)::int n, id from public.formacao_conteudos where publicado and video_url is not null and tipo = 'aula') x where x.n <= 2 on conflict do nothing;
insert into public.metodo_tarefas (passo, ordem, encontro, titulo, quem, momento, para_o_cliente, aulas) values
  (1, 1, 1, 'Pedir os relatórios', 'cliente', 'antes', 'Mande os relatórios de venda dos últimos meses.', '{D1-01}'), (1, 2, 1, 'Conversar com quem decide', 'juntos', 'reuniao', null, '{D1-01}'),
  (2, 1, 1, 'Fechar a meta do trimestre', 'juntos', 'reuniao', null, '{}') on conflict do nothing;
update public.perfis set atende_consultoria = true where id in ('d0000000-0000-4000-a000-000000000001', 'd0000000-0000-4000-a000-000000000003') and not atende_consultoria;
insert into public.carteira_projetos (id, empresa, consultor_id, cadencia, segmento, objetivo, inicio) values
  ('e0000000-0000-4000-d000-000000000001', 'Empresa de demonstração Um', 'd0000000-0000-4000-a000-000000000001', 'quinzenal', 'Comércio', 'Ter meta e rotina de vendas', public.hoje() - 30),
  ('e0000000-0000-4000-d000-000000000002', 'Empresa de demonstração Dois', 'd0000000-0000-4000-a000-000000000003', 'semanal', 'Indústria', null, public.hoje() - 60) on conflict do nothing;
insert into public.carteira_passos (id, projeto_id, passo, titulo, para_o_cliente, situacao, ordem) values
  ('e0000000-0000-4000-d100-000000000001', 'e0000000-0000-4000-d000-000000000001', 1, 'Etapa um', 'Entender onde a empresa está', 'agora', 1),
  ('e0000000-0000-4000-d100-000000000002', 'e0000000-0000-4000-d000-000000000001', 2, 'Etapa dois', 'Definir a meta', 'depois', 2) on conflict do nothing;
insert into public.carteira_reunioes (id, projeto_id, quando, pauta) values
  ('e0000000-0000-4000-d200-000000000001', 'e0000000-0000-4000-d000-000000000001', date_trunc('day', now()) + interval '3 days 13 hours', '{Conferir os relatórios,Combinar a próxima etapa}') on conflict do nothing;
insert into public.carteira_tarefas (id, projeto_id, passo_id, reuniao_id, quem, momento, titulo, para_o_cliente, prazo) values
  ('e0000000-0000-4000-d300-000000000001', 'e0000000-0000-4000-d000-000000000001', 'e0000000-0000-4000-d100-000000000001', 'e0000000-0000-4000-d200-000000000001', 'cliente', 'antes', 'Mandar os relatórios', 'Mande os relatórios de venda dos últimos meses.', public.hoje() + 2),
  ('e0000000-0000-4000-d300-000000000002', 'e0000000-0000-4000-d000-000000000001', 'e0000000-0000-4000-d100-000000000001', 'e0000000-0000-4000-d200-000000000001', 'consultor', 'antes', 'Ler os relatórios', null, public.hoje() + 2) on conflict do nothing;

-- Fica por último: desliga os gatilhos só para escrever a história antiga e liga de novo
-- Demonstração da tela Resultados: 12 meses de história. Só linhas novas; nenhuma empresa existente muda de etapa.
-- Sem os gatilhos, para não criar tarefas nem notificações de contratos antigos. Pode rodar de novo.
begin;
set local session_replication_role = replica;
do $$
declare
  w uuid := (select id from public.empresas_grupo where codigo = 'wise'); g uuid := 'd0000000-0000-4000-a000-000000000001'; m uuid := 'd0000000-0000-4000-a000-000000000003';
  r record; c uuid; i uuid; ind date; fec date; pago date; paro date; p uuid; n int := 0;
begin
  delete from public.rfp_participantes where pedido_id::text like 'e0000000-0000-4000-c000-%';
  delete from public.pedidos_rfp where id::text like 'e0000000-0000-4000-c000-%';
  delete from public.comissoes where indicacao_id::text like 'e0000000-0000-4000-b000-%';
  delete from public.indicacoes where id::text like 'e0000000-0000-4000-b000-%';
  delete from public.clientes where id::text like 'e0000000-0000-4000-a000-%';
  -- parceiro (final do id), cliente, dias desde a indicação, etapa, dias até a reunião, dias até fechar, venda pontual, mensalidade, situação da comissão
  for r in select * from (values
    ('1001', 'Esquadrias Vale do Sol', 245, 'fechada', 9, 38, 9994, 3997, 'paga'), ('1002', 'Móveis Planalto', 226, 'fechada', 12, 45, 5997, 0, 'paga'),
    ('1006', 'Tintas Horizonte Azul', 204, 'fechada', 7, 30, 9994, 3997, 'paga'), ('1001', 'Embalagens Rio Claro', 176, 'fechada', 10, 41, 9994, 5997, 'paga'),
    ('1008', 'Ferragens Bom Pastor', 158, 'fechada', 14, 52, 5997, 3997, 'paga'), ('1009', 'Confecções Lua Nova', 139, 'fechada', 8, 36, 9994, 0, 'paga'),
    ('1006', 'Autopeças Trevo', 118, 'fechada', 11, 43, 9994, 3997, 'paga'), ('1001', 'Distribuidora Serra Verde', 92, 'fechada', 6, 34, 9994, 5997, 'nf_recebida'),
    ('1002', 'Laticínios Boa Vista', 74, 'fechada', 9, 47, 5997, 3997, 'a_pagar'), ('1008', 'Colchões Descanso', 60, 'fechada', 7, 40, 9994, 3997, 'a_pagar'),
    ('1004', 'Pisos Aliança', 66, 'proposta', 10, 24, 0, 0, null), ('1006', 'Papelaria Central', 58, 'proposta', 12, 23, 0, 0, null), ('1009', 'Equipamentos Norte Sul', 49, 'dados', 8, 9, 0, 0, null),
    ('1008', 'Calçados Passo Firme', 44, 'dados', 10, 12, 0, 0, null), ('1001', 'Vidraçaria Cristalina', 38, 'reuniao', 60, 10, 0, 0, null), ('1002', 'Metalúrgica Jaraguá', 33, 'em_contato', null, 4, 0, 0, null),
    ('1006', 'Rações Campo Bom', 29, 'em_contato', null, 3, 0, 0, null), ('1009', 'Uniformes Aurora', 131, 'perdida', 9, 30, 0, 0, null), ('1002', 'Plásticos Itaipu', 187, 'perdida', null, 25, 0, 0, null)
  ) v(par, cli, dias, etapa, ate_reuniao, ate_fim, pontual, mensal, com) loop
    n := n + 1; p := ('d0000000-0000-4000-a000-00000000' || r.par)::uuid; c := ('e0000000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid; i := ('e0000000-0000-4000-b000-' || lpad(n::text, 12, '0'))::uuid;
    ind := public.hoje() - r.dias; fec := ind + r.ate_fim;
    insert into public.clientes (id, razao_social, contato_nome, consentimento) values (c, r.cli, 'Contato da empresa', true);
    insert into public.indicacoes (id, sentido, parceiro_id, empresa_grupo_id, cliente_id, origem, data, responsavel_id, etapa, etapa_desde, data_reuniao, primeiro_contato_em, cliente_respondeu_em,
        diagnostico_enviado_em, devolutiva_em, valor_pontual, meses_pontuais, valor_base, data_fechamento, motivo_perda, created_at, updated_at, ultima_atualizacao)
      values (i, 'parceiro_para_grupo', p, w, c, 'reuniao', ind, case when n % 3 = 0 then m else g end, r.etapa, fec, ind + r.ate_reuniao, (ind + 1 + n % 4)::timestamptz, case when r.ate_reuniao is not null then ind + 4 end,
        case when r.etapa in ('fechada', 'proposta') then ind + r.ate_reuniao + 9 end, case when r.etapa in ('fechada', 'proposta') then ind + r.ate_reuniao + 12 end, nullif(r.pontual, 0), case when r.pontual > 5997 then 2 when r.pontual > 0 then 1 end,
        nullif(r.mensal, 0), case when r.etapa = 'fechada' then fec end, case when r.etapa = 'perdida' then 'Adiou o investimento' end, ind, fec, fec);
    if r.com is not null then
      pago := least(fec + 32, public.hoje());
      insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, responsavel_perfil_id, percentual, base_descricao, base_valor, valor, estado, a_pagar_em, nf_recebida_em, paga_em, parcela, created_at)
        select i, p, x.b, case when x.b = 'responsavel' then g end, x.pct, 'Valor da venda', x.base, round(x.base * x.pct / 100, 2), r.com, fec + 15, case when r.com in ('paga', 'nf_recebida') then fec + 20 end, case when r.com = 'paga' then pago end, x.parc, fec
          from (values ('parceiro', 6.0, r.pontual, 'pontual'), ('responsavel', 1.5, r.pontual, 'pontual'), ('parceiro', 40.0, r.mensal, 'continuo'), ('responsavel', 10.0, r.mensal, 'continuo')) x(b, pct, base, parc) where x.base > 0;
    end if;
  end loop;
  -- Pedidos de compra que já terminaram e dois parados
  n := 0;
  for r in select * from (values ('Sistema de gestão para a Química Andrade', 'Química Andrade', 150, 'contratado', 34, 'f127f4c9'), ('Marketing para a Casa Nobre', 'Casa Nobre', 112, 'contratado', 28, null),
      ('CRM para a Rota Sul', 'Rota Sul', 80, 'contratado', 31, '66bd2fcd'), ('Contabilidade para a Polimax', 'Polimax', 26, 'avaliacao', 12, '995ebd4a')) v(tit, cli, dias, etapa, ate, cat) loop
    n := n + 1; i := ('e0000000-0000-4000-c000-' || lpad(n::text, 12, '0'))::uuid; ind := public.hoje() - r.dias;
    insert into public.pedidos_rfp (id, empresa_grupo_id, cliente_nome, titulo, consultor_id, necessidade, estado, etapa, etapa_desde, created_at, categorias_sugeridas) values (i, w, r.cli, r.tit, m, 'Pedido de demonstração', case when r.etapa = 'contratado' then 'encerrado' else 'publicado' end, r.etapa, ind + r.ate, ind,
      coalesce((select jsonb_agg(jsonb_build_object('nome', k.nome, 'motivo', 'Pedido de demonstração', 'categoria_id', k.id)) from public.categorias k where k.id::text like r.cat || '%'), '[]'));
    insert into public.rfp_participantes (pedido_id, parceiro_id, nome, situacao, situacao_desde, convite_em, reuniao_em, proposta_em, resultado_em)
      select i, ('d0000000-0000-4000-a000-00000000' || x.par)::uuid, x.nome, case when r.etapa = 'contratado' then case when x.o = 1 then 'escolhido' else 'nao_escolhido' end when x.o = 1 then 'proposta' else 'convidado' end, ind + r.ate, ind + 2,
             case when r.etapa = 'contratado' or x.o = 1 then ind + 2 + x.o * 2 + n end, case when r.etapa = 'contratado' or x.o = 1 then ind + 12 + x.o end, case when r.etapa = 'contratado' then ind + r.ate end
        from (values (1, '1001', 'Proposta A'), (2, '1002', 'Proposta B')) x(o, par, nome);
  end loop;
  -- Os pagamentos do seed caíram todos no mesmo dia: espalha pelos últimos meses, sem mudar valor nem estado
  update public.comissoes k set paga_em = now() - make_interval(days => 12 + 31 * (x.o::int % 5)) from (select id, row_number() over (order by indicacao_id, id) o from public.comissoes where estado = 'paga' and indicacao_id::text not like 'e0000000-%') x where x.id = k.id;
end $$;
commit;
