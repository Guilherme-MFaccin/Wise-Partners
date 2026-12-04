-- Migração 48 (04/12/2026): conversas que chegam sozinhas para a IA ler, e a Gestão confere antes de gravar.
-- 1. Leituras da IA ganham origem (manual, Read AI, WhatsApp), estado (rascunho, pendente, aplicada, descartada), título, texto e data.
--    Leitura pendente vira tarefa "Conferir conversa" e a tarefa fecha quando a leitura é gravada ou descartada.
-- 2. WhatsApp: os grupos que o robô do computador da Wise enxerga, quais a Gestão liga e as mensagens só dos grupos ligados.
-- 3. Leitura diária das mensagens novas dos grupos ligados (18h30 de Brasília).

-- ---------------------------------------------------------------------------
-- 1. Leituras pendentes
-- ---------------------------------------------------------------------------
alter table public.leituras_ia add column if not exists origem text not null default 'manual' check (origem in ('manual', 'readai', 'whatsapp'));
alter table public.leituras_ia add column if not exists estado text not null default 'rascunho'
  check (estado in ('rascunho', 'pendente', 'aplicada', 'descartada'));
alter table public.leituras_ia add column if not exists titulo text;
alter table public.leituras_ia add column if not exists texto text;
alter table public.leituras_ia add column if not exists ocorrida_em timestamptz;
alter table public.leituras_ia add column if not exists externo_id text;
alter table public.leituras_ia add column if not exists descartada_em timestamptz;
create unique index if not exists leituras_ia_externo on public.leituras_ia (origem, externo_id) where externo_id is not null;
update public.leituras_ia set estado = 'aplicada' where aplicada_em is not null and estado = 'rascunho';

-- A Gestão confere, grava ou descarta qualquer leitura (as automáticas não têm autor)
create policy leitura_ia_gestao on public.leituras_ia for update to authenticated
  using (public.is_parcerias()) with check (public.is_parcerias());

create or replace function public.trg_leitura_estado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.aplicada_em is not null and old.aplicada_em is null then new.estado := 'aplicada'; end if;
  if tg_op = 'UPDATE' and new.estado = 'descartada' and old.estado <> 'descartada' then new.descartada_em := now(); end if;
  return new;
end $$;
create trigger t_leitura_estado before update on public.leituras_ia for each row execute function public.trg_leitura_estado();

create or replace function public.trg_leitura_tarefa() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_link text := '/app/conversas?id=' || new.id;
  v_sem text := '[' || chr(8212) || chr(8211) || ']';
  v_resp uuid;
begin
  if tg_op = 'INSERT' and new.estado = 'pendente' then
    select responsavel_id into v_resp from public.parceiros where id = new.parceiro_id;
    insert into public.tarefas (titulo, detalhe, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo, link, inicio, prazo)
    values (left(regexp_replace('Conferir conversa: ' || coalesce(new.titulo, 'sem título'), v_sem, ',', 'g'), 200),
            case new.origem when 'readai' then 'Reunião recebida da Read AI e lida pela IA.' else 'Mensagens novas do grupo de WhatsApp lidas pela IA.' end,
            'a_fazer', 'normal', v_resp, null, new.parceiro_id, 'manual', 'conferir_conversa', 'responder', v_link, public.hoje(), public.hoje() + 1);
  elsif tg_op = 'UPDATE' and new.estado is distinct from old.estado and new.estado in ('aplicada', 'descartada') and old.estado = 'pendente' then
    update public.tarefas set status = case when new.estado = 'aplicada' then 'feito' else 'cancelada' end
     where tipo = 'conferir_conversa' and link = v_link and status not in ('feito', 'cancelada');
  end if;
  return null;
end $$;
create trigger t_leitura_tarefa after insert or update on public.leituras_ia for each row execute function public.trg_leitura_tarefa();

-- Conversas para conferir: leituras pendentes com a empresa
create or replace function public.conversas_pendentes() returns table (
  id uuid, origem text, titulo text, ocorrida_em timestamptz, created_at timestamptz, parceiro_id uuid, empresa text, resultado jsonb, texto text
) language sql stable security definer set search_path = public as $$
  select l.id, l.origem, l.titulo, l.ocorrida_em, l.created_at, l.parceiro_id, p.nome_fantasia, l.resultado, l.texto
    from public.leituras_ia l left join public.parceiros p on p.id = l.parceiro_id
   where public.is_parcerias() and l.estado = 'pendente'
   order by coalesce(l.ocorrida_em, l.created_at) desc
$$;
revoke execute on function public.conversas_pendentes() from public, anon;
grant execute on function public.conversas_pendentes() to authenticated;

-- De qual empresa é a conversa, e se ela é do programa. Só o que passar aqui é guardado; o resto é descartado sem ler.
--   contato: um participante tem o e-mail de um contato de empresa do portal
--   dominio: um participante tem e-mail do domínio do site da empresa (domínios genéricos e o da Wise não contam)
--   titulo:  o título tem "Wise Partners" ou "[WP]" (a empresa a IA descobre)
create or replace function public.empresa_da_conversa(p_emails text[], p_titulo text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_emails text[] := (select coalesce(array_agg(distinct lower(btrim(e))), '{}') from unnest(coalesce(p_emails, '{}')) e where e like '%_@_%');
  v_genericos text[] := array['gmail.com', 'googlemail.com', 'hotmail.com', 'outlook.com', 'live.com', 'msn.com', 'yahoo.com', 'yahoo.com.br',
    'icloud.com', 'me.com', 'uol.com.br', 'bol.com.br', 'terra.com.br', 'ig.com.br', 'protonmail.com', 'wisemakers.com.br', 'wisemakers.com'];
  v_id uuid;
begin
  select pc.parceiro_id into v_id
    from public.contatos c join public.parceiro_contatos pc on pc.contato_id = c.id join public.parceiros p on p.id = pc.parceiro_id
   where lower(btrim(c.email)) = any(v_emails) and not p.demonstracao
   order by p.data_encerramento is null desc limit 1;
  if v_id is not null then return jsonb_build_object('parceiro_id', v_id, 'motivo', 'contato'); end if;

  select p.id into v_id
    from public.parceiros p, unnest(v_emails) e
   where not p.demonstracao and nullif(btrim(p.site), '') is not null
     and split_part(e, '@', 2) <> all(v_genericos)
     and split_part(e, '@', 2) = regexp_replace(regexp_replace(lower(btrim(p.site)), '^(https?://)?(www\.)?', ''), '[/:?#].*$', '')
   order by p.data_encerramento is null desc limit 1;
  if v_id is not null then return jsonb_build_object('parceiro_id', v_id, 'motivo', 'dominio'); end if;

  if coalesce(p_titulo, '') ~* '(wise[[:space:]]*partners|\[wp\])' then return jsonb_build_object('parceiro_id', null, 'motivo', 'titulo'); end if;
  return null;
end $$;
revoke execute on function public.empresa_da_conversa(text[], text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. WhatsApp
-- ---------------------------------------------------------------------------
create table public.whatsapp_grupos (
  jid text primary key check (jid ~ '@g\.us$'),
  nome text not null,
  participantes int,
  parceiro_id uuid references public.parceiros(id) on delete set null,
  ativo boolean not null default false,
  visto_em timestamptz not null default now(),
  lido_ate timestamptz,
  ativado_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_grupos enable row level security;
create policy wg_ler on public.whatsapp_grupos for select to authenticated using (public.is_parcerias());
create policy wg_gerir on public.whatsapp_grupos for update to authenticated using (public.is_parcerias()) with check (public.is_parcerias());
revoke insert, update, delete on public.whatsapp_grupos from authenticated;
grant select, update (parceiro_id, ativo) on public.whatsapp_grupos to authenticated;

-- Ligar um grupo: a leitura começa das mensagens que chegarem a partir de agora
create or replace function public.trg_whatsapp_grupo() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.ativo and not old.ativo then new.ativado_em := now(); new.lido_ate := coalesce(old.lido_ate, now()); end if;
  return new;
end $$;
create trigger t_whatsapp_grupo before update on public.whatsapp_grupos for each row execute function public.trg_whatsapp_grupo();

create table public.whatsapp_mensagens (
  id text primary key,
  grupo_jid text not null references public.whatsapp_grupos(jid) on delete cascade,
  autor text,
  texto text not null check (length(texto) <= 20000),
  enviada_em timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.whatsapp_mensagens (grupo_jid, enviada_em);
alter table public.whatsapp_mensagens enable row level security;
create policy wm_ler on public.whatsapp_mensagens for select to authenticated using (public.is_parcerias());
revoke insert, update, delete on public.whatsapp_mensagens from authenticated;
grant select on public.whatsapp_mensagens to authenticated;

-- Sinal do robô (um registro só): quando falou pela última vez
create table public.whatsapp_robo (
  id int primary key default 1 check (id = 1),
  ultimo_sinal timestamptz,
  grupos_vistos int,
  versao text
);
insert into public.whatsapp_robo (id) values (1) on conflict do nothing;
alter table public.whatsapp_robo enable row level security;
create policy wr_ler on public.whatsapp_robo for select to authenticated using (public.is_parcerias());
revoke insert, update, delete on public.whatsapp_robo from authenticated;
grant select on public.whatsapp_robo to authenticated;

-- Mensagens antigas saem depois de 120 dias (a leitura da IA fica guardada em leituras_ia)
create or replace function public.limpar_whatsapp_antigo() returns int
language sql security definer set search_path = public as $$
  with d as (delete from public.whatsapp_mensagens where enviada_em < now() - interval '120 days' returning 1) select count(*)::int from d
$$;
revoke execute on function public.limpar_whatsapp_antigo() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Leitura diária dos grupos ligados (só no projeto com pg_cron)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron indisponível: leitura diária do WhatsApp não agendada.';
    return;
  end if;
  perform cron.schedule('wise-whatsapp-ler', '30 21 * * *', 'select public.chamar_rotina(''whatsapp-ler'')');
  perform cron.schedule('wise-whatsapp-limpar', '15 7 * * *', 'select public.limpar_whatsapp_antigo()');
end $$;
