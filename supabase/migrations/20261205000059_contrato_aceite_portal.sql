-- Migração 59 (05/12/2026): o parceiro assina o contrato no portal.
-- A primeira tela do parceiro é um formulário com os dados que o contrato pede. Com os dados, o portal monta o contrato
-- (o mesmo modelo da minuta padrão) e mostra para ele ler. Ele marca "Li e concordo com os termos do contrato" e assina.
-- O aceite fica guardado com quem aceitou, quando, de onde (IP e navegador), o PDF e o código do PDF (SHA-256), e o
-- contrato fica na conta dele. É o mesmo aceite eletrônico que a página de cadastro já usava (aprovacoes.aceite_eletronico),
-- com a data de assinatura e a passagem para o onboarding.
--
-- O que o parceiro preenche: os dados da empresa e a comissão que ele paga à Wise. O que é da Wise vem do Quadro de
-- Identificação já salvo na ficha ou das regras do próprio contrato: o nível de entrada sai da carteira no perfil
-- (cláusula 3.1), a categoria da ficha, o responsável da Wise, a data de início (o dia do aceite).
-- No contrato institucional, as contrapartidas da Wise e o calendário são escritos pela Gestão; sem eles, o parceiro
-- deixa os dados e o contrato aparece quando a Gestão completar a parte dela.

-- ---------------------------------------------------------------------------
-- 1. Aceites
-- ---------------------------------------------------------------------------
create table public.contratos_aceites (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references public.parceiros(id) on delete cascade,
  perfil_id uuid references public.perfis(id) on delete set null,
  nome text not null,
  email text not null,
  quadro_id uuid not null references public.quadros_identificacao(id),
  tipo_contrato text not null check (tipo_contrato in ('comercial', 'institucional')),
  modelo text not null,                     -- id do modelo cadastrado ou "portal-<tipo>"
  dados jsonb not null,                     -- o Quadro como estava no aceite
  caminho_pdf text not null,                -- balde "documentos"
  caminho_docx text,                        -- o mesmo contrato em Word, para a tela mostrar o texto exato que foi aceito
  hash_pdf text not null check (hash_pdf ~ '^[0-9a-f]{64}$'),
  frase text not null,
  ip text,
  navegador text,
  aceito_em timestamptz not null default now()
);
create index contratos_aceites_parceiro on public.contratos_aceites (parceiro_id, aceito_em desc);
alter table public.contratos_aceites enable row level security;
create policy aceite_ler on public.contratos_aceites for select to authenticated
  using (public.is_interno_leitura() or parceiro_id = public.parceiro_atual());

-- O PDF (e o Word) do aceite: o parceiro grava só na pasta da própria empresa, em contratos/aceite-*.pdf|docx,
-- e lê os arquivos dos aceites da empresa
create policy st_doc_gravar_aceite on storage.objects for insert to authenticated with check (
  bucket_id = 'documentos' and public.parceiro_atual() is not null
  and public.pasta_parceiro(name) = public.parceiro_atual()
  and name ~ '^[0-9a-f-]{36}/contratos/aceite-[0-9a-f-]{36}\.(pdf|docx)$');
create policy st_doc_ler_aceite on storage.objects for select to authenticated using (
  bucket_id = 'documentos' and public.parceiro_atual() is not null
  and public.pasta_parceiro(name) = public.parceiro_atual()
  and exists (select 1 from public.contratos_aceites a where a.parceiro_id = public.parceiro_atual()
              and (a.caminho_pdf = objects.name or a.caminho_docx = objects.name)));

-- O parceiro lê o modelo vigente (o mesmo texto da minuta padrão), para montar o contrato dele
create policy cfg_modelo_parceiro on public.modelos_contrato for select to authenticated
  using (vigente and public.parceiro_atual() is not null);
create policy st_mod_ler_parceiro on storage.objects for select to authenticated using (
  bucket_id = 'modelos' and public.parceiro_atual() is not null
  and exists (select 1 from public.modelos_contrato m where m.caminho = objects.name and m.vigente));

-- ---------------------------------------------------------------------------
-- 2. Campos: o que o parceiro escreve e o que é da Wise
-- ---------------------------------------------------------------------------
create or replace function public._contrato_campos_parceiro(p_tipo text) returns text[]
language sql immutable as $$
  select case when p_tipo = 'institucional' then array[
      'nome_instituicao', 'natureza_juridica', 'cnpj', 'endereco', 'representante', 'perfil', 'empresas_convocadas_icp',
      'contrapartidas_instituicao', 'instrumento_modo', 'instrumento_instituicao', 'responsavel_instituicao']
    else array[
      'razao_social', 'cnpj', 'endereco', 'carteira_icp', 'categoria_prateleira', 'comissao_modo', 'instrumento_parceiro',
      'comissao_parceiro_percentual', 'comissao_parceiro_base', 'comissao_parceiro_condicao', 'exigencias_solucao',
      'responsavel_parceiro'] end
$$;

-- Os dados do contrato: o que o parceiro escreveu, mais a parte da Wise (Quadro salvo pela Gestão ou regra do contrato)
create or replace function public._contrato_montar(p_parceiro uuid, p_tipo text, p_dados jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  p public.parceiros; q jsonb; v_cat text; v_resp text; d jsonb;
begin
  select * into p from public.parceiros where id = p_parceiro;
  select dados into q from public.quadros_identificacao where parceiro_id = p_parceiro and tipo_contrato = p_tipo
   order by versao desc limit 1;
  q := coalesce(q, '{}');
  select c.nome into v_cat from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
   where pc.parceiro_id = p_parceiro order by pc.principal desc limit 1;
  select nome into v_resp from public.perfis where id = p.responsavel_id;
  d := q || coalesce(p_dados, '{}');
  d := d || jsonb_build_object('responsavel_wise', coalesce(nullif(q->>'responsavel_wise', ''), v_resp, 'Time de parcerias da Wise Makers'),
                               'data_inicio', to_char(public.hoje(), 'YYYY-MM-DD'));
  if p_tipo = 'comercial' then
    d := d || jsonb_build_object(
      'nivel', coalesce(p.nivel, nullif(q->>'nivel', ''), 'C'),
      'categoria_prateleira', coalesce(nullif(p_dados->>'categoria_prateleira', ''), nullif(q->>'categoria_prateleira', ''), v_cat, ''));
    if coalesce(nullif(q->>'base_ativa_modo', ''), '') = '' or (q->>'base_ativa_modo' = 'nao_se_aplica' and coalesce(p.nivel, 'C') = 'A') then
      d := d || case when coalesce(p.nivel, 'C') = 'A'
        then jsonb_build_object('base_ativa_modo', 'fila', 'ba_previsao', coalesce(nullif(q->>'ba_previsao', ''), 'conforme a fila do Base Ativa, informada pela Wise Makers'))
        else jsonb_build_object('base_ativa_modo', 'nao_se_aplica') end;
    end if;
  else
    d := d || jsonb_build_object('nivel', coalesce(nullif(q->>'nivel', ''), p.nivel, ''),
                                 'prazo_modo', coalesce(nullif(q->>'prazo_modo', ''), 'indeterminado'),
                                 'cadencia', coalesce(nullif(q->>'cadencia', ''), 'Mensal'));
  end if;
  return d;
end $$;
revoke execute on function public._contrato_montar(uuid, text, jsonb) from public, anon, authenticated;

-- O que ainda falta da parte da Wise para o contrato poder ser assinado
create or replace function public._contrato_falta_wise(p_tipo text, d jsonb) returns text[]
language sql immutable as $$
  select array_remove(array[
    case when coalesce(d->>'nivel', '') = '' then 'nível' end,
    case when p_tipo = 'institucional' and coalesce(d->>'contrapartidas_wise', '') = '' then 'contrapartidas da Wise Makers' end,
    case when p_tipo = 'institucional' and coalesce(d->>'calendario', '') = '' then 'calendário previsto' end,
    case when p_tipo = 'institucional' and d->>'prazo_modo' = 'determinado' and (coalesce(d->>'prazo_meses', '') = '' or coalesce(d->>'prazo_inicio', '') = '') then 'prazo' end
  ], null)
$$;

-- O que o parceiro ainda não preencheu (os mesmos campos obrigatórios do Quadro na tela)
create or replace function public._contrato_falta_parceiro(p_tipo text, d jsonb) returns text[]
language sql immutable as $$
  select array_remove(case when p_tipo = 'institucional' then array[
    case when coalesce(d->>'nome_instituicao', '') = '' then 'nome da instituição' end,
    case when coalesce(d->>'natureza_juridica', '') = '' then 'natureza jurídica' end,
    case when coalesce(d->>'cnpj', '') = '' then 'CNPJ' end,
    case when coalesce(d->>'endereco', '') = '' then 'endereço da sede' end,
    case when coalesce(d->>'representante', '') = '' then 'representante legal' end,
    case when coalesce(d->>'perfil', '') = '' then 'perfil institucional' end,
    case when coalesce(d->>'empresas_convocadas_icp', '') = '' then 'estimativa de empresas' end,
    case when coalesce(d->>'contrapartidas_instituicao', '') = '' then 'contrapartidas da instituição' end,
    case when coalesce(d->>'instrumento_modo', '') = '' then 'instrumento próprio' end,
    case when d->>'instrumento_modo' = 'com' and coalesce(d->>'instrumento_instituicao', '') = '' then 'instrumento da instituição' end,
    case when coalesce(d->>'responsavel_instituicao', '') = '' then 'responsável da instituição' end]
  else array[
    case when coalesce(d->>'razao_social', '') = '' then 'razão social' end,
    case when coalesce(d->>'cnpj', '') = '' then 'CNPJ' end,
    case when coalesce(d->>'endereco', '') = '' then 'endereço da sede' end,
    case when coalesce(d->>'carteira_icp', '') = '' then 'clientes da carteira no perfil' end,
    case when coalesce(d->>'comissao_modo', '') = '' then 'comissão à Wise' end,
    case when d->>'comissao_modo' = 'instrumento' and coalesce(d->>'instrumento_parceiro', '') = '' then 'instrumento próprio' end,
    case when d->>'comissao_modo' = 'percentual' and coalesce(d->>'comissao_parceiro_percentual', '') = '' then 'percentual' end,
    case when d->>'comissao_modo' = 'percentual' and coalesce(d->>'comissao_parceiro_base', '') = '' then 'base de cálculo' end,
    case when d->>'comissao_modo' = 'percentual' and coalesce(d->>'comissao_parceiro_condicao', '') = '' then 'condição de pagamento' end,
    case when coalesce(d->>'exigencias_solucao', '') = '' then 'exigências do instrumento' end,
    case when coalesce(d->>'responsavel_parceiro', '') = '' then 'responsável da empresa' end] end, null)
$$;

-- ---------------------------------------------------------------------------
-- 3. O contrato do parceiro: o que a tela precisa
-- ---------------------------------------------------------------------------
create or replace function public.contrato_do_parceiro() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_pid uuid := public.parceiro_atual(); p public.parceiros; v_tipo text; q public.quadros_identificacao; a public.contratos_aceites;
  v_resp text; v_cat text; d jsonb;
begin
  if v_pid is null then raise exception 'Só a empresa parceira assina o contrato.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = v_pid;
  v_tipo := case when p.tipo_parceria = 'institucional' then 'institucional' else 'comercial' end;
  select * into a from public.contratos_aceites where parceiro_id = v_pid order by aceito_em desc limit 1;
  select * into q from public.quadros_identificacao where parceiro_id = v_pid and tipo_contrato = v_tipo order by versao desc limit 1;
  select c.nome into v_resp from public.parceiro_contatos pc join public.contatos c on c.id = pc.contato_id
   where pc.parceiro_id = v_pid order by ('responsavel_parceria' = any (pc.papeis)) desc, pc.principal desc limit 1;
  select c.nome into v_cat from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
   where pc.parceiro_id = v_pid order by pc.principal desc limit 1;
  d := public._contrato_montar(v_pid, v_tipo, null);
  return jsonb_build_object(
    -- Assinado fora do portal (registrado pela Gestão na ficha): não pede de novo
    'precisa', p.tipo_parceria in ('comercial', 'institucional') and not p.demonstracao and (a.id is not null or p.data_assinatura is null),
    'tipo', v_tipo,
    'empresa', p.nome_fantasia,
    -- O que já se sabe da empresa, para o formulário já vir preenchido
    'sugestao', jsonb_strip_nulls(jsonb_build_object(
      'razao_social', p.razao_social, 'nome_instituicao', coalesce(p.razao_social, p.nome_fantasia), 'cnpj', p.cnpj,
      'endereco', coalesce(p.endereco, nullif(concat_ws('/', p.cidade, p.uf), '')), 'natureza_juridica', p.natureza_juridica,
      'perfil', p.perfil_institucional, 'carteira_icp', p.carteira_icp::text, 'categoria_prateleira', v_cat,
      'responsavel_parceiro', v_resp, 'responsavel_instituicao', v_resp)),
    'quadro', case when q.id is null then null else jsonb_build_object('id', q.id, 'versao', q.versao, 'dados', q.dados, 'em', q.created_at) end,
    'falta_wise', to_jsonb(public._contrato_falta_wise(v_tipo, d)),
    'aceite', case when a.id is null then null else jsonb_build_object(
      'id', a.id, 'nome', a.nome, 'email', a.email, 'aceito_em', a.aceito_em, 'caminho_pdf', a.caminho_pdf, 'caminho_docx', a.caminho_docx, 'hash_pdf', a.hash_pdf,
      'dados', a.dados, 'tipo', a.tipo_contrato, 'frase', a.frase, 'ip', a.ip) end);
end $$;
revoke execute on function public.contrato_do_parceiro() from public, anon;
grant execute on function public.contrato_do_parceiro() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. O parceiro deixa os dados: atualiza a ficha e grava uma versão nova do Quadro
-- ---------------------------------------------------------------------------
create or replace function public.contrato_salvar_dados(p_dados jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_pid uuid := public.parceiro_atual(); p public.parceiros; v_tipo text; v_dados jsonb := '{}'; k text; v text;
  v_cnpj text; v_carteira int; d jsonb; v_q uuid; v_versao int; v_falta text[];
begin
  if v_pid is null then raise exception 'Só a empresa parceira assina o contrato.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = v_pid;
  if p.tipo_parceria not in ('comercial', 'institucional') then raise exception 'Esta empresa não assina contrato de parceria.' using errcode = 'P0001'; end if;
  if p.data_assinatura is not null or exists (select 1 from public.contratos_aceites where parceiro_id = v_pid) then
    raise exception 'O contrato já foi assinado. Para mudar algum dado, fale com a Wise.' using errcode = 'P0001';
  end if;
  v_tipo := case when p.tipo_parceria = 'institucional' then 'institucional' else 'comercial' end;
  -- Só os campos do parceiro, como texto, sem espaços sobrando
  foreach k in array public._contrato_campos_parceiro(v_tipo) loop
    v := left(btrim(regexp_replace(coalesce(p_dados->>k, ''), '[\r\t]+', ' ', 'g')), case when k in ('exigencias_solucao', 'contrapartidas_instituicao') then 2000 else 300 end);
    if v <> '' then v_dados := v_dados || jsonb_build_object(k, v); end if;
  end loop;
  v_cnpj := public.somente_digitos(v_dados->>'cnpj');
  v_falta := public._contrato_falta_parceiro(v_tipo, v_dados);
  if cardinality(v_falta) > 0 then
    raise exception 'Preencha: %.', array_to_string(v_falta, ', ') using errcode = 'P0001';
  end if;
  if length(coalesce(v_cnpj, '')) <> 14 then raise exception 'CNPJ inválido: confira os 14 números.' using errcode = 'P0001'; end if;
  if v_tipo = 'comercial' then
    if v_dados->>'carteira_icp' !~ '^\d{1,6}$' then raise exception 'Informe quantos clientes da sua carteira estão no perfil, em número.' using errcode = 'P0001'; end if;
    v_carteira := (v_dados->>'carteira_icp')::int;
    if v_dados->>'comissao_modo' not in ('instrumento', 'percentual') then raise exception 'Escolha como a sua empresa paga a comissão à Wise.' using errcode = 'P0001'; end if;
    if v_dados->>'comissao_modo' = 'percentual' and v_dados->>'comissao_parceiro_percentual' !~ '^\d{1,2}([.,]\d{1,2})?$' then
      raise exception 'Informe o percentual da comissão em número (ex.: 10).' using errcode = 'P0001';
    end if;
  else
    if v_dados->>'natureza_juridica' not in ('privada', 'publica', 'paraestatal') then raise exception 'Escolha a natureza jurídica.' using errcode = 'P0001'; end if;
    if v_dados->>'perfil' not in ('ecossistema', 'convocador', 'viveiro', 'vitrine') then raise exception 'Escolha o perfil da instituição.' using errcode = 'P0001'; end if;
    if v_dados->>'empresas_convocadas_icp' !~ '^\d{1,6}$' then raise exception 'Informe a estimativa de empresas em número.' using errcode = 'P0001'; end if;
    if v_dados->>'instrumento_modo' not in ('sem', 'com') then raise exception 'Diga se a instituição tem instrumento próprio.' using errcode = 'P0001'; end if;
  end if;
  -- A ficha passa a ter os dados da empresa (e a carteira, que define o nível de entrada antes da assinatura)
  update public.parceiros
     set razao_social = coalesce(v_dados->>'razao_social', v_dados->>'nome_instituicao', razao_social),
         cnpj = v_cnpj, endereco = coalesce(v_dados->>'endereco', endereco),
         carteira_icp = case when v_tipo = 'comercial' then v_carteira else carteira_icp end,
         natureza_juridica = case when v_tipo = 'institucional' then coalesce(v_dados->>'natureza_juridica', natureza_juridica) else natureza_juridica end,
         perfil_institucional = case when v_tipo = 'institucional' then coalesce(v_dados->>'perfil', perfil_institucional) else perfil_institucional end
   where id = v_pid;
  d := public._contrato_montar(v_pid, v_tipo, v_dados);
  if v_tipo = 'comercial' and coalesce(d->>'categoria_prateleira', '') = '' then
    raise exception 'Informe a categoria da sua empresa na Comunidade (ex.: ERP, CRM).' using errcode = 'P0001';
  end if;
  select coalesce(max(versao), 0) + 1 into v_versao from public.quadros_identificacao where parceiro_id = v_pid;
  insert into public.quadros_identificacao (parceiro_id, tipo_contrato, dados, versao, created_by)
  values (v_pid, v_tipo, d, v_versao, auth.uid()) returning id into v_q;
  -- Falta a parte da Wise: o responsável fica sabendo para completar
  if cardinality(public._contrato_falta_wise(v_tipo, d)) > 0 then
    perform public.notificar_responsavel(v_pid, 'contrato_dados', format('%s deixou os dados do contrato', p.nome_fantasia),
      format('Para o contrato aparecer para a empresa assinar, complete no Quadro de Identificação: %s.', array_to_string(public._contrato_falta_wise(v_tipo, d), ', ')),
      '/app/parceiros/' || v_pid || '?aba=contrato');
  end if;
  return jsonb_build_object('quadro_id', v_q, 'tipo', v_tipo, 'dados', d, 'falta_wise', to_jsonb(public._contrato_falta_wise(v_tipo, d)));
end $$;
revoke execute on function public.contrato_salvar_dados(jsonb) from public, anon;
grant execute on function public.contrato_salvar_dados(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Li e concordo: o aceite eletrônico
-- ---------------------------------------------------------------------------
create or replace function public.contrato_aceitar(p_quadro uuid, p_caminho_pdf text, p_hash text, p_modelo text, p_frase text,
                                                   p_caminho_docx text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_pid uuid := public.parceiro_atual(); q public.quadros_identificacao; eu public.perfis; v_id uuid; v_h jsonb; p public.parceiros;
begin
  if v_pid is null then raise exception 'Só a empresa parceira assina o contrato.' using errcode = '42501'; end if;
  if p_frase is distinct from 'Li e concordo com os termos do contrato' then
    raise exception 'Marque "Li e concordo com os termos do contrato" para assinar.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.contratos_aceites where parceiro_id = v_pid)
     or exists (select 1 from public.parceiros where id = v_pid and data_assinatura is not null) then
    raise exception 'O contrato já foi assinado.' using errcode = 'P0001';
  end if;
  select * into q from public.quadros_identificacao where id = p_quadro and parceiro_id = v_pid;
  if q.id is null then raise exception 'Contrato não encontrado. Recarregue a página.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.quadros_identificacao where parceiro_id = v_pid and versao > q.versao) then
    raise exception 'Os dados do contrato mudaram. Recarregue a página e leia o contrato de novo.' using errcode = 'P0001';
  end if;
  if cardinality(public._contrato_falta_wise(q.tipo_contrato, q.dados)) > 0 then
    raise exception 'A Wise ainda está completando a parte dela do contrato.' using errcode = 'P0001';
  end if;
  if p_caminho_pdf !~ ('^' || v_pid::text || '/contratos/aceite-[0-9a-f-]{36}\.pdf$') then
    raise exception 'Arquivo do contrato inválido.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'documentos' and name = p_caminho_pdf) then
    raise exception 'O PDF do contrato não foi gravado. Tente de novo.' using errcode = 'P0001';
  end if;
  -- O Word é opcional; quando vem, é o par do PDF e precisa estar gravado
  if p_caminho_docx is not null and (p_caminho_docx <> regexp_replace(p_caminho_pdf, '\.pdf$', '.docx')
     or not exists (select 1 from storage.objects where bucket_id = 'documentos' and name = p_caminho_docx)) then
    p_caminho_docx := null;
  end if;
  select * into eu from public.perfis where id = auth.uid();
  v_h := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}');
  insert into public.contratos_aceites (parceiro_id, perfil_id, nome, email, quadro_id, tipo_contrato, modelo, dados, caminho_pdf,
                                        caminho_docx, hash_pdf, frase, ip, navegador)
  values (v_pid, eu.id, eu.nome, eu.email, q.id, q.tipo_contrato, left(coalesce(p_modelo, 'portal-' || q.tipo_contrato), 120), q.dados,
          p_caminho_pdf, p_caminho_docx, lower(p_hash), p_frase,
          nullif(left(btrim(split_part(coalesce(v_h->>'x-forwarded-for', v_h->>'x-real-ip', ''), ',', 1)), 60), ''), left(v_h->>'user-agent', 300))
  returning id into v_id;
  -- O contrato fica nos documentos da empresa, visível para ela
  insert into public.documentos (parceiro_id, tipo, nome, versao, caminho, visivel_parceiro)
  values (v_pid, 'contrato_assinado', 'Contrato aceito no portal',
          (select coalesce(max(versao), 0) + 1 from public.documentos where parceiro_id = v_pid and tipo = 'contrato_assinado'),
          p_caminho_pdf, true);
  insert into public.aprovacoes (parceiro_id, tipo, aprovado_por, observacao)
  values (v_pid, 'aceite_eletronico', null, format('Contrato %s aceito no portal por %s (%s).', q.tipo_contrato, eu.nome, eu.email));
  -- Assinado: data de assinatura e onboarding (as tarefas do nível nascem com a etapa)
  select * into p from public.parceiros where id = v_pid;
  update public.parceiros set data_assinatura = public.hoje() where id = v_pid;
  if p.etapa not in ('onboarding', 'parceria_ativa') then
    update public.parceiros set etapa = 'fechamento' where id = v_pid and etapa <> 'fechamento';
    update public.parceiros set etapa = 'onboarding' where id = v_pid;
  end if;
  perform public.notificar_responsavel(v_pid, 'contrato_aceito', format('%s assinou o contrato', p.nome_fantasia),
    format('%s aceitou o contrato %s no portal. O onboarding começou.', eu.nome, q.tipo_contrato),
    '/app/parceiros/' || v_pid || '?aba=contrato');
  return v_id;
end $$;
revoke execute on function public.contrato_aceitar(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.contrato_aceitar(uuid, text, text, text, text, text) to authenticated;
