-- Migração 46 (30/11/2026): ajustes pedidos pelo patrocinador.
-- 1. Base Ativa: a situação "proposta" (a empresa recebeu a proposta do Base Ativa e está interessada, ainda sem contrato).
-- 2. Reunião de diagnóstico marcada vira tarefa na data da reunião, para quem conduz.
-- 3. Resultados por jornada: números do período com o período anterior, série de 12 meses, funis e o que pede atenção.

-- ---------------------------------------------------------------------------
-- 1. Base Ativa com proposta feita
-- ---------------------------------------------------------------------------
alter table public.ciclos_base_ativa drop constraint if exists ciclos_base_ativa_estado_check;
alter table public.ciclos_base_ativa add constraint ciclos_base_ativa_estado_check
  check (estado in ('proposta', 'fila', 'em_ciclo', 'concluido', 'suspenso'));
alter table public.ciclos_base_ativa add column if not exists proposta_em date;
alter table public.ciclos_base_ativa add column if not exists observacao text check (observacao is null or (length(observacao) <= 1000
  and observacao !~ ('[' || chr(8212) || chr(8211) || ']')));
drop index if exists public.ciclo_ativo_por_parceiro;
create unique index ciclo_ativo_por_parceiro on public.ciclos_base_ativa (parceiro_id) where estado in ('proposta', 'fila', 'em_ciclo');

-- Da proposta para a fila: a data de entrada na fila passa a ser a de hoje
create or replace function public.trg_ciclo_proposta() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.estado = 'proposta' and new.estado = 'fila' then
    new.entrou_fila_em := public.hoje();
  end if;
  return new;
end $$;
create trigger t_ciclo_proposta before update on public.ciclos_base_ativa for each row execute function public.trg_ciclo_proposta();

-- ---------------------------------------------------------------------------
-- 2. Reunião de diagnóstico na lista de tarefas, na data marcada
--    Marcou (ou remarcou) a reunião: a tarefa é criada ou muda de data. Reunião feita ou plano enviado: a tarefa fecha.
--    Descartado ou sem data: a tarefa é cancelada. Empresas de demonstração ficam de fora.
-- ---------------------------------------------------------------------------
create or replace function public.trg_reuniao_diagnostico() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_link text := '/app/diagnosticos?id=' || new.id;
  v_tarefa uuid;
  v_resp uuid;
  v_parceiro text;
  v_dia date;
  v_sem text := '[' || chr(8212) || chr(8211) || ']';
begin
  if exists (select 1 from public.parceiros where id = new.parceiro_id and demonstracao) then return null; end if;
  select id into v_tarefa from public.tarefas where tipo = 'reuniao_diagnostico' and link = v_link order by created_at desc limit 1;
  if new.reuniao_em is not null and new.status not in ('reuniao_feita', 'diagnostico_feito', 'descartado') then
    select coalesce(new.consultor_id, p.responsavel_id), p.nome_fantasia into v_resp, v_parceiro from public.parceiros p where p.id = new.parceiro_id;
    v_dia := (new.reuniao_em at time zone 'America/Sao_Paulo')::date;
    if v_tarefa is null then
      insert into public.tarefas (titulo, detalhe, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo, link, inicio, prazo)
      values (left(regexp_replace('Reunião de diagnóstico: ' || new.empresa, v_sem, ',', 'g'), 200),
              'Às ' || to_char(new.reuniao_em at time zone 'America/Sao_Paulo', 'HH24:MI') || ', com ' || new.nome || '. Indicação de ' || coalesce(v_parceiro, 'parceiro') || '.',
              'a_fazer', 'alta', v_resp, null, new.parceiro_id, 'manual', 'reuniao_diagnostico', 'acompanhar', v_link, v_dia, v_dia);
    else
      update public.tarefas
         set inicio = v_dia, prazo = v_dia, responsavel_id = coalesce(v_resp, responsavel_id),
             detalhe = 'Às ' || to_char(new.reuniao_em at time zone 'America/Sao_Paulo', 'HH24:MI') || ', com ' || new.nome || '. Indicação de ' || coalesce(v_parceiro, 'parceiro') || '.',
             status = case when status in ('feito', 'cancelada') then 'a_fazer' else status end
       where id = v_tarefa;
    end if;
  elsif v_tarefa is not null and new.status in ('reuniao_feita', 'diagnostico_feito') then
    update public.tarefas set status = 'feito' where id = v_tarefa and status not in ('feito', 'cancelada');
  elsif v_tarefa is not null then
    update public.tarefas set status = 'cancelada' where id = v_tarefa and status not in ('feito', 'cancelada');
  end if;
  return null;
end $$;
drop trigger if exists t_reuniao_diagnostico on public.cadastros_cliente;
create trigger t_reuniao_diagnostico after insert or update of reuniao_em, status, consultor_id on public.cadastros_cliente
  for each row execute function public.trg_reuniao_diagnostico();

-- Reuniões já marcadas antes desta migração também entram na lista de tarefas
update public.cadastros_cliente set reuniao_em = reuniao_em
 where reuniao_em is not null and status not in ('reuniao_feita', 'diagnostico_feito', 'descartado');

-- ---------------------------------------------------------------------------
-- 3. Resultados por jornada (só a Gestão). Cada indicador vem com o período atual, o anterior de mesma duração e a série mensal
--    dos últimos 12 meses, prontos para desenhar. Empresas de demonstração ficam de fora (parceiros_visiveis).
--    Definições:
--      diagnosticos       clientes de parceiros que pediram o diagnóstico (reunião ou autodiagnóstico) pela página do link
--      clientes_fechados  indicações do parceiro para o grupo que viraram venda (data de fechamento)
--      candidatos         empresas que se cadastraram pela página querendo ser parceiras
--      novos_parceiros    parceiros comerciais com contrato assinado no período
--      empresas           clientes do grupo e empresas que se cadastraram para entrar na comunidade
--      indicacoes_grupo   indicações do grupo para um parceiro da comunidade
--      comissoes_pagas    valor das comissões pagas no período
-- ---------------------------------------------------------------------------
create or replace function public._valor_indicador(p_chave text, p_ini date, p_fim date) returns numeric
language sql stable security definer set search_path = public as $$
  select case p_chave
    when 'diagnosticos' then (select count(*) from public.cadastros_cliente c join public.parceiros_visiveis() p on p.id = c.parceiro_id
                               where c.created_at::date between p_ini and p_fim)
    when 'clientes_fechados' then (select count(*) from public.indicacoes i join public.parceiros_visiveis() p on p.id = i.parceiro_id
                               where i.sentido = 'parceiro_para_grupo' and i.etapa = 'fechada' and i.data_fechamento between p_ini and p_fim)
    when 'candidatos' then (select count(*) from public.cadastros_landing c
                               where c.created_at::date between p_ini and p_fim and not c.cliente_grupo
                                 and ('ser_parceiro' = any(c.interesses) or cardinality(c.interesses) = 0))
    when 'empresas' then (select count(*) from public.cadastros_landing c
                               where c.created_at::date between p_ini and p_fim
                                 and (c.cliente_grupo or (cardinality(c.interesses) > 0 and not 'ser_parceiro' = any(c.interesses))))
    when 'novos_parceiros' then (select count(*) from public.parceiros_visiveis() p
                               where p.tipo_parceria = 'comercial' and p.data_assinatura between p_ini and p_fim)
    when 'indicacoes_grupo' then (select count(*) from public.indicacoes i join public.parceiros_visiveis() p on p.id = i.parceiro_id
                               where i.sentido = 'grupo_para_parceiro' and i.data between p_ini and p_fim)
    when 'comissoes_pagas' then (select coalesce(sum(c.valor), 0) from public.comissoes c join public.parceiros_visiveis() p on p.id = c.parceiro_id
                               where c.estado = 'paga' and c.paga_em::date between p_ini and p_fim)
  end
$$;
revoke execute on function public._valor_indicador(text, date, date) from public, anon, authenticated;

create or replace function public.resultados_painel(p_inicio date, p_fim date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_dias int := p_fim - p_inicio + 1;
  v_ant_ini date := p_inicio - (p_fim - p_inicio + 1);
  v_ant_fim date := p_inicio - 1;
  v_chaves text[] := array['clientes_fechados', 'diagnosticos', 'candidatos', 'novos_parceiros', 'empresas', 'indicacoes_grupo', 'comissoes_pagas'];
  v_ind jsonb := '{}'::jsonb;
  k text;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_fim < p_inicio or v_dias > 1100 then raise exception 'Período inválido.' using errcode = 'P0001'; end if;
  foreach k in array v_chaves loop
    v_ind := v_ind || jsonb_build_object(k, jsonb_build_object(
      'atual', public._valor_indicador(k, p_inicio, p_fim),
      'anterior', public._valor_indicador(k, v_ant_ini, v_ant_fim),
      'serie', (select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
                  'valor', public._valor_indicador(k, m::date, (m + interval '1 month - 1 day')::date)) order by m)
                  from generate_series(date_trunc('month', p_fim::timestamp) - interval '11 months', date_trunc('month', p_fim::timestamp), interval '1 month') m)));
  end loop;
  return jsonb_build_object(
    'periodo', jsonb_build_object('inicio', p_inicio, 'fim', p_fim, 'anterior_inicio', v_ant_ini, 'anterior_fim', v_ant_fim),
    'indicadores', v_ind,
    -- Jornada do diagnóstico, em coorte: dos clientes que pediram o diagnóstico no período, quantos já tiveram a reunião e o plano
    'funil_indicacao', (select jsonb_build_array(
        jsonb_build_object('etapa', 'Pediram o diagnóstico', 'valor', count(*)),
        jsonb_build_object('etapa', 'No perfil da reunião', 'valor', count(*) filter (where c.icp)),
        jsonb_build_object('etapa', 'Reunião feita', 'valor', count(*) filter (where c.status in ('reuniao_feita', 'diagnostico_feito'))),
        jsonb_build_object('etapa', 'Plano de ação enviado', 'valor', count(*) filter (where c.plano_enviado_em is not null or c.status = 'diagnostico_feito')))
      from public.cadastros_cliente c join public.parceiros_visiveis() p on p.id = c.parceiro_id
      where c.created_at::date between p_inicio and p_fim),
    -- Entrada de parceiros hoje: quantas empresas em cada etapa do funil
    'funil_parceiros', jsonb_build_array(
      jsonb_build_object('etapa', 'Cadastro pela página', 'valor', (select count(*) from public.cadastros_landing where status in ('fila', 'contatado', 'reuniao_marcada'))),
      jsonb_build_object('etapa', 'Primeiros contatos', 'valor', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial'
          and p.etapa in ('sem_contato', 'contato_feito', 'retornou'))),
      jsonb_build_object('etapa', 'Reuniões', 'valor', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial'
          and p.etapa in ('reuniao_agendada', 'reuniao_realizada', 'qualificacao'))),
      jsonb_build_object('etapa', 'Proposta e fechamento', 'valor', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial'
          and p.etapa in ('proposta_decisor', 'fechamento'))),
      jsonb_build_object('etapa', 'Onboarding e ativos', 'valor', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial'
          and p.etapa in ('onboarding', 'parceria_ativa')))),
    'atencao', jsonb_build_object(
      'cadastros_na_fila', (select count(*) from public.cadastros_landing where status = 'fila'),
      'reunioes_7_dias', (select count(*) from public.cadastros_cliente c join public.parceiros_visiveis() p on p.id = c.parceiro_id
          where c.reuniao_em >= now() and c.reuniao_em < now() + interval '7 days' and c.status not in ('descartado', 'reuniao_feita', 'diagnostico_feito')),
      'planos_atrasados', (select count(*) from public.cadastros_cliente c join public.parceiros_visiveis() p on p.id = c.parceiro_id
          where c.status = 'reuniao_feita' and c.plano_enviado_em is null and c.reuniao_em < now() - interval '2 days'),
      'comissoes_a_pagar', (select coalesce(sum(c.valor), 0) from public.comissoes c join public.parceiros_visiveis() p on p.id = c.parceiro_id where c.estado = 'a_pagar'))
  );
end $$;
revoke execute on function public.resultados_painel(date, date) from public, anon;
grant execute on function public.resultados_painel(date, date) to authenticated;
