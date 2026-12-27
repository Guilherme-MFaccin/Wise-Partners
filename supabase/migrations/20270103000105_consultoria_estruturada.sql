-- Consultoria estruturada (01/2027). A área da empresa atendida vira um projeto que ela mesma executa: objetivos com resultados medidos (OKR),
-- cronograma das tarefas (Gantt) e o painel de vendas com o antes e o depois do plano. Nada aqui trata de cobrança.
-- Quem escreve: a conta principal da empresa e a Wise. As outras contas veem os objetivos e registram medições, sem os valores de faturamento.
-- O parceiro que indicou vê o avanço em percentual; a evolução do faturamento só com a autorização da empresa, e nunca em reais.

-- ------------------------------------------------------------------ tabelas
create table public.objetivos_empresa (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references public.parceiros(id) on delete cascade,
  plano_id uuid references public.planos_empresa(id) on delete set null,
  mes int,
  titulo text not null check (length(btrim(titulo)) between 3 and 300),
  por_que text check (length(por_que) <= 1000),
  inicio date,
  prazo date,
  ordem int not null default 0,
  arquivado_em timestamptz,
  criado_por uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (inicio is null or prazo is null or inicio <= prazo)
);
create index objetivos_empresa_dono on public.objetivos_empresa (parceiro_id) where arquivado_em is null;

create table public.resultados_chave (
  id uuid primary key default gen_random_uuid(),
  objetivo_id uuid not null references public.objetivos_empresa(id) on delete cascade,
  titulo text not null check (length(btrim(titulo)) between 2 and 200),
  formula text check (length(formula) <= 500),
  -- numero: valor medido; entrega: feito ou não feito (base 0, meta 1)
  tipo text not null default 'numero' check (tipo in ('numero', 'entrega')),
  unidade text not null default '' check (length(unidade) <= 20),
  direcao text not null default 'subir' check (direcao in ('subir', 'descer')),
  base numeric, base_texto text, meta numeric, meta_texto text,
  -- metas de passagem do plano, para mostrar: [{mes, texto}]
  marcos jsonb not null default '[]'::jsonb,
  -- manual: a empresa mede; as outras saem das vendas lançadas em Resultados
  fonte text not null default 'manual' check (fonte in ('manual', 'faturamento', 'ticket', 'conversao', 'por_vendedor')),
  frequencia text, responsavel text, prazo date, ordem int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resultados_chave_objetivo on public.resultados_chave (objetivo_id);

create table public.medicoes_resultado (
  id uuid primary key default gen_random_uuid(),
  resultado_id uuid not null references public.resultados_chave(id) on delete cascade,
  data date not null default public.hoje(),
  valor numeric not null,
  nota text check (length(nota) <= 500),
  criado_por uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (resultado_id, data)
);

-- Vendas por mês e por vendedor. vendedor vazio = venda sem vendedor informado
create table public.vendas_empresa (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references public.parceiros(id) on delete cascade,
  mes date not null check (mes = date_trunc('month', mes)::date),
  vendedor text not null default '' check (length(vendedor) <= 120),
  valor numeric not null check (abs(valor) < 1e12),
  vendas int check (vendas >= 0),
  propostas int check (propostas >= 0),
  origem text not null default 'manual' check (origem in ('manual', 'planilha')),
  criado_por uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index vendas_empresa_chave on public.vendas_empresa (parceiro_id, mes, lower(vendedor));

create table public.metas_venda_empresa (
  parceiro_id uuid not null references public.parceiros(id) on delete cascade,
  mes date not null check (mes = date_trunc('month', mes)::date),
  valor numeric not null check (valor > 0 and valor < 1e12),
  primary key (parceiro_id, mes)
);

alter table public.parceiros add column compartilha_resultado boolean not null default false;
comment on column public.parceiros.compartilha_resultado is 'A empresa deixa o parceiro que a indicou ver quanto o faturamento mudou, em percentual';

alter table public.tarefas_empresa
  add column inicio date,
  add column prazo_plano date,
  add column objetivo_id uuid references public.objetivos_empresa(id) on delete set null;
comment on column public.tarefas_empresa.prazo_plano is 'O prazo combinado no plano, para o cronograma mostrar o que mudou';

-- ------------------------------------------------------------------ acesso direto: só leitura; a escrita passa pelas funções
alter table public.objetivos_empresa enable row level security;
alter table public.resultados_chave enable row level security;
alter table public.medicoes_resultado enable row level security;
alter table public.vendas_empresa enable row level security;
alter table public.metas_venda_empresa enable row level security;
create policy oe_interno on public.objetivos_empresa for select to authenticated using (public.is_interno());
create policy rc_interno on public.resultados_chave for select to authenticated using (public.is_interno());
create policy mr_interno on public.medicoes_resultado for select to authenticated using (public.is_interno());
create policy ve_interno on public.vendas_empresa for select to authenticated using (public.is_interno());
create policy mv_interno on public.metas_venda_empresa for select to authenticated using (public.is_interno());
revoke all on public.objetivos_empresa, public.resultados_chave, public.medicoes_resultado, public.vendas_empresa, public.metas_venda_empresa from anon, authenticated;
grant select on public.objetivos_empresa, public.resultados_chave, public.medicoes_resultado, public.vendas_empresa, public.metas_venda_empresa to authenticated;
grant all on public.objetivos_empresa, public.resultados_chave, public.medicoes_resultado, public.vendas_empresa, public.metas_venda_empresa to service_role;

-- ------------------------------------------------------------------ quem está pedindo
-- A Wise diz qual empresa; a empresa só chega na dela
create function public._empresa_do_projeto(p_parceiro uuid, p_escreve boolean default false)
returns uuid language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid;
begin
  if public.is_interno() then
    if p_parceiro is null then raise exception 'Diga qual é a empresa.' using errcode = 'P0001'; end if;
    return p_parceiro;
  end if;
  v := public.parceiro_atual();
  if v is null or (p_parceiro is not null and p_parceiro <> v) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_escreve and not public.is_responsavel_parceiro() then
    raise exception 'Só a conta principal da empresa pode mudar isso.' using errcode = '42501';
  end if;
  return v;
end $$;

create function public._ve_valores() returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.is_interno() or public.is_responsavel_parceiro()
$$;

create function public._plano_atual(p_emp uuid) returns public.planos_empresa language sql stable security definer set search_path to 'public' as $$
  select pl from public.planos_empresa pl where pl.parceiro_id = p_emp and pl.situacao = 'publicado' order by pl.publicado_em desc nulls last limit 1
$$;

-- O primeiro mês do "depois": o do início do plano, ou o seguinte quando o plano começou na segunda quinzena
create function public._mes_do_plano(p_emp uuid) returns date language sql stable security definer set search_path to 'public' as $$
  select (date_trunc('month', i) + case when extract(day from i) > 15 then interval '1 month' else interval '0' end)::date from (select (public._plano_atual(p_emp)).inicio i) x
$$;

-- ------------------------------------------------------------------ vendas: mês a mês e por período
-- fase: antes ou depois do início do plano. O mês em aberto fica como parcial e não entra nas médias
create function public._vendas_mes(p_emp uuid)
returns table (mes date, valor numeric, vendas bigint, propostas bigint, vendas_com_proposta bigint, valor_com_vendas numeric, vendedores bigint, valor_nomeado numeric, fase text, parcial boolean)
language sql stable security definer set search_path to 'public' as $$
  select v.mes, sum(v.valor), sum(v.vendas), sum(v.propostas), sum(v.vendas) filter (where v.propostas > 0), sum(v.valor) filter (where v.vendas > 0),
         count(*) filter (where v.vendedor <> '' and v.valor > 0), sum(v.valor) filter (where v.vendedor <> ''),
         case when v.mes >= (select public._mes_do_plano(p_emp)) then 'depois' else 'antes' end,
         v.mes >= date_trunc('month', public.hoje())::date
    from public.vendas_empresa v where v.parceiro_id = p_emp group by v.mes
$$;

create function public._vendas_periodo(p_emp uuid, p_fase text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  with m as (select * from public._vendas_mes(p_emp) x where x.fase = p_fase and not x.parcial order by x.mes desc limit case when p_fase = 'antes' then 12 end)
  select case when count(*) = 0 then null else jsonb_build_object(
    'meses', count(*), 'de', min(mes), 'ate', max(mes),
    'faturamento', round(avg(valor), 2),
    'vendedores', case when sum(vendedores) > 0 then round(avg(vendedores) filter (where vendedores > 0), 1) end,
    'por_vendedor', round(sum(valor_nomeado) / nullif(sum(vendedores), 0), 2),
    'ticket', round(sum(valor_com_vendas) / nullif(sum(vendas), 0), 2),
    'conversao', round(100.0 * sum(vendas_com_proposta) / nullif(sum(propostas), 0), 1)) end
  from m
$$;

create function public._variacao(a numeric, b numeric) returns numeric language sql immutable as $$
  select case when a > 0 and b is not null then round(100 * (b - a) / a, 1) end
$$;

-- ------------------------------------------------------------------ resultados-chave com o valor de hoje e o avanço
create function public._resultados_calculados(p_emp uuid)
returns table (id uuid, objetivo_id uuid, base numeric, atual numeric, medido_em date, pct numeric, medir boolean)
language sql stable security definer set search_path to 'public' as $$
  with per as (select public._vendas_periodo(p_emp, 'antes') a),
  ult as (select * from public._vendas_mes(p_emp) x where x.fase = 'depois' and not x.parcial order by x.mes desc limit 1),
  r as (
    select k.*, o.inicio o_inicio from public.resultados_chave k join public.objetivos_empresa o on o.id = k.objetivo_id
     where o.parceiro_id = p_emp and o.arquivado_em is null
  ), c as (
    select r.id, r.objetivo_id, r.tipo, r.meta, r.direcao, r.fonte, r.frequencia, r.o_inicio,
      case when r.fonte = 'manual' then coalesce(r.base, (select m.valor from public.medicoes_resultado m where m.resultado_id = r.id order by m.data limit 1))
           else coalesce((per.a ->> case r.fonte when 'faturamento' then 'faturamento' when 'ticket' then 'ticket' when 'conversao' then 'conversao' else 'por_vendedor' end)::numeric, r.base) end base,
      case r.fonte
        when 'manual' then (select m.valor from public.medicoes_resultado m where m.resultado_id = r.id order by m.data desc limit 1)
        when 'faturamento' then ult.valor
        when 'ticket' then round(ult.valor_com_vendas / nullif(ult.vendas, 0), 2)
        when 'conversao' then round(100.0 * ult.vendas_com_proposta / nullif(ult.propostas, 0), 1)
        else round(ult.valor_nomeado / nullif(ult.vendedores, 0), 2) end atual,
      case when r.fonte = 'manual' then (select max(m.data) from public.medicoes_resultado m where m.resultado_id = r.id) else ult.mes end medido_em
    from r cross join per left join ult on true
  )
  select c.id, c.objetivo_id, c.base, c.atual, c.medido_em,
    case when c.atual is null or c.meta is null then null
         when c.direcao = 'subir' and c.atual >= c.meta or c.direcao = 'descer' and c.atual <= c.meta then 100
         when c.base is null or c.base = c.meta then 0
         else round(greatest(0, least(100, 100 * (c.atual - c.base) / (c.meta - c.base)))) end,
    -- Hora de medir: já começou, ainda não chegou à meta e a última medição passou do ritmo combinado
    c.fonte = 'manual' and coalesce(c.o_inicio, public.hoje()) <= public.hoje()
      and not (c.atual is not null and c.meta is not null and (c.direcao = 'subir' and c.atual >= c.meta or c.direcao = 'descer' and c.atual <= c.meta))
      and (c.medido_em is null or c.medido_em < public.hoje() - case when c.frequencia ~* 'di[aá]ri|seman' then 8 when c.frequencia ~* 'trimes' then 92 else 32 end)
  from c
$$;

-- Avanço de cada objetivo: a média dos resultados. O que ainda não foi medido conta zero, para o número não parecer melhor do que é.
-- Objetivo sem nenhum resultado para medir anda pelas tarefas ligadas a ele
create function public._objetivos_calculados(p_emp uuid)
returns table (id uuid, pct numeric, medidos bigint, total bigint, medir bigint, situacao text, por_tarefas boolean)
language sql stable security definer set search_path to 'public' as $$
  with x as (
    select o.id, o.inicio, o.prazo, count(r.id) total, count(r.pct) medidos, count(*) filter (where r.medir) medir,
           case when count(r.id) > 0 then round(avg(coalesce(r.pct, 0)) filter (where r.id is not null))
                else (select round(100.0 * count(*) filter (where t.status = 'feito') / nullif(count(*), 0)) from public.tarefas_empresa t where t.objetivo_id = o.id) end pct
      from public.objetivos_empresa o left join public._resultados_calculados(p_emp) r on r.objetivo_id = o.id
     where o.parceiro_id = p_emp and o.arquivado_em is null group by o.id
  ), t as (
    select x.*, case when inicio is null or prazo is null or prazo <= inicio then null
                     else greatest(0, least(100, 100.0 * (public.hoje() - inicio) / (prazo - inicio))) end tempo from x
  )
  select id, pct, medidos, total, medir,
    case when pct >= 100 then 'concluido'
         when inicio > public.hoje() then 'futuro'
         when pct is null or (total > 0 and medidos = 0) then 'sem_medida'
         when prazo < public.hoje() then 'atrasado'
         when tempo is null or pct >= tempo - 15 then 'no_ritmo'
         when pct >= tempo - 40 then 'atencao' else 'atrasado' end,
    total = 0 and pct is not null
  from t
$$;

-- ------------------------------------------------------------------ objetivos a partir do plano
-- "até 20%", "R$ 3.250", "64%": só textos que são um número só. Qualquer outra coisa fica como texto, sem adivinhar
create function public._numero_do_texto(t text) returns numeric language sql immutable as $$
  select case when btrim(regexp_replace(coalesce(t, ''), '\s*\[[^\]]*\]', '', 'g')) ~* '^(at[eé]\s+)?(R\$\s*)?\d{1,3}(\.?\d{3})*(,\d+)?\s*%?$'
    then replace(replace(substring(t from '\d[\d.]*(?:,\d+)?'), '.', ''), ',', '.')::numeric end
$$;

create function public._objetivos_do_plano(p_plano uuid) returns int
language plpgsql security definer set search_path to 'public' as $$
declare
  pl public.planos_empresa; m record; i record; s record; v_obj uuid; v_ord int := 0; k int; v_n int := 0;
  v_tab jsonb; o jsonb; r jsonb; v_meta numeric; v_txt text; v_m int; v_base numeric; v_prazo date; v_lig jsonb := '[]'::jsonb;
begin
  select * into pl from public.planos_empresa where id = p_plano;
  if pl.parceiro_id is null or pl.conteudo is null or exists (select 1 from public.objetivos_empresa where plano_id = p_plano) then return 0; end if;
  create temp table if not exists _mes_plano (mes int, tema text, objetivo text, ini date, fim date, saida jsonb) on commit drop;
  truncate _mes_plano;
  insert into _mes_plano
  select x.mes, x.tema, x.objetivo, x.ini, greatest(x.fim, x.ini), x.saida from (
    select nullif(e->>'mes', '')::int mes, nullif(btrim(e->>'tema'), '') tema, nullif(btrim(e->>'objetivo_de_negocio'), '') objetivo,
      case when e->>'inicio' ~ '^\d{4}-\d{2}-\d{2}$' then (e->>'inicio')::date else pl.inicio + 30 * ((e->>'mes')::int - 1) end ini,
      case when e->>'fim' ~ '^\d{4}-\d{2}-\d{2}$' then (e->>'fim')::date else pl.inicio + 30 * (e->>'mes')::int - 1 end fim,
      case when jsonb_typeof(e->'indicadores_saida') = 'array' then e->'indicadores_saida' else '[]'::jsonb end saida
    from jsonb_array_elements(case when jsonb_typeof(pl.conteudo->'roteiro') = 'array' then pl.conteudo->'roteiro' else '[]'::jsonb end) e
    where e->>'mes' ~ '^\d+$') x;

  -- O consultor pode escrever os objetivos no próprio plano (chave okrs); sem isso, saem do objetivo de cada mês e dos indicadores
  if jsonb_typeof(pl.conteudo->'okrs') = 'array' then
    for o in select * from jsonb_array_elements(pl.conteudo->'okrs') loop
      continue when length(btrim(coalesce(o->>'titulo', ''))) < 3;
      v_ord := v_ord + 1; k := 0;
      insert into public.objetivos_empresa (parceiro_id, plano_id, mes, titulo, por_que, inicio, prazo, ordem)
      values (pl.parceiro_id, p_plano, case when o->>'mes_inicio' = o->>'mes_fim' then (o->>'mes_inicio')::int end, left(btrim(o->>'titulo'), 300), left(o->>'por_que', 1000),
        coalesce((select ini from _mes_plano where mes::text = o->>'mes_inicio'), pl.inicio), coalesce((select fim from _mes_plano where mes::text = o->>'mes_fim'), pl.fim), v_ord)
      returning id into v_obj;
      for r in select * from jsonb_array_elements(case when jsonb_typeof(o->'resultados') = 'array' then o->'resultados' else '[]'::jsonb end) loop
        continue when length(btrim(coalesce(r->>'titulo', ''))) < 2;
        k := k + 1;
        v_base := case when jsonb_typeof(r->'base') = 'number' then (r->>'base')::numeric end;
        v_meta := case when jsonb_typeof(r->'meta') = 'number' then (r->>'meta')::numeric end;
        insert into public.resultados_chave (objetivo_id, titulo, formula, tipo, unidade, direcao, base, meta, fonte, frequencia, responsavel, prazo, ordem)
        values (v_obj, left(btrim(r->>'titulo'), 200), left(r->>'formula', 500), case when r->>'tipo' = 'entrega' then 'entrega' else 'numero' end, left(coalesce(r->>'unidade', ''), 20),
          case when r->>'direcao' in ('subir', 'descer') then r->>'direcao' when v_meta < v_base then 'descer' else 'subir' end,
          case when r->>'tipo' = 'entrega' then 0 else v_base end, case when r->>'tipo' = 'entrega' then 1 else v_meta end,
          case when r->>'fonte' in ('faturamento', 'ticket', 'conversao', 'por_vendedor') then r->>'fonte' else 'manual' end, r->>'frequencia', r->>'responsavel',
          (select prazo from public.objetivos_empresa where id = v_obj), k);
      end loop;
      update public.tarefas_empresa t set objetivo_id = v_obj where t.plano_id = p_plano and t.objetivo_id is null
         and t.mes between coalesce(nullif(o->>'mes_inicio', '')::int, 1) and coalesce(nullif(o->>'mes_fim', '')::int, 99);
    end loop;
    return v_ord;
  end if;

  v_tab := case when jsonb_typeof(pl.conteudo #> '{indicadores,tabela}') = 'array' then pl.conteudo #> '{indicadores,tabela}' else '[]'::jsonb end;
  -- Cada indicador fica no mês que o cita como número de saída: primeiro o nome igual, depois o que começa pelo nome dele
  for i in select x.e, x.n, lower(btrim(regexp_replace(x.e->>'indicador', '\s*\(.*?\)', '', 'g'))) nome from jsonb_array_elements(v_tab) with ordinality x(e, n) loop
    select min(mp.mes) into v_m from _mes_plano mp, jsonb_array_elements_text(mp.saida) t where lower(btrim(regexp_replace(t, '\s*\(.*?\)', '', 'g'))) = i.nome;
    if v_m is null then
      select max(mp.mes) into v_m from _mes_plano mp, jsonb_array_elements_text(mp.saida) t where i.nome <> '' and starts_with(lower(t), i.nome || ' ');
    end if;
    v_lig := v_lig || jsonb_build_object('n', i.n, 'nome', i.nome, 'mes', v_m);
  end loop;

  for m in select * from _mes_plano where coalesce(objetivo, tema) is not null
           union all select null, null, 'Chegar aos números combinados no plano', pl.inicio, pl.fim, '[]'::jsonb
            where exists (select 1 from jsonb_array_elements(v_lig) l where l->>'mes' is null)
           order by 1 nulls first loop
    v_ord := v_ord + 1; k := 0;
    insert into public.objetivos_empresa (parceiro_id, plano_id, mes, titulo, inicio, prazo, ordem)
    values (pl.parceiro_id, p_plano, m.mes, left(coalesce(m.objetivo, m.tema), 300), m.ini, greatest(m.fim, m.ini), v_ord) returning id into v_obj;
    for i in select x.e from jsonb_array_elements(v_tab) with ordinality x(e, n) join jsonb_array_elements(v_lig) l on (l->>'n')::int = x.n
              where (l->>'mes')::int is not distinct from m.mes and length(btrim(coalesce(x.e->>'indicador', ''))) >= 2 order by x.n loop
      k := k + 1;
      v_m := case when coalesce(i.e->>'meta_mes6', i.e->>'meta_mes6_texto') is not null then 6 else 3 end;
      v_txt := coalesce(i.e->>('meta_mes' || v_m || '_texto'), '');
      v_txt := btrim(regexp_replace(v_txt, '\s*\[[^\]]*\]', '', 'g'));
      v_meta := coalesce(case when jsonb_typeof(i.e->('meta_mes' || v_m)) = 'number' then (i.e->>('meta_mes' || v_m))::numeric end, public._numero_do_texto(v_txt));
      v_base := coalesce(case when jsonb_typeof(i.e->'linha_base') = 'number' then (i.e->>'linha_base')::numeric end, public._numero_do_texto(i.e->>'linha_base_texto'));
      v_prazo := coalesce((select fim from _mes_plano where mes = v_m), pl.fim);
      insert into public.resultados_chave (objetivo_id, titulo, formula, unidade, direcao, base, base_texto, meta, meta_texto, marcos, fonte, frequencia, responsavel, prazo, ordem)
      values (v_obj, left(btrim(i.e->>'indicador'), 200), left(i.e->>'formula', 500),
        left(coalesce(nullif(i.e->>'unidade', ''), case when v_txt ~ '%' then '%' when v_txt ~ 'R\$' then 'R$' else '' end), 20),
        case when v_meta < v_base or v_txt ~* '^at[eé]\M' or (v_base is null and i.e->>'indicador' ~* 'sem resposta|sem desfecho|tempo de|prazo de|ciclo|cancelamento|em aberto') then 'descer' else 'subir' end,
        v_base, case when v_base is null then nullif(btrim(regexp_replace(i.e->>'linha_base_texto', '\s*\[[^\]]*\]', '', 'g')), '') end, v_meta, case when v_meta is null then nullif(v_txt, '') end,
        case when v_m = 6 and coalesce(i.e->>'meta_mes3_texto', i.e->>'meta_mes3') is not null
             then jsonb_build_array(jsonb_build_object('mes', 3, 'texto', coalesce(i.e->>'meta_mes3_texto', i.e->>'meta_mes3'))) else '[]'::jsonb end,
        case when i.e->>'indicador' ~* '^faturamento (mensal|(do|por) m[eê]s)$' then 'faturamento' when i.e->>'indicador' ~* '^ticket m[eé]dio$' then 'ticket'
             when i.e->>'indicador' ~* '^(taxa de )?(fechamento|convers[aã]o)( de propostas)?$' then 'conversao' else 'manual' end,
        i.e->>'frequencia', i.e->>'responsavel', v_prazo, k);
      v_n := v_n + 1;
    end loop;
    -- Número de saída que não está na tabela de indicadores vira entrega: feito ou não feito até o fim do mês
    for s in select t.t from jsonb_array_elements_text(m.saida) with ordinality t(t, n)
              where length(btrim(t.t)) >= 2 and not exists (select 1 from jsonb_array_elements(v_lig) l where (l->>'mes')::int = m.mes
                and (lower(btrim(regexp_replace(t.t, '\s*\(.*?\)', '', 'g'))) = l->>'nome' or starts_with(lower(t.t), (l->>'nome') || ' '))) order by t.n loop
      k := k + 1;
      insert into public.resultados_chave (objetivo_id, titulo, tipo, base, meta, prazo, ordem) values (v_obj, left(btrim(s.t), 200), 'entrega', 0, 1, m.fim, k);
    end loop;
    if m.mes is not null then
      update public.tarefas_empresa set objetivo_id = v_obj where plano_id = p_plano and mes = m.mes and objetivo_id is null;
    end if;
  end loop;
  return v_ord;
end $$;

-- A meta em escada do plano vira a meta de cada mês, sem mexer no que a empresa já definiu
create function public._metas_do_plano(p_plano uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare pl public.planos_empresa; e jsonb; v_ini date; n int := 0; v_nomes text[] := array['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
begin
  select * into pl from public.planos_empresa where id = p_plano;
  if pl.parceiro_id is null or jsonb_typeof(pl.conteudo #> '{meta_escada,escada}') is distinct from 'array' then return; end if;
  v_ini := date_trunc('month', coalesce(pl.gerado_em, pl.publicado_em, now()) at time zone 'America/Sao_Paulo')::date;
  -- O primeiro degrau é o mês em que o plano foi escrito; se o nome não bater, não há como saber o ano
  if v_nomes[extract(month from v_ini)::int] is distinct from lower(pl.conteudo #>> '{meta_escada,escada,0,mes}') then return; end if;
  for e in select * from jsonb_array_elements(pl.conteudo #> '{meta_escada,escada}') loop
    if jsonb_typeof(e->'valor') = 'number' and (e->>'valor')::numeric > 0 then
      insert into public.metas_venda_empresa values (pl.parceiro_id, (v_ini + make_interval(months => n))::date, (e->>'valor')::numeric) on conflict do nothing;
    end if;
    n := n + 1;
  end loop;
end $$;

create function public.trg_plano_vira_projeto() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  update public.objetivos_empresa set arquivado_em = now() where parceiro_id = new.parceiro_id and plano_id <> new.id and arquivado_em is null;
  -- O plano publica mesmo que os objetivos não possam ser montados; a empresa cria os dela
  begin
    perform public._objetivos_do_plano(new.id);
    perform public._metas_do_plano(new.id);
  exception when others then raise warning 'Objetivos do plano % não montados: %', new.id, sqlerrm;
  end;
  return null;
end $$;
create trigger t_plano_vira_projeto after update of situacao on public.planos_empresa
  for each row when (new.situacao = 'publicado' and old.situacao is distinct from 'publicado' and new.parceiro_id is not null) execute function public.trg_plano_vira_projeto();

-- ------------------------------------------------------------------ tarefas: começo, prazo do plano e objetivo
create or replace function public.trg_tarefa_empresa() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare
  v_lider boolean := auth.uid() is null or public.is_interno() or public.is_responsavel_parceiro();
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.is_interno() then
    -- A empresa muda andamento, dono, começo e prazo; o resto vem do plano. Quem concluiu é sempre quem marcou.
    new.plano_id := old.plano_id; new.parceiro_id := old.parceiro_id; new.acao_id := old.acao_id; new.mes := old.mes;
    new.sugestao := old.sugestao; new.sugestao_em := old.sugestao_em; new.criado_por := old.criado_por;
    new.concluida_por := old.concluida_por; new.prazo_plano := old.prazo_plano;
    if not v_lider then
      -- Conta de unidade: só mexe nas próprias tarefas (ou nas da empresa) e não troca a conta dona nem o objetivo
      if old.responsavel_perfil_id is not null and old.responsavel_perfil_id <> auth.uid() then
        raise exception 'Esta tarefa é de outra conta.' using errcode = '42501';
      end if;
      new.responsavel_perfil_id := old.responsavel_perfil_id; new.objetivo_id := old.objetivo_id;
    end if;
  end if;
  if tg_op = 'INSERT' then
    if not v_lider then new.responsavel_perfil_id := auth.uid(); end if;
    new.prazo_plano := case when new.plano_id is not null then coalesce(new.prazo_plano, new.prazo) end;
  end if;
  if new.objetivo_id is not null and (tg_op = 'INSERT' or new.objetivo_id is distinct from old.objetivo_id)
     and not exists (select 1 from public.objetivos_empresa o where o.id = new.objetivo_id and o.parceiro_id = new.parceiro_id) then
    raise exception 'Este objetivo é de outra empresa.' using errcode = '42501';
  end if;
  if new.inicio > new.prazo then new.inicio := new.prazo; end if;
  if new.status = 'feito' and (tg_op = 'INSERT' or old.status <> 'feito') then
    new.concluida_em := now();
    new.concluida_por := auth.uid();
  end if;
  if new.status <> 'feito' then new.concluida_em := null; new.concluida_por := null; end if;
  return new;
end $$;

-- ------------------------------------------------------------------ leitura: objetivos
create function public.objetivos_empresa(p_parceiro uuid default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro); v_ve boolean := public._ve_valores();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', o.id, 'titulo', o.titulo, 'por_que', o.por_que, 'mes', o.mes, 'inicio', o.inicio, 'prazo', o.prazo, 'do_plano', o.plano_id is not null,
      'pct', c.pct, 'situacao', c.situacao, 'medir', c.medir, 'por_tarefas', c.por_tarefas,
      'tarefas', (select jsonb_build_object('total', count(*), 'feitas', count(*) filter (where t.status = 'feito')) from public.tarefas_empresa t where t.objetivo_id = o.id),
      'resultados', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'titulo', k.titulo, 'formula', k.formula, 'tipo', k.tipo, 'unidade', k.unidade, 'direcao', k.direcao,
          'fonte', k.fonte, 'frequencia', k.frequencia, 'responsavel', k.responsavel, 'prazo', k.prazo, 'pct', r.pct, 'medido_em', r.medido_em, 'medir', r.medir,
          'reservado', k.fonte <> 'manual' and not v_ve,
          'base', case when k.fonte = 'manual' or v_ve then r.base end, 'atual', case when k.fonte = 'manual' or v_ve then r.atual end,
          'meta', case when k.fonte = 'manual' or v_ve then k.meta end,
          'base_texto', case when k.fonte = 'manual' or v_ve then k.base_texto end, 'meta_texto', case when k.fonte = 'manual' or v_ve then k.meta_texto end,
          'marcos', case when k.fonte = 'manual' or v_ve then k.marcos else '[]'::jsonb end,
          'historico', coalesce((select jsonb_agg(jsonb_build_object('data', h.data, 'valor', h.valor, 'nota', h.nota) order by h.data) from public.medicoes_resultado h where h.resultado_id = k.id), '[]'::jsonb)
        ) order by k.ordem, k.created_at) from public.resultados_chave k join public._resultados_calculados(v) r on r.id = k.id where k.objetivo_id = o.id), '[]'::jsonb)
    ) order by o.ordem, o.created_at)
    from public.objetivos_empresa o join public._objetivos_calculados(v) c on c.id = o.id), '[]'::jsonb);
end $$;

-- ------------------------------------------------------------------ escrita: objetivos, resultados e medições
create function public.objetivo_salvar(p jsonb, p_parceiro uuid default null) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro, true); v_id uuid := nullif(p->>'id', '')::uuid;
begin
  if length(btrim(coalesce(p->>'titulo', ''))) < 3 then raise exception 'Escreva o objetivo.' using errcode = 'P0001'; end if;
  if nullif(p->>'inicio', '')::date > nullif(p->>'prazo', '')::date then raise exception 'O fim precisa ser depois do começo.' using errcode = 'P0001'; end if;
  if v_id is null then
    if (select count(*) from public.objetivos_empresa where parceiro_id = v and arquivado_em is null) >= 30 then raise exception 'Já são 30 objetivos. Apague um antes de criar outro.' using errcode = 'P0001'; end if;
    insert into public.objetivos_empresa (parceiro_id, titulo, por_que, inicio, prazo, ordem, criado_por)
    values (v, btrim(p->>'titulo'), nullif(btrim(p->>'por_que'), ''), nullif(p->>'inicio', '')::date, nullif(p->>'prazo', '')::date,
      coalesce((select max(ordem) + 1 from public.objetivos_empresa where parceiro_id = v and arquivado_em is null), 1), auth.uid()) returning id into v_id;
  else
    update public.objetivos_empresa set titulo = btrim(p->>'titulo'), por_que = nullif(btrim(p->>'por_que'), ''), inicio = nullif(p->>'inicio', '')::date, prazo = nullif(p->>'prazo', '')::date, updated_at = now()
     where id = v_id and parceiro_id = v and arquivado_em is null;
    if not found then raise exception 'Objetivo não encontrado.' using errcode = 'P0001'; end if;
  end if;
  return v_id;
end $$;

create function public.objetivo_apagar(p_id uuid, p_parceiro uuid default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro, true);
begin
  update public.objetivos_empresa set arquivado_em = now() where id = p_id and parceiro_id = v and arquivado_em is null;
  if not found then raise exception 'Objetivo não encontrado.' using errcode = 'P0001'; end if;
end $$;

create function public.resultado_salvar(p jsonb, p_parceiro uuid default null) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro, true); v_id uuid := nullif(p->>'id', '')::uuid; v_obj uuid := nullif(p->>'objetivo_id', '')::uuid;
  v_tipo text := case when p->>'tipo' = 'entrega' then 'entrega' else 'numero' end;
  v_base numeric := nullif(p->>'base', '')::numeric; v_meta numeric := nullif(p->>'meta', '')::numeric; v_fonte text := coalesce(nullif(p->>'fonte', ''), 'manual');
begin
  if v_id is not null then select objetivo_id into v_obj from public.resultados_chave where id = v_id; end if;
  if not exists (select 1 from public.objetivos_empresa where id = v_obj and parceiro_id = v and arquivado_em is null) then raise exception 'Objetivo não encontrado.' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p->>'titulo', ''))) < 2 then raise exception 'Diga o que vai ser medido.' using errcode = 'P0001'; end if;
  if v_tipo = 'entrega' then v_base := 0; v_meta := 1; v_fonte := 'manual'; end if;
  if v_meta is null then raise exception 'Diga aonde quer chegar.' using errcode = 'P0001'; end if;
  if v_id is null then
    if (select count(*) from public.resultados_chave where objetivo_id = v_obj) >= 12 then raise exception 'Já são 12 resultados neste objetivo.' using errcode = 'P0001'; end if;
    insert into public.resultados_chave (objetivo_id, titulo, tipo, unidade, direcao, base, meta, fonte, frequencia, responsavel, prazo, ordem)
    values (v_obj, btrim(p->>'titulo'), v_tipo, coalesce(p->>'unidade', ''), case when p->>'direcao' = 'descer' then 'descer' else 'subir' end, v_base, v_meta, v_fonte,
      nullif(p->>'frequencia', ''), nullif(btrim(p->>'responsavel'), ''), nullif(p->>'prazo', '')::date, coalesce((select max(ordem) + 1 from public.resultados_chave where objetivo_id = v_obj), 1))
    returning id into v_id;
  else
    update public.resultados_chave set titulo = btrim(p->>'titulo'), tipo = v_tipo, unidade = coalesce(p->>'unidade', ''), direcao = case when p->>'direcao' = 'descer' then 'descer' else 'subir' end,
      base = v_base, base_texto = case when v_base is null then base_texto end, meta = v_meta, meta_texto = null, fonte = v_fonte, frequencia = nullif(p->>'frequencia', ''),
      responsavel = nullif(btrim(p->>'responsavel'), ''), prazo = nullif(p->>'prazo', '')::date, updated_at = now() where id = v_id;
  end if;
  return v_id;
end $$;

create function public.resultado_apagar(p_id uuid, p_parceiro uuid default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro, true);
begin
  delete from public.resultados_chave k using public.objetivos_empresa o where k.id = p_id and o.id = k.objetivo_id and o.parceiro_id = v;
  if not found then raise exception 'Resultado não encontrado.' using errcode = 'P0001'; end if;
end $$;

-- Várias medições de uma vez: a rotina é abrir, digitar os números da semana e salvar. Qualquer conta da empresa mede
create function public.resultados_medir(p_medicoes jsonb, p_data date default null, p_parceiro uuid default null) returns int
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro); e jsonb; n int := 0; v_data date := coalesce(p_data, public.hoje());
begin
  if v_data > public.hoje() then raise exception 'A data não pode ser no futuro.' using errcode = 'P0001'; end if;
  for e in select * from jsonb_array_elements(p_medicoes) loop
    if not exists (select 1 from public.resultados_chave k join public.objetivos_empresa o on o.id = k.objetivo_id
                    where k.id = (e->>'id')::uuid and o.parceiro_id = v and o.arquivado_em is null and k.fonte = 'manual') then
      raise exception 'Resultado não encontrado.' using errcode = 'P0001';
    end if;
    insert into public.medicoes_resultado (resultado_id, data, valor, nota, criado_por) values ((e->>'id')::uuid, v_data, (e->>'valor')::numeric, nullif(btrim(e->>'nota'), ''), auth.uid())
    on conflict (resultado_id, data) do update set valor = excluded.valor, nota = coalesce(excluded.nota, medicoes_resultado.nota), criado_por = excluded.criado_por, created_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

-- ------------------------------------------------------------------ cronograma
create function public.cronograma_empresa(p_parceiro uuid default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro); v_tudo boolean := public._ve_valores(); pl public.planos_empresa := public._plano_atual(v);
begin
  return (
    with meses as (
      select (e->>'mes')::int mes, e->>'tema' tema, e->>'objetivo_de_negocio' objetivo,
        case when e->>'inicio' ~ '^\d{4}-\d{2}-\d{2}$' then (e->>'inicio')::date else pl.inicio + 30 * ((e->>'mes')::int - 1) end inicio,
        case when e->>'fim' ~ '^\d{4}-\d{2}-\d{2}$' then (e->>'fim')::date else pl.inicio + 30 * (e->>'mes')::int - 1 end fim,
        case when jsonb_typeof(e #> '{ponto_verificacao,condicoes}') = 'array' then e #> '{ponto_verificacao,condicoes}' else '[]'::jsonb end verificar
      from jsonb_array_elements(case when jsonb_typeof(pl.conteudo->'roteiro') = 'array' then pl.conteudo->'roteiro' else '[]'::jsonb end) e where e->>'mes' ~ '^\d+$'
    ), dep as (
      select a->>'id' acao, d.d depende from jsonb_array_elements(case when jsonb_typeof(pl.conteudo->'roteiro') = 'array' then pl.conteudo->'roteiro' else '[]'::jsonb end) m,
        jsonb_array_elements(coalesce(m->'frentes', '[]'::jsonb)) f, jsonb_array_elements(coalesce(f->'acoes', '[]'::jsonb)) a,
        jsonb_array_elements_text(case when jsonb_typeof(a->'depende_de') = 'array' then a->'depende_de' else '[]'::jsonb end) d(d)
    ), t as (
      select x.* from public.tarefas_empresa x where x.parceiro_id = v and (v_tudo or x.responsavel_perfil_id is null or x.responsavel_perfil_id = auth.uid())
    ), liga as (
      select t.id, array_agg(distinct b.id) ids, max(b.prazo) fim from t join dep on dep.acao = t.acao_id join t b on b.plano_id = t.plano_id and b.acao_id = dep.depende and b.id <> t.id
          and b.responsavel_perfil_id is not distinct from t.responsavel_perfil_id
       where t.plano_id = pl.id group by t.id
    ), g as (
      -- Sem começo definido: do que ela depende, do início do mês do plano ou do esforço, o que vier por último, sem passar do prazo
      select t.*, l.ids, coalesce(t.inicio, least(t.prazo, greatest(t.prazo - case t.esforco when 'baixo' then 4 when 'alto' then 19 else 9 end,
          m.inicio, case when l.fim < t.prazo then l.fim + 1 end))) comeco
        from t left join liga l on l.id = t.id left join meses m on m.mes = t.mes and t.plano_id = pl.id
    )
    select jsonb_build_object('hoje', public.hoje(), 'inicio', pl.inicio, 'fim', pl.fim,
      'meses', coalesce((select jsonb_agg(to_jsonb(meses) order by mes) from meses), '[]'::jsonb),
      'tarefas', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'titulo', g.titulo, 'mes', g.mes, 'frente', g.frente, 'status', g.status, 'inicio', g.comeco, 'prazo', g.prazo,
          'prazo_plano', g.prazo_plano, 'desvio', case when g.prazo_plano is not null and g.prazo is not null then g.prazo - g.prazo_plano end, 'atrasada', g.status <> 'feito' and coalesce(g.prazo < public.hoje(), false),
          'dono', coalesce(nullif(btrim(g.responsavel_nome), ''), g.responsavel_cargo), 'conta', g.responsavel_perfil_id, 'objetivo_id', g.objetivo_id, 'depende', coalesce(to_jsonb(g.ids), '[]'::jsonb),
          'pode', v_tudo or g.responsavel_perfil_id is null or g.responsavel_perfil_id = auth.uid()) order by g.mes nulls last, g.comeco nulls last, g.prazo, g.ordem) from g), '[]'::jsonb)));
end $$;

-- ------------------------------------------------------------------ resultados: o antes e o depois
create function public.resultados_empresa(p_parceiro uuid default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro); a jsonb; d jsonb; pl public.planos_empresa; v_ref text;
begin
  if not public._ve_valores() then raise exception 'Só a conta principal da empresa vê as vendas.' using errcode = '42501'; end if;
  pl := public._plano_atual(v); a := public._vendas_periodo(v, 'antes'); d := public._vendas_periodo(v, 'depois');
  v_ref := case when d is not null then 'depois' else 'antes' end;
  return (
    with m as (select x.*, mt.valor meta from public._vendas_mes(v) x left join public.metas_venda_empresa mt on mt.parceiro_id = v and mt.mes = x.mes),
    -- As linhas que entram nas médias: até 12 meses antes, e todos os meses fechados depois
    base as (select e.*, m.fase from public.vendas_empresa e join m on m.mes = e.mes where e.parceiro_id = v and not m.parcial and (m.fase = 'depois' or m.mes >= (a->>'de')::date)),
    ref as (select sum(valor) total from base where fase = v_ref),
    vd as (
      select lower(vendedor) chave, (array_agg(vendedor order by mes desc))[1] nome,
        round(avg(valor) filter (where fase = 'antes'), 2) antes, round(avg(valor) filter (where fase = 'depois'), 2) depois,
        sum(valor) filter (where fase = v_ref) no_periodo, sum(vendas) filter (where fase = v_ref) vendas,
        round(sum(valor) filter (where fase = v_ref and vendas > 0) / nullif(sum(vendas) filter (where fase = v_ref), 0), 2) ticket,
        round(100.0 * sum(vendas) filter (where fase = v_ref and propostas > 0) / nullif(sum(propostas) filter (where fase = v_ref), 0), 1) conversao
      from base where vendedor <> '' group by lower(vendedor)
    )
    select jsonb_build_object('tem_dados', exists (select 1 from m), 'inicio_plano', pl.inicio, 'mes_plano', public._mes_do_plano(v), 'referencia', v_ref, 'antes', a, 'depois', d,
      'variacao', case when a is not null and d is not null then jsonb_build_object(
        'faturamento', public._variacao((a->>'faturamento')::numeric, (d->>'faturamento')::numeric), 'por_vendedor', public._variacao((a->>'por_vendedor')::numeric, (d->>'por_vendedor')::numeric),
        'ticket', public._variacao((a->>'ticket')::numeric, (d->>'ticket')::numeric), 'conversao', (d->>'conversao')::numeric - (a->>'conversao')::numeric,
        'vendedores', (d->>'vendedores')::numeric - (a->>'vendedores')::numeric) end,
      'serie', coalesce((select jsonb_agg(jsonb_build_object('mes', mes, 'valor', valor, 'meta', meta, 'vendedores', vendedores, 'vendas', vendas, 'propostas', propostas, 'fase', fase, 'parcial', parcial,
          'por_vendedor', round(valor_nomeado / nullif(vendedores, 0), 2), 'ticket', round(valor_com_vendas / nullif(vendas, 0), 2), 'conversao', round(100.0 * vendas_com_proposta / nullif(propostas, 0), 1)) order by mes)
        from (select * from m order by mes desc limit 24) m), '[]'::jsonb),
      'vendedores', coalesce((select jsonb_agg(jsonb_build_object('nome', nome, 'antes', antes, 'depois', depois, 'variacao', public._variacao(antes, depois), 'vendas', vendas, 'ticket', ticket,
          'conversao', conversao, 'parte', round(100 * no_periodo / nullif(ref.total, 0), 1)) order by no_periodo desc nulls last, nome) from vd, ref), '[]'::jsonb),
      'linhas', coalesce((select jsonb_agg(jsonb_build_object('mes', mes, 'vendedor', vendedor, 'valor', valor, 'vendas', vendas, 'propostas', propostas) order by mes desc, valor desc)
        from public.vendas_empresa where parceiro_id = v), '[]'::jsonb),
      'metas', coalesce((select jsonb_agg(jsonb_build_object('mes', mes, 'valor', valor) order by mes) from public.metas_venda_empresa where parceiro_id = v), '[]'::jsonb),
      'compartilha', (select compartilha_resultado from public.parceiros where id = v),
      'parceiro', (select o.nome_fantasia from public.parceiros p join public.parceiros o on o.id = p.parceiro_origem_id where p.id = v)));
end $$;

-- Os meses que vêm nas linhas são trocados por inteiro: reenviar a planilha corrige, não soma de novo
create function public.vendas_salvar(p_linhas jsonb, p_metas jsonb default '[]'::jsonb, p_apagar date[] default '{}', p_origem text default 'manual', p_parceiro uuid default null) returns int
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro, true); n int;
begin
  if jsonb_array_length(p_linhas) > 5000 then raise exception 'São linhas demais. Envie até 5 anos por vez.' using errcode = 'P0001'; end if;
  if exists (select 1 from jsonb_array_elements(p_linhas) e where (e->>'mes')::date > public.hoje() or (e->>'mes')::date < date '2000-01-01') then
    raise exception 'Há um mês fora do período. Confira as datas.' using errcode = 'P0001';
  end if;
  delete from public.vendas_empresa where parceiro_id = v and (mes = any (p_apagar) or mes in (select date_trunc('month', (e->>'mes')::date)::date from jsonb_array_elements(p_linhas) e));
  insert into public.vendas_empresa (parceiro_id, mes, vendedor, valor, vendas, propostas, origem, criado_por)
  select v, date_trunc('month', (e->>'mes')::date)::date, (array_agg(left(btrim(coalesce(e->>'vendedor', '')), 120)))[1], sum((e->>'valor')::numeric), sum(nullif(e->>'vendas', '')::int), sum(nullif(e->>'propostas', '')::int),
    case when p_origem = 'planilha' then 'planilha' else 'manual' end, auth.uid()
    from jsonb_array_elements(p_linhas) e group by 2, lower(left(btrim(coalesce(e->>'vendedor', '')), 120));
  get diagnostics n = row_count;
  delete from public.metas_venda_empresa where parceiro_id = v and mes in (select date_trunc('month', (e->>'mes')::date)::date from jsonb_array_elements(p_metas) e);
  insert into public.metas_venda_empresa (parceiro_id, mes, valor)
  select v, date_trunc('month', (e->>'mes')::date)::date, max((e->>'valor')::numeric) from jsonb_array_elements(p_metas) e where nullif(e->>'valor', '')::numeric > 0 group by 2;
  return n;
end $$;

create function public.compartilhar_resultado(p_sim boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public.parceiro_atual();
begin
  -- Quem autoriza é a empresa, e não a Wise por ela
  if v is null or not public.is_responsavel_parceiro() then raise exception 'Só a conta principal da empresa pode mudar isso.' using errcode = '42501'; end if;
  update public.parceiros set compartilha_resultado = coalesce(p_sim, false) where id = v;
end $$;

-- ------------------------------------------------------------------ o projeto num quadro só (Início, relatório e a tela da Wise)
create function public.projeto_empresa(p_parceiro uuid default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := public._empresa_do_projeto(p_parceiro); v_tudo boolean := public._ve_valores(); pl public.planos_empresa := public._plano_atual(v); a jsonb; d jsonb; v_fase text; v_etapa text; v_mes int; v_meses int; v_ult date;
begin
  select i.etapa into v_etapa from public.indicacoes i where i.empresa_id = v and i.sentido = 'parceiro_para_grupo' order by (i.etapa <> 'perdida') desc, i.created_at desc limit 1;
  v_fase := case when pl.id is not null then case when pl.fim < public.hoje() then 'fechamento' else 'execucao' end
                 when v_etapa = 'dados' then 'levantamento' when v_etapa in ('plano', 'proposta', 'fechada') then 'plano' else 'diagnostico' end;
  if pl.id is not null then
    select greatest(3, max((e->>'mes')::int)), (select max((x->>'mes')::int) from jsonb_array_elements(pl.conteudo->'roteiro') x where x->>'mes' ~ '^\d+$'
        and case when x->>'inicio' ~ '^\d{4}-\d{2}-\d{2}$' then (x->>'inicio')::date else pl.inicio + 30 * ((x->>'mes')::int - 1) end <= public.hoje())
      into v_meses, v_mes from jsonb_array_elements(pl.conteudo->'roteiro') e where e->>'mes' ~ '^\d+$';
  end if;
  if v_tudo then a := public._vendas_periodo(v, 'antes'); d := public._vendas_periodo(v, 'depois'); end if;
  select max(mes) into v_ult from public.vendas_empresa where parceiro_id = v and mes < date_trunc('month', public.hoje())::date;
  return jsonb_build_object('empresa', (select nome_fantasia from public.parceiros where id = v), 'fase', v_fase, 'hoje', public.hoje(),
    'plano', case when pl.id is not null then jsonb_build_object('inicio', pl.inicio, 'fim', pl.fim, 'meses', coalesce(v_meses, 3), 'mes', v_mes,
      'tema', (select x->>'tema' from jsonb_array_elements(pl.conteudo->'roteiro') x where x->>'mes' = coalesce(v_mes, 1)::text limit 1),
      'tempo', case when pl.fim > pl.inicio then greatest(0, least(100, round(100.0 * (public.hoje() - pl.inicio) / (pl.fim - pl.inicio)))) end) end,
    'tarefas', (select jsonb_build_object('total', count(*), 'feitas', count(*) filter (where status = 'feito'), 'atrasadas', count(*) filter (where status <> 'feito' and prazo < public.hoje()),
        'semana', count(*) filter (where status <> 'feito' and prazo between public.hoje() and public.hoje() + 7), 'previstas', count(*) filter (where coalesce(prazo_plano, prazo) < public.hoje()),
        'pct', case when count(*) > 0 then round(100.0 * count(*) filter (where status = 'feito') / count(*)) end)
      from public.tarefas_empresa t where t.parceiro_id = v and (v_tudo or t.responsavel_perfil_id is null or t.responsavel_perfil_id = auth.uid())),
    'objetivos', (select jsonb_build_object('total', count(*), 'concluidos', count(*) filter (where situacao = 'concluido'), 'risco', count(*) filter (where situacao in ('atencao', 'atrasado')),
        'medir', coalesce(sum(medir), 0), 'pct', round(avg(coalesce(pct, 0)))) from public._objetivos_calculados(v)),
    'vendas', case when v_tudo then jsonb_build_object('antes', a->'faturamento', 'agora', d->'faturamento', 'variacao', public._variacao((a->>'faturamento')::numeric, (d->>'faturamento')::numeric),
        'meses_depois', d->'meses', 'tem_dados', v_ult is not null,
        'falta_mes', case when v_ult is not null and v_ult < (date_trunc('month', public.hoje()) - interval '1 month')::date then (date_trunc('month', public.hoje()) - interval '1 month')::date end) end);
end $$;

-- ------------------------------------------------------------------ o que o parceiro que indicou vê: avanço, nunca valores
create function public._projeto_para_parceiro(p_emp uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with pl as (select (public._plano_atual(p_emp)).*),
  a as (select public._vendas_periodo(p_emp, 'antes') a, public._vendas_periodo(p_emp, 'depois') d),
  s as (select compartilha_resultado sim from public.parceiros where id = p_emp)
  select jsonb_build_object('inicio', pl.inicio, 'fim', pl.fim, 'fase', case when pl.fim < public.hoje() then 'fechamento' else 'execucao' end,
    'tempo', case when pl.fim > pl.inicio then greatest(0, least(100, round(100.0 * (public.hoje() - pl.inicio) / (pl.fim - pl.inicio)))) end,
    'objetivos', coalesce((select jsonb_agg(jsonb_build_object('titulo', o.titulo, 'pct', c.pct, 'situacao', c.situacao, 'prazo', o.prazo) order by o.ordem, o.created_at)
      from public.objetivos_empresa o join public._objetivos_calculados(p_emp) c on c.id = o.id), '[]'::jsonb),
    'resultado', case when s.sim then jsonb_build_object('variacao', public._variacao((a.a->>'faturamento')::numeric, (a.d->>'faturamento')::numeric), 'meses', a.d->'meses') end)
  from pl, a, s
$$;

do $$
declare v text := pg_get_functiondef('public._acompanhamento_do_cliente(uuid)'::regprocedure); v_novo text;
begin
  v_novo := replace(v, 'into v;
  return v;', 'into v;
  return v || jsonb_build_object(''projeto'', public._projeto_para_parceiro(v_emp));');
  if v_novo = v then raise exception 'Trecho não encontrado em _acompanhamento_do_cliente'; end if;
  execute v_novo;
end $$;

-- ------------------------------------------------------------------ quem pode chamar
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('_empresa_do_projeto', '_ve_valores', '_plano_atual', '_mes_do_plano', '_vendas_mes', '_vendas_periodo', '_variacao', '_resultados_calculados', '_objetivos_calculados', '_numero_do_texto', '_objetivos_do_plano',
     '_metas_do_plano', 'trg_plano_vira_projeto', '_projeto_para_parceiro', 'objetivos_empresa', 'objetivo_salvar', 'objetivo_apagar', 'resultado_salvar', 'resultado_apagar', 'resultados_medir',
     'cronograma_empresa', 'resultados_empresa', 'vendas_salvar', 'compartilhar_resultado', 'projeto_empresa') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text !~ '^(public\.)?(_|trg_)' then execute format('grant execute on function %s to authenticated', f); end if;
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- ------------------------------------------------------------------ planos que já estão publicados
update public.tarefas_empresa t set prazo_plano = coalesce((
    select (a->>'prazo')::date from public.planos_empresa pl, jsonb_array_elements(pl.conteudo->'roteiro') m, jsonb_array_elements(coalesce(m->'frentes', '[]'::jsonb)) f, jsonb_array_elements(coalesce(f->'acoes', '[]'::jsonb)) a
     where pl.id = t.plano_id and a->>'id' = t.acao_id and a->>'prazo' ~ '^\d{4}-\d{2}-\d{2}$' limit 1), t.prazo)
 where t.plano_id is not null;
select public._objetivos_do_plano(id), public._metas_do_plano(id) from public.planos_empresa where situacao = 'publicado' and parceiro_id is not null;

notify pgrst, 'reload schema';
