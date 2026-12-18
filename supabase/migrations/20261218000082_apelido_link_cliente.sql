-- Link do cliente com o nome do parceiro (18/12/2026): /c/pluggmehub no lugar de /c/dpqyk0qcql.
-- O apelido nasce do nome fantasia (minúsculas, sem acento, só letras e números) e o código antigo continua
-- valendo, porque já foi enviado a clientes. A função cliente-parceiro aceita os dois e grava sempre o código.

create extension if not exists unaccent with schema extensions;

alter table public.links_cliente add column if not exists apelido text;
alter table public.links_cliente drop constraint if exists links_cliente_apelido_formato;
alter table public.links_cliente add constraint links_cliente_apelido_formato check (apelido ~ '^[a-z0-9]{3,40}$');
create unique index if not exists links_cliente_apelido_unico on public.links_cliente (apelido);

comment on column public.links_cliente.apelido is 'Endereço do link com o nome do parceiro (/c/<apelido>). O código continua valendo.';

-- Nome fantasia para apelido: "PluggMe Hub" vira "pluggmehub", "Tríade Digital" vira "triadedigital"
create or replace function public.apelido_do_nome(p_nome text) returns text
language sql immutable set search_path = public, extensions as $$
  select left(regexp_replace(lower(extensions.unaccent(coalesce(p_nome, ''))), '[^a-z0-9]', '', 'g'), 40)
$$;

-- Primeiro apelido livre a partir do nome: sem repetir outro apelido nem um código de link
create or replace function public.apelido_livre(p_nome text, p_link uuid) returns text
language plpgsql set search_path = public as $$
declare
  v_base text := public.apelido_do_nome(p_nome);
  v text;
  n int := 1;
begin
  if length(v_base) < 3 then v_base := rpad(v_base, 3, 'x'); end if;
  v := v_base;
  while exists (select 1 from public.links_cliente where (apelido = v or codigo = v) and id is distinct from p_link) loop
    n := n + 1;
    v := left(v_base, 40 - length(n::text)) || n;
  end loop;
  return v;
end $$;

-- Link novo já nasce com o apelido do parceiro
create or replace function public.links_cliente_apelido() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.apelido is null then
    new.apelido := public.apelido_livre((select nome_fantasia from public.parceiros where id = new.parceiro_id), new.id);
  end if;
  return new;
end $$;
drop trigger if exists links_cliente_apelido on public.links_cliente;
create trigger links_cliente_apelido before insert on public.links_cliente
  for each row execute function public.links_cliente_apelido();

-- Links que já existem
do $$
declare r record;
begin
  for r in select l.id, p.nome_fantasia from public.links_cliente l join public.parceiros p on p.id = l.parceiro_id
           where l.apelido is null order by l.criado_em loop
    update public.links_cliente set apelido = public.apelido_livre(r.nome_fantasia, r.id) where id = r.id;
  end loop;
end $$;

-- O link que o parceiro copia em Indicar passa a ser o do apelido
create or replace function public.garantir_link_cliente(p_parceiro uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not (public.is_parcerias() or p_parceiro = public.parceiro_atual()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if not (public.parceiro_assinado(p_parceiro) or exists (select 1 from public.parceiros where id = p_parceiro and cliente_grupo)) then
    raise exception 'O link é de parceiros com contrato e de clientes do Grupo Tríade.' using errcode = 'P0001';
  end if;
  select coalesce(apelido, codigo) into v from public.links_cliente where parceiro_id = p_parceiro;
  if v is null then
    loop
      v := lower(translate(substr(public.gerar_token_rfp(), 1, 10), '-_', 'xz'));
      exit when not exists (select 1 from public.links_cliente where codigo = v or apelido = v);
    end loop;
    insert into public.links_cliente (parceiro_id, codigo) values (p_parceiro, v) returning coalesce(apelido, codigo) into v;
  end if;
  return v;
end $$;

revoke all on function public.apelido_livre(text, uuid) from public, anon, authenticated;
revoke all on function public.links_cliente_apelido() from public, anon, authenticated;
