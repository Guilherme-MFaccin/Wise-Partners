-- Migração 54 (04/12/2026): mensagens anteriores nos grupos ligados.
-- O WhatsApp só entrega o histórico ao aparelho conectado de dois jeitos: (1) quando o aparelho é conectado (lendo o código
-- QR), com as conversas recentes de todos os grupos; (2) a pedido, as mensagens antes de uma mensagem que o aparelho já tem.
-- Daí os dois pedidos novos da fila:
--   historico:  busca no celular as 50 mensagens anteriores à mais antiga que o portal tem do grupo
--   reconectar: o robô desconecta o aparelho "Wise Partners"; a Gestão lê o código QR novo e o celular manda o histórico recente
-- O portal guarda até 120 dias (a limpeza diária já apaga o que passa disso). Mensagem anterior a quando o grupo foi ligado
-- não entra na leitura da IA, que só lê depois de lido_ate.

alter table public.whatsapp_envios drop constraint if exists whatsapp_envios_tipo_check;
alter table public.whatsapp_envios add constraint whatsapp_envios_tipo_check
  check (tipo in ('mensagem', 'criar_grupo', 'convite', 'foto_grupo', 'historico', 'reconectar'));

-- Buscar mensagens anteriores de um grupo ligado. Precisa de ao menos uma mensagem do grupo no portal, que serve de ponto de partida.
create or replace function public.whatsapp_pedir_historico(p_jid text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; m record;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão busca mensagens anteriores.' using errcode = '42501'; end if;
  if not exists (select 1 from public.whatsapp_grupos where jid = p_jid and ativo) then
    raise exception 'Este grupo não está ligado no portal.' using errcode = 'P0001';
  end if;
  select id, de_mim, enviada_em into m from public.whatsapp_mensagens
   where grupo_jid = p_jid and position(':' in id) > 0 order by enviada_em, id limit 1;
  if not found then
    raise exception 'Ainda não há mensagem deste grupo no portal para servir de ponto de partida. Use Reconectar para trazer o histórico.' using errcode = 'P0001';
  end if;
  select id into v_id from public.whatsapp_envios where tipo = 'historico' and grupo_jid = p_jid and estado in ('pendente', 'enviando') limit 1;
  if found then return v_id; end if;
  if public._whatsapp_conta('historico', interval '1 day') >= 60 then
    raise exception 'Muitos pedidos de histórico hoje. Amanhã libera de novo.' using errcode = 'P0001';
  end if;
  insert into public.whatsapp_envios (tipo, grupo_jid, dados)
  values ('historico', p_jid, jsonb_build_object('id', split_part(m.id, ':', 2), 'de_mim', m.de_mim,
                                                 'ts', (extract(epoch from m.enviada_em) * 1000)::bigint, 'quantas', 50))
  returning id into v_id;
  perform public._whatsapp_rapido();
  return v_id;
end $$;
revoke execute on function public.whatsapp_pedir_historico(text) from public, anon;
grant execute on function public.whatsapp_pedir_historico(text) to authenticated;

-- Reconectar para trazer o histórico recente de todos os grupos (exige ler o código QR de novo)
create or replace function public.whatsapp_reconectar() returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão reconecta o WhatsApp.' using errcode = '42501'; end if;
  select id into v_id from public.whatsapp_envios where tipo = 'reconectar' and estado in ('pendente', 'enviando') limit 1;
  if found then return v_id; end if;
  if public._whatsapp_conta('reconectar', interval '1 day') >= 3 then
    raise exception 'O WhatsApp já foi reconectado 3 vezes hoje. Para não chamar a atenção do WhatsApp, amanhã libera de novo.' using errcode = 'P0001';
  end if;
  insert into public.whatsapp_envios (tipo) values ('reconectar') returning id into v_id;
  perform public._whatsapp_rapido();
  return v_id;
end $$;
revoke execute on function public.whatsapp_reconectar() from public, anon;
grant execute on function public.whatsapp_reconectar() to authenticated;
