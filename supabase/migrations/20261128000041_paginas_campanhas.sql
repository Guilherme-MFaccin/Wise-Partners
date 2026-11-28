-- Páginas por campanha e medição própria (28/11/2026, respostas P1, P2, P4 e P5 do formulário de simplificação).
-- A aba Páginas deixa de editar textos: vira uma lista de links com acessos, tempo na página, cliques e conversão.
-- A página geral dos parceiros (/parceiros) continua; a campanha de parceiros CRM e ERP ganha endereço próprio.
-- Cada visita é registrada pela própria página (sem cookie de terceiros): um registro por sessão e página a cada 30 minutos.

-- ---------------------------------------------------------------------------
-- 1. Páginas públicas que o portal mede
-- ---------------------------------------------------------------------------
create table public.paginas_publicas (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  nome text not null,
  campanha text,
  caminho text not null,
  publicada boolean not null default true,
  ordem int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.paginas_publicas enable row level security;
create policy pp_ler on public.paginas_publicas for select to authenticated using (public.is_interno_leitura());

insert into public.paginas_publicas (slug, nome, campanha, caminho, ordem) values
  ('parceiros', 'Página geral dos parceiros', null, '/parceiros', 1),
  ('parceiros-crm-erp', 'Parceiros CRM e ERP', 'Parceiros CRM e ERP', '/parceiros/crm-erp', 2),
  ('cliente', 'Página do cliente do parceiro', null, '/c/:codigo', 3);

-- Conta de anúncios do Meta: preenchida quando a conexão for feita (P3 ficou para depois); abre o Gerenciador na conta certa
alter table public.config_landing add column if not exists meta_conta_anuncios text
  check (meta_conta_anuncios is null or meta_conta_anuncios ~ '^[0-9]{5,20}$');

-- ---------------------------------------------------------------------------
-- 2. Visitas: sessão, origem do anúncio, tempo visível e cliques no botão de cadastro
-- ---------------------------------------------------------------------------
create table public.visitas_pagina (
  id uuid primary key default gen_random_uuid(),
  pagina text not null references public.paginas_publicas(slug) on update cascade,
  sessao text not null check (sessao ~ '^[A-Za-z0-9_-]{8,64}$'),
  utm_source text, utm_medium text, utm_campaign text, utm_content text, utm_term text,
  referencia text,
  segundos int not null default 0 check (segundos between 0 and 3600),
  cliques int not null default 0 check (cliques between 0 and 50),
  created_at timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index on public.visitas_pagina (pagina, created_at desc);
create index on public.visitas_pagina (utm_campaign, utm_content);
create index on public.visitas_pagina (sessao, pagina, created_at desc);
alter table public.visitas_pagina enable row level security;
create policy vp_ler on public.visitas_pagina for select to authenticated using (public.is_parcerias());

-- Cadastro feito a partir de qual página
alter table public.cadastros_landing add column if not exists pagina text references public.paginas_publicas(slug) on update cascade;
alter table public.cadastros_cliente add column if not exists pagina text references public.paginas_publicas(slug) on update cascade;
update public.cadastros_cliente set pagina = 'cliente' where pagina is null;
alter table public.cadastros_cliente alter column pagina set default 'cliente';

-- Abre (ou reaproveita) a visita da sessão. Chamada pela página pública, sem login.
create or replace function public.registrar_visita(p_pagina text, p_sessao text, p_origem jsonb default '{}'::jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if p_sessao is null or p_sessao !~ '^[A-Za-z0-9_-]{8,64}$' then raise exception 'Sessão inválida.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.paginas_publicas where slug = p_pagina and publicada) then
    raise exception 'Página não encontrada.' using errcode = 'P0001';
  end if;
  select id into v_id from public.visitas_pagina
   where sessao = p_sessao and pagina = p_pagina and created_at > now() - interval '30 minutes'
   order by created_at desc limit 1;
  if v_id is not null then return v_id; end if;
  insert into public.visitas_pagina (pagina, sessao, utm_source, utm_medium, utm_campaign, utm_content, utm_term, referencia)
  values (p_pagina, p_sessao,
    nullif(left(p_origem->>'utm_source', 120), ''), nullif(left(p_origem->>'utm_medium', 120), ''),
    nullif(left(p_origem->>'utm_campaign', 120), ''), nullif(left(p_origem->>'utm_content', 120), ''),
    nullif(left(p_origem->>'utm_term', 120), ''), nullif(left(p_origem->>'referencia', 300), ''))
  returning id into v_id;
  return v_id;
end $$;

-- Atualiza tempo e cliques da visita. Só cresce, com teto, e só para a mesma sessão.
create or replace function public.atualizar_visita(p_id uuid, p_sessao text, p_segundos int, p_cliques int) returns void
language sql security definer set search_path = public as $$
  update public.visitas_pagina
     set segundos = greatest(segundos, least(greatest(coalesce(p_segundos, 0), 0), 3600)),
         cliques = greatest(cliques, least(greatest(coalesce(p_cliques, 0), 0), 50)),
         atualizado_em = now()
   where id = p_id and sessao = p_sessao and created_at > now() - interval '6 hours'
$$;

revoke all on function public.registrar_visita(text, text, jsonb) from public;
revoke all on function public.atualizar_visita(uuid, text, int, int) from public;
grant execute on function public.registrar_visita(text, text, jsonb) to anon, authenticated;
grant execute on function public.atualizar_visita(uuid, text, int, int) to anon, authenticated;

-- Cadastro pela página com a página de origem (a função pública chama esta, no lugar de entrar_fila_landing)
create or replace function public.entrar_fila_pagina(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
  v_pagina text := coalesce(nullif(p->>'pagina', ''), 'parceiros');
begin
  if not exists (select 1 from public.paginas_publicas where slug = v_pagina) then v_pagina := 'parceiros'; end if;
  v := public.entrar_fila_landing(p);
  update public.cadastros_landing set pagina = v_pagina where id = (v->>'cadastro_id')::uuid;
  return v;
end $$;
revoke all on function public.entrar_fila_pagina(jsonb) from public;
grant execute on function public.entrar_fila_pagina(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Métricas para a aba Campanhas (Gestão)
-- ---------------------------------------------------------------------------
-- Por página: acessos (visitas), visitantes (sessões), tempo médio, cliques no botão, cadastros e conversão
create or replace function public.metricas_paginas(p_dias int default 30)
returns table (slug text, nome text, campanha text, caminho text, publicada boolean, acessos bigint, visitantes bigint,
               tempo_medio int, cliques bigint, visitas_com_clique bigint, cadastros bigint, conversao numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return query
  with janela as (select now() - make_interval(days => greatest(1, least(coalesce(p_dias, 30), 365))) as desde),
  v as (
    select vp.pagina, count(*) as acessos, count(distinct vp.sessao) as visitantes,
           coalesce(round(avg(nullif(vp.segundos, 0))), 0)::int as tempo_medio,
           sum(vp.cliques) as cliques, count(*) filter (where vp.cliques > 0) as com_clique
      from public.visitas_pagina vp, janela where vp.created_at >= janela.desde group by vp.pagina),
  c as (
    select x.pagina, count(*) as cadastros from (
      select cl.pagina from public.cadastros_landing cl, janela where cl.created_at >= janela.desde and cl.pagina is not null
      union all
      select cc.pagina from public.cadastros_cliente cc, janela where cc.created_at >= janela.desde and cc.pagina is not null
    ) x group by x.pagina)
  select p.slug, p.nome, p.campanha, p.caminho, p.publicada,
         coalesce(v.acessos, 0), coalesce(v.visitantes, 0), coalesce(v.tempo_medio, 0),
         coalesce(v.cliques, 0)::bigint, coalesce(v.com_clique, 0), coalesce(c.cadastros, 0),
         case when coalesce(v.acessos, 0) > 0 then round(100.0 * coalesce(c.cadastros, 0) / v.acessos, 1) end
    from public.paginas_publicas p
    left join v on v.pagina = p.slug
    left join c on c.pagina = p.slug
   order by p.ordem, p.nome;
end $$;

-- Por campanha e anúncio (UTM): o mesmo, para saber qual anúncio traz gente que se cadastra
create or replace function public.metricas_campanhas(p_dias int default 30)
returns table (pagina text, campanha text, anuncio text, acessos bigint, tempo_medio int, visitas_com_clique bigint,
               cadastros bigint, conversao numeric, ultimo_acesso timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return query
  with janela as (select now() - make_interval(days => greatest(1, least(coalesce(p_dias, 30), 365))) as desde),
  v as (
    select vp.pagina, coalesce(vp.utm_campaign, '') as camp, coalesce(vp.utm_content, '') as anun, count(*) as acessos,
           coalesce(round(avg(nullif(vp.segundos, 0))), 0)::int as tempo_medio,
           count(*) filter (where vp.cliques > 0) as com_clique, max(vp.created_at) as ultimo
      from public.visitas_pagina vp, janela where vp.created_at >= janela.desde group by 1, 2, 3),
  c as (
    select cl.pagina, coalesce(cl.utm_campaign, '') as camp, coalesce(cl.utm_content, '') as anun, count(*) as cadastros
      from public.cadastros_landing cl, janela where cl.created_at >= janela.desde and cl.pagina is not null group by 1, 2, 3)
  select coalesce(v.pagina, c.pagina), nullif(coalesce(v.camp, c.camp), ''), nullif(coalesce(v.anun, c.anun), ''),
         coalesce(v.acessos, 0), coalesce(v.tempo_medio, 0), coalesce(v.com_clique, 0), coalesce(c.cadastros, 0),
         case when coalesce(v.acessos, 0) > 0 then round(100.0 * coalesce(c.cadastros, 0) / v.acessos, 1) end,
         v.ultimo
    from v full join c on c.pagina = v.pagina and c.camp = v.camp and c.anun = v.anun
   order by coalesce(v.acessos, 0) desc, coalesce(c.cadastros, 0) desc;
end $$;

revoke all on function public.metricas_paginas(int) from public;
revoke all on function public.metricas_campanhas(int) from public;
grant execute on function public.metricas_paginas(int) to authenticated;
grant execute on function public.metricas_campanhas(int) to authenticated;
