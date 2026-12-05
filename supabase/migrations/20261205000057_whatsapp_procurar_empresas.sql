-- Migração 57 (05/12/2026): conversas de WhatsApp como contexto das empresas e mensageria por empresa.
-- 1. procurar: a Gestão procura no celular da Wise (pelo robô) uma conversa que o portal ainda não tem, pelo nome salvo no
--    celular ou pelo número. Só o termo pesquisado sai do portal; o robô devolve nome, número e quantas mensagens guarda no
--    computador, sem o conteúdo. Ao ligar a conversa encontrada a uma empresa, o robô manda as mensagens que guardava.
-- 2. whatsapp_ligar_encontrada: liga a uma empresa uma conversa que o portal ainda não guardava (cria a conversa e liga).
-- 3. whatsapp_vincular: a conversa particular ligada pela primeira vez a uma empresa passa a ser lida inteira pela IA (antes,
--    só o que chegava depois de ligar). Assim a conversa que estava na triagem vira contexto da empresa.
-- 4. mensageria_empresas: as empresas com os contatos (e o número de cada um), para a Mensagens abrir pela empresa e escolher
--    o grupo ou a conversa particular com o responsável.

-- ---------------------------------------------------------------------------
-- 1. Procurar no celular
-- ---------------------------------------------------------------------------
alter table public.whatsapp_envios drop constraint if exists whatsapp_envios_tipo_check;
alter table public.whatsapp_envios add constraint whatsapp_envios_tipo_check
  check (tipo in ('mensagem', 'criar_grupo', 'convite', 'foto_grupo', 'historico', 'reconectar', 'procurar'));

create or replace function public.whatsapp_procurar(p_termo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_termo text := btrim(regexp_replace(coalesce(p_termo, ''), '\s+', ' ', 'g'));
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão procura conversas no celular.' using errcode = '42501'; end if;
  if length(v_termo) < 3 then raise exception 'Escreva ao menos 3 letras ou números.' using errcode = 'P0001'; end if;
  if length(v_termo) > 80 then raise exception 'Busca longa demais.' using errcode = 'P0001'; end if;
  if public._whatsapp_conta('procurar', interval '1 hour') >= 60 then
    raise exception 'Muitas buscas na última hora. Espere um pouco.' using errcode = 'P0001';
  end if;
  insert into public.whatsapp_envios (tipo, texto, dados) values ('procurar', v_termo, jsonb_build_object('termo', v_termo))
  returning id into v_id;
  perform public._whatsapp_rapido();
  return v_id;
end $$;
revoke execute on function public.whatsapp_procurar(text) from public, anon;
grant execute on function public.whatsapp_procurar(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Ligar: a conversa particular ligada pela primeira vez é lida inteira pela IA
-- ---------------------------------------------------------------------------
create or replace function public.whatsapp_vincular(p_jid text, p_parceiro uuid, p_contato uuid default null,
                                                   p_novo_contato text default null, p_cargo text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare g public.whatsapp_grupos; v_contato uuid := p_contato; v_nome text := nullif(btrim(coalesce(p_novo_contato, '')), '');
        v_primeira boolean;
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
  -- Conversa particular que ainda não era de empresa nenhuma (triagem, possível parceiro, encontrada no celular): a IA lê
  -- tudo o que o portal já guarda dela, não só o que vier depois
  v_primeira := g.tipo = 'pessoa' and g.parceiro_id is null and p_parceiro is not null;
  update public.whatsapp_grupos
     set parceiro_id = p_parceiro,
         contato_id = case when tipo = 'pessoa' then coalesce(v_contato, contato_id) else contato_id end,
         situacao = case when p_parceiro is not null or v_contato is not null then null else situacao end,
         situacao_em = now(), situacao_por = auth.uid(),
         nome = case when tipo = 'pessoa' and v_contato is not null then coalesce((select nome from public.contatos where id = v_contato), nome) else nome end,
         ativo = true
   where jid = p_jid;
  -- Depois de ligada (o gatilho de ligar marca lido_ate = agora), a primeira vez volta a ler do começo
  if v_primeira then update public.whatsapp_grupos set lido_ate = null where jid = p_jid; end if;
end $$;
revoke execute on function public.whatsapp_vincular(text, uuid, uuid, text, text) from public, anon;
grant execute on function public.whatsapp_vincular(text, uuid, uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Ligar uma conversa encontrada no celular (o portal ainda não a guardava)
-- ---------------------------------------------------------------------------
create or replace function public.whatsapp_ligar_encontrada(p_jid text, p_nome text, p_numero text, p_parceiro uuid,
                                                           p_contato uuid default null, p_novo_contato text default null,
                                                           p_cargo text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare v_numero text := nullif(regexp_replace(coalesce(p_numero, ''), '\D', '', 'g'), '');
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão liga conversas.' using errcode = '42501'; end if;
  if p_jid is null or p_jid !~ '^[0-9]{5,20}(-[0-9]+)?@(g\.us|s\.whatsapp\.net|lid)$' then
    raise exception 'Conversa inválida.' using errcode = 'P0001';
  end if;
  if p_parceiro is null then raise exception 'Escolha a empresa.' using errcode = 'P0001'; end if;
  insert into public.whatsapp_grupos as g (jid, tipo, nome, numero, ativo, ativado_em, lido_ate, visto_em, participantes)
  values (p_jid, case when p_jid like '%@g.us' then 'grupo' else 'pessoa' end,
          left(coalesce(nullif(btrim(coalesce(p_nome, '')), ''), '+' || v_numero, 'Contato'), 200),
          case when p_jid like '%@g.us' then null else left(v_numero, 20) end, false, null, null, now(),
          case when p_jid like '%@g.us' then null else 2 end)
  on conflict (jid) do update set numero = coalesce(g.numero, excluded.numero),
    situacao = case when g.situacao = 'pessoal' then null else g.situacao end;
  perform public.whatsapp_vincular(p_jid, p_parceiro, p_contato, p_novo_contato, p_cargo);
end $$;
revoke execute on function public.whatsapp_ligar_encontrada(text, text, text, uuid, uuid, text, text) from public, anon;
grant execute on function public.whatsapp_ligar_encontrada(text, text, text, uuid, uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Mensagens por empresa: as empresas, com os contatos e a conversa particular de cada um
-- ---------------------------------------------------------------------------
create or replace function public.mensageria_empresas() returns table (
  parceiro_id uuid, nome text, etapa text, contatos jsonb
) language sql stable security definer set search_path = public as $$
  select p.id, p.nome_fantasia, p.etapa,
         coalesce((select jsonb_agg(jsonb_build_object(
                     'id', c.id, 'nome', c.nome, 'cargo', c.cargo, 'principal', pc.principal, 'papeis', pc.papeis,
                     'numero', public._numero_chave(coalesce(nullif(c.whatsapp, ''), c.telefone)),
                     'jid', (select g.jid from public.whatsapp_grupos g
                              where g.tipo = 'pessoa' and g.parceiro_id = p.id and g.situacao is distinct from 'pessoal'
                                and (g.contato_id = c.id or public._numero_chave(g.numero) = public._numero_chave(coalesce(nullif(c.whatsapp, ''), c.telefone)))
                              order by (g.contato_id = c.id) desc limit 1))
                     order by pc.principal desc, ('responsavel_parceria' = any(pc.papeis)) desc, c.nome)
                     from public.parceiro_contatos pc join public.contatos c on c.id = pc.contato_id
                    where pc.parceiro_id = p.id), '[]'::jsonb)
    from public.parceiros p
   where public.is_parcerias() and not p.demonstracao
     and p.etapa not in ('nao_elegivel', 'sem_interesse', 'parceria_encerrada')
   order by p.nome_fantasia
$$;
revoke execute on function public.mensageria_empresas() from public, anon;
grant execute on function public.mensageria_empresas() to authenticated;
