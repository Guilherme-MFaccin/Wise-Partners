-- Migração 53 (04/12/2026): Mensagens, a mensageria do WhatsApp dentro do portal.
-- A Gestão vê as mensagens dos grupos ligados (das empresas e as que saíram do número da Wise), envia mensagens, cria
-- grupos (só com o link de convite, sem adicionar ninguém: menos risco de bloqueio do número) e troca a foto do grupo.
-- Nada sai direto do portal para o WhatsApp: o pedido entra na fila whatsapp_envios e o robô, no computador da Wise,
-- busca a fila, executa e conta o resultado. Cada envio tem limite por minuto e por dia.
-- Enquanto alguém está com Mensagens aberta, o robô fala com o portal a cada 3 segundos (modo rápido); fora disso, a cada 30.

-- 1. Mensagens: quem mandou, de que tipo e se saiu do número da Wise (e por quem, quando foi pelo portal)
alter table public.whatsapp_mensagens add column if not exists de_mim boolean not null default false;
alter table public.whatsapp_mensagens add column if not exists autor_numero text;
alter table public.whatsapp_mensagens add column if not exists tipo text not null default 'texto'
  check (tipo in ('texto', 'imagem', 'video', 'audio', 'documento', 'figurinha', 'outro'));
alter table public.whatsapp_mensagens add column if not exists enviada_por uuid references public.perfis(id) on delete set null;

-- 2. Grupos: foto atual (cópia guardada no portal), link de convite, descrição e quem criou pelo portal
alter table public.whatsapp_grupos add column if not exists foto_caminho text;
alter table public.whatsapp_grupos add column if not exists foto_ref text;
alter table public.whatsapp_grupos add column if not exists foto_em timestamptz;
alter table public.whatsapp_grupos add column if not exists convite text;
alter table public.whatsapp_grupos add column if not exists convite_em timestamptz;
alter table public.whatsapp_grupos add column if not exists descricao text;
alter table public.whatsapp_grupos add column if not exists criado_no_portal boolean not null default false;
alter table public.whatsapp_grupos add column if not exists criado_por uuid references public.perfis(id) on delete set null;

-- 3. Modo rápido do robô
alter table public.whatsapp_robo add column if not exists rapido_ate timestamptz;

-- 4. Fila do que o robô precisa fazer no WhatsApp
create table public.whatsapp_envios (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('mensagem', 'criar_grupo', 'convite', 'foto_grupo')),
  grupo_jid text references public.whatsapp_grupos(jid) on delete cascade,
  parceiro_id uuid references public.parceiros(id) on delete set null,
  texto text check (length(texto) <= 4000),
  dados jsonb not null default '{}'::jsonb,
  estado text not null default 'pendente' check (estado in ('pendente', 'enviando', 'feito', 'erro')),
  tentativa_em timestamptz,
  erro text,
  resultado jsonb,
  mensagem_id text,
  criado_por uuid references public.perfis(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  feito_em timestamptz
);
create index on public.whatsapp_envios (estado, created_at);
create index on public.whatsapp_envios (grupo_jid, created_at desc);
alter table public.whatsapp_envios enable row level security;
create policy we_ler on public.whatsapp_envios for select to authenticated using (public.is_parcerias());
revoke insert, update, delete on public.whatsapp_envios from authenticated;
grant select on public.whatsapp_envios to authenticated;

-- 5. Fotos: as atuais dos grupos (o robô manda) e as geradas no portal para trocar
insert into storage.buckets (id, name, public) values ('whatsapp', 'whatsapp', false) on conflict (id) do nothing;
create policy st_whats_ler on storage.objects for select to authenticated using (bucket_id = 'whatsapp' and public.is_parcerias());
create policy st_whats_gerar on storage.objects for insert to authenticated
  with check (bucket_id = 'whatsapp' and public.is_parcerias() and name like 'geradas/%');

-- Limite comum: quantos pedidos de um tipo nos últimos minutos
create or replace function public._whatsapp_conta(p_tipo text, p_janela interval) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.whatsapp_envios where tipo = p_tipo and created_at > now() - p_janela and estado <> 'erro'
$$;
revoke execute on function public._whatsapp_conta(text, interval) from public, anon, authenticated;

create or replace function public._whatsapp_rapido() returns void
language sql security definer set search_path = public as $$
  update public.whatsapp_robo set rapido_ate = now() + interval '90 seconds' where id = 1
$$;
revoke execute on function public._whatsapp_rapido() from public, anon, authenticated;

-- Mensagens aberta: o robô entra no modo rápido por 90 segundos (a tela renova enquanto está aberta)
create or replace function public.whatsapp_portal_aberto() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão usa as mensagens.' using errcode = '42501'; end if;
  perform public._whatsapp_rapido();
end $$;

-- Enviar mensagem num grupo ligado. Limites: 20 por minuto e 300 por dia.
create or replace function public.whatsapp_enviar(p_jid text, p_texto text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_texto text := btrim(coalesce(p_texto, '')); v_id uuid; v_parceiro uuid;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão envia mensagens.' using errcode = '42501'; end if;
  if v_texto = '' then raise exception 'Escreva a mensagem.' using errcode = 'P0001'; end if;
  if length(v_texto) > 4000 then raise exception 'A mensagem passou de 4.000 caracteres.' using errcode = 'P0001'; end if;
  select parceiro_id into v_parceiro from public.whatsapp_grupos where jid = p_jid and ativo;
  if not found then raise exception 'Este grupo não está ligado no portal.' using errcode = 'P0001'; end if;
  if public._whatsapp_conta('mensagem', interval '1 minute') >= 20 then
    raise exception 'Muitas mensagens em seguida. Espere um minuto: é para o WhatsApp não bloquear o número.' using errcode = 'P0001';
  end if;
  if public._whatsapp_conta('mensagem', interval '1 day') >= 300 then
    raise exception 'O limite de 300 mensagens por dia pelo portal acabou. Amanhã libera de novo.' using errcode = 'P0001';
  end if;
  insert into public.whatsapp_envios (tipo, grupo_jid, parceiro_id, texto) values ('mensagem', p_jid, v_parceiro, v_texto) returning id into v_id;
  perform public._whatsapp_rapido();
  return v_id;
end $$;

-- Criar grupo: o robô cria com o número da Wise (e, se pedido, até 5 pessoas do time da Wise, que entram direto) e devolve
-- o link de convite; as empresas entram pelo link. Limite: 5 grupos por dia.
create or replace function public.whatsapp_criar_grupo(p_nome text, p_parceiro uuid, p_descricao text, p_foto_caminho text,
                                                      p_participantes text[] default '{}'::text[])
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_nome text := btrim(coalesce(p_nome, '')); v_id uuid;
  v_nums text[] := array(select distinct regexp_replace(n, '\D', '', 'g') from unnest(coalesce(p_participantes, '{}'::text[])) n
                          where regexp_replace(n, '\D', '', 'g') <> '');
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão cria grupos.' using errcode = '42501'; end if;
  if length(v_nome) < 3 or length(v_nome) > 100 then raise exception 'O nome do grupo precisa ter de 3 a 100 caracteres.' using errcode = 'P0001'; end if;
  if length(coalesce(p_descricao, '')) > 2000 then raise exception 'A descrição passou de 2.000 caracteres.' using errcode = 'P0001'; end if;
  if p_foto_caminho is not null and p_foto_caminho not like 'geradas/%' then raise exception 'Foto inválida.' using errcode = 'P0001'; end if;
  if cardinality(v_nums) > 5 then raise exception 'No máximo 5 pessoas do time entram direto; o resto entra pelo convite.' using errcode = 'P0001'; end if;
  if exists (select 1 from unnest(v_nums) n where length(n) not between 10 and 15) then
    raise exception 'Algum número está incompleto. Use DDI e DDD, por exemplo 5544999990000.' using errcode = 'P0001';
  end if;
  if public._whatsapp_conta('criar_grupo', interval '1 day') >= 5 then
    raise exception 'Já foram criados 5 grupos hoje. Para o WhatsApp não bloquear o número, amanhã libera de novo.' using errcode = 'P0001';
  end if;
  insert into public.whatsapp_envios (tipo, parceiro_id, dados)
  values ('criar_grupo', p_parceiro, jsonb_build_object('nome', v_nome, 'descricao', nullif(btrim(coalesce(p_descricao, '')), ''), 'foto_caminho', p_foto_caminho,
                                                     'participantes', to_jsonb(v_nums)))
  returning id into v_id;
  perform public._whatsapp_rapido();
  return v_id;
end $$;

-- Pedir o link de convite de um grupo ligado (o número da Wise precisa ser administrador do grupo)
create or replace function public.whatsapp_pedir_convite(p_jid text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão pede convites.' using errcode = '42501'; end if;
  if not exists (select 1 from public.whatsapp_grupos where jid = p_jid and ativo) then
    raise exception 'Este grupo não está ligado no portal.' using errcode = 'P0001';
  end if;
  select id into v_id from public.whatsapp_envios where tipo = 'convite' and grupo_jid = p_jid and estado in ('pendente', 'enviando');
  if v_id is null then
    insert into public.whatsapp_envios (tipo, grupo_jid) values ('convite', p_jid) returning id into v_id;
  end if;
  perform public._whatsapp_rapido();
  return v_id;
end $$;

-- Trocar a foto de um grupo ligado pela foto gerada no portal. Limite: 20 por dia.
create or replace function public.whatsapp_trocar_foto(p_jid text, p_foto_caminho text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão troca a foto.' using errcode = '42501'; end if;
  if coalesce(p_foto_caminho, '') not like 'geradas/%' then raise exception 'Foto inválida.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.whatsapp_grupos where jid = p_jid and ativo) then
    raise exception 'Este grupo não está ligado no portal.' using errcode = 'P0001';
  end if;
  if public._whatsapp_conta('foto_grupo', interval '1 day') >= 20 then
    raise exception 'O limite de 20 trocas de foto por dia acabou.' using errcode = 'P0001';
  end if;
  insert into public.whatsapp_envios (tipo, grupo_jid, dados) values ('foto_grupo', p_jid, jsonb_build_object('foto_caminho', p_foto_caminho))
  returning id into v_id;
  perform public._whatsapp_rapido();
  return v_id;
end $$;

revoke execute on function public.whatsapp_portal_aberto() from public, anon;
revoke execute on function public.whatsapp_enviar(text, text) from public, anon;
revoke execute on function public.whatsapp_criar_grupo(text, uuid, text, text, text[]) from public, anon;
revoke execute on function public.whatsapp_pedir_convite(text) from public, anon;
revoke execute on function public.whatsapp_trocar_foto(text, text) from public, anon;
grant execute on function public.whatsapp_portal_aberto() to authenticated;
grant execute on function public.whatsapp_enviar(text, text) to authenticated;
grant execute on function public.whatsapp_criar_grupo(text, uuid, text, text, text[]) to authenticated;
grant execute on function public.whatsapp_pedir_convite(text) to authenticated;
grant execute on function public.whatsapp_trocar_foto(text, text) to authenticated;

-- 6. Do lado do robô (só a função whatsapp-robo chama, com a chave do servidor)

-- Pega os próximos pedidos e marca como "enviando". Pedido que ficou "enviando" mais de 3 minutos vira erro, e não é
-- reenviado: melhor avisar do que correr o risco de mandar a mesma mensagem duas vezes.
create or replace function public.whatsapp_pegar_envios(p_limite int default 5) returns setof public.whatsapp_envios
language plpgsql security definer set search_path = public as $$
begin
  update public.whatsapp_envios set estado = 'erro', erro = 'O robô não confirmou. Confira no WhatsApp antes de tentar de novo.'
   where estado = 'enviando' and tentativa_em < now() - interval '3 minutes';
  return query
  update public.whatsapp_envios e set estado = 'enviando', tentativa_em = now()
   where e.id in (select id from public.whatsapp_envios where estado = 'pendente' order by created_at limit greatest(1, least(p_limite, 20))
                  for update skip locked)
  returning e.*;
end $$;
revoke execute on function public.whatsapp_pegar_envios(int) from public, anon, authenticated;

-- O robô conta como foi. Grupo criado entra ligado, com o link de convite.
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
    update public.whatsapp_mensagens set enviada_por = e.criado_por where id = p_mensagem_id and enviada_por is null;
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

-- Mensagem que chega depois do resultado do envio: já entra com quem mandou pelo portal
create or replace function public.trg_whatsapp_mensagem_autor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.de_mim and new.enviada_por is null then
    select criado_por into new.enviada_por from public.whatsapp_envios where mensagem_id = new.id and tipo = 'mensagem' limit 1;
  end if;
  return new;
end $$;
create trigger t_whatsapp_mensagem_autor before insert on public.whatsapp_mensagens
  for each row execute function public.trg_whatsapp_mensagem_autor();

-- 7. Lista da tela Mensagens: grupos ligados com a última mensagem, do mais recente para o mais antigo
create or replace function public.mensageria_grupos() returns table (
  jid text, nome text, participantes int, parceiro_id uuid, empresa text, foto_caminho text, foto_em timestamptz, convite text, criado_no_portal boolean,
  ultima_texto text, ultima_autor text, ultima_de_mim boolean, ultima_em timestamptz, mensagens_hoje int
) language sql stable security definer set search_path = public as $$
  select g.jid, g.nome, g.participantes, g.parceiro_id, p.nome_fantasia, g.foto_caminho, g.foto_em, g.convite, g.criado_no_portal,
         u.texto, u.autor, u.de_mim, u.enviada_em,
         (select count(*)::int from public.whatsapp_mensagens m where m.grupo_jid = g.jid and m.enviada_em >= date_trunc('day', now()))
    from public.whatsapp_grupos g
    left join public.parceiros p on p.id = g.parceiro_id
    left join lateral (select m.texto, m.autor, m.de_mim, m.enviada_em from public.whatsapp_mensagens m
                        where m.grupo_jid = g.jid order by m.enviada_em desc limit 1) u on true
   where public.is_parcerias() and g.ativo
   order by coalesce(u.enviada_em, g.ativado_em, g.visto_em) desc
$$;
revoke execute on function public.mensageria_grupos() from public, anon;
grant execute on function public.mensageria_grupos() to authenticated;
