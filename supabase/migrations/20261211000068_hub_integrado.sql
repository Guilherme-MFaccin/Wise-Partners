-- Wise Hub dentro do portal (docs/hub/PLANO_INTEGRACAO.md), 11/12/2026.
-- 1. Perfil da consultoria em R$ 130 mil por mês; quem está no perfil vira lead no funil, quem está fora segue para o formulário guiado.
-- 2. A empresa que veio pelo link do parceiro ganha conta própria (parceiros do tipo cliente, origem hub) ligada ao parceiro de origem.
-- 3. Formação (conteúdos, trilhas, Método Wise, progresso e certificado), ferramentas (calculadoras e autoavaliações),
--    diagnóstico da reunião, plano de 3 meses, tarefas da empresa e mensagens de acompanhamento.
-- 4. Marca do parceiro (cores) para a página do cliente, o login e a área da empresa.
-- O roteiro do diagnóstico, os prompts da IA e os links das aulas são carregados direto na produção (metodologia interna).

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Faixas de faturamento com o corte em 130 mil (as antigas seguem válidas nos registros que já existem)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.faixa_faturamento_ordem(p text) returns int
language sql immutable as $$
  select case p when 'ate_100k' then 1 when 'ate_130k' then 1 when '100k_250k' then 2 when '130k_250k' then 2
                when '250k_500k' then 3 when '500k_1m' then 4 when '1m_5m' then 5 when 'acima_5m' then 6 end
$$;

alter table public.config_landing_cliente drop constraint if exists config_landing_cliente_icp_min_vendedores_check;
alter table public.config_landing_cliente add constraint config_landing_cliente_icp_min_vendedores_check
  check (icp_min_vendedores between 0 and 1000);
alter table public.config_landing_cliente add column if not exists texto_parceiro text
  default 'Oi! Vi que você se cadastrou na página da Wise Makers. Eles vão te chamar no WhatsApp para marcar o diagnóstico. Responde lá, por favor, que vale muito a pena.';
update public.config_landing_cliente set icp_min_vendedores = 0, icp_faturamento_min = '130k_250k' where id = 1;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Empresa cliente com conta no portal: origem, parceiro de origem e cores do parceiro (white label)
-- ---------------------------------------------------------------------------------------------------------------
alter table public.parceiros add column if not exists parceiro_origem_id uuid references public.parceiros(id) on delete set null;
alter table public.parceiros add column if not exists cor_principal text check (cor_principal is null or cor_principal ~ '^#[0-9a-fA-F]{6}$');
alter table public.parceiros add column if not exists cor_destaque text check (cor_destaque is null or cor_destaque ~ '^#[0-9a-fA-F]{6}$');
create index if not exists parceiros_origem on public.parceiros (parceiro_origem_id) where parceiro_origem_id is not null;
comment on column public.parceiros.parceiro_origem_id is 'Parceiro cujo link trouxe esta empresa cliente. A área da empresa usa a marca dele.';

alter table public.cadastros_cliente drop constraint if exists cadastros_cliente_caminho_check;
alter table public.cadastros_cliente add constraint cadastros_cliente_caminho_check
  check (caminho in ('agenda', 'autodiagnostico', 'lead', 'solo'));
alter table public.cadastros_cliente drop constraint if exists cadastros_cliente_status_check;
alter table public.cadastros_cliente add constraint cadastros_cliente_status_check
  check (status in ('cadastrado', 'agenda_liberada', 'reuniao_agendada', 'reuniao_feita', 'diagnostico_feito', 'descartado',
                    'formulario', 'conta_criada'));
alter table public.cadastros_cliente add column if not exists formulario jsonb not null default '{}'::jsonb;
alter table public.cadastros_cliente add column if not exists formulario_passo int not null default 0;
alter table public.cadastros_cliente add column if not exists formulario_concluido_em timestamptz;
alter table public.cadastros_cliente add column if not exists empresa_id uuid references public.parceiros(id) on delete set null;
grant select (formulario, formulario_passo, formulario_concluido_em, empresa_id) on public.cadastros_cliente to authenticated;

alter table public.indicacoes add column if not exists empresa_id uuid references public.parceiros(id) on delete set null;
comment on column public.indicacoes.empresa_id is 'Empresa cliente com acesso ao portal, criada ao publicar o plano.';

-- Lead do cadastro, sem checagem de papel: usado pelo cadastro da página (servidor) e pela Gestão
create or replace function public._lead_do_cadastro(p_cadastro uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_id uuid; v_wise uuid;
begin
  select id into v_id from public.indicacoes where cadastro_id = p_cadastro;
  if v_id is not null then return v_id; end if;
  select * into c from public.cadastros_cliente where id = p_cadastro;
  if not found then raise exception 'Cadastro não encontrado.' using errcode = 'P0001'; end if;
  if c.parceiro_id is null then raise exception 'Este cadastro não veio de um parceiro.' using errcode = 'P0001'; end if;
  select id into v_wise from public.empresas_grupo where codigo = 'wise' or nome = 'Wise Makers' order by (codigo = 'wise') desc limit 1;
  v_id := public._registrar_indicacao_core(jsonb_build_object(
            'sentido', 'parceiro_para_grupo', 'empresa_grupo_id', v_wise,
            'cliente_razao_social', coalesce(nullif(btrim(c.empresa), ''), c.nome), 'cliente_cnpj', nullif(c.cnpj, ''),
            'contato_nome', c.nome, 'contato_email', c.email, 'contato_telefone', c.whatsapp,
            'consentimento', true,
            'necessidade', concat_ws(' ', nullif(btrim(c.desafio), '') || '.', format('Faturamento médio: %s. Vendedores: %s.', c.faturamento_faixa, c.vendedores),
                                     'Segmento: ' || nullif(btrim(c.segmento), '') || '.')),
          'sistema', c.parceiro_id, 'link_parceiro');
  update public.indicacoes
     set cadastro_id = p_cadastro,
         etapa = case c.status when 'reuniao_agendada' then 'reuniao' when 'reuniao_feita' then 'dados'
                               when 'diagnostico_feito' then 'proposta' when 'descartado' then 'perdida' else 'em_contato' end,
         data_reuniao = coalesce((c.reuniao_em at time zone 'America/Sao_Paulo')::date, data_reuniao)
   where id = v_id;
  return v_id;
end $$;
revoke execute on function public._lead_do_cadastro(uuid) from public, anon, authenticated;

create or replace function public.oportunidade_do_cadastro(p_cadastro uuid)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return public._lead_do_cadastro(p_cadastro);
end $$;

-- Cadastro da página do cliente: no perfil vira lead (etapa Agendar diagnóstico, com a tarefa de contato);
-- fora do perfil segue para o formulário guiado com a mesma chave.
create or replace function public.cadastrar_cliente_parceiro(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_chave text := encode(extensions.gen_random_bytes(18), 'hex');
  v_cnpj text := public.somente_digitos(p->>'cnpj');
  v_faixa text := btrim(coalesce(p->>'faturamento_faixa', ''));
  v_vend int;
  v_icp boolean;
  v_cfg public.config_landing_cliente;
  v_priv text;
  v_link public.links_cliente;
  v_parc public.parceiros;
  v_email text := lower(btrim(p->>'email'));
  v_lead uuid;
begin
  select * into v_cfg from public.config_landing_cliente where id = 1;
  if v_cfg.id is null or not v_cfg.publicada then raise exception 'A página está fechada no momento.' using errcode = 'P0001'; end if;
  select * into v_link from public.links_cliente where codigo = lower(btrim(p->>'codigo')) and ativo;
  if v_link.id is null then raise exception 'Link inválido.' using errcode = 'P0001'; end if;
  select * into v_parc from public.parceiros where id = v_link.parceiro_id;
  if not (public.parceiro_assinado(v_parc.id) or v_link.liberado_sem_contrato) or v_parc.data_encerramento is not null then
    raise exception 'Link inválido.' using errcode = 'P0001';
  end if;

  -- Formulário simples: empresa, responsável, e-mail, WhatsApp, vendedores e faturamento médio. CNPJ, cargo, segmento e
  -- desafio são opcionais aqui (o formulário guiado e a reunião completam).
  if coalesce(btrim(p->>'nome'), '') = '' or coalesce(btrim(p->>'empresa'), '') = '' or coalesce(btrim(p->>'whatsapp'), '') = '' then
    raise exception 'Preencha todos os campos.' using errcode = 'P0001';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.' using errcode = 'P0001'; end if;
  if length(coalesce(v_cnpj, '')) not in (0, 14) then raise exception 'CNPJ inválido.' using errcode = 'P0001'; end if;
  if public.faixa_faturamento_ordem(v_faixa) is null then raise exception 'Escolha a faixa de faturamento.' using errcode = 'P0001'; end if;
  if coalesce(p->>'vendedores', '') !~ '^\d{1,6}$' then raise exception 'Informe quantas pessoas vendem na empresa.' using errcode = 'P0001'; end if;
  v_vend := (p->>'vendedores')::int;
  if coalesce((p->>'aceite_privacidade')::boolean, false) is not true then
    raise exception 'É preciso aceitar a política de privacidade.' using errcode = 'P0001';
  end if;

  v_icp := v_vend >= v_cfg.icp_min_vendedores
           and (v_cfg.icp_faturamento_min is null or public.faixa_faturamento_ordem(v_faixa) >= public.faixa_faturamento_ordem(v_cfg.icp_faturamento_min));
  select privacidade_versao into v_priv from public.config_landing where id = 1;

  insert into public.cadastros_cliente (parceiro_id, link_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores,
    segmento, desafio, autoriza_parceiro, privacidade_versao, icp, caminho, status, chave,
    utm_source, utm_medium, utm_campaign, utm_content, utm_term, referencia, formulario)
  values (v_parc.id, v_link.id, btrim(p->>'nome'), v_email, btrim(p->>'whatsapp'), btrim(p->>'empresa'), coalesce(v_cnpj, ''),
    coalesce(btrim(p->>'cargo'), ''), v_faixa, v_vend, coalesce(btrim(p->>'segmento'), ''), coalesce(btrim(p->>'desafio'), ''),
    coalesce((p->>'autoriza_parceiro')::boolean, false),
    coalesce(v_priv, '2026-11-06'), v_icp, case when v_icp then 'lead' else 'solo' end,
    case when v_icp then 'cadastrado' else 'formulario' end, v_chave,
    nullif(p->>'utm_source', ''), nullif(p->>'utm_medium', ''), nullif(p->>'utm_campaign', ''), nullif(p->>'utm_content', ''),
    nullif(p->>'utm_term', ''), nullif(p->>'referencia', ''),
    jsonb_build_object('geral', jsonb_build_object('empresa', btrim(p->>'empresa'), 'segmento', btrim(p->>'segmento'), 'responsavel', btrim(p->>'nome'))))
  returning id into v_id;

  if v_icp then
    begin
      v_lead := public._lead_do_cadastro(v_id);
    exception when others then
      -- Cliente já indicado (proteção de 180 dias) ou outro impedimento: o cadastro fica e a Gestão decide
      v_lead := null;
      perform public.notificar_responsavel(v_parc.id, 'cliente_link', 'Cadastro no perfil sem lead criado',
        format('%s se cadastrou pelo link de %s, mas o lead não foi criado: %s', btrim(p->>'empresa'), v_parc.nome_fantasia, sqlerrm),
        '/app/oportunidades/wise');
    end;
  end if;

  perform public.notificar_parceiro(v_parc.id, 'cliente_link', 'Um cliente entrou pelo seu link',
    case when v_icp
      then format('%s se cadastrou e a Wise Makers vai chamar no WhatsApp para marcar o diagnóstico. Avise o cliente para responder: "%s"',
                  btrim(p->>'empresa'), coalesce(v_cfg.texto_parceiro, ''))
      else format('%s se cadastrou e está montando o plano de ação no portal.', btrim(p->>'empresa')) end,
    '/parceiro/indicar');
  perform public.notificar_responsavel(v_parc.id, 'cliente_link',
    case when v_icp then 'Cliente no perfil pelo link de parceiro' else 'Cliente fora do perfil pelo link de parceiro' end,
    format('%s (%s vendedores, faixa %s) chegou pelo link de %s.', btrim(p->>'empresa'), v_vend, v_faixa, v_parc.nome_fantasia),
    case when v_lead is not null then '/app/oportunidades/o/' || v_lead else '/app/oportunidades/wise' end);

  return jsonb_build_object('id', v_id, 'chave', v_chave, 'icp', v_icp, 'caminho', case when v_icp then 'lead' else 'solo' end,
    'parceiro', v_parc.nome_fantasia);
end $$;
revoke execute on function public.cadastrar_cliente_parceiro(jsonb) from public, anon, authenticated;
grant execute on function public.cadastrar_cliente_parceiro(jsonb) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Formulário guiado (fora do perfil): carregar, salvar por passo e concluir. Só o servidor chama (id + chave).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public._cadastro_por_chave(p_id uuid, p_chave text)
returns public.cadastros_cliente language plpgsql stable security definer set search_path = public as $$
declare c public.cadastros_cliente;
begin
  select * into c from public.cadastros_cliente where id = p_id and chave = p_chave and caminho = 'solo';
  if not found then raise exception 'Link inválido ou vencido.' using errcode = 'P0001'; end if;
  return c;
end $$;
revoke execute on function public._cadastro_por_chave(uuid, text) from public, anon, authenticated;

create or replace function public.formulario_cliente_carregar(p_id uuid, p_chave text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.cadastros_cliente;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  return jsonb_build_object('empresa', c.empresa, 'nome', c.nome, 'email', c.email, 'segmento', c.segmento,
    'formulario', c.formulario, 'passo', c.formulario_passo, 'concluido', c.formulario_concluido_em is not null,
    'conta', c.empresa_id is not null, 'parceiro_id', c.parceiro_id);
end $$;

create or replace function public.formulario_cliente_salvar(p_id uuid, p_chave text, p_passo int, p_dados jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v jsonb := '{}'::jsonb; k text;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  if c.formulario_concluido_em is not null then raise exception 'Este formulário já foi concluído.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_dados) <> 'object' or length(p_dados::text) > 60000 then raise exception 'Dados inválidos.' using errcode = 'P0001'; end if;
  -- Só os blocos conhecidos; cada bloco substitui o anterior
  for k in select jsonb_object_keys(p_dados) loop
    if k in ('geral', 'comercial', 'estrutura', 'marketing', 'crm', 'gestao', 'processo', 'pessoas', 'matriz') then
      v := v || jsonb_build_object(k, p_dados->k);
    end if;
  end loop;
  update public.cadastros_cliente
     set formulario = formulario || v, formulario_passo = greatest(formulario_passo, least(coalesce(p_passo, 0), 20)), atualizado_em = now()
   where id = c.id;
  return jsonb_build_object('ok', true);
end $$;

-- Cria (ou reaproveita pelo CNPJ) a empresa cliente do cadastro e marca o formulário como concluído
create or replace function public.concluir_formulario_cliente(p_id uuid, p_chave text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_emp uuid; v_res jsonb; v_cnpj text;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  v_cnpj := coalesce(nullif(c.cnpj, ''), nullif(public.somente_digitos(c.formulario #>> '{geral,cnpj}'), ''));
  if v_cnpj is not null and length(v_cnpj) <> 14 then v_cnpj := null; end if;
  if c.empresa_id is not null then
    return jsonb_build_object('empresa_id', c.empresa_id, 'email', c.email, 'nome', c.nome, 'ja_existia', true);
  end if;
  if coalesce(c.formulario->'matriz', '{}'::jsonb) = '{}'::jsonb then
    raise exception 'Responda a matriz de governança antes de concluir.' using errcode = 'P0001';
  end if;
  if v_cnpj is not null then
    select id into v_emp from public.parceiros where public.somente_digitos(cnpj) = v_cnpj limit 1;
  end if;
  if v_emp is null then
    insert into public.parceiros (nome_fantasia, cnpj, tipo_parceria, origem, etapa, parceiro_origem_id)
    values (coalesce(nullif(btrim(c.formulario #>> '{geral,empresa}'), ''), c.empresa), v_cnpj, 'cliente', 'hub', 'qualificacao', c.parceiro_id)
    returning id into v_emp;
  else
    update public.parceiros set parceiro_origem_id = coalesce(parceiro_origem_id, c.parceiro_id) where id = v_emp and tipo_parceria = 'cliente';
  end if;
  begin
    v_res := public.resultado_matriz_5x5(c.formulario->'matriz');
  exception when others then v_res := null;
  end;
  update public.cadastros_cliente
     set empresa_id = v_emp, formulario_concluido_em = now(), status = 'conta_criada', cnpj = coalesce(v_cnpj, cnpj),
         diagnostico_respostas = c.formulario->'matriz', diagnostico_resultado = v_res, diagnostico_em = now(), atualizado_em = now()
   where id = c.id;
  perform public.notificar_parceiro(c.parceiro_id, 'cliente_link', 'Cliente com plano de ação no portal',
    format('%s concluiu o formulário e recebeu o plano de ação de 3 meses no portal.', c.empresa), '/parceiro/indicar');
  return jsonb_build_object('empresa_id', v_emp, 'email', c.email, 'nome', c.nome, 'ja_existia', false);
end $$;

revoke execute on function public.formulario_cliente_carregar(uuid, text) from public, anon, authenticated;
revoke execute on function public.formulario_cliente_salvar(uuid, text, int, jsonb) from public, anon, authenticated;
revoke execute on function public.concluir_formulario_cliente(uuid, text) from public, anon, authenticated;
grant execute on function public.formulario_cliente_carregar(uuid, text) to service_role;
grant execute on function public.formulario_cliente_salvar(uuid, text, int, jsonb) to service_role;
grant execute on function public.concluir_formulario_cliente(uuid, text) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Formação: conteúdos, trilhas, Método Wise, progresso e certificado. Tudo livre para quem tem acesso ao portal.
-- ---------------------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('formacao', 'formacao', true) on conflict (id) do nothing;
create policy st_formacao_gestao on storage.objects for all to authenticated
  using (bucket_id = 'formacao' and public.is_parcerias()) with check (bucket_id = 'formacao' and public.is_parcerias());

create or replace function public.tem_acesso_portal() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo)
$$;

create table public.formacao_conteudos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  codigo text unique,
  tipo text not null check (tipo in ('aula', 'case', 'playbook', 'planilha', 'template', 'insight', 'material')),
  titulo text not null check (length(titulo) between 2 and 160),
  subtitulo text,
  descricao text,
  corpo text,
  tema text,
  nivel text check (nivel in ('introdutorio', 'intermediario', 'avancado')),
  minutos int check (minutos between 0 and 1000),
  capa_caminho text,
  capa_url text check (capa_url is null or capa_url ~ '^https://'),
  video_url text check (video_url is null or video_url ~ '^https://'),
  arquivo_url text check (arquivo_url is null or arquivo_url ~ '^https://'),
  link_url text check (link_url is null or link_url ~ '^https://'),
  formato_video text not null default 'paisagem' check (formato_video in ('paisagem', 'retrato')),
  publicado boolean not null default true,
  destaque boolean not null default false,
  ordem int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger t_upd before update on public.formacao_conteudos for each row execute function public.set_updated_at();

create table public.formacao_trilhas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  titulo text not null,
  descricao text,
  capa_caminho text,
  certificado boolean not null default true,
  publicado boolean not null default true,
  ordem int not null default 0,
  created_at timestamptz not null default now()
);

create table public.formacao_trilha_itens (
  trilha_id uuid not null references public.formacao_trilhas(id) on delete cascade,
  conteudo_id uuid not null references public.formacao_conteudos(id) on delete cascade,
  posicao int not null default 0,
  modulo text,
  primary key (trilha_id, conteudo_id)
);

create table public.formacao_metodo (
  id uuid primary key default gen_random_uuid(),
  fase text not null check (fase in ('Diagnosticar', 'Planejar', 'Estruturar', 'Escalar')),
  posicao int not null,
  titulo text not null,
  descricao text,
  conteudo_id uuid references public.formacao_conteudos(id) on delete set null,
  trilha_id uuid references public.formacao_trilhas(id) on delete set null,
  rota text check (rota is null or rota ~ '^/'),
  minutos int,
  unique (posicao)
);

create table public.formacao_progresso (
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  conteudo_id uuid not null references public.formacao_conteudos(id) on delete cascade,
  concluido_em timestamptz,
  favorito boolean not null default false,
  ultimo_acesso timestamptz not null default now(),
  primary key (perfil_id, conteudo_id)
);

create table public.formacao_metodo_feito (
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  etapa_id uuid not null references public.formacao_metodo(id) on delete cascade,
  feito_em timestamptz not null default now(),
  primary key (perfil_id, etapa_id)
);

create table public.formacao_certificados (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  trilha_id uuid not null references public.formacao_trilhas(id) on delete cascade,
  nome text not null,
  emitido_em timestamptz not null default now(),
  unique (perfil_id, trilha_id)
);

alter table public.formacao_conteudos enable row level security;
alter table public.formacao_trilhas enable row level security;
alter table public.formacao_trilha_itens enable row level security;
alter table public.formacao_metodo enable row level security;
alter table public.formacao_progresso enable row level security;
alter table public.formacao_metodo_feito enable row level security;
alter table public.formacao_certificados enable row level security;

create policy fc_ler on public.formacao_conteudos for select to authenticated using ((publicado and public.tem_acesso_portal()) or public.is_parcerias());
create policy fc_gestao on public.formacao_conteudos for all to authenticated using (public.is_parcerias()) with check (public.is_parcerias());
create policy ft_ler on public.formacao_trilhas for select to authenticated using ((publicado and public.tem_acesso_portal()) or public.is_parcerias());
create policy ft_gestao on public.formacao_trilhas for all to authenticated using (public.is_parcerias()) with check (public.is_parcerias());
create policy fti_ler on public.formacao_trilha_itens for select to authenticated using (public.tem_acesso_portal());
create policy fti_gestao on public.formacao_trilha_itens for all to authenticated using (public.is_parcerias()) with check (public.is_parcerias());
create policy fm_ler on public.formacao_metodo for select to authenticated using (public.tem_acesso_portal());
create policy fm_gestao on public.formacao_metodo for all to authenticated using (public.is_parcerias()) with check (public.is_parcerias());
create policy fp_meu on public.formacao_progresso for all to authenticated using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
create policy fp_interno on public.formacao_progresso for select to authenticated using (public.is_interno());
create policy fmf_meu on public.formacao_metodo_feito for all to authenticated using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
create policy fcert_meu on public.formacao_certificados for select to authenticated using (perfil_id = auth.uid() or public.is_interno());
grant select, insert, update, delete on public.formacao_conteudos, public.formacao_trilhas, public.formacao_trilha_itens,
  public.formacao_metodo, public.formacao_progresso, public.formacao_metodo_feito to authenticated;
grant select on public.formacao_certificados to authenticated;

-- Marca ou desmarca a aula como concluída (e registra o acesso)
create or replace function public.formacao_marcar(p_conteudo uuid, p_concluido boolean default null, p_favorito boolean default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.tem_acesso_portal() then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  insert into public.formacao_progresso (perfil_id, conteudo_id, concluido_em, favorito)
  values (auth.uid(), p_conteudo, case when p_concluido then now() end, coalesce(p_favorito, false))
  on conflict (perfil_id, conteudo_id) do update
    set ultimo_acesso = now(),
        concluido_em = case when p_concluido is null then formacao_progresso.concluido_em
                            when p_concluido then coalesce(formacao_progresso.concluido_em, now()) else null end,
        favorito = coalesce(p_favorito, formacao_progresso.favorito);
end $$;
revoke execute on function public.formacao_marcar(uuid, boolean, boolean) from public, anon;
grant execute on function public.formacao_marcar(uuid, boolean, boolean) to authenticated;

-- Certificado da trilha: só com todos os itens concluídos
create or replace function public.formacao_emitir_certificado(p_trilha uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_falta int; v_cod text; v_nome text;
begin
  if not public.tem_acesso_portal() then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  select codigo into v_cod from public.formacao_certificados where perfil_id = auth.uid() and trilha_id = p_trilha;
  if v_cod is not null then return v_cod; end if;
  select count(*) into v_falta from public.formacao_trilha_itens i
   where i.trilha_id = p_trilha
     and not exists (select 1 from public.formacao_progresso p where p.perfil_id = auth.uid() and p.conteudo_id = i.conteudo_id and p.concluido_em is not null);
  if v_falta > 0 then raise exception 'Faltam % aulas para o certificado.', v_falta using errcode = 'P0001'; end if;
  select nome into v_nome from public.perfis where id = auth.uid();
  v_cod := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10));
  insert into public.formacao_certificados (codigo, perfil_id, trilha_id, nome) values (v_cod, auth.uid(), p_trilha, v_nome);
  return v_cod;
end $$;
revoke execute on function public.formacao_emitir_certificado(uuid) from public, anon;
grant execute on function public.formacao_emitir_certificado(uuid) to authenticated;

-- Verificação pública do certificado (página /certificado/:codigo)
create or replace function public.formacao_verificar_certificado(p_codigo text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nome', c.nome, 'trilha', t.titulo, 'emitido_em', c.emitido_em,
           'minutos', (select coalesce(sum(x.minutos), 0) from public.formacao_trilha_itens i join public.formacao_conteudos x on x.id = i.conteudo_id where i.trilha_id = t.id))
    from public.formacao_certificados c join public.formacao_trilhas t on t.id = c.trilha_id
   where c.codigo = upper(btrim(p_codigo))
$$;
grant execute on function public.formacao_verificar_certificado(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Ferramentas: autoavaliações rápidas (configuração no banco) e calculadoras (cálculo na tela, histórico aqui)
-- ---------------------------------------------------------------------------------------------------------------
create table public.diagnosticos_rapidos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  titulo text not null,
  objetivo text,
  minutos int,
  modo text not null default 'soma' check (modo in ('soma', 'percentual')),
  config jsonb not null default '{}'::jsonb,
  publicado boolean not null default true,
  ordem int not null default 0,
  updated_at timestamptz not null default now()
);
create trigger t_upd before update on public.diagnosticos_rapidos for each row execute function public.set_updated_at();

create table public.respostas_diagnostico (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  parceiro_id uuid references public.parceiros(id) on delete cascade,
  diagnostico_id uuid not null references public.diagnosticos_rapidos(id) on delete cascade,
  respostas jsonb not null,
  resultado jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.respostas_diagnostico (perfil_id, created_at desc);

create table public.calculos_empresa (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.perfis(id) on delete cascade default auth.uid(),
  parceiro_id uuid references public.parceiros(id) on delete cascade default public.parceiro_atual(),
  tipo text not null check (tipo in ('receita_base', 'meta_capacidade', 'custo_improdutividade', 'previsibilidade_funil', 'dependencia_dono', 'capacidade_prospeccao')),
  entradas jsonb not null,
  resultado jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.calculos_empresa (perfil_id, created_at desc);

alter table public.diagnosticos_rapidos enable row level security;
alter table public.respostas_diagnostico enable row level security;
alter table public.calculos_empresa enable row level security;
create policy dr_ler on public.diagnosticos_rapidos for select to authenticated using ((publicado and public.tem_acesso_portal()) or public.is_parcerias());
create policy dr_gestao on public.diagnosticos_rapidos for all to authenticated using (public.is_parcerias()) with check (public.is_parcerias());
create policy rd_ler on public.respostas_diagnostico for select to authenticated
  using (perfil_id = auth.uid() or public.is_interno() or (parceiro_id is not null and parceiro_id = public.parceiro_atual()));
create policy ce_ler on public.calculos_empresa for select to authenticated
  using (perfil_id = auth.uid() or public.is_interno() or (parceiro_id is not null and parceiro_id = public.parceiro_atual()));
create policy ce_criar on public.calculos_empresa for insert to authenticated with check (perfil_id = auth.uid() and public.tem_acesso_portal());
create policy ce_apagar on public.calculos_empresa for delete to authenticated using (perfil_id = auth.uid());
grant select, insert, update, delete on public.diagnosticos_rapidos to authenticated;
grant select on public.respostas_diagnostico to authenticated;
grant select, insert, delete on public.calculos_empresa to authenticated;

-- Pontua a autoavaliação no banco: total, nível pela faixa e nota por pilar (0 a 100)
create or replace function public.responder_diagnostico_rapido(p_slug text, p_respostas jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  d public.diagnosticos_rapidos; q jsonb; o jsonb; v_soma int := 0; v_max int := 0; v_n int := 0; v_nota numeric;
  v_pil jsonb := '{}'::jsonb; v_pmax jsonb := '{}'::jsonb; v_pid text; v_nivel jsonb; v_res jsonb; v_pilares jsonb := '[]'::jsonb; p jsonb;
  v_escolha int; v_top int;
begin
  if not public.tem_acesso_portal() then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  select * into d from public.diagnosticos_rapidos where slug = p_slug and publicado;
  if not found then raise exception 'Autoavaliação não encontrada.' using errcode = 'P0001'; end if;
  for q in select * from jsonb_array_elements(d.config->'questions') loop
    v_escolha := (p_respostas->>(q->>'id'))::int;
    if v_escolha is null then raise exception 'Responda todas as perguntas.' using errcode = 'P0001'; end if;
    select max((x->>'score')::int) into v_top from jsonb_array_elements(q->'options') x;
    if not exists (select 1 from jsonb_array_elements(q->'options') x where (x->>'score')::int = v_escolha) then
      raise exception 'Resposta inválida.' using errcode = 'P0001';
    end if;
    v_soma := v_soma + v_escolha; v_max := v_max + v_top; v_n := v_n + 1;
    v_pid := coalesce(q->>'pillar', q->>'step');
    if v_pid is not null then
      v_pil := jsonb_set(v_pil, array[v_pid], to_jsonb(coalesce((v_pil->>v_pid)::int, 0) + v_escolha));
      v_pmax := jsonb_set(v_pmax, array[v_pid], to_jsonb(coalesce((v_pmax->>v_pid)::int, 0) + v_top));
    end if;
  end loop;
  v_nota := case when d.modo = 'percentual' then round(v_soma * 100.0 / greatest(v_max, 1)) else v_soma end;
  select x into v_nivel from jsonb_array_elements(d.config->'levels') x where (x->>'min')::numeric <= v_nota
   order by (x->>'min')::numeric desc limit 1;
  for v_pid in select jsonb_object_keys(v_pil) loop
    p := coalesce((select x from jsonb_array_elements(d.config->'pillars') x where x->>'id' = v_pid limit 1), jsonb_build_object('id', v_pid, 'label', v_pid));
    v_pilares := v_pilares || jsonb_build_object('id', v_pid, 'rotulo', coalesce(p->>'label', v_pid),
      'nota', round((v_pil->>v_pid)::numeric * 100 / greatest((v_pmax->>v_pid)::numeric, 1)));
  end loop;
  v_res := jsonb_build_object('nota', v_nota, 'maximo', case when d.modo = 'percentual' then 100 else v_max end,
    'nivel', v_nivel->>'label', 'resumo', v_nivel->>'summary', 'pilares', v_pilares);
  insert into public.respostas_diagnostico (perfil_id, parceiro_id, diagnostico_id, respostas, resultado)
  values (auth.uid(), public.parceiro_atual(), d.id, p_respostas, v_res);
  return v_res;
end $$;
revoke execute on function public.responder_diagnostico_rapido(text, jsonb) from public, anon;
grant execute on function public.responder_diagnostico_rapido(text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Consultoria: roteiro do diagnóstico, prompts da IA e o diagnóstico registrado no lead
-- ---------------------------------------------------------------------------------------------------------------
create table public.roteiros_diagnostico (
  versao text primary key,
  titulo text not null,
  conteudo jsonb not null,
  ativo boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.perfis(id) on delete set null default auth.uid()
);
create unique index roteiros_um_ativo on public.roteiros_diagnostico (ativo) where ativo;
create trigger t_upd before update on public.roteiros_diagnostico for each row execute function public.set_updated_at();

create table public.prompts_ia (
  chave text not null check (chave in ('conferencia', 'planejamento_consultoria', 'planejamento_solo', 'sugestao_tarefa')),
  versao int not null default 1,
  texto text not null,
  modelo text,
  ativo boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.perfis(id) on delete set null default auth.uid(),
  primary key (chave, versao)
);
create unique index prompts_um_ativo on public.prompts_ia (chave) where ativo;
create trigger t_upd before update on public.prompts_ia for each row execute function public.set_updated_at();

create table public.diagnosticos_lead (
  indicacao_id uuid primary key references public.indicacoes(id) on delete cascade,
  roteiro_versao text references public.roteiros_diagnostico(versao) on delete set null,
  respostas jsonb not null default '{}'::jsonb,
  matriz jsonb not null default '{}'::jsonb,
  matriz_resultado jsonb,
  dados jsonb not null default '{}'::jsonb,
  participantes text,
  modalidade text check (modalidade in ('online', 'presencial')),
  transcricao text,
  observacoes text,
  realizado_em date,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.perfis(id) on delete set null default auth.uid()
);

create or replace function public.trg_diagnostico_lead() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  if new.matriz is distinct from coalesce(old.matriz, '{}'::jsonb) or (tg_op = 'INSERT' and new.matriz <> '{}'::jsonb) then
    begin
      new.matriz_resultado := case when (select count(*) from jsonb_object_keys(new.matriz)) = 25 then public.resultado_matriz_5x5(new.matriz) end;
    exception when others then new.matriz_resultado := null;
    end;
  end if;
  return new;
end $$;
create trigger t_diagnostico_lead before insert or update on public.diagnosticos_lead for each row execute function public.trg_diagnostico_lead();

alter table public.roteiros_diagnostico enable row level security;
alter table public.prompts_ia enable row level security;
alter table public.diagnosticos_lead enable row level security;
create policy rot_ler on public.roteiros_diagnostico for select to authenticated using (public.is_interno());
create policy rot_gestao on public.roteiros_diagnostico for all to authenticated using (public.is_parcerias()) with check (public.is_parcerias());
create policy pia_gestao on public.prompts_ia for all to authenticated using (public.is_parcerias()) with check (public.is_parcerias());
create policy dl_interno on public.diagnosticos_lead for all to authenticated using (public.is_interno()) with check (public.is_interno());
grant select, insert, update, delete on public.roteiros_diagnostico, public.prompts_ia, public.diagnosticos_lead to authenticated;

-- Trocar a versão ativa numa transação só (o índice único permite uma ativa por vez): nunca fica sem versão ativa
create or replace function public.ativar_roteiro(p_versao text) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão muda o roteiro.' using errcode = '42501'; end if;
  if not exists (select 1 from public.roteiros_diagnostico where versao = p_versao) then raise exception 'Versão do roteiro não encontrada.'; end if;
  update public.roteiros_diagnostico set ativo = false where ativo and versao <> p_versao;
  update public.roteiros_diagnostico set ativo = true where versao = p_versao;
end $$;
revoke execute on function public.ativar_roteiro(text) from public, anon;
grant execute on function public.ativar_roteiro(text) to authenticated;

create or replace function public.ativar_prompt(p_chave text, p_versao int) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão muda os prompts.' using errcode = '42501'; end if;
  if not exists (select 1 from public.prompts_ia where chave = p_chave and versao = p_versao) then raise exception 'Versão do prompt não encontrada.'; end if;
  update public.prompts_ia set ativo = false where chave = p_chave and ativo and versao <> p_versao;
  update public.prompts_ia set ativo = true where chave = p_chave and versao = p_versao;
end $$;
revoke execute on function public.ativar_prompt(text, int) from public, anon;
grant execute on function public.ativar_prompt(text, int) to authenticated;

-- Nova versão de um prompt: entra ativa, a anterior fica no histórico
create or replace function public.nova_versao_prompt(p_chave text, p_texto text, p_modelo text default null) returns int
language plpgsql security invoker set search_path = public as $$
declare v int;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão muda os prompts.' using errcode = '42501'; end if;
  if coalesce(btrim(p_texto), '') = '' then raise exception 'Escreva o texto do prompt.'; end if;
  select coalesce(max(versao), 0) + 1 into v from public.prompts_ia where chave = p_chave;
  update public.prompts_ia set ativo = false where chave = p_chave and ativo;
  insert into public.prompts_ia (chave, versao, texto, modelo, ativo) values (p_chave, v, p_texto, nullif(btrim(p_modelo), ''), true);
  return v;
end $$;
revoke execute on function public.nova_versao_prompt(text, text, text) from public, anon;
grant execute on function public.nova_versao_prompt(text, text, text) to authenticated;

-- O grupo de WhatsApp ligado ao lead, para todo o time (a tabela de grupos só abre para a Gestão)
create or replace function public.grupo_do_lead(p_indicacao uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_interno() then null else
    (select jsonb_build_object('nome', g.nome, 'convite', g.convite) from public.whatsapp_grupos g
      where g.indicacao_id = p_indicacao and g.ativo and g.tipo = 'grupo' order by g.ativado_em desc nulls last limit 1) end
$$;
revoke execute on function public.grupo_do_lead(uuid) from public, anon;
grant execute on function public.grupo_do_lead(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Plano de 3 meses, tarefas da empresa e mensagens de acompanhamento
-- ---------------------------------------------------------------------------------------------------------------
create table public.planos_empresa (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid references public.parceiros(id) on delete cascade,
  indicacao_id uuid references public.indicacoes(id) on delete set null,
  cadastro_id uuid references public.cadastros_cliente(id) on delete set null,
  origem text not null check (origem in ('solo', 'consultoria')),
  situacao text not null default 'gerando' check (situacao in ('gerando', 'rascunho', 'publicado', 'arquivado', 'erro')),
  etapa_ia text check (etapa_ia in ('conferencia', 'plano')),
  conferencia jsonb,
  conteudo jsonb,
  feito_por text check (feito_por in ('ia', 'regras', 'consultor')),
  modelo text,
  erro text,
  inicio date,
  fim date,
  gerado_em timestamptz,
  gerado_por uuid references public.perfis(id) on delete set null,
  publicado_em timestamptz,
  publicado_por uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plano_tem_dono check (parceiro_id is not null or indicacao_id is not null)
);
create index on public.planos_empresa (parceiro_id, situacao);
create index on public.planos_empresa (indicacao_id);
create trigger t_upd before update on public.planos_empresa for each row execute function public.set_updated_at();

create table public.tarefas_empresa (
  id uuid primary key default gen_random_uuid(),
  plano_id uuid references public.planos_empresa(id) on delete cascade,
  parceiro_id uuid not null references public.parceiros(id) on delete cascade,
  acao_id text,
  mes int check (mes between 1 and 12),
  frente text,
  titulo text not null check (length(titulo) between 2 and 200),
  o_que_produzir text,
  criterio_pronto text,
  responsavel_cargo text,
  responsavel_nome text,
  responsavel_perfil_id uuid references public.perfis(id) on delete set null,
  prazo date,
  esforco text check (esforco in ('baixo', 'medio', 'alto')),
  horas numeric,
  status text not null default 'a_fazer' check (status in ('a_fazer', 'fazendo', 'feito')),
  aula_codigo text,
  conteudo_id uuid references public.formacao_conteudos(id) on delete set null,
  sugestao jsonb,
  sugestao_em timestamptz,
  notas text check (notas is null or length(notas) <= 4000),
  concluida_em timestamptz,
  ordem int not null default 0,
  criado_por uuid references public.perfis(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.tarefas_empresa (parceiro_id, status, prazo);
create index on public.tarefas_empresa (plano_id);

create or replace function public.trg_tarefa_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.is_interno() then
    -- A empresa muda andamento, dono e prazo; o resto vem do plano
    new.plano_id := old.plano_id; new.parceiro_id := old.parceiro_id; new.acao_id := old.acao_id; new.mes := old.mes;
    new.sugestao := old.sugestao; new.sugestao_em := old.sugestao_em; new.criado_por := old.criado_por;
  end if;
  if new.status = 'feito' and (tg_op = 'INSERT' or old.status <> 'feito') then new.concluida_em := now(); end if;
  if new.status <> 'feito' then new.concluida_em := null; end if;
  return new;
end $$;
create trigger t_tarefa_empresa before insert or update on public.tarefas_empresa for each row execute function public.trg_tarefa_empresa();

create table public.acompanhamentos (
  id uuid primary key default gen_random_uuid(),
  plano_id uuid not null references public.planos_empresa(id) on delete cascade,
  indicacao_id uuid references public.indicacoes(id) on delete set null,
  quando date not null,
  gatilho text,
  acoes_ligadas text[] not null default '{}',
  mensagem text not null check (length(mensagem) <= 1000),
  situacao text not null default 'pendente' check (situacao in ('pendente', 'enviada', 'pulada')),
  tarefa_id uuid references public.tarefas(id) on delete set null,
  enviada_em timestamptz,
  enviada_por uuid references public.perfis(id) on delete set null
);
create index on public.acompanhamentos (plano_id, quando);

alter table public.planos_empresa enable row level security;
alter table public.tarefas_empresa enable row level security;
alter table public.acompanhamentos enable row level security;
create policy pe_interno on public.planos_empresa for all to authenticated using (public.is_interno()) with check (public.is_interno());
-- A empresa lê o plano publicado e os que já foram publicados e depois arquivados (histórico); rascunhos nunca
create policy pe_empresa on public.planos_empresa for select to authenticated
  using ((situacao = 'publicado' or (situacao = 'arquivado' and publicado_em is not null))
         and parceiro_id is not null and parceiro_id = public.parceiro_atual());
create policy te_interno on public.tarefas_empresa for all to authenticated using (public.is_interno()) with check (public.is_interno());
create policy te_empresa_ler on public.tarefas_empresa for select to authenticated using (parceiro_id = public.parceiro_atual());
create policy te_empresa_criar on public.tarefas_empresa for insert to authenticated with check (parceiro_id = public.parceiro_atual() and plano_id is null);
create policy te_empresa_mudar on public.tarefas_empresa for update to authenticated
  using (parceiro_id = public.parceiro_atual()) with check (parceiro_id = public.parceiro_atual());
create policy te_empresa_apagar on public.tarefas_empresa for delete to authenticated using (parceiro_id = public.parceiro_atual() and plano_id is null);
create policy ac_interno on public.acompanhamentos for all to authenticated using (public.is_interno()) with check (public.is_interno());
grant select, insert, update, delete on public.planos_empresa, public.tarefas_empresa, public.acompanhamentos to authenticated;

-- Empresa cliente do lead: reaproveita a ligada ao lead ou pelo CNPJ, ou cria (tipo cliente, origem hub)
create or replace function public._empresa_do_lead(p_indicacao uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare i public.indicacoes; c public.clientes; v uuid;
begin
  select * into i from public.indicacoes where id = p_indicacao;
  if i.empresa_id is not null then return i.empresa_id; end if;
  select * into c from public.clientes where id = i.cliente_id;
  if c.cnpj_digitos is not null then select id into v from public.parceiros where public.somente_digitos(cnpj) = c.cnpj_digitos limit 1; end if;
  if v is null then
    insert into public.parceiros (nome_fantasia, cnpj, tipo_parceria, origem, etapa, parceiro_origem_id)
    values (coalesce(c.razao_social, 'Empresa'), c.cnpj, 'cliente', 'hub', 'qualificacao', i.parceiro_id)
    returning id into v;
  else
    update public.parceiros set parceiro_origem_id = coalesce(parceiro_origem_id, i.parceiro_id) where id = v and tipo_parceria = 'cliente';
  end if;
  update public.indicacoes set empresa_id = v where id = p_indicacao;
  update public.cadastros_cliente set empresa_id = coalesce(empresa_id, v) where id = i.cadastro_id;
  return v;
end $$;
revoke execute on function public._empresa_do_lead(uuid) from public, anon, authenticated;

-- Publica o plano: arquiva o anterior, cria as tarefas da empresa a partir das ações e, na consultoria,
-- agenda as mensagens de acompanhamento com uma tarefa para o consultor em cada data e a reavaliação no fim.
create or replace function public._publicar_plano(p_plano uuid, p_quem uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  pl public.planos_empresa; v_emp uuid; m jsonb; f jsonb; a jsonb; v_ord int := 0; v_ac jsonb; i public.indicacoes;
  v_tid uuid; v_cli text; v_cont uuid; v_ac_id uuid; v_fim date;
begin
  select * into pl from public.planos_empresa where id = p_plano for update;
  if not found then raise exception 'Plano não encontrado.' using errcode = 'P0001'; end if;
  if pl.conteudo is null or jsonb_typeof(pl.conteudo->'roteiro') <> 'array' then raise exception 'O plano ainda não tem o roteiro dos 3 meses.' using errcode = 'P0001'; end if;
  if pl.situacao = 'publicado' then return pl.parceiro_id; end if;
  v_emp := pl.parceiro_id;
  if v_emp is null then v_emp := public._empresa_do_lead(pl.indicacao_id); end if;

  update public.planos_empresa set situacao = 'arquivado' where parceiro_id = v_emp and situacao = 'publicado' and id <> p_plano;
  -- Tarefas abertas de planos anteriores saem; as feitas ficam no histórico
  delete from public.tarefas_empresa where parceiro_id = v_emp and plano_id is not null and plano_id <> p_plano and status <> 'feito';

  for m in select * from jsonb_array_elements(pl.conteudo->'roteiro') loop
    for f in select * from jsonb_array_elements(coalesce(m->'frentes', '[]'::jsonb)) loop
      for a in select * from jsonb_array_elements(coalesce(f->'acoes', '[]'::jsonb)) loop
        v_ord := v_ord + 1;
        select id into v_cont from public.formacao_conteudos where codigo = nullif(a->>'aula', '') limit 1;
        insert into public.tarefas_empresa (plano_id, parceiro_id, acao_id, mes, frente, titulo, o_que_produzir, criterio_pronto,
          responsavel_cargo, prazo, esforco, horas, aula_codigo, conteudo_id, ordem, criado_por)
        values (p_plano, v_emp, a->>'id', nullif(m->>'mes', '')::int, f->>'nome', left(coalesce(nullif(a->>'titulo', ''), 'Ação do plano'), 200),
          a->>'o_que_produzir', a->>'criterio_pronto', a->>'responsavel_cargo',
          case when coalesce(a->>'prazo', '') ~ '^\d{4}-\d{2}-\d{2}$' then (a->>'prazo')::date end,
          case when a->>'esforco' in ('baixo', 'medio', 'alto') then a->>'esforco' else 'medio' end,
          case when coalesce(a->>'horas_estimadas', '') ~ '^\d+(\.\d+)?$' then (a->>'horas_estimadas')::numeric end,
          nullif(a->>'aula', ''), v_cont, v_ord, p_quem);
      end loop;
    end loop;
  end loop;

  update public.planos_empresa
     set situacao = 'publicado', parceiro_id = v_emp, publicado_em = now(), publicado_por = p_quem,
         inicio = coalesce(inicio, public.hoje()), fim = coalesce(fim, public.hoje() + 90)
   where id = p_plano returning fim into v_fim;

  if pl.origem = 'consultoria' and pl.indicacao_id is not null then
    select * into i from public.indicacoes where id = pl.indicacao_id;
    select razao_social into v_cli from public.clientes where id = i.cliente_id;
    delete from public.acompanhamentos where plano_id = p_plano and situacao = 'pendente';
    for v_ac in select * from jsonb_array_elements(coalesce(pl.conteudo->'acompanhamento', '[]'::jsonb)) loop
      continue when coalesce(v_ac->>'quando', '') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(v_ac->>'mensagem', '') = '';
      insert into public.acompanhamentos (plano_id, indicacao_id, quando, gatilho, acoes_ligadas, mensagem)
      values (p_plano, pl.indicacao_id, (v_ac->>'quando')::date, v_ac->>'gatilho',
              coalesce(array(select jsonb_array_elements_text(v_ac->'acoes_ligadas')), '{}'), left(v_ac->>'mensagem', 1000))
      returning id into v_ac_id;
      insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, parceiro_id, origem, tipo, grupo, chave_regra, link,
                                  etiquetas, inicio, prazo, indicacao_id)
      values (left(format('Mandar a mensagem de acompanhamento para %s', coalesce(v_cli, 'a empresa')), 200),
              'Texto pronto no cartão do lead, aba Plano. Revise, ajuste se precisar e envie no grupo. Não é reunião de consultoria.',
              'a_fazer', 'normal', i.responsavel_id, i.parceiro_id, 'manual', 'acompanhamento', 'acompanhar',
              'acompanhamento:' || v_ac_id, '/app/oportunidades/o/' || i.id || '?aba=plano', array['Leads Wise', 'Acompanhamento'],
              greatest((v_ac->>'quando')::date, public.hoje()), greatest((v_ac->>'quando')::date, public.hoje()), i.id)
      returning id into v_tid;
      update public.acompanhamentos set tarefa_id = v_tid where id = v_ac_id;
    end loop;
    insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, parceiro_id, origem, tipo, grupo, chave_regra, link,
                                etiquetas, inicio, prazo, indicacao_id)
    values (left(format('Fazer a reavaliação do mês 3 com %s', coalesce(v_cli, 'a empresa')), 200),
            'Peça para a empresa responder a Matriz 5x5 de novo no portal e compare com o diagnóstico. Combine os próximos passos.',
            'a_fazer', 'normal', i.responsavel_id, i.parceiro_id, 'manual', 'acompanhamento', 'acompanhar',
            'reavaliacao:' || p_plano, '/app/oportunidades/o/' || i.id || '?aba=plano', array['Leads Wise', 'Acompanhamento'],
            greatest(v_fim - 3, public.hoje()), greatest(v_fim, public.hoje()), i.id)
    on conflict do nothing;
  end if;
  return v_emp;
end $$;
revoke execute on function public._publicar_plano(uuid, uuid) from public, anon, authenticated;
grant execute on function public._publicar_plano(uuid, uuid) to service_role;

create or replace function public.publicar_plano(p_plano uuid) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_interno() then raise exception 'Só a Wise publica o plano.' using errcode = '42501'; end if;
  return public._publicar_plano(p_plano, auth.uid());
end $$;
revoke execute on function public.publicar_plano(uuid) from public, anon;
grant execute on function public.publicar_plano(uuid) to authenticated;

-- Envia a mensagem de acompanhamento no grupo do lead pelo robô e fecha a tarefa do consultor
create or replace function public.enviar_acompanhamento(p_id uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare a public.acompanhamentos; v_jid text; v_txt text := btrim(coalesce(p_texto, ''));
begin
  if not public.is_interno() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into a from public.acompanhamentos where id = p_id for update;
  if not found then raise exception 'Mensagem não encontrada.' using errcode = 'P0001'; end if;
  if v_txt = '' then raise exception 'Escreva a mensagem.' using errcode = 'P0001'; end if;
  select jid into v_jid from public.whatsapp_grupos where indicacao_id = a.indicacao_id and ativo order by ativado_em desc nulls last limit 1;
  if v_jid is null then raise exception 'O lead não tem grupo de WhatsApp ligado no portal.' using errcode = 'P0001'; end if;
  insert into public.whatsapp_envios (tipo, grupo_jid, texto, criado_por) values ('mensagem', v_jid, left(v_txt, 4000), auth.uid());
  update public.acompanhamentos set mensagem = left(v_txt, 1000), situacao = 'enviada', enviada_em = now(), enviada_por = auth.uid() where id = p_id;
  update public.tarefas set status = 'feito', concluida_em = now() where id = a.tarefa_id and status <> 'feito';
end $$;

create or replace function public.pular_acompanhamento(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.acompanhamentos;
begin
  if not public.is_interno() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  update public.acompanhamentos set situacao = 'pulada' where id = p_id returning * into a;
  update public.tarefas set status = 'cancelada' where id = a.tarefa_id and status not in ('feito', 'cancelada');
end $$;
revoke execute on function public.enviar_acompanhamento(uuid, text) from public, anon;
revoke execute on function public.pular_acompanhamento(uuid) from public, anon;
grant execute on function public.enviar_acompanhamento(uuid, text) to authenticated;
grant execute on function public.pular_acompanhamento(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 8. Marca do parceiro e acesso da área da empresa
-- ---------------------------------------------------------------------------------------------------------------
-- A marca que a pessoa logada vê: a do próprio parceiro (programa) ou a do parceiro que trouxe a empresa cliente
create or replace function public.marca_atual() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when m.id is null then null else jsonb_build_object(
    'parceiro_id', m.id, 'nome', m.nome_fantasia, 'logo_caminho', m.logo_caminho, 'banner_caminho', m.banner_caminho,
    'cor_principal', m.cor_principal, 'cor_destaque', m.cor_destaque) end
    from (select public.parceiro_atual() id) eu
    left join public.parceiros p on p.id = eu.id
    left join public.parceiros m on m.id = case when p.tipo_parceria = 'cliente' then p.parceiro_origem_id else p.id end
                                and (m.cor_principal is not null or m.logo_caminho is not null)
$$;
revoke execute on function public.marca_atual() from public, anon;
grant execute on function public.marca_atual() to authenticated;

create or replace function public.definir_cores_parceiro(p_principal text, p_destaque text, p_parceiro uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := coalesce(p_parceiro, public.parceiro_atual());
begin
  if v is null or not (public.is_parcerias() or (v = public.parceiro_atual() and public.is_responsavel_parceiro())) then
    raise exception 'Só o responsável pela parceria muda a marca.' using errcode = '42501';
  end if;
  if coalesce(btrim(p_principal), '') !~ '^(#[0-9A-Fa-f]{6})?$' or coalesce(btrim(p_destaque), '') !~ '^(#[0-9A-Fa-f]{6})?$' then
    raise exception 'Use a cor no formato #RRGGBB.' using errcode = 'P0001';
  end if;
  update public.parceiros set cor_principal = nullif(btrim(p_principal), ''), cor_destaque = nullif(btrim(p_destaque), '') where id = v;
end $$;
revoke execute on function public.definir_cores_parceiro(text, text, uuid) from public, anon;
grant execute on function public.definir_cores_parceiro(text, text, uuid) to authenticated;

-- Acesso da área: acrescenta cliente_hub (veio pelo link de um parceiro) e tem_plano (plano publicado)
create or replace function public.acesso_comunidade() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when p.id is null then jsonb_build_object('empresa', false) else jsonb_build_object(
    'empresa', true,
    'parceiro_programa', p.tipo_parceria <> 'cliente',
    'cliente_grupo', p.cliente_grupo,
    'cliente_hub', p.tipo_parceria = 'cliente' and p.parceiro_origem_id is not null,
    'tem_plano', exists (select 1 from public.planos_empresa pl where pl.parceiro_id = p.id and pl.situacao = 'publicado'),
    'nivel', case when p.tipo_parceria = 'cliente' or p.data_assinatura is null then null
                  when p.nivel = 'A' then 'elite' when p.nivel = 'B' then 'premium' else 'select' end,
    'ver_condicoes', public.pode_ver_catalogo(p.id),
    'ofertar', public.pode_ofertar(p.id),
    'indicar', p.tipo_parceria <> 'cliente' or p.cliente_grupo,
    'vinculo_cliente', m.vinculo_cliente,
    'vinculo_motivo', m.vinculo_motivo,
    'empresas_grupo', coalesce((select jsonb_agg(e.nome order by e.ordem) from public.empresas_grupo e where e.id = any(m.empresas_grupo)), '[]'::jsonb),
    'pedido_parceria', (select c.status from public.cadastros_landing c where c.cnpj = public.somente_digitos(p.cnpj) order by c.created_at desc limit 1)
  ) end
    from (select public.parceiro_atual() id) eu
    left join public.parceiros p on p.id = eu.id
    left join public.membros_comunidade m on m.parceiro_id = p.id
$$;

-- Clientes do link para o parceiro: caminho, etapa e andamento das tarefas (andamento só com autorização do cliente)
drop function if exists public.clientes_do_link(uuid);
create function public.clientes_do_link(p_parceiro uuid default null)
returns table (id uuid, created_at timestamptz, empresa text, status text, resultado jsonb, caminho text, etapa text,
               plano_publicado boolean, tarefas_feitas int, tarefas_total int)
language plpgsql stable security definer set search_path = public as $$
declare v uuid := coalesce(p_parceiro, public.parceiro_atual());
begin
  if v is null or not (public.is_parcerias() or v = public.parceiro_atual()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  return query
    select c.id, c.created_at, c.empresa, c.status, case when c.autoriza_parceiro then c.diagnostico_resultado end, c.caminho,
           (select public.nome_etapa_oportunidade(i.sentido, i.etapa) from public.indicacoes i where i.cadastro_id = c.id limit 1),
           exists (select 1 from public.planos_empresa pl where pl.parceiro_id = c.empresa_id and pl.situacao = 'publicado'),
           case when c.autoriza_parceiro then (select count(*)::int from public.tarefas_empresa t where t.parceiro_id = c.empresa_id and t.status = 'feito') end,
           case when c.autoriza_parceiro then (select count(*)::int from public.tarefas_empresa t where t.parceiro_id = c.empresa_id) end
      from public.cadastros_cliente c where c.parceiro_id = v order by c.created_at desc limit 500;
end $$;
revoke execute on function public.clientes_do_link(uuid) from public, anon;
grant execute on function public.clientes_do_link(uuid) to authenticated;

-- Gestão: empresas da área do cliente (consultoria e solo), com parceiro de origem, plano e andamento
create or replace function public.empresas_area_cliente()
returns table (parceiro_id uuid, empresa text, origem_parceiro text, caminho text, plano_situacao text, plano_origem text,
               tarefas_feitas int, tarefas_total int, usuarios int, ultimo_acesso timestamptz, criada_em timestamptz, indicacao_id uuid,
               ultima_atividade timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome_fantasia, o.nome_fantasia,
         coalesce((select c.caminho from public.cadastros_cliente c where c.empresa_id = p.id order by c.created_at desc limit 1),
                  case when exists (select 1 from public.indicacoes i where i.empresa_id = p.id) then 'lead' end),
         pl.situacao, pl.origem,
         (select count(*)::int from public.tarefas_empresa t where t.parceiro_id = p.id and t.status = 'feito'),
         (select count(*)::int from public.tarefas_empresa t where t.parceiro_id = p.id),
         (select count(*)::int from public.perfis u where u.parceiro_id = p.id and u.ativo),
         (select max(au.last_sign_in_at) from public.perfis u join auth.users au on au.id = u.id where u.parceiro_id = p.id),
         p.created_at,
         (select i.id from public.indicacoes i where i.empresa_id = p.id order by i.created_at desc limit 1),
         greatest((select max(t.updated_at) from public.tarefas_empresa t where t.parceiro_id = p.id),
                  (select max(au.last_sign_in_at) from public.perfis u join auth.users au on au.id = u.id where u.parceiro_id = p.id))
    from public.parceiros p
    left join public.parceiros o on o.id = p.parceiro_origem_id
    left join lateral (select x.situacao, x.origem from public.planos_empresa x where x.parceiro_id = p.id
                        order by (x.situacao = 'publicado') desc, x.created_at desc limit 1) pl on true
   where public.is_interno() and p.tipo_parceria = 'cliente'
     and (p.parceiro_origem_id is not null or exists (select 1 from public.planos_empresa x where x.parceiro_id = p.id))
   order by p.created_at desc
$$;
revoke execute on function public.empresas_area_cliente() from public, anon;
grant execute on function public.empresas_area_cliente() to authenticated;

-- Resumo da área da empresa para o Início
create or replace function public.resumo_area_empresa() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select public.parceiro_atual() id)
  select jsonb_build_object(
    'empresa', (select nome_fantasia from public.parceiros where id = eu.id),
    'plano', (select jsonb_build_object('id', pl.id, 'origem', pl.origem, 'inicio', pl.inicio, 'fim', pl.fim, 'publicado_em', pl.publicado_em,
                       'tese', pl.conteudo #>> '{sumario_executivo,tese}', 'estagio', pl.conteudo #>> '{sumario_executivo,estagio}')
                from public.planos_empresa pl where pl.parceiro_id = eu.id and pl.situacao = 'publicado' order by pl.publicado_em desc limit 1),
    'gerando', exists (select 1 from public.planos_empresa pl where pl.parceiro_id = eu.id and pl.situacao in ('gerando', 'rascunho')),
    'tarefas', (select jsonb_build_object('total', count(*), 'feitas', count(*) filter (where status = 'feito'),
                       'atrasadas', count(*) filter (where status <> 'feito' and prazo < public.hoje()),
                       'semana', count(*) filter (where status <> 'feito' and prazo between public.hoje() and public.hoje() + 7))
                  from public.tarefas_empresa where parceiro_id = eu.id),
    'aulas_feitas', (select count(*) from public.formacao_progresso where perfil_id = auth.uid() and concluido_em is not null),
    'aulas_total', (select count(*) from public.formacao_conteudos where publicado and tipo = 'aula'))
  from eu where eu.id is not null
$$;
revoke execute on function public.resumo_area_empresa() from public, anon;
grant execute on function public.resumo_area_empresa() to authenticated;

-- Dados da Minha empresa (a empresa não lê cadastros_cliente, indicacoes nem o perfil do consultor)
create or replace function public.minha_empresa_area() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select public.parceiro_atual() id)
  select jsonb_build_object(
    'nome', p.nome_fantasia, 'cnpj', p.cnpj,
    'cidade', coalesce(nullif(concat_ws(', ', p.cidade, p.uf), ''), c.formulario #>> '{geral,cidade}'),
    'segmento', c.segmento, 'faturamento_faixa', c.faturamento_faixa, 'vendedores', c.vendedores,
    'caminho', coalesce(c.caminho, case when i.id is not null then 'lead' end),
    'contato', case when c.id is null then null else jsonb_build_object('nome', c.nome, 'cargo', c.cargo, 'email', c.email, 'whatsapp', c.whatsapp) end,
    'desde', p.created_at,
    'origem', case when o.id is null then null else jsonb_build_object('nome', o.nome_fantasia, 'logo_caminho', o.logo_caminho) end,
    'consultor', case when r.id is null then null else jsonb_build_object('nome', r.nome, 'email', r.email) end)
  from eu
  join public.parceiros p on p.id = eu.id and p.tipo_parceria = 'cliente'
  left join public.parceiros o on o.id = p.parceiro_origem_id
  left join lateral (select * from public.cadastros_cliente x where x.empresa_id = p.id order by x.created_at desc limit 1) c on true
  left join lateral (select * from public.indicacoes x where x.empresa_id = p.id order by x.created_at desc limit 1) i on true
  left join public.perfis r on r.id = coalesce(i.responsavel_id, p.consultor_cliente_id)
$$;
revoke execute on function public.minha_empresa_area() from public, anon;
grant execute on function public.minha_empresa_area() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 9. Autoavaliação da empresa (Matriz 5x5): a do cadastro ou do diagnóstico e as reavaliações no portal (mês 3)
-- ---------------------------------------------------------------------------------------------------------------
create table public.avaliacoes_empresa (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references public.parceiros(id) on delete cascade,
  perfil_id uuid references public.perfis(id) on delete set null,
  origem text not null check (origem in ('formulario', 'diagnostico', 'reavaliacao')),
  respostas jsonb not null,
  resultado jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.avaliacoes_empresa (parceiro_id, created_at desc);
alter table public.avaliacoes_empresa enable row level security;
create policy ae_ler on public.avaliacoes_empresa for select to authenticated
  using (parceiro_id = public.parceiro_atual() or public.is_interno());
grant select on public.avaliacoes_empresa to authenticated;

create or replace function public.reavaliar_empresa(p_respostas jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_emp uuid := public.parceiro_atual(); v_res jsonb;
begin
  if v_emp is null then raise exception 'Só a empresa responde a própria autoavaliação.' using errcode = '42501'; end if;
  v_res := public.resultado_matriz_5x5(p_respostas);
  insert into public.avaliacoes_empresa (parceiro_id, perfil_id, origem, respostas, resultado) values (v_emp, auth.uid(), 'reavaliacao', p_respostas, v_res);
  return v_res;
end $$;
revoke execute on function public.reavaliar_empresa(jsonb) from public, anon;
grant execute on function public.reavaliar_empresa(jsonb) to authenticated;

-- A primeira avaliação entra sozinha: do formulário guiado (ao concluir) e do diagnóstico (ao publicar o plano da consultoria)
create or replace function public.trg_avaliacao_inicial_cadastro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.empresa_id is not null and new.diagnostico_resultado is not null and new.diagnostico_respostas is not null
     and (old.empresa_id is null or old.diagnostico_resultado is null)
     and not exists (select 1 from public.avaliacoes_empresa a where a.parceiro_id = new.empresa_id and a.origem in ('formulario', 'diagnostico')) then
    insert into public.avaliacoes_empresa (parceiro_id, origem, respostas, resultado, created_at)
    values (new.empresa_id, 'formulario', new.diagnostico_respostas, new.diagnostico_resultado, coalesce(new.diagnostico_em, now()));
  end if;
  return new;
end $$;
create trigger t_avaliacao_inicial_cadastro after update of empresa_id, diagnostico_resultado on public.cadastros_cliente
  for each row execute function public.trg_avaliacao_inicial_cadastro();

create or replace function public.trg_avaliacao_inicial_plano() returns trigger
language plpgsql security definer set search_path = public as $$
declare d public.diagnosticos_lead;
begin
  if new.situacao = 'publicado' and old.situacao is distinct from 'publicado' and new.origem = 'consultoria' and new.indicacao_id is not null then
    select * into d from public.diagnosticos_lead where indicacao_id = new.indicacao_id;
    if d.matriz_resultado is not null
       and not exists (select 1 from public.avaliacoes_empresa a where a.parceiro_id = new.parceiro_id and a.origem = 'diagnostico') then
      insert into public.avaliacoes_empresa (parceiro_id, origem, respostas, resultado, created_at)
      values (new.parceiro_id, 'diagnostico', d.matriz, d.matriz_resultado, coalesce(d.realizado_em::timestamptz, d.updated_at));
    end if;
  end if;
  return new;
end $$;
create trigger t_avaliacao_inicial_plano after update of situacao on public.planos_empresa
  for each row execute function public.trg_avaliacao_inicial_plano();
