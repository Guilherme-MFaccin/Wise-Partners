-- Migração 55 (05/12/2026): a comunicação gira em torno dos contatos dos parceiros no WhatsApp.
-- 1. Conversas: whatsapp_grupos passa a guardar também as conversas particulares (tipo 'pessoa'). A conversa com o número de
--    um contato cadastrado entra ligada à empresa dele. A conversa com número desconhecido e com atividade desde 10/11/2026
--    (véspera da Expo Paraguay Brasil, de onde vieram muitos possíveis parceiros) entra em triagem, para a Gestão decidir:
--    ligar a uma empresa, marcar como possível parceiro ou tirar do portal (pessoal: as mensagens são apagadas e a conversa
--    não volta). Conversa particular sem contato cadastrado e sem atividade desde essa data nem sai do computador da Wise.
-- 2. Mídia: imagem, vídeo, áudio, documento e figurinha ficam guardados no portal (balde whatsapp, pasta midia/) e a Gestão
--    também envia mídia (pasta envios/). Arquivo de mensagem apagada vai para uma lista que a função do robô limpa.
-- 3. Participantes: quem está em cada grupo ligado, com o contato cadastrado quando o número bate.
-- 4. Último contato da empresa passa a contar a mensagem que ela manda no WhatsApp.
-- Nome das tabelas mantido (whatsapp_grupos, grupo_jid) para não quebrar o que já roda; leia "conversa".

-- ---------------------------------------------------------------------------
-- 0. Número comparável: só dígitos, com 55 quando falta o país, e sem o nono dígito do celular brasileiro (o WhatsApp às
--    vezes guarda 55 44 9999 8888 e o cadastro tem 55 44 9 9999 8888)
-- ---------------------------------------------------------------------------
create or replace function public._numero_chave(p text) returns text
language sql immutable as $$
  with d as (select ltrim(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '0') n),
       c as (select case when length(n) in (10, 11) then '55' || n else n end n from d)
  select case when length(n) < 10 then null
              when n like '55%' and length(n) = 13 and substr(n, 5, 1) = '9' then left(n, 4) || substr(n, 6)
              else n end
    from c
$$;

create or replace function public._whatsapp_triagem_desde() returns timestamptz
language sql immutable as $$ select timestamptz '2026-11-10 00:00:00-03' $$;

-- Contato cadastrado com esse número (o mais recente, se houver dois) e a empresa dele, quando é uma só
create or replace function public._contato_do_numero(p_numero text, out contato_id uuid, out parceiro_id uuid, out nome text)
language sql stable security definer set search_path = public as $$
  with c as (
    select c.id, c.nome from public.contatos c
     where public._numero_chave(p_numero) is not null
       and (public._numero_chave(c.whatsapp) = public._numero_chave(p_numero) or public._numero_chave(c.telefone) = public._numero_chave(p_numero))
     order by (public._numero_chave(c.whatsapp) = public._numero_chave(p_numero)) desc nulls last, c.updated_at desc
     limit 1)
  select c.id,
         (select case when count(distinct pc.parceiro_id) = 1 then (array_agg(pc.parceiro_id))[1] end
            from public.parceiro_contatos pc join public.parceiros p on p.id = pc.parceiro_id
           where pc.contato_id = c.id and not p.demonstracao),
         c.nome
    from c
$$;
revoke execute on function public._contato_do_numero(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Conversas
-- ---------------------------------------------------------------------------
alter table public.whatsapp_grupos drop constraint if exists whatsapp_grupos_jid_check;
alter table public.whatsapp_grupos add constraint whatsapp_grupos_jid_check check (jid ~ '@(g\.us|s\.whatsapp\.net|lid)$');
alter table public.whatsapp_grupos add column if not exists tipo text not null default 'grupo' check (tipo in ('grupo', 'pessoa'));
alter table public.whatsapp_grupos add column if not exists numero text;
alter table public.whatsapp_grupos add column if not exists contato_id uuid references public.contatos(id) on delete set null;
alter table public.whatsapp_grupos add column if not exists situacao text check (situacao in ('triagem', 'prospeccao', 'pessoal'));
alter table public.whatsapp_grupos add column if not exists situacao_em timestamptz;
alter table public.whatsapp_grupos add column if not exists situacao_por uuid references public.perfis(id) on delete set null;
alter table public.whatsapp_grupos add column if not exists nota text check (length(nota) <= 2000);
create index if not exists whatsapp_grupos_parceiro on public.whatsapp_grupos (parceiro_id) where parceiro_id is not null;
comment on column public.whatsapp_grupos.situacao is 'Conversa particular: triagem (número desconhecido, a decidir), prospeccao (possível parceiro), pessoal (fora do portal). Nula: conversa do programa.';

-- O nome "| Wise Partners" só vale para grupo
create or replace function public.trg_whatsapp_grupo_auto() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'grupo' and public._grupo_do_programa(new.nome) and (tg_op = 'INSERT' or not public._grupo_do_programa(old.nome)) then
    if tg_op = 'INSERT' or not old.ativo then
      new.ativo := true;
      new.ativado_em := now();
      new.lido_ate := coalesce(new.lido_ate, now());
    end if;
    new.parceiro_id := coalesce(new.parceiro_id, public._parceiro_do_grupo(new.nome));
  end if;
  return new;
end $$;

-- Conversas particulares que o robô viu (só a função whatsapp-robo chama). p_lista: [{jid, numero, nome, ultima}]
create or replace function public.whatsapp_registrar_conversas(p_lista jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r record; c record; v_ativa boolean; v_n int := 0;
begin
  for r in select * from jsonb_to_recordset(coalesce(p_lista, '[]'::jsonb)) as x(jid text, numero text, nome text, ultima timestamptz)
            where x.jid ~ '@(s\.whatsapp\.net|lid)$' limit 2000 loop
    select * into c from public._contato_do_numero(r.numero);
    v_ativa := c.contato_id is not null or coalesce(r.ultima, '-infinity') >= public._whatsapp_triagem_desde();
    insert into public.whatsapp_grupos as g (jid, tipo, nome, numero, contato_id, parceiro_id, ativo, ativado_em, lido_ate, situacao, situacao_em, visto_em, participantes)
    values (r.jid, 'pessoa', left(coalesce(c.nome, nullif(btrim(r.nome), ''), '+' || nullif(regexp_replace(coalesce(r.numero, ''), '\D', '', 'g'), ''), 'Contato'), 200),
            nullif(regexp_replace(coalesce(r.numero, ''), '\D', '', 'g'), ''), c.contato_id, c.parceiro_id, v_ativa,
            case when v_ativa then now() end, case when v_ativa then now() end,
            case when v_ativa and c.contato_id is null then 'triagem' end, case when v_ativa and c.contato_id is null then now() end, now(), 2)
    on conflict (jid) do update set
      numero = coalesce(g.numero, excluded.numero),
      nome = case when g.contato_id is null and nullif(btrim(r.nome), '') is not null and g.nome ~ '^(\+?\d+|Contato)$' then left(btrim(r.nome), 200) else g.nome end,
      contato_id = coalesce(g.contato_id, excluded.contato_id),
      parceiro_id = coalesce(g.parceiro_id, excluded.parceiro_id),
      situacao = case when g.situacao = 'triagem' and excluded.contato_id is not null then null
                      when not g.ativo and g.situacao is null and excluded.ativo then excluded.situacao
                      else g.situacao end,
      ativado_em = case when not g.ativo and g.situacao is distinct from 'pessoal' and excluded.ativo then now() else g.ativado_em end,
      lido_ate = case when not g.ativo and g.situacao is distinct from 'pessoal' and excluded.ativo then coalesce(g.lido_ate, now()) else g.lido_ate end,
      ativo = case when g.situacao = 'pessoal' then false else g.ativo or excluded.ativo end,
      visto_em = now();
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke execute on function public.whatsapp_registrar_conversas(jsonb) from public, anon, authenticated;

-- O que o robô precisa saber para filtrar no próprio computador: números dos contatos das empresas, conversas tiradas do
-- portal e a data da triagem. Assim conversa pessoal não sai do computador.
create or replace function public.whatsapp_filtro_pessoas() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'desde', public._whatsapp_triagem_desde(),
    'numeros', coalesce((select jsonb_agg(distinct k) from (
        select public._numero_chave(c.whatsapp) k from public.contatos c join public.parceiro_contatos pc on pc.contato_id = c.id
        union select public._numero_chave(c.telefone) from public.contatos c join public.parceiro_contatos pc on pc.contato_id = c.id) x
       where k is not null), '[]'::jsonb),
    'ignorados', coalesce((select jsonb_agg(jid) from public.whatsapp_grupos where situacao = 'pessoal'), '[]'::jsonb))
$$;
revoke execute on function public.whatsapp_filtro_pessoas() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Mídia
-- ---------------------------------------------------------------------------
alter table public.whatsapp_mensagens add column if not exists midia_caminho text;
alter table public.whatsapp_mensagens add column if not exists midia_mime text;
alter table public.whatsapp_mensagens add column if not exists midia_nome text;
alter table public.whatsapp_mensagens add column if not exists midia_tamanho bigint;
alter table public.whatsapp_mensagens add column if not exists midia_duracao int;
alter table public.whatsapp_mensagens add column if not exists midia_estado text check (midia_estado in ('baixando', 'ok', 'grande', 'falhou'));
create index if not exists whatsapp_mensagens_ultima on public.whatsapp_mensagens (grupo_jid, enviada_em desc);

-- Arquivos para apagar do balde (a função do robô apaga pela API do Storage, que é o único jeito permitido)
create table if not exists public.whatsapp_midia_lixo (
  caminho text primary key,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_midia_lixo enable row level security;
revoke all on public.whatsapp_midia_lixo from anon, authenticated;

create or replace function public.trg_whatsapp_midia_lixo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.whatsapp_midia_lixo (caminho)
  select distinct v.midia_caminho from velhas v
   where v.midia_caminho like 'midia/%'
     and not exists (select 1 from public.whatsapp_mensagens m where m.midia_caminho = v.midia_caminho)
  on conflict do nothing;
  return null;
end $$;
drop trigger if exists t_whatsapp_midia_lixo on public.whatsapp_mensagens;
create trigger t_whatsapp_midia_lixo after delete on public.whatsapp_mensagens
  referencing old table as velhas for each statement execute function public.trg_whatsapp_midia_lixo();

-- Envios do portal: a Gestão grava o arquivo em envios/ e pede o envio
drop policy if exists st_whats_enviar on storage.objects;
create policy st_whats_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'whatsapp' and public.is_parcerias() and name like 'envios/%');

-- Enviar mídia numa conversa ligada (imagem, vídeo, áudio ou documento, até 30 MB). Conta no limite das mensagens.
create or replace function public.whatsapp_enviar_midia(p_jid text, p_caminho text, p_tipo text, p_mime text, p_nome text,
                                                       p_legenda text default null, p_duracao int default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_parceiro uuid; v_tamanho bigint; v_legenda text := nullif(btrim(coalesce(p_legenda, '')), '');
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão envia mensagens.' using errcode = '42501'; end if;
  if p_tipo not in ('imagem', 'video', 'audio', 'documento') then raise exception 'Tipo de arquivo inválido.' using errcode = 'P0001'; end if;
  if coalesce(p_caminho, '') not like 'envios/%' then raise exception 'Arquivo inválido.' using errcode = 'P0001'; end if;
  if length(coalesce(v_legenda, '')) > 4000 then raise exception 'A legenda passou de 4.000 caracteres.' using errcode = 'P0001'; end if;
  select (o.metadata->>'size')::bigint into v_tamanho from storage.objects o where o.bucket_id = 'whatsapp' and o.name = p_caminho;
  if v_tamanho is null then raise exception 'O arquivo não chegou ao portal. Tente de novo.' using errcode = 'P0001'; end if;
  if v_tamanho > 30 * 1024 * 1024 then raise exception 'O arquivo passa de 30 MB.' using errcode = 'P0001'; end if;
  select parceiro_id into v_parceiro from public.whatsapp_grupos where jid = p_jid and ativo;
  if not found then raise exception 'Esta conversa não está ligada no portal.' using errcode = 'P0001'; end if;
  if public._whatsapp_conta('mensagem', interval '1 minute') >= 20 then
    raise exception 'Muitas mensagens em seguida. Espere um minuto: é para o WhatsApp não bloquear o número.' using errcode = 'P0001';
  end if;
  if public._whatsapp_conta('mensagem', interval '1 day') >= 300 then
    raise exception 'O limite de 300 mensagens por dia pelo portal acabou. Amanhã libera de novo.' using errcode = 'P0001';
  end if;
  insert into public.whatsapp_envios (tipo, grupo_jid, parceiro_id, texto, dados)
  values ('mensagem', p_jid, v_parceiro, v_legenda,
          jsonb_build_object('midia', jsonb_build_object('caminho', p_caminho, 'tipo', p_tipo, 'mime', left(coalesce(p_mime, 'application/octet-stream'), 120),
                                                         'nome', left(coalesce(nullif(btrim(p_nome), ''), 'arquivo'), 200), 'tamanho', v_tamanho,
                                                         'duracao', p_duracao)))
  returning id into v_id;
  perform public._whatsapp_rapido();
  return v_id;
end $$;
revoke execute on function public.whatsapp_enviar_midia(text, text, text, text, text, text, int) from public, anon;
grant execute on function public.whatsapp_enviar_midia(text, text, text, text, text, text, int) to authenticated;

-- A mensagem enviada pelo portal já entra com quem mandou e com o arquivo que saiu daqui (o robô não baixa de novo)
create or replace function public.trg_whatsapp_mensagem_autor() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record;
begin
  if new.de_mim and (new.enviada_por is null or new.midia_caminho is null) then
    select criado_por, dados into e from public.whatsapp_envios where mensagem_id = new.id and tipo = 'mensagem' limit 1;
    if found then
      new.enviada_por := coalesce(new.enviada_por, e.criado_por);
      if e.dados ? 'midia' and new.midia_caminho is null then
        new.midia_caminho := e.dados->'midia'->>'caminho'; new.midia_mime := e.dados->'midia'->>'mime';
        new.midia_nome := e.dados->'midia'->>'nome'; new.midia_tamanho := (e.dados->'midia'->>'tamanho')::bigint;
        new.midia_duracao := (e.dados->'midia'->>'duracao')::int; new.midia_estado := 'ok';
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.whatsapp_concluir_envio(p_id uuid, p_ok boolean, p_erro text, p_resultado jsonb, p_mensagem_id text)
returns void
language plpgsql security definer set search_path = public as $$
declare e public.whatsapp_envios; v_jid text;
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
  elsif e.tipo = 'convite' and p_resultado->>'convite' is not null then
    update public.whatsapp_grupos set convite = p_resultado->>'convite', convite_em = now() where jid = e.grupo_jid;
  elsif e.tipo = 'foto_grupo' then
    update public.whatsapp_grupos set foto_caminho = e.dados->>'foto_caminho', foto_em = now() where jid = e.grupo_jid;
  end if;
end $$;
revoke execute on function public.whatsapp_concluir_envio(uuid, boolean, text, jsonb, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Participantes dos grupos ligados
-- ---------------------------------------------------------------------------
create table if not exists public.whatsapp_participantes (
  conversa_jid text not null references public.whatsapp_grupos(jid) on delete cascade,
  participante text not null,
  numero text,
  admin boolean not null default false,
  contato_id uuid references public.contatos(id) on delete set null,
  visto_em timestamptz not null default now(),
  primary key (conversa_jid, participante)
);
alter table public.whatsapp_participantes enable row level security;
drop policy if exists wp_ler on public.whatsapp_participantes;
create policy wp_ler on public.whatsapp_participantes for select to authenticated using (public.is_parcerias());
revoke insert, update, delete on public.whatsapp_participantes from authenticated;
grant select on public.whatsapp_participantes to authenticated;

-- Só a função do robô chama. p_lista: [{id, numero, admin}]. Quem saiu do grupo sai da lista.
create or replace function public.whatsapp_sincronizar_participantes(p_jid text, p_lista jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  if not exists (select 1 from public.whatsapp_grupos where jid = p_jid and ativo and tipo = 'grupo') then return 0; end if;
  with w as (
    select distinct on (x.id) left(x.id, 120) participante, nullif(left(regexp_replace(coalesce(x.numero, ''), '\D', '', 'g'), 20), '') numero,
           coalesce(x.admin, false) admin
      from jsonb_to_recordset(coalesce(p_lista, '[]'::jsonb)) as x(id text, numero text, admin boolean)
     where coalesce(x.id, '') <> '' limit 2000),
  d as (delete from public.whatsapp_participantes p where p.conversa_jid = p_jid
           and not exists (select 1 from w where w.participante = p.participante) returning 1),
  i as (insert into public.whatsapp_participantes (conversa_jid, participante, numero, admin, contato_id, visto_em)
        select p_jid, w.participante, w.numero, w.admin, (public._contato_do_numero(w.numero)).contato_id, now() from w
        on conflict (conversa_jid, participante) do update
          set numero = coalesce(excluded.numero, whatsapp_participantes.numero), admin = excluded.admin,
              contato_id = coalesce(excluded.contato_id, whatsapp_participantes.contato_id), visto_em = now()
        returning 1)
  select count(*) into v_n from w;
  update public.whatsapp_grupos set participantes = v_n where jid = p_jid;
  return v_n;
end $$;
revoke execute on function public.whatsapp_sincronizar_participantes(text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Último contato: a mensagem da empresa no WhatsApp conta
-- ---------------------------------------------------------------------------
create or replace function public.trg_whatsapp_ultimo_contato() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.parceiros p
     set ultimo_contato = greatest(coalesce(p.ultimo_contato, '1900-01-01'), x.dia)
    from (select g.parceiro_id, max((n.enviada_em at time zone 'America/Sao_Paulo')::date) dia
            from novas n join public.whatsapp_grupos g on g.jid = n.grupo_jid
           where not n.de_mim and g.parceiro_id is not null
           group by g.parceiro_id) x
   where p.id = x.parceiro_id and (p.ultimo_contato is null or p.ultimo_contato < x.dia);
  return null;
end $$;
drop trigger if exists t_whatsapp_ultimo_contato on public.whatsapp_mensagens;
create trigger t_whatsapp_ultimo_contato after insert on public.whatsapp_mensagens
  referencing new table as novas for each statement execute function public.trg_whatsapp_ultimo_contato();

-- ---------------------------------------------------------------------------
-- 5. Telas
-- ---------------------------------------------------------------------------
-- Lista de Mensagens: grupos e conversas particulares (as de triagem e de possível parceiro também), da mais recente para a
-- mais antiga. "aguardando": a última mensagem não é da Wise.
create or replace function public.mensageria_conversas() returns table (
  jid text, tipo text, nome text, numero text, situacao text, nota text, participantes int, parceiro_id uuid, empresa text,
  contato_id uuid, contato_nome text, foto_caminho text, foto_em timestamptz, convite text, criado_no_portal boolean,
  ultima_texto text, ultima_tipo text, ultima_autor text, ultima_de_mim boolean, ultima_em timestamptz, mensagens_hoje int, aguardando boolean
) language sql stable security definer set search_path = public as $$
  select g.jid, g.tipo, g.nome, g.numero, g.situacao, g.nota, g.participantes, g.parceiro_id, p.nome_fantasia, g.contato_id, c.nome,
         g.foto_caminho, g.foto_em, g.convite, g.criado_no_portal,
         u.texto, u.tipo, u.autor, u.de_mim, u.enviada_em,
         (select count(*)::int from public.whatsapp_mensagens m where m.grupo_jid = g.jid and m.enviada_em >= date_trunc('day', now())),
         coalesce(not u.de_mim, false)
    from public.whatsapp_grupos g
    left join public.parceiros p on p.id = g.parceiro_id
    left join public.contatos c on c.id = g.contato_id
    left join lateral (select m.texto, m.tipo, m.autor, m.de_mim, m.enviada_em from public.whatsapp_mensagens m
                        where m.grupo_jid = g.jid order by m.enviada_em desc limit 1) u on true
   where public.is_parcerias() and g.ativo and g.situacao is distinct from 'pessoal'
     and (g.tipo = 'grupo' or u.enviada_em is not null)
   order by coalesce(u.enviada_em, g.ativado_em, g.visto_em) desc
$$;
revoke execute on function public.mensageria_conversas() from public, anon;
grant execute on function public.mensageria_conversas() to authenticated;

-- Ligar uma conversa a uma empresa (e, na particular, a um contato existente ou novo). Liga a conversa se estava desligada.
create or replace function public.whatsapp_vincular(p_jid text, p_parceiro uuid, p_contato uuid default null,
                                                   p_novo_contato text default null, p_cargo text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare g public.whatsapp_grupos; v_contato uuid := p_contato; v_nome text := nullif(btrim(coalesce(p_novo_contato, '')), '');
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão liga conversas.' using errcode = '42501'; end if;
  select * into g from public.whatsapp_grupos where jid = p_jid;
  if not found then raise exception 'Conversa não encontrada.' using errcode = 'P0001'; end if;
  if g.tipo = 'pessoa' and v_contato is null and v_nome is not null then
    if p_parceiro is null then raise exception 'Escolha a empresa do contato novo.' using errcode = 'P0001'; end if;
    insert into public.contatos (nome, cargo, whatsapp) values (left(v_nome, 200), nullif(left(btrim(coalesce(p_cargo, '')), 120), ''), g.numero)
    returning id into v_contato;
  end if;
  if g.tipo = 'pessoa' and v_contato is not null and p_parceiro is not null then
    insert into public.parceiro_contatos (parceiro_id, contato_id) values (p_parceiro, v_contato) on conflict do nothing;
    update public.contatos set whatsapp = g.numero, updated_at = now() where id = v_contato and coalesce(whatsapp, '') = '' and g.numero is not null;
  end if;
  update public.whatsapp_grupos
     set parceiro_id = p_parceiro,
         contato_id = case when tipo = 'pessoa' then coalesce(v_contato, contato_id) else contato_id end,
         situacao = case when p_parceiro is not null or v_contato is not null then null else situacao end,
         situacao_em = now(), situacao_por = auth.uid(),
         nome = case when tipo = 'pessoa' and v_contato is not null then coalesce((select nome from public.contatos where id = v_contato), nome) else nome end,
         ativo = true
   where jid = p_jid;
end $$;
revoke execute on function public.whatsapp_vincular(text, uuid, uuid, text, text) from public, anon;
grant execute on function public.whatsapp_vincular(text, uuid, uuid, text, text) to authenticated;

-- Triagem: possível parceiro (com uma nota do negócio), de volta para triagem, ou tirar do portal (apaga as mensagens e a
-- conversa não volta; no grupo, desliga e apaga as mensagens).
create or replace function public.whatsapp_marcar(p_jid text, p_situacao text, p_nota text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão organiza as conversas.' using errcode = '42501'; end if;
  if p_situacao not in ('triagem', 'prospeccao', 'pessoal') then raise exception 'Situação inválida.' using errcode = 'P0001'; end if;
  if length(coalesce(p_nota, '')) > 2000 then raise exception 'A nota passou de 2.000 caracteres.' using errcode = 'P0001'; end if;
  update public.whatsapp_grupos
     set situacao = case when tipo = 'grupo' and p_situacao <> 'pessoal' then situacao else p_situacao end,
         nota = coalesce(nullif(btrim(coalesce(p_nota, '')), ''), nota),
         situacao_em = now(), situacao_por = auth.uid(),
         ativo = case when p_situacao = 'pessoal' then false else true end,
         parceiro_id = case when p_situacao = 'pessoal' then null else parceiro_id end,
         contato_id = case when p_situacao = 'pessoal' then null else contato_id end,
         lido_ate = case when p_situacao = 'pessoal' then now() else lido_ate end
   where jid = p_jid;
  if not found then raise exception 'Conversa não encontrada.' using errcode = 'P0001'; end if;
  if p_situacao = 'pessoal' then
    delete from public.whatsapp_mensagens where grupo_jid = p_jid;
    delete from public.whatsapp_participantes where conversa_jid = p_jid;
    update public.leituras_ia set estado = 'descartada', descartada_em = now() where origem = 'whatsapp' and externo_id = p_jid and estado = 'pendente';
  end if;
end $$;
revoke execute on function public.whatsapp_marcar(text, text, text) from public, anon;
grant execute on function public.whatsapp_marcar(text, text, text) to authenticated;

-- Ficha da empresa: conversas ligadas e sugestões (número de um contato da empresa, contato da empresa no grupo, ou nome
-- do grupo com o nome da empresa)
create or replace function public.whatsapp_do_parceiro(p_parceiro uuid) returns table (
  jid text, tipo text, nome text, ligada boolean, motivo text, ativo boolean, participantes int, ultima_em timestamptz, ultima_texto text
) language sql stable security definer set search_path = public as $$
  with contatos_emp as (
    select c.id, c.nome, public._numero_chave(c.whatsapp) k1, public._numero_chave(c.telefone) k2
      from public.contatos c join public.parceiro_contatos pc on pc.contato_id = c.id where pc.parceiro_id = p_parceiro),
  emp as (select lower(btrim(nome_fantasia)) nome from public.parceiros where id = p_parceiro),
  cand as (
    select g.jid, true ligada, null::text motivo from public.whatsapp_grupos g
     where g.parceiro_id = p_parceiro and g.situacao is distinct from 'pessoal'
    union all
    select g.jid, false, 'Conversa com ' || ce.nome from public.whatsapp_grupos g join contatos_emp ce
        on public._numero_chave(g.numero) in (ce.k1, ce.k2)
     where g.tipo = 'pessoa' and g.parceiro_id is null and g.situacao is distinct from 'pessoal'
    union all
    select wp.conversa_jid, false, ce.nome || ' está no grupo' from public.whatsapp_participantes wp
      join contatos_emp ce on ce.id = wp.contato_id join public.whatsapp_grupos g on g.jid = wp.conversa_jid
     where g.parceiro_id is null
    union all
    select g.jid, false, 'Nome do grupo' from public.whatsapp_grupos g, emp
     where g.tipo = 'grupo' and g.parceiro_id is null and g.situacao is distinct from 'pessoal'
       and length(emp.nome) >= 3 and lower(g.nome) like '%' || emp.nome || '%'),
  uma as (select distinct on (jid) jid, ligada, motivo from cand order by jid, ligada desc)
  select g.jid, g.tipo, g.nome, uma.ligada, uma.motivo, g.ativo, g.participantes, u.enviada_em, u.texto
    from uma join public.whatsapp_grupos g on g.jid = uma.jid
    left join lateral (select m.texto, m.enviada_em from public.whatsapp_mensagens m where m.grupo_jid = g.jid order by m.enviada_em desc limit 1) u on true
   where public.is_parcerias()
   order by uma.ligada desc, u.enviada_em desc nulls last, g.nome
$$;
revoke execute on function public.whatsapp_do_parceiro(uuid) from public, anon;
grant execute on function public.whatsapp_do_parceiro(uuid) to authenticated;

-- Participantes de um grupo, com o contato cadastrado e a empresa dele, e quem é do time da Wise
create or replace function public.whatsapp_participantes_do_grupo(p_jid text) returns table (
  participante text, numero text, nome text, admin boolean, contato_id uuid, empresa text, parceiro_id uuid, do_time boolean
) language sql stable security definer set search_path = public as $$
  select wp.participante, wp.numero,
         coalesce(c.nome, (select m.autor from public.whatsapp_mensagens m where m.grupo_jid = wp.conversa_jid and m.autor_numero = wp.numero
                             and m.autor is not null order by m.enviada_em desc limit 1), pf.nome),
         wp.admin, wp.contato_id,
         (select p.nome_fantasia from public.parceiro_contatos pc join public.parceiros p on p.id = pc.parceiro_id where pc.contato_id = wp.contato_id limit 1),
         (select pc.parceiro_id from public.parceiro_contatos pc where pc.contato_id = wp.contato_id limit 1),
         pf.id is not null or wp.numero = (select numero from public.whatsapp_robo where id = 1)
    from public.whatsapp_participantes wp
    left join public.contatos c on c.id = wp.contato_id
    left join lateral (select f.id, f.nome from public.perfis f where f.papel <> 'parceiro' and not f.demonstracao
                        and public._numero_chave(f.telefone) = public._numero_chave(wp.numero) limit 1) pf on true
   where public.is_parcerias() and wp.conversa_jid = p_jid
   order by (pf.id is not null) desc, wp.admin desc, 3
$$;
revoke execute on function public.whatsapp_participantes_do_grupo(text) from public, anon;
grant execute on function public.whatsapp_participantes_do_grupo(text) to authenticated;

-- A leitura diária da IA lê grupos e conversas particulares ligadas a uma empresa; triagem e possível parceiro não
-- (a função whatsapp-ler filtra por esta lista)
create or replace function public.whatsapp_para_ler() returns setof public.whatsapp_grupos
language sql stable security definer set search_path = public as $$
  select * from public.whatsapp_grupos g
   where g.ativo and g.situacao is null and (g.tipo = 'grupo' or g.parceiro_id is not null)
$$;
revoke execute on function public.whatsapp_para_ler() from public, anon, authenticated;
