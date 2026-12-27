-- Portal do gestor (01/2027). O trabalho com inteligência artificial é feito no Claude; o portal só mostra o que está acontecendo e o que falta.
-- 1. A IA paga por uso deixa de rodar sozinha do lado da Wise (sugestão de tarefas e leitura do WhatsApp). A do cliente fica como está.
-- 2. As regras que criam tarefas, corrigidas: prazo que derrubava a rotina, repetição toda semana, empresa de demonstração, parceria encerrada.
-- 3. Funil de cadastros por tipo de empresa, com a coluna calculada pelo que já aconteceu, e apagar um cadastro de teste.
-- 4. O resumo de uma empresa para levar ao Claude. 5. Todas as contas em uma lista.

-- ------------------------------------------------------------------ 1. IA paga desligada
drop trigger if exists t_tarefa_sugerir on public.tarefas;
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('wise-sugerir-tarefas', 'wise-whatsapp-ler');
    -- As tarefas nascidas de regra só apareciam quando alguém abria a tela. Agora também uma vez por dia, às 7h de Brasília
    perform cron.schedule('wise-tarefas-regras', '0 10 * * *', 'select public.sincronizar_tarefas(true)');
  end if;
end $$;
-- As leituras do WhatsApp que esperavam conferência saem da lista (as mensagens continuam em Mensagens)
update public.leituras_ia set estado = 'descartada' where origem = 'whatsapp' and estado = 'pendente';

-- ------------------------------------------------------------------ 2. Regras das tarefas
create function pg_temp.troca(p_f regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_f);
begin
  if position(p_de in d) = 0 then raise exception 'trecho nao achado em %: %', p_f, left(p_de,80); end if;
  execute replace(d, p_de, p_para);
end $$;

-- A. sincronizar_tarefas: inicio nunca depois do prazo; prazo em dia util; responsavel ativo; tudo acompanha a regra
select pg_temp.troca('sincronizar_tarefas(boolean)', $x$  insert into _excecoes select * from public.excecoes_abertas();
$x$, $x$  insert into _excecoes select * from public.excecoes_abertas();
  -- dado de demonstração nunca vira tarefa do time
  delete from _excecoes e using public.parceiros p where p.id = e.parceiro_id and p.demonstracao;
  update _excecoes e
     set prazo = case when e.prazo is null then null when e.prazo >= public.hoje() then public.dia_util_mais(e.prazo, 0) else e.prazo end,
         desde = least(e.desde, e.prazo),
         responsavel_id = coalesce((select x.id from public.perfis x where x.id = e.responsavel_id and x.ativo), public._gerente_de(e.parceiro_id));
$x$);
select pg_temp.troca('sincronizar_tarefas(boolean)', $x$set detalhe = e.detalhe, titulo = e.titulo
    from$x$, $x$set detalhe = e.detalhe, titulo = e.titulo, link = e.link, prazo = case when (t.detalhe, t.titulo) is distinct from (e.detalhe, e.titulo) then e.prazo else t.prazo end,
         inicio = least(t.inicio, case when (t.detalhe, t.titulo) is distinct from (e.detalhe, e.titulo) then e.prazo else t.prazo end),
         responsavel_id = case when exists (select 1 from public.perfis x where x.id = t.responsavel_id and x.ativo) then t.responsavel_id else e.responsavel_id end
    from$x$);
select pg_temp.troca('sincronizar_tarefas(boolean)', $x$(t.detalhe is distinct from e.detalhe or t.titulo is distinct from e.titulo)$x$,
 $x$((t.detalhe, t.titulo, t.link) is distinct from (e.detalhe, e.titulo, e.link)
          or not exists (select 1 from public.perfis x where x.id = t.responsavel_id and x.ativo))$x$);

-- B. trg_tarefa limpa travessao e responsavel inativo
create or replace function public.trg_tarefa() returns trigger language plpgsql set search_path to 'public' as $f$
declare
  v_ia constant text[] := array['sugestao', 'sugestao_em', 'sugestao_pedida_em', 'sugestao_tentativas', 'updated_at'];
  v_sem constant text := '\s*[' || chr(8212) || chr(8211) || ']\s*';
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - v_ia) = (to_jsonb(old) - v_ia) then
    new.updated_at := old.updated_at;
    return new;
  end if;
  new.titulo := regexp_replace(new.titulo, v_sem, ', ', 'g');
  new.descricao := regexp_replace(new.descricao, v_sem, ', ', 'g');
  new.updated_at := now();
  if new.status = 'feito' and (tg_op = 'INSERT' or old.status <> 'feito') then new.concluida_em := coalesce(new.concluida_em, now()); end if;
  if new.status <> 'feito' then new.concluida_em := null; end if;
  return new;
end $f$;
-- C. follow-up ignora acompanhamento
select pg_temp.troca('trg_tarefa_oportunidade()', $x$where indicacao_id = i.id and id <> new.id and status not in ('feito', 'cancelada')) then$x$,
  $x$where indicacao_id = i.id and id <> new.id and tipo <> 'acompanhamento' and status not in ('feito', 'cancelada')) then$x$);

-- D. excecoes_abertas
select pg_temp.troca('excecoes_abertas()', $x$      from cfg, public.tarefas_onboarding t
     where not t.feita and t.prazo <= cfg.hoje + 2$x$, $x$      from cfg, public.tarefas_onboarding t join public.parceiros_visiveis() p on p.id = t.parceiro_id
     where not t.feita and t.prazo <= cfg.hoje + 2 and not public.is_etapa_perda(p.etapa)
       and not (t.descricao ilike 'Publicar a página%' and exists (select 1 from public.paginas_comunidade g where g.parceiro_id = p.id))
       and not (t.descricao ilike 'Criar o grupo de WhatsApp%' and exists (select 1 from public.whatsapp_grupos g where g.parceiro_id = p.id and g.tipo = 'grupo'))
       and not (t.descricao ilike 'Solicitar logo%' and p.logo_caminho is not null)$x$);
select pg_temp.troca('excecoes_abertas()', $x$where pl.situacao <> 'nao_ativado' and$x$, $x$where pl.situacao <> 'nao_ativado' and not public.is_etapa_perda(p.etapa) and$x$);
select pg_temp.troca('excecoes_abertas()', $x$      from cfg, public.proximos_passos x
     where x.estado$x$, $x$      from cfg, public.proximos_passos x join public.parceiros_visiveis() p on p.id = x.parceiro_id
     where not public.is_etapa_perda(p.etapa) and x.estado$x$);
select pg_temp.troca('excecoes_abertas()', $x$where cardinality(public.sla_vencidos(i)) > 0
     group by$x$, $x$where cardinality(public.sla_vencidos(i)) > 0 and i.etapa <> 'nutricao' and not public.is_etapa_perda(p.etapa)
       and not exists (select 1 from public.tarefas t where t.indicacao_id = i.id and t.tipo <> 'acompanhamento' and t.status not in ('feito', 'cancelada'))
     group by$x$);
select pg_temp.troca('excecoes_abertas()', $x$where i.etapa not in ('fechada', 'perdida') and i.ultima_atualizacao$x$, $x$where i.etapa not in ('fechada', 'perdida', 'nutricao') and not public.is_etapa_perda(p.etapa)
       and not exists (select 1 from public.tarefas t where t.indicacao_id = i.id and t.tipo <> 'acompanhamento' and t.status not in ('feito', 'cancelada')) and i.ultima_atualizacao$x$);
select pg_temp.troca('excecoes_abertas()', $x$where d.icp and ($x$, $x$where d.icp and not exists (select 1 from public.indicacoes n where n.cadastro_id = d.id) and ($x$);
select pg_temp.troca('excecoes_abertas()', $x$where c.ativa and c.estado = 'atrasada'$x$, $x$where false and c.ativa and c.estado = 'atrasada'$x$);
select pg_temp.troca('excecoes_abertas()', $x$where o.estado = 'em_validacao'$x$, $x$where false and o.estado = 'em_validacao'$x$);
select pg_temp.troca('excecoes_abertas()', $x$to_char(c.valor, 'FM999G999G990D00')$x$, $x$translate(to_char(c.valor, 'FM999,999,990.00'), ',.', '.,')$x$);
-- E. concluir na lista conclui a origem
create function public.trg_tarefa_regra_feita() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare v_ref uuid := split_part(new.chave_regra, ':', 2)::uuid;
begin
  if new.tipo = 'tarefa_onboarding' then update public.tarefas_onboarding set feita = true where id = v_ref and not feita;
  elsif new.tipo = 'proximo_passo' then update public.proximos_passos set estado = 'feito' where id = v_ref and estado in ('aberto', 'vencido');
  elsif new.tipo = 'acao_wise' then update public.acoes_wise set estado = 'feita', concluida_em = public.hoje() where parceiro_id = v_ref and ativa and estado = 'atrasada';
  end if;
  return null;
end $f$;
create trigger t_tarefa_regra_feita after update of status on public.tarefas for each row
  when (new.origem = 'regra' and new.status = 'feito' and old.status <> 'feito' and not new.resolvida_pela_regra) execute function public.trg_tarefa_regra_feita();
-- F. proximas tarefas: nao recriar o que a pessoa ja fez na mesma etapa
select pg_temp.troca('rfp_proxima_tarefa(uuid)', $x$where pedido_rfp_id = p_id and chave_regra = v_chave and status not in ('feito', 'cancelada') limit 1;
  if v_id is not null then
    update public.tarefas set responsavel_id = r.consultor_id where id = v_id and responsavel_id is distinct from r.consultor_id;$x$,
$x$where pedido_rfp_id = p_id and chave_regra = v_chave and created_at >= r.etapa_desde
     and (status not in ('feito', 'cancelada') or not resolvida_pela_regra) order by created_at desc limit 1;
  if v_id is not null then
    update public.tarefas set responsavel_id = r.consultor_id, prazo = case when r.etapa = 'decisao' then v_prazo else prazo end,
           inicio = least(inicio, case when r.etapa = 'decisao' then v_prazo else prazo end)
     where id = v_id and status not in ('feito', 'cancelada');$x$);
select pg_temp.troca('oportunidade_proxima_tarefa(uuid)', $x$where indicacao_id = p_id and chave_regra = v_chave and status not in ('feito', 'cancelada') limit 1;
  if v_id is not null then
    update public.tarefas set responsavel_id = coalesce(i.responsavel_id, responsavel_id) where id = v_id;$x$,
$x$where indicacao_id = p_id and chave_regra = v_chave and created_at >= i.etapa_desde
     and (status not in ('feito', 'cancelada') or not resolvida_pela_regra) order by created_at desc limit 1;
  if v_id is not null then
    update public.tarefas set responsavel_id = coalesce(i.responsavel_id, responsavel_id)
     where indicacao_id = p_id and tipo in ('oportunidade', 'oportunidade_followup') and status not in ('feito', 'cancelada');$x$);
-- G. _lead_tarefa: reabrir com prazo novo; prazo acompanha a data enquanto ninguem mexeu
select pg_temp.troca('_lead_tarefa(indicacoes,text,text,text,date,text,text,text,text)', $x$set status = 'a_fazer', resolvida_pela_regra = false, concluida_em = null$x$,
 $x$set status = 'a_fazer', resolvida_pela_regra = false, concluida_em = null, prazo = v_prazo, inicio = least(public.hoje(), v_prazo)$x$);
-- H. publicar plano
select pg_temp.troca('_publicar_plano(uuid,uuid)', $x$    delete from public.acompanhamentos where plano_id = p_plano and situacao = 'pendente';
$x$, $x$    -- Outra versão do plano: as mensagens e a reavaliação da anterior saem da lista
    update public.tarefas set status = 'cancelada'
     where indicacao_id = pl.indicacao_id and tipo = 'acompanhamento' and status not in ('feito', 'cancelada');
    update public.acompanhamentos set situacao = 'pulada' where indicacao_id = pl.indicacao_id and situacao = 'pendente';
$x$);
-- I. funil: o que ja aconteceu tira a tarefa (e a rotina diaria nao reabre)
select pg_temp.troca('lead_wise_tarefas(uuid)', $x$v_ch := array['contato', 'agendar'];$x$, $x$v_ch := case when i.primeiro_contato_em is null then array['contato', 'agendar'] else array['agendar'] end;$x$);
select pg_temp.troca('lead_wise_tarefas(uuid)', $x$      v_ch := v_ch || ('conferir:' || i.dados_ate);$x$, $x$      if i.dados_recebidos_em is null then v_ch := v_ch || ('conferir:' || i.dados_ate); end if;$x$);
select pg_temp.troca('lead_wise_tarefas(uuid)', $x$      v_ch := v_ch || 'montar'::text;$x$, $x$      if not exists (select 1 from public.planos_empresa x where x.indicacao_id = p_id and x.situacao = 'publicado') then v_ch := v_ch || 'montar'::text; end if;$x$);
select pg_temp.troca('_publicar_plano(uuid,uuid)', $x$    on conflict do nothing;
  end if;$x$, $x$    on conflict do nothing;
    perform public.lead_wise_tarefas(pl.indicacao_id);
  end if;$x$);
select pg_temp.troca('trg_indicacao_funil_depois()', $x$new.dados_ate, new.devolutiva_em)$x$, $x$new.dados_ate, new.devolutiva_em, new.primeiro_contato_em, new.dados_recebidos_em)$x$);
select pg_temp.troca('trg_indicacao_funil_depois()', $x$old.dados_ate, old.devolutiva_em)$x$, $x$old.dados_ate, old.devolutiva_em, old.primeiro_contato_em, old.dados_recebidos_em)$x$);
select pg_temp.troca('trg_indicacao_funil_depois()', $x$    perform public.oportunidade_proxima_tarefa(new.id);
  end if;$x$, $x$    perform public.oportunidade_proxima_tarefa(new.id);
  end if;
  if tg_op = 'UPDATE' and new.etapa = 'perdida' and old.etapa <> 'perdida' then
    update public.acompanhamentos set situacao = 'pulada' where indicacao_id = new.id and situacao = 'pendente';
    update public.tarefas set status = 'cancelada' where indicacao_id = new.id and tipo = 'acompanhamento' and status not in ('feito', 'cancelada');
  end if;$x$);
select pg_temp.troca('trg_tarefa_oportunidade()', $x$  if i.etapa in ('fechada', 'perdida') then return null; end if;$x$, $x$  if i.etapa in ('fechada', 'perdida') then return null; end if;
  if new.chave_regra = public._lead_prefixo(i) || 'contato' and i.primeiro_contato_em is null then
    update public.indicacoes set primeiro_contato_em = now() where id = i.id;
  end if;$x$);

-- J. leitura de conversa: prazo em dia util, e a solicitacao aceita nao precisa de tarefa
select pg_temp.troca('trg_leitura_tarefa()', $x$public.hoje(), public.hoje() + 1);$x$, $x$public.hoje(), public.dia_util_mais(public.hoje(), 1));$x$);
select pg_temp.troca('trg_leitura_tarefa()', $x$'Reunião recebida da Read AI e lida pela IA.' else 'Mensagens novas do grupo de WhatsApp lidas pela IA.'$x$, $x$'Reunião recebida da Read AI para conferir.' else 'Mensagens novas do grupo de WhatsApp para conferir.'$x$);
-- K. acompanhamento e reavaliacao em dia util
select pg_temp.troca('_publicar_plano(uuid,uuid)', $x$              greatest((v_ac->>'quando')::date, public.hoje()), greatest((v_ac->>'quando')::date, public.hoje()), i.id)$x$,
 $x$              public.dia_util_mais(greatest((v_ac->>'quando')::date, public.hoje()), 0), public.dia_util_mais(greatest((v_ac->>'quando')::date, public.hoje()), 0), i.id)$x$);
select pg_temp.troca('_publicar_plano(uuid,uuid)', $x$greatest(v_fim - 3, public.hoje()), greatest(v_fim, public.hoje()), i.id)$x$, $x$greatest(v_fim - 3, public.hoje()), public.dia_util_mais(greatest(v_fim, public.hoje()), 0), i.id)$x$);
-- L. RFP contratado: texto sem a tela que saiu
select pg_temp.troca('rfp_proxima_tarefa(uuid)', $x$format('Registrar a venda de %s para %s em Para os parceiros', v_escolhido.nome, v_cli)$x$, $x$format('Acompanhar a implantação de %s em %s', v_escolhido.nome, v_cli)$x$);
select pg_temp.troca('rfp_proxima_tarefa(uuid)', $x$Registre a oportunidade em Oportunidades, Para os parceiros, para acompanhar a implantação e a comissão.$x$, $x$Combine o início com os dois e registre no RFP as datas de instalação e de pagamento.$x$);
-- M. reuniao entre parceiro e cliente que ja passou
select pg_temp.troca('leads_wise_rotina()', $x$  return n;$x$, $x$  for r in select * from public.indicacoes i where i.sentido = 'grupo_para_parceiro' and i.etapa = 'reuniao' and i.data_reuniao < public.hoje()
             and exists (select 1 from public.tarefas t where t.indicacao_id = i.id and t.status not in ('feito', 'cancelada') and t.titulo like 'Confirmar a reunião%') loop
    perform public._oportunidade_fechar_tarefas(r.id);
    perform public.oportunidade_proxima_tarefa(r.id);
    n := n + 1;
  end loop;
  return n;$x$);
-- N. tarefa de empresa de demonstracao fora da lista do time real
create policy tarefas_sem_demonstracao on public.tarefas as restrictive to authenticated
  using (not public.oculto_demo_parceiro(parceiro_id)) with check (not public.oculto_demo_parceiro(parceiro_id));

drop function pg_temp.troca(regprocedure, text, text);

-- Só reunião do Read AI vai para conferir. O WhatsApp é lido em Mensagens
create or replace function public.conversas_pendentes()
returns table(id uuid, origem text, estado text, titulo text, ocorrida_em timestamptz, created_at timestamptz, parceiro_id uuid, empresa text, resultado jsonb, texto text)
language sql stable security definer set search_path to 'public' as $$
  select l.id, l.origem, l.estado, l.titulo, l.ocorrida_em, l.created_at, l.parceiro_id, p.nome_fantasia, l.resultado, l.texto
    from public.leituras_ia l left join public.parceiros p on p.id = l.parceiro_id
   where public.is_parcerias() and l.origem = 'readai' and l.estado in ('pendente', 'solicitacao')
   order by coalesce(l.ocorrida_em, l.created_at) desc
$$;

-- ------------------------------------------------------------------ 3. Funil de cadastros
-- Uma linha por cadastro na fila ou por empresa que ainda não terminou de entrar. A coluna sai do fato mais adiantado: até o acesso,
-- vale a etapa que a Wise marcou; depois, o que a empresa fez (entrar, aceitar, passar na prova, indicar).
create function public.funil_entrada()
returns table(
  tipo text, id uuid, nome text, logo_caminho text, modelo text, coluna text, etapa text, situacao text, desde timestamptz,
  contato text, email text, whatsapp text, campanha text, responsavel text, passo text, passo_data date, nutricao_ate date, motivo_perda text,
  conta_criada boolean, pode_apagar boolean
)
language sql stable security definer set search_path to 'public' as $$
  with cad as (
    select 'cadastro'::text tipo, c.id, c.empresa nome, null::text logo_caminho,
           case when c.cliente_grupo then 'cliente'
                when 'ser_parceiro' = any (coalesce(c.interesses, '{}')) or cardinality(coalesce(c.interesses, '{}')) = 0 then 'parceiro'
                else 'comunidade' end modelo,
           case c.status when 'contatado' then 'chamado' when 'reuniao_marcada' then 'reuniao' else 'chegou' end coluna,
           c.status etapa, case when c.status = 'descartado' then 'saiu' else 'andando' end situacao, coalesce(c.atualizado_em, c.created_at) desde, c.nome contato, c.email, c.whatsapp, c.utm_campaign campanha,
           null::text responsavel, null::text passo, null::date passo_data, null::date nutricao_ate, null::text motivo_perda, false conta_criada, true pode_apagar
      from public.cadastros_landing c
     where c.status in ('fila', 'contatado', 'reuniao_marcada', 'descartado')
  ), fatos as (
    select p.*,
           exists (select 1 from public.perfis f where f.parceiro_id = p.id and f.ativo) conta,
           exists (select 1 from public.perfis f join auth.users u on u.id = f.id where f.parceiro_id = p.id and u.last_sign_in_at is not null) entrou,
           exists (select 1 from public.certificados c join public.trilhas t on t.id = c.trilha_id where c.parceiro_id = p.id and t.chave = 'como_vender' and c.ativo) prova,
           (select min(d) from (select min(i.created_at) d from public.indicacoes i where i.parceiro_id = p.id and i.sentido = 'parceiro_para_grupo'
                                union all select min(c.created_at) from public.cadastros_cliente c
                                 where c.parceiro_id = p.id and c.status <> 'descartado' and public.somente_digitos(c.cnpj) is distinct from public.somente_digitos(p.cnpj)) x) indicou,
           exists (select 1 from public.paginas_comunidade g where g.parceiro_id = p.id) pagina
      from public.parceiros_visiveis() p
     -- A empresa que um parceiro trouxe está na consultoria: só entra aqui se decidiu ser parceira também
     where p.parceiro_origem_id is null or p.data_assinatura is not null
  ), emp as (
    select 'empresa'::text tipo, f.id, f.nome_fantasia nome, f.logo_caminho,
           case when f.cliente_grupo then 'cliente' when f.tipo_parceria = 'institucional' then 'instituicao'
                when f.tipo_parceria = 'cliente' then 'comunidade' else 'parceiro' end modelo,
           case
             when f.tipo_parceria = 'cliente' and not coalesce(f.cliente_grupo, false) then case when f.pagina then 'pagina' when f.entrou then 'entrou' else 'acesso' end
             when f.tipo_parceria = 'institucional' then case
               when f.etapa = 'parceria_ativa' then 'ativa' when f.data_assinatura is not null then 'termos' when f.conta then 'acesso'
               when f.etapa in ('proposta_decisor', 'fechamento', 'onboarding') then 'decisao' when f.etapa in ('reuniao_realizada', 'qualificacao') then 'conversou'
               when f.etapa in ('retornou', 'reuniao_agendada') then 'reuniao' when f.etapa = 'contato_feito' then 'chamado' else 'chegou' end
             when f.indicou is not null then 'indicou'
             when f.prova or f.select_desde is not null then 'prova'
             when f.data_assinatura is not null then 'termos'
             when f.cliente_grupo and f.entrou then 'entrou'
             when f.conta or (f.cliente_grupo and f.etapa = 'onboarding') then 'acesso'
             when f.etapa in ('proposta_decisor', 'fechamento', 'onboarding', 'parceria_ativa') then 'decisao'
             when f.etapa in ('reuniao_realizada', 'qualificacao') then 'conversou'
             when f.etapa in ('retornou', 'reuniao_agendada') then 'reuniao'
             when f.etapa = 'contato_feito' then 'chamado'
             else 'chegou' end coluna,
           f.etapa, case when f.etapa = 'nutricao' then 'pausa' when public.is_etapa_perda(f.etapa) then 'saiu' else 'andando' end situacao,
           greatest(f.etapa_desde, f.indicou) desde, f.indicou, f.pagina, f.responsavel_id, f.nutricao_ate, f.motivo_perda, f.conta, f.entrou, f.data_assinatura,
           f.created_at
      from fatos f
  )
  select c.* from cad c where public.is_parcerias()
  union all
  select e.tipo, e.id, e.nome, e.logo_caminho, e.modelo, e.coluna, e.etapa, e.situacao, e.desde,
         ct.nome, ct.email, coalesce(ct.whatsapp, ct.telefone), null, r.nome, pp.descricao, pp.data, e.nutricao_ate, e.motivo_perda, e.conta,
         not e.entrou and e.data_assinatura is null and e.indicou is null
    from emp e
    left join public.perfis r on r.id = e.responsavel_id
    left join lateral (select x.nome, x.email, x.whatsapp, x.telefone from public.parceiro_contatos pc join public.contatos x on x.id = pc.contato_id
                        where pc.parceiro_id = e.id order by pc.principal desc, x.nome limit 1) ct on true
    left join lateral (select s.descricao, s.data from public.proximos_passos s where s.parceiro_id = e.id and s.estado in ('aberto', 'vencido') order by s.data limit 1) pp on true
   where public.is_interno_leitura()
     -- Quem terminou de entrar há mais de 45 dias já está na Lista, com o acompanhamento dela
     and not (e.situacao = 'andando' and e.coluna in ('indicou', 'ativa', 'pagina') and coalesce(e.indicou, e.desde, e.created_at) < now() - interval '45 days')
   order by desde desc nulls last
$$;

-- Apagar uma empresa de teste ou cadastrada por engano. Com história de verdade, não apaga: a etapa "Sem interesse" guarda o registro.
create function public.empresa_apagar(p_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare p public.parceiros;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão apaga uma empresa.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = p_id for update;
  if p.id is null then raise exception 'Empresa não encontrada.' using errcode = 'P0001'; end if;
  if p.data_assinatura is not null or exists (select 1 from public.termos_aceites where parceiro_id = p_id) then
    raise exception 'Esta empresa já aceitou os termos. Registre como Sem interesse, para guardar o histórico.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.perfis f join auth.users u on u.id = f.id where f.parceiro_id = p_id and u.last_sign_in_at is not null) then
    raise exception 'Alguém desta empresa já entrou no portal. Desative a conta em Usuários e registre a empresa como Sem interesse.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.indicacoes where parceiro_id = p_id or empresa_id = p_id)
     or exists (select 1 from public.cadastros_cliente where parceiro_id = p_id or empresa_id = p_id)
     or exists (select 1 from public.comissoes where parceiro_id = p_id)
     or exists (select 1 from public.pedidos_rfp where cliente_parceiro_id = p_id)
     or exists (select 1 from public.pedido_rfp_opcoes where parceiro_id = p_id)
     or exists (select 1 from public.rfp_participantes where parceiro_id = p_id)
     or exists (select 1 from public.planos_empresa where parceiro_id = p_id)
     or exists (select 1 from public.parceiros where parceiro_origem_id = p_id) then
    raise exception 'Esta empresa tem clientes, propostas ou plano ligados a ela. Registre como Sem interesse, para guardar o histórico.' using errcode = 'P0001';
  end if;
  begin
    delete from auth.users u using public.perfis f where f.id = u.id and f.parceiro_id = p_id;
    delete from public.cadastros_landing where parceiro_id = p_id;
    delete from public.parceiros where id = p_id;
  exception when foreign_key_violation then
    raise exception 'Esta empresa tem registros ligados a ela. Registre como Sem interesse, para guardar o histórico.' using errcode = 'P0001';
  end;
  insert into public.historico (tabela, registro_id, campo, valor_anterior, valor_novo, autor_id)
  values ('parceiros', p_id, 'apagada', p.nome_fantasia, null, auth.uid());
end $$;

create function public.cadastro_apagar(p_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.cadastros_landing;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão apaga um cadastro.' using errcode = '42501'; end if;
  select * into c from public.cadastros_landing where id = p_id for update;
  if c.id is null then raise exception 'Cadastro não encontrado.' using errcode = 'P0001'; end if;
  if c.parceiro_id is not null then raise exception 'Este cadastro já virou empresa. Apague pela empresa.' using errcode = 'P0001'; end if;
  update public.tarefas set status = 'cancelada' where chave_regra = 'candidato:' || p_id and status not in ('feito', 'cancelada');
  delete from public.cadastros_landing where id = p_id;
  insert into public.historico (tabela, registro_id, campo, valor_anterior, valor_novo, autor_id)
  values ('cadastros_landing', p_id, 'apagado', c.empresa, null, auth.uid());
end $$;

-- ------------------------------------------------------------------ 4. O que o Claude precisa saber da empresa
create function public.contexto_para_claude(p_parceiro uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare p public.parceiros;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão prepara este texto.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = p_parceiro;
  if p.id is null then return null; end if;
  return jsonb_build_object(
    'empresa', p.nome_fantasia,
    'tipo', case when p.cliente_grupo then 'Cliente da Wise' when p.parceiro_origem_id is not null then 'Cliente indicado por ' || (select o.nome_fantasia from public.parceiros o where o.id = p.parceiro_origem_id)
                 when p.tipo_parceria = 'institucional' then 'Instituição' when p.tipo_parceria = 'cliente' then 'Empresa da Comunidade' else 'Parceiro' end,
    'etapa', coalesce((select e.nome from public.etapas_funil e where e.codigo = p.etapa), p.etapa),
    'nivel', case when p.tipo_parceria <> 'comercial' then null when p.select_desde is null then 'Aspirante' when p.nivel = 'A' then 'Elite' when p.nivel = 'B' then 'Premium' else 'Select' end,
    'termos_em', p.data_assinatura,
    'local', nullif(concat_ws(', ', p.cidade, p.uf), ''),
    'site', p.site,
    'responsavel', (select f.nome from public.perfis f where f.id = p.responsavel_id),
    'pessoas', coalesce((select jsonb_agg(jsonb_build_object('nome', x.nome, 'cargo', x.cargo) order by pc.principal desc, x.nome)
                           from public.parceiro_contatos pc join public.contatos x on x.id = pc.contato_id where pc.parceiro_id = p.id), '[]'),
    'tarefas', coalesce((select jsonb_agg(to_jsonb(t)) from (select t.titulo, t.prazo, f.nome responsavel from public.tarefas t left join public.perfis f on f.id = t.responsavel_id
                          where t.parceiro_id = p.id and t.status not in ('feito', 'cancelada') order by t.prazo nulls last limit 12) t), '[]'),
    'proximo_passo', (select jsonb_build_object('descricao', s.descricao, 'data', s.data) from public.proximos_passos s where s.parceiro_id = p.id and s.estado in ('aberto', 'vencido') order by s.data limit 1),
    'contatos', coalesce((select jsonb_agg(to_jsonb(c)) from (select k.data::date data, k.tipo, k.participantes, left(coalesce(k.resumo->>'resumo', k.texto), 600) resumo
                           from public.pontos_contato k where k.parceiro_id = p.id order by k.data desc limit 3) c), '[]'),
    'clientes', coalesce((select jsonb_agg(to_jsonb(i)) from (select c.razao_social cliente, n.etapa, n.data_reuniao from public.indicacoes n join public.clientes c on c.id = n.cliente_id
                           where n.parceiro_id = p.id and n.sentido = 'parceiro_para_grupo' order by n.ultima_atualizacao desc nulls last limit 8) i), '[]'),
    'pedidos', coalesce((select jsonb_agg(to_jsonb(r)) from (select r.titulo, r.etapa, r.prazo_decisao from public.pedidos_rfp r where r.cliente_parceiro_id = p.id order by r.created_at desc limit 5) r), '[]')
  );
end $$;

-- ------------------------------------------------------------------ 5. Todas as contas em uma lista
create function public.contas_do_portal()
returns table(perfil_id uuid, nome text, pessoa_nome text, pessoa_cargo text, email text, papel text, tipo text, detalhe text, ativo boolean, responsavel boolean,
  diretor boolean, financeiro boolean, empresa_grupo_id uuid, parceiro_id uuid, empresa text, logo_caminho text, foto_caminho text, acesso_ate date,
  criado_em timestamptz, ultimo_acesso timestamptz, demonstracao boolean, pode_ver_como boolean)
language sql stable security definer set search_path to 'public' as $$
  select p.id, p.nome, p.pessoa_nome, p.pessoa_cargo, p.email, p.papel, public.tipo_acesso(p), v.detalhe, p.ativo, p.is_responsavel_parceiro, p.is_diretor, p.is_financeiro,
         p.empresa_grupo_id, p.parceiro_id, coalesce(x.nome_fantasia, g.nome), x.logo_caminho, p.foto_caminho, p.acesso_ate, p.created_at, u.last_sign_in_at, p.demonstracao,
         v.perfil_id is not null and p.ativo
    from public.perfis p
    left join public.contas_para_ver_como() v on v.perfil_id = p.id
    left join public.parceiros x on x.id = p.parceiro_id
    left join public.empresas_grupo g on g.id = p.empresa_grupo_id
    left join auth.users u on u.id = p.id
   where public.is_parcerias()
   order by p.demonstracao, coalesce(x.nome_fantasia, g.nome) nulls first, p.is_responsavel_parceiro desc, p.nome
$$;

revoke all on function public.funil_entrada(), public.empresa_apagar(uuid), public.cadastro_apagar(uuid), public.contexto_para_claude(uuid), public.contas_do_portal(), public.trg_tarefa_regra_feita() from public, anon;
grant execute on function public.funil_entrada(), public.empresa_apagar(uuid), public.cadastro_apagar(uuid), public.contexto_para_claude(uuid), public.contas_do_portal() to authenticated;
