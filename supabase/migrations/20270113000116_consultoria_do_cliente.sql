-- Migração 116 (31/12/2026): a consultoria integral do lado do cliente ganha o assunto da próxima reunião, uma prévia em vídeo e o pedido de assunto.
-- A prévia é sempre uma aula JÁ PUBLICADA do Wise Hub (formacao_conteudos), nunca uma aula do método (WISE 360), que é só dos consultores.

-- Qual aula do Wise Hub prepara o cliente para cada etapa. Os pares entram como dado, junto com o método
create table public.metodo_passo_previas (
  passo int not null references public.metodo_passos(n) on delete cascade,
  conteudo_id uuid not null references public.formacao_conteudos(id) on delete cascade,
  ordem int not null default 0,
  primary key (passo, conteudo_id)
);
alter table public.metodo_passo_previas enable row level security;
create policy metodo_ler on public.metodo_passo_previas for select to authenticated using ((select public.is_consultoria()));
revoke all on public.metodo_passo_previas from anon, authenticated;
grant select on public.metodo_passo_previas to authenticated;
grant all on public.metodo_passo_previas to service_role;

-- O consultor pode trocar a aula de uma reunião, ou não mandar nenhuma. Sem escolha, vale a da etapa
alter table public.carteira_reunioes add column previa_id uuid references public.formacao_conteudos(id) on delete set null, add column sem_previa boolean not null default false;
-- pedido: o assunto que o cliente quer tratar na próxima reunião. Aberto até o consultor pôr na pauta ou responder
alter table public.carteira_registros drop constraint carteira_registros_tipo_check;
alter table public.carteira_registros add constraint carteira_registros_tipo_check check (tipo in ('decisao', 'problema', 'documento', 'nota', 'diretoria', 'ajuda', 'pedido'));

-- Uma aula só serve de prévia se está publicada, tem vídeo e não é uma aula do método
create function public._previa(p_conteudo uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', f.id, 'slug', f.slug, 'titulo', f.titulo, 'minutos', f.minutos, 'capa', f.capa_caminho, 'capa_url', f.capa_url) from public.formacao_conteudos f
   where f.id = p_conteudo and f.publicado and f.video_url is not null
     and not exists (select 1 from public.metodo_aulas m where f.video_url ~ ('vimeo\.com/(video/)?' || m.vimeo_id || '(\D|$)'))
$$;
create function public._previa_do_passo(p_passo int) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select x.j from (select public._previa(v.conteudo_id) j, v.ordem from public.metodo_passo_previas v where v.passo = p_passo) x where x.j is not null order by x.ordem limit 1
$$;
-- As etapas de que a reunião trata: as das tarefas dela; sem nenhuma, as que estão em andamento
create function public._passos_da_reuniao(p_reuniao uuid) returns setof public.carteira_passos language sql stable security definer set search_path to 'public' as $$
  with r as (select * from public.carteira_reunioes where id = p_reuniao),
  dela as (select s.* from public.carteira_passos s where s.situacao <> 'fora' and s.id in (select t.passo_id from public.carteira_tarefas t where t.reuniao_id = p_reuniao))
  select * from dela
  union all select s.* from public.carteira_passos s join r on r.projeto_id = s.projeto_id where s.situacao = 'agora' and not exists (select 1 from dela)
    and not exists (select 1 from public.carteira_reunioes x where x.projeto_id = r.projeto_id and x.situacao = 'marcada' and x.quando >= now() - interval '3 hours' and x.quando < r.quando)
  order by ordem
$$;
create function public._assuntos_da_reuniao(p_reuniao uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(coalesce(s.para_o_cliente, s.titulo) order by s.ordem), '[]'::jsonb) from public._passos_da_reuniao(p_reuniao) s
$$;
create function public._previa_da_reuniao(p_reuniao uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select case when r.sem_previa then null else coalesce(public._previa(r.previa_id),
    (select x.j from (select public._previa_do_passo(s.passo) j, s.ordem from public._passos_da_reuniao(r.id) s) x where x.j is not null order by x.ordem limit 1)) end
  from public.carteira_reunioes r where r.id = p_reuniao
$$;

-- O que o consultor vê na reunião: o assunto e a aula que o cliente recebe, e o que ele pode pôr no lugar
create function public.carteira_previa(p_reuniao uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from public.carteira_reunioes r where r.id = p_reuniao and public.carteira_alcanca(r.projeto_id)) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return (select jsonb_build_object('assuntos', public._assuntos_da_reuniao(r.id), 'previa', public._previa_da_reuniao(r.id), 'escolha', case when r.sem_previa then 'nenhuma' when r.previa_id is not null then 'escolhida' else 'etapa' end,
      'opcoes', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'titulo', f.titulo, 'minutos', f.minutos) order by f.codigo nulls last, f.titulo) from public.formacao_conteudos f where f.tipo in ('aula', 'planilha', 'case') and public._previa(f.id) is not null), '[]'::jsonb))
    from public.carteira_reunioes r where r.id = p_reuniao);
end $$;

create or replace function public.carteira_hoje(p_consultor uuid default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare h date := public.hoje();
begin
  if not public.is_consultoria() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return (with c as (select x.* from public.carteira_projetos x where public.carteira_alcanca(x.id) and x.situacao in ('ativo', 'preparacao') and (p_consultor is null or x.consultor_id = p_consultor or p_consultor = any(x.apoio))),
  quem as (select c.id, c.empresa, c.logo_url, (select z.logo_caminho from public.parceiros z where z.id = c.parceiro_id) logo, f.nome consultor from c join public.perfis f on f.id = c.consultor_id),
  a as (
    -- 1: reunião que já passou e ninguém registrou
    select 1 o, 'registrar' tipo, r.projeto_id, r.id alvo, 'Registrar a reunião de ' || to_char(r.quando at time zone 'America/Sao_Paulo', 'DD/MM') titulo, (r.quando at time zone 'America/Sao_Paulo')::date quando
      from public.carteira_reunioes r join c on c.id = r.projeto_id where r.situacao = 'marcada' and r.quando < now() - interval '3 hours'
    union all select 2, 'resumo', r.projeto_id, r.id, 'Mandar o resumo da reunião de ' || to_char(r.quando at time zone 'America/Sao_Paulo', 'DD/MM'), (r.quando at time zone 'America/Sao_Paulo')::date
      from public.carteira_reunioes r join c on c.id = r.projeto_id where r.situacao = 'realizada' and r.resumo_enviado_em is null and r.quando > now() - interval '30 days' and r.quando >= c.created_at
    -- 3: as tarefas do consultor que venceram ou vencem até amanhã
    union all select 3, 'tarefa', t.projeto_id, t.id, t.titulo, t.prazo
      from public.carteira_tarefas t join c on c.id = t.projeto_id where t.quem <> 'cliente' and t.status <> 'feito' and t.prazo <= h + 1 and coalesce(t.momento, '') <> 'reuniao'
    union all select 4, 'cobrar', t.projeto_id, null, case when count(*) = 1 then 'Cobrar 1 tarefa atrasada do cliente' else 'Cobrar ' || count(*) || ' tarefas atrasadas do cliente' end, min(t.prazo)
      from public.carteira_tarefas t join c on c.id = t.projeto_id where t.quem = 'cliente' and t.status <> 'feito' and t.prazo < h group by t.projeto_id
    -- 4: o assunto que o cliente pediu para a próxima reunião
    union all select 4, 'pedido', g.projeto_id, (select r.id from public.carteira_reunioes r where r.projeto_id = g.projeto_id and r.situacao = 'marcada' and r.quando >= now() - interval '3 hours' order by r.quando limit 1),
        'O cliente pediu um assunto: ' || case when length(g.texto) > 90 then left(g.texto, 87) || '...' else g.texto end, g.data
      from public.carteira_registros g join c on c.id = g.projeto_id where g.tipo = 'pedido' and g.resolvido_em is null
    union all select 5, 'marcar', c.id, null, 'Marcar a próxima reunião', null::date
      from c where c.situacao = 'ativo' and not exists (select 1 from public.carteira_reunioes r where r.projeto_id = c.id and r.situacao = 'marcada')
    union all select 6, 'diagnostico', c.id, null, 'Fazer o diagnóstico no portal', null from c where c.situacao = 'ativo' and c.tipo = 'consultoria' and not exists (select 1 from public.carteira_diagnosticos d where d.projeto_id = c.id)
    union all select 7, 'plano', c.id, null, 'Montar o plano', null from c where c.situacao = 'ativo' and (c.tipo = 'crm' or exists (select 1 from public.carteira_diagnosticos d where d.projeto_id = c.id))
       and not exists (select 1 from public.carteira_passos s where s.projeto_id = c.id)
    union all select 8, 'medir', n.projeto_id, n.id, 'Atualizar o número: ' || n.nome, null
      from public.carteira_numeros n join c on c.id = n.projeto_id where n.meta is not null and c.situacao = 'ativo'
       and coalesce((select max(m.mes) from public.carteira_medicoes m where m.numero_id = n.id) < (date_trunc('month', h) - interval '1 month')::date, false)
  )
  select jsonb_build_object('hoje', h,
    'reunioes', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'projeto', q.id, 'empresa', q.empresa, 'logo', q.logo, 'logo_url', q.logo_url, 'consultor', q.consultor, 'quando', r.quando, 'minutos', r.minutos, 'tipo', r.tipo, 'titulo', r.titulo,
          'local', coalesce(r.local, c.link_reuniao), 'dia', (r.quando at time zone 'America/Sao_Paulo')::date, 'preparo', jsonb_build_object('total', t.total, 'feitas', t.feitas), 'pauta', cardinality(r.pauta) > 0) order by r.quando)
        from public.carteira_reunioes r join c on c.id = r.projeto_id join quem q on q.id = c.id
        cross join lateral (select count(*) total, count(*) filter (where status = 'feito') feitas from public.carteira_tarefas x where x.reuniao_id = r.id and x.momento = 'antes' and x.quem <> 'cliente') t
       where r.situacao = 'marcada' and r.quando >= now() - interval '3 hours' and (r.quando at time zone 'America/Sao_Paulo')::date <= h + 7), '[]'::jsonb),
    'fazer', coalesce((select jsonb_agg(jsonb_build_object('tipo', a.tipo, 'projeto', q.id, 'empresa', q.empresa, 'logo', q.logo, 'logo_url', q.logo_url, 'consultor', q.consultor, 'alvo', a.alvo, 'titulo', a.titulo, 'quando', a.quando,
          'atrasada', a.tipo in ('registrar', 'resumo', 'cobrar') or coalesce(a.quando < h, false)) order by a.o, a.quando nulls last, q.empresa) from a join quem q on q.id = a.projeto_id), '[]'::jsonb),
    'clientes', (select count(*) from c)));
end $$;

create or replace function public.minha_consultoria_integral() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare c public.carteira_projetos; h date := public.hoje(); d public.carteira_diagnosticos; d0 public.carteira_diagnosticos; v_prox uuid;
begin
  select * into c from public._meu_projeto();
  if c.id is null then return null; end if;
  select r.id into v_prox from public.carteira_reunioes r where r.projeto_id = c.id and r.situacao = 'marcada' and r.quando >= now() - interval '3 hours' order by r.quando limit 1;
  select * into d from public.carteira_diagnosticos where projeto_id = c.id and publicado_em is not null order by data desc limit 1;
  select * into d0 from public.carteira_diagnosticos where projeto_id = c.id and publicado_em is not null order by data limit 1;
  return jsonb_build_object('hoje', h, 'empresa', c.empresa, 'situacao', c.situacao, 'inicio', c.inicio, 'tipo', c.tipo, 'objetivo', case when c.plano_publicado_em is not null then c.objetivo end, 'cadencia', c.cadencia, 'administra', public.is_responsavel_parceiro(),
    'consultor', (select public._cartao_da_pessoa(f) from public.perfis f where f.id = c.consultor_id),
    'proxima', (select jsonb_build_object('id', r.id, 'quando', r.quando, 'minutos', r.minutos, 'titulo', r.titulo, 'tipo', r.tipo, 'pauta', to_jsonb(r.pauta), 'local', coalesce(r.local, c.link_reuniao),
          'assuntos', public._assuntos_da_reuniao(r.id), 'previa', public._previa_da_reuniao(r.id),
          'levar', (select count(*) from public.carteira_tarefas t left join public.carteira_passos s on s.id = t.passo_id where t.projeto_id = c.id and t.quem = 'cliente' and t.status <> 'feito' and (s.id is null or s.situacao in ('agora', 'feito'))
              and (t.prazo is null or t.prazo <= (r.quando at time zone 'America/Sao_Paulo')::date)))
        from public.carteira_reunioes r where r.id = v_prox),
    'depois', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'quando', x.quando, 'tipo', x.tipo, 'titulo', x.titulo, 'assuntos', case when c.plano_publicado_em is not null then public._assuntos_da_reuniao(x.id) else '[]'::jsonb end) order by x.quando)
        from (select * from public.carteira_reunioes r where r.projeto_id = c.id and r.situacao = 'marcada' and r.quando >= now() - interval '3 hours' and r.id <> v_prox order by r.quando limit 3) x), '[]'::jsonb),
    'pedidos', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'texto', g.texto, 'meu', g.autor = auth.uid()) order by g.created_at) from public.carteira_registros g where g.projeto_id = c.id and g.tipo = 'pedido' and g.resolvido_em is null), '[]'::jsonb),
    'tarefas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'texto', t.para_o_cliente, 'responsavel', t.responsavel, 'prazo', t.prazo, 'status', t.status, 'juntos', t.quem = 'juntos', 'entregavel', t.entregavel, 'link', t.link, 'recado', t.recado_cliente, 'concluida_em', t.concluida_em,
          'atrasada', t.status <> 'feito' and coalesce(t.prazo < h, false)) order by t.status = 'feito', t.prazo nulls last, t.ordem)
        from public.carteira_tarefas t left join public.carteira_passos s on s.id = t.passo_id where t.projeto_id = c.id and t.quem <> 'consultor' and (t.quem = 'cliente' or t.momento is distinct from 'reuniao') and (s.id is null or s.situacao in ('agora', 'feito'))), '[]'::jsonb),
    'plano', case when c.plano_publicado_em is not null then coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'titulo', coalesce(s.para_o_cliente, s.titulo), 'situacao', s.situacao, 'inicio', s.inicio, 'fim', s.fim, 'concluido_em', s.concluido_em, 'previa', public._previa_do_passo(s.passo)) order by s.ordem, s.passo)
        from public.carteira_passos s where s.projeto_id = c.id and s.situacao <> 'fora'), '[]'::jsonb) end,
    'diagnostico', case when d.id is not null and public.is_responsavel_parceiro() then jsonb_build_object('data', d.data, 'resumo', d.resumo, 'decisoes', to_jsonb(d.decisoes), 'primeiro', case when d0.id <> d.id then d0.data end,
        'pilares', (select jsonb_agg(jsonb_build_object('nome', p.para_o_cliente, 'nota', (d.notas->p.n::text->>'nota')::int, 'antes', case when d0.id <> d.id then (d0.notas->p.n::text->>'nota')::int end, 'sintoma', d.notas->p.n::text->>'sintoma') order by p.n) from public.metodo_pilares p where d.notas ? p.n::text)) end,
    'reunioes', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'quando', r.quando, 'titulo', r.titulo, 'tipo', r.tipo, 'resumo', r.resumo, 'decisoes', to_jsonb(r.decisoes)) order by r.quando desc) from public.carteira_reunioes r where r.projeto_id = c.id and r.situacao = 'realizada' and r.resumo_enviado_em is not null and public.is_responsavel_parceiro()), '[]'::jsonb),
    'numeros', coalesce((select jsonb_agg(public._numero_calculado(n) - 'fonte' - 'origem' - 'cliente_ve' order by n.principal desc, n.ordem) from public.carteira_numeros n where n.projeto_id = c.id and n.cliente_ve and public.is_responsavel_parceiro()), '[]'::jsonb),
    'documentos', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'texto', g.texto, 'url', g.url, 'data', g.data) order by g.data desc) from public.carteira_registros g where g.projeto_id = c.id and g.tipo = 'documento' and g.cliente_ve), '[]'::jsonb));
end $$;

create function public.meu_assunto_da_consultoria(p_texto text) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare c public.carteira_projetos; v_id uuid; v text := left(btrim(coalesce(public._sem_traco(p_texto), '')), 500);
begin
  select * into c from public._meu_projeto();
  if c.id is null or c.situacao <> 'ativo' then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if length(v) < 3 then raise exception 'Escreva o assunto em uma frase.' using errcode = 'P0001'; end if;
  if (select count(*) from public.carteira_registros g where g.projeto_id = c.id and g.tipo = 'pedido' and g.resolvido_em is null) >= 10 then
    raise exception 'Já há 10 assuntos esperando. Apague um ou espere o consultor responder.' using errcode = 'P0001'; end if;
  insert into public.carteira_registros (projeto_id, tipo, texto, cliente_ve, autor) values (c.id, 'pedido', v, true, auth.uid()) returning id into v_id;
  return v_id;
end $$;
create function public.meu_assunto_apagar(p_id uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.carteira_projetos;
begin
  select * into c from public._meu_projeto();
  delete from public.carteira_registros where id = p_id and projeto_id = c.id and tipo = 'pedido' and resolvido_em is null and (autor = auth.uid() or public.is_responsavel_parceiro());
  if not found then raise exception 'Este assunto já está com o consultor.' using errcode = 'P0001'; end if;
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure s, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('_previa', '_previa_do_passo', '_passos_da_reuniao', '_assuntos_da_reuniao', '_previa_da_reuniao', 'carteira_previa', 'meu_assunto_da_consultoria', 'meu_assunto_apagar') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to service_role', f.s);
    if f.proname !~ '^_' then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;
