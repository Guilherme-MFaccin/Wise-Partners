-- Cliente do parceiro (13/12/2026): a empresa que um parceiro indicou para a Wise e que está no diagnóstico gratuito
-- (Leads Wise) ganha conta própria no portal. Ela acompanha em que passo está, manda pelo portal os dados que a Wise pediu
-- (texto e arquivos), vê o plano de ação quando a Wise publica e estuda a Formação.
--
-- 1. Tipo de acesso "cliente_parceiro" (Ver como e lista de contas)
-- 2. Dados pedidos: a lista de cada lead, com resposta, arquivos e conferência da Wise
-- 3. Arquivos num bucket privado, uma pasta por lead
-- 4. Funções do cliente (enviar, não tenho) e da Wise (lista padrão, conferir, empresa do lead, contas do cliente)
-- 5. A jornada do cliente (minha_jornada) e o acesso da área (acesso_comunidade com "jornada")
-- 6. A lista padrão entra sozinha quando o lead chega em Coleta de dados

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Tipo de acesso
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.tipo_acesso(p public.perfis) returns text
language sql stable security definer set search_path = public as $$
  select case
    when p.papel in ('admin', 'parcerias') then 'gestao'
    when p.papel = 'financeiro' or p.is_financeiro then 'financeiro'
    when p.papel <> 'parceiro' then 'time'
    when x.tipo_parceria = 'cliente' and x.parceiro_origem_id is not null and not coalesce(x.cliente_grupo, false) then 'cliente_parceiro'
    when x.tipo_parceria = 'cliente' then 'empresa'
    else 'parceiro' end
  from (select 1) _ left join public.parceiros x on x.id = p.parceiro_id
$$;
revoke execute on function public.tipo_acesso(public.perfis) from public, anon;

create or replace function public.contas_para_ver_como()
returns table (perfil_id uuid, nome text, email text, papel text, responsavel boolean, ativo boolean, parceiro_id uuid, empresa text,
               tipo text, detalhe text, ultimo_acesso timestamptz, ultima_visualizacao timestamptz, demonstracao boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.email, p.papel, p.is_responsavel_parceiro, p.ativo, p.parceiro_id, x.nome_fantasia,
         public.tipo_acesso(p),
         case
           when x.tipo_parceria = 'cliente' and x.cliente_grupo then 'Cliente do Grupo Tríade'
           when x.tipo_parceria = 'cliente' and o.id is not null then 'Indicada por ' || o.nome_fantasia
           when x.tipo_parceria = 'cliente' then null
           when p.papel = 'parceiro' and x.data_assinatura is null then 'Em entrada'
           when p.papel = 'parceiro' then case x.nivel when 'A' then 'Elite' when 'B' then 'Premium' else 'Select' end
         end,
         u.last_sign_in_at,
         (select max(h.created_at) from public.historico h where h.tabela = 'perfis' and h.registro_id = p.id and h.campo = 'ver como'),
         p.demonstracao
    from public.perfis p
    left join public.parceiros x on x.id = p.parceiro_id
    left join public.parceiros o on o.id = x.parceiro_origem_id
    left join auth.users u on u.id = p.id
   where public.is_parcerias() and p.papel not in ('admin', 'parcerias')
   order by public.tipo_acesso(p), p.demonstracao, x.nome_fantasia nulls first, p.nome
$$;
revoke execute on function public.contas_para_ver_como() from public, anon;
grant execute on function public.contas_para_ver_como() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Dados pedidos
-- ---------------------------------------------------------------------------------------------------------------
create table public.dados_pedidos (
  id uuid primary key default gen_random_uuid(),
  indicacao_id uuid not null references public.indicacoes(id) on delete cascade,
  ordem int not null default 0,
  grupo text check (grupo is null or (length(btrim(grupo)) between 1 and 80 and grupo !~ ('[' || chr(8212) || chr(8211) || ']'))),
  chave text,
  titulo text not null check (length(btrim(titulo)) between 1 and 300 and titulo !~ ('[' || chr(8212) || chr(8211) || ']')),
  ajuda text check (ajuda is null or (length(ajuda) <= 1000 and ajuda !~ ('[' || chr(8212) || chr(8211) || ']'))),
  essencial boolean not null default false,
  status text not null default 'pendente' check (status in ('pendente', 'enviado', 'recebido', 'ajustar', 'nao_tem')),
  resposta text check (resposta is null or (length(resposta) <= 10000 and resposta !~ ('[' || chr(8212) || chr(8211) || ']'))),
  arquivos jsonb not null default '[]'::jsonb check (jsonb_typeof(arquivos) = 'array' and jsonb_array_length(arquivos) <= 20),
  comentario_wise text check (comentario_wise is null or (length(comentario_wise) <= 2000 and comentario_wise !~ ('[' || chr(8212) || chr(8211) || ']'))),
  enviado_em timestamptz,
  enviado_por uuid references public.perfis(id) on delete set null,
  conferido_em timestamptz,
  conferido_por uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.dados_pedidos is 'Dados que a Wise pediu à empresa no diagnóstico. A empresa responde pelo portal (texto e arquivos no bucket dados-clientes, pasta do lead); a Wise confere. arquivos = [{caminho, nome, tamanho, mime}].';
create index on public.dados_pedidos (indicacao_id, ordem);
create unique index dados_pedidos_chave on public.dados_pedidos (indicacao_id, chave) where chave is not null;
create trigger t_upd before update on public.dados_pedidos for each row execute function public.set_updated_at();

-- A empresa do usuário é a do lead?
create or replace function public._empresa_do_lead_e_minha(p_indicacao uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.indicacoes i where i.id = p_indicacao and i.empresa_id is not null and i.empresa_id = public.parceiro_atual())
$$;
revoke execute on function public._empresa_do_lead_e_minha(uuid) from public, anon;
grant execute on function public._empresa_do_lead_e_minha(uuid) to authenticated;

alter table public.dados_pedidos enable row level security;
create policy dp_ler on public.dados_pedidos for select to authenticated
  using (public.is_interno() or public._empresa_do_lead_e_minha(indicacao_id));
create policy dp_wise on public.dados_pedidos for all to authenticated
  using (public.is_interno()) with check (public.is_interno());
grant select, insert, update, delete on public.dados_pedidos to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Arquivos: bucket privado, pasta = id do lead
-- ---------------------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('dados-clientes', 'dados-clientes', false) on conflict (id) do nothing;

create or replace function public._pode_pasta_dados(p_nome text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.indicacoes i
                  where i.id::text = split_part(p_nome, '/', 1)
                    and (public.is_interno() or (i.empresa_id is not null and i.empresa_id = public.parceiro_atual())))
$$;
revoke execute on function public._pode_pasta_dados(text) from public, anon;
grant execute on function public._pode_pasta_dados(text) to authenticated;

create policy st_dados_ler on storage.objects for select to authenticated
  using (bucket_id = 'dados-clientes' and public._pode_pasta_dados(name));
create policy st_dados_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'dados-clientes' and public._pode_pasta_dados(name));
create policy st_dados_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'dados-clientes' and public._pode_pasta_dados(name));

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Funções
-- ---------------------------------------------------------------------------------------------------------------
-- Lista padrão: o bloco "dados" do roteiro ativo do diagnóstico (sem negrito de Markdown). Só cria se o lead não tem lista.
create or replace function public._dados_pedidos_padrao(p_indicacao uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v int := 0;
begin
  if exists (select 1 from public.dados_pedidos where indicacao_id = p_indicacao) then return 0; end if;
  insert into public.dados_pedidos (indicacao_id, ordem, grupo, chave, titulo, ajuda, essencial)
  select p_indicacao, row_number() over (order by b.o, p.o)::int, nullif(btrim(regexp_replace(b.v ->> 'titulo', '\*', '', 'g')), ''),
         p.v ->> 'id', btrim(regexp_replace(p.v ->> 'texto', '\*', '', 'g')),
         nullif(btrim(p.v ->> 'ajuda'), ''), coalesce((p.v ->> 'essencial')::boolean, false)
    from public.roteiros_diagnostico r
    cross join lateral jsonb_array_elements(r.conteudo -> 'blocos') with ordinality b(v, o)
    cross join lateral jsonb_array_elements(coalesce(b.v -> 'perguntas', '[]'::jsonb)) with ordinality p(v, o)
   where r.ativo and b.v ->> 'tipo' = 'dados' and coalesce(btrim(p.v ->> 'texto'), '') <> '';
  get diagnostics v = row_count;
  return v;
end $$;
revoke execute on function public._dados_pedidos_padrao(uuid) from public, anon, authenticated;

create or replace function public.dados_pedidos_padrao(p_indicacao uuid) returns int
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_interno() then raise exception 'Só a equipe da Wise monta a lista de dados.' using errcode = '42501'; end if;
  return public._dados_pedidos_padrao(p_indicacao);
end $$;
revoke execute on function public.dados_pedidos_padrao(uuid) from public, anon;
grant execute on function public.dados_pedidos_padrao(uuid) to authenticated;

-- Lista vale arquivos? Só caminhos dentro da pasta do lead, no máximo 20
create or replace function public._arquivos_validos(p_indicacao uuid, p jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare a jsonb; saida jsonb := '[]'::jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'array' then return '[]'::jsonb; end if;
  if jsonb_array_length(p) > 20 then raise exception 'Mande no máximo 20 arquivos por item.' using errcode = 'P0001'; end if;
  for a in select * from jsonb_array_elements(p) loop
    if coalesce(a ->> 'caminho', '') not like p_indicacao::text || '/%' or a ->> 'caminho' like '%..%' then
      raise exception 'Arquivo fora da pasta do diagnóstico.' using errcode = 'P0001';
    end if;
    saida := saida || jsonb_build_array(jsonb_build_object('caminho', a ->> 'caminho', 'nome', left(coalesce(a ->> 'nome', 'arquivo'), 200),
                                                           'tamanho', (a ->> 'tamanho')::bigint, 'mime', left(a ->> 'mime', 120)));
  end loop;
  return saida;
end $$;

-- Avisa quem cuida do lead (sem e-mail, o sino basta) e registra na linha do tempo
create or replace function public._dados_avisar_wise(d public.dados_pedidos, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare i public.indicacoes; v_cli text; v_faltam int;
begin
  select * into i from public.indicacoes where id = d.indicacao_id;
  select coalesce(p.nome_fantasia, c.razao_social, 'O cliente') into v_cli
    from public.indicacoes x left join public.parceiros p on p.id = x.empresa_id left join public.clientes c on c.id = x.cliente_id where x.id = i.id;
  insert into public.oportunidade_historico (indicacao_id, tipo, titulo, resumo, anexos)
  values (i.id, 'documento', left(format('%s pelo portal: %s', p_texto, d.titulo), 200),
          nullif(left(coalesce(d.resposta, ''), 20000), ''), '[]'::jsonb);
  if i.responsavel_id is not null then
    perform public.notificar(i.responsavel_id, 'dado_enviado', format('%s mandou dados pelo portal', v_cli),
      format('%s: %s.', p_texto, d.titulo), '/app/oportunidades/o/' || i.id || '?aba=cliente', jsonb_build_object('dado_id', d.id), false);
  end if;
  select count(*) into v_faltam from public.dados_pedidos where indicacao_id = i.id and status in ('pendente', 'ajustar');
  if v_faltam = 0 and i.responsavel_id is not null then
    perform public.notificar(i.responsavel_id, 'dados_completos', format('%s respondeu todos os dados', v_cli),
      'Confira o que chegou e, com tudo certo, mude o lead para Plano de ação.', '/app/oportunidades/o/' || i.id || '?aba=cliente', '{}'::jsonb, false);
  end if;
end $$;
revoke execute on function public._dados_avisar_wise(public.dados_pedidos, text) from public, anon, authenticated;

-- O cliente manda um item: texto, arquivos ou os dois
create or replace function public.dado_enviar(p_id uuid, p_resposta text, p_arquivos jsonb default '[]'::jsonb) returns public.dados_pedidos
language plpgsql security definer set search_path = public as $$
declare d public.dados_pedidos; v_arq jsonb; v_txt text := nullif(btrim(coalesce(p_resposta, '')), '');
begin
  select * into d from public.dados_pedidos where id = p_id;
  if not found or not (public.is_interno() or public._empresa_do_lead_e_minha(d.indicacao_id)) then
    raise exception 'Item não encontrado.' using errcode = '42501';
  end if;
  if d.status = 'recebido' then raise exception 'A Wise já conferiu este item. Se precisar mudar algo, fale no grupo.' using errcode = 'P0001'; end if;
  v_arq := public._arquivos_validos(d.indicacao_id, p_arquivos);
  if v_txt is null and jsonb_array_length(v_arq) = 0 then
    raise exception 'Escreva a resposta ou anexe um arquivo.' using errcode = 'P0001';
  end if;
  if v_txt ~ ('[' || chr(8212) || chr(8211) || ']') then v_txt := regexp_replace(v_txt, '[' || chr(8212) || chr(8211) || ']', ',', 'g'); end if;
  update public.dados_pedidos set resposta = v_txt, arquivos = v_arq, status = 'enviado', enviado_em = now(), enviado_por = auth.uid()
   where id = p_id returning * into d;
  if not public.is_interno() then perform public._dados_avisar_wise(d, 'Enviou'); end if;
  return d;
end $$;
revoke execute on function public.dado_enviar(uuid, text, jsonb) from public, anon;
grant execute on function public.dado_enviar(uuid, text, jsonb) to authenticated;

-- O cliente diz que não tem o dado (com o motivo, para a Wise saber o que fazer)
create or replace function public.dado_nao_tenho(p_id uuid, p_motivo text) returns public.dados_pedidos
language plpgsql security definer set search_path = public as $$
declare d public.dados_pedidos; v_txt text := nullif(btrim(coalesce(p_motivo, '')), '');
begin
  select * into d from public.dados_pedidos where id = p_id;
  if not found or not (public.is_interno() or public._empresa_do_lead_e_minha(d.indicacao_id)) then
    raise exception 'Item não encontrado.' using errcode = '42501';
  end if;
  if d.status = 'recebido' then raise exception 'A Wise já conferiu este item. Se precisar mudar algo, fale no grupo.' using errcode = 'P0001'; end if;
  if v_txt is null then raise exception 'Conte em poucas palavras por que não tem, para a Wise achar outro caminho.' using errcode = 'P0001'; end if;
  v_txt := regexp_replace(v_txt, '[' || chr(8212) || chr(8211) || ']', ',', 'g');
  update public.dados_pedidos set resposta = v_txt, status = 'nao_tem', enviado_em = now(), enviado_por = auth.uid()
   where id = p_id returning * into d;
  if not public.is_interno() then perform public._dados_avisar_wise(d, 'Disse que não tem'); end if;
  return d;
end $$;
revoke execute on function public.dado_nao_tenho(uuid, text) from public, anon;
grant execute on function public.dado_nao_tenho(uuid, text) to authenticated;

-- A Wise confere: recebido, pedir ajuste (com o que falta) ou voltar a pendente
create or replace function public.dado_conferir(p_id uuid, p_status text, p_comentario text default null) returns public.dados_pedidos
language plpgsql security definer set search_path = public as $$
declare d public.dados_pedidos; i public.indicacoes; v_com text := nullif(btrim(coalesce(p_comentario, '')), '');
begin
  if not public.is_interno() then raise exception 'Só a equipe da Wise confere os dados.' using errcode = '42501'; end if;
  if p_status not in ('recebido', 'ajustar', 'pendente', 'nao_tem') then raise exception 'Situação inválida.' using errcode = 'P0001'; end if;
  if p_status = 'ajustar' and v_com is null then raise exception 'Diga o que falta, para a empresa saber o que ajustar.' using errcode = 'P0001'; end if;
  update public.dados_pedidos set status = p_status, comentario_wise = coalesce(v_com, case when p_status = 'recebido' then null else comentario_wise end),
         conferido_em = now(), conferido_por = auth.uid()
   where id = p_id returning * into d;
  if not found then raise exception 'Item não encontrado.' using errcode = 'P0001'; end if;
  select * into i from public.indicacoes where id = d.indicacao_id;
  if p_status = 'ajustar' and i.empresa_id is not null then
    perform public.notificar_parceiro(i.empresa_id, 'dado_ajustar', 'A Wise pediu um ajuste nos dados',
      format('%s: %s', d.titulo, v_com), '/parceiro/diagnostico', jsonb_build_object('dado_id', d.id));
  end if;
  return d;
end $$;
revoke execute on function public.dado_conferir(uuid, text, text) from public, anon;
grant execute on function public.dado_conferir(uuid, text, text) to authenticated;

-- Empresa do lead (cria a empresa cliente se ainda não existe) e as contas dela, para a Wise dar acesso ao portal
create or replace function public.empresa_do_lead(p_indicacao uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare i public.indicacoes;
begin
  if not public.is_interno() then raise exception 'Só a equipe da Wise cria o acesso do cliente.' using errcode = '42501'; end if;
  select * into i from public.indicacoes where id = p_indicacao;
  if not found or i.sentido <> 'parceiro_para_grupo' then raise exception 'Lead não encontrado.' using errcode = 'P0001'; end if;
  return public._empresa_do_lead(p_indicacao);
end $$;
revoke execute on function public.empresa_do_lead(uuid) from public, anon;
grant execute on function public.empresa_do_lead(uuid) to authenticated;

create or replace function public.acesso_cliente_do_lead(p_indicacao uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_interno() then null else (
    select jsonb_build_object(
      'empresa_id', i.empresa_id,
      'empresa', p.nome_fantasia,
      'contas', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'nome', u.nome, 'email', u.email, 'ativo', u.ativo,
                                                              'ultimo_acesso', au.last_sign_in_at,
                                                              'senha_provisoria', coalesce((au.raw_user_meta_data ->> 'senha_provisoria')::boolean, false))
                                           order by u.nome)
                            from public.perfis u join auth.users au on au.id = u.id where u.parceiro_id = i.empresa_id), '[]'::jsonb),
      'convites', coalesce((select jsonb_agg(jsonb_build_object('email', c.email, 'criado_em', c.created_at) order by c.created_at)
                              from public.convites c where c.parceiro_id = i.empresa_id
                                and not exists (select 1 from public.perfis u where lower(u.email) = lower(c.email))), '[]'::jsonb))
      from public.indicacoes i left join public.parceiros p on p.id = i.empresa_id
     where i.id = p_indicacao) end
$$;
revoke execute on function public.acesso_cliente_do_lead(uuid) from public, anon;
grant execute on function public.acesso_cliente_do_lead(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Jornada do cliente e acesso da área
-- ---------------------------------------------------------------------------------------------------------------
-- Passos que a empresa vê: 1 Diagnóstico, 2 Envio dos dados, 3 Plano de ação, 4 Apresentação e próximos passos.
create or replace function public.minha_jornada() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select public.parceiro_atual() id),
  l as (select i.* from public.indicacoes i, eu where i.empresa_id = eu.id and i.sentido = 'parceiro_para_grupo'
         order by (i.etapa <> 'perdida') desc, i.created_at desc limit 1)
  select jsonb_build_object(
    'indicacao_id', l.id,
    'passo', case l.etapa when 'nova' then 1 when 'em_contato' then 1 when 'reuniao' then 1 when 'dados' then 2 when 'plano' then 3
                          when 'perdida' then null else 4 end,
    'situacao', case l.etapa when 'nova' then 'agendar' when 'em_contato' then 'agendar' when 'nutricao' then 'pausa'
                             when 'perdida' then 'encerrado' when 'fechada' then 'cliente' else 'andamento' end,
    'data_reuniao', l.data_reuniao, 'dados_ate', l.dados_ate, 'devolutiva_em', l.devolutiva_em,
    'consultor', (select jsonb_build_object('nome', r.nome, 'email', r.email) from public.perfis r where r.id = l.responsavel_id),
    'parceiro', (select jsonb_build_object('nome', o.nome_fantasia, 'logo_caminho', o.logo_caminho) from public.parceiros o where o.id = l.parceiro_id),
    'grupo', (select jsonb_build_object('nome', g.nome, 'convite', g.convite) from public.whatsapp_grupos g
               where g.indicacao_id = l.id and g.ativo and g.tipo = 'grupo' order by g.ativado_em desc nulls last limit 1),
    'dados', (select jsonb_build_object('total', count(*), 'pendentes', count(*) filter (where status = 'pendente'),
                                        'ajustar', count(*) filter (where status = 'ajustar'),
                                        'enviados', count(*) filter (where status in ('enviado', 'nao_tem')),
                                        'recebidos', count(*) filter (where status = 'recebido'))
                from public.dados_pedidos d where d.indicacao_id = l.id),
    'plano_publicado', exists (select 1 from public.planos_empresa pl, eu where pl.parceiro_id = eu.id and pl.situacao = 'publicado'))
  from l
$$;
revoke execute on function public.minha_jornada() from public, anon;
grant execute on function public.minha_jornada() to authenticated;

create or replace function public.acesso_comunidade() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when p.id is null then jsonb_build_object('empresa', false) else jsonb_build_object(
    'empresa', true,
    'parceiro_programa', p.tipo_parceria <> 'cliente',
    'cliente_grupo', p.cliente_grupo,
    'cliente_hub', p.tipo_parceria = 'cliente' and p.parceiro_origem_id is not null,
    'jornada', p.tipo_parceria = 'cliente' and exists (select 1 from public.indicacoes i where i.empresa_id = p.id and i.sentido = 'parceiro_para_grupo'),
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

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Lista padrão ao chegar em Coleta de dados
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.trg_lead_dados_pedidos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.sentido = 'parceiro_para_grupo' and new.etapa = 'dados' and (tg_op = 'INSERT' or old.etapa is distinct from 'dados') then
    perform public._dados_pedidos_padrao(new.id);
  end if;
  return null;
end $$;
drop trigger if exists t_lead_dados_pedidos on public.indicacoes;
create trigger t_lead_dados_pedidos after insert or update of etapa on public.indicacoes
for each row execute function public.trg_lead_dados_pedidos();

-- Leads que já estão em Coleta de dados recebem a lista agora
select public._dados_pedidos_padrao(id) from public.indicacoes where sentido = 'parceiro_para_grupo' and etapa = 'dados';
