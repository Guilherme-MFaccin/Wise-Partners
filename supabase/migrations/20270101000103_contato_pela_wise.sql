-- Comunidade: ninguém mais fala direto com a empresa (pedido do patrocinador, 26/12/2026).
-- Quem se interessa por uma empresa da Comunidade fala com o gerente de parcerias que atende a própria conta. O cliente da Wise fala
-- também com o consultor dele. O interesse fica registrado e avisa quem vai conduzir o pedido de proposta, não a empresa.

alter table public.pedidos_hub add column if not exists pela_wise boolean not null default false;
comment on column public.pedidos_hub.pela_wise is 'Interesse conduzido pela Wise: a empresa procurada não vê o registro nem o contato de quem pediu';

-- A empresa procurada só vê os pedidos de antes desta regra, que foram feitos direto a ela
drop policy if exists ph_ler on public.pedidos_hub;
create policy ph_ler on public.pedidos_hub for select to authenticated
  using (public.is_interno() or solicitante_id = public.parceiro_atual() or (ofertante_id = public.parceiro_atual() and not pela_wise));

create or replace function public.contato_do_pedido(p_pedido uuid)
returns table(nome text, email text, telefone text, empresa text) language sql stable security definer set search_path = public as $$
  select pf.nome, pf.email, pf.telefone, s.nome_fantasia
    from public.pedidos_hub ph join public.parceiros s on s.id = ph.solicitante_id left join public.perfis pf on pf.id = ph.solicitante_perfil_id
   where ph.id = p_pedido and (public.is_interno() or (ph.ofertante_id = public.parceiro_atual() and not ph.pela_wise))
$$;

create or replace function public.marcar_pedido(p_pedido uuid, p_resultado text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_resultado not in ('enviado', 'fechado', 'nao_avancou') then raise exception 'Resultado inválido.' using errcode = 'P0001'; end if;
  update public.pedidos_hub set resultado = p_resultado, resultado_em = case when p_resultado = 'enviado' then null else now() end
   where id = p_pedido and ((ofertante_id = public.parceiro_atual() and not pela_wise) or public.is_parcerias());
  if not found then raise exception 'Sem permissão.' using errcode = '42501'; end if;
end $$;

-- ---------- Quem atende a empresa ----------
create or replace function public._cartao_da_pessoa(f public.perfis) returns jsonb language sql stable set search_path = public as $$
  select case when f.id is not null then
    jsonb_build_object('nome', f.nome, 'email', f.email, 'telefone', nullif(public.somente_digitos(f.telefone), ''), 'foto', f.foto_caminho) end
$$;

-- O gerente de parcerias da empresa. Sem um definido, quem hoje cuida de mais parcerias: ninguém fica sem ter com quem falar.
create or replace function public._gerente_de(p_parceiro uuid) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select f.id from public.parceiros p join public.perfis f on f.id = p.responsavel_id and f.ativo where p.id = p_parceiro),
    (select f.id from public.parceiros p join public.perfis f on f.id = p.responsavel_id and f.ativo and not f.demonstracao
      group by f.id order by count(*) desc, f.id limit 1))
$$;

create or replace function public._contato_wise(p_parceiro uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select public._cartao_da_pessoa(f)
    from public.perfis f
   where f.id = coalesce(
     (select x.id from public.parceiros p join public.perfis x on x.id in (p.responsavel_id, p.consultor_cliente_id) and x.ativo
       where p.id = p_parceiro order by (x.id = p.responsavel_id) desc nulls last limit 1),
     public._gerente_de(p_parceiro))
$$;

-- Os contatos da empresa que está no portal: o gerente de parcerias, sempre, e o consultor, quando ela é cliente da Wise
create or replace function public.meus_contatos_wise() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p public.parceiros;
begin
  select * into p from public.parceiros where id = public.parceiro_atual();
  if p.id is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'gerente', (select public._cartao_da_pessoa(f) from public.perfis f where f.id = public._gerente_de(p.id)),
    'consultor', case when p.cliente_grupo then (select public._cartao_da_pessoa(f) from public.perfis f where f.id = p.consultor_cliente_id and f.ativo) end);
end $$;

-- ---------- O interesse ----------
create or replace function public._avisar_interesse(p_eu uuid, p_com text, p_titulo text, p_mensagem text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_quem uuid;
  v_gerente uuid := public._gerente_de(p_eu);
begin
  if p_com = 'consultor' then
    select f.id into v_quem from public.parceiros p join public.perfis f on f.id = p.consultor_cliente_id and f.ativo where p.id = p_eu and p.cliente_grupo;
  end if;
  if v_quem is not null then perform public.notificar(v_quem, 'pedido_hub', p_titulo, p_mensagem, '/app/parceiros/' || p_eu); end if;
  -- O gerente de parcerias sabe de todo interesse, mesmo do que começou com o consultor
  if v_gerente is null then perform public.notificar_responsavel(p_eu, 'pedido_hub', p_titulo, p_mensagem, '/app/parceiros/' || p_eu);
  elsif v_gerente is distinct from v_quem then perform public.notificar(v_gerente, 'pedido_hub', p_titulo, p_mensagem, '/app/parceiros/' || p_eu); end if;
end $$;

drop function if exists public.pedir_contato_comunidade(uuid, text);
create function public.pedir_contato_comunidade(p_parceiro uuid, p_mensagem text default null, p_com text default 'gerente') returns text
language plpgsql security definer set search_path = public as $$
declare
  p public.parceiros;
  v_eu uuid := public.parceiro_atual();
  v_nome text;
  v_prot text;
begin
  if v_eu is null then raise exception 'Entre com o acesso da sua empresa para pedir uma proposta.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = p_parceiro;
  if p.id is null or not public.na_comunidade(p) then raise exception 'Este parceiro não está mais na comunidade.' using errcode = 'P0001'; end if;
  if p.id = v_eu then raise exception 'Esta página é da sua própria empresa.' using errcode = 'P0001'; end if;
  if length(coalesce(p_mensagem, '')) > 1000 then raise exception 'A mensagem passa de 1.000 caracteres.' using errcode = 'P0001'; end if;
  p_mensagem := regexp_replace(coalesce(p_mensagem, ''), '[' || chr(8212) || chr(8211) || ']', ',', 'g');
  -- Tocar no botão de novo no mesmo dia abre a conversa outra vez, sem registrar nem avisar de novo
  select protocolo into v_prot from public.pedidos_hub
   where ofertante_id = p.id and solicitante_id = v_eu and oferta_id is null and created_at > now() - interval '1 day' order by created_at desc limit 1;
  if v_prot is not null then return v_prot; end if;
  select nome_fantasia into v_nome from public.parceiros where id = v_eu;
  insert into public.pedidos_hub (oferta_id, ofertante_id, solicitante_id, ofertante_nome, solicitante_nome, titulo_oferta, condicao, mensagem, pela_wise)
  values (null, p.id, v_eu, p.nome_fantasia, v_nome, 'Interesse pela página na Comunidade', '', nullif(btrim(p_mensagem), ''), true)
  returning protocolo into v_prot;
  perform public._avisar_interesse(v_eu, p_com, 'Interesse em uma empresa da Comunidade',
    format('%s quer uma proposta da %s (protocolo %s). Fale com a empresa e abra o pedido no RFP.', v_nome, p.nome_fantasia, v_prot));
  return v_prot;
end $$;

drop function if exists public.pedir_condicao(uuid, text);
create function public.pedir_condicao(p_oferta uuid, p_mensagem text default null, p_com text default 'gerente') returns text
language plpgsql security definer set search_path = public as $$
declare
  o public.ofertas_hub;
  v_eu uuid := public.parceiro_atual();
  v_nome text;
  v_empresa text;
  v_prot text;
begin
  if v_eu is null or not public.pode_ver_catalogo(v_eu) then raise exception 'O catálogo é para clientes do grupo e parceiros Premium ou Elite.' using errcode = '42501'; end if;
  select * into o from public.ofertas_hub where id = p_oferta;
  if o.id is null or o.estado <> 'publicada' or (o.validade is not null and o.validade < public.hoje()) or not public.pode_ofertar(o.parceiro_id) then
    raise exception 'Esta oferta não está mais disponível.' using errcode = 'P0001';
  end if;
  if o.parceiro_id = v_eu then raise exception 'Esta oferta é da sua própria empresa.' using errcode = 'P0001'; end if;
  p_mensagem := regexp_replace(coalesce(p_mensagem, ''), '[' || chr(8212) || chr(8211) || ']', ',', 'g');
  select protocolo into v_prot from public.pedidos_hub
   where oferta_id = o.id and solicitante_id = v_eu and created_at > now() - interval '1 day' order by created_at desc limit 1;
  if v_prot is not null then return v_prot; end if;
  select nome_fantasia into v_nome from public.parceiros where id = v_eu;
  select nome_fantasia into v_empresa from public.parceiros where id = o.parceiro_id;
  insert into public.pedidos_hub (oferta_id, ofertante_id, solicitante_id, ofertante_nome, solicitante_nome, titulo_oferta, condicao, mensagem, pela_wise)
  values (o.id, o.parceiro_id, v_eu, v_empresa, v_nome, o.titulo, o.condicao, nullif(btrim(p_mensagem), ''), true)
  returning protocolo into v_prot;
  perform public._avisar_interesse(v_eu, p_com, 'Interesse em uma oferta da Comunidade',
    format('%s quer a oferta "%s", da %s (protocolo %s). Fale com a empresa e abra o pedido no RFP.', v_nome, o.titulo, v_empresa, v_prot));
  return v_prot;
end $$;

revoke all on function public._gerente_de(uuid), public._avisar_interesse(uuid, text, text, text), public._cartao_da_pessoa(public.perfis), public._contato_wise(uuid) from public, anon, authenticated;
revoke all on function public.meus_contatos_wise(), public.pedir_contato_comunidade(uuid, text, text), public.pedir_condicao(uuid, text, text) from public, anon;
grant execute on function public.meus_contatos_wise(), public.pedir_contato_comunidade(uuid, text, text), public.pedir_condicao(uuid, text, text) to authenticated;

-- ---------- Foto do perfil do WhatsApp na conta de cada pessoa ----------
-- O robô (1.6) pergunta de quem falta a foto e manda a do WhatsApp. Quem escolheu a própria foto em Minha conta fica com ela.
alter table public.perfis add column if not exists foto_whatsapp_ref text;
comment on column public.perfis.foto_whatsapp_ref is 'Qual foto do WhatsApp está na conta (o robô só manda de novo quando ela muda)';

-- O número da pessoa: o da conta, o do contato com o mesmo e-mail ou, nas conversas da empresa, o único número de quem tem o mesmo primeiro nome
create or replace function public.contas_para_foto() returns table(perfil_id uuid, numero text, ref text, foto_caminho text)
language sql stable security definer set search_path = public as $$
  with contas as (
    select f.id, f.parceiro_id, f.email, f.foto_whatsapp_ref, f.foto_caminho, lower(split_part(btrim(f.nome), ' ', 1)) primeiro, public.somente_digitos(f.telefone) tel
      from public.perfis f
     where f.ativo and f.papel = 'parceiro' and not f.demonstracao and f.parceiro_id is not null
       and (f.foto_caminho is null or f.foto_caminho not like 'perfis/' || f.id || '/%' or f.foto_caminho like 'perfis/' || f.id || '/whatsapp-%')
  ), achados as (
    select c.*, coalesce(nullif(c.tel, ''),
      (select nullif(public.somente_digitos(coalesce(k.whatsapp, k.telefone)), '') from public.contatos k join public.parceiro_contatos pc on pc.contato_id = k.id
        where pc.parceiro_id = c.parceiro_id and lower(k.email) = lower(c.email) and nullif(public.somente_digitos(coalesce(k.whatsapp, k.telefone)), '') is not null limit 1),
      (select min(m.autor_numero) from public.whatsapp_mensagens m join public.whatsapp_grupos g on g.jid = m.grupo_jid
        where g.parceiro_id = c.parceiro_id and not m.de_mim and m.autor_numero is not null and lower(split_part(btrim(m.autor), ' ', 1)) = c.primeiro
       having count(distinct m.autor_numero) = 1)) n
      from contas c
  )
  select id, case when length(n) in (10, 11) then '55' || n else n end, foto_whatsapp_ref, foto_caminho from achados where length(n) >= 10
$$;
revoke all on function public.contas_para_foto() from public, anon, authenticated;
grant execute on function public.contas_para_foto() to service_role;
