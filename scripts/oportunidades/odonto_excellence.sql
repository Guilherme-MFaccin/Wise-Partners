-- Odonto Excellence (07/12/2026): primeiro possível cliente da Wise no funil Para a Wise fechar.
-- Indicação da PluggMe (Lenon Marcato). Diagnóstico Comercial 360 presencial em Marialva em 01/12/2026, conduzido por
-- Guilherme Faccin, com a proposta apresentada no fim da reunião. Fonte do cartão: a transcrição organizada da reunião
-- (anexada ao histórico) e as conversas de WhatsApp com o Lenon e o Igor de 01 a 03/12/2026.
-- O PDF da transcrição sobe antes para documentos/oportunidades/a8210e77-41d6-442c-8195-9f8b7e74ef55/.
-- Roda uma vez: se o cliente já estiver no funil, para sem mudar nada.
begin;

do $$
declare
  v_id constant uuid := 'a8210e77-41d6-442c-8195-9f8b7e74ef55';
  v_pluggme constant uuid := '969ac282-f078-4db0-ac22-667191d46cec';
  v_closer constant uuid := '3acc7634-bd1e-41a5-8230-a6d7e29ef647';
  v_grupo constant text := '120363433058186020@g.us';
  v_wise uuid;
  v_cliente uuid;
begin
  if exists (select 1 from public.indicacoes where id = v_id)
     or exists (select 1 from public.clientes where razao_normalizada = public.normalizar_texto('Odonto Excellence')) then
    raise exception 'A Odonto Excellence já está no portal. Nada foi mudado.';
  end if;
  select id into strict v_wise from public.empresas_grupo where codigo = 'wise';

  -- Sem contato pessoal no cadastro do cliente (não houve declaração de consentimento); as pessoas ficam no cartão interno
  insert into public.clientes (razao_social) values ('Odonto Excellence') returning id into v_cliente;

  insert into public.indicacoes (id, sentido, parceiro_id, empresa_grupo_id, cliente_id, origem, origem_detalhe, data, responsavel_id,
                                 etapa, etapa_desde, data_reuniao, necessidade, observacoes)
  values (v_id, 'parceiro_para_grupo', v_pluggme, v_wise, v_cliente, 'acao_conjunta',
          'Lenon (PluggMe) indicou e participou do Diagnóstico Comercial 360, oferecido sem custo pela parceria', '2026-12-01', v_closer,
          'proposta', '2026-12-01 16:23:00-03', '2026-12-01',
          'Estruturar a gestão comercial das três clínicas: regras de gestão de cima para baixo, rotina e cadência do time, regras comerciais escritas e comissionamento. A meta da franquia não é batida há mais de um ano.',
          'Proposta apresentada no fim do diagnóstico: projeto unificado de R$ 5.500 por mês (quinzenal) ou R$ 10 mil por mês (semanal); por unidade, R$ 4 mil (quinzenal) ou R$ 7 mil (semanal). Contratos de 6 ou 12 meses, sem multa de rescisão.');

  -- Cartão do possível cliente
  insert into public.oportunidades_ficha (indicacao_id, resumo, ficha, atualizada_por)
  values (v_id,
    'Grupo de três clínicas da rede Odonto Excellence no Paraná (Mandaguaçu, Sarandi e Marialva), com cerca de R$ 10 milhões de faturamento até novembro e a meta da franquia sem ser batida há mais de um ano. O comercial está em transição: Juliana sai para o novo laboratório do grupo e os sócios Ariel e Adriene assumem. Diagnóstico feito em 01/12 com a proposta apresentada; falta a nova reunião presencial com Ariel, Adriene e Célia e os dados pedidos.',
    jsonb_build_object(
      'segmento', 'Odontologia, rede de franquias',
      'empresa', 'Grupo franqueado com 3 clínicas de uma rede com mais de 700 unidades. 4 sócios: Nivaldo, Célia (gerente geral), Ariel e Adriene. Abrindo um laboratório próprio',
      'local', 'Marialva, Sarandi e Mandaguaçu (PR)',
      'unidades', jsonb_build_array('Mandaguaçu', 'Sarandi', 'Marialva'),
      'sistemas', jsonb_build_array('Cisodonto (sistema da franquia, sem API)', 'PluggMe (CRM e WhatsApp)'),
      'decisores', jsonb_build_array(
        jsonb_build_object('nome', 'Nivaldo', 'cargo', 'Diretor de Operações, sócio', 'papel', 'Esteve no diagnóstico. Acha que tudo faz sentido e vê muito a melhorar em processo'),
        jsonb_build_object('nome', 'Ariel', 'cargo', 'Sócio', 'papel', 'Assume o comercial com Adriene; reestrutura bonificação e margem por procedimento. Precisa participar da próxima reunião'),
        jsonb_build_object('nome', 'Adriene', 'cargo', 'Sócia', 'papel', 'Assume o comercial com Ariel'),
        jsonb_build_object('nome', 'Célia', 'cargo', 'Sócia, gerente geral', 'papel', 'Define as regras de bonificação'),
        jsonb_build_object('nome', 'Juliana', 'cargo', 'Diretora Comercial, em transição', 'papel', 'Contato principal até aqui. Leva o assunto aos sócios e junta os dados pedidos. Vai gerir o novo laboratório')),
      'numeros', jsonb_build_array(
        jsonb_build_object('rotulo', 'Faturamento das 3 clínicas até novembro', 'valor', 'cerca de R$ 10 milhões'),
        jsonb_build_object('rotulo', 'Meta mensal da franquia', 'valor', 'R$ 435 mil, sem bater há mais de 1 ano'),
        jsonb_build_object('rotulo', 'Marialva no último mês', 'valor', 'cerca de R$ 200 mil'),
        jsonb_build_object('rotulo', 'Meta interna mínima', 'valor', 'R$ 300 mil (Sarandi: R$ 350 a 400 mil)'),
        jsonb_build_object('rotulo', 'Sarandi', 'valor', 'já fez R$ 500 mil; último mês R$ 260 mil; sócio quer R$ 1 milhão'),
        jsonb_build_object('rotulo', 'Avaliações fechadas por mês (meta)', 'valor', '120 (40 por cadeira)'),
        jsonb_build_object('rotulo', 'Última semana', 'valor', '32 avaliações, 28 fechadas (87%)'),
        jsonb_build_object('rotulo', 'Faltas na avaliação', 'valor', 'perto de 70%'),
        jsonb_build_object('rotulo', 'Marketing de Marialva no último mês', 'valor', '47 leads, 12 agendamentos, 1 venda'),
        jsonb_build_object('rotulo', 'Avaliações pendentes do mês anterior', 'valor', 'cerca de R$ 134 mil'),
        jsonb_build_object('rotulo', 'Ticket médio da franquia', 'valor', 'R$ 3.488'),
        jsonb_build_object('rotulo', 'Base de pacientes', 'valor', 'mais de 10 mil'),
        jsonb_build_object('rotulo', 'Cancelamento em Sarandi', 'valor', 'chegou a 50% sobre vendas de R$ 280 a 500 mil'),
        jsonb_build_object('rotulo', 'Follow-up hoje', 'valor', 'cerca de 3 contatos no mês'),
        jsonb_build_object('rotulo', 'Teste de ligações para indicações', 'valor', '350 ligações, 2 agendamentos')),
      'dores', jsonb_build_array(
        'Preço e entrada de pacientes: a agenda de avaliação comporta 15 a 25 por dia e chega a ter 2',
        'O time não executa a rotina que existe; pouca prospecção',
        'Follow-up espaçado, sem qualificação antes da avaliação e sem upsell nem downsell',
        'Etiquetas da PluggMe usadas de forma errada; paciente agendado na PluggMe que não está no sistema da clínica',
        'Bonificação que premia parcelas pesadas, com cancelamento alto e inadimplência',
        'Regras não escritas e sem punição quando são descumpridas',
        'Liderança comercial em transição: Juliana sai e teme que o processo desande'),
      'recomendacoes', jsonb_build_array(
        'Regras de gestão de cima para baixo: indicadores, frequência e forma de cobrar os gerentes',
        'Playbook de gestão e playbook comercial',
        'Cadência de cerca de 7 contatos com mensagem de encerramento',
        'Regras comerciais escritas, inclusive limites de flexibilização de preço',
        'Script e roleplay semanal com percentual de aderência',
        'Revisar o comissionamento para premiar conversão sustentável',
        'Treinar a liderança, não só o time; desdobrar metas em atividades semanais'),
      'proposta', jsonb_build_object(
        'data', '01/12/2026',
        'resumo', 'Consultoria de gestão comercial, cerca de 90% do tempo com gestão e diretoria. Contratos de 6 ou 12 meses, sem multa de rescisão.',
        'opcoes', jsonb_build_array(
          jsonb_build_object('nome', 'Projeto unificado (3 clínicas e, se quiserem, o laboratório), quinzenal', 'valor', 'R$ 5.500 por mês'),
          jsonb_build_object('nome', 'Projeto unificado, semanal', 'valor', 'R$ 10 mil por mês'),
          jsonb_build_object('nome', 'Por unidade, quinzenal', 'valor', 'R$ 4 mil por mês'),
          jsonb_build_object('nome', 'Por unidade, semanal', 'valor', 'R$ 7 mil por mês'))),
      'dados_pedidos', jsonb_build_array(
        'Relatórios do sistema da clínica',
        'Fontes e etapas do funil',
        'Motivos de perda',
        'Lead time na PluggMe',
        'Taxa de faltas',
        'Prints de cerca de 10 conversas aleatórias por atendente',
        'Termo de confidencialidade (LGPD) oferecido pela Wise'),
      'proximos_passos', jsonb_build_array(
        'Guilherme envia a apresentação e cria o grupo de WhatsApp (grupo criado em 02/12)',
        'Juliana leva o assunto a Ariel, Adriene e Célia e propõe nova conversa presencial',
        'Juliana junta os dados pedidos para concluir o diagnóstico',
        'Wise entrega o plano de ação depois de receber os dados'),
      'fonte', 'Transcrição do Diagnóstico Comercial 360 de 01/12/2026 e conversas de WhatsApp de 01 a 03/12/2026'),
    v_closer);

  -- Histórico: as conversas anteriores e o diagnóstico, com a transcrição na íntegra anexada
  insert into public.oportunidade_historico (indicacao_id, tipo, data, titulo, resumo, participantes, anexos, autor_id) values
  (v_id, 'whatsapp', '2026-12-01 09:21:00-03', 'Visita combinada com o Lenon',
   'Guilherme combinou com o Lenon (PluggMe) a visita à clínica na mesma tarde, com horário e local.',
   array['Guilherme Faccin', 'Lenon Marcato (PluggMe)'], '[]'::jsonb, v_closer),
  (v_id, 'whatsapp', '2026-12-01 10:26:00-03', 'Reunião confirmada para as 14h em Marialva',
   'Guilherme avisou o Igor que confirmou a reunião presencial de apresentação do projeto da Wise na rede de clínicas de odontologia em Marialva, indicada pelo Lenon, às 14h, e pediu dicas para conduzir.',
   array['Guilherme Faccin', 'Igor'], '[]'::jsonb, v_closer),
  (v_id, 'reuniao_presencial', '2026-12-01 14:00:00-03', 'Diagnóstico Comercial 360 presencial em Marialva',
   'Reunião de 2h23 conduzida pelo Guilherme no método Wise 360, sem custo pela parceria com a PluggMe.' || chr(10) || chr(10) ||
   'O que apareceu: três clínicas (Mandaguaçu, Sarandi e Marialva) de uma rede com mais de 700 unidades, cerca de R$ 10 milhões de faturamento até novembro e a meta da franquia de R$ 435 mil sem ser batida há mais de um ano. Faltas perto de 70% na avaliação, follow-up de cerca de 3 contatos no mês, sem qualificação nem upsell, etiquetas da PluggMe usadas de forma errada, bonificação que premia parcelas pesadas (cancelamento de até 50% em Sarandi) e regras sem punição. Juliana deixa o comercial para gerir o novo laboratório; Ariel e Adriene assumem.' || chr(10) || chr(10) ||
   'O que a Wise recomendou: regras de gestão de cima para baixo, playbooks de gestão e comercial, cadência de cerca de 7 contatos, regras comerciais escritas, roleplay semanal e revisão do comissionamento.' || chr(10) || chr(10) ||
   'Proposta apresentada: projeto unificado de R$ 5.500 por mês (quinzenal) ou R$ 10 mil (semanal); por unidade, R$ 4 mil (quinzenal) ou R$ 7 mil (semanal); 6 ou 12 meses, sem multa.' || chr(10) || chr(10) ||
   'Combinado: Guilherme envia a apresentação e cria o grupo; Juliana leva o assunto a Ariel, Adriene e Célia, propõe nova conversa presencial e junta os dados pedidos (relatórios do sistema, funil, motivos de perda, lead time, faltas e prints de conversas).',
   array['Guilherme Faccin (Wise Makers)', 'Lenon Marcato (PluggMe)', 'Juliana (Diretora Comercial)', 'Nivaldo (Diretor de Operações)'],
   jsonb_build_array(jsonb_build_object(
     'caminho', 'oportunidades/a8210e77-41d6-442c-8195-9f8b7e74ef55/transcricao-diagnostico-comercial-360-odonto-excellence.pdf',
     'nome', 'Transcrição do Diagnóstico Comercial 360, Odonto Excellence.pdf', 'mime', 'application/pdf', 'tamanho', 242937)),
   v_closer),
  (v_id, 'whatsapp', '2026-12-02 09:07:00-03', 'Grupo Odonto Excellence e Wise Makers criado',
   'Guilherme criou o grupo para trocar o resultado do diagnóstico e pediu ao Lenon para adicionar o pessoal da clínica. Às 15h lembrou o Lenon de adicionar.',
   array['Guilherme Faccin', 'Lenon Marcato (PluggMe)'], '[]'::jsonb, v_closer),
  (v_id, 'whatsapp', '2026-12-03 17:24:00-03', 'Juliana entrou no grupo',
   'O Lenon adicionou a Juliana ao grupo. Antes de mandar a lista de dados, Guilherme perguntou se vale adicionar o Nivaldo para ajudar a trazer as informações. Ainda sem resposta.',
   array['Guilherme Faccin', 'Lenon Marcato (PluggMe)'], '[]'::jsonb, v_closer);

  -- A tarefa da etapa (follow-up da proposta) nasceu com a oportunidade; o texto dela fica específico deste cliente
  update public.tarefas
     set descricao = 'Combinar com a Juliana a nova reunião presencial com Ariel, Adriene e Célia, e cobrar os dados pedidos no diagnóstico. Decidir com o Lenon se o Nivaldo entra no grupo.',
         prioridade = 'alta'
   where indicacao_id = v_id and tipo = 'oportunidade' and status = 'a_fazer';
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, parceiro_id, origem, tipo, grupo, link, etiquetas, inicio, prazo, indicacao_id)
  values ('Mandar no grupo a lista de dados pedidos à Odonto Excellence',
          'Relatórios do sistema, fontes e etapas do funil, motivos de perda, lead time na PluggMe, taxa de faltas e prints de cerca de 10 conversas por atendente. Oferecer o termo de confidencialidade.',
          'a_fazer', 'alta', v_closer, v_pluggme, 'manual', 'oportunidade_manual', 'responder', '/app/oportunidades/o/' || v_id,
          array['Para a Wise fechar'], public.hoje(), public.hoje(), v_id);

  -- O grupo com a clínica vira conversa com possível cliente; o robô libera as mensagens que guardava
  update public.whatsapp_grupos
     set situacao = 'cliente', indicacao_id = v_id, ativo = true, ativado_em = coalesce(ativado_em, now()), situacao_em = now(), situacao_por = v_closer
   where jid = v_grupo;
  if not found then raise exception 'Grupo da Odonto Excellence não encontrado.'; end if;
end $$;

-- Mensagens anteriores do grupo: o robô traz as 50 antes da mais antiga que já chegou (pedido feito depois que a primeira chegar)
commit;
