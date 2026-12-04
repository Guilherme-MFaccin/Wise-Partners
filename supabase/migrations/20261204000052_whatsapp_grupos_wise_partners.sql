-- Migração 52 (04/12/2026): grupo de WhatsApp com "| Wise Partners" no nome é ligado sozinho, pedido do patrocinador.
-- Vale para o grupo que o robô vê pela primeira vez e para o que é renomeado para esse padrão. Se a Gestão desligar um deles
-- no portal, ele fica desligado (o robô manda o nome de novo a cada sinal, mas o nome não mudou).
-- A empresa do grupo é preenchida quando o nome antes do "|" bate com uma empresa só do portal (nome igual, ou o começo do
-- nome: "iPro" acha "iPro CRM"). Sem empresa certa, fica em branco para a Gestão escolher.

create or replace function public._grupo_do_programa(p_nome text) returns boolean
language sql immutable as $$ select coalesce(p_nome ~* '\|\s*wise\s+partners', false) $$;

create or replace function public._parceiro_do_grupo(p_nome text) returns uuid
language sql stable security definer set search_path = public as $$
  with pre as (select lower(btrim(split_part(p_nome, '|', 1))) p),
  exato as (select p.id from public.parceiros p, pre where pre.p <> '' and lower(btrim(p.nome_fantasia)) = pre.p),
  comeco as (select p.id from public.parceiros p, pre where pre.p <> '' and lower(btrim(p.nome_fantasia)) like pre.p || ' %')
  select case
    when (select count(*) from exato) = 1 then (select id from exato)
    when (select count(*) from exato) = 0 and (select count(*) from comeco) = 1 then (select id from comeco)
  end
$$;
revoke execute on function public._parceiro_do_grupo(text) from public, anon, authenticated;

create or replace function public.trg_whatsapp_grupo_auto() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public._grupo_do_programa(new.nome) and (tg_op = 'INSERT' or not public._grupo_do_programa(old.nome)) then
    if tg_op = 'INSERT' or not old.ativo then
      new.ativo := true;
      new.ativado_em := now();
      new.lido_ate := coalesce(new.lido_ate, now());
    end if;
    new.parceiro_id := coalesce(new.parceiro_id, public._parceiro_do_grupo(new.nome));
  end if;
  return new;
end $$;
create trigger t_whatsapp_grupo_auto before insert or update of nome on public.whatsapp_grupos
  for each row execute function public.trg_whatsapp_grupo_auto();

-- Os grupos que o robô já mandou: liga os do padrão que estão desligados (a leitura começa a partir de agora)
update public.whatsapp_grupos g
   set ativo = true, parceiro_id = coalesce(g.parceiro_id, public._parceiro_do_grupo(g.nome))
 where public._grupo_do_programa(g.nome) and not g.ativo;
