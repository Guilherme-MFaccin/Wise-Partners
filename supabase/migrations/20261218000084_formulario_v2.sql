-- Formulário do cliente do parceiro, versão 2 (Diagnóstico Comercial 360 em autopreenchimento).
-- Não apaga dados nem muda os links: /c/<parceiro> e /c/<parceiro>/plano?id=&chave= continuam iguais.
-- 1. Questionário versionado (config em tabela, carregada do arquivo supabase/questionarios/v2.json)
-- 2. Cadastro: colunas novas, e-mail único, faixas novas, rota só pela faixa
-- 3. Respostas v2, eventos, código de acesso, retomada, lembretes, WhatsApp para número
-- 4. Conclusão sem o buraco do CNPJ, migração das respostas v1, painéis, comparação com pares, reavaliação

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Questionário
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.questionarios (
  versao text primary key,
  config jsonb not null check (jsonb_typeof(config->'etapas') = 'array'),
  ativo boolean not null default false,
  created_at timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id) on delete set null
);
create unique index if not exists questionarios_um_ativo on public.questionarios (ativo) where ativo;
alter table public.questionarios enable row level security;
drop policy if exists questionarios_ler on public.questionarios;
create policy questionarios_ler on public.questionarios for select to authenticated using (public.is_parcerias());

create or replace function public.questionario_salvar(p_versao text, p_config jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if jsonb_typeof(p_config->'etapas') <> 'array' or jsonb_typeof(p_config->'angulos') <> 'array' then
    raise exception 'Configuração inválida: faltam etapas ou ângulos.' using errcode = 'P0001';
  end if;
  if p_config::text ~ '[–—]' then raise exception 'Tire os travessões do texto.' using errcode = 'P0001'; end if;
  update public.questionarios set config = p_config, atualizado_em = now(), atualizado_por = auth.uid() where versao = p_versao;
  if not found then raise exception 'Versão não encontrada.' using errcode = 'P0001'; end if;
  return jsonb_build_object('versao', p_versao, 'atualizado_em', now());
end $$;

create or replace function public.questionario_ativo()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select versao from public.questionarios where ativo limit 1), '2')
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Cadastro
-- ---------------------------------------------------------------------------------------------------------------
alter table public.cadastros_cliente
  add column if not exists questionario_versao text not null default '2',
  add column if not exists respostas jsonb not null default '{}'::jsonb,
  add column if not exists resultado jsonb,
  add column if not exists etapa_atual text,
  add column if not exists iniciado_em timestamptz,
  add column if not exists ultima_atividade_em timestamptz,
  add column if not exists lembrete_24_em timestamptz,
  add column if not exists lembrete_72_em timestamptz,
  add column if not exists lembretes_enviados int not null default 0,
  add column if not exists dados_lembrete_em timestamptz,
  add column if not exists reavaliacao_lembrete_em timestamptz,
  add column if not exists pesquisa_aceite boolean,
  add column if not exists codigo_hash text,
  add column if not exists codigo_expira timestamptz,
  add column if not exists codigo_tentativas int not null default 0,
  add column if not exists codigo_enviado_em timestamptz,
  add column if not exists outros_links jsonb not null default '[]'::jsonb,
  add column if not exists ip_hash text,
  add column if not exists tempos jsonb not null default '{}'::jsonb;
alter table public.cadastros_cliente alter column vendedores set default 0;
create index if not exists cadastros_cliente_email_idx on public.cadastros_cliente (lower(email));
create index if not exists cadastros_cliente_ip_idx on public.cadastros_cliente (ip_hash, created_at);

-- Faixas novas (as antigas continuam valendo para os cadastros que já existem)
create or replace function public.faixa_faturamento_ordem(p text)
returns integer language sql immutable as $$
  select case p
    when 'ate_50k' then 0 when '50k_100k' then 50 when '100k_200k' then 100 when '200k_300k' then 200
    when '300k_500k' then 300 when 'acima_500k' then 500
    when 'ate_100k' then 0 when 'ate_130k' then 0 when 'ate_150k' then 0
    when '100k_250k' then 100 when '130k_250k' then 130 when '150k_300k' then 150
    when '250k_500k' then 250
    when '500k_1m' then 500 when '1m_5m' then 1000 when 'acima_5m' then 5000 end
$$;

-- Lead e caminho solo abrem o formulário pela chave (o lead pode adiantar o diagnóstico)
create or replace function public._cadastro_por_chave(p_id uuid, p_chave text)
returns public.cadastros_cliente language plpgsql stable security definer set search_path = public as $$
declare c public.cadastros_cliente;
begin
  select * into c from public.cadastros_cliente where id = p_id and chave = p_chave and caminho in ('solo', 'lead');
  if not found then raise exception 'Link inválido ou vencido.' using errcode = 'P0001'; end if;
  return c;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Eventos (funil, abandono e tempo por etapa). Nunca guardam respostas.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.formulario_eventos (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  tipo text not null check (tipo in ('visita', 'cadastro', 'inicio', 'etapa_inicio', 'etapa_fim', 'pulou', 'conclusao',
                                     'abandono', 'retomada', 'previa', 'acesso', 'toque', 'lembrete', 'agenda', 'adiantar')),
  cadastro_id uuid references public.cadastros_cliente(id) on delete cascade,
  link_id uuid references public.links_cliente(id) on delete set null,
  parceiro_id uuid references public.parceiros(id) on delete set null,
  etapa text check (etapa is null or length(etapa) <= 40),
  segundos int check (segundos is null or segundos between 0 and 86400),
  sessao text check (sessao is null or length(sessao) <= 64),
  dados jsonb not null default '{}'::jsonb check (length(dados::text) <= 2000)
);
create index if not exists formulario_eventos_tipo_idx on public.formulario_eventos (tipo, created_at);
create index if not exists formulario_eventos_parceiro_idx on public.formulario_eventos (parceiro_id, created_at);
create index if not exists formulario_eventos_cadastro_idx on public.formulario_eventos (cadastro_id);
alter table public.formulario_eventos enable row level security;
drop policy if exists formulario_eventos_ler on public.formulario_eventos;
create policy formulario_eventos_ler on public.formulario_eventos for select to authenticated using (public.is_parcerias());

-- Chamado pela função de borda. Visita sem cadastro precisa do código do link.
create or replace function public.formulario_evento(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_link public.links_cliente; v_cad public.cadastros_cliente; v_tipo text := p->>'tipo';
begin
  if (p->>'id') is not null then
    select * into v_cad from public.cadastros_cliente where id = (p->>'id')::uuid and chave = p->>'chave';
    if not found then return; end if;
    select * into v_link from public.links_cliente where id = v_cad.link_id;
  elsif (p->>'codigo') is not null then
    select * into v_link from public.links_cliente where codigo = lower(btrim(p->>'codigo'));
    if not found then return; end if;
  else
    return;
  end if;
  if v_tipo = 'visita' and (p->>'sessao') is not null and exists (
       select 1 from public.formulario_eventos where tipo = 'visita' and sessao = p->>'sessao' and link_id = v_link.id
         and created_at > now() - interval '30 minutes') then
    return;
  end if;
  insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id, etapa, segundos, sessao, dados)
  values (v_tipo, v_cad.id, v_link.id, coalesce(v_cad.parceiro_id, v_link.parceiro_id), left(p->>'etapa', 40),
          case when (p->>'segundos') ~ '^\d{1,5}$' then least((p->>'segundos')::int, 86400) end,
          left(p->>'sessao', 64), coalesce(p->'dados', '{}'::jsonb));
  if v_cad.id is not null and v_tipo = 'etapa_fim' and (p->>'segundos') ~ '^\d{1,5}$' and (p->>'etapa') is not null then
    update public.cadastros_cliente
       set tempos = jsonb_set(tempos, array[left(p->>'etapa', 40)],
                              to_jsonb(coalesce((tempos->>left(p->>'etapa', 40))::int, 0) + least((p->>'segundos')::int, 86400)))
     where id = v_cad.id;
  end if;
end $$;
revoke all on function public.formulario_evento(jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Cadastro de 5 campos com e-mail único
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.cadastrar_cliente_parceiro(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_chave text := encode(extensions.gen_random_bytes(18), 'hex');
  v_faixa text := btrim(coalesce(p->>'faturamento_faixa', ''));
  v_icp boolean;
  v_cfg public.config_landing_cliente;
  v_priv text;
  v_link public.links_cliente;
  v_parc public.parceiros;
  v_email text := lower(btrim(coalesce(p->>'email', '')));
  v_lead uuid;
  v_ex public.cadastros_cliente;
  v_sit jsonb;
  v_ip text := nullif(p->>'ip_hash', '');
begin
  select * into v_cfg from public.config_landing_cliente where id = 1;
  if v_cfg.id is null or not v_cfg.publicada then raise exception 'A página está fechada no momento.' using errcode = 'P0001'; end if;
  select * into v_link from public.links_cliente where codigo = lower(btrim(p->>'codigo')) and ativo;
  if v_link.id is null then raise exception 'Link inválido.' using errcode = 'P0001'; end if;
  select * into v_parc from public.parceiros where id = v_link.parceiro_id;
  if not (public.parceiro_assinado(v_parc.id) or v_link.liberado_sem_contrato) or v_parc.data_encerramento is not null then
    raise exception 'Link inválido.' using errcode = 'P0001';
  end if;

  if coalesce(btrim(p->>'nome'), '') = '' or coalesce(btrim(p->>'empresa'), '') = '' or coalesce(btrim(p->>'whatsapp'), '') = '' then
    raise exception 'Preencha todos os campos.' using errcode = 'P0001';
  end if;
  if length(v_email) > 160 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.' using errcode = 'P0001'; end if;
  if length(public.somente_digitos(p->>'whatsapp')) not between 10 and 13 then raise exception 'Confira o WhatsApp, com DDD.' using errcode = 'P0001'; end if;
  if public.faixa_faturamento_ordem(v_faixa) is null then raise exception 'Escolha a faixa de faturamento.' using errcode = 'P0001'; end if;
  if coalesce((p->>'aceite_privacidade')::boolean, false) is not true then
    raise exception 'É preciso aceitar a política de privacidade.' using errcode = 'P0001';
  end if;

  -- Um cadastro por e-mail no portal inteiro. A trava evita dois cadastros iguais no mesmo instante.
  perform pg_advisory_xact_lock(hashtext('cadastro_cliente:' || v_email));
  select * into v_ex from public.cadastros_cliente where lower(email) = v_email order by created_at limit 1;
  if v_ex.id is not null then
    -- Clique duplo: mesmo link, mesmo endereço, menos de 2 minutos. Devolve o mesmo cadastro.
    if v_ex.link_id = v_link.id and v_ex.created_at > now() - interval '2 minutes' and v_ip is not null and v_ex.ip_hash = v_ip then
      return jsonb_build_object('id', v_ex.id, 'chave', v_ex.chave, 'icp', v_ex.icp, 'caminho', v_ex.caminho,
                                'parceiro', v_parc.nome_fantasia, 'repetido', true);
    end if;
    -- Já existe: segue para a retomada. Outro link vira um toque, sem trocar o parceiro de origem.
    if v_ex.link_id is distinct from v_link.id then
      update public.cadastros_cliente
         set outros_links = outros_links || jsonb_build_array(jsonb_build_object('link_id', v_link.id, 'parceiro_id', v_parc.id, 'em', now()))
       where id = v_ex.id;
      insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id) values ('toque', v_ex.id, v_link.id, v_parc.id);
    end if;
    return jsonb_build_object('existente', true, 'id', v_ex.id);
  end if;
  v_sit := public.situacao_email_cliente(v_email);
  if v_sit->>'situacao' = 'outra' then
    raise exception 'Este e-mail já está registrado numa conta que não é de cliente de parceiro. Use outro e-mail.' using errcode = 'P0001';
  end if;
  if v_ip is not null and (select count(*) from public.cadastros_cliente where ip_hash = v_ip and created_at > now() - interval '1 hour') >= 6 then
    raise exception 'Muitos cadastros seguidos. Tente de novo em uma hora.' using errcode = 'P0001';
  end if;

  -- Rota só pela faixa: a partir da faixa mínima do perfil, vira lead com consultor
  v_icp := v_cfg.icp_faturamento_min is not null
           and public.faixa_faturamento_ordem(v_faixa) >= public.faixa_faturamento_ordem(v_cfg.icp_faturamento_min);
  select privacidade_versao into v_priv from public.config_landing where id = 1;

  insert into public.cadastros_cliente (parceiro_id, link_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores,
    segmento, desafio, autoriza_parceiro, privacidade_versao, icp, caminho, status, chave,
    utm_source, utm_medium, utm_campaign, utm_content, utm_term, referencia, questionario_versao, respostas, ip_hash)
  values (v_parc.id, v_link.id, btrim(p->>'nome'), v_email, btrim(p->>'whatsapp'), btrim(p->>'empresa'), '',
    '', v_faixa, 0, '', '', coalesce((p->>'autoriza_parceiro')::boolean, false),
    coalesce(v_priv, '2026-11-06'), v_icp, case when v_icp then 'lead' else 'solo' end,
    case when v_icp then 'cadastrado' else 'formulario' end, v_chave,
    nullif(p->>'utm_source', ''), nullif(p->>'utm_medium', ''), nullif(p->>'utm_campaign', ''), nullif(p->>'utm_content', ''),
    nullif(p->>'utm_term', ''), nullif(p->>'referencia', ''), public.questionario_ativo(), '{}'::jsonb, v_ip)
  returning id into v_id;
  insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id, dados)
  values ('cadastro', v_id, v_link.id, v_parc.id, jsonb_build_object('faixa', v_faixa, 'lead', v_icp));

  if v_icp then
    begin
      v_lead := public._lead_do_cadastro(v_id);
    exception when others then
      v_lead := null;
      perform public.notificar_responsavel(v_parc.id, 'cliente_link', 'Cadastro no perfil sem lead criado',
        format('%s se cadastrou pelo link de %s, mas o lead não foi criado: %s', btrim(p->>'empresa'), v_parc.nome_fantasia, sqlerrm),
        '/app/oportunidades/wise');
    end;
  end if;

  perform public.notificar_parceiro(v_parc.id, 'cliente_link', 'Um cliente entrou pelo seu link',
    case when v_icp
      then format('%s se cadastrou e a Wise Makers vai chamar no WhatsApp em até 24 horas úteis. Avise o cliente para responder: "%s"',
                  btrim(p->>'empresa'), coalesce(v_cfg.texto_parceiro, ''))
      else format('%s se cadastrou para fazer o diagnóstico no portal.', btrim(p->>'empresa')) end,
    '/parceiro/indicar');
  perform public.notificar_responsavel(v_parc.id, 'cliente_link',
    case when v_icp then 'Cliente acima de R$ 300 mil pelo link de parceiro' else 'Cliente pelo link de parceiro' end,
    format('%s (faixa %s) chegou pelo link de %s.', btrim(p->>'empresa'), v_faixa, v_parc.nome_fantasia),
    case when v_lead is not null then '/app/oportunidades/o/' || v_lead else '/app/oportunidades/wise' end);

  return jsonb_build_object('id', v_id, 'chave', v_chave, 'icp', v_icp, 'caminho', case when v_icp then 'lead' else 'solo' end,
    'parceiro', v_parc.nome_fantasia, 'novo', true);
end $$;

-- Retomada: acha o cadastro pelo e-mail para a função de borda mandar o link. Só a função de borda chama.
create or replace function public.formulario_retomar(p_email text, p_codigo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_link public.links_cliente; v_origem text;
begin
  select * into c from public.cadastros_cliente where lower(email) = lower(btrim(p_email)) order by created_at limit 1;
  if not found then return null; end if;
  select * into v_link from public.links_cliente where codigo = lower(btrim(coalesce(p_codigo, '')));
  if v_link.id is not null and v_link.id is distinct from c.link_id
     and not exists (select 1 from jsonb_array_elements(c.outros_links) x where x->>'link_id' = v_link.id::text) then
    update public.cadastros_cliente
       set outros_links = outros_links || jsonb_build_array(jsonb_build_object('link_id', v_link.id, 'parceiro_id', v_link.parceiro_id, 'em', now()))
     where id = c.id;
  end if;
  select codigo into v_origem from public.links_cliente where id = c.link_id;
  insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id) values ('retomada', c.id, c.link_id, c.parceiro_id);
  return jsonb_build_object('id', c.id, 'chave', c.chave, 'nome', c.nome, 'email', c.email, 'whatsapp', c.whatsapp,
    'codigo', v_origem, 'caminho', c.caminho, 'concluido', c.formulario_concluido_em is not null, 'conta', c.empresa_id is not null,
    'etapa', c.etapa_atual);
end $$;
revoke all on function public.formulario_retomar(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Respostas v2
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.formulario_v2_carregar(p_id uuid, p_chave text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.cadastros_cliente; q public.questionarios; v_plano uuid; v_cod text;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  select * into q from public.questionarios where versao = c.questionario_versao;
  if not found then select * into q from public.questionarios where ativo limit 1; end if;
  select id into v_plano from public.planos_empresa where cadastro_id = c.id order by created_at desc limit 1;
  select codigo into v_cod from public.links_cliente where id = c.link_id;
  return jsonb_build_object('empresa', c.empresa, 'nome', c.nome, 'email', c.email, 'whatsapp', c.whatsapp,
    'faixa', c.faturamento_faixa, 'caminho', c.caminho, 'respostas', c.respostas, 'etapa', c.etapa_atual,
    'versao', q.versao, 'config', q.config, 'concluido', c.formulario_concluido_em is not null,
    'conta', c.empresa_id is not null, 'parceiro_id', c.parceiro_id, 'pesquisa', c.pesquisa_aceite,
    'autoriza_parceiro', c.autoriza_parceiro, 'plano_id', v_plano, 'codigo', v_cod, 'iniciado', c.iniciado_em is not null,
    'concluido_em', c.formulario_concluido_em);
end $$;

create or replace function public.formulario_v2_salvar(p_id uuid, p_chave text, p_respostas jsonb, p_etapa text default null,
                                                     p_resultado jsonb default null, p_pesquisa boolean default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_novo jsonb; k text; v_inicio boolean;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  if jsonb_typeof(coalesce(p_respostas, '{}'::jsonb)) <> 'object' then raise exception 'Respostas inválidas.' using errcode = 'P0001'; end if;
  if c.formulario_concluido_em is not null then
    -- Depois de concluir, só os itens de envio de dados continuam abertos
    for k in select jsonb_object_keys(coalesce(p_respostas, '{}'::jsonb)) loop
      if k !~ '^dados_' then raise exception 'Este formulário já foi concluído.' using errcode = 'P0001'; end if;
    end loop;
  end if;
  v_novo := c.respostas || coalesce(p_respostas, '{}'::jsonb);
  if length(v_novo::text) > 400000 then raise exception 'Respostas grandes demais.' using errcode = 'P0001'; end if;
  v_inicio := c.iniciado_em is null and p_respostas <> '{}'::jsonb;
  update public.cadastros_cliente
     set respostas = v_novo, etapa_atual = coalesce(left(p_etapa, 40), etapa_atual),
         resultado = coalesce(p_resultado, resultado), pesquisa_aceite = coalesce(p_pesquisa, pesquisa_aceite),
         iniciado_em = case when v_inicio then now() else iniciado_em end,
         ultima_atividade_em = now(), lembrete_24_em = null, lembrete_72_em = null, atualizado_em = now()
   where id = c.id;
  if v_inicio then
    insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id) values ('inicio', c.id, c.link_id, c.parceiro_id);
  end if;
  return jsonb_build_object('ok', true, 'em', now());
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Código de 6 números para entrar sem senha (gera e confere; só a função de borda chama)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.formulario_codigo_gerar(p_id uuid, p_chave text)
returns text language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_cod text;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  if c.codigo_enviado_em > now() - interval '45 seconds' then
    raise exception 'Espere alguns segundos para pedir outro código.' using errcode = 'P0001';
  end if;
  v_cod := lpad((abs(('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::int) % 1000000)::text, 6, '0');
  update public.cadastros_cliente
     set codigo_hash = encode(extensions.digest(v_cod || c.chave, 'sha256'), 'hex'), codigo_expira = now() + interval '15 minutes',
         codigo_tentativas = 0, codigo_enviado_em = now()
   where id = c.id;
  return v_cod;
end $$;
revoke all on function public.formulario_codigo_gerar(uuid, text) from public, anon, authenticated;

create or replace function public.formulario_codigo_conferir(p_id uuid, p_chave text, p_codigo text)
returns boolean language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_ok boolean;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  if c.codigo_hash is null or c.codigo_expira < now() then raise exception 'O código venceu. Peça outro.' using errcode = 'P0001'; end if;
  if c.codigo_tentativas >= 5 then raise exception 'Muitas tentativas. Peça outro código.' using errcode = 'P0001'; end if;
  v_ok := encode(extensions.digest(btrim(coalesce(p_codigo, '')) || c.chave, 'sha256'), 'hex') = c.codigo_hash;
  update public.cadastros_cliente
     set codigo_tentativas = case when v_ok then 0 else codigo_tentativas + 1 end,
         codigo_hash = case when v_ok then null else codigo_hash end
   where id = c.id;
  return v_ok;
end $$;
revoke all on function public.formulario_codigo_conferir(uuid, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. WhatsApp para um número, pelo robô da Wise (melhor esforço: se o robô estiver fora, a mensagem espera)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.whatsapp_enviar_numero(p_numero text, p_nome text, p_texto text, p_parceiro uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_num text := public.somente_digitos(p_numero); v_jid text; v_id uuid;
begin
  if length(v_num) in (10, 11) then v_num := '55' || v_num; end if;
  if length(v_num) not between 12 and 13 then return null; end if;
  v_jid := v_num || '@s.whatsapp.net';
  insert into public.whatsapp_grupos (jid, nome, tipo, numero, situacao, parceiro_id)
  values (v_jid, left(coalesce(nullif(btrim(p_nome), ''), v_num), 120), 'pessoa', v_num, 'cliente', p_parceiro)
  on conflict (jid) do nothing;
  insert into public.whatsapp_envios (tipo, grupo_jid, parceiro_id, texto, dados)
  values ('mensagem', v_jid, p_parceiro, left(p_texto, 4000), jsonb_build_object('origem', 'formulario'))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.whatsapp_enviar_numero(text, text, text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 8. Lembretes (24 h e 72 h parado, dados prometidos em 5 dias úteis, reavaliação em 90 dias)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.formulario_lembretes_pendentes()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select c.id, c.chave, c.nome, c.email, c.whatsapp, c.empresa, c.parceiro_id, c.etapa_atual as etapa, l.codigo,
           case
             when c.formulario_concluido_em is null and c.lembretes_enviados < 4 and c.lembrete_72_em is null
                  and coalesce(c.ultima_atividade_em, c.created_at) < now() - interval '72 hours'
                  and c.lembrete_24_em is not null then '72'
             when c.formulario_concluido_em is null and c.lembretes_enviados < 4 and c.lembrete_24_em is null
                  and coalesce(c.ultima_atividade_em, c.created_at) < now() - interval '24 hours'
                  and coalesce(c.ultima_atividade_em, c.created_at) > now() - interval '30 days' then '24'
             when c.formulario_concluido_em is not null and c.dados_lembrete_em is null
                  and exists (select 1 from jsonb_each(c.respostas) r where r.key ~ '^dados_' and r.value->>'v' = 'depois'
                              and (r.value->>'em')::timestamptz < now() - interval '7 days') then 'dados'
             when c.formulario_concluido_em < now() - interval '90 days' and c.reavaliacao_lembrete_em is null
                  and c.empresa_id is not null then '90'
           end as tipo
      from public.cadastros_cliente c
      left join public.links_cliente l on l.id = c.link_id
     where c.caminho in ('solo', 'lead') and c.status <> 'descartado'
  ) x where x.tipo is not null
$$;
revoke all on function public.formulario_lembretes_pendentes() from public, anon, authenticated;

create or replace function public.formulario_lembrete_marcar(p_id uuid, p_tipo text)
returns void language sql security definer set search_path = public as $$
  update public.cadastros_cliente
     set lembrete_24_em = case when p_tipo = '24' then now() else lembrete_24_em end,
         lembrete_72_em = case when p_tipo = '72' then now() else lembrete_72_em end,
         dados_lembrete_em = case when p_tipo = 'dados' then now() else dados_lembrete_em end,
         reavaliacao_lembrete_em = case when p_tipo = '90' then now() else reavaliacao_lembrete_em end,
         lembretes_enviados = lembretes_enviados + case when p_tipo in ('24', '72') then 1 else 0 end
   where id = p_id;
  insert into public.formulario_eventos (tipo, cadastro_id, dados) values ('lembrete', p_id, jsonb_build_object('tipo', p_tipo));
$$;
revoke all on function public.formulario_lembrete_marcar(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 9. Matriz com "Não sei" (0 fica fora das médias)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.resultado_matriz_360(p jsonb)
returns jsonb language plpgsql immutable as $$
declare
  pilares text[] := array['identidade', 'demanda', 'conversao', 'expansao', 'governanca'];
  criterios text[] := array['estrategia', 'processo', 'dados', 'tecnologia', 'pessoas'];
  pil text; cr text; v int; s numeric; n int; m numeric; soma_g numeric := 0; n_g int := 0;
  res_p jsonb := '[]'; res_c jsonb := '[]'; menor numeric := 99; fraco text; nivel text; geral numeric; nao_sei int := 0;
begin
  foreach pil in array pilares loop
    s := 0; n := 0;
    foreach cr in array criterios loop
      v := case when (p->>(pil || '.' || cr)) ~ '^[0-5]$' then (p->>(pil || '.' || cr))::int end;
      if v = 0 then nao_sei := nao_sei + 1; end if;
      if v between 1 and 5 then s := s + v; n := n + 1; end if;
    end loop;
    m := case when n > 0 then round(s / n, 1) end;
    if m is not null then soma_g := soma_g + m; n_g := n_g + 1; end if;
    res_p := res_p || jsonb_build_object('chave', pil, 'media', m, 'percentual', case when m is not null then round((m - 1) / 4 * 100) end, 'respondidas', n);
    if m is not null and m < menor then menor := m; fraco := pil; end if;
  end loop;
  foreach cr in array criterios loop
    s := 0; n := 0;
    foreach pil in array pilares loop
      v := case when (p->>(pil || '.' || cr)) ~ '^[0-5]$' then (p->>(pil || '.' || cr))::int end;
      if v between 1 and 5 then s := s + v; n := n + 1; end if;
    end loop;
    m := case when n > 0 then round(s / n, 1) end;
    res_c := res_c || jsonb_build_object('chave', cr, 'media', m, 'percentual', case when m is not null then round((m - 1) / 4 * 100) end);
  end loop;
  geral := case when n_g > 0 then round(soma_g / n_g, 1) end;
  nivel := case when geral is null then null when geral < 2 then 'inicial' when geral < 3 then 'em_estruturacao' when geral < 4 then 'estruturado'
                when geral < 4.6 then 'gerenciado' else 'referencia' end;
  return jsonb_build_object('pilares', res_p, 'criterios', res_c, 'media', geral,
    'percentual', case when geral is not null then round((geral - 1) / 4 * 100) end, 'nivel', nivel, 'pilar_mais_fragil', fraco,
    'nao_sei', nao_sei);
end $$;

-- Respostas v2 (chaves "matriz.pilar.angulo" com {v}) no formato plano "pilar.angulo": nota
create or replace function public.matriz_das_respostas(p jsonb)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_object_agg(substr(key, 8), (value->>'v')::int), '{}'::jsonb)
    from jsonb_each(coalesce(p, '{}'::jsonb))
   where key like 'matriz.%' and (value->>'v') ~ '^[0-5]$'
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 10. Conclusão: nunca liga a conta a uma empresa pelo CNPJ. Empresa nova sempre; CNPJ repetido avisa a Wise.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.formulario_v2_concluir(p_id uuid, p_chave text, p_empresa uuid default null, p_resultado jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_emp uuid; v_mat jsonb; v_res jsonb; v_dup uuid; v_cnpj text;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  v_mat := public.matriz_das_respostas(c.respostas);
  if (select count(*) from jsonb_object_keys(v_mat)) < 25 then
    raise exception 'Responda as 25 frases da Matriz antes de concluir. "Não sei" também vale.' using errcode = 'P0001';
  end if;
  v_res := public.resultado_matriz_360(v_mat);
  if c.caminho = 'lead' then
    -- Acima de R$ 300 mil: o consultor usa as respostas na reunião. Sem conta e sem plano automático.
    update public.cadastros_cliente
       set formulario_concluido_em = coalesce(formulario_concluido_em, now()), diagnostico_respostas = v_mat, diagnostico_resultado = v_res,
           diagnostico_em = now(), resultado = coalesce(p_resultado, resultado), atualizado_em = now()
     where id = c.id;
    insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id) values ('conclusao', c.id, c.link_id, c.parceiro_id);
    perform public.notificar_responsavel(c.parceiro_id, 'cliente_link', 'Lead adiantou o diagnóstico',
      format('%s respondeu o Diagnóstico 360 antes da reunião. Média %s de 5.', c.empresa, coalesce((v_res->>'media'), 'sem nota')),
      '/app/oportunidades/wise');
    return jsonb_build_object('lead', true, 'email', c.email, 'nome', c.nome);
  end if;
  if c.empresa_id is not null then
    return jsonb_build_object('empresa_id', c.empresa_id, 'email', c.email, 'nome', c.nome, 'ja_existia', true);
  end if;
  if p_empresa is not null then
    -- Conta de cliente que já existe (a função de borda confirmou o código enviado ao e-mail dela)
    select id into v_emp from public.parceiros where id = p_empresa and tipo_parceria = 'cliente';
    if v_emp is null then raise exception 'Empresa da conta não encontrada.' using errcode = 'P0001'; end if;
  else
    v_cnpj := nullif(public.somente_digitos(c.cnpj), '');
    insert into public.parceiros (nome_fantasia, cnpj, tipo_parceria, origem, etapa, parceiro_origem_id)
    values (c.empresa, case when length(v_cnpj) = 14 and not exists (select 1 from public.parceiros where public.somente_digitos(cnpj) = v_cnpj) then v_cnpj end,
            'cliente', 'hub', 'qualificacao', c.parceiro_id)
    returning id into v_emp;
    if length(v_cnpj) = 14 then
      select id into v_dup from public.parceiros where public.somente_digitos(cnpj) = v_cnpj and id <> v_emp limit 1;
      if v_dup is not null then
        perform public.notificar_responsavel(c.parceiro_id, 'cliente_link', 'CNPJ repetido no formulário',
          format('%s concluiu o formulário com o CNPJ de uma empresa que já existe no portal. Criamos uma empresa nova; confira se é a mesma.', c.empresa),
          '/app/oportunidades/wise');
      end if;
    end if;
  end if;
  update public.cadastros_cliente
     set empresa_id = v_emp, formulario_concluido_em = now(), status = 'conta_criada',
         diagnostico_respostas = v_mat, diagnostico_resultado = v_res, diagnostico_em = now(),
         resultado = coalesce(p_resultado, resultado), atualizado_em = now()
   where id = c.id;
  insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id) values ('conclusao', c.id, c.link_id, c.parceiro_id);
  if c.autoriza_parceiro then
    perform public.notificar_parceiro(c.parceiro_id, 'cliente_link', 'Cliente concluiu o diagnóstico',
      format('%s concluiu o diagnóstico e recebeu o plano de ação de 90 dias no portal.', c.empresa), '/parceiro/indicar');
  end if;
  return jsonb_build_object('empresa_id', v_emp, 'email', c.email, 'nome', c.nome, 'ja_existia', false);
end $$;
revoke all on function public.formulario_v2_concluir(uuid, text, uuid, jsonb) from public, anon, authenticated;

-- A função antiga também deixa de ligar pelo CNPJ
create or replace function public.concluir_formulario_cliente(p_id uuid, p_chave text, p_empresa uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_emp uuid; v_res jsonb;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  if c.empresa_id is not null then
    return jsonb_build_object('empresa_id', c.empresa_id, 'email', c.email, 'nome', c.nome, 'ja_existia', true);
  end if;
  if coalesce(c.formulario->'matriz', '{}'::jsonb) = '{}'::jsonb then
    raise exception 'Responda a matriz de governança antes de concluir.' using errcode = 'P0001';
  end if;
  if p_empresa is not null then
    select id into v_emp from public.parceiros where id = p_empresa and tipo_parceria = 'cliente';
    if v_emp is null then raise exception 'Empresa da conta não encontrada.' using errcode = 'P0001'; end if;
  else
    insert into public.parceiros (nome_fantasia, tipo_parceria, origem, etapa, parceiro_origem_id)
    values (coalesce(nullif(btrim(c.formulario #>> '{geral,empresa}'), ''), c.empresa), 'cliente', 'hub', 'qualificacao', c.parceiro_id)
    returning id into v_emp;
  end if;
  v_res := public.resultado_matriz_360(c.formulario->'matriz');
  update public.cadastros_cliente
     set empresa_id = v_emp, formulario_concluido_em = now(), status = 'conta_criada',
         diagnostico_respostas = c.formulario->'matriz', diagnostico_resultado = v_res, diagnostico_em = now(), atualizado_em = now()
   where id = c.id;
  return jsonb_build_object('empresa_id', v_emp, 'email', c.email, 'nome', c.nome, 'ja_existia', false);
end $$;
revoke all on function public.concluir_formulario_cliente(uuid, text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 11. Respostas v1 para v2 (o "formulario" antigo continua guardado como cópia)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.formulario_v1_para_v2(f jsonb, p_em timestamptz default now())
returns jsonb language plpgsql immutable as $$
declare r jsonb := '{}'; em text := to_char(p_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'); k text; v jsonb;
begin
  if f is null then return r; end if;
  -- texto livre
  for k, v in select * from (values
      ('e1_vende', f #> '{geral,segmento}'), ('e1_regioes', f #> '{geral,cidade}'), ('i5_margem', f #> '{comercial,produtos_mais_rentaveis}'),
      ('e7_obs', coalesce(f #> '{comercial,sazonalidade}', f #> '{comercial,capacidade}')), ('d3_acoes', f #> '{marketing,campanhas_ativas}'),
      ('g7_qual', f #> '{crm,crm_utilizado}'), ('c1_etapas', f #> '{crm,etapas_funil}'), ('c6_ate', f #> '{processo,processo_followup}'),
      ('c11_quem', f #> '{processo,materiais}'), ('c5', f #> '{processo,padrao_proposta}'), ('g11', f #> '{pessoas,processo_seletivo}'),
      ('e10_problema', f #> '{pessoas,maior_gargalo}'), ('g13', f #> '{pessoas,perfil_ideal}')) t(a, b) loop
    if jsonb_typeof(v) = 'string' and btrim(v #>> '{}') <> '' then r := r || jsonb_build_object(k, jsonb_build_object('v', v, 'em', em)); end if;
  end loop;
  -- números
  for k, v in select * from (values
      ('e2_fat', f #> '{comercial,faturamento_mensal}'), ('e5_ticket', f #> '{comercial,ticket_medio}'), ('e6_margem', f #> '{comercial,margem_media}'),
      ('e5_ciclo', f #> '{comercial,ciclo_venda_dias}'), ('d2_contatos', f #> '{marketing,volume_leads_mes}')) t(a, b) loop
    if jsonb_typeof(v) = 'number' then r := r || jsonb_build_object(k, jsonb_build_object('v', v, 'em', em, 'o', 'informado')); end if;
  end loop;
  if jsonb_typeof(f #> '{comercial,meta_anual}') = 'number' then
    r := r || jsonb_build_object('e2_meta_tipo', jsonb_build_object('v', 'valor', 'em', em), 'e2_meta', jsonb_build_object('v', f #> '{comercial,meta_anual}', 'em', em));
  elsif jsonb_typeof(f #> '{comercial,meta_mensal}') = 'number' then
    r := r || jsonb_build_object('e2_meta_tipo', jsonb_build_object('v', 'valor', 'em', em), 'e2_meta', jsonb_build_object('v', (f #>> '{comercial,meta_mensal}')::numeric * 12, 'em', em));
  end if;
  if jsonb_typeof(f #> '{comercial,margem_media}') = 'number' then r := r || jsonb_build_object('e6_margem_tipo', jsonb_build_object('v', 'bruta', 'em', em)); end if;
  if jsonb_typeof(f #> '{marketing,verba_marketing}') = 'number' then
    r := r || jsonb_build_object('d3_verba', jsonb_build_object('v', case
      when (f #>> '{marketing,verba_marketing}')::numeric = 0 then 'nada' when (f #>> '{marketing,verba_marketing}')::numeric <= 1000 then 'ate1k'
      when (f #>> '{marketing,verba_marketing}')::numeric <= 5000 then '1a5k' when (f #>> '{marketing,verba_marketing}')::numeric <= 15000 then '5a15k'
      else 'mais15k' end, 'em', em));
  end if;
  if jsonb_typeof(f #> '{marketing,canais_aquisicao}') = 'string' then
    r := r || jsonb_build_object('d2_canais', jsonb_build_object('v', jsonb_build_array('outro'), 'outro', f #> '{marketing,canais_aquisicao}', 'em', em));
  end if;
  if jsonb_typeof(f #> '{crm,indicadores_acompanhados}') = 'string' then
    r := r || jsonb_build_object('g6_numeros', jsonb_build_object('v', jsonb_build_array('outro'), 'outro', f #> '{crm,indicadores_acompanhados}', 'em', em));
  end if;
  if f #>> '{crm,confiabilidade_dados}' in ('alta', 'media', 'baixa') then
    r := r || jsonb_build_object('g6_confia', jsonb_build_object('v', case f #>> '{crm,confiabilidade_dados}' when 'alta' then 'muito' when 'media' then 'mais_menos' else 'pouco' end, 'em', em));
  end if;
  -- sim e não viram "sim" e "nao"
  if jsonb_typeof(f #> '{gestao,tem_reuniao_comercial}') = 'boolean' and not (f #>> '{gestao,tem_reuniao_comercial}')::boolean then
    r := r || jsonb_build_object('g5', jsonb_build_object('v', 'nenhuma', 'em', em));
  elsif jsonb_typeof(f #> '{gestao,frequencia_acompanhamento}') = 'string' then
    r := r || jsonb_build_object('g5', jsonb_build_object('v', 'outro', 'outro', f #> '{gestao,frequencia_acompanhamento}', 'em', em));
  end if;
  if jsonb_typeof(f #> '{gestao,metas_individuais}') = 'boolean' and (f #>> '{gestao,metas_individuais}')::boolean then
    r := r || jsonb_build_object('g4_divide', jsonb_build_object('v', jsonb_build_array('vendedor'), 'em', em));
  end if;
  if jsonb_typeof(f #> '{processo,tem_playbook}') = 'boolean' or jsonb_typeof(f #> '{processo,tem_scripts}') = 'boolean' then
    r := r || jsonb_build_object('c11', jsonb_build_object('v', case when coalesce((f #>> '{processo,tem_playbook}')::boolean, false)
                                                                         or coalesce((f #>> '{processo,tem_scripts}')::boolean, false) then 'sim' else 'nao' end, 'em', em));
  end if;
  if jsonb_typeof(f #> '{pessoas,treinamentos}') = 'string' then
    r := r || jsonb_build_object('g12', jsonb_build_object('v', f #> '{pessoas,treinamentos}', 'em', em));
  end if;
  -- matriz
  for k, v in select key, value from jsonb_each(coalesce(f->'matriz', '{}'::jsonb)) loop
    if (v #>> '{}') ~ '^[0-5]$' then r := r || jsonb_build_object('matriz.' || k, jsonb_build_object('v', (v #>> '{}')::int, 'em', em)); end if;
  end loop;
  return r;
end $$;

update public.cadastros_cliente
   set respostas = public.formulario_v1_para_v2(formulario, coalesce(atualizado_em, created_at)),
       questionario_versao = '2',
       iniciado_em = coalesce(iniciado_em, created_at),
       ultima_atividade_em = coalesce(ultima_atividade_em, atualizado_em, created_at),
       etapa_atual = case when formulario_concluido_em is not null then 'fechamento' else 'numeros1' end
 where formulario is not null and respostas = '{}'::jsonb;
update public.cadastros_cliente set ultima_atividade_em = coalesce(ultima_atividade_em, created_at),
       lembrete_24_em = coalesce(lembrete_24_em, now()), lembrete_72_em = coalesce(lembrete_72_em, now());

-- ---------------------------------------------------------------------------------------------------------------
-- 12. Painel do parceiro (só com a autorização do cliente) e painel da Wise
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.parceiro_clientes_link()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_parc uuid;
begin
  select parceiro_id into v_parc from public.perfis where id = auth.uid();
  if v_parc is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'empresa', c.empresa, 'nome', c.nome, 'cadastro_em', c.created_at, 'autoriza', c.autoriza_parceiro,
      'lead', c.caminho = 'lead',
      'situacao', case when not c.autoriza_parceiro then null
                       when exists (select 1 from public.planos_empresa pl where pl.cadastro_id = c.id) then 'plano_gerado'
                       when c.formulario_concluido_em is not null then 'concluido'
                       when c.iniciado_em is not null then 'em_andamento' else 'cadastrado' end,
      'etapa', case when c.autoriza_parceiro and c.formulario_concluido_em is null then c.etapa_atual end,
      'ultima_atividade', case when c.autoriza_parceiro then c.ultima_atividade_em end) order by c.created_at desc)
    from public.cadastros_cliente c where c.parceiro_id = v_parc and c.caminho in ('solo', 'lead')), '[]'::jsonb);
end $$;

create or replace function public.painel_formulario_wise(p_dias int default 90)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_desde timestamptz := now() - make_interval(days => greatest(1, least(p_dias, 3650)));
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'funil', coalesce((select jsonb_agg(f order by f->>'parceiro') from (
        select jsonb_build_object('parceiro', p.nome_fantasia, 'parceiro_id', p.id,
          'visitas', (select count(*) from public.formulario_eventos e where e.parceiro_id = p.id and e.tipo = 'visita' and e.created_at >= v_desde),
          'cadastros', count(c.id),
          'inicios', count(c.id) filter (where c.iniciado_em is not null),
          'conclusoes', count(c.id) filter (where c.formulario_concluido_em is not null),
          'acessos', count(c.id) filter (where c.empresa_id is not null),
          'leads', count(c.id) filter (where c.caminho = 'lead')) f
          from public.parceiros p join public.cadastros_cliente c on c.parceiro_id = p.id and c.created_at >= v_desde
         group by p.id, p.nome_fantasia) x), '[]'::jsonb),
    'abandono', coalesce((select jsonb_agg(jsonb_build_object('etapa', etapa, 'parados', n) order by n desc) from (
        select coalesce(etapa_atual, 'antes_de_comecar') as etapa, count(*) as n from public.cadastros_cliente
         where formulario_concluido_em is null and caminho in ('solo', 'lead') and created_at >= v_desde
           and coalesce(ultima_atividade_em, created_at) < now() - interval '24 hours'
         group by 1) a), '[]'::jsonb),
    'tempo', coalesce((select jsonb_agg(jsonb_build_object('etapa', key, 'minutos', round(avg(value::text::numeric) / 60, 1), 'n', count(*))) from (
        select (jsonb_each(tempos)).* from public.cadastros_cliente where created_at >= v_desde) t group by key), '[]'::jsonb),
    'leads_300k', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'empresa', c.empresa, 'faixa', c.faturamento_faixa,
          'parceiro', p.nome_fantasia, 'em', c.created_at, 'adiantou', c.formulario_concluido_em is not null) order by c.created_at desc)
        from public.cadastros_cliente c left join public.parceiros p on p.id = c.parceiro_id
       where c.caminho = 'lead' and c.created_at >= v_desde), '[]'::jsonb),
    'fila', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'empresa', c.empresa, 'parceiro', p.nome_fantasia,
          'media', (c.diagnostico_resultado->>'media')::numeric, 'fraco', c.diagnostico_resultado->>'pilar_mais_fragil',
          'concluido_em', c.formulario_concluido_em, 'empresa_id', c.empresa_id, 'chave', c.chave)
          order by (c.diagnostico_resultado->>'media')::numeric nulls last)
        from public.cadastros_cliente c left join public.parceiros p on p.id = c.parceiro_id
       where c.formulario_concluido_em is not null and c.formulario_concluido_em >= v_desde), '[]'::jsonb),
    'pesquisa', jsonb_build_object(
       'aceitaram', (select count(*) from public.cadastros_cliente where pesquisa_aceite and created_at >= v_desde),
       'responderam', (select count(*) from public.cadastros_cliente where pesquisa_aceite is not null and created_at >= v_desde)),
    'toques', (select count(*) from public.formulario_eventos where tipo = 'toque' and created_at >= v_desde));
end $$;

-- Exportação no formato do roteiro: a Wise lê respostas e configuração do cadastro
create or replace function public.formulario_wise_respostas(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.cadastros_cliente; q public.questionarios; v_parc text;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into c from public.cadastros_cliente where id = p_id;
  if not found then raise exception 'Cadastro não encontrado.' using errcode = 'P0001'; end if;
  select * into q from public.questionarios where versao = c.questionario_versao;
  select nome_fantasia into v_parc from public.parceiros where id = c.parceiro_id;
  return jsonb_build_object('empresa', c.empresa, 'faixa', c.faturamento_faixa, 'parceiro', v_parc, 'respostas', c.respostas, 'config', q.config,
    'resultado', c.resultado);
end $$;

-- Comparação com empresas parecidas: só com 20 ou mais diagnósticos concluídos
create or replace function public.formulario_comparacao(p_id uuid, p_chave text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.cadastros_cliente; v_n int;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  select count(*) into v_n from public.cadastros_cliente where formulario_concluido_em is not null and diagnostico_resultado ? 'pilares' and id <> c.id;
  if v_n < 20 then return jsonb_build_object('disponivel', false, 'n', v_n); end if;
  return jsonb_build_object('disponivel', true, 'n', v_n, 'pilares', (
    select jsonb_object_agg(chave, media) from (
      select x->>'chave' as chave, round(avg((x->>'media')::numeric), 1) as media
        from public.cadastros_cliente cc, jsonb_array_elements(cc.diagnostico_resultado->'pilares') x
       where cc.formulario_concluido_em is not null and cc.id <> c.id and (x->>'media') is not null
       group by 1) t));
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 13. Reavaliação em 90 dias
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.reavaliacoes (
  id uuid primary key default gen_random_uuid(),
  cadastro_id uuid not null references public.cadastros_cliente(id) on delete cascade,
  empresa_id uuid references public.parceiros(id) on delete set null,
  created_at timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  concluida_em timestamptz,
  respostas jsonb not null default '{}'::jsonb check (length(respostas::text) <= 100000),
  resultado jsonb
);
create index if not exists reavaliacoes_cadastro_idx on public.reavaliacoes (cadastro_id, created_at desc);
alter table public.reavaliacoes enable row level security;
drop policy if exists reavaliacoes_ler on public.reavaliacoes;
create policy reavaliacoes_ler on public.reavaliacoes for select to authenticated
  using (public.is_parcerias() or empresa_id = (select parceiro_id from public.perfis where id = auth.uid()));

create or replace function public.reavaliacao_salvar(p_id uuid, p_chave text, p_respostas jsonb, p_concluir boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v public.reavaliacoes; v_mat jsonb;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  if c.formulario_concluido_em is null then raise exception 'Conclua o diagnóstico antes da reavaliação.' using errcode = 'P0001'; end if;
  select * into v from public.reavaliacoes where cadastro_id = c.id and concluida_em is null order by created_at desc limit 1;
  if v.id is null then
    insert into public.reavaliacoes (cadastro_id, empresa_id) values (c.id, c.empresa_id) returning * into v;
  end if;
  update public.reavaliacoes set respostas = respostas || coalesce(p_respostas, '{}'::jsonb), atualizado_em = now() where id = v.id returning * into v;
  if p_concluir then
    v_mat := public.matriz_das_respostas(v.respostas);
    if (select count(*) from jsonb_object_keys(v_mat)) < 25 then
      raise exception 'Responda as 25 frases antes de concluir.' using errcode = 'P0001';
    end if;
    update public.reavaliacoes set concluida_em = now(), resultado = public.resultado_matriz_360(v_mat) where id = v.id returning * into v;
  end if;
  return jsonb_build_object('id', v.id, 'respostas', v.respostas, 'resultado', v.resultado, 'concluida', v.concluida_em is not null);
end $$;

create or replace function public.reavaliacao_carregar(p_id uuid, p_chave text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.cadastros_cliente;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  return jsonb_build_object('antes', c.diagnostico_resultado, 'respostas_antes', c.respostas,
    'reavaliacoes', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'respostas', respostas, 'resultado', resultado, 'concluida_em', concluida_em,
                                                                  'created_at', created_at) order by created_at)
                              from public.reavaliacoes where cadastro_id = c.id), '[]'::jsonb));
end $$;

-- Área logada da empresa: antes e depois
create or replace function public.minha_reavaliacao()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_emp uuid; c public.cadastros_cliente;
begin
  select parceiro_id into v_emp from public.perfis where id = auth.uid();
  select * into c from public.cadastros_cliente where empresa_id = v_emp order by formulario_concluido_em desc nulls last limit 1;
  if c.id is null then return null; end if;
  return jsonb_build_object('cadastro_id', c.id, 'chave', c.chave, 'codigo', (select codigo from public.links_cliente where id = c.link_id),
    'antes', c.diagnostico_resultado, 'concluido_em', c.formulario_concluido_em,
    'depois', (select resultado from public.reavaliacoes where cadastro_id = c.id and concluida_em is not null order by concluida_em desc limit 1));
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 14. Arquivos do envio de dados: pasta por cadastro, privada. A limpeza de 30 dias (só caminho solo) roda na função de borda.
-- ---------------------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('formulario-dados', 'formulario-dados', false, 52428800)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------------------------------------------
-- 15. Rotina de hora em hora: lembretes e limpeza
-- ---------------------------------------------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron indisponível: rotina do formulário não criada.';
    return;
  end if;
  if exists (select 1 from cron.job where jobname = 'wise-formulario-lembretes') then
    perform cron.unschedule('wise-formulario-lembretes');
  end if;
  perform cron.schedule('wise-formulario-lembretes', '17 * * * *', $c$select public.chamar_rotina('formulario-lembretes')$c$);
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 16. Questionário v2 (cópia de supabase/questionarios/v2.json; o editor da Wise muda daqui em diante)
-- ---------------------------------------------------------------------------------------------------------------
update public.questionarios set ativo = false where versao <> '2';
insert into public.questionarios (versao, config, ativo) values ('2', $cfg${"versao": "2", "titulo": "Diagnóstico Comercial 360, autopreenchimento", "roteiro": "3", "escala": [{"nota": 1, "rotulo": "Não acontece"}, {"nota": 2, "rotulo": "Raramente"}, {"nota": 3, "rotulo": "Às vezes"}, {"nota": 4, "rotulo": "Quase sempre"}, {"nota": 5, "rotulo": "Sempre, e medimos"}], "angulos": [{"chave": "estrategia", "nome": "Estratégia"}, {"chave": "processo", "nome": "Processo"}, {"chave": "dados", "nome": "Dados"}, {"chave": "tecnologia", "nome": "Tecnologia"}, {"chave": "pessoas", "nome": "Pessoas e cultura"}], "regra_frases": "Responda pelo que acontece hoje, não pelo que deveria acontecer. Nota 4 ou 5 pede um exemplo. \"Não sei\" também é uma resposta útil.", "combinados": ["Não existe resposta certa. O que vale é o que acontece hoje na empresa.", "\"Não sei\" também é útil: mostra onde falta informação.", "Números aproximados bastam. Os exatos chegam depois, pelos relatórios.", "As informações ficam só com a Wise Makers e servem para o diagnóstico."], "pesquisa": "Aceito participar da pesquisa acadêmica da Wise Makers sobre gestão comercial. As respostas entram sem o nome da empresa, e participar não muda o diagnóstico.", "dores": [{"v": "contatos", "r": "Poucos contatos novos"}, {"v": "conversao", "r": "Muitos orçamentos e poucos fechamentos"}, {"v": "recompra", "r": "Clientes não voltam a comprar"}, {"v": "dono", "r": "As vendas dependem do dono"}, {"v": "padrao", "r": "Cada vendedor vende de um jeito"}, {"v": "numeros", "r": "Não sabemos os números do comercial"}, {"v": "margem", "r": "Desconto demais e margem baixa"}, {"v": "time", "r": "Dificuldade de contratar e treinar vendedores"}], "etapas": [{"id": "combinados", "tipo": "combinados", "titulo": "Combinados", "pergunta": "Antes de começar, quatro combinados", "descricao": "O formulário segue o Diagnóstico Comercial 360 da Wise Makers, o mesmo da reunião com o consultor, em formato de perguntas rápidas.", "minutos": 1}, {"id": "numeros1", "tipo": "perguntas", "titulo": "Sua empresa em números", "curto": "Números 1", "pergunta": "Sua empresa em números, parte 1", "descricao": "Uma ficha rápida do porte e do jeito de vender, só com o que você sabe de cabeça.", "perguntas": [{"id": "e1", "roteiro": "1.1", "essencial": true, "minutos": 2, "angulo": "estrategia", "texto": "O que vendem, para quem, desde quando e em quais regiões? Para onde querem crescer?", "porque": "Mostra o tipo de venda da empresa e muda os exemplos das próximas perguntas.", "campos": [{"id": "e1_segmento", "formato": "unica", "rotulo": "Ramo da empresa", "outro": true, "opcoes": [{"v": "industria", "r": "Indústria"}, {"v": "distribuidor", "r": "Distribuidor ou atacado"}, {"v": "varejo", "r": "Varejo ou loja"}, {"v": "servico_empresas", "r": "Serviços para empresas"}, {"v": "servico_pessoas", "r": "Serviços para pessoas"}, {"v": "saude", "r": "Saúde"}, {"v": "software", "r": "Software ou tecnologia"}, {"v": "construcao", "r": "Construção e imóveis"}, {"v": "agro", "r": "Agronegócio"}]}, {"id": "e1_modelo", "formato": "unica", "rotulo": "Como o cliente compra", "opcoes": [{"v": "recompra", "r": "Compra de novo com frequência"}, {"v": "unica", "r": "Compra uma vez ou com longo intervalo"}, {"v": "recorrente", "r": "Paga todo mês (serviço ou assinatura)"}, {"v": "projeto", "r": "Projeto sob medida"}]}, {"id": "e1_vende", "formato": "longo", "rotulo": "O que vendem e para quem", "ditado": true, "exemplo": "Ex.: peças de reposição para oficinas mecânicas do interior do Paraná.", "exemplos": {"industria": "Ex.: embalagens plásticas para indústrias de alimentos do Sul.", "distribuidor": "Ex.: material elétrico para lojas e instaladores da região de Maringá.", "varejo": "Ex.: móveis planejados para famílias de classe média da cidade.", "servico_empresas": "Ex.: contabilidade para pequenas empresas de comércio.", "servico_pessoas": "Ex.: aulas de inglês para adultos, presencial e online.", "saude": "Ex.: tratamentos odontológicos para adultos, com plano próprio.", "software": "Ex.: sistema de gestão para clínicas veterinárias.", "construcao": "Ex.: casas de médio padrão em condomínios da cidade.", "agro": "Ex.: sementes e defensivos para produtores de soja e milho."}}, {"id": "e1_desde", "formato": "numero", "rotulo": "Desde que ano a empresa vende", "exemplo": "Ex.: 2012", "min": 1900, "max": 2030, "semMilhar": true}, {"id": "e1_regioes", "formato": "texto", "rotulo": "Cidades ou regiões onde vendem hoje", "exemplo": "Ex.: norte do Paraná e oeste de São Paulo"}, {"id": "e1_crescer", "formato": "texto", "rotulo": "Para onde querem crescer", "exemplo": "Ex.: Santa Catarina e venda pela internet"}]}, {"id": "e2", "roteiro": "1.2", "essencial": true, "minutos": 2, "angulo": "dados", "texto": "Faturamento médio por mês nos últimos 3 meses e meta do ano. Uma faixa já ajuda.", "porque": "É a régua do plano: mostra a distância entre o que a empresa vende hoje e onde quer chegar.", "campos": [{"id": "e2_fat", "formato": "dinheiro", "rotulo": "Faturamento médio por mês", "exemplo": "Ex.: 180.000", "naoSei": true, "ajuda": "Últimos 3 meses fechados, sem devoluções: some as vendas e divida por 3. Se não souber, a faixa do cadastro já ajuda."}, {"id": "e2_fat_origem", "formato": "unica", "rotulo": "Esse número é", "opcoes": [{"v": "informado", "r": "O valor do sistema ou do contador"}, {"v": "estimado", "r": "Uma estimativa"}], "se": {"campo": "e2_fat", "preenchido": true}}, {"id": "e2_grupo", "formato": "sns", "rotulo": "O faturamento inclui vendas para empresas do mesmo grupo?"}, {"id": "e2_grupo_valor", "formato": "dinheiro", "rotulo": "Quanto disso, por mês, é venda para o mesmo grupo", "exemplo": "Ex.: 20.000", "naoSei": true, "se": {"campo": "e2_grupo", "em": ["sim", "parte"]}}, {"id": "e2_meta_tipo", "formato": "unica", "rotulo": "Meta de faturamento do ano", "opcoes": [{"v": "valor", "r": "Temos um valor"}, {"v": "sem", "r": "Não temos meta definida"}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "e2_meta", "formato": "dinheiro", "rotulo": "Meta do ano inteiro", "exemplo": "Ex.: 2.600.000", "se": {"campo": "e2_meta_tipo", "em": ["valor"]}, "ajuda": "Se a meta for por mês, multiplique por 12."}]}, {"id": "e3", "roteiro": "1.3", "essencial": true, "minutos": 2, "angulo": "pessoas", "texto": "Quantas pessoas vendem hoje: internos, externos, representantes, pré-vendas e quem faz a gestão.", "porque": "O tamanho e o formato do time mudam o tipo de rotina e de ferramenta que o plano sugere.", "campos": [{"id": "time", "formato": "time", "modo": "basico", "rotulo": "Uma linha por pessoa. Se o dono vende, conte também."}]}, {"id": "e4", "roteiro": "1.4", "essencial": true, "minutos": 1, "angulo": "estrategia", "texto": "Por onde a empresa vende?", "porque": "Cada canal pede um jeito diferente de atrair e atender o cliente.", "campos": [{"id": "e4_canais", "formato": "multipla", "rotulo": "Marque todos os canais", "outro": true, "opcoes": [{"v": "loja", "r": "Loja física"}, {"v": "visita", "r": "Visita ao cliente"}, {"v": "telefone", "r": "Telefone"}, {"v": "whatsapp", "r": "WhatsApp"}, {"v": "site", "r": "Site ou loja virtual"}, {"v": "marketplace", "r": "Marketplace"}, {"v": "representantes", "r": "Representantes"}, {"v": "revendas", "r": "Distribuidores ou revendas"}, {"v": "feiras", "r": "Feiras e eventos"}]}, {"id": "e4_principal", "formato": "unica", "rotulo": "Qual canal traz mais faturamento, mesmo que seja uma impressão", "opcoesDe": "e4_canais", "se": {"campo": "e4_canais", "preenchido": true}}]}, {"id": "e5", "roteiro": "1.5", "essencial": true, "minutos": 1, "angulo": "dados", "texto": "Valor de um pedido típico e tempo do primeiro contato ao fechamento.", "porque": "Com esses dois números dá para calcular quantas vendas faltam para a meta e quanto tempo elas levam.", "campos": [{"id": "e5_ticket", "formato": "dinheiro", "rotulo": "Valor de um pedido típico", "exemplo": "Ex.: 3.500", "naoSei": true, "ajuda": "O valor médio de um pedido. Também chamado de ticket médio."}, {"id": "e5_pedidos", "formato": "numero", "rotulo": "Pedidos por mês, mais ou menos", "unidade": "pedidos", "exemplo": "Ex.: 50", "naoSei": true}, {"id": "e5_ciclo", "formato": "numero", "rotulo": "Do primeiro contato ao fechamento", "unidade": "dias", "exemplo": "Ex.: 15", "naoSei": true}, {"id": "e5_recompra", "formato": "numero", "rotulo": "Intervalo típico entre duas compras do mesmo cliente", "unidade": "dias", "exemplo": "Ex.: 45", "naoSei": true, "se": {"campo": "e1_modelo", "em": ["recompra"]}}]}]}, {"id": "numeros2", "tipo": "perguntas", "titulo": "Sua empresa em números", "curto": "Números 2", "pergunta": "Sua empresa em números, parte 2", "descricao": "Produtos, época do ano, sistemas e o papel do dono. No fim, um primeiro retrato calculado na hora.", "retrato": true, "perguntas": [{"id": "e6", "roteiro": "1.6", "essencial": false, "minutos": 2, "angulo": "dados", "texto": "Quais produtos mais vendem e quais dão mais margem?", "porque": "Quando o que mais vende não é o que mais dá margem, a empresa cresce e o lucro não acompanha.", "campos": [{"id": "produtos", "formato": "produtos", "rotulo": "Até 8 produtos ou linhas, com a participação aproximada no faturamento"}, {"id": "e6_margem_tipo", "formato": "unica", "rotulo": "A margem que vocês acompanham é", "opcoes": [{"v": "bruta", "r": "Margem bruta", "d": "Venda menos o custo do produto. Ex.: vende por R$ 100, custou R$ 60, margem bruta de 40%."}, {"v": "contribuicao", "r": "Margem de contribuição", "d": "Depois de impostos, comissão e frete. Ex.: dos mesmos R$ 100 sobram R$ 18, margem de 18%."}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "e6_margem", "formato": "percentual", "rotulo": "Margem média", "exemplo": "Ex.: 32", "se": {"campo": "e6_margem_tipo", "em": ["bruta", "contribuicao"]}}]}, {"id": "e7", "roteiro": "1.7", "essencial": false, "minutos": 1, "angulo": "estrategia", "texto": "Meses fortes e fracos. Se as vendas dobrassem, a operação daria conta?", "porque": "A época do ano muda a meta de cada mês e mostra se crescer exige mais estrutura antes.", "campos": [{"id": "e7_meses", "formato": "meses", "rotulo": "Toque em cada mês: fraco, normal ou forte"}, {"id": "e7_dobrar", "formato": "sns", "semNaoSei": true, "rotulo": "Se as vendas dobrassem amanhã, a operação daria conta?"}, {"id": "e7_obs", "formato": "texto", "rotulo": "Algo mais sobre a época do ano ou a entrega", "exemplo": "Ex.: novembro e dezembro dependem do estoque chegar a tempo"}]}, {"id": "e8", "roteiro": "1.8", "essencial": true, "minutos": 1, "angulo": "tecnologia", "texto": "Sistemas usados: ERP, CRM, planilhas, WhatsApp da empresa ou do vendedor.", "porque": "Mostra onde os dados das vendas ficam e o que dá para medir sem montar planilha à mão.", "ajuda": "ERP é o sistema de gestão (notas, estoque, financeiro). CRM é o sistema onde o time registra contatos e negociações.", "campos": [{"id": "e8_sistemas", "formato": "multipla", "rotulo": "Marque o que usam", "outro": true, "opcoes": [{"v": "bling", "r": "Bling"}, {"v": "tiny", "r": "Tiny (Olist ERP)"}, {"v": "omie", "r": "Omie"}, {"v": "totvs", "r": "TOTVS"}, {"v": "sankhya", "r": "Sankhya"}, {"v": "sap", "r": "SAP Business One"}, {"v": "conta_azul", "r": "Conta Azul"}, {"v": "rd", "r": "RD Station CRM"}, {"v": "pipedrive", "r": "Pipedrive"}, {"v": "hubspot", "r": "HubSpot"}, {"v": "agendor", "r": "Agendor"}, {"v": "ploomes", "r": "Ploomes"}, {"v": "salesforce", "r": "Salesforce"}, {"v": "planilha", "r": "Planilha"}, {"v": "caderno", "r": "Caderno ou papel"}, {"v": "nenhum", "r": "Nenhum sistema"}]}, {"id": "e8_whatsapp", "formato": "unica", "rotulo": "O WhatsApp de vendas é", "opcoes": [{"v": "empresa", "r": "Da empresa"}, {"v": "vendedor", "r": "O celular de cada vendedor"}, {"v": "os_dois", "r": "Os dois"}, {"v": "nao_usa", "r": "Não usamos WhatsApp para vender"}]}, {"id": "e8_relatorio", "formato": "sns", "rotulo": "O sistema tira relatório de vendas por cliente e por vendedor?"}]}, {"id": "e9", "roteiro": "1.9", "essencial": true, "minutos": 1, "angulo": "pessoas", "texto": "O que o dono faz no comercial hoje. Se ficasse 30 dias fora, o que aconteceria com as vendas?", "porque": "Quando as vendas dependem do dono, a empresa só cresce até onde a agenda dele alcança.", "campos": [{"id": "e9_faz", "formato": "multipla", "rotulo": "No comercial, o dono", "outro": true, "opcoes": [{"v": "vende", "r": "Vende e atende clientes"}, {"v": "negocia", "r": "Aprova preços e descontos"}, {"v": "gere", "r": "Cobra e acompanha o time"}, {"v": "prospecta", "r": "Vai atrás de clientes novos"}, {"v": "marketing", "r": "Cuida do marketing"}, {"v": "pouco", "r": "Quase não participa"}]}, {"id": "e9_fora", "formato": "unica", "rotulo": "Com o dono 30 dias fora, as vendas", "opcoes": [{"v": "normal", "r": "Seguiriam normais"}, {"v": "pouco", "r": "Cairiam um pouco"}, {"v": "muito", "r": "Cairiam muito"}, {"v": "parariam", "r": "Parariam"}]}, {"id": "e9_porque", "formato": "texto", "rotulo": "Por quê?", "exemplo": "Ex.: os maiores clientes só falam comigo"}]}, {"id": "e10", "roteiro": "1.10", "essencial": true, "minutos": 1, "angulo": "estrategia", "texto": "Na sua visão, qual é o maior problema comercial hoje?", "porque": "Vamos comparar a sua frase com o resultado das notas. Às vezes batem, às vezes não, e as duas coisas ensinam.", "campos": [{"id": "e10_problema", "formato": "longo", "rotulo": "Escreva do seu jeito", "ditado": true, "exemplo": "Ex.: os vendedores só atendem quem chama e ninguém vai atrás de cliente novo."}]}]}, {"id": "identidade", "tipo": "pilar", "pilar": "identidade", "numero": 1, "titulo": "Identidade e posicionamento", "curto": "Identidade", "pergunta": "Pilar 1. Identidade e posicionamento", "descricao": "Para quem vendem e por que escolhem a empresa.", "frases": {"estrategia": "Temos por escrito quem é o nosso cliente ideal e por que ele compra de nós, e não do concorrente.", "processo": "O time apresenta a empresa e a proposta de valor do mesmo jeito, seguindo um roteiro.", "dados": "Sabemos de quais segmentos e regiões vem a maior parte do faturamento e da margem.", "tecnologia": "O perfil de cliente ideal está registrado no sistema e é usado para separar a carteira.", "pessoas": "Todo vendedor sabe explicar em uma frase por que um cliente deve escolher a gente."}, "perguntas": [{"id": "i1", "roteiro": "2.1", "essencial": false, "minutos": 2, "angulo": "processo", "texto": "Venda a sua empresa em 1 minuto.", "porque": "O jeito de apresentar mostra se a empresa fala de produto ou do resultado que o cliente ganha.", "campos": [{"id": "i1_pitch", "formato": "longo", "rotulo": "Como você apresentaria a empresa a um cliente novo", "ditado": true, "anexo": true, "exemplo": "Toque no microfone e fale como falaria com o cliente."}]}, {"id": "i2", "roteiro": "2.2", "essencial": true, "minutos": 2, "angulo": "estrategia", "texto": "O cliente que mais compra e dá mais lucro: como chegou, há quanto tempo compra, o que os melhores clientes têm em comum.", "porque": "Os melhores clientes de hoje mostram onde procurar os próximos.", "campos": [{"id": "i2_melhor", "formato": "longo", "rotulo": "Conte sobre esse cliente", "ditado": true, "exemplo": "Ex.: rede de 4 lojas, compra há 6 anos, chegou por indicação de um representante."}, {"id": "i2_comum", "formato": "multipla", "rotulo": "O que os melhores clientes têm em comum", "outro": true, "opcoes": [{"v": "segmento", "r": "O mesmo ramo"}, {"v": "porte", "r": "O mesmo porte"}, {"v": "regiao", "r": "A mesma região"}, {"v": "decisor", "r": "O mesmo tipo de pessoa que decide"}, {"v": "motivo", "r": "O mesmo motivo de compra"}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "i2_escrito", "formato": "sns", "rotulo": "Esse perfil de cliente ideal está escrito em algum lugar?"}]}, {"id": "i3", "roteiro": "2.3", "essencial": false, "minutos": 1, "angulo": "estrategia", "texto": "Que tipo de cliente preferem não atender, e quanto tempo do time ainda vai para ele?", "porque": "Tempo gasto com o cliente errado é tempo que falta para o cliente certo.", "campos": [{"id": "i3_quem", "formato": "texto", "rotulo": "Cliente que preferem não atender", "exemplo": "Ex.: quem compra uma vez só, pequeno, pedindo desconto"}, {"id": "i3_tempo", "formato": "unica", "rotulo": "Tempo do time que ainda vai para ele", "opcoes": [{"v": "nada", "r": "Quase nada"}, {"v": "ate20", "r": "Até 20%"}, {"v": "20a40", "r": "De 20% a 40%"}, {"v": "mais40", "r": "Mais de 40%"}, {"v": "nao_sei", "r": "Não sei"}]}]}, {"id": "i4", "roteiro": "2.4", "essencial": true, "minutos": 1, "angulo": "pessoas", "texto": "Se três vendedores dissessem por que o cliente compra, as respostas seriam iguais?", "textoSoDono": "Se alguém de fora tivesse que explicar por que o cliente compra de vocês, conseguiria repetir o que você diz?", "porque": "Quando cada um conta uma história, o cliente recebe uma empresa diferente a cada vendedor.", "campos": [{"id": "i4_igual", "formato": "sns", "rotulo": "As respostas seriam iguais?"}, {"id": "i4_onde", "formato": "texto", "rotulo": "Onde as respostas mudariam", "se": {"campo": "i4_igual", "em": ["parte", "nao"]}}]}, {"id": "i5", "roteiro": "2.5", "essencial": true, "minutos": 1, "angulo": "dados", "texto": "Quanto do faturamento está nos maiores clientes; de onde vem a margem.", "porque": "Muita venda concentrada em poucos clientes é um risco: perder um deles muda o ano.", "campos": [{"id": "i5_top10", "formato": "unica", "rotulo": "Quanto os 10 maiores clientes pesam no faturamento", "opcoes": [{"v": "ate10", "r": "Até 10%"}, {"v": "10a30", "r": "De 10% a 30%"}, {"v": "30a50", "r": "De 30% a 50%"}, {"v": "mais50", "r": "Mais de 50%"}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "i5_maior", "formato": "unica", "rotulo": "Quanto o maior cliente pesa sozinho", "opcoes": [{"v": "ate5", "r": "Até 5%"}, {"v": "5a15", "r": "De 5% a 15%"}, {"v": "15a30", "r": "De 15% a 30%"}, {"v": "mais30", "r": "Mais de 30%"}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "i5_margem", "formato": "texto", "rotulo": "De onde vem a maior parte da margem", "exemplo": "Ex.: da linha profissional, vendida para oficinas"}]}, {"id": "i6", "roteiro": "2.6", "essencial": false, "minutos": 2, "angulo": "estrategia", "texto": "Concorrentes, por que o cliente escolhe a empresa ou eles, e que diferencial o vendedor usa.", "porque": "Um diferencial que só a sua empresa pode dizer vende melhor do que preço.", "campos": [{"id": "i6_concorrentes", "formato": "texto", "rotulo": "Principais concorrentes"}, {"id": "i6_porque", "formato": "longo", "rotulo": "Por que o cliente escolhe vocês, ou eles", "ditado": true}, {"id": "i6_diferencial", "formato": "texto", "rotulo": "Diferencial que o vendedor usa na conversa"}]}, {"id": "i7", "roteiro": "2.7", "essencial": false, "minutos": 1, "angulo": "estrategia", "texto": "Papel de cada produto: o que atrai cliente novo, o que dá margem, o que segura o cliente.", "porque": "Cada produto tem uma função na venda. Vender tudo igual desperdiça os que abrem porta e os que dão lucro.", "campos": [{"id": "produtos", "formato": "produtos", "modo": "papel", "rotulo": "Marque o papel de cada produto da lista"}]}]}, {"id": "demanda", "tipo": "pilar", "pilar": "demanda", "numero": 2, "titulo": "Demanda e aquisição", "curto": "Demanda", "pergunta": "Pilar 2. Demanda e aquisição", "descricao": "De onde vêm os clientes novos, com que ritmo e a que custo.", "frases": {"estrategia": "Temos uma meta de clientes novos por mês e sabemos de quais canais eles vão vir.", "processo": "A prospecção acontece numa rotina semanal, com tempo reservado na agenda do time.", "dados": "Sabemos quantos contatos novos geramos por mês e quanto custa conquistar um cliente.", "tecnologia": "Todo contato novo entra no sistema, com a origem registrada.", "pessoas": "O time prospecta mesmo quando a carteira está cheia de pedidos."}, "perguntas": [{"id": "d1", "roteiro": "3.1", "essencial": true, "minutos": 2, "angulo": "dados", "texto": "De onde vieram as vendas do último ano e quanto, mais ou menos, de cada origem.", "porque": "Mostra se a empresa cresce com clientes novos ou só vive da carteira que já tem.", "campos": [{"id": "d1_origens", "formato": "multipla", "percentual": true, "rotulo": "Marque as origens e, se souber, a parte de cada uma", "outro": true, "opcoes": [{"v": "carteira", "r": "Clientes que já compravam"}, {"v": "sozinho", "r": "Contato que chegou sozinho"}, {"v": "prospeccao", "r": "Prospecção do time"}, {"v": "reativacao", "r": "Clientes parados que voltaram"}, {"v": "indicacao", "r": "Indicação"}, {"v": "representantes", "r": "Representantes"}, {"v": "marketplace", "r": "Marketplace"}, {"v": "feiras", "r": "Feiras e eventos"}]}]}, {"id": "d2", "roteiro": "3.2", "essencial": true, "minutos": 2, "angulo": "dados", "texto": "Por quais canais chegam contatos novos e quantos por mês.", "porque": "Contato novo é a entrada do funil: sem saber quantos chegam, não dá para planejar quantos viram venda.", "ajuda": "Funil é o caminho do cliente, do primeiro contato até a compra.", "campos": [{"id": "d2_canais", "formato": "multipla", "rotulo": "Canais por onde chegam contatos novos", "outro": true, "opcoes": [{"v": "site", "r": "Site"}, {"v": "redes", "r": "Redes sociais"}, {"v": "anuncios", "r": "Anúncios pagos"}, {"v": "whatsapp", "r": "WhatsApp, sem saber de onde veio"}, {"v": "indicacao", "r": "Indicação"}, {"v": "representantes", "r": "Representantes"}, {"v": "marketplace", "r": "Marketplace"}, {"v": "feiras", "r": "Feiras e eventos"}, {"v": "prospeccao", "r": "Prospecção do time"}]}, {"id": "d2_contatos", "formato": "numero", "rotulo": "Pessoas novas que chamaram ou foram chamadas, por mês", "unidade": "pessoas", "exemplo": "Ex.: 80", "naoSei": true, "ajuda": "Conte contatos, não vendas. Quem pediu preço e não comprou também conta."}, {"id": "d2_clientes", "formato": "numero", "rotulo": "Clientes novos que compraram, por mês", "unidade": "clientes", "exemplo": "Ex.: 12", "naoSei": true}]}, {"id": "d3", "roteiro": "3.3", "essencial": true, "minutos": 1, "angulo": "estrategia", "texto": "Quanto investiram em marketing no último ano, quais ações fizeram e o que funcionou.", "porque": "O investimento de hoje é o ponto de partida para saber se vale pôr mais dinheiro ou mudar o canal.", "campos": [{"id": "d3_verba", "formato": "unica", "rotulo": "Investimento em marketing por mês", "opcoes": [{"v": "nada", "r": "Nada"}, {"v": "ate1k", "r": "Até R$ 1 mil"}, {"v": "1a5k", "r": "De R$ 1 mil a R$ 5 mil"}, {"v": "5a15k", "r": "De R$ 5 mil a R$ 15 mil"}, {"v": "mais15k", "r": "Mais de R$ 15 mil"}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "d3_acoes", "formato": "longo", "rotulo": "Ações feitas e o que funcionou", "exemplo": "Ex.: anúncio no Instagram por 3 meses, trouxe contato mas pouca venda."}]}, {"id": "d4", "roteiro": "3.4", "essencial": false, "minutos": 1, "angulo": "dados", "texto": "Qual canal traz mais retorno, e qual custa e não traz?", "porque": "Cortar o que não traz e reforçar o que traz é o ganho mais rápido em demanda.", "campos": [{"id": "d4_melhor", "formato": "texto", "rotulo": "Canal que mais traz venda"}, {"id": "d4_pior", "formato": "texto", "rotulo": "Canal que custa e não traz"}]}, {"id": "d5", "roteiro": "3.5", "essencial": false, "minutos": 1, "angulo": "processo", "texto": "Como marketing e vendas conversam; quem decide o que é um bom contato.", "porque": "Se ninguém define o que é um bom contato, o marketing traz volume e o vendedor reclama da qualidade.", "campos": [{"id": "d5", "formato": "longo", "rotulo": "Como funciona hoje", "ditado": true}]}, {"id": "d6", "roteiro": "3.6", "essencial": true, "minutos": 1, "angulo": "processo", "texto": "Vão atrás de clientes novos? Quem faz, para quem, com que frequência e com que resultado.", "porque": "Prospecção com rotina traz cliente novo mesmo nos meses em que ninguém chama.", "campos": [{"id": "d6_faz", "formato": "sns", "rotulo": "O time vai atrás de clientes novos (prospecção)?"}, {"id": "d6_quem", "formato": "texto", "rotulo": "Quem faz e para quem", "se": {"campo": "d6_faz", "em": ["sim", "parte"]}}, {"id": "d6_semana", "formato": "numero", "rotulo": "Abordagens por semana", "unidade": "por semana", "exemplo": "Ex.: 30", "naoSei": true, "se": {"campo": "d6_faz", "em": ["sim", "parte"]}}, {"id": "d6_resultado", "formato": "texto", "rotulo": "Resultado", "exemplo": "Ex.: umas 3 reuniões por mês", "se": {"campo": "d6_faz", "em": ["sim", "parte"]}}]}, {"id": "d7", "roteiro": "3.7", "essencial": false, "minutos": 1, "angulo": "processo", "texto": "A indicação acontece por acaso ou é pedida de forma organizada?", "porque": "Indicação pedida com método costuma ser o canal mais barato de cliente novo.", "campos": [{"id": "d7", "formato": "unica", "rotulo": "A indicação", "opcoes": [{"v": "acaso", "r": "Acontece por acaso"}, {"v": "as_vezes", "r": "Às vezes pedimos"}, {"v": "organizada", "r": "Pedimos de forma organizada"}, {"v": "nao_sei", "r": "Não sei"}]}]}, {"id": "d8", "roteiro": "3.8", "essencial": false, "minutos": 1, "angulo": "dados", "texto": "Testaram algum canal novo no último ano? Como mediram?", "porque": "Testar com medida evita gastar meses num canal que não funciona.", "campos": [{"id": "d8_testou", "formato": "sns", "rotulo": "Testaram canal novo?"}, {"id": "d8_como", "formato": "texto", "rotulo": "Qual e como mediram", "se": {"campo": "d8_testou", "em": ["sim", "parte"]}}]}]}, {"id": "conversao", "tipo": "pilar", "pilar": "conversao", "numero": 3, "titulo": "Conversão e experiência", "curto": "Conversão", "pergunta": "Pilar 3. Conversão e experiência", "descricao": "Como um contato vira venda, etapa por etapa.", "frases": {"estrategia": "As etapas da venda estão definidas, com o que precisa acontecer para passar de uma para a outra.", "processo": "Toda proposta segue um padrão e tem um próximo passo combinado com o cliente.", "dados": "Sabemos a taxa de conversão de cada etapa e o motivo das vendas perdidas.", "tecnologia": "As negociações em andamento estão no sistema, e não em planilhas ou só no WhatsApp.", "pessoas": "Vendedores novos aprendem o processo com material e treinamento, e não só acompanhando alguém."}, "perguntas": [{"id": "c1", "roteiro": "4.1", "essencial": true, "minutos": 3, "angulo": "estrategia", "texto": "Etapas da venda, do primeiro contato ao fechamento; uma venda ganha e uma perdida.", "porque": "Etapas claras mostram onde o cliente trava e o que fazer em cada passo.", "campos": [{"id": "c1_etapas", "formato": "longo", "rotulo": "Etapas da venda, na ordem", "exemplo": "Ex.: contato, visita, orçamento, negociação, pedido."}, {"id": "c1_ganha", "formato": "longo", "rotulo": "Conte uma venda ganha recente", "ditado": true}, {"id": "c1_perdida", "formato": "longo", "rotulo": "Conte uma venda perdida recente", "ditado": true}]}, {"id": "c2", "roteiro": "4.2", "essencial": true, "minutos": 1, "angulo": "processo", "texto": "Em quanto tempo um contato novo recebe resposta, quem atende e quantas tentativas são feitas.", "porque": "Quem responde primeiro costuma levar a venda. Poucas tentativas deixam clientes no caminho.", "campos": [{"id": "c2_tempo", "formato": "unica", "rotulo": "Tempo até a primeira resposta", "opcoes": [{"v": "ate5", "r": "Até 5 minutos"}, {"v": "ate30", "r": "Até 30 minutos"}, {"v": "ate2h", "r": "Até 2 horas"}, {"v": "mais", "r": "Mais que isso"}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "c2_quem", "formato": "texto", "rotulo": "Quem atende", "exemplo": "Ex.: a recepção passa para o vendedor da região"}, {"id": "c2_tentativas", "formato": "unica", "rotulo": "Tentativas antes de desistir", "opcoes": [{"v": "1", "r": "1"}, {"v": "2a3", "r": "2 a 3"}, {"v": "4a6", "r": "4 a 6"}, {"v": "mais6", "r": "Mais de 6"}, {"v": "nao_sei", "r": "Não sei"}]}]}, {"id": "c3", "roteiro": "4.3", "essencial": false, "minutos": 1, "angulo": "processo", "texto": "Como o vendedor sabe se um contato vale a pena?", "porque": "Separar cedo quem tem chance de comprar libera o vendedor para quem vai fechar.", "campos": [{"id": "c3", "formato": "multipla", "rotulo": "O vendedor", "outro": true, "opcoes": [{"v": "orcamento", "r": "Pergunta o orçamento"}, {"v": "decisor", "r": "Descobre quem decide"}, {"v": "necessidade", "r": "Entende a necessidade"}, {"v": "prazo", "r": "Pergunta o prazo"}, {"v": "perfil", "r": "Confere se é o perfil de cliente"}, {"v": "nao", "r": "Não tem critério"}]}]}, {"id": "c4", "roteiro": "4.4", "essencial": false, "minutos": 1, "angulo": "pessoas", "texto": "Que perguntas o vendedor faz para entender o problema do cliente antes de oferecer?", "porque": "Boas perguntas antes de oferecer fazem a proposta caber no problema do cliente.", "campos": [{"id": "c4", "formato": "longo", "rotulo": "Exemplos de perguntas", "ditado": true}]}, {"id": "c5", "roteiro": "4.5", "essencial": false, "minutos": 2, "angulo": "processo", "texto": "Como foram as 3 últimas propostas enviadas e o que aconteceu com cada uma?", "porque": "As últimas propostas mostram o padrão real, melhor do que a regra no papel.", "campos": [{"id": "c5", "formato": "longo", "rotulo": "Para quem, valor, como foi enviada e o que aconteceu", "ditado": true, "anexo": true}]}, {"id": "c6", "roteiro": "4.6", "essencial": true, "minutos": 1, "angulo": "processo", "texto": "Depois da proposta, quantos retornos o vendedor faz, por qual canal e até quando?", "porque": "Boa parte das vendas fecha depois do segundo ou terceiro retorno. Sem retorno, a proposta esfria.", "campos": [{"id": "c6_retornos", "formato": "unica", "rotulo": "Retornos depois da proposta", "opcoes": [{"v": "0", "r": "Nenhum"}, {"v": "1", "r": "1"}, {"v": "2a3", "r": "2 a 3"}, {"v": "4mais", "r": "4 ou mais"}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "c6_canal", "formato": "multipla", "rotulo": "Por qual canal", "outro": true, "opcoes": [{"v": "whatsapp", "r": "WhatsApp"}, {"v": "telefone", "r": "Telefone"}, {"v": "email", "r": "E-mail"}, {"v": "visita", "r": "Visita"}]}, {"id": "c6_ate", "formato": "texto", "rotulo": "Até quando", "exemplo": "Ex.: até o cliente responder, ou umas 2 semanas"}]}, {"id": "c7", "roteiro": "4.7", "essencial": true, "minutos": 1, "angulo": "estrategia", "texto": "Como funciona o desconto: quem pode dar, até quanto e com que frequência.", "porque": "Desconto sem regra come a margem e ensina o cliente a sempre pedir mais.", "campos": [{"id": "c7_quem", "formato": "unica", "rotulo": "Quem pode dar desconto", "opcoes": [{"v": "vendedor", "r": "O vendedor"}, {"v": "gestor", "r": "O gestor"}, {"v": "dono", "r": "Só o dono"}, {"v": "nao_ha", "r": "Não damos desconto"}]}, {"id": "c7_ate", "formato": "percentual", "rotulo": "Até quanto", "exemplo": "Ex.: 10", "naoSei": true, "se": {"campo": "c7_quem", "em": ["vendedor", "gestor", "dono"]}}, {"id": "c7_freq", "formato": "unica", "rotulo": "Com que frequência", "opcoes": [{"v": "raro", "r": "Raramente"}, {"v": "parte", "r": "Em parte das vendas"}, {"v": "quase_todas", "r": "Em quase todas"}, {"v": "nao_sei", "r": "Não sei"}], "se": {"campo": "c7_quem", "em": ["vendedor", "gestor", "dono"]}}]}, {"id": "c8", "roteiro": "4.8", "essencial": false, "minutos": 1, "angulo": "processo", "texto": "Na venda, o vendedor oferece algo a mais (complemento, kit, combo, versão superior)?", "porque": "Oferecer o complemento certo aumenta o pedido sem precisar de cliente novo.", "campos": [{"id": "c8", "formato": "sns", "rotulo": "Oferece algo a mais?"}]}, {"id": "c9", "roteiro": "4.9", "essencial": false, "minutos": 2, "angulo": "pessoas", "texto": "As 3 objeções que mais aparecem e o que o vendedor responde.", "porque": "Objeção que se repete pode ter resposta pronta, testada e ensinada a todo o time.", "campos": [{"id": "c9", "formato": "longo", "rotulo": "Objeção e resposta", "ditado": true, "exemplo": "Ex.: \"está caro\": o vendedor dá desconto."}]}, {"id": "c10", "roteiro": "4.10", "essencial": true, "minutos": 1, "angulo": "dados", "texto": "Por que perdem vendas, e isso fica registrado?", "porque": "Saber por que perde é o primeiro passo para perder menos.", "campos": [{"id": "c10_motivos", "formato": "multipla", "rotulo": "Motivos mais comuns", "outro": true, "opcoes": [{"v": "preco", "r": "Preço"}, {"v": "prazo", "r": "Prazo"}, {"v": "frete", "r": "Frete"}, {"v": "estoque", "r": "Estoque"}, {"v": "concorrente", "r": "Concorrente"}, {"v": "sem_resposta", "r": "O cliente sumiu"}]}, {"id": "c10_registra", "formato": "sns", "rotulo": "O motivo fica registrado?"}]}, {"id": "c11", "roteiro": "4.11", "essencial": false, "minutos": 1, "angulo": "pessoas", "texto": "Existe roteiro ou material de venda escrito?", "porque": "Material escrito faz o vendedor novo aprender mais rápido e o time falar a mesma língua.", "campos": [{"id": "c11", "formato": "sns", "rotulo": "Existe?"}, {"id": "c11_quem", "formato": "texto", "rotulo": "O que é e quem usa", "se": {"campo": "c11", "em": ["sim", "parte"]}, "anexo": true}]}]}, {"id": "expansao", "tipo": "pilar", "pilar": "expansao", "numero": 4, "titulo": "Expansão e retenção", "curto": "Expansão", "pergunta": "Pilar 4. Expansão e retenção", "descricao": "Quanto vendem de novo para quem já é cliente.", "frases": {"estrategia": "Temos um plano para vender mais para quem já é cliente e para recuperar quem parou de comprar.", "processo": "Existe uma rotina de contato com a carteira atual, além de atender os pedidos que chegam.", "dados": "Sabemos quanto da receita vem de clientes recorrentes e quais clientes estão comprando menos.", "tecnologia": "O sistema avisa quando um cliente fica tempo demais sem comprar ou sem contato.", "pessoas": "O time é cobrado e reconhecido pela carteira que mantém, e não só pelas vendas novas."}, "perguntas": [{"id": "x1", "roteiro": "5.1", "essencial": true, "minutos": 1, "angulo": "dados", "texto": "Quantos clientes ativos e inativos; quando um cliente passa a ser inativo.", "porque": "Cliente parado é a venda mais fácil de recuperar: ele já conhece a empresa.", "campos": [{"id": "x1_ativos", "formato": "numero", "rotulo": "Clientes ativos", "unidade": "clientes", "exemplo": "Ex.: 300", "naoSei": true}, {"id": "x1_inativos", "formato": "numero", "rotulo": "Clientes inativos", "unidade": "clientes", "exemplo": "Ex.: 450", "naoSei": true}, {"id": "x1_regra", "formato": "unica", "rotulo": "Quando um cliente passa a ser inativo", "opcoes": [{"v": "tem", "r": "Temos uma regra"}, {"v": "nao", "r": "Não temos regra"}]}, {"id": "x1_dias", "formato": "numero", "rotulo": "Dias sem comprar para ser inativo", "unidade": "dias", "exemplo": "Ex.: 180", "ajuda": "Sem regra, use 180 dias sem compra como referência.", "se": {"campo": "x1_regra", "em": ["tem"]}}]}, {"id": "x2", "roteiro": "5.2", "essencial": true, "minutos": 1, "angulo": "tecnologia", "texto": "Quantos contatos de clientes e ex-clientes existem e onde eles estão.", "porque": "É o tamanho da base que dá para trabalhar em recompra e reativação.", "campos": [{"id": "x2_contatos", "formato": "numero", "rotulo": "Contatos de clientes e ex-clientes", "unidade": "contatos", "exemplo": "Ex.: 1.200", "naoSei": true}, {"id": "x2_onde", "formato": "multipla", "rotulo": "Onde estão", "outro": true, "opcoes": [{"v": "erp", "r": "ERP"}, {"v": "crm", "r": "CRM"}, {"v": "planilha", "r": "Planilha"}, {"v": "whatsapp", "r": "WhatsApp da empresa"}, {"v": "celular", "r": "Celular dos vendedores"}, {"v": "email", "r": "E-mail"}]}]}, {"id": "x3", "roteiro": "5.3", "essencial": true, "minutos": 1, "angulo": "dados", "texto": "De quanto em quanto tempo o cliente costuma comprar de novo?", "porque": "Com o intervalo de recompra dá para saber quem está atrasado e chamar antes de perder.", "campos": [{"id": "x3", "formato": "numero", "rotulo": "Intervalo típico entre compras", "unidade": "dias", "exemplo": "Ex.: 45", "naoSei": true}]}, {"id": "x4", "roteiro": "5.4", "essencial": false, "minutos": 1, "angulo": "processo", "texto": "O que acontece depois da venda; se alguém fala com o cliente após a entrega; se medem a satisfação.", "porque": "O contato depois da entrega é o que abre a próxima compra e a indicação.", "campos": [{"id": "x4_pos", "formato": "sns", "rotulo": "Alguém fala com o cliente depois da entrega?"}, {"id": "x4_satisfacao", "formato": "sns", "rotulo": "Medem a satisfação?"}, {"id": "x4_como", "formato": "texto", "rotulo": "Como funciona"}]}, {"id": "x5", "roteiro": "5.5", "essencial": true, "minutos": 1, "angulo": "estrategia", "texto": "Já fizeram ação com clientes parados ou com quem pediu orçamento e não comprou? Como foi?", "porque": "Reativar cliente costuma trazer venda em semanas, sem gastar com anúncio.", "campos": [{"id": "x5", "formato": "sns", "rotulo": "Já fizeram?"}, {"id": "x5_como", "formato": "longo", "rotulo": "Como foi", "ditado": true, "se": {"campo": "x5", "em": ["sim", "parte"]}}]}, {"id": "x6", "roteiro": "5.6", "essencial": false, "minutos": 1, "angulo": "estrategia", "texto": "Os clientes são separados por valor ou frequência? Os melhores recebem atenção especial?", "porque": "Tratar o melhor cliente igual ao pior é deixar dinheiro na mesa.", "campos": [{"id": "x6", "formato": "sns", "rotulo": "São separados?"}]}, {"id": "x7", "roteiro": "5.7", "essencial": false, "minutos": 1, "angulo": "estrategia", "texto": "O cliente conhece todo o mix ou compra sempre a mesma coisa? O que compra de outros fornecedores?", "porque": "O que o cliente compra de outro fornecedor é venda que pode ser sua.", "campos": [{"id": "x7_mix", "formato": "unica", "rotulo": "O cliente", "opcoes": [{"v": "todo", "r": "Conhece quase tudo"}, {"v": "parte", "r": "Conhece uma parte"}, {"v": "mesma", "r": "Compra sempre a mesma coisa"}, {"v": "nao_sei", "r": "Não sei"}]}, {"id": "x7_outros", "formato": "texto", "rotulo": "O que compra de outros fornecedores"}]}, {"id": "x8", "roteiro": "5.8", "essencial": false, "minutos": 1, "angulo": "pessoas", "texto": "Quantas vezes por mês o time pede indicação ou depoimento?", "porque": "Pedir indicação com frequência transforma clientes satisfeitos em clientes novos.", "campos": [{"id": "x8", "formato": "unica", "rotulo": "Por mês", "opcoes": [{"v": "nunca", "r": "Nunca"}, {"v": "1a2", "r": "1 a 2 vezes"}, {"v": "3a10", "r": "3 a 10 vezes"}, {"v": "mais10", "r": "Mais de 10 vezes"}, {"v": "nao_sei", "r": "Não sei"}]}]}]}, {"id": "governanca", "tipo": "pilar", "pilar": "governanca", "numero": 5, "titulo": "Governança e integração", "curto": "Governança", "pergunta": "Pilar 5. Governança e integração", "descricao": "Time, metas, rotina e sistemas trabalhando juntos.", "frases": {"estrategia": "As metas comerciais saem de dados e são desdobradas por vendedor.", "processo": "Existe uma reunião comercial com pauta fixa, em que os números são acompanhados.", "dados": "Os indicadores comerciais saem do sistema, sem montar planilha à mão.", "tecnologia": "O sistema é o registro obrigatório de todas as conversas e negociações com clientes.", "pessoas": "O comercial funciona mesmo quando o dono ou o gestor não está por perto."}, "perguntas": [{"id": "g1", "roteiro": "6.1", "essencial": true, "minutos": 3, "angulo": "pessoas", "texto": "Como o time está montado: para cada pessoa, função, vínculo, tempo de casa, quanto vende e como é paga.", "porque": "Mostra quanto da venda depende de cada pessoa e se a forma de pagar puxa o resultado certo.", "campos": [{"id": "time", "formato": "time", "modo": "completo", "rotulo": "Complete a lista do time"}]}, {"id": "g2", "roteiro": "6.2", "essencial": false, "minutos": 1, "angulo": "estrategia", "texto": "Cada vendedor tem a sua carteira? Por região, segmento ou cliente?", "porque": "Carteira sem dono é cliente que ninguém chama.", "campos": [{"id": "g2", "formato": "unica", "rotulo": "A carteira", "opcoes": [{"v": "nao", "r": "Não é dividida"}, {"v": "regiao", "r": "Por região"}, {"v": "segmento", "r": "Por ramo"}, {"v": "cliente", "r": "Por cliente"}, {"v": "misto", "r": "De um jeito misto"}]}]}, {"id": "g3", "roteiro": "6.3", "essencial": true, "minutos": 1, "angulo": "dados", "texto": "Quanto do faturamento vai para o comercial; se o desconto reduz a comissão.", "porque": "Saber quanto custa vender mostra quanto dá para investir em gente e em ferramenta.", "campos": [{"id": "g3_pct", "formato": "percentual", "rotulo": "Custo do comercial sobre o faturamento", "exemplo": "Ex.: 8", "naoSei": true, "ajuda": "Salários, comissões e prêmios do time, divididos pelo faturamento."}, {"id": "g3_desconto", "formato": "sns", "rotulo": "O desconto reduz a comissão?"}]}, {"id": "g4", "roteiro": "6.4", "essencial": true, "minutos": 1, "angulo": "estrategia", "texto": "Como a meta é definida e se é dividida por mês, vendedor, produto ou canal.", "porque": "Meta só da empresa não diz a cada pessoa o que fazer na semana.", "campos": [{"id": "g4_como", "formato": "unica", "rotulo": "A meta é definida", "outro": true, "opcoes": [{"v": "historico", "r": "Pelo histórico de vendas"}, {"v": "dono", "r": "Pelo dono, sem conta"}, {"v": "mercado", "r": "Pelo potencial do mercado"}, {"v": "nao_ha", "r": "Não temos meta"}]}, {"id": "g4_divide", "formato": "multipla", "rotulo": "É dividida", "opcoes": [{"v": "mes", "r": "Por mês"}, {"v": "vendedor", "r": "Por vendedor"}, {"v": "produto", "r": "Por produto"}, {"v": "canal", "r": "Por canal"}, {"v": "nao", "r": "Não é dividida"}], "se": {"campo": "g4_como", "diferente": "nao_ha"}}]}, {"id": "g5", "roteiro": "6.5", "essencial": true, "minutos": 1, "angulo": "processo", "texto": "Quais reuniões e acompanhamentos existem: diários, semanais, mensais e individuais.", "textoSoDono": "Como é a sua rotina para acompanhar as vendas: todo dia, toda semana, todo mês?", "porque": "A reunião com pauta fixa é onde o número vira ação. Sem ela, o mês acaba antes de alguém perceber.", "campos": [{"id": "g5", "formato": "multipla", "rotulo": "Marque o que existe", "opcoes": [{"v": "diaria", "r": "Reunião diária"}, {"v": "semanal", "r": "Reunião semanal"}, {"v": "mensal", "r": "Reunião mensal"}, {"v": "individual", "r": "Conversa individual"}, {"v": "nenhuma", "r": "Nenhuma"}]}]}, {"id": "g6", "roteiro": "6.6", "essencial": false, "minutos": 1, "angulo": "dados", "texto": "Quais números olham toda semana, de onde vêm e quanto confiam neles.", "porque": "Número que ninguém olha não muda nada. Número em que ninguém confia, menos ainda.", "campos": [{"id": "g6_numeros", "formato": "multipla", "rotulo": "Números olhados toda semana", "outro": true, "opcoes": [{"v": "faturamento", "r": "Faturamento"}, {"v": "pedidos", "r": "Pedidos"}, {"v": "ticket", "r": "Valor médio do pedido"}, {"v": "contatos", "r": "Contatos novos"}, {"v": "conversao", "r": "Conversão de orçamentos"}, {"v": "carteira", "r": "Clientes ativos e parados"}, {"v": "nenhum", "r": "Nenhum"}]}, {"id": "g6_fonte", "formato": "unica", "rotulo": "De onde vêm", "opcoes": [{"v": "sistema", "r": "Saem do sistema"}, {"v": "planilha", "r": "Planilha montada à mão"}, {"v": "cabeca", "r": "De cabeça"}, {"v": "nao_olha", "r": "Não olhamos"}]}, {"id": "g6_confia", "formato": "unica", "rotulo": "Quanto confiam neles", "opcoes": [{"v": "muito", "r": "Muito"}, {"v": "mais_menos", "r": "Mais ou menos"}, {"v": "pouco", "r": "Pouco"}]}]}, {"id": "g7", "roteiro": "6.7", "essencial": true, "minutos": 1, "angulo": "tecnologia", "texto": "Qual é o CRM, quanto custa e quantas pessoas usam toda semana.", "porque": "CRM pago e pouco usado é custo sem retorno. Usado de verdade, é a memória do comercial.", "ajuda": "CRM é o sistema onde o time registra contatos, negociações e próximos passos.", "campos": [{"id": "g7_tem", "formato": "sns", "rotulo": "Usam CRM?"}, {"id": "g7_qual", "formato": "texto", "rotulo": "Qual", "se": {"campo": "g7_tem", "em": ["sim", "parte"]}}, {"id": "g7_custo", "formato": "dinheiro", "rotulo": "Custo por mês", "exemplo": "Ex.: 400", "naoSei": true, "se": {"campo": "g7_tem", "em": ["sim", "parte"]}}, {"id": "g7_usam", "formato": "numero", "rotulo": "Pessoas que usam toda semana", "unidade": "pessoas", "exemplo": "Ex.: 4", "naoSei": true, "se": {"campo": "g7_tem", "em": ["sim", "parte"]}}]}, {"id": "g8", "roteiro": "6.8", "essencial": false, "minutos": 2, "angulo": "tecnologia", "texto": "O CRM por dentro: usuários ativos, negócios registrados, campos, relatórios, automações, último acesso do gestor.", "porque": "Esses seis sinais mostram se o CRM é usado de verdade ou só pago.", "campos": [{"id": "g8", "formato": "longo", "rotulo": "O que você sabe dizer, ou anexe prints", "anexo": true, "se": {"campo": "g7_tem", "em": ["sim", "parte"]}}]}, {"id": "g9", "roteiro": "6.9", "essencial": true, "minutos": 1, "angulo": "tecnologia", "texto": "Quando um vendedor sai, o que fica com a empresa e o que está só na cabeça das pessoas?", "porque": "O que sai junto com o vendedor é carteira que a empresa precisa reconstruir.", "campos": [{"id": "g9_fica", "formato": "multipla", "rotulo": "Fica com a empresa", "opcoes": [{"v": "contatos", "r": "Contatos dos clientes"}, {"v": "historico", "r": "Histórico das conversas"}, {"v": "propostas", "r": "Propostas"}, {"v": "precos", "r": "Preços combinados"}, {"v": "nada", "r": "Quase nada, vai com ele"}]}, {"id": "g9_cabeca", "formato": "texto", "rotulo": "O que hoje só está na cabeça das pessoas"}]}, {"id": "g10", "roteiro": "6.10", "essencial": false, "minutos": 1, "angulo": "pessoas", "texto": "Se fosse montar o time hoje, contrataria de novo cada pessoa?", "porque": "Uma resposta sincera aqui mostra onde investir em treino e onde mudar.", "campos": [{"id": "time", "formato": "time", "modo": "recontratar", "rotulo": "Só a Wise vê esta resposta."}]}, {"id": "g11", "roteiro": "6.11", "essencial": false, "minutos": 1, "angulo": "pessoas", "texto": "Como foram a contratação e os primeiros 90 dias do último vendedor; em quanto tempo vendeu sozinho.", "textoSoDono": "Se fosse contratar o primeiro vendedor, como seriam a seleção e os primeiros 90 dias?", "porque": "Quanto mais rápido o vendedor novo vende sozinho, mais barato é crescer o time.", "campos": [{"id": "g11", "formato": "longo", "rotulo": "Como foi", "ditado": true}, {"id": "g11_tempo", "formato": "unica", "rotulo": "Tempo até vender sozinho", "opcoes": [{"v": "menos30", "r": "Menos de 30 dias"}, {"v": "30a90", "r": "De 30 a 90 dias"}, {"v": "mais90", "r": "Mais de 90 dias"}, {"v": "nunca", "r": "Ainda não vende sozinho"}, {"v": "nao_sei", "r": "Não sei"}], "naoSoDono": true}]}, {"id": "g12", "roteiro": "6.12", "essencial": false, "minutos": 1, "angulo": "pessoas", "texto": "Como o time é treinado: simulação de venda, escuta de conversas, treino de produto.", "textoSoDono": "Como você se atualiza em vendas: curso, leitura, troca com outros donos?", "porque": "Treino de venda, e não só de produto, é o que muda a conversão.", "campos": [{"id": "g12", "formato": "multipla", "rotulo": "Marque o que existe", "outro": true, "opcoes": [{"v": "simulacao", "r": "Simulação de venda"}, {"v": "escuta", "r": "Escuta de conversas"}, {"v": "produto", "r": "Treino de produto"}, {"v": "nenhum", "r": "Nenhum"}]}]}, {"id": "g13", "roteiro": "6.13", "essencial": false, "minutos": 1, "angulo": "pessoas", "texto": "Quem é o melhor vendedor hoje e o que ele faz de diferente?", "porque": "O que o melhor faz pode virar o padrão do time.", "campos": [{"id": "g13", "formato": "longo", "rotulo": "O que ele faz de diferente", "ditado": true}]}]}, {"id": "dados", "tipo": "dados", "titulo": "Envie seus dados", "curto": "Dados", "pergunta": "Envie seus dados", "descricao": "Os números exatos deixam o plano mais preciso. Nada aqui é obrigatório e esta etapa não trava o plano. Para cada item: envie, diga que manda depois (até 5 dias úteis) ou que não existe.", "privacidade": "Os arquivos ficam guardados por até 30 dias e depois são apagados. O relatório de pedidos é lido aqui no seu navegador: só os indicadores calculados são guardados.", "minutos": 3, "itens": [{"id": "dados_vendas", "roteiro": "8.1", "essencial": true, "texto": "Vendas mês a mês dos últimos 3 a 5 anos", "ajuda": "Se der, separado por canal, produto e vendedor."}, {"id": "dados_pedidos", "roteiro": "8.2", "essencial": true, "tipo": "pedidos", "texto": "Relatório de pedidos dos últimos 3 a 5 anos, com cliente, valor e data", "ajuda": "Exportação do ERP em planilha (CSV ou Excel salvo como CSV). Campos mínimos: data, número do pedido, cliente, vendedor e valor."}, {"id": "dados_custo", "roteiro": "8.3", "essencial": true, "texto": "Meta e custo de cada pessoa do comercial", "ajuda": "Salário, comissão e prêmios de cada pessoa do time, e a meta de cada um."}, {"id": "dados_crm", "roteiro": "8.4", "essencial": true, "texto": "Prints ou exportação do CRM"}, {"id": "dados_propostas", "roteiro": "8.5", "essencial": true, "texto": "Prints das 3 últimas propostas e de algumas conversas reais, escolhidas ao acaso"}, {"id": "dados_marketing", "roteiro": "8.6", "essencial": true, "texto": "Relatórios de marketing do último ano", "ajuda": "Anúncios, redes sociais, site e marketplaces: investimento, alcance, contatos e vendas."}, {"id": "dados_prospeccao", "roteiro": "8.7", "texto": "Registro da prospecção: abordagens, respostas e reuniões marcadas"}, {"id": "dados_abertas", "roteiro": "8.8", "texto": "Propostas em aberto e orçamentos que não viraram venda nos últimos 120 dias"}, {"id": "dados_precos", "roteiro": "8.9", "texto": "Tabela de preços, política comercial e materiais de venda"}, {"id": "dados_capacidade", "roteiro": "8.10", "texto": "Capacidade de entrega e estoque"}, {"id": "dados_100", "roteiro": "8.11", "tipo": "teste100", "texto": "Dos últimos 100 contatos novos no WhatsApp ou no CRM, quantos compraram", "ajuda": "Conte na mão os últimos 100 contatos de clientes novos e quantos deles compraram. É a conversão real."}], "guia": [{"sistema": "Bling", "passos": "Vendas, Pedidos de venda, filtre o período, Exportar para planilha."}, {"sistema": "Tiny (Olist ERP)", "passos": "Vendas, Pedidos de venda, Mais ações, Exportar planilha."}, {"sistema": "Omie", "passos": "Vendas e NF-e, Pedidos de venda, filtre o período, Exportar para Excel."}, {"sistema": "TOTVS", "passos": "Peça ao suporte ou ao TI o relatório de pedidos por cliente, vendedor e data em Excel."}, {"sistema": "Conta Azul", "passos": "Vendas, Vendas e orçamentos, filtre o período, Exportar."}, {"sistema": "RD Station CRM", "passos": "Negociações, filtre ganhas, Exportar."}, {"sistema": "Pipedrive", "passos": "Negócios, filtro Ganhos, Exportar resultados do filtro."}]}, {"id": "fechamento", "tipo": "perguntas", "titulo": "Próximos passos", "curto": "Fechamento", "pergunta": "Próximos passos", "descricao": "Quatro perguntas opcionais para o plano caber na rotina da empresa.", "complementos": true, "perguntas": [{"id": "f1", "essencial": true, "minutos": 1, "texto": "Quem vai executar o plano dentro da empresa, e quantas horas por semana?", "porque": "O plano é montado para o tempo de quem vai tocar, para caber na semana.", "campos": [{"id": "f1_quem", "formato": "texto", "rotulo": "Quem vai executar o plano (nome e cargo)", "exemplo": "Ex.: Ana, gerente comercial", "ajuda": "Pode ser outra pessoa, diferente de quem fez o cadastro."}, {"id": "f1_horas", "formato": "unica", "rotulo": "Horas por semana para o plano", "opcoes": [{"v": "ate2", "r": "Até 2 horas"}, {"v": "2a5", "r": "De 2 a 5 horas"}, {"v": "5a10", "r": "De 5 a 10 horas"}, {"v": "mais10", "r": "Mais de 10 horas"}]}]}, {"id": "f2", "essencial": true, "minutos": 1, "texto": "Ritmo de acompanhamento preferido e quem participa.", "porque": "As tarefas do plano seguem esse ritmo.", "campos": [{"id": "f2_ritmo", "formato": "unica", "rotulo": "Ritmo", "opcoes": [{"v": "semanal", "r": "Semanal"}, {"v": "quinzenal", "r": "Quinzenal"}]}, {"id": "f2_quem", "formato": "texto", "rotulo": "Quem participa", "exemplo": "Ex.: eu, a Ana e os dois vendedores externos"}]}, {"id": "f3", "essencial": true, "minutos": 1, "texto": "Quanto pode investir por mês nos próximos 3 meses?", "porque": "Decide se o plano sugere ferramenta paga e anúncios, ou só o que é grátis.", "campos": [{"id": "f3", "formato": "unica", "rotulo": "Por mês", "opcoes": [{"v": "nada", "r": "Nada"}, {"v": "ate1k", "r": "Até R$ 1 mil"}, {"v": "ate5k", "r": "Até R$ 5 mil"}, {"v": "mais", "r": "Mais de R$ 5 mil"}]}]}, {"id": "f4", "essencial": true, "minutos": 1, "texto": "As 3 maiores dores do comercial, em ordem.", "porque": "A primeira dor ajuda a escolher o que o plano ataca no primeiro mês.", "campos": [{"id": "f4", "formato": "ordem", "maximo": 3, "rotulo": "Escolha até 3 e ponha em ordem", "comDe": "e10_problema"}]}]}]}$cfg$::jsonb, true)
on conflict (versao) do nothing;
