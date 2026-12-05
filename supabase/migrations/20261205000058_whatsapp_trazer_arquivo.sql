-- Migração 58 (05/12/2026): tentar de novo o arquivo que o robô não conseguiu trazer (áudio, foto, vídeo, documento).
-- O portal pede ao celular, pelo robô, as mensagens logo antes da seguinte à do arquivo. Elas chegam de novo como histórico,
-- e o robô baixa outra vez os arquivos que ainda não estão no portal (o celular reenvia ao WhatsApp o arquivo que expirou).
-- Nenhuma mensagem é enviada a ninguém: é só um pedido do robô ao celular da Wise.

create or replace function public.whatsapp_trazer_arquivo(p_id text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; m record; a record;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão pede arquivos de novo.' using errcode = '42501'; end if;
  select id, grupo_jid, enviada_em, midia_estado into m from public.whatsapp_mensagens where id = p_id;
  if not found then raise exception 'Mensagem não encontrada.' using errcode = 'P0001'; end if;
  if m.midia_estado is distinct from 'falhou' then
    raise exception 'Este arquivo não precisa ser pedido de novo.' using errcode = 'P0001';
  end if;
  -- Ponto de partida: a primeira mensagem depois da do arquivo (o celular manda as anteriores a ela)
  select id, de_mim, enviada_em into a from public.whatsapp_mensagens
   where grupo_jid = m.grupo_jid and position(':' in id) > 0 and (enviada_em, id) > (m.enviada_em, m.id)
   order by enviada_em, id limit 1;
  if not found then
    raise exception 'Ainda não há mensagem depois desta na conversa. Peça de novo quando chegar a próxima.' using errcode = 'P0001';
  end if;
  select id into v_id from public.whatsapp_envios
   where tipo = 'historico' and grupo_jid = m.grupo_jid and estado in ('pendente', 'enviando') limit 1;
  if found then return v_id; end if;
  if public._whatsapp_conta('historico', interval '1 day') >= 60 then
    raise exception 'Muitos pedidos ao celular hoje. Amanhã libera de novo.' using errcode = 'P0001';
  end if;
  insert into public.whatsapp_envios (tipo, grupo_jid, dados)
  values ('historico', m.grupo_jid, jsonb_build_object('id', split_part(a.id, ':', 2), 'de_mim', a.de_mim,
                                                       'ts', (extract(epoch from a.enviada_em) * 1000)::bigint, 'quantas', 50,
                                                       'arquivo', m.id))
  returning id into v_id;
  perform public._whatsapp_rapido();
  return v_id;
end $$;
revoke execute on function public.whatsapp_trazer_arquivo(text) from public, anon;
grant execute on function public.whatsapp_trazer_arquivo(text) to authenticated;
