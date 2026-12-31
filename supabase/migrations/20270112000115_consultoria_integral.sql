-- Consultoria integral (31/12/2026). A carteira de cada consultor da Wise dentro do portal: os clientes, o diagnóstico pelos 8 pilares, o plano pelos
-- passos do método, as reuniões, as tarefas dos dois lados e os números. É outra coisa da consultoria do cliente do parceiro (planos_empresa,
-- tarefas_empresa), que a empresa executa sozinha a partir de um plano pronto: aqui quem conduz é o consultor, reunião a reunião.
--
-- Quem vê: o consultor vê a carteira dele e os clientes em que está como apoio; a Diretoria vê todas. Ninguém mais da Wise lê.
-- O cliente vê só o que é dele, por funções próprias, sem o nome das aulas nem dos passos do método.
-- O método (passos, tarefas-modelo e aulas) é interno: entra direto no banco, nunca no código do site nem nestas migrações.

-- ------------------------------------------------------------------ quem é consultor
alter table public.perfis add column atende_consultoria boolean not null default false;
comment on column public.perfis.atende_consultoria is 'Consultor da Wise: tem carteira na consultoria integral e abre o método';
alter table public.perfis add constraint perfis_consultor_interno check (not atende_consultoria or papel <> 'parceiro');

create function public.is_consultoria() returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select (atende_consultoria or is_diretor) and papel <> 'parceiro' from public.perfis where id = auth.uid() and ativo), false)
$$;

-- Só quem administra marca alguém como consultor (a mesma trava das outras marcações)
create function public.trg_perfil_consultoria() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.papel = 'parceiro' then new.atende_consultoria := false; end if;
  if tg_op = 'UPDATE' and new.atende_consultoria is distinct from old.atende_consultoria and auth.uid() is not null and not public.is_admin() then
    raise exception 'Somente administradores alteram papel e acesso.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger t_perfil_consultoria before insert or update on public.perfis for each row execute function public.trg_perfil_consultoria();

-- Texto sem travessão nem meia-risca, também no que é colado do Claude
create function public._sem_traco(t text) returns text language sql immutable as $$
  select nullif(btrim(regexp_replace(t, '\s*[' || chr(8212) || chr(8211) || ']\s*', ', ', 'g')), '')
$$;
-- Lista de textos de um jsonb, limpa
create function public._textos(j jsonb) returns text[] language sql immutable as $$
  select coalesce(array_agg(public._sem_traco(x) order by n) filter (where public._sem_traco(x) is not null), '{}')
    from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) with ordinality t(x, n)
$$;

-- ------------------------------------------------------------------ o método (só consultores)
create table public.metodo_pilares (
  n int primary key check (n between 1 and 20),
  nome text not null,
  -- como o cliente lê
  para_o_cliente text not null,
  o_que_e text
);
create table public.metodo_passos (
  n int primary key check (n between 1 and 99),
  titulo text not null,
  pilar int not null references public.metodo_pilares(n),
  objetivo text not null,
  -- o nome do passo no plano que o cliente vê
  para_o_cliente text not null,
  -- por_que, pronto_quando[], depende_de[], pauta[], perguntas[], indicadores[], riscos[]
  conteudo jsonb not null default '{}'::jsonb
);
create table public.metodo_aulas (
  codigo text primary key,
  fase int not null, ordem int not null,
  fase_nome text not null,
  titulo text not null,
  vimeo_id text not null,
  vimeo_h text,
  segundos int not null check (segundos > 0),
  resumo text not null,
  -- quando_usar, publico, ideias[], faca[], perguntas[], entregaveis[], ferramentas[], erros[], numeros[{regra, trecho}]
  conteudo jsonb not null default '{}'::jsonb
);
create table public.metodo_passo_aulas (
  passo int not null references public.metodo_passos(n) on delete cascade,
  aula text not null references public.metodo_aulas(codigo) on delete cascade,
  ordem int not null default 0,
  primary key (passo, aula)
);
create table public.metodo_tarefas (
  id uuid primary key default gen_random_uuid(),
  passo int not null references public.metodo_passos(n) on delete cascade,
  ordem int not null,
  -- um passo grande ocupa mais de uma reunião: em qual delas esta tarefa entra
  encontro int not null default 1 check (encontro between 1 and 20),
  titulo text not null check (length(btrim(titulo)) between 2 and 200),
  quem text not null check (quem in ('consultor', 'cliente', 'juntos')),
  momento text not null check (momento in ('antes', 'reuniao', 'depois')),
  como_fazer text[] not null default '{}',
  entregavel text,
  para_o_cliente text,
  aulas text[] not null default '{}',
  -- verdadeiro: completado pela equipe, a aula não diz
  sugestao boolean not null default false,
  unique (passo, ordem)
);
create table public.metodo_estudo (
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  aula text not null references public.metodo_aulas(codigo) on delete cascade,
  segundos int not null default 0 check (segundos between 0 and 86400),
  visto_em timestamptz,
  nota text check (length(nota) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (perfil_id, aula)
);

-- ------------------------------------------------------------------ a carteira
create table public.carteira_projetos (
  id uuid primary key default gen_random_uuid(),
  empresa text not null check (length(btrim(empresa)) between 2 and 160),
  -- a empresa no portal: preenchida quando o cliente ganha a área dele. Sem ela, só a Wise vê o projeto
  parceiro_id uuid unique references public.parceiros(id) on delete set null,
  consultor_id uuid not null references public.perfis(id),
  apoio uuid[] not null default '{}',
  situacao text not null default 'ativo' check (situacao in ('preparacao', 'ativo', 'pausado', 'encerrado')),
  situacao_motivo text check (length(situacao_motivo) <= 500),
  -- a consultoria de gestão comercial, ou só a implantação de um CRM: projeto curto, sem o diagnóstico dos 8 pilares
  tipo text not null default 'consultoria' check (tipo in ('consultoria', 'crm')),
  formato text check (formato in ('escopo_fechado', 'continuo')),
  -- sem cadência: ainda não combinada com o cliente
  cadencia text check (cadencia in ('semanal', 'quinzenal', 'mensal')),
  inicio date, fim_previsto date, encerrado_em date,
  segmento text check (length(segmento) <= 160), cidade text check (length(cidade) <= 120), site text check (length(site) <= 300), logo_url text check (length(logo_url) <= 500),
  -- [{nome, cargo, telefone, email, papel}]
  pessoas jsonb not null default '[]'::jsonb check (jsonb_typeof(pessoas) = 'array'),
  objetivo text check (length(objetivo) <= 2000),
  contexto text check (length(contexto) <= 20000),
  link_reuniao text check (link_reuniao is null or link_reuniao ~ '^https://'),
  pasta_url text check (pasta_url is null or pasta_url ~ '^https://'),
  plano_publicado_em timestamptz,
  demonstracao boolean not null default false,
  criado_por uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index carteira_projetos_consultor on public.carteira_projetos (consultor_id);

create table public.carteira_passos (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.carteira_projetos(id) on delete cascade,
  passo int references public.metodo_passos(n) on delete set null,
  titulo text not null check (length(btrim(titulo)) between 2 and 160),
  para_o_cliente text check (length(para_o_cliente) <= 600),
  situacao text not null default 'depois' check (situacao in ('depois', 'agora', 'feito', 'fora')),
  por_que text check (length(por_que) <= 1000),
  inicio date, fim date, concluido_em date,
  ordem int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (projeto_id, passo), check (inicio is null or fim is null or inicio <= fim)
);

create table public.carteira_reunioes (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.carteira_projetos(id) on delete cascade,
  tipo text not null default 'sessao' check (tipo in ('abertura', 'diagnostico', 'plano', 'sessao', 'balanco', 'encerramento')),
  titulo text check (length(titulo) <= 160),
  quando timestamptz not null,
  minutos int not null default 60 check (minutos between 10 and 600),
  local text check (length(local) <= 300),
  situacao text not null default 'marcada' check (situacao in ('marcada', 'realizada', 'cancelada')),
  pauta text[] not null default '{}',
  anotacoes text check (length(anotacoes) <= 60000),
  participantes text check (length(participantes) <= 500),
  resumo text check (length(resumo) <= 6000),
  decisoes text[] not null default '{}',
  gravacao_url text check (gravacao_url is null or gravacao_url ~ '^https://'),
  resumo_enviado_em timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index carteira_reunioes_quando on public.carteira_reunioes (projeto_id, quando);

create table public.carteira_tarefas (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.carteira_projetos(id) on delete cascade,
  passo_id uuid references public.carteira_passos(id) on delete set null,
  reuniao_id uuid references public.carteira_reunioes(id) on delete set null,
  modelo_id uuid references public.metodo_tarefas(id) on delete set null,
  quem text not null check (quem in ('consultor', 'cliente', 'juntos')),
  momento text check (momento in ('antes', 'reuniao', 'depois')),
  encontro int,
  titulo text not null check (length(btrim(titulo)) between 2 and 200),
  -- interno, do consultor
  como_fazer text[] not null default '{}',
  -- o que o cliente lê
  para_o_cliente text check (length(para_o_cliente) <= 2000),
  entregavel text check (length(entregavel) <= 300),
  aulas text[] not null default '{}',
  responsavel text check (length(responsavel) <= 120),
  prazo date,
  -- o prazo acompanha a data da reunião até alguém mudar à mão
  prazo_auto boolean not null default false,
  -- quantas vezes o prazo foi empurrado à mão: a partir da segunda, a tela mostra
  adiada int not null default 0,
  status text not null default 'a_fazer' check (status in ('a_fazer', 'fazendo', 'feito')),
  recado_cliente text check (length(recado_cliente) <= 2000),
  notas text check (length(notas) <= 6000),
  link text check (link is null or link ~ '^https://'),
  ordem int not null default 0,
  concluida_em timestamptz, concluida_por uuid references public.perfis(id) on delete set null,
  criado_por uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index carteira_tarefas_projeto on public.carteira_tarefas (projeto_id, status);

-- O diagnóstico pelos 8 pilares, de 0 a 3. Cada balanço faz um novo, e a tela compara com o primeiro
create table public.carteira_diagnosticos (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.carteira_projetos(id) on delete cascade,
  data date not null default public.hoje(),
  -- {"1": {nota, sintoma, causa, evidencia, hipotese}}
  notas jsonb not null default '{}'::jsonb check (jsonb_typeof(notas) = 'object'),
  resumo text check (length(resumo) <= 6000),
  decisoes text[] not null default '{}', alertas text[] not null default '{}', faltam text[] not null default '{}',
  publicado_em timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (projeto_id, data)
);

create table public.carteira_numeros (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.carteira_projetos(id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 2 and 120),
  unidade text not null default '' check (length(unidade) <= 12),
  direcao text not null default 'subir' check (direcao in ('subir', 'descer')),
  base numeric, meta numeric, meta_ate date,
  fonte text check (length(fonte) <= 200),
  -- de onde vem: dito pelo cliente, tirado de sistema ou planilha, ou estimado
  origem text check (origem in ('declarado', 'apurado', 'estimado')),
  principal boolean not null default false,
  cliente_ve boolean not null default true,
  cliente_preenche boolean not null default false,
  ordem int not null default 0,
  created_at timestamptz not null default now()
);
create unique index carteira_numeros_principal on public.carteira_numeros (projeto_id) where principal;
create table public.carteira_medicoes (
  numero_id uuid not null references public.carteira_numeros(id) on delete cascade,
  mes date not null check (mes = date_trunc('month', mes)::date),
  valor numeric not null check (abs(valor) < 1e13),
  autor uuid references public.perfis(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (numero_id, mes)
);

-- O que não pode se perder: decisões fechadas, problemas mapeados, documentos e o recado da Diretoria
create table public.carteira_registros (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid not null references public.carteira_projetos(id) on delete cascade,
  reuniao_id uuid references public.carteira_reunioes(id) on delete set null,
  tipo text not null check (tipo in ('decisao', 'problema', 'documento', 'nota', 'diretoria', 'ajuda')),
  texto text not null check (length(btrim(texto)) between 2 and 6000),
  url text check (url is null or url ~ '^https://'),
  data date not null default public.hoje(),
  resolvido_em date,
  cliente_ve boolean not null default false,
  autor uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default now()
);
create index carteira_registros_projeto on public.carteira_registros (projeto_id, tipo);

-- ------------------------------------------------------------------ acesso
create function public.carteira_alcanca(p_projeto uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.carteira_projetos c join public.perfis f on f.id = auth.uid() and f.ativo and f.papel <> 'parceiro'
    where c.id = p_projeto and (not c.demonstracao or f.demonstracao)
      and (f.is_diretor or (f.atende_consultoria and (c.consultor_id = f.id or f.id = any(c.apoio)))))
$$;

do $$
declare t text;
begin
  foreach t in array array['metodo_pilares', 'metodo_passos', 'metodo_aulas', 'metodo_passo_aulas', 'metodo_tarefas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy metodo_ler on public.%I for select to authenticated using ((select public.is_consultoria()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['carteira_passos', 'carteira_reunioes', 'carteira_tarefas', 'carteira_diagnosticos', 'carteira_numeros', 'carteira_registros'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy carteira_da_pessoa on public.%I for all to authenticated using (public.carteira_alcanca(projeto_id)) with check (public.carteira_alcanca(projeto_id))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
alter table public.metodo_estudo enable row level security;
create policy estudo_proprio on public.metodo_estudo for select to authenticated using (perfil_id = auth.uid() or (select public.is_diretor()));
alter table public.carteira_projetos enable row level security;
create policy carteira_ler on public.carteira_projetos for select to authenticated using (public.carteira_alcanca(id));
create policy carteira_mudar on public.carteira_projetos for update to authenticated using (public.carteira_alcanca(id)) with check (public.carteira_alcanca(id));
alter table public.carteira_medicoes enable row level security;
create policy carteira_da_pessoa on public.carteira_medicoes for all to authenticated
  using (exists (select 1 from public.carteira_numeros n where n.id = numero_id and public.carteira_alcanca(n.projeto_id)))
  with check (exists (select 1 from public.carteira_numeros n where n.id = numero_id and public.carteira_alcanca(n.projeto_id)));
revoke all on public.metodo_estudo, public.carteira_projetos, public.carteira_medicoes from anon, authenticated;
grant select on public.metodo_estudo to authenticated;
grant select, update on public.carteira_projetos to authenticated;
grant select, insert, update, delete on public.carteira_medicoes to authenticated;
grant all on public.metodo_estudo, public.carteira_projetos, public.carteira_medicoes to service_role;

-- ------------------------------------------------------------------ regras que valem por qualquer caminho
create function public.trg_carteira_projeto() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and auth.uid() is not null then
    -- Trocar de consultor, de empresa no portal ou de marca passa pelas funções
    if (new.consultor_id, new.parceiro_id, new.demonstracao) is distinct from (old.consultor_id, old.parceiro_id, old.demonstracao)
       and current_setting('wise.carteira', true) is distinct from 'on' then
      raise exception 'Use a opção de passar o cliente ou de abrir a área dele.' using errcode = '42501';
    end if;
  end if;
  new.encerrado_em := case when new.situacao = 'encerrado' then coalesce(new.encerrado_em, public.hoje()) end;
  return new;
end $$;
create trigger t_carteira_projeto before insert or update on public.carteira_projetos for each row execute function public.trg_carteira_projeto();

create function public.trg_carteira_passo() returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.updated_at := now();
  new.concluido_em := case when new.situacao = 'feito' then coalesce(new.concluido_em, public.hoje()) end;
  if new.situacao = 'agora' then new.inicio := coalesce(new.inicio, public.hoje()); end if;
  if new.fim < new.inicio then new.fim := null; end if;
  return new;
end $$;
create trigger t_carteira_passo before insert or update on public.carteira_passos for each row execute function public.trg_carteira_passo();

-- Uma linha só pode apontar para coisas do mesmo projeto. O projeto de uma linha nunca muda
create function public.trg_carteira_mesmo_projeto() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare j jsonb := to_jsonb(new);
begin
  if tg_op = 'UPDATE' and new.projeto_id <> old.projeto_id then raise exception 'Este item é de outro cliente.' using errcode = '42501'; end if;
  if j->>'reuniao_id' is not null and not exists (select 1 from public.carteira_reunioes r where r.id = (j->>'reuniao_id')::uuid and r.projeto_id = new.projeto_id)
     or j->>'passo_id' is not null and not exists (select 1 from public.carteira_passos r where r.id = (j->>'passo_id')::uuid and r.projeto_id = new.projeto_id) then
    raise exception 'Este item é de outro cliente.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger t_a_mesmo_projeto before insert or update on public.carteira_tarefas for each row execute function public.trg_carteira_mesmo_projeto();
create trigger t_a_mesmo_projeto before insert or update on public.carteira_registros for each row execute function public.trg_carteira_mesmo_projeto();
create trigger t_a_mesmo_projeto before update on public.carteira_passos for each row execute function public.trg_carteira_mesmo_projeto();
create trigger t_a_mesmo_projeto before update on public.carteira_reunioes for each row execute function public.trg_carteira_mesmo_projeto();
create trigger t_a_mesmo_projeto before update on public.carteira_diagnosticos for each row execute function public.trg_carteira_mesmo_projeto();
create trigger t_a_mesmo_projeto before update on public.carteira_numeros for each row execute function public.trg_carteira_mesmo_projeto();

-- Dia útil mais próximo, para trás ou para a frente
create function public._dia_util(d date, passo int default -1) returns date language sql immutable as $$
  select case extract(isodow from d)::int when 6 then d + case when passo < 0 then -1 else 2 end when 7 then d + case when passo < 0 then -2 else 1 end else d end
$$;
-- O prazo pela reunião: preparar no dia útil anterior, fazer no dia, entregar uma semana depois
create function public._prazo_pela_reuniao(p_momento text, p_quando timestamptz) returns date language sql stable as $$
  select case p_momento when 'antes' then public._dia_util((p_quando at time zone 'America/Sao_Paulo')::date - 1)
                        when 'reuniao' then (p_quando at time zone 'America/Sao_Paulo')::date
                        else public._dia_util((p_quando at time zone 'America/Sao_Paulo')::date + 6) end
$$;

create function public.trg_carteira_tarefa() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(new.criado_por, auth.uid());
  elsif new.prazo is distinct from old.prazo and current_setting('wise.prazo_auto', true) is distinct from 'on' then
    new.prazo_auto := false;
    if new.prazo > old.prazo then new.adiada := old.adiada + 1; end if;
  end if;
  if new.reuniao_id is not null and new.prazo_auto and new.status <> 'feito' and (tg_op = 'INSERT' or new.reuniao_id is distinct from old.reuniao_id) then
    new.prazo := (select public._prazo_pela_reuniao(new.momento, r.quando) from public.carteira_reunioes r where r.id = new.reuniao_id);
  end if;
  if new.status = 'feito' and (tg_op = 'INSERT' or old.status <> 'feito') then new.concluida_em := coalesce(new.concluida_em, now()); new.concluida_por := coalesce(auth.uid(), new.concluida_por); end if;
  if new.status <> 'feito' then new.concluida_em := null; new.concluida_por := null; end if;
  return new;
end $$;
create trigger t_carteira_tarefa before insert or update on public.carteira_tarefas for each row execute function public.trg_carteira_tarefa();

create function public.trg_carteira_registro() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'INSERT' then new.autor := coalesce(auth.uid(), new.autor); else new.autor := old.autor; end if;
  if new.tipo in ('diretoria', 'ajuda', 'nota') then new.cliente_ve := false; end if;
  if auth.uid() is not null and not public.is_diretor() and (new.tipo = 'diretoria') is distinct from (tg_op = 'UPDATE' and old.tipo = 'diretoria') then
    raise exception 'O recado da Diretoria é escrito pela Diretoria.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.tipo = 'diretoria' and auth.uid() is not null and not public.is_diretor() and new.texto is distinct from old.texto then
    raise exception 'O recado da Diretoria é escrito pela Diretoria.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger t_carteira_registro before insert or update on public.carteira_registros for each row execute function public.trg_carteira_registro();

-- Mudou o dia da reunião: o que ela puxa muda junto
create function public.trg_carteira_reuniao() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_when = 'BEFORE' then new.updated_at := now(); return new; end if;
  perform set_config('wise.prazo_auto', 'on', true);
  if new.situacao = 'cancelada' then
    update public.carteira_tarefas set reuniao_id = null, prazo = null where reuniao_id = new.id and status <> 'feito' and prazo_auto;
    perform public._ligar_reunioes(new.projeto_id);
  elsif new.quando is distinct from old.quando then
    update public.carteira_tarefas set prazo = public._prazo_pela_reuniao(momento, new.quando) where reuniao_id = new.id and status <> 'feito' and prazo_auto;
  end if;
  perform set_config('wise.prazo_auto', '', true);
  return null;
end $$;
create trigger t_carteira_reuniao before update on public.carteira_reunioes for each row execute function public.trg_carteira_reuniao();
create trigger t_carteira_reuniao_depois after update of quando, situacao on public.carteira_reunioes for each row execute function public.trg_carteira_reuniao();

create function public.trg_carteira_medicao() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin new.updated_at := now(); new.autor := coalesce(auth.uid(), new.autor); return new; end $$;
create trigger t_carteira_medicao before insert or update on public.carteira_medicoes for each row execute function public.trg_carteira_medicao();

-- ------------------------------------------------------------------ leitura: o retrato de um projeto em uma linha
create function public._carteira_dias(p_cadencia text) returns int language sql immutable as $$
  select case p_cadencia when 'semanal' then 7 when 'quinzenal' then 14 when 'mensal' then 31 else 14 end
$$;

create function public._numero_calculado(n public.carteira_numeros) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with m as (select mes, valor from public.carteira_medicoes where numero_id = n.id order by mes), u as (select * from m order by mes desc limit 1), b as (select coalesce(n.base, (select valor from m limit 1)) v)
  select jsonb_build_object('id', n.id, 'nome', n.nome, 'unidade', n.unidade, 'direcao', n.direcao, 'base', n.base, 'meta', n.meta, 'meta_ate', n.meta_ate, 'fonte', n.fonte, 'origem', n.origem,
    'principal', n.principal, 'cliente_ve', n.cliente_ve, 'cliente_preenche', n.cliente_preenche, 'ordem', n.ordem,
    'atual', (select valor from u), 'medido_em', (select mes from u),
    'variacao', (select case when b.v > 0 and u.valor is not null then round(100 * (u.valor - b.v) / b.v, 1) end from b left join u on true),
    'pct', (select case when u.valor is null or n.meta is null then null
        when n.direcao = 'subir' and u.valor >= n.meta or n.direcao = 'descer' and u.valor <= n.meta then 100
        when b.v is null or b.v = n.meta then 0
        else round(greatest(0, least(100, 100 * (u.valor - b.v) / (n.meta - b.v)))) end from b left join u on true),
    'medir', n.meta is not null and coalesce((select mes from u) < (date_trunc('month', public.hoje()) - interval '1 month')::date, true),
    'serie', coalesce((select jsonb_agg(jsonb_build_object('mes', mes, 'valor', valor) order by mes) from m), '[]'::jsonb))
$$;

-- O sinal de cada cliente e o motivo, em frases. parado: ninguém está conduzindo; atencao: algo venceu ou falta
create function public._carteira_resumo(c public.carteira_projetos) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with h as (select public.hoje() d),
  r as (select (select jsonb_build_object('id', x.id, 'quando', x.quando, 'tipo', x.tipo, 'titulo', x.titulo) from public.carteira_reunioes x where x.projeto_id = c.id and x.situacao = 'marcada' and x.quando >= now() - interval '3 hours' order by x.quando limit 1) proxima,
               (select max(x.quando) from public.carteira_reunioes x where x.projeto_id = c.id and x.situacao = 'realizada') ultima,
               (select count(*) from public.carteira_reunioes x where x.projeto_id = c.id and x.situacao = 'realizada') feitas,
               (select count(*) from public.carteira_reunioes x where x.projeto_id = c.id and x.situacao = 'marcada' and x.quando < now() - interval '3 hours') sem_registro,
               (select count(*) from public.carteira_reunioes x where x.projeto_id = c.id and x.situacao = 'realizada' and x.resumo_enviado_em is null and x.quando > now() - interval '30 days' and x.quando >= c.created_at) sem_resumo),
  t as (select count(*) filter (where status <> 'feito' and quem <> 'cliente') minhas, count(*) filter (where status <> 'feito' and quem <> 'cliente' and prazo < h.d) minhas_atrasadas,
               count(*) filter (where status <> 'feito' and quem = 'cliente') dele, count(*) filter (where status <> 'feito' and quem = 'cliente' and prazo < h.d) dele_atrasadas,
               count(*) filter (where status = 'feito') feitas, count(*) total from public.carteira_tarefas, h where projeto_id = c.id),
  p as (select count(*) filter (where situacao <> 'fora') total, count(*) filter (where situacao = 'feito') feitos,
               (select jsonb_build_object('id', x.id, 'titulo', x.titulo, 'fim', x.fim) from public.carteira_passos x where x.projeto_id = c.id and x.situacao = 'agora' order by x.ordem limit 1) agora
          from public.carteira_passos where projeto_id = c.id),
  g as (select (select d.notas from public.carteira_diagnosticos d where d.projeto_id = c.id order by d.data desc limit 1) notas),
  m as (select array_remove(array[
      case when exists (select 1 from public.carteira_registros a where a.projeto_id = c.id and a.tipo = 'ajuda' and a.resolvido_em is null) then 'Pediu ajuda à Diretoria' end,
      case when c.situacao = 'ativo' and r.proxima is null then 'Sem próxima reunião marcada' end,
      case when c.situacao = 'ativo' and c.fim_previsto <= (select d from h) + 45 then 'Contrato até ' || to_char(c.fim_previsto, 'DD/MM/YYYY') end,
      case when r.sem_registro > 0 then case when r.sem_registro = 1 then 'Falta registrar 1 reunião' else 'Falta registrar ' || r.sem_registro || ' reuniões' end end,
      case when r.sem_resumo > 0 then 'Falta mandar o resumo da reunião' end,
      case when t.minhas_atrasadas > 0 then case when t.minhas_atrasadas = 1 then '1 tarefa do consultor atrasada' else t.minhas_atrasadas || ' tarefas do consultor atrasadas' end end,
      case when t.dele_atrasadas > 0 then case when t.dele_atrasadas = 1 then '1 tarefa do cliente atrasada' else t.dele_atrasadas || ' tarefas do cliente atrasadas' end end,
      case when c.situacao = 'ativo' and c.tipo = 'consultoria' and g.notas is null then 'Sem diagnóstico no portal' end,
      case when c.situacao = 'ativo' and p.total = 0 then 'Sem plano no portal' end], null) motivos from r, t, p, g)
  select jsonb_build_object('id', c.id, 'criado_em', c.created_at, 'empresa', c.empresa, 'logo', coalesce((select x.logo_caminho from public.parceiros x where x.id = c.parceiro_id), null), 'logo_url', c.logo_url, 'parceiro_id', c.parceiro_id,
    'consultor', (select jsonb_build_object('id', f.id, 'nome', f.nome, 'foto', f.foto_caminho) from public.perfis f where f.id = c.consultor_id),
    'apoio', auth.uid() = any(c.apoio), 'situacao', c.situacao, 'tipo', c.tipo, 'fim_previsto', c.fim_previsto, 'formato', c.formato, 'cadencia', c.cadencia, 'segmento', c.segmento, 'cidade', c.cidade, 'inicio', c.inicio,
    'proxima', r.proxima, 'ultima', r.ultima, 'reunioes_feitas', r.feitas, 'passo', p.agora, 'passos', jsonb_build_object('total', p.total, 'feitos', p.feitos, 'pct', case when p.total > 0 then round(100.0 * p.feitos / p.total) end),
    'tarefas', jsonb_build_object('minhas', t.minhas, 'minhas_atrasadas', t.minhas_atrasadas, 'dele', t.dele, 'dele_atrasadas', t.dele_atrasadas, 'feitas', t.feitas, 'total', t.total),
    'numero', (select public._numero_calculado(n) - 'serie' from public.carteira_numeros n where n.projeto_id = c.id and n.principal limit 1),
    'nota', (select round(avg((v->>'nota')::numeric), 1) from jsonb_each(coalesce(g.notas, '{}'::jsonb)) e(k, v) where v->>'nota' is not null),
    'motivos', to_jsonb(m.motivos),
    'sinal', case when c.situacao <> 'ativo' then c.situacao
      when r.proxima is null and coalesce(r.ultima, c.created_at) < now() - make_interval(days => 2 * public._carteira_dias(c.cadencia)) then 'parado'
      when cardinality(m.motivos) > 0 then 'atencao' else 'em_dia' end)
  from r, t, p, g, m
$$;

-- A carteira inteira. Também traz os clientes que vieram por um parceiro e são cuidados pela mesma pessoa: a consultoria deles tem outra tela
create function public.carteira_lista() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_dir boolean := public.is_diretor(); v_demo boolean := public.contexto_demonstracao();
begin
  if not public.is_consultoria() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'integral', coalesce((select jsonb_agg(public._carteira_resumo(c) order by c.empresa) from public.carteira_projetos c where public.carteira_alcanca(c.id)), '[]'::jsonb),
    'de_parceiros', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'empresa', p.nome_fantasia, 'logo', p.logo_caminho, 'parceiro', o.nome_fantasia,
          'consultor', (select jsonb_build_object('id', f.id, 'nome', f.nome, 'foto', f.foto_caminho) from public.perfis f where f.id = x.quem),
          'fim', (public._plano_atual(p.id)).fim, 'tarefas', (select jsonb_build_object('total', count(*), 'feitas', count(*) filter (where status = 'feito'),
              'atrasadas', count(*) filter (where status <> 'feito' and prazo < public.hoje())) from public.tarefas_empresa t where t.parceiro_id = p.id)) order by p.nome_fantasia)
        from public.parceiros p join public.parceiros o on o.id = p.parceiro_origem_id
        cross join lateral (select coalesce((select i.responsavel_id from public.indicacoes i where i.empresa_id = p.id order by i.created_at desc limit 1), p.consultor_cliente_id, p.responsavel_id) quem) x
       where (public._plano_atual(p.id)).id is not null and p.demonstracao = v_demo and (v_dir or x.quem = auth.uid())
         and not exists (select 1 from public.carteira_projetos c where c.parceiro_id = p.id)), '[]'::jsonb));
end $$;

-- O dia do consultor: as reuniões dos próximos sete dias e o que precisa de alguém, na ordem de fazer. Na Diretoria, o de todos
create function public.carteira_hoje(p_consultor uuid default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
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

-- Tudo de um cliente, em uma leitura
create function public.carteira_projeto(p_projeto uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare c public.carteira_projetos;
begin
  select * into c from public.carteira_projetos where id = p_projeto;
  if c.id is null or not public.carteira_alcanca(c.id) then return null; end if;
  return public._carteira_resumo(c) || jsonb_build_object(
    'hoje', public.hoje(), 'meu', c.consultor_id = auth.uid() or auth.uid() = any(c.apoio), 'objetivo', c.objetivo, 'contexto', c.contexto, 'site', c.site, 'pessoas', c.pessoas, 'link_reuniao', c.link_reuniao, 'pasta_url', c.pasta_url,
    'encerrado_em', c.encerrado_em, 'situacao_motivo', c.situacao_motivo, 'plano_publicado_em', c.plano_publicado_em,
    'apoios', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nome', f.nome) order by f.nome) from public.perfis f where f.id = any(c.apoio)), '[]'::jsonb),
    'tem_acesso', exists (select 1 from public.perfis f where f.parceiro_id = c.parceiro_id and f.ativo),
    'passos_lista', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'n', s.passo, 'titulo', s.titulo, 'pilar', m.pilar, 'para_o_cliente', s.para_o_cliente, 'situacao', s.situacao, 'por_que', s.por_que, 'inicio', s.inicio, 'fim', s.fim, 'concluido_em', s.concluido_em, 'ordem', s.ordem,
        'tarefas', (select jsonb_build_object('total', count(*), 'feitas', count(*) filter (where t.status = 'feito')) from public.carteira_tarefas t where t.passo_id = s.id)) order by s.ordem, s.passo)
      from public.carteira_passos s left join public.metodo_passos m on m.n = s.passo where s.projeto_id = c.id), '[]'::jsonb),
    'tarefas_lista', coalesce((select jsonb_agg(to_jsonb(t) - 'projeto_id' - 'modelo_id' - 'criado_por' - 'concluida_por' - 'updated_at' || jsonb_build_object('atrasada', t.status <> 'feito' and coalesce(t.prazo < public.hoje(), false)) order by t.prazo nulls last, t.ordem, t.created_at)
      from public.carteira_tarefas t where t.projeto_id = c.id), '[]'::jsonb),
    'reunioes', coalesce((select jsonb_agg(to_jsonb(r) - 'projeto_id' - 'created_at' - 'updated_at' order by r.quando) from public.carteira_reunioes r where r.projeto_id = c.id), '[]'::jsonb),
    'diagnosticos', coalesce((select jsonb_agg(to_jsonb(d) - 'projeto_id' - 'created_at' - 'updated_at' order by d.data) from public.carteira_diagnosticos d where d.projeto_id = c.id), '[]'::jsonb),
    'numeros', coalesce((select jsonb_agg(public._numero_calculado(n) order by n.principal desc, n.ordem, n.created_at) from public.carteira_numeros n where n.projeto_id = c.id), '[]'::jsonb),
    'registros', coalesce((select jsonb_agg(to_jsonb(g) - 'projeto_id' || jsonb_build_object('autor', (select f.nome from public.perfis f where f.id = g.autor)) order by g.data desc, g.created_at desc) from public.carteira_registros g where g.projeto_id = c.id), '[]'::jsonb),
    'pilares', coalesce((select jsonb_agg(jsonb_build_object('n', p.n, 'nome', p.nome, 'para_o_cliente', p.para_o_cliente) order by p.n) from public.metodo_pilares p), '[]'::jsonb));
end $$;

-- ------------------------------------------------------------------ escrita que envolve mais de uma coisa
create function public.carteira_criar(p jsonb) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_id uuid; v_quem uuid := coalesce(nullif(p->>'consultor_id', '')::uuid, auth.uid()); v_emp uuid := nullif(p->>'parceiro_id', '')::uuid;
begin
  if not public.is_consultoria() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if v_quem <> auth.uid() and not public.is_diretor() then raise exception 'Só a Diretoria cria cliente para outro consultor.' using errcode = '42501'; end if;
  if not exists (select 1 from public.perfis where id = v_quem and atende_consultoria and ativo) then raise exception 'Escolha quem vai cuidar deste cliente.' using errcode = 'P0001'; end if;
  if v_emp is not null and exists (select 1 from public.carteira_projetos where parceiro_id = v_emp) then raise exception 'Esta empresa já está em uma carteira.' using errcode = 'P0001'; end if;
  insert into public.carteira_projetos (empresa, parceiro_id, consultor_id, situacao, tipo, fim_previsto, formato, cadencia, inicio, segmento, cidade, site, pessoas, objetivo, contexto, link_reuniao, pasta_url, criado_por, demonstracao)
  values (coalesce(public._sem_traco(p->>'empresa'), (select nome_fantasia from public.parceiros where id = v_emp)), v_emp, v_quem, coalesce(nullif(p->>'situacao', ''), 'ativo'), coalesce(nullif(p->>'tipo', ''), 'consultoria'), nullif(p->>'fim_previsto', '')::date, nullif(p->>'formato', ''), nullif(p->>'cadencia', ''),
    nullif(p->>'inicio', '')::date, public._sem_traco(p->>'segmento'), public._sem_traco(p->>'cidade'), nullif(btrim(p->>'site'), ''), coalesce(p->'pessoas', '[]'::jsonb), public._sem_traco(p->>'objetivo'), public._sem_traco(p->>'contexto'),
    nullif(btrim(p->>'link_reuniao'), ''), nullif(btrim(p->>'pasta_url'), ''), auth.uid(), public.contexto_demonstracao())
  returning id into v_id;
  return v_id;
end $$;

create function public.carteira_passar(p_projeto uuid, p_consultor uuid, p_apoio uuid[] default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare v_antes uuid;
begin
  if not public.carteira_alcanca(p_projeto) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select consultor_id into v_antes from public.carteira_projetos where id = p_projeto;
  if v_antes <> auth.uid() and not public.is_diretor() then raise exception 'Só quem cuida do cliente ou a Diretoria passa ele adiante.' using errcode = '42501'; end if;
  if exists (select 1 from unnest(array_append(coalesce(p_apoio, '{}'), p_consultor)) q where not exists (select 1 from public.perfis f where f.id = q and f.atende_consultoria and f.ativo)) then
    raise exception 'Escolha um consultor da Wise.' using errcode = 'P0001'; end if;
  perform set_config('wise.carteira', 'on', true);
  update public.carteira_projetos set consultor_id = p_consultor, apoio = array_remove(coalesce(p_apoio, apoio), p_consultor) where id = p_projeto;
  perform set_config('wise.carteira', '', true);
  if v_antes <> p_consultor then
    insert into public.carteira_registros (projeto_id, tipo, texto) select p_projeto, 'nota', 'Cliente passou de ' || a.nome || ' para ' || b.nome || '.' from public.perfis a, public.perfis b where a.id = v_antes and b.id = p_consultor;
  end if;
end $$;

-- As tarefas-modelo de um passo entram em grupos, um por reunião. Cada grupo sem reunião vai para a próxima reunião marcada que ainda está livre,
-- na ordem do plano; o que sobra espera a próxima ser marcada. O consultor muda o que quiser depois
create function public._ligar_reunioes(p_projeto uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare g record; v_reu uuid; v_depois timestamptz := now();
begin
  for g in select t.passo_id, t.encontro, min(s.ordem) o from public.carteira_tarefas t join public.carteira_passos s on s.id = t.passo_id
            where t.projeto_id = p_projeto and s.situacao = 'agora' and t.reuniao_id is null and t.status <> 'feito' and t.prazo_auto and t.encontro is not null
            group by 1, 2 order by 3, 1, 2 loop
    -- O resto de um grupo que já tem reunião marcada vai junto com ele
    select r.id into v_reu from public.carteira_tarefas t join public.carteira_reunioes r on r.id = t.reuniao_id and r.situacao = 'marcada'
     where t.passo_id = g.passo_id and t.encontro = g.encontro order by r.quando limit 1;
    if v_reu is null then
      select r.id into v_reu from public.carteira_reunioes r where r.projeto_id = p_projeto and r.situacao = 'marcada' and r.quando >= v_depois
         and not exists (select 1 from public.carteira_tarefas t where t.reuniao_id = r.id and t.encontro is not null) order by r.quando limit 1;
    end if;
    exit when v_reu is null;
    update public.carteira_tarefas set reuniao_id = v_reu where passo_id = g.passo_id and encontro = g.encontro and reuniao_id is null and status <> 'feito' and prazo_auto;
    select quando into v_depois from public.carteira_reunioes where id = v_reu;
    -- A pauta sai das tarefas da reunião, se ninguém escreveu outra
    update public.carteira_reunioes r set pauta = coalesce((select array_agg(t.titulo order by t.ordem) from public.carteira_tarefas t where t.reuniao_id = r.id and t.momento = 'reuniao'), '{}') where r.id = v_reu and cardinality(r.pauta) = 0;
  end loop;
end $$;

create function public._gerar_tarefas(p_passo uuid) returns int language plpgsql security definer set search_path to 'public' as $$
declare s public.carteira_passos; n int;
begin
  select * into s from public.carteira_passos where id = p_passo;
  if s.passo is null then return 0; end if;
  insert into public.carteira_tarefas (projeto_id, passo_id, modelo_id, quem, momento, encontro, titulo, como_fazer, para_o_cliente, entregavel, aulas, prazo_auto, ordem)
  select s.projeto_id, s.id, m.id, m.quem, m.momento, m.encontro, m.titulo, m.como_fazer, m.para_o_cliente, m.entregavel, m.aulas, true, m.ordem
    from public.metodo_tarefas m where m.passo = s.passo and not exists (select 1 from public.carteira_tarefas t where t.projeto_id = s.projeto_id and t.modelo_id = m.id);
  get diagnostics n = row_count;
  perform public._ligar_reunioes(s.projeto_id);
  return n;
end $$;

create function public.carteira_passo(p_projeto uuid, p jsonb) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; v_n int := nullif(p->>'n', '')::int; m public.metodo_passos;
begin
  if not public.carteira_alcanca(p_projeto) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into m from public.metodo_passos where n = v_n;
  if v_id is null then
    insert into public.carteira_passos (projeto_id, passo, titulo, para_o_cliente, situacao, por_que, inicio, fim, ordem)
    values (p_projeto, m.n, coalesce(public._sem_traco(p->>'titulo'), m.titulo), coalesce(public._sem_traco(p->>'para_o_cliente'), m.para_o_cliente), coalesce(p->>'situacao', 'depois'), public._sem_traco(p->>'por_que'),
      nullif(p->>'inicio', '')::date, nullif(p->>'fim', '')::date, coalesce((p->>'ordem')::int, (select coalesce(max(ordem), 0) + 10 from public.carteira_passos where projeto_id = p_projeto)))
    on conflict (projeto_id, passo) do update set situacao = excluded.situacao, por_que = coalesce(excluded.por_que, carteira_passos.por_que), inicio = coalesce(excluded.inicio, carteira_passos.inicio), fim = coalesce(excluded.fim, carteira_passos.fim)
    returning id into v_id;
  else
    update public.carteira_passos s set situacao = coalesce(p->>'situacao', s.situacao), titulo = coalesce(public._sem_traco(p->>'titulo'), s.titulo),
      para_o_cliente = case when p ? 'para_o_cliente' then public._sem_traco(p->>'para_o_cliente') else s.para_o_cliente end, por_que = case when p ? 'por_que' then public._sem_traco(p->>'por_que') else s.por_que end,
      inicio = case when p ? 'inicio' then nullif(p->>'inicio', '')::date else s.inicio end, fim = case when p ? 'fim' then nullif(p->>'fim', '')::date else s.fim end, ordem = coalesce((p->>'ordem')::int, s.ordem)
     where s.id = v_id and s.projeto_id = p_projeto;
    if not found then raise exception 'Este item é de outro cliente.' using errcode = '42501'; end if;
  end if;
  if coalesce((p->>'gerar')::boolean, p->>'situacao' = 'agora') then perform public._gerar_tarefas(v_id); end if;
  return v_id;
end $$;

-- Marcar reunião, uma ou várias no mesmo dia e hora pela cadência. As tarefas do plano que esperavam reunião entram nelas
create function public.carteira_marcar(p_projeto uuid, p jsonb) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare c public.carteira_projetos; v_id uuid; v_um uuid; i int; v_quando timestamptz; v_n int := greatest(1, least(12, coalesce((p->>'vezes')::int, 1))); v_local timestamp;
begin
  if not public.carteira_alcanca(p_projeto) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into c from public.carteira_projetos where id = p_projeto;
  if nullif(p->>'quando', '') is null then raise exception 'Escolha o dia e a hora.' using errcode = 'P0001'; end if;
  v_local := (p->>'quando')::timestamp;  -- hora de Brasília, sem fuso
  for i in 0 .. v_n - 1 loop
    v_quando := (v_local + case when c.cadencia = 'mensal' then make_interval(months => i) else make_interval(days => i * public._carteira_dias(c.cadencia)) end) at time zone 'America/Sao_Paulo';
    insert into public.carteira_reunioes (projeto_id, tipo, titulo, quando, minutos, local, pauta)
    values (p_projeto, case when i = 0 then coalesce(nullif(p->>'tipo', ''), 'sessao') else 'sessao' end, case when i = 0 then public._sem_traco(p->>'titulo') end, v_quando, coalesce((p->>'minutos')::int, 60), nullif(btrim(p->>'local'), ''),
      case when i = 0 then public._textos(p->'pauta') else '{}' end) returning id into v_um;
    v_id := coalesce(v_id, v_um);
  end loop;
  perform public._ligar_reunioes(p_projeto);
  return v_id;
end $$;

-- Fechar a reunião: o que ficou decidido, o resumo que o cliente lê e as tarefas novas. Serve ao formulário da tela e ao texto colado do Claude
create function public.carteira_concluir_reuniao(p_reuniao uuid, p jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare r public.carteira_reunioes; t jsonb; d text;
begin
  select * into r from public.carteira_reunioes where id = p_reuniao;
  if r.id is null or not public.carteira_alcanca(r.projeto_id) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  update public.carteira_reunioes set situacao = 'realizada', resumo = case when p ? 'resumo' then left(public._sem_traco(p->>'resumo'), 6000) else resumo end, decisoes = case when p ? 'decisoes' then public._textos(p->'decisoes') else decisoes end,
    anotacoes = coalesce(public._sem_traco(p->>'anotacoes'), anotacoes), participantes = coalesce(public._sem_traco(p->>'participantes'), participantes), gravacao_url = coalesce(nullif(btrim(p->>'gravacao_url'), ''), gravacao_url)
   where id = r.id;
  -- A decisão da reunião entra na lista de decisões do projeto uma vez só
  if p ? 'decisoes' then
    delete from public.carteira_registros where reuniao_id = r.id and tipo = 'decisao';
    foreach d in array public._textos(p->'decisoes') loop
      insert into public.carteira_registros (projeto_id, reuniao_id, tipo, texto, data, cliente_ve) values (r.projeto_id, r.id, 'decisao', d, (r.quando at time zone 'America/Sao_Paulo')::date, true);
    end loop;
  end if;
  -- O que não deu tempo (ficaram) sai desta reunião e entra na próxima; o resto do que era para fazer nela está feito
  update public.carteira_tarefas set reuniao_id = null, encontro = coalesce(encontro, 1), prazo = null, prazo_auto = true where reuniao_id = r.id and status <> 'feito' and id::text = any(public._textos(p->'ficaram'));
  update public.carteira_tarefas set status = 'feito' where reuniao_id = r.id and momento = 'reuniao' and status <> 'feito';
  for t in select * from jsonb_array_elements(case when jsonb_typeof(p->'tarefas') = 'array' then p->'tarefas' else '[]'::jsonb end) loop
    continue when length(coalesce(public._sem_traco(t->>'titulo'), '')) < 2;
    insert into public.carteira_tarefas (projeto_id, reuniao_id, passo_id, quem, momento, titulo, para_o_cliente, responsavel, prazo, prazo_auto)
    values (r.projeto_id, r.id, (select s.id from public.carteira_passos s where s.projeto_id = r.projeto_id and s.situacao = 'agora' order by s.ordem limit 1), case when t->>'quem' in ('cliente', 'juntos') then t->>'quem' else 'consultor' end, 'depois',
      left(public._sem_traco(t->>'titulo'), 200), left(public._sem_traco(t->>'para_o_cliente'), 2000), left(public._sem_traco(t->>'responsavel'), 120), case when t->>'prazo' ~ '^\d{4}-\d{2}-\d{2}$' then (t->>'prazo')::date end, coalesce(t->>'prazo', '') !~ '^\d{4}-\d{2}-\d{2}$');
  end loop;
  perform public._ligar_reunioes(r.projeto_id);
end $$;

-- O plano escrito com o Claude, conferido pelo consultor e colado: diagnóstico, passos, tarefas e números de uma vez
create function public.carteira_plano_colar(p_projeto uuid, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare g jsonb := p->'diagnostico'; s jsonb; t jsonb; n jsonb; k text; v jsonb; v_notas jsonb := '{}'::jsonb; v_passo uuid; v_ord int := 0; v_passos int := 0; v_tarefas int := 0; v_numeros int := 0;
begin
  if not public.carteira_alcanca(p_projeto) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' or (g is null and jsonb_typeof(p->'passos') is distinct from 'array') then raise exception 'O texto colado não tem o diagnóstico nem os passos do plano.' using errcode = 'P0001'; end if;
  if jsonb_typeof(g) = 'object' then
    for k, v in select * from jsonb_each(case when jsonb_typeof(g->'pilares') = 'object' then g->'pilares' else '{}'::jsonb end) loop
      if exists (select 1 from public.metodo_pilares m where m.n::text = k) and v->>'nota' ~ '^[0-3]$' then
        v_notas := v_notas || jsonb_build_object(k, jsonb_strip_nulls(jsonb_build_object('nota', (v->>'nota')::int, 'sintoma', public._sem_traco(v->>'sintoma'), 'causa', public._sem_traco(v->>'causa'), 'evidencia', public._sem_traco(v->>'evidencia'), 'hipotese', coalesce((v->>'hipotese')::boolean, false))));
      end if;
    end loop;
    insert into public.carteira_diagnosticos (projeto_id, notas, resumo, decisoes, alertas, faltam)
    values (p_projeto, v_notas, left(public._sem_traco(g->>'resumo'), 6000), public._textos(g->'decisoes'), public._textos(g->'alertas'), public._textos(g->'faltam'))
    on conflict (projeto_id, data) do update set notas = excluded.notas, resumo = excluded.resumo, decisoes = excluded.decisoes, alertas = excluded.alertas, faltam = excluded.faltam;
  end if;
  for s in select * from jsonb_array_elements(case when jsonb_typeof(p->'passos') = 'array' then p->'passos' else '[]'::jsonb end) loop
    v_ord := v_ord + 10;
    continue when not (coalesce(s->>'n', '') ~ '^\d{1,2}$' and exists (select 1 from public.metodo_passos m where m.n = (s->>'n')::int)) and length(coalesce(public._sem_traco(s->>'titulo'), '')) < 2;
    v_passo := public.carteira_passo(p_projeto, jsonb_strip_nulls(jsonb_build_object('n', case when s->>'n' ~ '^\d{1,2}$' and exists (select 1 from public.metodo_passos m where m.n = (s->>'n')::int) then s->'n' end, 'titulo', s->>'titulo', 'para_o_cliente', s->>'para_o_cliente', 'por_que', s->>'por_que',
      'inicio', case when s->>'inicio' ~ '^\d{4}-\d{2}-\d{2}$' then s->>'inicio' end, 'fim', case when s->>'fim' ~ '^\d{4}-\d{2}-\d{2}$' then s->>'fim' end, 'situacao', case when s->>'situacao' in ('depois', 'agora', 'feito', 'fora') then s->>'situacao' else 'depois' end, 'ordem', v_ord, 'gerar', false)));
    update public.carteira_passos set ordem = v_ord where id = v_passo;
    v_passos := v_passos + 1;
    if s->>'situacao' = 'agora' and coalesce((s->>'usar_modelo')::boolean, true) then v_tarefas := v_tarefas + public._gerar_tarefas(v_passo); end if;
    for t in select * from jsonb_array_elements(case when jsonb_typeof(s->'tarefas') = 'array' then s->'tarefas' else '[]'::jsonb end) loop
      continue when length(coalesce(public._sem_traco(t->>'titulo'), '')) < 2 or exists (select 1 from public.carteira_tarefas x where x.passo_id = v_passo and lower(x.titulo) = lower(public._sem_traco(t->>'titulo')));
      insert into public.carteira_tarefas (projeto_id, passo_id, quem, momento, titulo, como_fazer, para_o_cliente, responsavel, prazo, aulas, ordem)
      values (p_projeto, v_passo, case when t->>'quem' in ('cliente', 'juntos') then t->>'quem' else 'consultor' end, case when t->>'momento' in ('antes', 'reuniao', 'depois') then t->>'momento' else 'depois' end, left(public._sem_traco(t->>'titulo'), 200),
        public._textos(t->'como_fazer'), left(public._sem_traco(t->>'para_o_cliente'), 2000), left(public._sem_traco(t->>'responsavel'), 120), case when t->>'prazo' ~ '^\d{4}-\d{2}-\d{2}$' then (t->>'prazo')::date end,
        array(select a from unnest(public._textos(t->'aulas')) a where exists (select 1 from public.metodo_aulas m where m.codigo = a)), 100);
      v_tarefas := v_tarefas + 1;
    end loop;
  end loop;
  for n in select * from jsonb_array_elements(case when jsonb_typeof(p->'numeros') = 'array' then p->'numeros' else '[]'::jsonb end) loop
    continue when length(coalesce(public._sem_traco(n->>'nome'), '')) < 2 or exists (select 1 from public.carteira_numeros x where x.projeto_id = p_projeto and lower(x.nome) = lower(public._sem_traco(n->>'nome')));
    insert into public.carteira_numeros (projeto_id, nome, unidade, direcao, base, meta, meta_ate, fonte, origem, principal, ordem)
    values (p_projeto, left(public._sem_traco(n->>'nome'), 120), left(coalesce(n->>'unidade', ''), 12), case when n->>'direcao' = 'descer' then 'descer' else 'subir' end, case when jsonb_typeof(n->'base') = 'number' then (n->>'base')::numeric end,
      case when jsonb_typeof(n->'meta') = 'number' then (n->>'meta')::numeric end, case when n->>'meta_ate' ~ '^\d{4}-\d{2}-\d{2}$' then (n->>'meta_ate')::date end, left(public._sem_traco(n->>'fonte'), 200), case when n->>'origem' in ('declarado', 'apurado', 'estimado') then n->>'origem' end,
      coalesce((n->>'principal')::boolean, false) and not exists (select 1 from public.carteira_numeros x where x.projeto_id = p_projeto and x.principal), v_numeros);
    v_numeros := v_numeros + 1;
  end loop;
  return jsonb_build_object('passos', v_passos, 'tarefas', v_tarefas, 'numeros', v_numeros, 'pilares', (select count(*) from jsonb_object_keys(v_notas)));
end $$;

-- O resultado de um mês: um valor por mês, e salvar de novo troca
create function public.carteira_medir(p_numero uuid, p_mes date, p_valor numeric) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from public.carteira_numeros n where n.id = p_numero and public.carteira_alcanca(n.projeto_id)) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if date_trunc('month', p_mes) > date_trunc('month', public.hoje()) then raise exception 'Este mês ainda não chegou.' using errcode = 'P0001'; end if;
  insert into public.carteira_medicoes (numero_id, mes, valor) values (p_numero, date_trunc('month', p_mes)::date, p_valor) on conflict (numero_id, mes) do update set valor = excluded.valor;
end $$;

-- Mostrar ao cliente: o plano e o diagnóstico só aparecem na área dele depois disso
create function public.carteira_publicar(p_projeto uuid, p_mostrar boolean default true) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.carteira_alcanca(p_projeto) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  update public.carteira_projetos set plano_publicado_em = case when p_mostrar then coalesce(plano_publicado_em, now()) end where id = p_projeto;
  update public.carteira_diagnosticos set publicado_em = case when p_mostrar then coalesce(publicado_em, now()) end where projeto_id = p_projeto;
end $$;

-- Abrir a área do cliente: liga o projeto a uma empresa do portal, ou cria a empresa com o selo Cliente da Wise. A conta é criada em Usuários
create function public.carteira_abrir_area(p_projeto uuid, p_parceiro uuid default null) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare c public.carteira_projetos; v uuid := p_parceiro;
begin
  if not public.carteira_alcanca(p_projeto) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into c from public.carteira_projetos where id = p_projeto for update;
  if c.parceiro_id is not null then return c.parceiro_id; end if;
  if v is null then
    -- A empresa já está no portal com o mesmo nome: é ela, nunca uma ficha repetida
    select id into v from public.parceiros where lower(btrim(nome_fantasia)) = lower(btrim(c.empresa)) and not demonstracao order by cliente_grupo desc, created_at limit 1;
  end if;
  if v is null then
    insert into public.parceiros (nome_fantasia, site, cidade, tipo_parceria, origem, etapa, created_by, cliente_grupo, empresa_grupo_cliente_id, consultor_cliente_id)
    values (c.empresa, c.site, null, 'comercial', 'cliente_grupo', 'qualificacao', auth.uid(), true, (select empresa_grupo_id from public.perfis where id = c.consultor_id), c.consultor_id) returning id into v;
  else
    if exists (select 1 from public.carteira_projetos where parceiro_id = v) then raise exception 'Esta empresa já está em uma carteira.' using errcode = 'P0001'; end if;
    update public.parceiros set cliente_grupo = case when parceiro_origem_id is null then true else cliente_grupo end, consultor_cliente_id = c.consultor_id where id = v;
  end if;
  perform set_config('wise.carteira', 'on', true);
  update public.carteira_projetos set parceiro_id = v where id = p_projeto;
  perform set_config('wise.carteira', '', true);
  return v;
end $$;

-- ------------------------------------------------------------------ o método, para quem conduz
create function public.metodo_indice() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_consultoria() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'pilares', coalesce((select jsonb_agg(to_jsonb(p) order by p.n) from public.metodo_pilares p), '[]'::jsonb),
    'passos', coalesce((select jsonb_agg(jsonb_build_object('n', p.n, 'titulo', p.titulo, 'pilar', p.pilar, 'objetivo', p.objetivo, 'aulas', (select count(*) from public.metodo_passo_aulas a where a.passo = p.n),
        'vistas', (select count(*) from public.metodo_passo_aulas a join public.metodo_estudo e on e.aula = a.aula and e.perfil_id = auth.uid() and e.visto_em is not null where a.passo = p.n)) order by p.n) from public.metodo_passos p), '[]'::jsonb),
    'aulas', coalesce((select jsonb_agg(jsonb_build_object('codigo', a.codigo, 'fase', a.fase, 'fase_nome', a.fase_nome, 'ordem', a.ordem, 'titulo', a.titulo, 'segundos', a.segundos, 'resumo', a.resumo, 'parou', e.segundos, 'visto', e.visto_em is not null) order by a.fase, a.ordem)
        from public.metodo_aulas a left join public.metodo_estudo e on e.aula = a.codigo and e.perfil_id = auth.uid()), '[]'::jsonb));
end $$;

create function public.metodo_passo(p_n int) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_consultoria() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return (select to_jsonb(p) || jsonb_build_object('pilar_nome', l.nome,
      'tarefas', coalesce((select jsonb_agg(to_jsonb(t) order by t.ordem) from public.metodo_tarefas t where t.passo = p.n), '[]'::jsonb),
      'aulas', coalesce((select jsonb_agg(jsonb_build_object('codigo', a.codigo, 'titulo', a.titulo, 'segundos', a.segundos, 'resumo', a.resumo, 'visto', e.visto_em is not null) order by x.ordem)
        from public.metodo_passo_aulas x join public.metodo_aulas a on a.codigo = x.aula left join public.metodo_estudo e on e.aula = a.codigo and e.perfil_id = auth.uid() where x.passo = p.n), '[]'::jsonb),
      'depende', coalesce((select jsonb_agg(jsonb_build_object('n', d.n, 'titulo', d.titulo) order by d.n) from public.metodo_passos d where to_jsonb(d.n) in (select jsonb_array_elements(coalesce(p.conteudo->'depende_de', '[]'::jsonb)))), '[]'::jsonb),
      -- os clientes de quem lê que estão neste passo agora
      'clientes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'empresa', c.empresa) order by c.empresa) from public.carteira_passos s join public.carteira_projetos c on c.id = s.projeto_id and public.carteira_alcanca(c.id) and c.situacao = 'ativo' where s.passo = p.n and s.situacao = 'agora'), '[]'::jsonb))
    from public.metodo_passos p join public.metodo_pilares l on l.n = p.pilar where p.n = p_n);
end $$;

create function public.metodo_aula(p_codigo text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_consultoria() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return (select to_jsonb(a) || jsonb_build_object('parou', e.segundos, 'visto', e.visto_em is not null, 'nota', e.nota,
      'passos', coalesce((select jsonb_agg(jsonb_build_object('n', p.n, 'titulo', p.titulo) order by p.n) from public.metodo_passo_aulas x join public.metodo_passos p on p.n = x.passo where x.aula = a.codigo), '[]'::jsonb),
      'anterior', (select b.codigo from public.metodo_aulas b where (b.fase, b.ordem) < (a.fase, a.ordem) order by b.fase desc, b.ordem desc limit 1),
      'proxima', (select b.codigo from public.metodo_aulas b where (b.fase, b.ordem) > (a.fase, a.ordem) order by b.fase, b.ordem limit 1))
    from public.metodo_aulas a left join public.metodo_estudo e on e.aula = a.codigo and e.perfil_id = auth.uid() where a.codigo = p_codigo);
end $$;

create function public.metodo_estudar(p_codigo text, p jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_consultoria() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  insert into public.metodo_estudo (perfil_id, aula, segundos, visto_em, nota)
  values (auth.uid(), p_codigo, coalesce(least(86400, greatest(0, (p->>'segundos')::int)), 0), case when (p->>'visto')::boolean then now() end, public._sem_traco(p->>'nota'))
  on conflict (perfil_id, aula) do update set segundos = case when p ? 'segundos' then excluded.segundos else metodo_estudo.segundos end,
    visto_em = case when p ? 'visto' then case when (p->>'visto')::boolean then coalesce(metodo_estudo.visto_em, now()) end else metodo_estudo.visto_em end,
    nota = case when p ? 'nota' then excluded.nota else metodo_estudo.nota end, updated_at = now();
end $$;

-- ------------------------------------------------------------------ Diretoria: os consultores
create function public.carteira_consultores() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_consultoria() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nome', f.nome, 'foto', f.foto_caminho, 'eu', f.id = auth.uid()) || case when public.is_diretor() then jsonb_build_object(
      'ativos', (select count(*) from public.carteira_projetos c where c.consultor_id = f.id and c.situacao = 'ativo' and not c.demonstracao),
      'sinais', coalesce((select jsonb_object_agg(s, n) from (select public._carteira_resumo(c)->>'sinal' s, count(*) n from public.carteira_projetos c where c.consultor_id = f.id and not c.demonstracao group by 1) x), '{}'::jsonb),
      'reunioes_30', (select count(*) from public.carteira_reunioes r join public.carteira_projetos c on c.id = r.projeto_id where c.consultor_id = f.id and not c.demonstracao and r.situacao = 'realizada' and r.quando > now() - interval '30 days'),
      'atrasadas', (select count(*) from public.carteira_tarefas t join public.carteira_projetos c on c.id = t.projeto_id where c.consultor_id = f.id and not c.demonstracao and c.situacao = 'ativo' and t.quem <> 'cliente' and t.status <> 'feito' and t.prazo < public.hoje()),
      'aulas_vistas', (select count(*) from public.metodo_estudo e where e.perfil_id = f.id and e.visto_em is not null), 'aulas', (select count(*) from public.metodo_aulas),
      'ajuda', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'projeto', c.id, 'empresa', c.empresa, 'texto', a.texto, 'data', a.data) order by a.data) from public.carteira_registros a join public.carteira_projetos c on c.id = a.projeto_id where c.consultor_id = f.id and not c.demonstracao and a.tipo = 'ajuda' and a.resolvido_em is null), '[]'::jsonb),
      'ultima_aula', (select max(e.visto_em) from public.metodo_estudo e where e.perfil_id = f.id)) else '{}'::jsonb end order by f.nome)
    from public.perfis f where f.atende_consultoria and f.ativo and f.demonstracao = public.contexto_demonstracao()), '[]'::jsonb);
end $$;

-- ------------------------------------------------------------------ o que o cliente vê: nada do método, nem o nome das aulas
create function public._meu_projeto() returns public.carteira_projetos language sql stable security definer set search_path to 'public' as $$
  select c from public.carteira_projetos c where c.parceiro_id = public.parceiro_atual() and c.situacao <> 'preparacao'
$$;

create function public.minha_consultoria_integral() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare c public.carteira_projetos; h date := public.hoje(); d public.carteira_diagnosticos; d0 public.carteira_diagnosticos;
begin
  select * into c from public._meu_projeto();
  if c.id is null then return null; end if;
  select * into d from public.carteira_diagnosticos where projeto_id = c.id and publicado_em is not null order by data desc limit 1;
  select * into d0 from public.carteira_diagnosticos where projeto_id = c.id and publicado_em is not null order by data limit 1;
  return jsonb_build_object('hoje', h, 'empresa', c.empresa, 'situacao', c.situacao, 'inicio', c.inicio, 'tipo', c.tipo, 'objetivo', case when c.plano_publicado_em is not null then c.objetivo end, 'cadencia', c.cadencia, 'administra', public.is_responsavel_parceiro(),
    'consultor', (select public._cartao_da_pessoa(f) from public.perfis f where f.id = c.consultor_id),
    'proxima', (select jsonb_build_object('quando', r.quando, 'minutos', r.minutos, 'titulo', r.titulo, 'tipo', r.tipo, 'pauta', to_jsonb(r.pauta), 'local', coalesce(r.local, c.link_reuniao)) from public.carteira_reunioes r
        where r.projeto_id = c.id and r.situacao = 'marcada' and r.quando >= now() - interval '3 hours' order by r.quando limit 1),
    'tarefas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'texto', t.para_o_cliente, 'responsavel', t.responsavel, 'prazo', t.prazo, 'status', t.status, 'juntos', t.quem = 'juntos', 'entregavel', t.entregavel, 'link', t.link, 'recado', t.recado_cliente, 'concluida_em', t.concluida_em,
          'atrasada', t.status <> 'feito' and coalesce(t.prazo < h, false)) order by t.status = 'feito', t.prazo nulls last, t.ordem)
        from public.carteira_tarefas t left join public.carteira_passos s on s.id = t.passo_id where t.projeto_id = c.id and t.quem <> 'consultor' and (t.quem = 'cliente' or t.momento is distinct from 'reuniao') and (s.id is null or s.situacao in ('agora', 'feito'))), '[]'::jsonb),
    'plano', case when c.plano_publicado_em is not null then coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'titulo', coalesce(s.para_o_cliente, s.titulo), 'situacao', s.situacao, 'inicio', s.inicio, 'fim', s.fim, 'concluido_em', s.concluido_em) order by s.ordem, s.passo)
        from public.carteira_passos s where s.projeto_id = c.id and s.situacao <> 'fora'), '[]'::jsonb) end,
    'diagnostico', case when d.id is not null and public.is_responsavel_parceiro() then jsonb_build_object('data', d.data, 'resumo', d.resumo, 'decisoes', to_jsonb(d.decisoes), 'primeiro', case when d0.id <> d.id then d0.data end,
        'pilares', (select jsonb_agg(jsonb_build_object('nome', p.para_o_cliente, 'nota', (d.notas->p.n::text->>'nota')::int, 'antes', case when d0.id <> d.id then (d0.notas->p.n::text->>'nota')::int end, 'sintoma', d.notas->p.n::text->>'sintoma') order by p.n) from public.metodo_pilares p where d.notas ? p.n::text)) end,
    'reunioes', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'quando', r.quando, 'titulo', r.titulo, 'tipo', r.tipo, 'resumo', r.resumo, 'decisoes', to_jsonb(r.decisoes)) order by r.quando desc) from public.carteira_reunioes r where r.projeto_id = c.id and r.situacao = 'realizada' and r.resumo_enviado_em is not null and public.is_responsavel_parceiro()), '[]'::jsonb),
    'numeros', coalesce((select jsonb_agg(public._numero_calculado(n) - 'fonte' - 'origem' - 'cliente_ve' order by n.principal desc, n.ordem) from public.carteira_numeros n where n.projeto_id = c.id and n.cliente_ve and public.is_responsavel_parceiro()), '[]'::jsonb),
    'documentos', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'texto', g.texto, 'url', g.url, 'data', g.data) order by g.data desc) from public.carteira_registros g where g.projeto_id = c.id and g.tipo = 'documento' and g.cliente_ve), '[]'::jsonb));
end $$;

create function public.minha_tarefa_da_consultoria(p_tarefa uuid, p_status text, p_recado text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.carteira_projetos;
begin
  select * into c from public._meu_projeto();
  if c.id is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  update public.carteira_tarefas set status = p_status, recado_cliente = coalesce(left(public._sem_traco(p_recado), 2000), recado_cliente) where id = p_tarefa and projeto_id = c.id and quem = 'cliente';
  if not found then raise exception 'Esta tarefa é do seu consultor.' using errcode = '42501'; end if;
end $$;

create function public.minha_medicao_da_consultoria(p_numero uuid, p_mes date, p_valor numeric) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.carteira_projetos;
begin
  select * into c from public._meu_projeto();
  if c.id is null or not public.is_responsavel_parceiro() or not exists (select 1 from public.carteira_numeros n where n.id = p_numero and n.projeto_id = c.id and n.cliente_ve and n.cliente_preenche) then
    raise exception 'Sem permissão.' using errcode = '42501'; end if;
  insert into public.carteira_medicoes (numero_id, mes, valor) values (p_numero, date_trunc('month', p_mes)::date, p_valor) on conflict (numero_id, mes) do update set valor = excluded.valor;
end $$;

create function public.tem_consultoria_integral() returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public._meu_projeto() c where c.id is not null)
$$;

-- A lista de Usuários mostra quem é consultor
drop function public.contas_do_portal();
create function public.contas_do_portal()
 RETURNS TABLE(perfil_id uuid, nome text, pessoa_nome text, pessoa_cargo text, email text, papel text, tipo text, detalhe text, ativo boolean, responsavel boolean, diretor boolean, financeiro boolean, empresa_grupo_id uuid, parceiro_id uuid, empresa text, logo_caminho text, foto_caminho text, acesso_ate date, criado_em timestamp with time zone, ultimo_acesso timestamp with time zone, demonstracao boolean, pode_ver_como boolean, consultoria boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p.id, p.nome, p.pessoa_nome, p.pessoa_cargo, p.email, p.papel, public.tipo_acesso(p), v.detalhe, p.ativo, p.is_responsavel_parceiro, p.is_diretor, p.is_financeiro,
         p.empresa_grupo_id, p.parceiro_id, coalesce(x.nome_fantasia, g.nome), x.logo_caminho, p.foto_caminho, p.acesso_ate, p.created_at, u.last_sign_in_at, p.demonstracao,
         v.perfil_id is not null and p.ativo, p.atende_consultoria
    from public.perfis p
    left join public.contas_para_ver_como() v on v.perfil_id = p.id
    left join public.parceiros x on x.id = p.parceiro_id
    left join public.empresas_grupo g on g.id = p.empresa_grupo_id
    left join auth.users u on u.id = p.id
   where public.is_parcerias()
   order by p.demonstracao, coalesce(x.nome_fantasia, g.nome) nulls first, p.is_responsavel_parceiro desc, p.nome
$function$;
revoke all on function public.contas_do_portal() from public, anon;
grant execute on function public.contas_do_portal() to authenticated, service_role;

-- ------------------------------------------------------------------ permissões: função interna não abre para fora
do $$
declare f record;
begin
  for f in select p.oid::regprocedure s, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
            and p.proname in ('is_consultoria', '_sem_traco', '_textos', 'carteira_alcanca', '_dia_util', '_prazo_pela_reuniao', '_carteira_dias', '_numero_calculado', '_carteira_resumo', 'carteira_lista', 'carteira_hoje', 'carteira_projeto', 'carteira_criar',
              'carteira_passar', '_gerar_tarefas', '_ligar_reunioes', 'carteira_passo', 'carteira_marcar', 'carteira_concluir_reuniao', 'carteira_plano_colar', 'carteira_medir', 'carteira_publicar', 'carteira_abrir_area', 'metodo_indice', 'metodo_passo', 'metodo_aula', 'metodo_estudar',
              'carteira_consultores', '_meu_projeto', 'minha_consultoria_integral', 'minha_tarefa_da_consultoria', 'minha_medicao_da_consultoria', 'tem_consultoria_integral', 'trg_perfil_consultoria', 'trg_carteira_projeto', 'trg_carteira_passo', 'trg_carteira_mesmo_projeto',
              'trg_carteira_tarefa', 'trg_carteira_registro', 'trg_carteira_reuniao', 'trg_carteira_medicao') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    execute format('grant execute on function %s to service_role', f.s);
    if f.proname in ('is_consultoria', 'carteira_alcanca') or f.proname !~ '^(_|trg_)' then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;
