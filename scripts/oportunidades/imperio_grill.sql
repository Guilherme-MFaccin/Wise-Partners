-- Império Grill (09/12/2026): segundo possível cliente da Wise trazido pelo Lenon (PluggMe), no funil Para a Wise fechar.
-- Diagnóstico comercial 360 em 08/12/2026, conduzido por Guilherme Faccin com o Lenon, sem custo pela parceria com a PluggMe.
-- O diagnóstico continua: a empresa manda os dados, a Wise manda as perguntas e monta o plano de ação de seis meses.
-- Fonte do cartão: a transcrição organizada da reunião (anexada ao histórico). Os nomes das pessoas da Império Grill não
-- ficaram claros no áudio e estão marcados "a confirmar".
-- O PDF da transcrição sobe antes para documentos/oportunidades/b0b43f28-4aba-4fbc-9937-b463145b0687/.
-- Roda uma vez: se o cliente já estiver no funil, para sem mudar nada.
begin;

do $$
declare
  v_id constant uuid := 'b0b43f28-4aba-4fbc-9937-b463145b0687';
  v_pluggme constant uuid := '969ac282-f078-4db0-ac22-667191d46cec';
  v_closer constant uuid := '3acc7634-bd1e-41a5-8230-a6d7e29ef647';
  v_grupo constant text := '120363433413264262@g.us';
  v_wise uuid;
  v_cliente uuid;
begin
  if exists (select 1 from public.indicacoes where id = v_id)
     or exists (select 1 from public.clientes where razao_normalizada = public.normalizar_texto('Império Grill')) then
    raise exception 'A Império Grill já está no portal. Nada foi mudado.';
  end if;
  select id into strict v_wise from public.empresas_grupo where codigo = 'wise';

  -- Sem contato pessoal no cadastro do cliente; as pessoas ficam no cartão interno
  insert into public.clientes (razao_social) values ('Império Grill') returning id into v_cliente;

  -- Etapa Reunião com a data já passada: a tarefa da etapa é mandar o plano de ação e a proposta
  insert into public.indicacoes (id, sentido, parceiro_id, empresa_grupo_id, cliente_id, origem, origem_detalhe, data, responsavel_id,
                                 etapa, etapa_desde, data_reuniao, necessidade, observacoes)
  values (v_id, 'parceiro_para_grupo', v_pluggme, v_wise, v_cliente, 'acao_conjunta',
          'Lenon (PluggMe) levou a Wise até a Império Grill e participou do diagnóstico comercial 360, oferecido sem custo pela parceria', '2026-12-08', v_closer,
          'reuniao', '2026-12-08 12:00:00-03', '2026-12-08',
          'Estruturar o processo comercial e o uso do CRM para responder rápido, acompanhar orçamentos e saber por que perde vendas. Também precisa preparar a entrada de um vendedor novo em janeiro e definir funções e remuneração da gestão comercial.',
          'Oferecido sem custo pela parceria com a PluggMe: diagnóstico, grupo de WhatsApp, plano de ação de seis meses e acesso à plataforma de formação. Consultoria paga como opção para depois: quinzenal 4 mil reais por mês ou semanal 7 mil reais por mês, contrato de seis meses, visitas de 3 horas a 3 horas e meia.');

  -- Cartão do possível cliente
  insert into public.oportunidades_ficha (indicacao_id, resumo, ficha, atualizada_por)
  values (v_id,
    'A Império Grill é uma loja regional que revende churrasqueiras, sistemas de automação, coifas, material de alvenaria e acessórios, todos fabricados por terceiros, com venda consultiva e sob medida. A dor principal é o atendimento: clientes ficam sem resposta no WhatsApp e sem orçamento porque quem vende também mede, projeta e gere a equipe. Não falta cliente, todas as vendas vêm de quem procura a loja, mas não há processo nem números de perda. A Wise ofereceu diagnóstico, plano de ação de seis meses e plataforma de formação sem custo pela parceria com a PluggMe, e ficou combinado abrir um grupo de WhatsApp para a empresa enviar os dados.',
    jsonb_build_object(
      'segmento', 'Varejo e revenda de churrasqueiras, automação para churrasqueiras e coifas',
      'empresa', 'Revende churrasqueiras pré-moldadas, portáteis, de ferro fundido e a bafo, material de alvenaria e refratário, automação (espeto giratório e grelha que sobe e desce), coifas e acessórios como espetos e facas. Não fabrica nada: mede e vende, e a fábrica parceira confecciona e instala a automação. Atende consumidor final e construtoras, tem equipe própria de instalação não especializada e se descreve como empresa regional. Hoje são dois vendedores na loja.',
      'local', 'Cidade a confirmar',
      'sistemas', jsonb_build_array(
        'Sistema interno de faturamento (pedidos, financeiro e relatórios por cliente e por produto; histórico difícil de importar)',
        'PluggMe (CRM com o WhatsApp da loja, IA de atendimento e Kanban de propostas; uso de fato a partir de 04/01)',
        'SketchUp (projetos dos clientes)'),
      'decisores', jsonb_build_array(
        jsonb_build_object('nome', 'Silvio (nome a confirmar)', 'cargo', 'Vendedor e gestor comercial', 'papel', 'Assumiu a gestão comercial sem largar a venda, faz projetos e medições, vai conduzir a contratação e o treino do vendedor novo. Principal interlocutor da operação.'),
        jsonb_build_object('nome', 'Pessoa 2 (nome a confirmar)', 'cargo', 'Gestão', 'papel', 'Perguntou o preço da consultoria, mostrou os relatórios por produto e ficou de enviar os dados.'),
        jsonb_build_object('nome', 'Pessoa 3 (nome a confirmar)', 'cargo', 'Gestão, possivelmente sócio', 'papel', 'Conhece o histórico com construtoras e o sistema de faturamento; diz que hoje fica menos na loja e deixou as vendas com o Silvio.'),
        jsonb_build_object('nome', 'Rodney (nome a confirmar)', 'cargo', 'Financeiro', 'papel', 'Citado pelo Lenon como quem vai comprovar o resultado nos números. Não aparece falando na reunião.')),
      'numeros', jsonb_build_array(
        jsonb_build_object('rotulo', 'Vendedores hoje', 'valor', '2 (Silvio e Anny)'),
        jsonb_build_object('rotulo', 'Contratação prevista', 'valor', '1 vendedor novo em janeiro'),
        jsonb_build_object('rotulo', 'Tempo médio de venda', 'valor', 'de 30 a 40 dias para começar e finalizar'),
        jsonb_build_object('rotulo', 'Origem das vendas', 'valor', '100% de clientes que chegam à loja'),
        jsonb_build_object('rotulo', 'Projetos de obra com espaço de churrasqueira mal planejado', 'valor', '90 em cada 100'),
        jsonb_build_object('rotulo', 'Números de WhatsApp na tentativa anterior com a PluggMe', 'valor', 'três'),
        jsonb_build_object('rotulo', 'Instalação com equipe própria', 'valor', 'um dia da semana separado para o serviço'),
        jsonb_build_object('rotulo', 'Início do uso efetivo da PluggMe', 'valor', '4 de janeiro'),
        jsonb_build_object('rotulo', 'Recesso da loja', 'valor', 'fecha dia 23 e volta dia 4'),
        jsonb_build_object('rotulo', 'Dias parados para estruturação interna', 'valor', '4 e 5, se precisar 6'),
        jsonb_build_object('rotulo', 'Prazo da Wise para receber informações', 'valor', 'trabalha até dia 22'),
        jsonb_build_object('rotulo', 'Horizonte do plano de ação', 'valor', 'próximos 6 meses, até julho do ano que vem')),
      'dores', jsonb_build_array(
        'Clientes sem resposta no WhatsApp e cobrando orçamento enquanto o vendedor está na rua medindo.',
        'Venda muito consultiva e sob medida: o vendedor precisa projetar, e o processo está na cabeça do Silvio.',
        'Não sabem quanto deixam de faturar por demora na resposta nem por que o cliente não fechou.',
        'Gestor comercial acumula venda e gestão, sem remuneração ligada ao resultado da loja.',
        'Dificuldade de contratar e reter mão de obra, e processo de contratação pouco atrativo.',
        'Uso fraco da PluggMe: WhatsApps individuais retirados e IA de atendimento que confunde o cliente em produtos sob medida.',
        'Muitos canais de entrada sem organização num só lugar.',
        'Faturamento anual sem crescimento, com estrutura para vender mais.',
        'Poucos clientes recorrentes e base de clientes pouco trabalhada.',
        'Coifas com vendas que oscilam ao longo do ano e mercado pouco explorado.',
        'Histórico do sistema de faturamento difícil de importar.',
        'Experiência ruim com construtora: lucro baixo e dificuldade para receber.'),
      'recomendacoes', jsonb_build_array(
        'Configurar a IA ou usar um formulário com opções para qualificar o cliente antes de passar ao vendedor.',
        'Mapear de onde vem cada cliente (loja, indicação, arquiteto, construtor, engenheiro, pedreiro, redes sociais) e registrar tudo no CRM.',
        'Escrever o processo de vendas para treinar o vendedor novo e separar funções entre rua e projeto interno.',
        'Usar o Kanban de propostas da PluggMe para acompanhar orçamentos e ver o total proposto.',
        'Trabalhar a base de clientes a partir da lista venda a venda e da curva ABC, reativando quem parou de comprar.',
        'Rever o comissionamento: meta mais baixa e comissão maior no início, com meta subindo aos poucos.',
        'Seguir as três fases da metodologia: organizar demanda e atendimento, expandir internamente e depois buscar novos canais e áreas de atuação.'),
      'proposta', jsonb_build_object(
        'data', '08/12/2026',
        'resumo', 'Pela parceria com a PluggMe, diagnóstico, grupo de WhatsApp, plano de ação de seis meses e acesso à plataforma de formação sem custo. Como opção para depois, consultoria presencial paga com contrato de seis meses e visitas de 3 horas a 3 horas e meia.',
        'opcoes', jsonb_build_array(
        jsonb_build_object('nome', 'Diagnóstico, plano de ação e plataforma pela parceria PluggMe', 'valor', 'sem custo'),
        jsonb_build_object('nome', 'Consultoria quinzenal', 'valor', '4 mil reais por mês'),
        jsonb_build_object('nome', 'Consultoria semanal', 'valor', '7 mil reais por mês'))),
      'dados_pedidos', jsonb_build_array(
        'Faturamento dos últimos dois anos tirado do sistema.',
        'Lista de vendas venda a venda: data, valor e cliente.',
        'Relatórios de venda por cliente e por produto, para a curva ABC.',
        'Informações do CRM PluggMe e de como ele está sendo usado.',
        'Catálogos de produtos.',
        'Perfil dos vendedores.',
        'Prints e exemplos de conversas de WhatsApp com clientes.',
        'Ticket dos clientes.',
        'Respostas à lista de perguntas de diagnóstico que o Guilherme vai enviar.'),
      'proximos_passos', jsonb_build_array(
        'Lenon cria o grupo de WhatsApp e adiciona todos, só com pessoas da gestão.',
        'Guilherme envia a lista de perguntas de diagnóstico.',
        'Império Grill envia os dados nesta semana e na próxima; a Pessoa 2 manda os relatórios por produto.',
        'Guilherme monta o plano de ação dos próximos seis meses; a Wise recebe informações até dia 22.',
        'Império Grill já recebe o acesso à plataforma de formação.',
        'Império Grill pensa em ficar fechada dias 4 e 5, se precisar 6, para a estruturação interna e começar a usar a PluggMe de fato em 4 de janeiro.',
        'A consultoria paga fica como opção para uma conversa futura.'),
      'fonte', 'Transcrição do diagnóstico comercial 360 de 08/12/2026 (gravações Voz 012 e Voz 013)'),
    v_closer);

  -- Histórico: o diagnóstico, com a transcrição na íntegra anexada
  insert into public.oportunidade_historico (indicacao_id, tipo, data, titulo, resumo, participantes, anexos, autor_id) values
  (v_id, 'reuniao_presencial', '2026-12-08 12:00:00-03', 'Diagnóstico comercial 360 com a PluggMe',
   'Reunião de diagnóstico de 53 minutos, em duas gravações, conduzida por Guilherme, da Wise Makers, com Lenon, da PluggMe, que levou a Wise até a Império Grill, e três pessoas da empresa.' || chr(10) || chr(10) || 'O que apareceu: venda sob medida e consultiva, com o vendedor medindo e projetando; clientes sem resposta no WhatsApp e orçamentos atrasados; só dois vendedores, com um novo entrando em janeiro; gestor comercial acumulando venda e gestão; dificuldade de contratar; uso fraco da PluggMe e da IA de atendimento; nenhum número de vendas perdidas.' || chr(10) || chr(10) || 'O que a Wise recomendou: qualificar o cliente com formulário antes do vendedor, registrar todos os canais no CRM, escrever o processo para treinar o vendedor novo, trabalhar a base de clientes pela curva ABC e seguir as três fases da metodologia. Passou também os valores da consultoria paga: quinzenal 4 mil reais e semanal 7 mil reais por mês.' || chr(10) || chr(10) || 'Combinado: Lenon cria o grupo de WhatsApp, Guilherme envia as perguntas e monta o plano de ação de seis meses, e a Império Grill envia faturamento, vendas, relatórios por produto, catálogos e conversas até dia 22.',
   array['Guilherme Faccin', 'Lenon Marcato (PluggMe)', 'Silvio (nome a confirmar), vendas e gestão comercial', 'Duas pessoas da gestão da Império Grill (nomes a confirmar)'],
   jsonb_build_array(jsonb_build_object(
     'caminho', 'oportunidades/b0b43f28-4aba-4fbc-9937-b463145b0687/transcricao-diagnostico-imperio-grill.pdf',
     'nome', 'Transcrição do diagnóstico comercial 360, Império Grill.pdf', 'mime', 'application/pdf', 'tamanho', 136990)),
   v_closer);

  -- A tarefa da etapa nasceu com a oportunidade; o texto dela fica específico deste cliente
  update public.tarefas
     set descricao = 'Montar o plano de ação dos próximos seis meses com os dados que a Império Grill mandar até dia 22. A consultoria paga (quinzenal ou semanal) fica como opção para uma conversa depois.',
         prioridade = 'alta'
   where indicacao_id = v_id and tipo = 'oportunidade' and status = 'a_fazer';
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, parceiro_id, origem, tipo, grupo, link, etiquetas, inicio, prazo, indicacao_id)
  values ('Mandar no grupo a lista de perguntas do diagnóstico da Império Grill',
          'Perguntas do diagnóstico e a lista de dados: faturamento de dois anos, vendas venda a venda, relatórios por cliente e por produto, uso da PluggMe, catálogos, perfil dos vendedores, conversas de WhatsApp e ticket. Confirmar no grupo os nomes das pessoas e a cidade da loja.',
          'a_fazer', 'alta', v_closer, v_pluggme, 'manual', 'oportunidade_manual', 'responder', '/app/oportunidades/o/' || v_id,
          array['Para a Wise fechar'], public.hoje(), public.hoje(), v_id);

  -- O grupo com a Império Grill vira conversa com possível cliente; o robô libera as mensagens que guardava
  update public.whatsapp_grupos
     set situacao = 'cliente', indicacao_id = v_id, ativo = true, ativado_em = coalesce(ativado_em, now()), situacao_em = now(), situacao_por = v_closer
   where jid = v_grupo;
  if not found then raise exception 'Grupo da Império Grill não encontrado.'; end if;
end $$;

commit;

-- Conferência
select json_build_object(
  'oportunidade', (select json_build_object('etapa', etapa, 'parceiro', parceiro_id) from public.indicacoes where id = 'b0b43f28-4aba-4fbc-9937-b463145b0687'),
  'ficha', (select resumo is not null from public.oportunidades_ficha where indicacao_id = 'b0b43f28-4aba-4fbc-9937-b463145b0687'),
  'historico', (select count(*) from public.oportunidade_historico where indicacao_id = 'b0b43f28-4aba-4fbc-9937-b463145b0687'),
  'tarefas', (select json_agg(titulo) from public.tarefas where indicacao_id = 'b0b43f28-4aba-4fbc-9937-b463145b0687' and status = 'a_fazer'),
  'grupo', (select json_build_object('situacao', situacao, 'ativo', ativo) from public.whatsapp_grupos where jid = '120363433413264262@g.us'));
