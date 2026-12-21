-- Contas por unidade na área da empresa (22/12/2026). Pedido da Odonto Excellence, que vale para todos os clientes:
--
-- 1. Cada conta (acesso) da empresa tem a sua sequência de tarefas: tarefas_empresa.responsavel_perfil_id passa a ser
--    "de qual conta é a tarefa". Quem não é a conta principal (liderança) só muda as próprias e não troca o dono;
--    o que cria fica com ela.
-- 2. O resumo do Início conta só as tarefas da própria conta para quem não é a principal (as sem conta valem para todos).
-- 3. contas_da_empresa(): as contas ativas da empresa, para o cartão do quadro mostrar a logo e as 7 letras de cada uma.
-- 4. equipe_empresa(): por conta, o andamento das tarefas (a fazer, fazendo, feitas, atrasadas, na semana).
-- 5. distribuir_tarefas_por_conta(): a Wise copia as tarefas de um tipo de responsável (por exemplo, gestoras) para
--    cada conta de unidade e deixa o resto com a conta principal.
-- 6. Validade do acesso definida por quem cria a conta no time interno (definir_validade_acesso).
-- 7. Foto das contas: a conta de uma empresa cliente nasce com o ícone (ou a logo) da empresa; quando a logo chega
--    depois, as contas sem foto recebem a logo.
-- 8. acesso_cliente_do_lead(): mostra qual conta é a principal e até quando vale cada acesso.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Tarefas por conta
-- ---------------------------------------------------------------------------------------------------------------
comment on column public.tarefas_empresa.responsavel_perfil_id is
  'Conta (acesso) dona da tarefa. Vazio: tarefa da empresa, visível para todas as contas.';
create index if not exists tarefas_empresa_conta_idx on public.tarefas_empresa (parceiro_id, responsavel_perfil_id);

create or replace function public.trg_tarefa_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_lider boolean := auth.uid() is null or public.is_interno() or public.is_responsavel_parceiro();
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.is_interno() then
    -- A empresa muda andamento, dono e prazo; o resto vem do plano. Quem concluiu é sempre quem marcou.
    new.plano_id := old.plano_id; new.parceiro_id := old.parceiro_id; new.acao_id := old.acao_id; new.mes := old.mes;
    new.sugestao := old.sugestao; new.sugestao_em := old.sugestao_em; new.criado_por := old.criado_por;
    new.concluida_por := old.concluida_por;
    if not v_lider then
      -- Conta de unidade: só mexe nas próprias tarefas (ou nas da empresa) e não troca a conta dona
      if old.responsavel_perfil_id is not null and old.responsavel_perfil_id <> auth.uid() then
        raise exception 'Esta tarefa é de outra conta.' using errcode = '42501';
      end if;
      new.responsavel_perfil_id := old.responsavel_perfil_id;
    end if;
  end if;
  if tg_op = 'INSERT' and not v_lider then
    new.responsavel_perfil_id := auth.uid();
  end if;
  if new.status = 'feito' and (tg_op = 'INSERT' or old.status <> 'feito') then
    new.concluida_em := now();
    new.concluida_por := auth.uid();
  end if;
  if new.status <> 'feito' then new.concluida_em := null; new.concluida_por := null; end if;
  return new;
end $$;

-- A conta dona precisa ser da mesma empresa
create or replace function public.trg_tarefa_conta_valida() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.responsavel_perfil_id is not null and not exists (
      select 1 from public.perfis p where p.id = new.responsavel_perfil_id and p.parceiro_id = new.parceiro_id) then
    raise exception 'A conta escolhida não é desta empresa.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists t_tarefa_conta_valida on public.tarefas_empresa;
create trigger t_tarefa_conta_valida before insert or update of responsavel_perfil_id, parceiro_id on public.tarefas_empresa
  for each row execute function public.trg_tarefa_conta_valida();

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Resumo do Início por conta
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.resumo_area_empresa() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select public.parceiro_atual() id, public.is_responsavel_parceiro() lider)
  select jsonb_build_object(
    'empresa', (select nome_fantasia from public.parceiros where id = eu.id),
    'plano', (select jsonb_build_object('id', pl.id, 'origem', pl.origem, 'inicio', pl.inicio, 'fim', pl.fim, 'publicado_em', pl.publicado_em,
                       'tese', pl.conteudo #>> '{sumario_executivo,tese}', 'estagio', pl.conteudo #>> '{sumario_executivo,estagio}')
                from public.planos_empresa pl where pl.parceiro_id = eu.id and pl.situacao = 'publicado' order by pl.publicado_em desc limit 1),
    'gerando', exists (select 1 from public.planos_empresa pl where pl.parceiro_id = eu.id and pl.situacao in ('gerando', 'rascunho')),
    'tarefas', (select jsonb_build_object('total', count(*), 'feitas', count(*) filter (where status = 'feito'),
                       'atrasadas', count(*) filter (where status <> 'feito' and prazo < public.hoje()),
                       'semana', count(*) filter (where status <> 'feito' and prazo between public.hoje() and public.hoje() + 7))
                  from public.tarefas_empresa t
                 where t.parceiro_id = eu.id
                   and (eu.lider or t.responsavel_perfil_id is null or t.responsavel_perfil_id = auth.uid())),
    'aulas_feitas', (select count(*) from public.formacao_progresso where perfil_id = auth.uid() and concluido_em is not null),
    'aulas_total', (select count(*) from public.formacao_conteudos where publicado and tipo = 'aula'))
  from eu where eu.id is not null
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Contas da empresa (para o cartão do quadro e o filtro por conta)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.contas_da_empresa(p_parceiro uuid default null) returns jsonb
language sql stable security definer set search_path = public as $$
  with alvo as (
    select case when p_parceiro is not null and public.is_interno() then p_parceiro else public.parceiro_atual() end id)
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'lideranca', p.is_responsavel_parceiro,
                                               'foto_caminho', p.foto_caminho)
                            order by p.is_responsavel_parceiro desc, p.nome), '[]'::jsonb)
    from alvo join public.perfis p on p.parceiro_id = alvo.id
   where alvo.id is not null and p.ativo and p.papel = 'parceiro' and not coalesce(p.demonstracao, false)
$$;
revoke execute on function public.contas_da_empresa(uuid) from public, anon;
grant execute on function public.contas_da_empresa(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Equipe com o andamento das tarefas de cada conta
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
                'feitas_sem_autor', count(*) filter (where t.status = 'feito' and t.concluida_por is null),
                'sem_conta', count(*) filter (where t.responsavel_perfil_id is null))
              from public.tarefas_empresa t where t.parceiro_id = v_parceiro and t.plano_id = any (v_planos)),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'nome', p.nome, 'email', p.email, 'lideranca', p.is_responsavel_parceiro, 'voce', p.id = auth.uid(),
        'foto_caminho', p.foto_caminho, 'acesso_ate', p.acesso_ate, 'ultimo_acesso', u.last_sign_in_at,
        'aulas_concluidas', (select count(*) from public.formacao_progresso fp where fp.perfil_id = p.id and fp.concluido_em is not null),
        'aulas_abertas', (select count(*) from public.formacao_progresso fp where fp.perfil_id = p.id),
        'aulas_recentes', (select coalesce(jsonb_agg(x.j order by x.quando desc), '[]'::jsonb) from (
            select jsonb_build_object('titulo', c.titulo, 'slug', c.slug, 'concluida', fp.concluido_em is not null,
                                      'quando', coalesce(fp.concluido_em, fp.ultimo_acesso)) j,
                   coalesce(fp.concluido_em, fp.ultimo_acesso) quando
              from public.formacao_progresso fp join public.formacao_conteudos c on c.id = fp.conteudo_id
             where fp.perfil_id = p.id order by quando desc limit 5) x),
        'tarefas', (select jsonb_build_object(
                       'total', count(*),
                       'a_fazer', count(*) filter (where t.status = 'a_fazer'),
                       'fazendo', count(*) filter (where t.status = 'fazendo'),
                       'feitas', count(*) filter (where t.status = 'feito'),
                       'atrasadas', count(*) filter (where t.status <> 'feito' and t.prazo < v_hoje),
                       'semana', count(*) filter (where t.status <> 'feito' and t.prazo between v_hoje and v_hoje + 7),
                       'proxima', (select jsonb_build_object('titulo', n.titulo, 'prazo', n.prazo) from public.tarefas_empresa n
                                    where n.parceiro_id = v_parceiro and n.responsavel_perfil_id = p.id and n.status <> 'feito'
                                    order by n.prazo nulls last, n.ordem limit 1))
                     from public.tarefas_empresa t where t.parceiro_id = v_parceiro and t.responsavel_perfil_id = p.id),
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

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Sequência de tarefas por conta de unidade
-- ---------------------------------------------------------------------------------------------------------------
-- p_padrao: expressão (sem diferença de maiúsculas) sobre o responsável da ação do plano. As tarefas abertas que casam
-- viram uma cópia para cada conta que não é a principal; as originais saem. As demais tarefas do plano sem conta ficam
-- com a conta principal. Devolve quantas tarefas cada conta passou a ter.
create or replace function public.distribuir_tarefas_por_conta(p_plano uuid, p_padrao text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_emp uuid;
  v_principal uuid;
  v_unidades uuid[];
begin
  if auth.uid() is not null and not public.is_interno() then
    raise exception 'Só o time da Wise distribui as tarefas.' using errcode = '42501';
  end if;
  select parceiro_id into v_emp from public.planos_empresa where id = p_plano and situacao = 'publicado';
  if v_emp is null then raise exception 'Plano publicado não encontrado.' using errcode = 'P0001'; end if;
  select id into v_principal from public.perfis
   where parceiro_id = v_emp and ativo and papel = 'parceiro' and is_responsavel_parceiro and not coalesce(demonstracao, false)
   order by created_at limit 1;
  select coalesce(array_agg(id order by nome), '{}') into v_unidades from public.perfis
   where parceiro_id = v_emp and ativo and papel = 'parceiro' and not is_responsavel_parceiro and not coalesce(demonstracao, false);
  if v_principal is null then raise exception 'A empresa ainda não tem conta principal.' using errcode = 'P0001'; end if;

  if cardinality(v_unidades) > 0 and coalesce(p_padrao, '') <> '' then
    insert into public.tarefas_empresa (plano_id, parceiro_id, acao_id, mes, frente, titulo, o_que_produzir, criterio_pronto,
      responsavel_cargo, responsavel_nome, responsavel_perfil_id, prazo, esforco, horas, status, aula_codigo, conteudo_id,
      sugestao, sugestao_em, notas, ordem, criado_por)
    select t.plano_id, t.parceiro_id, t.acao_id, t.mes, t.frente, t.titulo, t.o_que_produzir, t.criterio_pronto,
           t.responsavel_cargo, t.responsavel_nome, u.id, t.prazo, t.esforco, t.horas, 'a_fazer', t.aula_codigo, t.conteudo_id,
           t.sugestao, t.sugestao_em, t.notas, t.ordem, t.criado_por
      from public.tarefas_empresa t cross join unnest(v_unidades) as u(id)
     where t.plano_id = p_plano and t.responsavel_perfil_id is null and t.status <> 'feito'
       and coalesce(t.responsavel_cargo, '') ~* p_padrao;
    delete from public.tarefas_empresa t
     where t.plano_id = p_plano and t.responsavel_perfil_id is null and t.status <> 'feito'
       and coalesce(t.responsavel_cargo, '') ~* p_padrao;
  end if;
  update public.tarefas_empresa set responsavel_perfil_id = v_principal
   where plano_id = p_plano and responsavel_perfil_id is null;

  return (select coalesce(jsonb_object_agg(p.nome, n), '{}'::jsonb) from (
            select responsavel_perfil_id, count(*) n from public.tarefas_empresa where plano_id = p_plano group by 1) c
            join public.perfis p on p.id = c.responsavel_perfil_id);
end $$;
revoke execute on function public.distribuir_tarefas_por_conta(uuid, text) from public, anon;
grant execute on function public.distribuir_tarefas_por_conta(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Validade do acesso definida pelo time interno ao criar a conta
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.definir_validade_acesso(p_perfil uuid, p_ate date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_interno() then
    raise exception 'Só o time da Wise define a validade do acesso.' using errcode = '42501';
  end if;
  if p_ate is not null and p_ate < public.hoje() then
    raise exception 'A validade precisa ser hoje ou depois.' using errcode = 'P0001';
  end if;
  perform set_config('wise.bypass_perfil', 'on', true);
  update public.perfis set acesso_ate = p_ate where id = p_perfil and papel = 'parceiro';
  perform set_config('wise.bypass_perfil', 'off', true);
end $$;
revoke execute on function public.definir_validade_acesso(uuid, date) from public, anon;
grant execute on function public.definir_validade_acesso(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Foto das contas de empresas clientes: o ícone (ou a logo) da empresa
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.trg_perfil_foto_da_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.foto_caminho is null and new.parceiro_id is not null and new.papel = 'parceiro' then
    select coalesce(p.icone_caminho, p.logo_caminho) into new.foto_caminho
      from public.parceiros p where p.id = new.parceiro_id and p.tipo_parceria = 'cliente';
  end if;
  return new;
end $$;
drop trigger if exists t_perfil_foto_da_empresa on public.perfis;
create trigger t_perfil_foto_da_empresa before insert on public.perfis
  for each row execute function public.trg_perfil_foto_da_empresa();

create or replace function public.trg_empresa_logo_nas_contas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo_parceria = 'cliente' and coalesce(new.icone_caminho, new.logo_caminho) is not null
     and coalesce(new.icone_caminho, new.logo_caminho) is distinct from coalesce(old.icone_caminho, old.logo_caminho) then
    perform set_config('wise.bypass_perfil', 'on', true);
    update public.perfis set foto_caminho = coalesce(new.icone_caminho, new.logo_caminho)
     where parceiro_id = new.id and papel = 'parceiro'
       and (foto_caminho is null or foto_caminho = coalesce(old.icone_caminho, old.logo_caminho));
    perform set_config('wise.bypass_perfil', 'off', true);
  end if;
  return null;
end $$;
drop trigger if exists t_empresa_logo_nas_contas on public.parceiros;
create trigger t_empresa_logo_nas_contas after update of logo_caminho, icone_caminho on public.parceiros
  for each row execute function public.trg_empresa_logo_nas_contas();

-- ---------------------------------------------------------------------------------------------------------------
-- 8. Contas do cliente no lead: principal e validade
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.acesso_cliente_do_lead(p_indicacao uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_interno() then null else (
    select jsonb_build_object(
      'empresa_id', i.empresa_id,
      'empresa', p.nome_fantasia,
      'logo_caminho', coalesce(p.icone_caminho, p.logo_caminho),
      'contas', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'nome', u.nome, 'email', u.email, 'ativo', u.ativo,
                                                              'principal', u.is_responsavel_parceiro, 'acesso_ate', u.acesso_ate,
                                                              'ultimo_acesso', au.last_sign_in_at,
                                                              'senha_provisoria', coalesce((au.raw_user_meta_data ->> 'senha_provisoria')::boolean, false))
                                           order by u.is_responsavel_parceiro desc, u.nome)
                            from public.perfis u join auth.users au on au.id = u.id where u.parceiro_id = i.empresa_id), '[]'::jsonb),
      'convites', coalesce((select jsonb_agg(jsonb_build_object('email', c.email, 'criado_em', c.created_at) order by c.created_at)
                              from public.convites c where c.parceiro_id = i.empresa_id
                                and not exists (select 1 from public.perfis u where lower(u.email) = lower(c.email))), '[]'::jsonb))
      from public.indicacoes i left join public.parceiros p on p.id = i.empresa_id
     where i.id = p_indicacao) end
$$;
revoke execute on function public.acesso_cliente_do_lead(uuid) from public, anon;
grant execute on function public.acesso_cliente_do_lead(uuid) to authenticated;
