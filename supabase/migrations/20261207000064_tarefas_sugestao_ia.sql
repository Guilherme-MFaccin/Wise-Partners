-- Migração 64 (07/12/2026): sugestão de como fazer cada tarefa, escrita pela IA interna quando a tarefa nasce.
-- Pedido do patrocinador em 07/12/2026: "dê uma sugestão de como fazer a tarefa para cada tarefa, automático com a IA interna".
--
-- Como funciona:
--   1. Toda inserção em tarefas (pelo time, pelas regras, pela leitura de conversas ou pelo funil de oportunidades) chama a
--      função de borda sugerir-tarefas pelo pg_net, uma vez por comando. A chamada sai depois do commit e nunca trava a tarefa.
--   2. A função pega as tarefas abertas sem sugestão (tarefas_para_sugerir, que marca cada uma para não ser lida duas vezes),
--      monta o contexto da empresa e pede ao Claude de 2 a 4 passos e, quando a tarefa envolve falar com alguém, uma mensagem pronta.
--   3. A rotina de 10 em 10 minutos repete o pedido para o que ficou para trás (falha da IA, tarefas antigas). Três tentativas por tarefa.
--   4. No painel da tarefa, quem é do time pode pedir outra sugestão (a função recebe o id e confere o acesso de quem pediu).
-- Tarefas de empresas de demonstração ficam fora, como nas outras rotinas.

alter table public.tarefas
  add column if not exists sugestao jsonb
    check (sugestao is null or (jsonb_typeof(sugestao) = 'object' and length(sugestao::text) <= 4000
           and sugestao::text !~ ('[' || chr(8212) || chr(8211) || ']'))),
  add column if not exists sugestao_em timestamptz,
  add column if not exists sugestao_pedida_em timestamptz,
  add column if not exists sugestao_tentativas smallint not null default 0;

comment on column public.tarefas.sugestao is 'Sugestão da IA: {"passos": [texto], "mensagem": texto ou null}. Escrita pela função sugerir-tarefas.';

create index if not exists tarefas_sugestao_pendente on public.tarefas (created_at desc)
  where sugestao is null and status not in ('feito', 'cancelada');

-- A sugestão não conta como edição: a data de atualização da tarefa continua a da última mudança feita por alguém
create or replace function public.trg_tarefa() returns trigger language plpgsql as $$
declare
  v_ia constant text[] := array['sugestao', 'sugestao_em', 'sugestao_pedida_em', 'sugestao_tentativas', 'updated_at'];
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - v_ia) = (to_jsonb(old) - v_ia) then
    new.updated_at := old.updated_at;
    return new;
  end if;
  new.updated_at := now();
  if new.status = 'feito' and (tg_op = 'INSERT' or old.status <> 'feito') then new.concluida_em := coalesce(new.concluida_em, now()); end if;
  if new.status <> 'feito' then new.concluida_em := null; end if;
  return new;
end $$;

-- Tarefas nascidas: um chamado por comando (a sincronização das regras pode criar várias de uma vez)
create or replace function public.trg_tarefa_sugerir() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from novas n
               left join public.parceiros p on p.id = n.parceiro_id
              where n.sugestao is null and n.status not in ('feito', 'cancelada') and not coalesce(p.demonstracao, false)) then
    begin
      perform public.chamar_rotina('sugerir-tarefas');
    exception when others then
      -- Sem pg_net ou sem o Vault (ambiente de testes), a tarefa nasce do mesmo jeito; a rotina pega depois
      raise warning 'Sugestão da tarefa não pedida agora: %', sqlerrm;
    end;
  end if;
  return null;
end $$;
revoke execute on function public.trg_tarefa_sugerir() from public, anon, authenticated;

drop trigger if exists t_tarefa_sugerir on public.tarefas;
create trigger t_tarefa_sugerir after insert on public.tarefas
  referencing new table as novas for each statement execute function public.trg_tarefa_sugerir();

-- Separa as tarefas para a função de borda e devolve o contexto de cada uma.
-- p_tarefa: uma tarefa só (pedido de outra sugestão no painel). Sem ele, as abertas sem sugestão, das mais novas para as mais antigas.
create or replace function public.tarefas_para_sugerir(p_limite int default 10, p_tarefa uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
begin
  with escolhidas as (
    select t.id
      from public.tarefas t
      left join public.parceiros p on p.id = t.parceiro_id
     where case when p_tarefa is not null then t.id = p_tarefa
           else t.sugestao is null and t.status not in ('feito', 'cancelada') and t.sugestao_tentativas < 3
                and not coalesce(p.demonstracao, false)
                and (t.sugestao_pedida_em is null or t.sugestao_pedida_em < now() - interval '10 minutes') end
     order by t.created_at desc
     limit greatest(1, least(coalesce(p_limite, 10), 30))
       for update of t skip locked
  ), marcadas as (
    update public.tarefas t
       set sugestao_pedida_em = now(), sugestao_tentativas = least(t.sugestao_tentativas + 1, 32000)
      from escolhidas e
     where t.id = e.id
    returning t.*
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'id', t.id,
           'titulo', t.titulo,
           'descricao', left(t.descricao, 2000),
           'detalhe', t.detalhe,
           'tipo', t.tipo,
           'origem', case t.origem when 'regra' then 'nasceu de uma regra do programa' else 'criada pelo time ou pela leitura de uma conversa' end,
           'grupo_regra', t.grupo,
           'prioridade', t.prioridade,
           'prazo', t.prazo,
           'checklist', case when jsonb_array_length(t.checklist) > 0 then t.checklist end,
           'responsavel', (select pf.nome from public.perfis pf where pf.id = t.responsavel_id),
           'empresa', case when p.id is not null then jsonb_strip_nulls(jsonb_build_object(
               'nome', p.nome_fantasia,
               'tipo_parceria', p.tipo_parceria,
               'etapa', p.etapa,
               'nivel', case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null then
                          case p.nivel when 'A' then 'Elite' when 'B' then 'Premium' else 'Select' end end,
               'aceitou_termos', p.data_assinatura is not null,
               'cidade', nullif(concat_ws(', ', nullif(btrim(p.cidade), ''), nullif(btrim(p.uf), '')), ''),
               'site', p.site,
               'o_que_faz', left(public._pagina(p)->>'o_que_faz', 600),
               'para_quem', left(public._pagina(p)->>'para_quem', 300))) end,
           'oportunidade', (select jsonb_strip_nulls(jsonb_build_object(
               'sentido', case i.sentido when 'parceiro_para_grupo' then 'o parceiro trouxe o cliente para a Wise fechar'
                                         else 'a Wise leva o cliente ao parceiro' end,
               'cliente', c.razao_social,
               'etapa', i.etapa,
               'observacoes', left(i.observacoes, 800)))
              from public.indicacoes i join public.clientes c on c.id = i.cliente_id
             where i.id = t.indicacao_id),
           'contatos_recentes', (select jsonb_agg(x) from (
               select pc.tipo, pc.data::date as data, left(coalesce(pc.resumo::text, pc.texto, ''), 700) as resumo
                 from public.pontos_contato pc
                where pc.parceiro_id = t.parceiro_id
                order by pc.data desc limit 3) x)
         ))), '[]'::jsonb)
    into v
    from marcadas t
    left join public.parceiros p on p.id = t.parceiro_id;
  return v;
end $$;
revoke execute on function public.tarefas_para_sugerir(int, uuid) from public, anon, authenticated;
grant execute on function public.tarefas_para_sugerir(int, uuid) to service_role;

-- Rotina: a cada 10 minutos, o que ficou sem sugestão (inclui as tarefas abertas antes desta migração)
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron indisponível: rotina de sugestões não criada.';
    return;
  end if;
  -- Só chama a função quando há tarefa esperando
  perform cron.schedule('wise-sugerir-tarefas', '*/10 * * * *', $c$
    select public.chamar_rotina('sugerir-tarefas')
     where exists (select 1 from public.tarefas
                    where sugestao is null and status not in ('feito', 'cancelada') and sugestao_tentativas < 3)
  $c$);
end $$;
