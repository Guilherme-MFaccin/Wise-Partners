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
-- Parceria encerrada por inatividade (fluxo completo, com decisão do Diretor)
-- -------------------------------------------------------------------------------------
do $$
declare v_fluxo uuid;
begin
  perform pg_temp.como(null);
  insert into public.fluxos_desligamento (parceiro_id, tipo, estado, em_risco_em, tentativa_1_em, tentativa_2_em, sugerido_em, motivo)
  values (pg_temp.uid(1041), 'inatividade', 'sugerido', current_date - 75, current_date - 75, current_date - 58, current_date - 25,
          'Sem indicação qualificada nem contrapartida comprovada em 180 dias')
  returning id into v_fluxo;
  perform pg_temp.como(pg_temp.uid(2));
  perform public.decidir_desligamento(v_fluxo, true);
  perform pg_temp.como(pg_temp.uid(1));
  perform public.gerar_aviso_desligamento(v_fluxo);
  perform pg_temp.como(null);
  update public.fluxos_desligamento set data_encerramento = current_date where id = v_fluxo;
  perform public.encerrar_parceria(v_fluxo);
end $$;

-- -------------------------------------------------------------------------------------
-- Base Ativa: um ciclo concluído e um em andamento
-- -------------------------------------------------------------------------------------
select pg_temp.como(pg_temp.uid(1));
update public.ciclos_base_ativa set estado = 'em_ciclo', inicio = current_date - 120 where parceiro_id = pg_temp.uid(1001);
update public.base_ativa_encontros e set realizado = true from public.ciclos_base_ativa c
 where c.id = e.ciclo_id and c.parceiro_id = pg_temp.uid(1001);
update public.ciclos_base_ativa set evento_data = current_date - 30, evento_descricao = 'Café com a carteira em Curitiba'
 where parceiro_id = pg_temp.uid(1001);
update public.ciclos_base_ativa set estado = 'em_ciclo', inicio = current_date - 35 where parceiro_id = pg_temp.uid(1003);
update public.base_ativa_encontros e set realizado = true from public.ciclos_base_ativa c
 where c.id = e.ciclo_id and c.parceiro_id = pg_temp.uid(1003) and e.numero <= 2;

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
  ('d0000000-0000-4000-a000-000000001009', 'Otávio Rocha', 'otavio@metalnorte.demo', '44992220003', 'Metal Norte', pg_temp.cnpj(9203), 'Gerente comercial', '250k_500k', 5, 'Metalurgia', 'Muita proposta e pouco fechamento', false, 'demo', true, 'agenda', 'reuniao_feita', 'demo3', now() - interval '9 days', now() - interval '3 days', null, pg_temp.uid(3)),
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
    'faturamento', '250k_500k', 'vendedores', '3', 'categoria_id', v_cat, 'clientes_ativos', '150', 'aceite_termo', true,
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
 where p.data_assinatura is not null and p.tipo_parceria = 'comercial' order by p.nome_fantasia limit 1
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
