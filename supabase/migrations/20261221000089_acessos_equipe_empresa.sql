-- Acessos por pessoa na área da empresa (21/12/2026). Pedido da Odonto Excellence: um acesso por liderança de clínica,
-- cada um com 6 meses de validade, e a liderança do grupo vendo o que cada acesso estudou e executou.
--
-- 1. perfis.acesso_ate: depois dessa data a conta perde o acesso (as funções de acesso deixam de reconhecer a pessoa)
-- 2. Só administrador muda a validade
-- 3. tarefas_empresa.concluida_por: quem concluiu cada tarefa do plano
-- 4. equipe_empresa(): a liderança da empresa (responsável) vê, por pessoa, as aulas estudadas e as tarefas concluídas

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Validade do acesso
-- ---------------------------------------------------------------------------------------------------------------
alter table public.perfis add column if not exists acesso_ate date;
comment on column public.perfis.acesso_ate is 'Último dia de acesso. Vazio: sem prazo. Depois dele a conta não vê mais a área (renovação com a Wise Makers).';

create or replace function public.parceiro_atual() returns uuid
language sql stable security definer set search_path = public as $$
  select parceiro_id from public.perfis
   where id = auth.uid() and ativo and papel = 'parceiro' and (acesso_ate is null or acesso_ate >= public.hoje())
$$;

create or replace function public.is_responsavel_parceiro() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_responsavel_parceiro from public.perfis
                    where id = auth.uid() and ativo and papel = 'parceiro' and (acesso_ate is null or acesso_ate >= public.hoje())), false)
$$;

create or replace function public.tem_acesso_portal() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and (acesso_ate is null or acesso_ate >= public.hoje()))
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Só administrador muda papel, vínculo, marcações e validade
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.trg_perfis_protege() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() or current_setting('wise.bypass_perfil', true) = 'on' then
    return new;
  end if;
  if (new.papel, new.empresa_grupo_id, new.parceiro_id, new.is_diretor, new.is_financeiro, new.is_responsavel_parceiro, new.ativo, new.email, new.acesso_ate)
     is distinct from (old.papel, old.empresa_grupo_id, old.parceiro_id, old.is_diretor, old.is_financeiro, old.is_responsavel_parceiro, old.ativo, old.email, old.acesso_ate) then
    raise exception 'Somente administradores alteram papel e acesso.' using errcode = '42501';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Quem concluiu cada tarefa do plano
-- ---------------------------------------------------------------------------------------------------------------
alter table public.tarefas_empresa add column if not exists concluida_por uuid references public.perfis(id) on delete set null;

create or replace function public.trg_tarefa_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.is_interno() then
    -- A empresa muda andamento, dono e prazo; o resto vem do plano. Quem concluiu é sempre quem marcou.
    new.plano_id := old.plano_id; new.parceiro_id := old.parceiro_id; new.acao_id := old.acao_id; new.mes := old.mes;
    new.sugestao := old.sugestao; new.sugestao_em := old.sugestao_em; new.criado_por := old.criado_por;
    new.concluida_por := old.concluida_por;
  end if;
  if new.status = 'feito' and (tg_op = 'INSERT' or old.status <> 'feito') then
    new.concluida_em := now();
    new.concluida_por := auth.uid();
  end if;
  if new.status <> 'feito' then new.concluida_em := null; new.concluida_por := null; end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Equipe da empresa: o que cada pessoa estudou e concluiu. Só a liderança da empresa (ou o time interno, com p_parceiro).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.equipe_empresa(p_parceiro uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_parceiro uuid;
  v_hoje date := public.hoje();
  v_planos uuid[];
begin
  if p_parceiro is not null and public.is_interno() then
    v_parceiro := p_parceiro;
  else
    if not public.is_responsavel_parceiro() then
      raise exception 'Só a liderança da empresa vê a equipe.' using errcode = '42501';
    end if;
    v_parceiro := public.parceiro_atual();
  end if;
  select coalesce(array_agg(id), '{}') into v_planos from public.planos_empresa where parceiro_id = v_parceiro and situacao = 'publicado';

  return jsonb_build_object(
    'plano', (select jsonb_build_object(
                'total', count(*),
                'feitas', count(*) filter (where t.status = 'feito'),
                'atrasadas', count(*) filter (where t.status <> 'feito' and t.prazo < v_hoje),
                'feitas_sem_autor', count(*) filter (where t.status = 'feito' and t.concluida_por is null))
              from public.tarefas_empresa t where t.parceiro_id = v_parceiro and t.plano_id = any (v_planos)),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'nome', p.nome, 'email', p.email, 'lideranca', p.is_responsavel_parceiro, 'voce', p.id = auth.uid(),
        'acesso_ate', p.acesso_ate, 'ultimo_acesso', u.last_sign_in_at,
        'aulas_concluidas', (select count(*) from public.formacao_progresso fp where fp.perfil_id = p.id and fp.concluido_em is not null),
        'aulas_abertas', (select count(*) from public.formacao_progresso fp where fp.perfil_id = p.id),
        'aulas_recentes', (select coalesce(jsonb_agg(x.j order by x.quando desc), '[]'::jsonb) from (
            select jsonb_build_object('titulo', c.titulo, 'slug', c.slug, 'concluida', fp.concluido_em is not null,
                                      'quando', coalesce(fp.concluido_em, fp.ultimo_acesso)) j,
                   coalesce(fp.concluido_em, fp.ultimo_acesso) quando
              from public.formacao_progresso fp join public.formacao_conteudos c on c.id = fp.conteudo_id
             where fp.perfil_id = p.id order by quando desc limit 5) x),
        'tarefas_feitas', (select count(*) from public.tarefas_empresa t
                            where t.parceiro_id = v_parceiro and t.status = 'feito' and t.concluida_por = p.id),
        'tarefas_recentes', (select coalesce(jsonb_agg(x.j order by x.quando desc), '[]'::jsonb) from (
            select jsonb_build_object('titulo', t.titulo, 'quando', t.concluida_em) j, t.concluida_em quando
              from public.tarefas_empresa t
             where t.parceiro_id = v_parceiro and t.status = 'feito' and t.concluida_por = p.id
             order by t.concluida_em desc limit 5) x)
      ) order by p.is_responsavel_parceiro desc, p.nome)
      from public.perfis p left join auth.users u on u.id = p.id
      where p.parceiro_id = v_parceiro and p.ativo and p.papel = 'parceiro' and not coalesce(p.demonstracao, false)), '[]'::jsonb)
  );
end $$;
revoke execute on function public.equipe_empresa(uuid) from public, anon;
grant execute on function public.equipe_empresa(uuid) to authenticated;
