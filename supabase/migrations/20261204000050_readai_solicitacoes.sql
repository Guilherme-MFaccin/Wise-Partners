-- Migração 50 (04/12/2026): toda reunião da Read AI aparece no portal.
-- A que o portal reconhece como do programa continua indo direto para "Para conferir", já lida pela IA.
-- As outras entram como solicitação: sem leitura da IA, só para a Gestão aceitar (conferir e salvar) ou recusar.
-- Recusar apaga a transcrição. Solicitação sem decisão por 30 dias é apagada sozinha.

alter table public.leituras_ia drop constraint if exists leituras_ia_estado_check;
alter table public.leituras_ia add constraint leituras_ia_estado_check
  check (estado in ('rascunho', 'solicitacao', 'pendente', 'aplicada', 'descartada'));

-- Recusada ou descartada: o texto da conversa e a leitura saem; ficam só o título e a data, para não chegar de novo
create or replace function public.trg_leitura_estado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.aplicada_em is not null and old.aplicada_em is null then new.estado := 'aplicada'; end if;
  if tg_op = 'UPDATE' and new.estado = 'descartada' and old.estado <> 'descartada' then
    new.descartada_em := now();
    new.texto := null;
    new.resultado := null;
  end if;
  return new;
end $$;

-- A lista da tela Conversas passa a trazer as solicitações também (com o estado para separar)
drop function if exists public.conversas_pendentes();
create function public.conversas_pendentes() returns table (
  id uuid, origem text, estado text, titulo text, ocorrida_em timestamptz, created_at timestamptz, parceiro_id uuid, empresa text,
  resultado jsonb, texto text
) language sql stable security definer set search_path = public as $$
  select l.id, l.origem, l.estado, l.titulo, l.ocorrida_em, l.created_at, l.parceiro_id, p.nome_fantasia, l.resultado, l.texto
    from public.leituras_ia l left join public.parceiros p on p.id = l.parceiro_id
   where public.is_parcerias() and l.estado in ('pendente', 'solicitacao')
   order by coalesce(l.ocorrida_em, l.created_at) desc
$$;
revoke execute on function public.conversas_pendentes() from public, anon;
grant execute on function public.conversas_pendentes() to authenticated;

-- Solicitações esquecidas por 30 dias saem com a transcrição
create or replace function public.limpar_solicitacoes_antigas() returns int
language sql security definer set search_path = public as $$
  with d as (update public.leituras_ia set estado = 'descartada'
              where estado = 'solicitacao' and created_at < now() - interval '30 days' returning 1)
  select count(*)::int from d
$$;
revoke execute on function public.limpar_solicitacoes_antigas() from public, anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron indisponível: limpeza das solicitações não agendada.';
    return;
  end if;
  perform cron.schedule('wise-solicitacoes-limpar', '20 7 * * *', 'select public.limpar_solicitacoes_antigas()');
end $$;
