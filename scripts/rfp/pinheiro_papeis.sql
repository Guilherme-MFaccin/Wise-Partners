-- Pinheiro Papéis (09/12/2026): cliente da consultoria da Wise Makers, cadastrada como empresa cliente da Wise, com o
-- primeiro RFP do portal: a escolha do CRM da equipe comercial. Três fornecedores concorrem: PluggMe e Bioma Equilíbrio
-- (parceiros da comunidade) e o Tríade OS (CRM do Grupo Tríade, empresa do grupo). Fonte: pedido do Guilherme em 09/12/2026
-- e o resumo do Tríade OS (preço, instalação e o que o CRM precisa resolver).
-- A conta de acesso da diretora sai de um script à parte, fora do repositório (senha provisória).
-- Carga sem aviso aos parceiros (wise.rfp_sem_aviso): cada um vê o RFP ao entrar no portal.
-- Roda depois da migração 65 e uma vez só: se a Pinheiro já estiver no portal, para sem mudar nada.
begin;
set local wise.rfp_sem_aviso = 'on';

do $$
declare
  v_pinheiro constant uuid := 'e1ae1f08-d75d-42c1-bae9-fef71e02f82b';
  v_rfp constant uuid := '28b4443b-7df7-455b-97b5-af0f4f5c0fa4';
  v_guilherme constant uuid := '3acc7634-bd1e-41a5-8230-a6d7e29ef647';
  v_pluggme constant uuid := '969ac282-f078-4db0-ac22-667191d46cec';
  v_bioma constant uuid := '5936c40b-6db9-490a-a870-14fb32faa237';
  v_grupo constant text := '120363413847118419@g.us';
  v_wise uuid;
  v_triade uuid;
begin
  if exists (select 1 from public.parceiros where id = v_pinheiro or public.normalizar_texto(nome_fantasia) = public.normalizar_texto('Pinheiro Papéis')) then
    raise exception 'A Pinheiro Papéis já está no portal. Nada foi mudado.';
  end if;
  select id into strict v_wise from public.empresas_grupo where codigo = 'wise';
  select id into strict v_triade from public.empresas_grupo where codigo = 'triade';

  -- Empresa cliente da Wise (fica em Comunidade, Empresas, Clientes do grupo; fora da carteira e dos números de parceiros)
  insert into public.parceiros (id, nome_fantasia, tipo_parceria, origem, origem_detalhe, etapa, created_by, cliente_grupo,
                                empresa_grupo_cliente_id, consultor_cliente_id, responsavel_id)
  values (v_pinheiro, 'Pinheiro Papéis', 'cliente', 'cliente_grupo', 'Cliente da consultoria da Wise Makers', 'qualificacao', v_guilherme, true,
          v_wise, v_guilherme, v_guilherme);

  -- O RFP: fornecedores definidos, propostas em preparação
  insert into public.pedidos_rfp (id, titulo, cliente_nome, cliente_parceiro_id, consultor_id, empresa_grupo_id, necessidade, etapa, requisitos,
                                  origem_detalhe, estado)
  values (v_rfp, 'CRM para a Pinheiro Papéis', 'Pinheiro Papéis', v_pinheiro, v_guilherme, v_wise,
    'Escolher e implantar o CRM da equipe comercial: as duas vendedoras registrando tudo no mesmo sistema, a gestão acompanhando a equipe sem pedir planilha e os indicadores saindo dos próprios registros.',
    'convites',
    jsonb_build_array(
      jsonb_build_object('titulo', 'Um lugar só', 'texto', 'Contatos, orçamentos, vendas e motivos de perda das duas vendedoras no mesmo sistema.'),
      jsonb_build_object('titulo', 'Visão da gestão', 'texto', 'A Kalissa acompanha o andamento da equipe sem pedir planilha.'),
      jsonb_build_object('titulo', 'Follow-up com data', 'texto', 'Cada orçamento aberto tem um próximo passo e uma data.'),
      jsonb_build_object('titulo', 'Lista RFV dentro da rotina', 'texto', 'Os clientes da lista da semana viram tarefas de contato.'),
      jsonb_build_object('titulo', 'Base para os indicadores', 'texto', 'Conversão, motivos de perda e funil saem dos registros, sem conta manual.')),
    'Cliente da consultoria da Wise Makers', 'publicado');

  insert into public.rfp_participantes (pedido_id, parceiro_id, empresa_grupo_id, nome, solucao, situacao, proposta_valor, proposta_resumo, ordem)
  values
    (v_rfp, v_pluggme, null, 'PluggMe', null, 'convidado', null, null, 1),
    (v_rfp, v_bioma, null, 'Bioma Equilíbrio', null, 'convidado', null, null, 2),
    (v_rfp, null, v_triade, 'Tríade OS', 'CRM do Grupo Tríade.', 'proposta', 'R$ 497 por mês, até 5 usuários',
     'Instalação e configuração a partir de 15/12, conforme o resumo da proposta do Tríade OS.', 3);

  -- Grupo de WhatsApp com a Pinheiro: ligado à empresa; o robô passa a ler as mensagens novas
  update public.whatsapp_grupos set parceiro_id = v_pinheiro, ativo = true, ativado_em = coalesce(ativado_em, now()) where jid = v_grupo;
  if not found then raise exception 'Grupo da Pinheiro Papéis não encontrado.'; end if;
end $$;

commit;

-- Conferência: o pedido, os fornecedores e a tarefa do consultor
select json_build_object(
  'empresa', (select json_build_object('nome', nome_fantasia, 'tipo', tipo_parceria, 'cliente_grupo', cliente_grupo) from public.parceiros where id = 'e1ae1f08-d75d-42c1-bae9-fef71e02f82b'),
  'rfp', (select json_build_object('titulo', titulo, 'etapa', etapa, 'requisitos', jsonb_array_length(requisitos)) from public.pedidos_rfp where id = '28b4443b-7df7-455b-97b5-af0f4f5c0fa4'),
  'fornecedores', (select json_agg(json_build_object('nome', nome, 'situacao', situacao) order by ordem) from public.rfp_participantes where pedido_id = '28b4443b-7df7-455b-97b5-af0f4f5c0fa4'),
  'tarefa', (select json_agg(titulo) from public.tarefas where pedido_rfp_id = '28b4443b-7df7-455b-97b5-af0f4f5c0fa4' and status = 'a_fazer'),
  'grupo', (select json_build_object('ativo', ativo, 'empresa', parceiro_id is not null) from public.whatsapp_grupos where jid = '120363413847118419@g.us'),
  'avisos', (select count(*) from public.notificacoes where tipo like 'rfp%'));
