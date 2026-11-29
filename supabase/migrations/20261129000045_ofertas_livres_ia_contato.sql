-- Migração 45 (29/11/2026): ajustes pedidos pelo patrocinador.
-- 1. A empresa publica a oferta especial na própria página, sem passar pela Wise (Ofertas e pedidos saiu do menu da Wise).
-- 2. O aviso de contato pela comunidade leva à ficha da empresa (a tela de pedidos da Wise saiu).
-- 3. A aprovação do Diretor saiu do funil: a negociação vai para fechamento e onboarding sem esse passo.
-- 4. Leitura de arquivos de contato pela IA: registro de cada leitura (seção 4).

-- ---------------------------------------------------------------------------
-- 1. Ofertas sem validação
-- ---------------------------------------------------------------------------
create or replace function public.trg_oferta_hub() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if public.is_parcerias() then
    if new.estado in ('publicada', 'recusada') and (tg_op = 'INSERT' or old.estado is distinct from new.estado) then
      new.validada_por := auth.uid(); new.validada_em := now();
    end if;
    return new;
  end if;
  -- A própria empresa publica, pausa e retoma. Só a Wise tira uma oferta do ar com motivo (recusada).
  if new.estado = 'recusada' and (tg_op = 'INSERT' or old.estado is distinct from new.estado) then
    raise exception 'Só a Wise tira uma oferta do ar.' using errcode = '42501';
  end if;
  if new.estado = 'em_validacao' then new.estado := 'publicada'; end if;
  if new.estado = 'publicada' and (tg_op = 'INSERT' or old.estado is distinct from new.estado) then
    new.validada_em := now(); new.validada_por := null; new.motivo_recusa := null;
  end if;
  return new;
end $$;

update public.ofertas_hub set estado = 'publicada', validada_em = coalesce(validada_em, now()) where estado = 'em_validacao';

-- ---------------------------------------------------------------------------
-- 2. Contato pela comunidade: o aviso ao responsável abre a ficha da empresa
-- ---------------------------------------------------------------------------
create or replace function public.pedir_contato_comunidade(p_parceiro uuid, p_mensagem text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  p public.parceiros;
  v_eu uuid := public.parceiro_atual();
  v_nome text;
  v_prot text;
begin
  if v_eu is null then raise exception 'Entre com o acesso da sua empresa para falar com o parceiro.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = p_parceiro;
  if p.id is null or not public.na_comunidade(p) then raise exception 'Este parceiro não está mais na comunidade.' using errcode = 'P0001'; end if;
  if p.id = v_eu then raise exception 'Esta página é da sua própria empresa.' using errcode = 'P0001'; end if;
  if length(coalesce(p_mensagem, '')) > 1000 then raise exception 'A mensagem passa de 1.000 caracteres.' using errcode = 'P0001'; end if;
  p_mensagem := regexp_replace(coalesce(p_mensagem, ''), '[' || chr(8212) || chr(8211) || ']', ',', 'g');
  if exists (select 1 from public.pedidos_hub where ofertante_id = p.id and solicitante_id = v_eu and oferta_id is null
              and created_at > now() - interval '1 day') then
    raise exception 'Sua empresa já falou com este parceiro hoje. Ele vai responder pelo contato que vocês deixaram.' using errcode = 'P0001';
  end if;
  select nome_fantasia into v_nome from public.parceiros where id = v_eu;
  insert into public.pedidos_hub (oferta_id, ofertante_id, solicitante_id, ofertante_nome, solicitante_nome, titulo_oferta, condicao, mensagem)
  values (null, p.id, v_eu, p.nome_fantasia, v_nome, 'Contato pela página na comunidade', '', nullif(btrim(p_mensagem), ''))
  returning protocolo into v_prot;
  perform public.notificar_parceiro(p.id, 'pedido_hub', 'Uma empresa quer falar com vocês',
    format('%s pediu contato pela sua página na comunidade (protocolo %s). Os dados estão em Comunidade, Pedidos.', v_nome, v_prot), '/parceiro/pedidos');
  perform public.notificar_responsavel(p.id, 'pedido_hub', 'Contato pela comunidade',
    format('%s pediu contato com %s pela comunidade (protocolo %s).', v_nome, p.nome_fantasia, v_prot), '/app/parceiros/' || p.id);
  return v_prot;
end $$;
revoke execute on function public.pedir_contato_comunidade(uuid, text) from public, anon;
grant execute on function public.pedir_contato_comunidade(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Sem aprovação do Diretor: a função passa a responder sempre que sim. Assim o funil deixa de travar em fechamento e
--    onboarding, a tarefa "Aprovar a assinatura" some sozinha na próxima sincronização e as aprovações já registradas ficam no histórico.
-- ---------------------------------------------------------------------------
create or replace function public.tem_aprovacao_assinatura(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select true
$$;

-- ---------------------------------------------------------------------------
-- 4. Leitura de arquivos de contato pela IA (transcrição do Meet em PDF, e-mail, print, documento).
--    A Edge Function ler-contato lê o arquivo e propõe: resumo, próximo passo, tarefas novas, tarefas que a conversa resolveu e
--    a etapa. A pessoa confere e confirma; registrar_contato_lido grava tudo de uma vez.
-- ---------------------------------------------------------------------------
create table public.leituras_ia (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid references public.parceiros(id) on delete set null,
  autor_id uuid references public.perfis(id) on delete set null,
  arquivo_nome text,
  modelo text,
  tokens_entrada int,
  tokens_saida int,
  resultado jsonb,
  ponto_id uuid references public.pontos_contato(id) on delete set null,
  aplicada_em timestamptz,
  created_at timestamptz not null default now()
);
create index on public.leituras_ia (parceiro_id, created_at desc);
alter table public.leituras_ia enable row level security;
create policy leitura_ia_ler on public.leituras_ia for select to authenticated using (public.is_parcerias() or autor_id = auth.uid());
create policy leitura_ia_aplicar on public.leituras_ia for update to authenticated
  using (autor_id = auth.uid()) with check (autor_id = auth.uid());
grant select, update on public.leituras_ia to authenticated;

-- Grava o contato lido pela IA e o que a pessoa confirmou. Roda com o acesso de quem chamou (as regras das tabelas valem).
-- p_passo: {descricao, data, responsavel_id}; p_tarefas: [{titulo, prazo, responsavel_id}]; p_concluir: tarefas abertas do parceiro
-- que a conversa resolveu; p_etapa: etapa nova do funil (se a regra da etapa não deixar, o contato é gravado assim mesmo e volta o aviso).
create or replace function public.registrar_contato_lido(
  p_parceiro uuid, p_tipo text, p_data timestamptz, p_participantes text, p_texto text, p_resumo jsonb, p_anexos jsonb,
  p_passo jsonb default null, p_tarefas jsonb default '[]', p_concluir uuid[] default '{}', p_etapa text default null, p_leitura uuid default null
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_ponto uuid;
  v_aviso text;
  v_t jsonb;
  v_sem text := '[' || chr(8212) || chr(8211) || ']';
  v_etapa_atual text;
  n_tarefas int := 0;
  n_concluidas int := 0;
begin
  if not (public.is_parcerias() or public.is_consultor()) then
    raise exception 'Seu acesso não registra contatos.' using errcode = '42501';
  end if;
  insert into public.pontos_contato (parceiro_id, tipo, data, participantes, texto, resumo, anexos, autor_id)
  values (p_parceiro, coalesce(p_tipo, 'outro'), coalesce(p_data, now()), nullif(btrim(p_participantes), ''),
          nullif(btrim(regexp_replace(coalesce(p_texto, ''), v_sem, ',', 'g')), ''), p_resumo, coalesce(p_anexos, '[]'), auth.uid())
  returning id into v_ponto;

  if p_passo is not null and nullif(btrim(p_passo->>'descricao'), '') is not null and (p_passo->>'data') is not null then
    insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id)
    values (p_parceiro, left(regexp_replace(btrim(p_passo->>'descricao'), v_sem, ',', 'g'), 300), (p_passo->>'data')::date,
            nullif(p_passo->>'responsavel_id', '')::uuid);
  end if;

  for v_t in select * from jsonb_array_elements(coalesce(p_tarefas, '[]')) loop
    continue when nullif(btrim(v_t->>'titulo'), '') is null;
    insert into public.tarefas (titulo, status, prioridade, responsavel_id, parceiro_id, origem, tipo, grupo, link, prazo)
    values (left(regexp_replace(btrim(v_t->>'titulo'), v_sem, ',', 'g'), 200), 'a_fazer', 'normal', nullif(v_t->>'responsavel_id', '')::uuid,
            p_parceiro, 'manual', 'contato_lido', 'acompanhar', '/app/parceiros/' || p_parceiro || '?aba=conversas', nullif(v_t->>'prazo', '')::date);
    n_tarefas := n_tarefas + 1;
  end loop;

  if coalesce(array_length(p_concluir, 1), 0) > 0 then
    update public.tarefas set status = 'feito'
     where id = any(p_concluir) and parceiro_id = p_parceiro and status not in ('feito', 'cancelada');
    get diagnostics n_concluidas = row_count;
  end if;

  if p_etapa is not null then
    select etapa into v_etapa_atual from public.parceiros where id = p_parceiro;
    if p_etapa is distinct from v_etapa_atual then
      begin
        update public.parceiros set etapa = p_etapa where id = p_parceiro;
      exception when others then
        v_aviso := 'O contato foi registrado, mas a etapa não mudou: ' || sqlerrm;
      end;
    end if;
  end if;

  if p_leitura is not null then
    update public.leituras_ia set aplicada_em = now(), ponto_id = v_ponto, parceiro_id = p_parceiro where id = p_leitura;
  end if;
  return jsonb_build_object('ponto_id', v_ponto, 'tarefas_criadas', n_tarefas, 'tarefas_concluidas', n_concluidas, 'aviso', v_aviso);
end $$;
revoke execute on function public.registrar_contato_lido(uuid, text, timestamptz, text, text, jsonb, jsonb, jsonb, jsonb, uuid[], text, uuid) from public, anon;
grant execute on function public.registrar_contato_lido(uuid, text, timestamptz, text, text, jsonb, jsonb, jsonb, jsonb, uuid[], text, uuid) to authenticated;
