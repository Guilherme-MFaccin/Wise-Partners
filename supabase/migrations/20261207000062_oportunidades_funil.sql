-- Oportunidades como dois funis de venda (07/12/2026)
-- 1. Para a Wise fechar (sentido parceiro_para_grupo): o parceiro traz o cliente e o gerente de parcerias atua como closer
--    (reunião de diagnóstico, proposta, negociação e venda).
-- 2. Para os parceiros (sentido grupo_para_parceiro): a Wise leva o cliente ao parceiro e acompanha a venda dele no grupo.
-- Toda etapa gera a próxima tarefa, inclusive a nutrição; concluir a tarefa sem mudar de etapa gera o follow-up.
-- Cada oportunidade tem ficha (cartão do possível cliente), histórico com anexos e pode ter conversas de WhatsApp ligadas.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Etapas novas e campos do funil
-- ---------------------------------------------------------------------------------------------------------------
alter table public.indicacoes drop constraint if exists indicacoes_etapa_check;
alter table public.indicacoes add constraint indicacoes_etapa_check
  check (etapa in ('nova', 'em_contato', 'reuniao', 'proposta', 'negociacao', 'nutricao', 'fechada', 'perdida'));

alter table public.indicacoes
  add column if not exists etapa_desde timestamptz,
  add column if not exists nutricao_ate date,
  add column if not exists motivo_perda text check (motivo_perda is null or length(motivo_perda) <= 500),
  add column if not exists cadastro_id uuid unique references public.cadastros_cliente(id) on delete set null;

update public.indicacoes set etapa_desde = coalesce(ultima_atualizacao, created_at) where etapa_desde is null;
alter table public.indicacoes alter column etapa_desde set default now();
alter table public.indicacoes alter column etapa_desde set not null;

comment on column public.indicacoes.etapa_desde is 'Quando a oportunidade entrou na etapa atual (dias na etapa no funil).';
comment on column public.indicacoes.nutricao_ate is 'Na nutrição: data do próximo contato. Fora da nutrição fica vazio.';
comment on column public.indicacoes.cadastro_id is 'Cadastro pelo link do parceiro que virou esta oportunidade.';

-- Dias úteis à frente (fins de semana e feriados da tabela feriados ficam de fora)
create or replace function public.dia_util_mais(p_data date, p_dias int)
returns date language plpgsql stable security definer set search_path = public as $$
declare d date := p_data; n int := 0;
begin
  if p_dias <= 0 then
    while not public.is_dia_util(d) loop d := d + 1; end loop;
    return d;
  end if;
  while n < p_dias loop
    d := d + 1;
    if public.is_dia_util(d) then n := n + 1; end if;
  end loop;
  return d;
end $$;

-- Antes de gravar: data de entrada na etapa e data da nutrição
create or replace function public.trg_indicacao_funil()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.etapa_desde := coalesce(new.etapa_desde, now());
  elsif new.etapa is distinct from old.etapa then
    new.etapa_desde := now();
  end if;
  if new.etapa = 'nutricao' then
    new.nutricao_ate := coalesce(new.nutricao_ate, public.hoje() + 30);
  else
    new.nutricao_ate := null;
  end if;
  if new.etapa <> 'perdida' then new.motivo_perda := null; end if;
  return new;
end $$;
drop trigger if exists t_indicacao_funil on public.indicacoes;
create trigger t_indicacao_funil before insert or update on public.indicacoes
  for each row execute function public.trg_indicacao_funil();

-- Negociação pesa como proposta na nota de qualidade
create or replace function public.trg_indicacao_antes()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_total int;
  v_ok int;
  cl public.clientes;
  v_icp int := 0;
  v_comp int := 0;
  v_res int := 0;
begin
  select count(*), count(*) filter (where (new.aderencia_icp ->> c.chave)::boolean)
    into v_total, v_ok
  from public.criterios_icp c where c.ativo;
  if new.aderencia_icp is null or new.aderencia_icp = '{}'::jsonb then
    new.aderente_icp := null;
  else
    new.aderente_icp := v_total > 0 and v_ok = v_total;
  end if;
  if new.etapa = 'reuniao' and new.data_reuniao is null then new.data_reuniao := public.hoje(); end if;
  if new.etapa = 'fechada' and new.data_fechamento is null then new.data_fechamento := public.hoje(); end if;
  if tg_op = 'UPDATE' and (new.etapa, new.valor_base, new.data_reuniao, new.data_fechamento, new.data_compensacao, new.observacoes,
                           new.prazo_meses, new.valor_total, new.icp_confirmado, new.primeiro_contato_em)
     is distinct from (old.etapa, old.valor_base, old.data_reuniao, old.data_fechamento, old.data_compensacao, old.observacoes,
                       old.prazo_meses, old.valor_total, old.icp_confirmado, old.primeiro_contato_em) then
    new.ultima_atualizacao := now();
    -- Mudança de etapa informada pela Wise conta como retorno ao parceiro
    if new.sentido = 'parceiro_para_grupo' and new.etapa is distinct from old.etapa and new.retorno_parceiro_em is null then
      new.retorno_parceiro_em := now();
    end if;
  end if;
  if new.responsavel_id is null then
    select responsavel_id into new.responsavel_id from public.parceiros where id = new.parceiro_id;
  end if;
  if tg_op = 'INSERT' or new.sla = '{}'::jsonb then
    new.sla := public.calcular_sla(new);
  end if;
  -- Proteção de 180 dias desde a última interação
  if not new.protecao_expirada then
    new.protecao_ate := (greatest(new.data, (new.ultima_atualizacao at time zone 'America/Sao_Paulo')::date))
                        + public.config_int('protecao_indicacao_dias', 180);
  end if;

  -- Nota de qualidade (0 a 100) e indicação qualificada (FR-131)
  select * into cl from public.clientes where id = new.cliente_id;
  v_icp := least(50, 10 * coalesce(v_ok, 0));
  v_comp := (case when cl.cnpj_digitos is not null then 7 else 0 end)
          + (case when cl.consentimento and (cl.contato_nome is not null or cl.email is not null or cl.telefone is not null) then 7 else 0 end)
          + (case when coalesce(btrim(new.necessidade), '') <> '' then 6 else 0 end);
  v_res := (case when new.data_reuniao is not null then 20 else 0 end)
         + (case when new.etapa in ('proposta', 'negociacao', 'fechada') then 5 else 0 end)
         + (case when new.etapa = 'fechada' then 5 else 0 end);
  new.nota_qualidade := v_icp + v_comp + v_res;
  new.qualificada := coalesce(new.icp_confirmado, false) and cl.cnpj_digitos is not null and coalesce(btrim(new.necessidade), '') <> '';
  return new;
end $function$;

-- O parceiro que recebeu a oportunidade pode informar as etapas novas
create or replace function public.parceiro_atualizar_indicacao(p_id uuid, p jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  i public.indicacoes;
  v_nome text;
begin
  select * into i from public.indicacoes where id = p_id;
  if i.id is null or i.parceiro_id is distinct from public.parceiro_atual() or i.sentido <> 'grupo_para_parceiro' then
    raise exception 'Indicação não encontrada.' using errcode = '42501';
  end if;
  if coalesce(p->>'etapa', 'nova') not in ('nova', 'em_contato', 'reuniao', 'proposta', 'negociacao', 'nutricao', 'fechada', 'perdida') then
    raise exception 'Etapa inválida.' using errcode = 'P0001';
  end if;
  update public.indicacoes
     set atualizacao_pendente = jsonb_strip_nulls(jsonb_build_object(
           'etapa', p->>'etapa', 'valor_base', p->'valor_base', 'data_reuniao', p->>'data_reuniao',
           'observacao', p->>'observacao')),
         atualizacao_por = auth.uid(), atualizacao_em = now(), parceiro_atualizou_em = now(),
         primeiro_contato_em = case when (p->>'primeiro_contato')::boolean or coalesce(p->>'etapa', 'nova') <> 'nova'
                                    then coalesce(primeiro_contato_em, now()) else primeiro_contato_em end
   where id = p_id;
  select nome_fantasia into v_nome from public.parceiros where id = i.parceiro_id;
  perform public.notificar_responsavel(i.parceiro_id, 'indicacao_atualizada', 'Atualização de indicação para confirmar',
    format('%s atualizou o resultado de uma indicação recebida.', v_nome), '/app/oportunidades/o/' || p_id);
end $function$;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Ficha do possível cliente (cartão) e histórico da oportunidade. Só a equipe interna vê.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.oportunidades_ficha (
  indicacao_id uuid primary key references public.indicacoes(id) on delete cascade,
  resumo text check (resumo is null or length(resumo) <= 2000),
  ficha jsonb not null default '{}'::jsonb check (jsonb_typeof(ficha) = 'object'),
  atualizada_em timestamptz not null default now(),
  atualizada_por uuid references public.perfis(id) on delete set null default auth.uid()
);
comment on table public.oportunidades_ficha is 'Cartão do possível cliente: empresa, decisores, números, dores, proposta e próximos passos. Interno.';
alter table public.oportunidades_ficha enable row level security;
create policy ficha_op_ler on public.oportunidades_ficha for select using (public.is_interno_leitura());
create policy ficha_op_gerir on public.oportunidades_ficha for all using (public.is_parcerias()) with check (public.is_parcerias());

create or replace function public.trg_ficha_oportunidade()
returns trigger language plpgsql set search_path = public as $$
begin
  new.atualizada_em := now();
  new.atualizada_por := coalesce(auth.uid(), new.atualizada_por);
  return new;
end $$;
create trigger t_ficha_oportunidade before update on public.oportunidades_ficha
  for each row execute function public.trg_ficha_oportunidade();

create table if not exists public.oportunidade_historico (
  id uuid primary key default gen_random_uuid(),
  indicacao_id uuid not null references public.indicacoes(id) on delete cascade,
  tipo text not null check (tipo in ('reuniao_presencial', 'reuniao_online', 'ligacao', 'whatsapp', 'email', 'nota', 'documento', 'tarefa', 'etapa')),
  data timestamptz not null default now(),
  titulo text not null check (length(btrim(titulo)) between 1 and 200 and titulo !~ ('[' || chr(8212) || chr(8211) || ']')),
  resumo text check (resumo is null or (length(resumo) <= 20000 and resumo !~ ('[' || chr(8212) || chr(8211) || ']'))),
  participantes text[] not null default '{}',
  anexos jsonb not null default '[]'::jsonb check (jsonb_typeof(anexos) = 'array'),
  autor_id uuid references public.perfis(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
comment on table public.oportunidade_historico is 'Linha do tempo da oportunidade: reuniões, contatos, notas, documentos, tarefas concluídas e mudanças de etapa. anexos = [{caminho, nome, mime, tamanho}] no bucket documentos.';
create index if not exists oportunidade_historico_ind on public.oportunidade_historico (indicacao_id, data desc);
alter table public.oportunidade_historico enable row level security;
create policy hist_op_ler on public.oportunidade_historico for select using (public.is_interno_leitura());
create policy hist_op_gerir on public.oportunidade_historico for all using (public.is_parcerias()) with check (public.is_parcerias());

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Tarefas do funil: uma por etapa, follow-up quando a tarefa é concluída sem mudar de etapa
-- ---------------------------------------------------------------------------------------------------------------
alter table public.tarefas add column if not exists indicacao_id uuid references public.indicacoes(id) on delete cascade;
create index if not exists tarefas_indicacao on public.tarefas (indicacao_id) where indicacao_id is not null;

-- Fecha as tarefas automáticas abertas da oportunidade (sem gerar follow-up)
create or replace function public._oportunidade_fechar_tarefas(p_id uuid, p_menos text default null)
returns void language sql security definer set search_path = public as $$
  update public.tarefas set status = 'feito', resolvida_pela_regra = true
   where indicacao_id = p_id and tipo in ('oportunidade', 'oportunidade_followup')
     and status not in ('feito', 'cancelada') and chave_regra is distinct from p_menos;
$$;

-- Cria (ou mantém) a tarefa da etapa atual
create or replace function public.oportunidade_proxima_tarefa(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  i public.indicacoes;
  v_cli text; v_par text; v_wise boolean; v_hoje date := public.hoje();
  v_titulo text; v_desc text; v_prazo date; v_grupo text := 'responder'; v_prio text := 'normal';
  v_chave text; v_id uuid;
begin
  select * into i from public.indicacoes where id = p_id;
  if not found then return null; end if;
  if i.etapa in ('fechada', 'perdida') then
    perform public._oportunidade_fechar_tarefas(p_id);
    return null;
  end if;
  select razao_social into v_cli from public.clientes where id = i.cliente_id;
  select nome_fantasia into v_par from public.parceiros where id = i.parceiro_id;
  v_wise := i.sentido = 'parceiro_para_grupo';

  if v_wise then
    case i.etapa
      when 'nova' then
        v_titulo := format('Fazer o primeiro contato com %s', v_cli);
        v_desc := format('Indicação de %s. Apresente a Wise e agende a reunião de diagnóstico.', v_par);
        v_prazo := public.dia_util_mais(v_hoje, 1); v_prio := 'alta';
      when 'em_contato' then
        v_titulo := format('Agendar a reunião de diagnóstico com %s', v_cli);
        v_desc := 'Combine data, local e quem decide. Registre a data na oportunidade.';
        v_prazo := public.dia_util_mais(v_hoje, 2);
      when 'reuniao' then
        if i.data_reuniao >= v_hoje then
          v_titulo := format('Conduzir a reunião de diagnóstico com %s', v_cli);
          v_desc := 'Prepare o roteiro do diagnóstico e confirme a presença na véspera.';
          v_prazo := i.data_reuniao; v_grupo := 'acompanhar';
        else
          v_titulo := format('Enviar o plano de ação e a proposta para %s', v_cli);
          v_desc := 'Registre a reunião no histórico e mande a proposta. Depois mude a etapa para Proposta.';
          v_prazo := greatest(public.dia_util_mais(i.data_reuniao, 2), v_hoje); v_prio := 'alta';
        end if;
      when 'proposta' then
        v_titulo := format('Fazer o follow-up da proposta com %s', v_cli);
        v_desc := 'Pergunte o que falta para decidir e quem mais participa da decisão.';
        v_prazo := public.dia_util_mais(v_hoje, 2);
      when 'negociacao' then
        v_titulo := format('Conduzir a negociação com %s', v_cli);
        v_desc := 'Trate objeções, condições e prazo de início. Registre cada conversa no histórico.';
        v_prazo := public.dia_util_mais(v_hoje, 2); v_prio := 'alta';
      when 'nutricao' then
        v_titulo := format('Retomar o contato com %s (nutrição)', v_cli);
        v_desc := 'Mande um conteúdo útil ou uma novidade e veja se o momento mudou.';
        v_prazo := public.dia_util_mais(i.nutricao_ate, 0); v_grupo := 'acompanhar'; v_prio := 'baixa';
    end case;
  else
    case i.etapa
      when 'nova' then
        v_titulo := format('Apresentar %s a %s no grupo', v_cli, v_par);
        v_desc := 'Faça a apresentação no grupo do parceiro com o contexto do cliente e o que ele precisa.';
        v_prazo := public.dia_util_mais(v_hoje, 1); v_prio := 'alta';
      when 'em_contato' then
        v_titulo := format('Cobrar de %s o contato com %s', v_par, v_cli);
        v_desc := 'Pergunte no grupo se o parceiro já falou com o cliente e quando será a reunião.';
        v_prazo := public.dia_util_mais(v_hoje, 2);
      when 'reuniao' then
        if i.data_reuniao >= v_hoje then
          v_titulo := format('Confirmar a reunião de %s com %s', v_par, v_cli);
          v_desc := 'Confirme no grupo a data e quem participa.';
          v_prazo := i.data_reuniao; v_grupo := 'acompanhar';
        else
          v_titulo := format('Pedir a %s o resultado da reunião com %s', v_par, v_cli);
          v_desc := 'Pergunte no grupo como foi e qual o próximo passo. Atualize a etapa.';
          v_prazo := greatest(public.dia_util_mais(i.data_reuniao, 1), v_hoje);
        end if;
      when 'proposta' then
        v_titulo := format('Acompanhar a proposta de %s para %s', v_par, v_cli);
        v_desc := 'Pergunte no grupo se o cliente respondeu e se o parceiro precisa de ajuda.';
        v_prazo := public.dia_util_mais(v_hoje, 3);
      when 'negociacao' then
        v_titulo := format('Acompanhar a negociação de %s com %s', v_par, v_cli);
        v_desc := 'Veja no grupo o que trava o fechamento e o que a Wise pode fazer.';
        v_prazo := public.dia_util_mais(v_hoje, 3);
      when 'nutricao' then
        v_titulo := format('Retomar %s com %s (nutrição)', v_cli, v_par);
        v_desc := 'Combine com o parceiro um novo contato com o cliente.';
        v_prazo := public.dia_util_mais(i.nutricao_ate, 0); v_grupo := 'acompanhar'; v_prio := 'baixa';
    end case;
  end if;

  v_chave := format('oportunidade:%s:%s:%s:%s', p_id, i.etapa, coalesce(i.data_reuniao::text, ''), coalesce(i.nutricao_ate::text, ''));
  select id into v_id from public.tarefas
   where indicacao_id = p_id and chave_regra = v_chave and status not in ('feito', 'cancelada') limit 1;
  if v_id is not null then
    update public.tarefas set responsavel_id = coalesce(i.responsavel_id, responsavel_id) where id = v_id;
    return v_id;
  end if;
  perform public._oportunidade_fechar_tarefas(p_id);
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo,
                              chave_regra, link, etiquetas, inicio, prazo, indicacao_id)
  values (left(v_titulo, 200), v_desc, 'a_fazer', v_prio, i.responsavel_id, null, i.parceiro_id, 'manual', 'oportunidade', v_grupo,
          v_chave, '/app/oportunidades/o/' || p_id, array[case when v_wise then 'Para a Wise fechar' else 'Para os parceiros' end],
          least(v_hoje, v_prazo), v_prazo, p_id)
  returning id into v_id;
  return v_id;
end $$;

-- Depois de gravar a oportunidade: tarefa da etapa e registro da mudança de etapa no histórico
create or replace function public.trg_indicacao_funil_depois()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_rot jsonb := '{"nova":"Nova","em_contato":"Em contato","reuniao":"Reunião","proposta":"Proposta","negociacao":"Negociação","nutricao":"Nutrição","fechada":"Fechada","perdida":"Perdida"}';
begin
  if tg_op = 'UPDATE' and new.etapa is distinct from old.etapa then
    insert into public.oportunidade_historico (indicacao_id, tipo, titulo, resumo)
    values (new.id, 'etapa', format('Etapa: %s para %s', v_rot->>old.etapa, v_rot->>new.etapa),
            case when new.etapa = 'perdida' then new.motivo_perda
                 when new.etapa = 'nutricao' then format('Próximo contato em %s.', to_char(new.nutricao_ate, 'DD/MM/YYYY')) end);
  end if;
  if tg_op = 'INSERT' or (new.etapa, new.data_reuniao, new.nutricao_ate, new.responsavel_id)
                         is distinct from (old.etapa, old.data_reuniao, old.nutricao_ate, old.responsavel_id) then
    perform public.oportunidade_proxima_tarefa(new.id);
  end if;
  return null;
end $$;
drop trigger if exists t_indicacao_funil_depois on public.indicacoes;
create trigger t_indicacao_funil_depois after insert or update on public.indicacoes
  for each row execute function public.trg_indicacao_funil_depois();

-- Tarefa da oportunidade concluída: vai para o histórico e, se não sobrou nada aberto, nasce o próximo passo
create or replace function public.trg_tarefa_oportunidade()
returns trigger language plpgsql security definer set search_path = public as $$
declare i public.indicacoes; v_cli text; v_par text; v_titulo text; v_desc text;
begin
  if new.indicacao_id is null or new.status <> 'feito' or old.status = 'feito' or new.resolvida_pela_regra then return null; end if;
  insert into public.oportunidade_historico (indicacao_id, tipo, titulo)
  values (new.indicacao_id, 'tarefa', left('Tarefa concluída: ' || new.titulo, 200));

  select * into i from public.indicacoes where id = new.indicacao_id;
  if i.etapa in ('fechada', 'perdida') then return null; end if;
  if exists (select 1 from public.tarefas where indicacao_id = i.id and id <> new.id and status not in ('feito', 'cancelada')) then
    return null;
  end if;
  -- Nutrição: o próximo contato vai para daqui a 15 dias e a tarefa da etapa renasce com a nova data
  if i.etapa = 'nutricao' then
    if i.nutricao_ate is distinct from public.hoje() + 15 then
      update public.indicacoes set nutricao_ate = public.hoje() + 15 where id = i.id;
    else
      perform public.oportunidade_proxima_tarefa(i.id);
    end if;
    return null;
  end if;
  select razao_social into v_cli from public.clientes where id = i.cliente_id;
  select nome_fantasia into v_par from public.parceiros where id = i.parceiro_id;
  -- Reunião realizada (a tarefa de conduzir ou confirmar foi concluída): o próximo passo é a proposta ou o resultado
  if i.etapa = 'reuniao' and new.tipo = 'oportunidade' and i.data_reuniao >= public.hoje() then
    if i.sentido = 'parceiro_para_grupo' then
      v_titulo := format('Enviar o plano de ação e a proposta para %s', v_cli);
      v_desc := 'Registre a reunião no histórico e mande a proposta. Depois mude a etapa para Proposta.';
    else
      v_titulo := format('Pedir a %s o resultado da reunião com %s', v_par, v_cli);
      v_desc := 'Pergunte no grupo como foi e qual o próximo passo. Atualize a etapa.';
    end if;
  elsif i.sentido = 'parceiro_para_grupo' then
    v_titulo := format('Fazer o follow-up com %s', v_cli);
    v_desc := 'Registre o que aconteceu no histórico. Se mudou algo, atualize a etapa; se não, combine o próximo contato.';
  else
    v_titulo := format('Acompanhar %s com %s no grupo', v_cli, v_par);
    v_desc := 'Pergunte no grupo como está a conversa com o cliente e atualize a etapa.';
  end if;
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo,
                              chave_regra, link, etiquetas, inicio, prazo, indicacao_id)
  values (left(v_titulo, 200), v_desc, 'a_fazer', 'normal', coalesce(i.responsavel_id, new.responsavel_id), null, i.parceiro_id,
          'manual', 'oportunidade_followup', 'responder', format('oportunidade:%s:followup:%s', i.id, extract(epoch from now())::bigint),
          '/app/oportunidades/o/' || i.id,
          array[case when i.sentido = 'parceiro_para_grupo' then 'Para a Wise fechar' else 'Para os parceiros' end],
          public.hoje(), public.dia_util_mais(public.hoje(), 2), i.id);
  return null;
end $$;
drop trigger if exists t_tarefa_oportunidade on public.tarefas;
create trigger t_tarefa_oportunidade after update of status on public.tarefas
  for each row execute function public.trg_tarefa_oportunidade();

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Conversas com possíveis clientes
-- ---------------------------------------------------------------------------------------------------------------
alter table public.whatsapp_grupos drop constraint if exists whatsapp_grupos_situacao_check;
alter table public.whatsapp_grupos add constraint whatsapp_grupos_situacao_check
  check (situacao in ('triagem', 'prospeccao', 'pessoal', 'cliente'));
alter table public.whatsapp_grupos add column if not exists indicacao_id uuid references public.indicacoes(id) on delete set null;
create index if not exists whatsapp_grupos_indicacao on public.whatsapp_grupos (indicacao_id) where indicacao_id is not null;
comment on column public.whatsapp_grupos.indicacao_id is 'Oportunidade de venda desta conversa (situação cliente: conversa com possível cliente).';

drop function if exists public.mensageria_conversas();
create function public.mensageria_conversas()
 returns table(jid text, tipo text, nome text, numero text, situacao text, nota text, participantes integer, parceiro_id uuid, empresa text,
               contato_id uuid, contato_nome text, foto_caminho text, foto_em timestamptz, convite text, criado_no_portal boolean,
               ultima_texto text, ultima_tipo text, ultima_autor text, ultima_de_mim boolean, ultima_em timestamptz, mensagens_hoje integer,
               aguardando boolean, indicacao_id uuid, oportunidade_cliente text, oportunidade_etapa text, oportunidade_sentido text)
 language sql stable security definer set search_path to 'public'
as $function$
  select g.jid, g.tipo, g.nome, g.numero, g.situacao, g.nota, g.participantes, g.parceiro_id, p.nome_fantasia, g.contato_id, c.nome,
         g.foto_caminho, g.foto_em, g.convite, g.criado_no_portal,
         u.texto, u.tipo, u.autor, u.de_mim, u.enviada_em,
         (select count(*)::int from public.whatsapp_mensagens m where m.grupo_jid = g.jid and m.enviada_em >= date_trunc('day', now())),
         coalesce(not u.de_mim, false),
         g.indicacao_id, cl.razao_social, i.etapa, i.sentido
    from public.whatsapp_grupos g
    left join public.parceiros p on p.id = g.parceiro_id
    left join public.contatos c on c.id = g.contato_id
    left join public.indicacoes i on i.id = g.indicacao_id
    left join public.clientes cl on cl.id = i.cliente_id
    left join lateral (select m.texto, m.tipo, m.autor, m.de_mim, m.enviada_em from public.whatsapp_mensagens m
                        where m.grupo_jid = g.jid order by m.enviada_em desc limit 1) u on true
   where public.is_parcerias() and g.ativo and g.situacao is distinct from 'pessoal'
     and (g.tipo = 'grupo' or u.enviada_em is not null or g.situacao = 'cliente')
   order by coalesce(u.enviada_em, g.ativado_em, g.visto_em) desc
$function$;
revoke execute on function public.mensageria_conversas() from public, anon;
grant execute on function public.mensageria_conversas() to authenticated;

-- Marca a conversa como conversa com possível cliente, ligada à oportunidade (o robô libera as mensagens retidas)
create or replace function public.whatsapp_ligar_oportunidade(p_jid text, p_indicacao uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_cli text;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão liga conversas.' using errcode = '42501'; end if;
  select cl.razao_social into v_cli from public.indicacoes i join public.clientes cl on cl.id = i.cliente_id where i.id = p_indicacao;
  if v_cli is null then raise exception 'Oportunidade não encontrada.' using errcode = 'P0001'; end if;
  update public.whatsapp_grupos
     set situacao = 'cliente', indicacao_id = p_indicacao, ativo = true, ativado_em = coalesce(ativado_em, now()),
         situacao_em = now(), situacao_por = auth.uid()
   where jid = p_jid;
  if not found then raise exception 'Conversa não encontrada.' using errcode = 'P0001'; end if;
  insert into public.oportunidade_historico (indicacao_id, tipo, titulo)
  select p_indicacao, 'whatsapp', left('Conversa ligada: ' || coalesce(nome, numero, 'WhatsApp'), 200) from public.whatsapp_grupos where jid = p_jid;
end $$;

create or replace function public.whatsapp_desligar_oportunidade(p_jid text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão organiza as conversas.' using errcode = '42501'; end if;
  update public.whatsapp_grupos set situacao = 'triagem', indicacao_id = null, situacao_em = now(), situacao_por = auth.uid()
   where jid = p_jid and situacao = 'cliente';
  if not found then raise exception 'Esta conversa não está ligada a uma oportunidade.' using errcode = 'P0001'; end if;
end $$;
revoke execute on function public.whatsapp_ligar_oportunidade(text, uuid) from public, anon;
revoke execute on function public.whatsapp_desligar_oportunidade(text) from public, anon;
grant execute on function public.whatsapp_ligar_oportunidade(text, uuid) to authenticated;
grant execute on function public.whatsapp_desligar_oportunidade(text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Cadastro pelo link do parceiro vira oportunidade no funil da Wise
--    (os dados de contato foram informados pela própria pessoa no formulário, com o aceite da política de privacidade)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.oportunidade_do_cadastro(p_cadastro uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_id uuid; v_wise uuid;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select id into v_id from public.indicacoes where cadastro_id = p_cadastro;
  if v_id is not null then return v_id; end if;
  select * into c from public.cadastros_cliente where id = p_cadastro;
  if not found then raise exception 'Cadastro não encontrado.' using errcode = 'P0001'; end if;
  if c.parceiro_id is null then raise exception 'Este cadastro não veio de um parceiro.' using errcode = 'P0001'; end if;
  select id into v_wise from public.empresas_grupo where codigo = 'wise' or nome = 'Wise Makers' order by (codigo = 'wise') desc limit 1;
  v_id := public._registrar_indicacao_core(jsonb_build_object(
            'sentido', 'parceiro_para_grupo', 'empresa_grupo_id', v_wise,
            'cliente_razao_social', coalesce(nullif(btrim(c.empresa), ''), c.nome), 'cliente_cnpj', c.cnpj,
            'contato_nome', c.nome, 'contato_email', c.email, 'contato_telefone', c.whatsapp,
            'consentimento', true, 'necessidade', c.desafio),
          'gestao', c.parceiro_id, 'link_parceiro');
  update public.indicacoes
     set cadastro_id = p_cadastro, link_id = c.link_id,
         etapa = case c.status when 'agenda_liberada' then 'em_contato' when 'reuniao_agendada' then 'reuniao'
                               when 'reuniao_feita' then 'reuniao' when 'diagnostico_feito' then 'proposta'
                               when 'descartado' then 'perdida' else 'nova' end,
         data_reuniao = coalesce((c.reuniao_em at time zone 'America/Sao_Paulo')::date, data_reuniao)
   where id = v_id;
  return v_id;
end $$;
revoke execute on function public.oportunidade_do_cadastro(uuid) from public, anon;
grant execute on function public.oportunidade_do_cadastro(uuid) to authenticated;
revoke execute on function public.oportunidade_proxima_tarefa(uuid) from public, anon, authenticated;
revoke execute on function public._oportunidade_fechar_tarefas(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Tarefas para as oportunidades abertas de hoje
-- ---------------------------------------------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select id from public.indicacoes where etapa not in ('fechada', 'perdida') loop
    perform public.oportunidade_proxima_tarefa(r.id);
  end loop;
end $$;
