-- Migração 114: cada conta interna lê só o que as telas do menu dela usam, e a unidade espera o aceite da conta principal.
--   1. Financeiro: Comissões. Lê as comissões e as empresas, indicações e clientes que têm comissão. Mais nada da parceria.
--   2. Time do grupo: Clientes indicados, RFP, Comunidade, Consultoria e Guia. Deixa de ler a ficha interna do parceiro, as anotações de
--      contato, contratos, Base Ativa e as tarefas dos outros. Pessoas e contatos, só das empresas em consultoria ou em um RFP.
--   3. acordo_do_cliente passa a dizer quem responde pela empresa, para a conta que espera.
-- Gestão e Diretoria não mudam.

-- ------------------------------------------------------------------ 1. Quem é quem
-- A marcação Financeiro em uma pessoa do Time vale como Financeiro, igual ao menu: a conta não soma as duas visões.
create or replace function public.is_interno() returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select papel in ('admin', 'parcerias') or (papel in ('consultor', 'comercial') and not coalesce(is_financeiro, false))
                     from public.perfis where id = auth.uid() and ativo), false)
$$;
create or replace function public.is_interno_leitura() returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.is_interno()
$$;
create or replace function public.is_consultor() returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select papel = 'consultor' and not coalesce(is_financeiro, false) from public.perfis where id = auth.uid() and ativo), false)
$$;
create function public.is_time() returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select papel in ('consultor', 'comercial') and not coalesce(is_financeiro, false) from public.perfis where id = auth.uid() and ativo), false)
$$;
comment on function public.is_time() is 'Time do grupo: consultor ou comercial, sem a marcação Financeiro.';

-- ------------------------------------------------------------------ 2. Financeiro
create function public.financeiro_alcanca(p_tipo text, p_id uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.is_financeiro() and p_id is not null and case p_tipo
    when 'parceiro' then exists (select 1 from public.comissoes c where c.parceiro_id = p_id)
    when 'indicacao' then exists (select 1 from public.comissoes c where c.indicacao_id = p_id)
    when 'cliente' then exists (select 1 from public.comissoes c join public.indicacoes i on i.id = c.indicacao_id where i.cliente_id = p_id)
    else false end
$$;
create policy parceiros_financeiro on public.parceiros for select using (public.financeiro_alcanca('parceiro', id));
create policy ind_financeiro on public.indicacoes for select using (public.financeiro_alcanca('indicacao', id));
create policy cli_financeiro on public.clientes for select using (public.financeiro_alcanca('cliente', id));
create policy perfis_financeiro on public.perfis for select using (papel <> 'parceiro' and (select public.is_financeiro()));

-- ------------------------------------------------------------------ 3. Time do grupo
create function public.time_alcanca(p_empresa uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.is_time() and p_empresa is not null and (
    exists (select 1 from public.parceiros p where p.id = p_empresa and p.parceiro_origem_id is not null)
    or exists (select 1 from public.indicacoes i where i.empresa_id = p_empresa)
    or exists (select 1 from public.pedidos_rfp r where r.cliente_parceiro_id = p_empresa)
    or exists (select 1 from public.rfp_participantes r where r.parceiro_id = p_empresa))
$$;
comment on function public.time_alcanca(uuid) is 'Empresas de que o Time do grupo vê pessoas e contatos: as da consultoria e as de um RFP.';

-- Fechadas para o Time: nenhuma tela do menu dele usa estas tabelas
do $$
declare t text;
begin
  foreach t in array array['acoes_wise', 'acordos_respostas', 'aprovacoes', 'avaliacoes_maturidade', 'base_ativa_encontros', 'certificados', 'ciclos_base_ativa',
    'comprovacoes', 'comunicado_leituras', 'contrapartidas', 'contratos_aceites', 'contratos_gerados', 'documentos', 'documentos_internos', 'marcos_onboarding',
    'membros_comunidade', 'metas', 'paginas_publicas', 'parceiros_interno', 'planos_onboarding', 'pontos_ranking', 'premiacoes', 'propostas_ficha',
    'quadros_identificacao', 'revisoes_nivel', 'scorecards', 'segmentos_base', 'tarefas_onboarding', 'termos_aceites', 'trilha_perguntas', 'trilha_progresso', 'trilha_tentativas']
  loop
    execute format('create policy time_pelo_menu on public.%I as restrictive for select using (not (select public.is_time()))', t);
  end loop;
end $$;
-- Nestas, a pessoa do Time vê o que é dela
create policy time_pelo_menu on public.pontos_contato as restrictive for select using (not (select public.is_time()) or autor_id = auth.uid());
create policy time_pelo_menu on public.atividades as restrictive for select using (not (select public.is_time()) or pessoa_id = auth.uid());
create policy time_pelo_menu on public.proximos_passos as restrictive for select using (not (select public.is_time()) or responsavel_id = auth.uid() or created_by = auth.uid());
-- Tarefas: as dela e as que aparecem dentro da indicação e do pedido de RFP
create policy time_pelo_menu on public.tarefas as restrictive for select
  using (not (select public.is_time()) or responsavel_id = auth.uid() or criado_por = auth.uid() or indicacao_id is not null or pedido_rfp_id is not null);
create policy time_pelo_menu on public.tarefa_comentarios as restrictive for select
  using (not (select public.is_time()) or exists (select 1 from public.tarefas t where t.id = tarefa_id));
-- Pessoas e contatos: só das empresas em consultoria ou em um RFP
create policy time_pelo_menu on public.perfis as restrictive for select
  using (not (select public.is_time()) or papel <> 'parceiro' or public.time_alcanca(parceiro_id));
create policy time_pelo_menu on public.parceiro_contatos as restrictive for select using (not (select public.is_time()) or public.time_alcanca(parceiro_id));
create policy time_pelo_menu on public.contatos as restrictive for select
  using (not (select public.is_time()) or exists (select 1 from public.parceiro_contatos pc where pc.contato_id = contatos.id));
-- Arquivos: o Time abre os anexos do histórico da indicação; contratos e documentos do parceiro, não
create policy time_pelo_menu_arquivos on storage.objects as restrictive for select
  using (bucket_id is distinct from 'documentos' or name like 'oportunidades/%' or not (select public.is_time()));

-- As telas que são só da Gestão também recusam a chamada direta
do $$
declare f text; d text;
begin
  foreach f in array array['base_ativa_ciclo(uuid)', 'base_ativa_perto()', 'base_ativa_quadro()', 'base_parceiros()', 'funil_entrada()', 'encerrar_cliente_grupo(uuid)',
    'decidir_vinculo_cliente(uuid,boolean,uuid,text)', 'marcar_lead_atendido(uuid)']
  loop
    d := pg_get_functiondef(('public.' || f)::regprocedure);
    if position('public.is_interno_leitura()' in d) = 0 then raise exception 'guarda nao achada em %', f; end if;
    execute replace(d, 'public.is_interno_leitura()', 'public.is_parcerias()');
  end loop;
  foreach f in array array['painel_v2(date,date)', 'metas_trimestre(text)', 'funil_reverso(text,uuid)'] loop
    d := pg_get_functiondef(('public.' || f)::regprocedure);
    if position('public.is_interno()' in d) = 0 then raise exception 'guarda nao achada em %', f; end if;
    execute replace(d, 'public.is_interno()', 'public.is_parcerias()');
  end loop;
  foreach f in array array['situacao_nivel(uuid)', 'sugerir_fase()', 'sugerir_maturidade(uuid)', 'ranking(integer,integer)'] loop
    d := pg_get_functiondef(('public.' || f)::regprocedure);
    if position('public.is_parcerias() or public.is_consultor()' in d) = 0 then raise exception 'guarda nao achada em %', f; end if;
    execute replace(d, 'public.is_parcerias() or public.is_consultor()', 'public.is_parcerias()');
  end loop;
  -- A fila antiga de tarefas: o Time vê só o que está com ele
  d := pg_get_functiondef('public.fila_tarefas()'::regprocedure);
  if position('(public.is_consultor() and i.tipo in' in d) = 0 then raise exception 'guarda nao achada em fila_tarefas'; end if;
  execute replace(d, '(public.is_consultor() and i.tipo in', '(public.is_consultor() and i.responsavel_id = auth.uid() and i.tipo in');
end $$;

-- Lia um campo da ficha de qualquer empresa sem conferir quem pergunta. Só funções internas usam.
revoke execute on function public.valor_campo(uuid, text) from public, anon, authenticated;

-- ------------------------------------------------------------------ 4. A unidade espera a conta principal
do $$
declare d text := pg_get_functiondef('public.acordo_do_cliente()'::regprocedure);
begin
  if position('''administra'', public.is_responsavel_parceiro(),' in d) = 0 then raise exception 'trecho nao achado em acordo_do_cliente'; end if;
  execute replace(d, '''administra'', public.is_responsavel_parceiro(),', '''administra'', public.is_responsavel_parceiro(),
    ''quem_responde'', (select coalesce(nullif(btrim(f.pessoa_nome), ''''), f.nome) from public.perfis f
       where f.parceiro_id = e.id and f.papel = ''parceiro'' and f.ativo and f.is_responsavel_parceiro and (f.acesso_ate is null or f.acesso_ate >= public.hoje()) order by f.created_at limit 1),');
end $$;

revoke all on function public.is_time(), public.financeiro_alcanca(text, uuid), public.time_alcanca(uuid) from public;
grant execute on function public.is_time(), public.financeiro_alcanca(text, uuid), public.time_alcanca(uuid) to anon, authenticated, service_role;
