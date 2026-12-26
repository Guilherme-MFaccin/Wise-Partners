-- Migração 100 (26/12/2026): toda conta da empresa cliente ligada a uma pessoa, e a cor de fundo do parceiro nos banners.
-- A conta leva o nome da empresa ou da unidade ("Império Grill"); pessoa_nome diz quem usa. Conta criada já com o nome de uma pessoa
-- não precisa preencher de novo: a função pessoa_da_conta reconhece.

alter table public.perfis add column if not exists pessoa_nome text check (pessoa_nome is null or char_length(btrim(pessoa_nome)) between 2 and 80);
alter table public.perfis add column if not exists pessoa_cargo text check (pessoa_cargo is null or char_length(pessoa_cargo) <= 60);
comment on column public.perfis.pessoa_nome is 'Quem usa a conta, quando o nome da conta é o da empresa ou da unidade.';

-- O nome de quem usa: o informado; sem ele, o nome da conta quando não é o da empresa. Vazio quer dizer que falta dizer quem é.
create or replace function public.pessoa_da_conta(p_conta text, p_pessoa text, p_empresa text) returns text
language sql immutable set search_path = public as $$
  select coalesce(nullif(btrim(p_pessoa), ''),
                  case when nullif(btrim(p_empresa), '') is null or position(lower(btrim(p_empresa)) in lower(p_conta)) = 0 then nullif(btrim(p_conta), '') end)
$$;
revoke execute on function public.pessoa_da_conta(text, text, text) from public, anon;
grant execute on function public.pessoa_da_conta(text, text, text) to authenticated;

-- A própria pessoa ou a conta principal da mesma empresa diz quem usa cada conta (e o time de parcerias da Wise)
create or replace function public.definir_pessoa_da_conta(p_perfil uuid, p_nome text, p_cargo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v public.perfis; v_nome text := btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
begin
  select * into v from public.perfis where id = p_perfil and papel = 'parceiro' and ativo;
  if v.id is null or not (v.id = auth.uid() or public.is_parcerias() or (public.is_responsavel_parceiro() and v.parceiro_id = public.parceiro_atual())) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if char_length(v_nome) not between 2 and 80 then raise exception 'Escreva o nome de quem usa a conta.' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_cargo, ''))) > 60 then raise exception 'O cargo pode ter até 60 letras.' using errcode = 'P0001'; end if;
  update public.perfis set pessoa_nome = v_nome, pessoa_cargo = nullif(btrim(coalesce(p_cargo, '')), '') where id = v.id;
end $$;
revoke execute on function public.definir_pessoa_da_conta(uuid, text, text) from public, anon;
grant execute on function public.definir_pessoa_da_conta(uuid, text, text) to authenticated;

create or replace function public.contas_da_empresa(p_parceiro uuid default null) returns jsonb
language sql stable security definer set search_path = public as $$
  with alvo as (
    select case when p_parceiro is not null and public.is_interno() then p_parceiro else public.parceiro_atual() end id)
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'lideranca', p.is_responsavel_parceiro,
                                               'pessoa', public.pessoa_da_conta(p.nome, p.pessoa_nome, e.nome_fantasia), 'cargo', p.pessoa_cargo,
                                               'foto_caminho', p.foto_caminho)
                            order by p.is_responsavel_parceiro desc, p.nome), '[]'::jsonb)
    from alvo join public.perfis p on p.parceiro_id = alvo.id join public.parceiros e on e.id = p.parceiro_id
   where alvo.id is not null and p.ativo and p.papel = 'parceiro' and not coalesce(p.demonstracao, false)
$$;

-- Equipe com a pessoa de cada conta (o resto igual à migração 90)
CREATE OR REPLACE FUNCTION public.equipe_empresa(p_parceiro uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_parceiro uuid;
  v_hoje date := public.hoje();
  v_planos uuid[];
  v_principal uuid;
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
  -- Tarefa sem conta é da empresa toda: conta com a conta principal, como no quadro da tela
  select id into v_principal from public.perfis
   where parceiro_id = v_parceiro and ativo and papel = 'parceiro' and is_responsavel_parceiro and not coalesce(demonstracao, false)
   order by created_at limit 1;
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
        'pessoa', public.pessoa_da_conta(p.nome, p.pessoa_nome, (select nome_fantasia from public.parceiros where id = v_parceiro)), 'cargo', p.pessoa_cargo,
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
                                    where n.parceiro_id = v_parceiro and coalesce(n.responsavel_perfil_id, v_principal) = p.id and n.status <> 'feito'
                                    order by n.prazo nulls last, n.ordem limit 1))
                     from public.tarefas_empresa t where t.parceiro_id = v_parceiro and coalesce(t.responsavel_perfil_id, v_principal) = p.id),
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
end $function$;

-- A marca do parceiro com a cor de fundo, para os banners da área do cliente (o resto igual à migração 75)
CREATE OR REPLACE FUNCTION public.marca_atual()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when m.id is null then null else jsonb_build_object(
    'parceiro_id', m.id, 'nome', m.nome_fantasia, 'logo_caminho', m.logo_caminho, 'logo_negativo_caminho', m.logo_negativo_caminho, 'banner_caminho', m.banner_caminho,
    'cor_principal', m.cor_principal, 'cor_destaque', m.cor_destaque, 'cor_fundo', m.cor_fundo,
    'site', m.site, 'cidade', m.cidade, 'uf', m.uf,
    'chamada', pc.chamada, 'o_que_faz', pc.o_que_faz, 'para_quem', pc.para_quem,
    'solucoes', coalesce(pc.solucoes, '[]'::jsonb)) end
    from (select public.parceiro_atual() id) eu
    left join public.parceiros p on p.id = eu.id
    left join public.parceiros m on m.id = case when p.tipo_parceria = 'cliente' then p.parceiro_origem_id else p.id end
                                and (m.cor_principal is not null or m.logo_caminho is not null)
    left join public.paginas_comunidade pc on pc.parceiro_id = m.id
$function$;
