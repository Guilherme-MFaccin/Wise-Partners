-- Leads Wise (09/12/2026). O funil "Para a Wise fechar" vira "Leads Wise" e segue o caminho real dos diagnósticos
-- (Odonto Excellence em 01/12 e Império Grill em 08/12): o parceiro leva a Wise até a empresa, o closer agenda e conduz o
-- Diagnóstico Comercial 360, abre o grupo de WhatsApp com a empresa e o parceiro, pede os dados, monta e apresenta o plano de
-- ação e oferece a consultoria. A etapa Nova sai (o lead entra direto em Agendar diagnóstico).
-- Cada etapa cria as tarefas dela; concluir as tarefas sem mudar de etapa cria o follow-up da cadência; o grupo de WhatsApp
-- do lead cria a tarefa de responder quando o cliente escreve e a de puxar a conversa quando o grupo para.
-- O funil "Para os parceiros" sai da tela (o RFP faz esse papel); as tarefas dele continuam como estavam.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Etapas e campos
-- ---------------------------------------------------------------------------------------------------------------
alter table public.indicacoes drop constraint if exists indicacoes_etapa_check;
alter table public.indicacoes add constraint indicacoes_etapa_check
  check (etapa in ('nova', 'em_contato', 'reuniao', 'dados', 'plano', 'proposta', 'negociacao', 'nutricao', 'fechada', 'perdida'));

alter table public.indicacoes
  add column if not exists dados_ate date,
  add column if not exists devolutiva_em date;
comment on column public.indicacoes.dados_ate is 'Leads Wise, Coleta de dados: até quando a empresa combinou mandar os dados do diagnóstico.';
comment on column public.indicacoes.devolutiva_em is 'Leads Wise, Plano de ação: dia da apresentação do plano de ação à empresa.';

-- O nome de cada etapa em cada funil (histórico e tarefas)
create or replace function public.nome_etapa_oportunidade(p_sentido text, p_etapa text)
returns text language sql immutable set search_path = public as $$
  select case when p_sentido = 'parceiro_para_grupo' then
    case p_etapa when 'nova' then 'Agendar diagnóstico' when 'em_contato' then 'Agendar diagnóstico' when 'reuniao' then 'Diagnóstico'
      when 'dados' then 'Coleta de dados' when 'plano' then 'Plano de ação' when 'proposta' then 'Proposta' when 'negociacao' then 'Negociação'
      when 'nutricao' then 'Nutrição' when 'fechada' then 'Fechada' when 'perdida' then 'Perdida' else p_etapa end
  else
    case p_etapa when 'nova' then 'Apresentar' when 'em_contato' then 'Parceiro em contato' when 'reuniao' then 'Reunião do parceiro'
      when 'proposta' then 'Proposta do parceiro' when 'negociacao' then 'Negociação' when 'nutricao' then 'Nutrição'
      when 'fechada' then 'Fechada' when 'perdida' then 'Perdida' else p_etapa end
  end
$$;

-- Dia útil anterior (para a véspera do diagnóstico e da apresentação)
create or replace function public.dia_util_antes(p_data date)
returns date language plpgsql stable security definer set search_path = public as $$
declare d date := p_data - 1;
begin
  while not public.is_dia_util(d) loop d := d - 1; end loop;
  return d;
end $$;

-- Antes de gravar: o lead da Wise nunca fica em Nova; a data do diagnóstico leva o lead para Diagnóstico;
-- a data dos dados e a da nutrição ganham um padrão
create or replace function public.trg_indicacao_funil()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.sentido = 'parceiro_para_grupo' then
    if new.etapa = 'nova' then new.etapa := 'em_contato'; end if;
    if new.etapa = 'em_contato' and new.data_reuniao is not null
       and (tg_op = 'INSERT' or new.data_reuniao is distinct from old.data_reuniao) then
      new.etapa := 'reuniao';
    end if;
  elsif new.etapa in ('dados', 'plano') then
    raise exception 'Coleta de dados e Plano de ação são etapas dos Leads Wise.' using errcode = 'P0001';
  end if;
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
  if new.etapa = 'dados' and (tg_op = 'INSERT' or old.etapa is distinct from 'dados')
     and (new.dados_ate is null or new.dados_ate < public.hoje()) then
    new.dados_ate := public.dia_util_mais(public.hoje(), 5);
  end if;
  if new.etapa <> 'perdida' then new.motivo_perda := null; end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Tarefas dos Leads Wise: as de cada etapa nascem juntas, cada uma com chave própria
--    chave = oportunidade:<lead>:<etapa>:<entrada na etapa>:<passo>; as do grupo = oportunidade:<lead>:grupo:<tipo>:<ref>
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public._lead_tarefa(p public.indicacoes, p_chave text, p_titulo text, p_desc text, p_prazo date,
                                                p_prio text default 'normal', p_grupo text default 'responder',
                                                p_tipo text default 'oportunidade', p_link text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_prazo date := greatest(coalesce(p_prazo, public.hoje()), public.hoje());
begin
  select id into v_id from public.tarefas where indicacao_id = (p).id and chave_regra = p_chave limit 1;
  if v_id is not null then
    -- Fechada pela regra e necessária de novo (por exemplo, o grupo foi desligado): volta a abrir
    update public.tarefas set status = 'a_fazer', resolvida_pela_regra = false, concluida_em = null
     where id = v_id and status = 'feito' and resolvida_pela_regra;
    update public.tarefas set responsavel_id = coalesce((p).responsavel_id, responsavel_id)
     where id = v_id and status not in ('feito', 'cancelada');
    return v_id;
  end if;
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo,
                              chave_regra, link, etiquetas, inicio, prazo, indicacao_id)
  values (left(p_titulo, 200), left(p_desc, 5000), 'a_fazer', p_prio, (p).responsavel_id, null, (p).parceiro_id, 'manual', p_tipo, p_grupo,
          p_chave, coalesce(p_link, '/app/oportunidades/o/' || (p).id), array['Leads Wise'], public.hoje(), v_prazo, (p).id)
  returning id into v_id;
  return v_id;
end $$;

-- Prefixo das tarefas da entrada atual na etapa
create or replace function public._lead_prefixo(p public.indicacoes)
returns text language sql immutable set search_path = public as $$
  select format('oportunidade:%s:%s:%s:', (p).id, (p).etapa, extract(epoch from date_trunc('second', (p).etapa_desde))::bigint)
$$;

create or replace function public.lead_wise_tarefas(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  i public.indicacoes; v_cli text; v_par text; v_hoje date := public.hoje(); v_pre text; v_ch text[] := '{}';
  v_grupo boolean; v_vesp date;
begin
  select * into i from public.indicacoes where id = p_id;
  if not found or i.sentido <> 'parceiro_para_grupo' then return; end if;
  -- As datas de cada etapa sempre existem (os gatilhos preenchem); o padrão aqui só protege linhas antigas
  i.data_reuniao := coalesce(i.data_reuniao, i.etapa_desde::date);
  i.dados_ate := coalesce(i.dados_ate, public.dia_util_mais(i.etapa_desde::date, 5));
  i.nutricao_ate := coalesce(i.nutricao_ate, i.etapa_desde::date + 30);
  select razao_social into v_cli from public.clientes where id = i.cliente_id;
  select nome_fantasia into v_par from public.parceiros where id = i.parceiro_id;
  v_cli := coalesce(v_cli, 'o cliente'); v_par := coalesce(v_par, 'o parceiro');
  v_pre := public._lead_prefixo(i);
  v_grupo := exists (select 1 from public.whatsapp_grupos g where g.indicacao_id = p_id);

  -- Muda a etapa: o que era da etapa anterior sai da lista (as tarefas do grupo e as manuais ficam)
  update public.tarefas set status = 'feito', resolvida_pela_regra = true
   where indicacao_id = p_id and tipo in ('oportunidade', 'oportunidade_followup') and status not in ('feito', 'cancelada')
     and coalesce(chave_regra, '') not like v_pre || '%'
     and coalesce(chave_regra, '') not like format('oportunidade:%s:grupo:%%', p_id);

  case i.etapa
    when 'em_contato' then
      perform public._lead_tarefa(i, v_pre || 'contato', format('Fazer o primeiro contato com %s', v_cli),
        format('Indicação de %s. Apresente a Wise e o Diagnóstico Comercial 360, sem custo pela parceria, e descubra quem decide.', v_par),
        public.dia_util_mais(v_hoje, 1), 'alta');
      perform public._lead_tarefa(i, v_pre || 'agendar', format('Agendar o diagnóstico com %s', v_cli),
        format('Combine data e local com quem decide e convide %s para participar. Com a data no lead, ele passa para Diagnóstico.', v_par),
        public.dia_util_mais(v_hoje, 2));
      v_ch := array['contato', 'agendar'];

    when 'reuniao' then
      if i.data_reuniao > v_hoje then
        v_vesp := greatest(public.dia_util_antes(i.data_reuniao), v_hoje);
        perform public._lead_tarefa(i, v_pre || 'preparar:' || i.data_reuniao, format('Preparar o diagnóstico de %s', v_cli),
          format('Releia o que %s contou, pesquise a empresa e separe o roteiro do Diagnóstico Comercial 360.', v_par), v_vesp);
        perform public._lead_tarefa(i, v_pre || 'confirmar:' || i.data_reuniao,
          format('Confirmar o diagnóstico de %s em %s', v_cli, to_char(i.data_reuniao, 'DD/MM')),
          format('Na véspera, confirme horário, local e quem participa: sócios, gestão comercial e %s.', v_par), v_vesp);
        v_ch := v_ch || ('preparar:' || i.data_reuniao) || ('confirmar:' || i.data_reuniao);
      end if;
      if i.data_reuniao >= v_hoje then
        perform public._lead_tarefa(i, v_pre || 'conduzir:' || i.data_reuniao, format('Conduzir o Diagnóstico Comercial 360 com %s', v_cli),
          'Grave a reunião. No fim, combine o grupo de WhatsApp, os dados que a empresa vai mandar e o dia de apresentar o plano de ação. Concluir esta tarefa leva o lead para Coleta de dados.',
          i.data_reuniao, 'alta', 'acompanhar');
        v_ch := v_ch || ('conduzir:' || i.data_reuniao);
      else
        perform public._lead_tarefa(i, v_pre || 'registrar:' || i.data_reuniao, format('Registrar o diagnóstico de %s e pedir os dados', v_cli),
          format('O diagnóstico foi em %s. Anexe a transcrição, preencha o cartão e mude a etapa para Coleta de dados.', to_char(i.data_reuniao, 'DD/MM')),
          v_hoje, 'alta');
        v_ch := v_ch || ('registrar:' || i.data_reuniao);
      end if;

    when 'dados' then
      perform public._lead_tarefa(i, v_pre || 'registrar', format('Registrar o diagnóstico de %s no lead', v_cli),
        'Anexe a transcrição, preencha o cartão (decisores, números, dores e recomendações) e anote o que ficou combinado.',
        public.dia_util_mais(v_hoje, 1), 'alta');
      v_ch := v_ch || 'registrar'::text;
      if not v_grupo then
        perform public._lead_tarefa(i, v_pre || 'grupo', format('Criar o grupo de WhatsApp com %s', v_cli),
          format('No cartão do lead, use Grupo para criar o grupo ou ligar o que %s criou. Entram a gestão da empresa, %s e a Wise.', v_par, v_par),
          v_hoje, 'alta');
        v_ch := v_ch || 'grupo'::text;
      end if;
      perform public._lead_tarefa(i, v_pre || 'lista', format('Mandar no grupo a lista de dados e as perguntas para %s', v_cli),
        'Relatórios de vendas e faturamento, funil, motivos de perda, conversas de WhatsApp e o que mais o diagnóstico pediu. Ofereça o termo de confidencialidade e combine a data de entrega.',
        public.dia_util_mais(v_hoje, 1), 'alta');
      v_ch := v_ch || 'lista'::text;
      perform public._lead_tarefa(i, v_pre || 'conferir:' || i.dados_ate, format('Conferir os dados que %s mandou', v_cli),
        format('Prazo combinado: %s. Veja no grupo o que chegou e cobre o que falta. Com os dados completos, mude para Plano de ação.', to_char(i.dados_ate, 'DD/MM')),
        i.dados_ate);
      v_ch := v_ch || ('conferir:' || i.dados_ate);

    when 'plano' then
      perform public._lead_tarefa(i, v_pre || 'montar', format('Montar o plano de ação de %s', v_cli),
        'Use o diagnóstico e os dados recebidos: o que fazer nos próximos seis meses, em que ordem e quem cuida de cada parte.',
        case when i.devolutiva_em is not null then greatest(public.dia_util_antes(i.devolutiva_em), v_hoje) else public.dia_util_mais(v_hoje, 5) end,
        'alta');
      v_ch := v_ch || 'montar'::text;
      if i.devolutiva_em is null then
        perform public._lead_tarefa(i, v_pre || 'marcar', format('Combinar com %s o dia de apresentar o plano de ação', v_cli),
          'Marque no grupo o dia com os sócios e registre a data no lead.', public.dia_util_mais(v_hoje, 2));
        v_ch := v_ch || 'marcar'::text;
      else
        perform public._lead_tarefa(i, v_pre || 'apresentar:' || i.devolutiva_em, format('Apresentar o plano de ação a %s', v_cli),
          'Mostre o plano e o que muda nos próximos meses e ofereça a consultoria (quinzenal ou semanal). Depois mude para Proposta, ou para Nutrição se não for o momento.',
          i.devolutiva_em, 'alta', 'acompanhar');
        v_ch := v_ch || ('apresentar:' || i.devolutiva_em);
      end if;

    when 'proposta' then
      perform public._lead_tarefa(i, v_pre || 'enviar', format('Mandar a proposta por escrito para %s', v_cli),
        'Mande no grupo a proposta com as opções, o prazo do contrato e quando começa. Registre o valor no lead.',
        public.dia_util_mais(v_hoje, 1), 'alta');
      perform public._lead_tarefa(i, v_pre || 'followup', format('Fazer o follow-up da proposta com %s', v_cli),
        'Pergunte o que falta para decidir e quem mais participa da decisão.', public.dia_util_mais(v_hoje, 3));
      v_ch := array['enviar', 'followup'];

    when 'negociacao' then
      perform public._lead_tarefa(i, v_pre || 'negociar', format('Conduzir a negociação com %s', v_cli),
        'Trate objeções, condições e o dia de começar. Registre cada conversa no histórico.', public.dia_util_mais(v_hoje, 2), 'alta');
      v_ch := array['negociar'];

    when 'nutricao' then
      perform public._lead_tarefa(i, v_pre || 'retomar:' || i.nutricao_ate, format('Retomar o contato com %s (nutrição)', v_cli),
        'Mande um conteúdo útil ou uma novidade e veja se o momento mudou.', public.dia_util_mais(i.nutricao_ate, 0), 'baixa', 'acompanhar');
      v_ch := array['retomar:' || i.nutricao_ate];

    when 'fechada' then
      perform public._lead_tarefa(i, v_pre || 'venda', format('Registrar a venda de %s', v_cli),
        format('Confirme no lead o valor mensal, o prazo do contrato e o início. A comissão de %s sai desses números.', v_par),
        public.dia_util_mais(v_hoje, 1), 'alta');
      perform public._lead_tarefa(i, v_pre || 'inicio', format('Marcar o início da consultoria com %s', v_cli),
        'Combine no grupo a primeira visita, quem participa e o que a empresa precisa preparar.', public.dia_util_mais(v_hoje, 2), 'alta');
      perform public._lead_tarefa(i, v_pre || 'parceiro', format('Contar a %s que %s fechou', v_par, v_cli),
        'Agradeça no grupo do parceiro e conte o que foi contratado.', public.dia_util_mais(v_hoje, 1));
      v_ch := array['venda', 'inicio', 'parceiro'];

    when 'perdida' then
      perform public._lead_tarefa(i, v_pre || 'parceiro', format('Contar a %s o resultado de %s', v_par, v_cli),
        format('Motivo: %s. Combine se vale retomar mais tarde.', coalesce(nullif(btrim(i.motivo_perda), ''), 'não registrado')),
        public.dia_util_mais(v_hoje, 1));
      v_ch := array['parceiro'];
    else
      null;
  end case;

  -- Na mesma etapa, uma data que mudou troca a tarefa antiga pela nova (o follow-up fica)
  update public.tarefas set status = 'feito', resolvida_pela_regra = true
   where indicacao_id = p_id and tipo = 'oportunidade' and status not in ('feito', 'cancelada')
     and chave_regra like v_pre || '%' and not (substr(chave_regra, length(v_pre) + 1) = any (v_ch));
end $$;

-- A tarefa da etapa: Leads Wise pelas regras acima; o funil dos parceiros continua como era
create or replace function public.oportunidade_proxima_tarefa(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  i public.indicacoes;
  v_cli text; v_par text; v_hoje date := public.hoje();
  v_titulo text; v_desc text; v_prazo date; v_grupo text := 'responder'; v_prio text := 'normal';
  v_chave text; v_id uuid;
begin
  select * into i from public.indicacoes where id = p_id;
  if not found then return null; end if;
  if i.sentido = 'parceiro_para_grupo' then
    perform public.lead_wise_tarefas(p_id);
    return null;
  end if;
  if i.etapa in ('fechada', 'perdida') then
    perform public._oportunidade_fechar_tarefas(p_id);
    return null;
  end if;
  select razao_social into v_cli from public.clientes where id = i.cliente_id;
  select nome_fantasia into v_par from public.parceiros where id = i.parceiro_id;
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
    else
      return null;
  end case;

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
          v_chave, '/app/oportunidades/o/' || p_id, array['Para os parceiros'], least(v_hoje, v_prazo), v_prazo, p_id)
  returning id into v_id;
  return v_id;
end $$;

-- Depois de gravar: a mudança de etapa vai para o histórico com o nome do funil, e as tarefas acompanham
create or replace function public.trg_indicacao_funil_depois()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.etapa is distinct from old.etapa then
    insert into public.oportunidade_historico (indicacao_id, tipo, titulo, resumo)
    values (new.id, 'etapa',
            format('Etapa: %s para %s', public.nome_etapa_oportunidade(new.sentido, old.etapa), public.nome_etapa_oportunidade(new.sentido, new.etapa)),
            case when new.etapa = 'perdida' then new.motivo_perda
                 when new.etapa = 'nutricao' then format('Próximo contato em %s.', to_char(new.nutricao_ate, 'DD/MM/YYYY'))
                 when new.etapa = 'dados' then format('Dados combinados até %s.', to_char(new.dados_ate, 'DD/MM/YYYY')) end);
  end if;
  if tg_op = 'INSERT' or (new.etapa, new.data_reuniao, new.nutricao_ate, new.responsavel_id, new.dados_ate, new.devolutiva_em)
                         is distinct from (old.etapa, old.data_reuniao, old.nutricao_ate, old.responsavel_id, old.dados_ate, old.devolutiva_em) then
    perform public.oportunidade_proxima_tarefa(new.id);
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Tarefa concluída: histórico, diagnóstico conduzido leva à Coleta de dados e a cadência de follow-up de cada etapa
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.trg_tarefa_oportunidade()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  i public.indicacoes; v_cli text; v_par text; v_titulo text; v_desc text; v_pre text; v_n int; v_prazo date;
  v_prio text := 'normal';
begin
  if new.indicacao_id is null or new.status <> 'feito' or old.status = 'feito' or new.resolvida_pela_regra then return null; end if;
  insert into public.oportunidade_historico (indicacao_id, tipo, titulo)
  values (new.indicacao_id, 'tarefa', left('Tarefa concluída: ' || new.titulo, 200));

  select * into i from public.indicacoes where id = new.indicacao_id;
  if i.etapa in ('fechada', 'perdida') then return null; end if;
  select razao_social into v_cli from public.clientes where id = i.cliente_id;
  select nome_fantasia into v_par from public.parceiros where id = i.parceiro_id;
  v_cli := coalesce(v_cli, 'o cliente'); v_par := coalesce(v_par, 'o parceiro');

  if i.sentido = 'parceiro_para_grupo' then
    v_pre := public._lead_prefixo(i);
    -- Diagnóstico conduzido: o lead vai para a Coleta de dados (e as tarefas dela nascem)
    if i.etapa = 'reuniao' and new.chave_regra like v_pre || 'conduzir:%' then
      update public.indicacoes set etapa = 'dados' where id = i.id;
      return null;
    end if;
    -- Responder e puxar a conversa no grupo não geram follow-up; sobrou tarefa aberta, também não
    if coalesce(new.chave_regra, '') like format('oportunidade:%s:grupo:%%', i.id) then return null; end if;
    if exists (select 1 from public.tarefas where indicacao_id = i.id and id <> new.id and status not in ('feito', 'cancelada')) then
      return null;
    end if;
    if i.etapa = 'nutricao' then
      if i.nutricao_ate is distinct from public.hoje() + 15 then
        update public.indicacoes set nutricao_ate = public.hoje() + 15 where id = i.id;
      else
        perform public.lead_wise_tarefas(i.id);
      end if;
      return null;
    end if;
    select count(*)::int into v_n from public.tarefas where indicacao_id = i.id and chave_regra like v_pre || 'followup:%';
    v_prazo := public.dia_util_mais(public.hoje(), 2);
    case i.etapa
      when 'em_contato' then
        if v_n < 3 then
          v_titulo := format('Tentar de novo o contato com %s (%sª tentativa)', v_cli, v_n + 2);
          v_desc := format('Mude o canal: ligação, WhatsApp ou peça ajuda a %s. Com a data do diagnóstico no lead, ele passa para Diagnóstico.', v_par);
        else
          v_titulo := format('Decidir o que fazer com %s', v_cli);
          v_desc := format('Foram %s tentativas sem agendar. Peça a %s que reforce o convite ou mova o lead para Nutrição.', v_n + 1, v_par);
          v_prazo := public.dia_util_mais(public.hoje(), 1); v_prio := 'alta';
        end if;
      when 'reuniao' then
        v_titulo := format('Registrar o diagnóstico de %s e pedir os dados', v_cli);
        v_desc := 'Anexe a transcrição, preencha o cartão e mude a etapa para Coleta de dados.';
        v_prazo := public.dia_util_mais(public.hoje(), 1); v_prio := 'alta';
      when 'dados' then
        if v_n < 2 then
          v_titulo := format('Cobrar de novo os dados de %s no grupo', v_cli);
          v_desc := 'Diga o que já chegou e o que falta. Ofereça ajuda para tirar os relatórios do sistema.';
        else
          v_titulo := format('Ligar para %s: os dados ainda não chegaram', v_cli);
          v_desc := format('Já foram %s cobranças no grupo. Combine por telefone o que dá para mandar e uma data nova.', v_n + 1);
          v_prazo := public.dia_util_mais(public.hoje(), 1); v_prio := 'alta';
        end if;
      when 'plano' then
        v_titulo := format('Combinar com %s o dia de apresentar o plano de ação', v_cli);
        v_desc := 'Marque no grupo o dia com os sócios e registre a data no lead.';
      when 'proposta' then
        -- Cadência: 2, 3, 5 e 7 dias úteis; depois a mensagem de encerramento e a decisão
        if v_n < 4 then
          v_titulo := format('Fazer o %sº follow-up da proposta com %s', v_n + 2, v_cli);
          v_desc := (array[
            'Mande um resultado do diagnóstico ou um caso parecido que mostre o ganho.',
            'Ofereça uma conversa rápida com os sócios para tirar as dúvidas.',
            'Pergunte se a prioridade mudou e se faz sentido seguir agora.',
            'Pergunte o que precisaria mudar na proposta para fechar.'])[v_n + 1];
          v_prazo := public.dia_util_mais(public.hoje(), (array[2, 3, 5, 7])[v_n + 1]);
        elsif v_n = 4 then
          v_titulo := format('Mandar a mensagem de encerramento para %s', v_cli);
          v_desc := 'Diga que vai pausar o contato e deixe a porta aberta. Sem resposta, mova o lead para Nutrição.';
          v_prio := 'alta';
        else
          v_titulo := format('Mover %s para Nutrição ou Perdida', v_cli);
          v_desc := 'A cadência da proposta acabou sem resposta. Escolha a etapa e registre o motivo.';
          v_prazo := public.dia_util_mais(public.hoje(), 1); v_prio := 'alta';
        end if;
      when 'negociacao' then
        v_titulo := format('Fazer o follow-up da negociação com %s', v_cli);
        v_desc := 'Veja o que trava o fechamento: preço, prazo, início ou quem decide.';
      else
        v_titulo := format('Fazer o follow-up com %s', v_cli);
        v_desc := 'Registre o que aconteceu no histórico. Se mudou algo, atualize a etapa; se não, combine o próximo contato.';
    end case;
    perform public._lead_tarefa(i, v_pre || 'followup:' || (v_n + 1), v_titulo, v_desc, v_prazo, v_prio, 'responder', 'oportunidade_followup');
    return null;
  end if;

  -- Funil dos parceiros (como era)
  if exists (select 1 from public.tarefas where indicacao_id = i.id and id <> new.id and status not in ('feito', 'cancelada')) then
    return null;
  end if;
  if i.etapa = 'nutricao' then
    if i.nutricao_ate is distinct from public.hoje() + 15 then
      update public.indicacoes set nutricao_ate = public.hoje() + 15 where id = i.id;
    else
      perform public.oportunidade_proxima_tarefa(i.id);
    end if;
    return null;
  end if;
  if i.etapa = 'reuniao' and new.tipo = 'oportunidade' and i.data_reuniao >= public.hoje() then
    v_titulo := format('Pedir a %s o resultado da reunião com %s', v_par, v_cli);
    v_desc := 'Pergunte no grupo como foi e qual o próximo passo. Atualize a etapa.';
  else
    v_titulo := format('Acompanhar %s com %s no grupo', v_cli, v_par);
    v_desc := 'Pergunte no grupo como está a conversa com o cliente e atualize a etapa.';
  end if;
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo,
                              chave_regra, link, etiquetas, inicio, prazo, indicacao_id)
  values (left(v_titulo, 200), v_desc, 'a_fazer', 'normal', coalesce(i.responsavel_id, new.responsavel_id), null, i.parceiro_id,
          'manual', 'oportunidade_followup', 'responder', format('oportunidade:%s:followup:%s', i.id, extract(epoch from now())::bigint),
          '/app/oportunidades/o/' || i.id, array['Para os parceiros'], public.hoje(), public.dia_util_mais(public.hoje(), 2), i.id);
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. O grupo de WhatsApp do lead
-- ---------------------------------------------------------------------------------------------------------------
-- Grupo ligado ou desligado: as tarefas da etapa se ajustam (some "Criar o grupo")
create or replace function public.trg_whatsapp_grupo_lead()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.indicacao_id is not null and (tg_op = 'INSERT' or new.indicacao_id is distinct from old.indicacao_id) then
    perform public.lead_wise_tarefas(new.indicacao_id);
  end if;
  if tg_op = 'UPDATE' and old.indicacao_id is not null and old.indicacao_id is distinct from new.indicacao_id then
    perform public.lead_wise_tarefas(old.indicacao_id);
  end if;
  return null;
end $$;
drop trigger if exists t_whatsapp_grupo_lead on public.whatsapp_grupos;
create trigger t_whatsapp_grupo_lead after insert or update of indicacao_id on public.whatsapp_grupos
  for each row execute function public.trg_whatsapp_grupo_lead();

-- Mensagem no grupo do lead: o cliente escreveu e ninguém da Wise respondeu, nasce "Responder no grupo";
-- a Wise respondeu, fecham as tarefas do grupo. Nunca impede a mensagem de entrar.
create or replace function public.trg_whatsapp_mensagem_lead()
returns trigger language plpgsql security definer set search_path = public as $$
declare g public.whatsapp_grupos; i public.indicacoes; v_cli text; v_texto text; v_autor text;
begin
  begin
    select * into g from public.whatsapp_grupos where jid = new.grupo_jid;
    if g.indicacao_id is null then return null; end if;
    select * into i from public.indicacoes where id = g.indicacao_id;
    if not found or i.sentido <> 'parceiro_para_grupo' or i.etapa = 'perdida' then return null; end if;
    if new.de_mim then
      update public.tarefas set status = 'feito', resolvida_pela_regra = true
       where indicacao_id = i.id and status not in ('feito', 'cancelada')
         and chave_regra like format('oportunidade:%s:grupo:%%', i.id);
      return null;
    end if;
    -- Mensagens antigas trazidas pelo robô e mensagens já respondidas não geram tarefa
    if new.enviada_em < now() - interval '1 day' then return null; end if;
    if exists (select 1 from public.whatsapp_mensagens m where m.grupo_jid = new.grupo_jid and m.de_mim and m.enviada_em > new.enviada_em) then
      return null;
    end if;
    if exists (select 1 from public.tarefas where indicacao_id = i.id and status not in ('feito', 'cancelada')
                  and chave_regra like format('oportunidade:%s:grupo:responder:%%', i.id)) then
      return null;
    end if;
    select razao_social into v_cli from public.clientes where id = i.cliente_id;
    v_texto := translate(left(coalesce(nullif(btrim(new.texto), ''), 'Mensagem sem texto'), 300), chr(8212) || chr(8211), '--');
    v_autor := translate(coalesce(nullif(btrim(new.autor), ''), 'Alguém do grupo'), chr(8212) || chr(8211), '--');
    perform public._lead_tarefa(i, format('oportunidade:%s:grupo:responder:%s', i.id, new.id), format('Responder %s no grupo', coalesce(v_cli, 'o cliente')),
      format('%s escreveu no grupo: "%s"', v_autor, v_texto), public.hoje(), 'alta', 'responder', 'oportunidade_followup',
      '/app/mensagens?g=' || new.grupo_jid);
  exception when others then
    raise warning 'Tarefa do grupo do lead não criada: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists t_whatsapp_mensagem_lead on public.whatsapp_mensagens;
create trigger t_whatsapp_mensagem_lead after insert on public.whatsapp_mensagens
  for each row execute function public.trg_whatsapp_mensagem_lead();

-- Criar o grupo pelo cartão do lead: o grupo nasce ligado ao lead (o robô cria e devolve o convite)
create or replace function public.whatsapp_criar_grupo_lead(p_indicacao uuid, p_nome text, p_descricao text, p_foto_caminho text,
                                                           p_participantes text[] default '{}'::text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão cria grupos.' using errcode = '42501'; end if;
  if not exists (select 1 from public.indicacoes where id = p_indicacao) then
    raise exception 'Lead não encontrado.' using errcode = 'P0001';
  end if;
  v_id := public.whatsapp_criar_grupo(p_nome, null, p_descricao, p_foto_caminho, p_participantes);
  update public.whatsapp_envios set dados = dados || jsonb_build_object('indicacao_id', p_indicacao) where id = v_id;
  return v_id;
end $$;
revoke execute on function public.whatsapp_criar_grupo_lead(uuid, text, text, text, text[]) from public, anon;
grant execute on function public.whatsapp_criar_grupo_lead(uuid, text, text, text, text[]) to authenticated;

-- Resultado do robô: o grupo criado para um lead já entra ligado a ele, como conversa com possível cliente
create or replace function public.whatsapp_concluir_envio(p_id uuid, p_ok boolean, p_erro text, p_resultado jsonb, p_mensagem_id text)
returns void
language plpgsql security definer set search_path = public as $$
declare e public.whatsapp_envios; v_jid text; v_ind uuid;
begin
  update public.whatsapp_envios
     set estado = case when p_ok then 'feito' else 'erro' end, erro = case when p_ok then null else left(coalesce(p_erro, 'Erro sem detalhe.'), 500) end,
         resultado = p_resultado, mensagem_id = p_mensagem_id, feito_em = now()
   where id = p_id and estado in ('enviando', 'pendente')
  returning * into e;
  if not found or not p_ok then return; end if;

  if e.tipo = 'mensagem' and p_mensagem_id is not null then
    update public.whatsapp_mensagens set enviada_por = coalesce(enviada_por, e.criado_por) where id = p_mensagem_id;
    if e.dados ? 'midia' then
      update public.whatsapp_mensagens
         set midia_caminho = e.dados->'midia'->>'caminho', midia_mime = e.dados->'midia'->>'mime', midia_nome = e.dados->'midia'->>'nome',
             midia_tamanho = (e.dados->'midia'->>'tamanho')::bigint, midia_duracao = (e.dados->'midia'->>'duracao')::int, midia_estado = 'ok'
       where id = p_mensagem_id and (midia_estado is distinct from 'ok');
    end if;
  elsif e.tipo = 'criar_grupo' then
    v_jid := p_resultado->>'jid';
    if v_jid is null or v_jid !~ '@g\.us$' then return; end if;
    insert into public.whatsapp_grupos (jid, nome, participantes, parceiro_id, ativo, ativado_em, lido_ate, visto_em, convite, convite_em,
                                       descricao, criado_no_portal, criado_por, foto_caminho)
    values (v_jid, coalesce(p_resultado->>'nome', e.dados->>'nome'), 1, e.parceiro_id, true, now(), now(), now(),
            p_resultado->>'convite', case when p_resultado->>'convite' is not null then now() end,
            e.dados->>'descricao', true, e.criado_por, e.dados->>'foto_caminho')
    on conflict (jid) do update set ativo = true, parceiro_id = coalesce(public.whatsapp_grupos.parceiro_id, excluded.parceiro_id),
      convite = coalesce(excluded.convite, public.whatsapp_grupos.convite), convite_em = coalesce(excluded.convite_em, public.whatsapp_grupos.convite_em),
      descricao = excluded.descricao, criado_no_portal = true, criado_por = excluded.criado_por;
    update public.whatsapp_envios set grupo_jid = v_jid where id = e.id;
    v_ind := nullif(e.dados->>'indicacao_id', '')::uuid;
    if v_ind is not null and exists (select 1 from public.indicacoes where id = v_ind) then
      update public.whatsapp_grupos
         set situacao = 'cliente', indicacao_id = v_ind, situacao_em = now(), situacao_por = e.criado_por
       where jid = v_jid;
      insert into public.oportunidade_historico (indicacao_id, tipo, titulo, autor_id)
      values (v_ind, 'whatsapp', left('Grupo criado: ' || coalesce(p_resultado->>'nome', e.dados->>'nome', 'WhatsApp'), 200), e.criado_por);
    end if;
  elsif e.tipo = 'convite' and p_resultado->>'convite' is not null then
    update public.whatsapp_grupos set convite = p_resultado->>'convite', convite_em = now() where jid = e.grupo_jid;
  elsif e.tipo = 'foto_grupo' then
    update public.whatsapp_grupos set foto_caminho = e.dados->>'foto_caminho', foto_em = now() where jid = e.grupo_jid;
  end if;
end $$;
revoke execute on function public.whatsapp_concluir_envio(uuid, boolean, text, jsonb, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Rotina diária: tarefas que dependem do dia (diagnóstico que passou, prazo dos dados) e o grupo parado
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.leads_wise_rotina()
returns int language plpgsql security definer set search_path = public as $$
declare r public.indicacoes; v_ult timestamptz; v_jid text; v_cli text; n int := 0;
begin
  if not public.is_dia_util(public.hoje()) then return 0; end if;
  for r in select * from public.indicacoes where sentido = 'parceiro_para_grupo' and etapa not in ('fechada', 'perdida') loop
    perform public.lead_wise_tarefas(r.id);
    if r.etapa in ('dados', 'plano', 'proposta', 'negociacao') then
      select m.enviada_em, m.grupo_jid into v_ult, v_jid
        from public.whatsapp_mensagens m join public.whatsapp_grupos g on g.jid = m.grupo_jid
       where g.indicacao_id = r.id order by m.enviada_em desc limit 1;
      if v_ult is not null and v_ult < now() - interval '5 days'
         and not exists (select 1 from public.tarefas t where t.indicacao_id = r.id and t.status not in ('feito', 'cancelada')
                            and (t.prazo is null or t.prazo <= public.dia_util_mais(public.hoje(), 1)))
         and not exists (select 1 from public.tarefas t where t.indicacao_id = r.id and t.status not in ('feito', 'cancelada')
                            and t.chave_regra like format('oportunidade:%s:grupo:silencio:%%', r.id)) then
        select razao_social into v_cli from public.clientes where id = r.cliente_id;
        perform public._lead_tarefa(r, format('oportunidade:%s:grupo:silencio:%s', r.id, public.hoje()),
          format('Puxar a conversa com %s no grupo', coalesce(v_cli, 'o cliente')),
          format('O grupo está parado desde %s. Mande uma novidade, um resultado do diagnóstico ou pergunte como está o andamento.',
                 to_char(v_ult at time zone 'America/Sao_Paulo', 'DD/MM')),
          public.hoje(), 'normal', 'responder', 'oportunidade_followup', '/app/mensagens?g=' || v_jid);
        n := n + 1;
      end if;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function public.leads_wise_rotina() from public, anon, authenticated;
revoke execute on function public.lead_wise_tarefas(uuid) from public, anon, authenticated;
revoke execute on function public._lead_tarefa(public.indicacoes, text, text, text, date, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.dia_util_antes(date) from public, anon;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron indisponível: rotina dos Leads Wise não criada.';
    return;
  end if;
  perform cron.schedule('wise-leads-rotina', '0 11 * * *', 'select public.leads_wise_rotina()');
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Cadastro pelo link do parceiro: a etapa segue o funil novo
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
         etapa = case c.status when 'reuniao_agendada' then 'reuniao' when 'reuniao_feita' then 'dados'
                               when 'diagnostico_feito' then 'proposta' when 'descartado' then 'perdida' else 'em_contato' end,
         data_reuniao = coalesce((c.reuniao_em at time zone 'America/Sao_Paulo')::date, data_reuniao)
   where id = v_id;
  return v_id;
end $$;
revoke execute on function public.oportunidade_do_cadastro(uuid) from public, anon;
grant execute on function public.oportunidade_do_cadastro(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. O que já existe: leads em Nova vão para Agendar diagnóstico, a etiqueta muda e as tarefas seguem as regras novas
-- ---------------------------------------------------------------------------------------------------------------
alter table public.indicacoes disable trigger t_indicacao_funil_depois;
update public.indicacoes set etapa = 'em_contato' where sentido = 'parceiro_para_grupo' and etapa = 'nova';
alter table public.indicacoes enable trigger t_indicacao_funil_depois;

update public.tarefas set etiquetas = array_replace(etiquetas, 'Para a Wise fechar', 'Leads Wise')
 where 'Para a Wise fechar' = any (etiquetas);

do $$
declare r record;
begin
  for r in select id from public.indicacoes where sentido = 'parceiro_para_grupo' and etapa not in ('fechada', 'perdida') loop
    perform public.lead_wise_tarefas(r.id);
  end loop;
end $$;
