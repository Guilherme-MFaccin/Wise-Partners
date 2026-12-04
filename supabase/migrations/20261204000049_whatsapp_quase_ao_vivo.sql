-- Migração 49 (04/12/2026): leitura do WhatsApp quase ao vivo, no lugar da leitura diária.
-- A rotina roda a cada 10 minutos e lê o grupo cuja conversa parou há 15 minutos (ou que juntou 40 mensagens novas).
-- Enquanto a Gestão não confere, o grupo tem uma leitura pendente só: as mensagens novas entram nela e ela é relida inteira.

-- A leitura pendente do grupo guarda de quando é a primeira mensagem da conversa (desde) e usa o jid do grupo como id externo
alter table public.leituras_ia add column if not exists desde timestamptz;

-- Só pode haver uma leitura pendente por id externo. Depois de gravada ou descartada, o mesmo id volta a valer para a próxima
-- conversa do grupo. A Read AI confere no código se a reunião já entrou antes, em qualquer estado.
drop index if exists public.leituras_ia_externo;
create unique index leituras_ia_externo_pendente on public.leituras_ia (origem, externo_id) where externo_id is not null and estado = 'pendente';
create index if not exists leituras_ia_externo on public.leituras_ia (origem, externo_id) where externo_id is not null;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron indisponível: leitura do WhatsApp não reagendada.';
    return;
  end if;
  perform cron.schedule('wise-whatsapp-ler', '*/10 * * * *', 'select public.chamar_rotina(''whatsapp-ler'')');
end $$;
