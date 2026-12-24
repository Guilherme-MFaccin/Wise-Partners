-- Migração 95 (26/12/2026): termo com os dados da empresa e quanto a Wise ganha; prova obrigatória com aulas opcionais; página da
-- empresa na Comunidade como landing page de ordem fixa, editada no lugar; contas da empresa, com uma
-- administradora, e confirmação de telefone e de e-mail.

-- 1. Prova obrigatória, aulas opcionais
alter table public.trilhas add column if not exists aulas_opcionais boolean not null default false;
comment on column public.trilhas.aulas_opcionais is 'A prova abre sem as aulas feitas: elas são um apoio (26/12/2026)';
alter table public.trilha_modulos add column if not exists duracao_seg int check (duracao_seg between 1 and 36000);
comment on column public.trilha_modulos.duracao_seg is 'Duração do vídeo, em segundos';
update public.trilhas set aulas_opcionais = true where chave = 'como_vender';
update public.trilha_modulos m set duracao_seg = v.s
  from (values ('8YAQWHJV1cE', 139), ('MT-Wq17Lg5w', 139), ('qqyV8DsHSzw', 224), ('tGJSx8pM-LU', 146), ('49q53qVDSzg', 220), ('y6vnQndLWlY', 308)) v(id, s)
 where position(v.id in coalesce(m.link, '')) > 0;

update public.trilha_modulos set texto = replace(texto, 'O Select vem com três passos: aceitar os termos de serviço, concluir este curso e passar na prova final.',
  'O Select vem com dois passos: aceitar os termos de serviço e passar na prova final. As aulas ajudam na prova, e você assiste às que quiser.')
 where texto like '%concluir este curso e passar na prova final%';

create or replace function public.corrigir_teste(p_trilha uuid, p_respostas jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t public.trilhas;
  v_perfil public.perfis;
  v_total int;
  v_certas int;
  v_nota numeric;
  v_aprovado boolean;
  v_ultima record;
  v_horas int := public.config_int('nova_tentativa_horas', 24);
  v_cert public.certificados;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo and papel = 'parceiro';
  if v_perfil.id is null or not public.parceiro_assinado(v_perfil.parceiro_id) then
    raise exception 'Capacitação disponível para parceiros com contrato assinado.' using errcode = '42501';
  end if;
  select * into t from public.trilhas where id = p_trilha and publicada;
  if t.id is null then raise exception 'Trilha não encontrada.' using errcode = 'P0001'; end if;
  if not t.aulas_opcionais and exists (select 1 from public.trilha_modulos m where m.trilha_id = t.id
             and not exists (select 1 from public.trilha_progresso g where g.modulo_id = m.id and g.perfil_id = v_perfil.id)) then
    raise exception 'Conclua todos os módulos antes do teste.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.certificados where perfil_id = v_perfil.id and trilha_id = t.id and versao = t.versao) then
    raise exception 'Você já tem o certificado desta trilha.' using errcode = 'P0001';
  end if;
  select * into v_ultima from public.trilha_tentativas
   where perfil_id = v_perfil.id and trilha_id = t.id and not aprovado order by created_at desc limit 1;
  if v_ultima.id is not null and v_ultima.created_at > now() - make_interval(hours => v_horas) then
    raise exception 'Você poderá refazer o teste a partir de %.',
      to_char((v_ultima.created_at + make_interval(hours => v_horas)) at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI')
      using errcode = 'P0001';
  end if;

  select count(*), count(*) filter (where (p_respostas ->> q.id::text)::int = g.correta)
    into v_total, v_certas
  from public.trilha_perguntas q join public.trilha_gabarito g on g.pergunta_id = q.id
  where q.trilha_id = t.id;
  if v_total = 0 then raise exception 'Esta trilha ainda não tem teste.' using errcode = 'P0001'; end if;
  v_nota := round(v_certas::numeric / v_total * 100, 2);
  v_aprovado := v_nota >= t.nota_minima;
  insert into public.trilha_tentativas (perfil_id, parceiro_id, trilha_id, versao, respostas, nota, aprovado)
  values (v_perfil.id, v_perfil.parceiro_id, t.id, t.versao, p_respostas, v_nota, v_aprovado);

  if v_aprovado then
    insert into public.certificados (perfil_id, parceiro_id, trilha_id, versao, nome_pessoa, titulo_trilha)
    values (v_perfil.id, v_perfil.parceiro_id, t.id, t.versao, v_perfil.nome, t.titulo)
    on conflict (perfil_id, trilha_id) do update
      set versao = excluded.versao, emitido_em = now(), ativo = true, titulo_trilha = excluded.titulo_trilha
    returning * into v_cert;
    perform public.lancar_pontos(v_perfil.parceiro_id, 'pessoa_certificada', v_cert.id, public.hoje());
    perform public.verificar_subida_nivel(v_perfil.parceiro_id);
    perform public.notificar_responsavel(v_perfil.parceiro_id, 'certificado_emitido', 'Certificado emitido',
      format('%s passou na prova "%s".', v_perfil.nome, t.titulo), '/app/parceiros/' || v_perfil.parceiro_id);
  end if;
  return jsonb_build_object('nota', v_nota, 'aprovado', v_aprovado, 'acertos', v_certas, 'total', v_total,
    'nota_minima', t.nota_minima, 'certificado_id', v_cert.id);
end $function$;

create or replace function public.conferir_select(p_parceiro uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p public.parceiros;
begin
  select * into p from public.parceiros where id = p_parceiro for update;
  if p.id is null or p.tipo_parceria <> 'comercial' or p.select_desde is not null then return false; end if;
  if not public.parceiro_assinado(p.id) or public.pessoas_certificadas(p.id) < 1 then return false; end if;
  update public.parceiros set select_desde = now() where id = p.id;
  perform public._criar_link_cliente(p.id);
  perform public.garantir_link_indicacao(p.id);
  perform public.notificar_parceiro(p.id, 'select_liberado', 'Agora vocês são parceiros Select',
    'Termos aceitos e prova aprovada. O link de afiliado da sua empresa está liberado: copie em Indicar e mande para os seus clientes.',
    '/parceiro/indicar');
  perform public.notificar_responsavel(p.id, 'select_liberado', 'Novo parceiro Select',
    format('%s aceitou os termos e passou na prova. O link de afiliado foi liberado.', p.nome_fantasia),
    '/app/parceiros/' || p.id || '?aba=nivel');
  -- Um cliente pode ter feito a reunião antes da prova: confere o próximo nível na hora
  perform public.verificar_subida_nivel(p.id);
  return true;
end $function$;

create or replace function public.cumpre_nivel(p_parceiro uuid, p_nivel text, p_ref date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ref date := coalesce(p_ref, public.hoje());
  p public.parceiros;
  rq public.requisitos_nivel;
  g text;
  v_janela int;
  v_qual int;
  v_cli int;
  v_cert int;
  v_resp boolean;
  v_atraso int;
  v_acoes int;
  v_ok boolean;
  v_falta text[];
  v_grupos jsonb := '{}';
  v_todos boolean := true;
  v_res jsonb;
  v_n int;
begin
  select * into p from public.parceiros where id = p_parceiro;
  foreach g in array array['resultado', 'capacitacao', 'regras'] loop
    rq := public.requisito_vigente(p_nivel, g, v_ref);
    v_ok := true; v_falta := '{}';
    if rq.id is not null then
      if g = 'resultado' and (rq.regra ? 'reunioes_wise' or rq.regra ? 'contratos_wise' or rq.regra ? 'carteira_perfil') then
        v_res := public.resultado_nivel(p.id, v_ref);
        if rq.regra ? 'reunioes_wise' then
          v_n := (v_res->>'reunioes_wise')::int;
          if v_n < (rq.regra->>'reunioes_wise')::int then
            v_ok := false;
            v_falta := v_falta || 'Primeira reunião de um cliente indicado por você com a Wise'::text;
          end if;
        end if;
        if rq.regra ? 'contratos_wise' then
          v_n := (v_res->>'contratos_wise')::int;
          if v_n < (rq.regra->>'contratos_wise')::int then
            v_ok := false;
            v_falta := v_falta || format('%s clientes indicados com contrato fechado com a Wise (hoje: %s)', rq.regra->>'contratos_wise', v_n);
          end if;
        end if;
        if rq.regra ? 'carteira_perfil' then
          v_n := (v_res->>'carteira_perfil')::int;
          if coalesce(v_n, 0) < (rq.regra->>'carteira_perfil')::int then
            v_ok := false;
            v_falta := v_falta || case when v_n is null
              then format('Carteira com pelo menos %s empresas no perfil (ainda não informada)', rq.regra->>'carteira_perfil')
              else format('Carteira com pelo menos %s empresas no perfil (hoje: %s)', rq.regra->>'carteira_perfil', v_n) end;
          end if;
        end if;
      elsif g = 'resultado' and (rq.regra ? 'indicacoes_qualificadas' or rq.regra ? 'clientes_fechados') then
        v_janela := coalesce((rq.regra->>'janela_dias')::int, public.config_int('janela_resultado_dias', 180));
        select count(*) filter (where qualificada),
               count(*) filter (where etapa = 'fechada' and coalesce(icp_confirmado, aderente_icp, false) and data_fechamento >= v_ref - v_janela)
          into v_qual, v_cli
        from public.indicacoes where parceiro_id = p.id and sentido = 'parceiro_para_grupo' and data >= v_ref - v_janela;
        v_ok := v_qual >= coalesce((rq.regra->>'indicacoes_qualificadas')::int, 999999)
             or v_cli >= coalesce((rq.regra->>'clientes_fechados')::int, 999999);
        if not v_ok then
          v_falta := v_falta || format('%s indicações qualificadas ou %s cliente(s) fechado(s) no ICP em %s dias (hoje: %s e %s)',
            rq.regra->>'indicacoes_qualificadas', rq.regra->>'clientes_fechados', v_janela, v_qual, v_cli);
        end if;
      elsif g = 'capacitacao' then
        v_cert := public.pessoas_certificadas(p.id);
        v_resp := public.responsavel_certificado(p.id);
        if coalesce((rq.regra->>'responsavel_certificado')::boolean, false) and not v_resp then
          v_ok := false; v_falta := v_falta || 'Responsável certificado em "Como vender a Wise Makers"'::text;
        end if;
        -- Quem já era Select antes da regra de 23/12/2026 continua Select sem o certificado
        if v_cert < coalesce((rq.regra->>'pessoas_certificadas')::int, 0) and not (p_nivel = 'C' and p.select_desde is not null) then
          v_ok := false;
          v_falta := v_falta || case when p_nivel = 'C' then 'Passar na prova do curso Como vender a Wise Makers'
            else format('%s pessoas certificadas (hoje: %s)', rq.regra->>'pessoas_certificadas', v_cert) end;
        end if;
      elsif g = 'regras' then
        -- Regra nova: os termos de serviço aceitos (ou o contrato antigo assinado), sem perda da parceria
        if coalesce((rq.regra->>'termos')::boolean, false) and not public.parceiro_assinado(p.id) then
          v_ok := false; v_falta := v_falta || 'Aceitar os termos de serviço'::text;
        end if;
        if coalesce((rq.regra->>'contrato')::boolean, false) then
          if not public.parceiro_assinado(p.id) then v_ok := false; v_falta := v_falta || 'Contrato vigente'::text; end if;
          if not exists (select 1 from public.perfis where parceiro_id = p.id and is_responsavel_parceiro and ativo)
             and not exists (select 1 from public.parceiro_contatos where parceiro_id = p.id and 'responsavel_parceria' = any (papeis)) then
            v_ok := false; v_falta := v_falta || 'Responsável nomeado'::text;
          end if;
        end if;
        if rq.regra ? 'contrapartida_atraso_max_dias' then
          v_atraso := (rq.regra->>'contrapartida_atraso_max_dias')::int;
          if exists (select 1 from public.contrapartidas where parceiro_id = p.id and ativa and estado = 'atrasada'
                     and proxima_data < v_ref - v_atraso) then
            v_ok := false; v_falta := v_falta || format('Nenhuma contrapartida atrasada há mais de %s dias', v_atraso);
          end if;
        end if;
        if rq.regra ? 'acoes_comprovadas' then
          select count(*) into v_acoes from public.comprovacoes cp join public.contrapartidas c on c.id = cp.contrapartida_id
           where c.parceiro_id = p.id and cp.estado = 'validada'
             and cp.validada_em::date >= v_ref - coalesce((rq.regra->>'acoes_janela_dias')::int, 90)
             and c.periodicidade not in ('continua', 'na_assinatura');
          if v_acoes < (rq.regra->>'acoes_comprovadas')::int then
            v_ok := false; v_falta := v_falta || format('%s ação conjunta do lado do parceiro concluída e comprovada nos últimos %s dias',
              rq.regra->>'acoes_comprovadas', coalesce(rq.regra->>'acoes_janela_dias', '90'));
          end if;
        end if;
      end if;
    end if;
    v_todos := v_todos and v_ok;
    v_grupos := v_grupos || jsonb_build_object(g, jsonb_build_object('cumprido', v_ok, 'descricao', rq.descricao, 'faltante', to_jsonb(v_falta)));
  end loop;
  return jsonb_build_object('nivel', p_nivel, 'cumpre', v_todos, 'grupos', v_grupos);
end $function$;

create or replace function public.garantir_link_cliente(p_parceiro uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (public.is_parcerias() or p_parceiro = public.parceiro_atual()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if not (public.parceiro_assinado(p_parceiro) or exists (select 1 from public.parceiros where id = p_parceiro and cliente_grupo)) then
    raise exception 'O link é de parceiros com contrato e de clientes do Grupo Tríade.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.parceiros where id = p_parceiro and tipo_parceria = 'comercial' and select_desde is null and not cliente_grupo) then
    raise exception 'O link de afiliado é liberado no nível Select: passe na prova do curso Como vender a Wise Makers.' using errcode = 'P0001';
  end if;
  return public._criar_link_cliente(p_parceiro);
end $function$;

create or replace function public.regenerar_link_indicacao(p_parceiro uuid, p_empresas text[] DEFAULT NULL::text[])
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ant public.links_indicacao;
  v_token text;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if not public.parceiro_assinado(p_parceiro) then raise exception 'O link é exclusivo de parceiros com contrato assinado.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.parceiros where id = p_parceiro and tipo_parceria = 'comercial' and select_desde is null) then
    raise exception 'O link é liberado no nível Select: termos aceitos e prova aprovada.' using errcode = 'P0001';
  end if;
  select * into v_ant from public.links_indicacao where parceiro_id = p_parceiro and ativo;
  update public.links_indicacao set ativo = false, revogado_em = now() where parceiro_id = p_parceiro and ativo;
  v_token := public.gerar_token_rfp();
  insert into public.links_indicacao (parceiro_id, token, empresas)
  values (p_parceiro, v_token, coalesce(p_empresas, v_ant.empresas, '{wise}'));
  return v_token;
end $function$;

create or replace function public.trg_parceiros_select_desde()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if current_user in ('authenticated', 'anon')
     and new.select_desde is distinct from (case when tg_op = 'UPDATE' then old.select_desde end) then
    raise exception 'O nível Select sai sozinho com os termos aceitos e a prova aprovada.' using errcode = '42501';
  end if;
  return new;
end $function$;

create or replace function public.etapas_onboarding(p_parceiro uuid)
 RETURNS TABLE(ordem integer, chave text, titulo text, quem text, automatica boolean, feita boolean, feita_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_cnpj text;
  v_acesso timestamptz;
  v_termos timestamptz;
  v_curso timestamptz;
  v_prova timestamptz;
  v_cliente timestamptz;
  v_diag timestamptz;
begin
  if not (public.is_interno() or p_parceiro = public.parceiro_atual()) then return; end if;
  select public.somente_digitos(cnpj) into v_cnpj from public.parceiros where id = p_parceiro;
  select min(u.last_sign_in_at) into v_acesso from public.perfis pf join auth.users u on u.id = pf.id
   where pf.parceiro_id = p_parceiro and u.last_sign_in_at is not null
     and coalesce(u.raw_user_meta_data->>'senha_provisoria', 'false') <> 'true';
  select coalesce((select min(a.aceito_em) from public.termos_aceites a where a.parceiro_id = p_parceiro), data_assinatura::timestamptz)
    into v_termos from public.parceiros where id = p_parceiro and data_assinatura is not null;
  select min(c.emitido_em) into v_prova from public.certificados c join public.trilhas t on t.id = c.trilha_id
   where c.parceiro_id = p_parceiro and t.chave = 'como_vender' and c.ativo;
  -- Curso: a primeira pessoa da empresa que concluiu todas as aulas
  select min(x.fim) into v_curso from (
    select max(g.concluido_em) fim from public.trilha_progresso g
      join public.trilha_modulos m on m.id = g.modulo_id join public.trilhas t on t.id = m.trilha_id and t.chave = 'como_vender'
      join public.perfis pf on pf.id = g.perfil_id and pf.parceiro_id = p_parceiro
     group by g.perfil_id, t.id having count(*) >= (select count(*) from public.trilha_modulos m2 where m2.trilha_id = t.id)) x;
  v_curso := coalesce(v_curso, v_prova);
  select min(c.created_at) into v_cliente from public.cadastros_cliente c
   where c.parceiro_id = p_parceiro and c.status <> 'descartado' and public.somente_digitos(c.cnpj) is distinct from v_cnpj;
  select min(coalesce(c.plano_enviado_em, c.diagnostico_em)) into v_diag from public.cadastros_cliente c
   where c.parceiro_id = p_parceiro and (c.status = 'diagnostico_feito' or c.diagnostico_em is not null)
     and public.somente_digitos(c.cnpj) is distinct from v_cnpj;
  return query
    select 1, 'acesso', 'Entrar no portal e criar a sua senha', 'parceiro', true, v_acesso is not null, v_acesso
    union all
    select 2, 'termos', 'Aceitar os termos de serviço', 'parceiro', true, v_termos is not null, v_termos
    union all
    select 3, 'minicurso', 'Assistir às aulas de Como vender a Wise Makers (ajudam na prova)', 'parceiro', true, v_curso is not null, v_curso
    union all
    select 4, 'prova', 'Passar na prova, que libera o Select e o link', 'parceiro', true, v_prova is not null, v_prova
    union all
    select 5, 'anuncio', 'Publicar o anúncio da parceria e marcar aqui', 'parceiro', false,
           exists (select 1 from public.marcas_onboarding m where m.parceiro_id = p_parceiro and m.etapa = 'anuncio'),
           (select m.marcado_em from public.marcas_onboarding m where m.parceiro_id = p_parceiro and m.etapa = 'anuncio')
    union all
    select 6, 'link_enviado', 'Mandar o seu link para a sua base e marcar aqui', 'parceiro', false,
           exists (select 1 from public.marcas_onboarding m where m.parceiro_id = p_parceiro and m.etapa = 'link_enviado'),
           (select m.marcado_em from public.marcas_onboarding m where m.parceiro_id = p_parceiro and m.etapa = 'link_enviado')
    union all
    select 7, 'primeiro_cliente', 'Primeiro cliente cadastrado pelo seu link: a parceria fica ativa', 'cliente', true, v_cliente is not null, v_cliente
    union all
    select 8, 'primeiro_diagnostico', 'Primeiro diagnóstico feito na sua base: onboarding concluído', 'cliente', true, v_diag is not null, v_diag;
end $function$;

create or replace function public.caminho_select(p_parceiro uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.parceiros;
  t public.trilhas;
  v_eu uuid := public.parceiro_atual();
  v_pessoa uuid;
  v_total int;
  v_feitos int := 0;
  v_cert record;
  v_tent record;
  v_horas int := public.config_int('nova_tentativa_horas', 24);
  v_termos timestamptz;
begin
  if not (public.is_interno() or (v_eu is not null and coalesce(p_parceiro, v_eu) = v_eu)) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  select * into p from public.parceiros where id = coalesce(p_parceiro, v_eu);
  if p.id is null then return null; end if;
  select * into t from public.trilhas where chave = 'como_vender' and publicada limit 1;
  select count(*) into v_total from public.trilha_modulos where trilha_id = t.id;
  if v_eu = p.id then
    v_pessoa := auth.uid();
  else
    select g.perfil_id into v_pessoa from public.trilha_progresso g
      join public.trilha_modulos m on m.id = g.modulo_id and m.trilha_id = t.id
      join public.perfis pf on pf.id = g.perfil_id and pf.parceiro_id = p.id and pf.ativo
     group by g.perfil_id order by count(*) desc, max(g.concluido_em) desc limit 1;
  end if;
  select count(*) into v_feitos from public.trilha_progresso g
    join public.trilha_modulos m on m.id = g.modulo_id and m.trilha_id = t.id where g.perfil_id = v_pessoa;
  select c.nome_pessoa, c.emitido_em, c.perfil_id = v_pessoa as meu into v_cert from public.certificados c
    join public.perfis pf on pf.id = c.perfil_id and pf.ativo
   where c.parceiro_id = p.id and c.trilha_id = t.id and c.ativo order by c.emitido_em limit 1;
  select nota, created_at into v_tent from public.trilha_tentativas
   where perfil_id = v_pessoa and trilha_id = t.id and not aprovado order by created_at desc limit 1;
  select min(aceito_em) into v_termos from public.termos_aceites where parceiro_id = p.id;
  return jsonb_build_object(
    'aplica', p.tipo_parceria = 'comercial',
    'select', p.select_desde is not null and public.parceiro_assinado(p.id),
    'select_desde', p.select_desde,
    'termos', jsonb_build_object('feito', public.parceiro_assinado(p.id), 'em', coalesce(v_termos, p.data_assinatura::timestamptz)),
    'curso', jsonb_build_object('trilha_id', t.id, 'titulo', t.titulo, 'total', v_total, 'feitos', v_feitos,
      'feito', v_cert.emitido_em is not null or (v_total > 0 and v_feitos >= v_total),
      'duracao_seg', (select sum(m.duracao_seg) from public.trilha_modulos m where m.trilha_id = t.id), 'opcional', t.aulas_opcionais,
      'pessoa', case when v_eu is distinct from p.id then (select nome from public.perfis where id = v_pessoa) end),
    'prova', jsonb_build_object('feito', v_cert.emitido_em is not null, 'em', v_cert.emitido_em, 'por', v_cert.nome_pessoa,
      'perguntas', (select count(*) from public.trilha_perguntas where trilha_id = t.id), 'nota_minima', t.nota_minima,
      'ultima_nota', v_tent.nota,
      'libera_em', case when v_tent.created_at > now() - make_interval(hours => v_horas)
                        then v_tent.created_at + make_interval(hours => v_horas) end));
end $function$;

insert into public.requisitos_nivel (nivel, grupo, regra, descricao, vigente_desde, versao)
select 'C', 'capacitacao', regra, 'Prova do curso Como vender a Wise Makers aprovada, por pelo menos uma pessoa da empresa', public.hoje(), versao + 1
  from public.requisitos_nivel where nivel = 'C' and grupo = 'capacitacao' order by vigente_desde desc, versao desc limit 1;

-- 2. Termos de serviço, versão 4: contrato curto, com os dados da empresa, os três níveis e quanto a Wise ganha
insert into public.termos_servico (versao, titulo, texto, vigente_desde)
select 4, 'Termos de serviço do Programa Wise Partners', $termos$## Termos de serviço do Programa Wise Partners

Este é o contrato entre a Wise Makers e a empresa que participa do Programa Wise Partners (a Parceira), no Brasil ou em outro país. Ele substitui os contratos e termos anteriores do programa. A Parceira preenche os seus dados e o quadro "Quanto a Wise ganha" e toca em "Aceito os termos de serviço". O aceite vale como assinatura, e o que foi preenchido faz parte deste contrato. Quem aceita declara que pode representar a Parceira.

## 1. Como funciona

A parceria funciona nos dois sentidos:

a) a Parceira apresenta clientes à Wise Makers e às empresas do grupo dela (hoje Tríade e Swallow). A Wise conduz a venda e a entrega, e paga comissão à Parceira;

b) a Wise apresenta clientes à Parceira, do nível Premium em diante. A Parceira conduz a venda e a entrega, e paga comissão à Wise.

Participar não custa nada: sem mensalidade, sem taxa, sem exclusividade e sem meta de indicações.

Associações, federações, universidades e outras entidades participam como parceiras institucionais. Para elas não há níveis nem comissão, salvo combinação por escrito.

## 2. Os níveis

A Parceira comercial começa como Aspirante e sobe pelos três níveis do programa:

a) Aspirante: aceitou estes termos. Já pode passar contatos de clientes pelo portal, assistir às aulas e fazer a prova;

b) Select: passou na prova do portal, com pelo menos 70% de acertos. Recebe o link de afiliado e a página dela para mandar aos clientes;

c) Premium: um cliente indicado pela Parceira fez a primeira reunião com a Wise Makers. A Wise passa a indicar a Parceira aos clientes dela;

d) Elite: a Wise Makers fechou contrato com 5 clientes indicados pela Parceira, e a Parceira tem na carteira pelo menos 50 empresas no perfil atendido pela Wise. Recebe o programa Base Ativa. A carteira é informada pela Parceira e conferida pela Wise.

A prova é obrigatória para o Select. As aulas são um apoio para a prova e não são obrigatórias. Basta uma pessoa da empresa ser aprovada, e a prova pode ser refeita sem limite de tentativas, com o intervalo que o portal mostra.

O nível sobe sozinho quando o portal registra o resultado. Descer de nível é uma decisão da Wise, conversada com a Parceira. Quem já era Select antes desta versão mantém o nível e o link. O que cada nível dá fica em Regras, no portal.

## 3. Quando a Parceira indica um cliente

A Parceira indica pelo link de afiliado, pelo portal ou no grupo de WhatsApp da parceria. A Wise confere se o cliente está no perfil e faz o primeiro contato em até 2 dias úteis. O gerente de parcerias da Wise conduz a venda, e a Parceira acompanha cada cliente no portal.

## 4. Quanto a Parceira ganha

Quando o cliente indicado contrata uma empresa do grupo, a Parceira recebe:

a) Wise Makers: 6% das vendas pontuais da jornada de consultoria (mês 1 e mês 2) e 40% da primeira mensalidade do contrato contínuo;

b) Tríade: 40% da primeira parcela;

c) Swallow: 6% do valor do projeto.

A comissão vale uma vez por cliente novo e não incide sobre renovações. O diagnóstico gratuito e o acesso do cliente ao portal não geram comissão.

## 5. Quando a Wise indica um cliente

A Wise apresenta à Parceira clientes que precisam da solução dela, normalmente num grupo de WhatsApp com o cliente. A Parceira conduz a venda e informa a Wise em até 5 dias úteis depois da apresentação e a cada mudança: contato feito, reunião, proposta, negociação, fechamento ou perda.

## 6. Quanto a Wise ganha

Por cliente apresentado pela Wise que contratar a Parceira, a Parceira paga à Wise o que ela mesma preencheu no quadro "Quanto a Wise ganha", no aceite. O quadro aceita uma ou mais formas:

a) mensalidade: uma parte de cada mensalidade, por um número de parcelas ou enquanto o cliente pagar;

b) primeira mensalidade: uma parte dela, uma vez;

c) projeto: uma parte do valor do projeto ou da venda única;

d) valor fixo por cliente fechado;

e) outra forma, descrita pela Parceira.

Os valores incidem sobre o que o cliente efetivamente pagar à Parceira. Para mudar o quadro depois do aceite, as partes combinam por escrito, e a mudança vale para as próximas apresentações.

## 7. Pagamento

As comissões dos dois lados são pagas depois que o pagamento do cliente compensar, em reais, à empresa titular, sem valor mínimo e sem devolução:

a) no Brasil: na conta da empresa, contra nota fiscal;

b) em outro país: por transferência internacional para a conta da empresa, contra a fatura ou o documento fiscal equivalente.

Cada parte responde pelos impostos e pelas tarifas que a lei do seu país atribui a ela.

## 8. Proteção da indicação

O cliente fica protegido para quem indicou primeiro por 180 dias desde a última interação registrada. Vale o primeiro registro: pelo link, pelo portal ou pela mensagem no grupo de WhatsApp. Se o cliente já estava em negociação com a empresa que recebe a indicação, não há comissão.

## 9. Responsabilidades

Cada parte responde sozinha pela venda e pela entrega que fizer ao cliente. As entregas são obrigação de meio: não há garantia de volume de indicações, de vendas ou de resultado. A parceria não cria sociedade nem vínculo de trabalho entre as partes.

A Parceira responde pelos dados que preencheu e avisa quando eles mudarem. A Wise pode recusar ou encerrar a participação de empresas fora do perfil ou que não sigam este contrato.

## 10. Dados, conversas e sigilo

Cada parte trata os dados dos clientes conforme a Lei nº 13.709/2018 (LGPD), a lei de proteção de dados do país da Parceira, quando houver, e a política de privacidade do portal. A Wise não recebe a lista de clientes da Parceira.

As mensagens dos grupos de WhatsApp criados para a parceria e para as vendas em conjunto ficam registradas no portal. Cada parte usa essas informações só para a venda em conjunto e não as repassa a terceiros.

As condições comerciais são confidenciais durante a parceria e por 2 anos depois. Nenhuma das partes alicia profissionais nem clientes da outra durante a parceria e por 6 meses depois.

## 11. Marca e página na Comunidade

Cada parte pode usar o nome e a marca da outra para divulgar a parceria. A Parceira autoriza a publicação do seu nome, logotipo, imagens, descrição, soluções e ofertas na Comunidade Wise Partners e nas páginas do seu link, e responde pelo que publicar. A retirada acontece em até 10 dias quando solicitada.

## 12. Mudanças e encerramento

O prazo é indeterminado, a partir do aceite. Qualquer das partes encerra quando quiser, com aviso de 30 dias e sem multa. As comissões já geradas continuam devidas.

A Wise pode atualizar estes termos. A versão nova aparece no portal e pede um novo aceite, e até lá vale a versão que a Parceira aceitou. Mudanças não afetam indicações já registradas nem comissões já geradas.

## 13. Lei e foro

Este contrato segue a lei brasileira e é escrito em português, que prevalece sobre qualquer tradução. Fica eleito o foro de Maringá, Paraná, inclusive para a Parceira de outro país.$termos$, public.hoje()
 where not exists (select 1 from public.termos_servico where versao = 4);

-- A página pública do cadastro mostra o mesmo texto
update public.config_landing set termo_versao = '2026-12-26', termo_texto = (select texto from public.termos_servico where versao = 4) where id = 1;

alter table public.termos_aceites add column if not exists dados jsonb;
comment on column public.termos_aceites.dados is 'O que a empresa preencheu no aceite: dados, quem assina e quanto a Wise ganha (26/12/2026)';

create or replace function public.cnpj_valido(p text) returns boolean language plpgsql immutable set search_path = public as $$
declare d text := public.somente_digitos(p); s int; r int; n int; i int; pesos int[] := array[6,5,4,3,2,9,8,7,6,5,4,3,2];
begin
  if d is null or length(d) <> 14 or d ~ '^(\d)\1{13}$' then return false; end if;
  foreach n in array array[12, 13] loop
    s := 0;
    for i in 1..n loop s := s + substr(d, i, 1)::int * pesos[13 - n + i]; end loop;
    r := case when s % 11 < 2 then 0 else 11 - s % 11 end;
    if substr(d, n + 1, 1)::int <> r then return false; end if;
  end loop;
  return true;
end $$;

-- Texto digitado pela empresa: sem espaço sobrando, sem travessão e dentro do tamanho
create or replace function public._texto_curto(p text, p_max int, p_nome text) returns text language plpgsql immutable set search_path = public as $$
declare v text := nullif(btrim(regexp_replace(coalesce(p, ''), '\s*[' || chr(8212) || chr(8211) || ']\s*', ', ', 'g')), '');
begin
  if length(v) > p_max then raise exception '% passa de % caracteres.', p_nome, p_max using errcode = 'P0001'; end if;
  return v;
end $$;

-- O que já se sabe da empresa entra preenchido: o último aceite, senão o cadastro
create or replace function public._dados_termo(p public.parceiros, a public.termos_aceites) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'pais', coalesce(a.dados->>'pais', 'BR'),
    'razao_social', coalesce(a.dados->>'razao_social', p.razao_social),
    'documento', coalesce(a.dados->>'documento', p.cnpj),
    'endereco', coalesce(a.dados->>'endereco', p.endereco),
    'cidade', coalesce(a.dados->>'cidade', p.cidade),
    'uf', coalesce(a.dados->>'uf', p.uf),
    'nome', coalesce((select nullif(btrim(nome), '') from public.perfis where id = auth.uid()), a.dados->>'nome'),
    'cargo', a.dados->>'cargo',
    'ganho', coalesce(a.dados->'ganho', '[]'::jsonb))
$$;
revoke all on function public._dados_termo(public.parceiros, public.termos_aceites) from public, anon, authenticated;

create or replace function public._conferir_dados_termo(d jsonb, p_comercial boolean) returns jsonb
language plpgsql immutable set search_path = public as $$
declare r jsonb; g jsonb; v_ganho jsonb := '[]'; v_tipo text; v_pct numeric; v_parc int; v_valor numeric; v_txt text; v_br boolean; v_vistos text[] := '{}';
begin
  if jsonb_typeof(d) is distinct from 'object' then
    raise exception 'Preencha os dados da empresa para aceitar os termos.' using errcode = 'P0001';
  end if;
  v_br := coalesce(d->>'pais', 'BR') = 'BR';
  r := jsonb_build_object(
    'pais', case when v_br then 'BR' else 'outro' end,
    'razao_social', public._texto_curto(d->>'razao_social', 160, 'A razão social'),
    'documento', case when v_br then public.somente_digitos(d->>'documento') else public._texto_curto(d->>'documento', 40, 'O registro da empresa') end,
    'endereco', public._texto_curto(d->>'endereco', 240, 'O endereço'),
    'cidade', public._texto_curto(d->>'cidade', 80, 'A cidade'),
    'uf', case when v_br then upper(btrim(coalesce(d->>'uf', ''))) else public._texto_curto(d->>'uf', 60, 'O país') end,
    'nome', public._texto_curto(d->>'nome', 120, 'O nome'),
    'cargo', public._texto_curto(d->>'cargo', 80, 'O cargo'));
  if r->>'razao_social' is null then raise exception 'Informe a razão social da empresa.' using errcode = 'P0001'; end if;
  if v_br and not public.cnpj_valido(r->>'documento') then raise exception 'Confira o CNPJ: ele não é válido.' using errcode = 'P0001'; end if;
  if r->>'documento' is null then raise exception 'Informe o registro da empresa no país dela.' using errcode = 'P0001'; end if;
  if r->>'endereco' is null or r->>'cidade' is null or coalesce(r->>'uf', '') = '' then raise exception 'Informe o endereço completo da empresa.' using errcode = 'P0001'; end if;
  if v_br and (r->>'uf') !~ '^[A-Z]{2}$' then raise exception 'Informe o estado com duas letras.' using errcode = 'P0001'; end if;
  if coalesce(r->>'nome', '') !~ '\S+\s+\S+' then raise exception 'Informe o nome completo de quem aceita.' using errcode = 'P0001'; end if;
  if r->>'cargo' is null then raise exception 'Informe o cargo de quem aceita.' using errcode = 'P0001'; end if;
  if coalesce((d->>'poderes')::boolean, false) is not true then raise exception 'Confirme que você pode representar a empresa.' using errcode = 'P0001'; end if;
  r := r || jsonb_build_object('poderes', true);
  if not p_comercial then return r; end if;

  -- Quanto a Wise ganha quando indica um cliente: uma ou mais formas, sem repetir
  if jsonb_typeof(d->'ganho') is distinct from 'array' or jsonb_array_length(d->'ganho') not between 1 and 5 then
    raise exception 'Preencha quanto a Wise ganha quando indicar um cliente para você.' using errcode = 'P0001';
  end if;
  for g in select * from jsonb_array_elements(d->'ganho') loop
    v_tipo := g->>'tipo';
    if v_tipo is null or v_tipo not in ('mensalidade', 'primeira', 'projeto', 'fixo', 'outro') or v_tipo = any (v_vistos) then
      raise exception 'Confira as formas de ganho da Wise.' using errcode = 'P0001';
    end if;
    v_vistos := v_vistos || v_tipo;
    if v_tipo in ('mensalidade', 'primeira', 'projeto') then
      v_pct := round((g->>'pct')::numeric, 2);
      if v_pct is null or v_pct <= 0 or v_pct > 100 then raise exception 'O percentual da Wise fica entre 0 e 100.' using errcode = 'P0001'; end if;
      v_parc := (g->>'parcelas')::int;
      if v_tipo = 'mensalidade' and v_parc is not null and v_parc not between 1 and 120 then
        raise exception 'As parcelas ficam entre 1 e 120.' using errcode = 'P0001';
      end if;
      v_ganho := v_ganho || (jsonb_build_object('tipo', v_tipo, 'pct', v_pct) || case when v_tipo = 'mensalidade' then jsonb_build_object('parcelas', v_parc) else '{}' end);
    elsif v_tipo = 'fixo' then
      v_valor := round((g->>'valor')::numeric, 2);
      if v_valor is null or v_valor <= 0 or v_valor > 10000000 then raise exception 'Informe o valor fixo que a Wise recebe.' using errcode = 'P0001'; end if;
      v_ganho := v_ganho || jsonb_build_object('tipo', v_tipo, 'valor', v_valor);
    else
      v_txt := public._texto_curto(g->>'texto', 400, 'A descrição');
      if length(coalesce(v_txt, '')) < 10 then raise exception 'Descreva como a Wise ganha nessa outra forma.' using errcode = 'P0001'; end if;
      v_ganho := v_ganho || jsonb_build_object('tipo', v_tipo, 'texto', v_txt);
    end if;
  end loop;
  return r || jsonb_build_object('ganho', v_ganho);
end $$;

create or replace function public.termos_do_parceiro()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_pid uuid := public.parceiro_atual(); p public.parceiros; t jsonb; a public.termos_aceites; c public.contratos_aceites;
  v_participa boolean;
begin
  if v_pid is null then raise exception 'Só a empresa parceira aceita os termos de serviço.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = v_pid;
  t := public.termos_vigentes();
  select * into a from public.termos_aceites where parceiro_id = v_pid order by versao desc limit 1;
  select * into c from public.contratos_aceites where parceiro_id = v_pid order by aceito_em desc limit 1;
  v_participa := p.tipo_parceria in ('comercial', 'institucional') and not p.demonstracao;
  return jsonb_build_object(
    'empresa', p.nome_fantasia,
    'tipo', case when p.tipo_parceria = 'institucional' then 'institucional' else 'comercial' end,
    'termos', t,
    -- Primeiro aceite: bloqueia o Início até aceitar. Quem assinou o contrato antigo ou fora do portal não precisa.
    'precisa', v_participa and t is not null and a.id is null and c.id is null and p.data_assinatura is null,
    -- Versão nova publicada depois do aceite: pede o aceite de novo, sem bloquear
    'nova_versao', v_participa and t is not null and a.id is not null and a.versao < (t->>'versao')::int,
    'data_assinatura', p.data_assinatura,
    'dados', public._dados_termo(p, a),
    'aceite', case when a.id is null then null else jsonb_build_object(
      'dados', a.dados,
      'id', a.id, 'nome', a.nome, 'email', a.email, 'versao', a.versao, 'hash', a.hash, 'aceito_em', a.aceito_em, 'ip', a.ip, 'frase', a.frase,
      'texto', (select s.texto from public.termos_servico s where s.versao = a.versao),
      'titulo', (select s.titulo from public.termos_servico s where s.versao = a.versao)) end,
    'contrato_antigo', case when c.id is null then null else jsonb_build_object('aceito_em', c.aceito_em, 'caminho_pdf', c.caminho_pdf, 'nome', c.nome) end);
end $function$;

drop function if exists public.termos_aceitar(integer, text);
create or replace function public.termos_aceitar(p_versao integer, p_frase text, p_dados jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_pid uuid := public.parceiro_atual(); p public.parceiros; eu public.perfis; t jsonb; v_id uuid; v_h jsonb; v_primeiro boolean; d jsonb;
begin
  if v_pid is null then raise exception 'Só a empresa parceira aceita os termos de serviço.' using errcode = '42501'; end if;
  if p_frase is distinct from 'Aceito os termos de serviço' then
    raise exception 'Toque em "Aceito os termos de serviço" para aceitar.' using errcode = 'P0001';
  end if;
  select * into p from public.parceiros where id = v_pid for update;
  if p.tipo_parceria not in ('comercial', 'institucional') then
    raise exception 'Esta empresa participa da Comunidade sem parceria. Fale com a Wise.' using errcode = 'P0001';
  end if;
  t := public.termos_vigentes();
  if t is null or (t->>'versao')::int is distinct from p_versao then
    raise exception 'Os termos mudaram. Recarregue a página e leia a versão nova.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.termos_aceites where parceiro_id = v_pid and versao = p_versao) then
    raise exception 'A sua empresa já aceitou esta versão dos termos.' using errcode = 'P0001';
  end if;
  d := public._conferir_dados_termo(p_dados, p.tipo_parceria = 'comercial');
  v_primeiro := not exists (select 1 from public.termos_aceites where parceiro_id = v_pid);
  select * into eu from public.perfis where id = auth.uid();
  v_h := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}');
  insert into public.termos_aceites (parceiro_id, perfil_id, nome, email, versao, hash, frase, ip, navegador, dados)
  values (v_pid, eu.id, d->>'nome', eu.email, p_versao, t->>'hash', p_frase,
          nullif(left(btrim(split_part(coalesce(v_h->>'x-forwarded-for', v_h->>'x-real-ip', ''), ',', 1)), 60), ''),
          left(v_h->>'user-agent', 300), d)
  returning id into v_id;
  -- O cadastro da empresa passa a ter o que ela declarou no contrato
  begin
    update public.parceiros set razao_social = d->>'razao_social', endereco = d->>'endereco', cidade = d->>'cidade',
           uf = case when d->>'pais' = 'BR' then d->>'uf' else uf end,
           cnpj = case when d->>'pais' = 'BR' then d->>'documento' else cnpj end
     where id = v_pid;
  exception when unique_violation then
    raise exception 'Este CNPJ já está em outra empresa do portal. Fale com a Wise.' using errcode = 'P0001';
  end;
  insert into public.aprovacoes (parceiro_id, tipo, aprovado_por, observacao)
  values (v_pid, 'aceite_eletronico', null,
          format('Termos de serviço versão %s aceitos no portal por %s, %s (%s).', p_versao, d->>'nome', d->>'cargo', eu.email));
  -- Primeiro aceite sem contrato anterior: a parceria começa e o onboarding também. O Select e o link vêm com a prova
  if p.data_assinatura is null then
    update public.parceiros set data_assinatura = public.hoje(),
           nivel = case when tipo_parceria = 'comercial' then coalesce(nivel, 'C') else nivel end
     where id = v_pid;
    if p.etapa not in ('onboarding', 'parceria_ativa') then
      update public.parceiros set etapa = 'fechamento' where id = v_pid and etapa <> 'fechamento';
      update public.parceiros set etapa = 'onboarding' where id = v_pid;
    end if;
  end if;
  perform public.notificar_responsavel(v_pid, 'termos_aceitos',
    format('%s aceitou os termos de serviço', p.nome_fantasia),
    case when v_primeiro and p.data_assinatura is null
      then format(case when p.tipo_parceria = 'comercial'
             then '%s aceitou os termos no portal. O onboarding começou. Falta a prova para o nível Select e o link de afiliado.'
             else '%s aceitou os termos no portal. A parceria começou e o onboarding também.' end, d->>'nome')
      else format('%s aceitou a versão %s dos termos no portal.', d->>'nome', p_versao) end,
    '/app/parceiros/' || v_pid || '?aba=contrato');
  return v_id;
end $$;
revoke all on function public.termos_aceitar(integer, text, jsonb) from public, anon;
grant execute on function public.termos_aceitar(integer, text, jsonb) to authenticated;
revoke all on function public._conferir_dados_termo(jsonb, boolean) from public, anon, authenticated;

-- 3. Página da empresa na Comunidade: a ordem é a mesma para todas; a empresa troca textos, imagens e vídeo, e liga as partes opcionais
alter table public.paginas_comunidade add column if not exists conteudo jsonb not null default '{}'::jsonb;
comment on column public.paginas_comunidade.conteudo is 'O que a empresa escreveu na página (salvar_pagina_comunidade). Vale antes do cadastro e do texto da Wise';
alter table public.ofertas_hub add column if not exists preco_de numeric(12,2) check (preco_de > 0),
  add column if not exists preco_por numeric(12,2) check (preco_por >= 0);
alter table public.ofertas_hub drop constraint if exists ofertas_hub_precos;
alter table public.ofertas_hub add constraint ofertas_hub_precos check (preco_de is null or preco_por is null or preco_por < preco_de);

create or replace function public._pagina(p parceiros)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with pg as (select * from public.paginas_comunidade where parceiro_id = p.id),
  cat as (select c.nome from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
           where pc.parceiro_id = p.id order by pc.principal desc, c.nome limit 1),
  seg as (select nullif(btrim(m.segmento), '') s from public.membros_comunidade m where m.parceiro_id = p.id limit 1),
  ct as (select conteudo c from pg),
  lugar as (select nullif(concat_ws(', ', nullif(btrim(p.cidade), ''), nullif(btrim(p.uf), '')), '') l)
  select jsonb_build_object(
    'chamada', coalesce((select c->>'chamada' from ct), (select chamada from pg), (select nome from cat), (select s from seg)),
    'o_que_faz', coalesce((select c->>'o_que_faz' from ct), public._texto_campo(p.id, 'o_que_faz'), (select o_que_faz from pg),
       case when p.tipo_parceria = 'cliente'
            then format('%s é uma empresa da Comunidade Wise Partners%s%s.', p.nome_fantasia,
                        coalesce(' que atua em ' || lower((select s from seg)), ''), coalesce(', de ' || (select l from lugar), ''))
            when p.tipo_parceria = 'institucional'
            then format('%s é uma entidade parceira do Wise Partners%s%s.', p.nome_fantasia,
                        coalesce(' na área de ' || lower((select nome from cat)), ''), coalesce(', de ' || (select l from lugar), ''))
            else format('%s é uma empresa de %s%s.', p.nome_fantasia, coalesce(lower((select nome from cat)), 'soluções para empresas'),
                        coalesce(', de ' || (select l from lugar), '')) end),
    'para_quem', coalesce((select c->>'para_quem' from ct), public._texto_campo(p.id, 'para_quem'), (select para_quem from pg)),
    'diferenciais', coalesce(public._texto_campo(p.id, 'diferenciais'), public._lista_texto((select diferenciais from pg))),
    'segmentos', coalesce(public._texto_campo(p.id, 'segmentos'), replace(public._lista_texto((select segmentos from pg)), E'\n', ', ')),
    'regioes', coalesce((select c->>'regioes' from ct), public._texto_campo(p.id, 'regioes'), (select regioes from pg)),
    'solucoes', coalesce((select c->'solucoes' from ct), (select solucoes from pg), '[]'::jsonb),
    'ano_fundacao', coalesce((select (c->>'ano_fundacao')::int from ct), case when public._texto_campo(p.id, 'ano_de_fundacao') ~ '^\d{4}$' then public._texto_campo(p.id, 'ano_de_fundacao')::int end,
                             (select ano_fundacao from pg)),
    'clientes_ativos', coalesce((select (c->>'clientes_ativos')::int from ct), case when public._texto_campo(p.id, 'clientes_ativos') ~ '^\d{1,7}$' then public._texto_campo(p.id, 'clientes_ativos')::int end,
                                (select clientes_ativos from pg))) || jsonb_build_object(
    -- 26/12/2026: a página virou uma landing page de ordem fixa. O que a empresa escreve no lugar fica em conteudo e vale primeiro
    'beneficios', coalesce((select c->'beneficios' from ct),
       (select jsonb_agg(jsonb_build_object('titulo', btrim(x), 'texto', null)) from regexp_split_to_table(
          coalesce(public._texto_campo(p.id, 'diferenciais'), public._lista_texto((select diferenciais from pg)), ''), E'\n') x where btrim(x) <> ''), '[]'::jsonb),
    'video', (select c->>'video' from ct),
    'passos', coalesce((select c->'passos' from ct), '[]'::jsonb), 'planos', coalesce((select c->'planos' from ct), '[]'::jsonb),
    'casos', coalesce((select c->'casos' from ct), '[]'::jsonb), 'depoimentos', coalesce((select c->'depoimentos' from ct), '[]'::jsonb),
    'fotos', coalesce((select c->'fotos' from ct), '[]'::jsonb), 'perguntas', coalesce((select c->'perguntas' from ct), '[]'::jsonb),
    'secoes', coalesce((select c->'secoes' from ct), '{}'::jsonb))
$function$;

create or replace function public.comunidade_parceiro(p_parceiro uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.parceiros;
  v_eu uuid := public.parceiro_atual();
  v_ver boolean := public.is_interno() or public.pode_ver_catalogo();
  pg jsonb;
begin
  if not (public.is_interno() or v_eu is not null) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into p from public.parceiros_visiveis() x where x.id = p_parceiro;
  if p.id is null or not public.na_comunidade(p) then return null; end if;
  pg := public._pagina(p);
  return pg || jsonb_build_object(
    'parceiro_id', p.id, 'nome', p.nome_fantasia, 'logo_caminho', p.logo_caminho, 'banner_caminho', p.banner_caminho, 'site', p.site, 'cidade', p.cidade, 'uf', p.uf, 'cor_principal', p.cor_principal, 'cor_destaque', p.cor_destaque, 'cor_fundo', p.cor_fundo,
    'tipo', p.tipo_parceria, 'cliente_grupo', p.cliente_grupo,
    'nivel', case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null and p.select_desde is not null then
               case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
    'desde', coalesce(p.data_assinatura, p.created_at::date),
    'categorias', coalesce((select jsonb_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                              join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '[]'::jsonb),
    'cases', public._texto_campo(p.id, 'cases'),
    'certificacoes', public._texto_campo(p.id, 'certificacoes_e_selos'),
    'modelo_cobranca', public._texto_campo(p.id, 'modelo_de_cobranca'),
    'ofertas', coalesce((select jsonb_agg(jsonb_build_object(
                  'oferta_id', o.id, 'titulo', o.titulo, 'descricao', o.descricao, 'para_quem', o.para_quem, 'validade', o.validade,
                  'preco_de', case when v_ver or p.id = v_eu then o.preco_de end, 'preco_por', case when v_ver or p.id = v_eu then o.preco_por end,
                  'condicao', case when v_ver or p.id = v_eu then o.condicao end,
                  'como_usar', case when v_ver or p.id = v_eu then o.como_usar end) order by o.validada_em desc nulls last)
                from public.ofertas_hub o
               where o.parceiro_id = p.id and o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())), '[]'::jsonb),
    'condicoes_liberadas', v_ver or p.id = v_eu,
    'propria', p.id = v_eu,
    'pode_contatar', v_eu is not null and p.id <> v_eu
  );
end $function$;

-- Uma lista de blocos da página: confere quantidade, tamanho e pasta das imagens. Linha vazia sai.
create or replace function public._lista_pagina(v jsonb, p_max int, p_campos jsonb, p_pasta uuid, p_nome text) returns jsonb
language plpgsql immutable set search_path = public as $$
declare x jsonb; o jsonb; k text; t text; r jsonb := '[]'; cheio boolean;
begin
  if jsonb_typeof(v) is distinct from 'array' then raise exception 'Confira %.', p_nome using errcode = 'P0001'; end if;
  for x in select * from jsonb_array_elements(v) loop
    o := '{}'; cheio := false;
    for k in select jsonb_object_keys(p_campos) loop
      t := public._texto_curto(x->>k, (p_campos->>k)::int, 'Um texto de ' || p_nome);
      if k = 'imagem' and t is not null and (split_part(t, '/', 1) <> p_pasta::text or position('..' in t) > 0) then
        raise exception 'A imagem precisa estar na pasta da empresa.' using errcode = 'P0001';
      end if;
      cheio := cheio or t is not null;
      o := o || jsonb_build_object(k, t);
    end loop;
    if cheio then r := r || jsonb_build_array(o); end if;
  end loop;
  if jsonb_array_length(r) > p_max then raise exception 'Até % em %.', p_max, p_nome using errcode = 'P0001'; end if;
  return r;
end $$;

create or replace function public.salvar_pagina_comunidade(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_eu uuid := public.parceiro_atual(); k text; c jsonb := '{}'; n int;
  c_textos constant jsonb := '{"chamada":120,"o_que_faz":600,"para_quem":400,"regioes":120}';
  c_listas constant jsonb := '{
    "beneficios": {"max": 6, "campos": {"titulo": 80, "texto": 200}},
    "solucoes": {"max": 6, "campos": {"titulo": 80, "descricao": 300, "imagem": 300}},
    "passos": {"max": 4, "campos": {"titulo": 80, "texto": 200}},
    "planos": {"max": 3, "campos": {"nome": 60, "preco": 60, "detalhe": 200, "itens": 400}},
    "casos": {"max": 4, "campos": {"cliente": 80, "resultado": 300, "imagem": 300}},
    "depoimentos": {"max": 3, "campos": {"texto": 400, "autor": 80, "cargo": 100}},
    "fotos": {"max": 6, "campos": {"imagem": 300, "legenda": 100}},
    "perguntas": {"max": 6, "campos": {"pergunta": 140, "resposta": 500}}}';
begin
  if v_eu is null then raise exception 'Só a própria empresa edita a página.' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'Nada para salvar.' using errcode = 'P0001'; end if;
  for k in select jsonb_object_keys(p) loop
    if c_textos ? k then
      c := c || jsonb_build_object(k, public._texto_curto(p->>k, (c_textos->>k)::int, 'O texto'));
    elsif c_listas ? k then
      c := c || jsonb_build_object(k, public._lista_pagina(p->k, (c_listas->k->>'max')::int, c_listas->k->'campos', v_eu, 'esta parte da página'));
    elsif k = 'video' then
      if nullif(btrim(p->>k), '') is not null and p->>k !~* '^https://((www\.|m\.)?youtube\.com|youtu\.be|(www\.|player\.)?vimeo\.com)/\S{3,200}$' then
        raise exception 'Cole o link de um vídeo do YouTube ou do Vimeo.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, nullif(btrim(p->>k), ''));
    elsif k in ('ano_fundacao', 'clientes_ativos') then
      if nullif(btrim(p->>k), '') is not null and p->>k !~ '^\d{1,7}$' then raise exception 'Use só números.' using errcode = 'P0001'; end if;
      n := nullif(btrim(p->>k), '')::int;
      if k = 'ano_fundacao' and n is not null and n not between 1800 and extract(year from public.hoje())::int then
        raise exception 'Confira o ano de fundação.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, n);
    elsif k = 'secoes' then
      if jsonb_typeof(p->k) is distinct from 'object' or exists (select 1 from jsonb_each(p->k) s
           where s.key not in ('video', 'passos', 'oferta', 'planos', 'casos', 'depoimentos', 'fotos', 'numeros', 'perguntas') or jsonb_typeof(s.value) <> 'boolean') then
        raise exception 'Confira as partes da página.' using errcode = 'P0001';
      end if;
      c := c || jsonb_build_object(k, coalesce((select conteudo->'secoes' from public.paginas_comunidade where parceiro_id = v_eu), '{}'::jsonb) || (p->k));
    else
      raise exception 'Esta parte da página não existe.' using errcode = 'P0001';
    end if;
  end loop;
  -- Texto apagado volta para o que a Wise tem no cadastro
  insert into public.paginas_comunidade (parceiro_id, conteudo, atualizada_em, atualizada_por) values (v_eu, jsonb_strip_nulls(c), now(), auth.uid())
  on conflict (parceiro_id) do update set conteudo = jsonb_strip_nulls(paginas_comunidade.conteudo || c), atualizada_em = now(), atualizada_por = auth.uid();
end $$;
revoke all on function public.salvar_pagina_comunidade(jsonb) from public, anon;
grant execute on function public.salvar_pagina_comunidade(jsonb) to authenticated;

-- A função antiga continua até o site novo entrar no ar, gravando no mesmo lugar
create or replace function public.salvar_minha_pagina(p_chamada text, p_solucoes jsonb) returns void
language sql security definer set search_path = public as $$
  select public.salvar_pagina_comunidade(jsonb_build_object('chamada', p_chamada, 'solucoes', coalesce(p_solucoes, '[]'::jsonb)))
$$;

-- 4. Contas: telefone e e-mail confirmados
alter table public.perfis add column if not exists telefone_validado_em timestamptz, add column if not exists email_validado_em timestamptz;
create or replace function public.trg_perfis_protege()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- Trocar o número derruba a confirmação dele
  if public.somente_digitos(new.telefone) is distinct from public.somente_digitos(old.telefone)
     and new.telefone_validado_em is not distinct from old.telefone_validado_em then new.telefone_validado_em := null; end if;
  if auth.uid() is null or public.is_admin() or current_setting('wise.bypass_perfil', true) = 'on' then
    return new;
  end if;
  if new.email_validado_em is distinct from old.email_validado_em or (new.telefone_validado_em is not null and new.telefone_validado_em is distinct from old.telefone_validado_em) then
    raise exception 'A confirmação é feita pelo código ou pelo link enviado.' using errcode = '42501';
  end if;
  if (new.papel, new.empresa_grupo_id, new.parceiro_id, new.is_diretor, new.is_financeiro, new.is_responsavel_parceiro, new.ativo, new.email, new.acesso_ate)
     is distinct from (old.papel, old.empresa_grupo_id, old.parceiro_id, old.is_diretor, old.is_financeiro, old.is_responsavel_parceiro, old.ativo, old.email, old.acesso_ate) then
    raise exception 'Somente administradores alteram papel e acesso.' using errcode = '42501';
  end if;
  return new;
end $function$;

create table if not exists public.verificacoes_telefone (
  perfil_id uuid primary key references public.perfis(id) on delete cascade,
  telefone text not null,
  codigo_hash text not null,
  expira timestamptz not null,
  tentativas int not null default 0,
  enviado_em timestamptz not null default now(),
  envios_dia int not null default 1
);
alter table public.verificacoes_telefone enable row level security;
revoke all on public.verificacoes_telefone from public, anon, authenticated;

create or replace function public.telefone_pedir_codigo(p_telefone text) returns text
language plpgsql security definer set search_path = public as $$
declare eu public.perfis; v public.verificacoes_telefone; v_num text := public.somente_digitos(p_telefone); v_cod text; v_envio uuid;
begin
  select * into eu from public.perfis where id = auth.uid() and ativo;
  if eu.id is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if eu.demonstracao then raise exception 'A conta de demonstração não manda mensagens.' using errcode = 'P0001'; end if;
  if length(v_num) in (10, 11) then v_num := '55' || v_num; end if;
  if v_num is null or length(v_num) not between 12 and 13 then raise exception 'Informe o celular com DDD.' using errcode = 'P0001'; end if;
  select * into v from public.verificacoes_telefone where perfil_id = eu.id for update;
  if v.enviado_em > now() - interval '60 seconds' then raise exception 'Espere um minuto para pedir outro código.' using errcode = 'P0001'; end if;
  if v.envios_dia >= 5 and v.enviado_em > now() - interval '24 hours' then
    raise exception 'Você já pediu 5 códigos hoje. Tente de novo amanhã.' using errcode = 'P0001';
  end if;
  v_cod := lpad((('x' || substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 7))::bit(28)::int % 1000000)::text, 6, '0');
  v_envio := public.whatsapp_enviar_numero(v_num, eu.nome,
    format('Olá! O seu código para confirmar o telefone no portal Wise Partners é %s. Ele vale por 10 minutos. Se não foi você, ignore esta mensagem.', v_cod), eu.parceiro_id);
  if v_envio is null then raise exception 'Não deu para mandar mensagem para este número.' using errcode = 'P0001'; end if;
  insert into public.verificacoes_telefone (perfil_id, telefone, codigo_hash, expira)
  values (eu.id, v_num, encode(sha256(convert_to(eu.id || v_cod, 'utf8')), 'hex'), now() + interval '10 minutes')
  on conflict (perfil_id) do update set telefone = excluded.telefone, codigo_hash = excluded.codigo_hash, expira = excluded.expira, tentativas = 0,
    envios_dia = case when verificacoes_telefone.enviado_em > now() - interval '24 hours' then verificacoes_telefone.envios_dia + 1 else 1 end, enviado_em = now();
  return v_num;
end $$;

-- Devolve o motivo em vez de erro, para a tentativa errada ficar contada
create or replace function public.telefone_confirmar(p_codigo text) returns text
language plpgsql security definer set search_path = public as $$
declare v public.verificacoes_telefone;
begin
  select * into v from public.verificacoes_telefone where perfil_id = auth.uid() for update;
  if v.perfil_id is null or v.expira < now() then return 'expirado'; end if;
  if v.tentativas >= 5 then return 'tentativas'; end if;
  if v.codigo_hash <> encode(sha256(convert_to(v.perfil_id || coalesce(public.somente_digitos(p_codigo), ''), 'utf8')), 'hex') then
    update public.verificacoes_telefone set tentativas = tentativas + 1 where perfil_id = v.perfil_id;
    return 'errado';
  end if;
  perform set_config('wise.bypass_perfil', 'on', true);
  update public.perfis set telefone = v.telefone, telefone_validado_em = now() where id = v.perfil_id;
  perform set_config('wise.bypass_perfil', 'off', true);
  update public.verificacoes_telefone set expira = now() - interval '1 second' where perfil_id = v.perfil_id;
  return 'ok';
end $$;

-- O e-mail está confirmado quando a pessoa entrou por um link ou código mandado para ele
create or replace function public.email_confirmar() returns boolean
language plpgsql security definer set search_path = public as $$
declare j jsonb := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}');
begin
  if auth.uid() is null or not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(j->'amr') = 'array' then j->'amr' else '[]'::jsonb end) a
       where a->>'method' in ('otp', 'magiclink', 'recovery')) then return false; end if;
  perform set_config('wise.bypass_perfil', 'on', true);
  update public.perfis set email_validado_em = now() where id = auth.uid() and lower(email) = lower(j->>'email');
  perform set_config('wise.bypass_perfil', 'off', true);
  return found;
end $$;

-- Troca de e-mail: quando o Supabase confirma a mudança pedida pela pessoa, o perfil acompanha
create or replace function public.trg_usuario_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is not null and lower(new.email) is distinct from lower(old.email) then
    update public.perfis set email = lower(new.email),
           email_validado_em = case when lower(nullif(to_jsonb(old)->>'email_change', '')) = lower(new.email) then now() end
     where id = new.id and lower(email) is distinct from lower(new.email);
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_email on auth.users;
create trigger on_auth_user_email after update of email on auth.users for each row execute function public.trg_usuario_email();

-- 5. Contas da empresa: uma por pessoa, com uma administradora, que vê quantas indicações vieram de cada uma
with unica as (
  select min(f.id::text)::uuid id from public.perfis f join public.parceiros p on p.id = f.parceiro_id and p.tipo_parceria <> 'cliente'
   where f.papel = 'parceiro' and f.ativo group by f.parceiro_id having count(*) = 1 and not bool_or(f.is_responsavel_parceiro))
update public.perfis f set is_responsavel_parceiro = true from unica where f.id = unica.id;

create or replace function public.trg_perfil_primeira_conta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.papel = 'parceiro' and new.ativo and not new.is_responsavel_parceiro
     and exists (select 1 from public.parceiros where id = new.parceiro_id and tipo_parceria <> 'cliente')
     and not exists (select 1 from public.perfis where parceiro_id = new.parceiro_id and ativo and id <> new.id) then
    new.is_responsavel_parceiro := true;
  end if;
  return new;
end $$;
drop trigger if exists t_perfil_primeira_conta on public.perfis;
create trigger t_perfil_primeira_conta before insert on public.perfis for each row execute function public.trg_perfil_primeira_conta();

create or replace function public.empresa_contas() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.parceiro_atual();
begin
  if v is null or not public.is_responsavel_parceiro() then raise exception 'Só a conta administradora vê as contas da empresa.' using errcode = '42501'; end if;
  return (
    with ind as (
      select i.created_by quem, i.etapa from public.indicacoes i where i.parceiro_id = v and i.sentido = 'parceiro_para_grupo'
    ), contas as (
      select f.id, f.nome, f.email, f.foto_caminho, f.ativo, f.is_responsavel_parceiro admin, f.id = auth.uid() eu, u.last_sign_in_at ultimo_acesso,
             (select count(*) from ind where ind.quem = f.id) indicacoes, (select count(*) from ind where ind.quem = f.id and ind.etapa = 'fechada') fechadas
        from public.perfis f left join auth.users u on u.id = f.id where f.parceiro_id = v and f.papel = 'parceiro' and not public.oculto_demo(f.demonstracao)
    )
    select jsonb_build_object(
      'contas', coalesce((select jsonb_agg(to_jsonb(c) order by c.admin desc, c.ativo desc, c.indicacoes desc, c.nome) from contas c), '[]'::jsonb),
      -- O que entrou pelo link da empresa ou foi registrado pela Wise não tem uma pessoa por trás
      'da_empresa', (select count(*) from public._carteira_parceiro(v) k where k.sentido = 'parceiro_para_grupo'
                       and not exists (select 1 from public.indicacoes i join contas c on c.id = i.created_by where i.id = k.id)),
      'total', (select count(*) from public._carteira_parceiro(v) k where k.sentido = 'parceiro_para_grupo')));
end $$;

create or replace function public.definir_conta_principal(p_perfil uuid) returns void
language plpgsql security definer set search_path = public as $$
declare f public.perfis;
begin
  select * into f from public.perfis where id = p_perfil and papel = 'parceiro';
  if f.id is null or not (public.is_parcerias() or (public.is_responsavel_parceiro() and f.parceiro_id = public.parceiro_atual())) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if not f.ativo then raise exception 'Reative a conta antes de torná-la administradora.' using errcode = 'P0001'; end if;
  perform set_config('wise.bypass_perfil', 'on', true);
  update public.perfis set is_responsavel_parceiro = (id = f.id) where parceiro_id = f.parceiro_id and papel = 'parceiro' and is_responsavel_parceiro is distinct from (id = f.id);
  perform set_config('wise.bypass_perfil', 'off', true);
end $$;

do $$
declare fn text;
begin
  foreach fn in array array['telefone_pedir_codigo(text)', 'telefone_confirmar(text)', 'email_confirmar()', 'empresa_contas()', 'definir_conta_principal(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;
revoke all on function public._lista_pagina(jsonb, int, jsonb, uuid, text) from public, anon, authenticated;
notify pgrst, 'reload schema';

-- 6. O logo do cliente aparece no lembrete da tela do cliente, quando a empresa dele já tem um no portal
create or replace function public.parceiro_cliente(p_id uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare
  v uuid := public.parceiro_atual();
  c record;
begin
  if v is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into c from public._carteira_parceiro(v) x where x.id = p_id;
  -- O aviso e os links antigos podem levar o cadastro que já virou indicação
  if c.id is null then
    select x.* into c from public._carteira_parceiro(v) x join public.indicacoes i on i.id = x.id where i.cadastro_id = p_id;
  end if;
  if c.id is null then return null; end if;
  return to_jsonb(c) || jsonb_build_object(
    'contato', public._contato_wise(v),
    'tabela', public._tabela_comissao(),
    'valor_base', case when c.sentido = 'grupo_para_parceiro' then (select i.valor_base from public.indicacoes i where i.id = c.id) end,
    'necessidade', (select i.necessidade from public.indicacoes i where i.id = c.id and c.visivel),
    'logo_caminho', case when c.visivel then coalesce(
      (select e.logo_caminho from public.indicacoes i left join public.cadastros_cliente k on k.id = i.cadastro_id
         join public.parceiros e on e.id = coalesce(i.empresa_id, k.empresa_id) where i.id = c.id),
      (select e.logo_caminho from public.cadastros_cliente k join public.parceiros e on e.id = k.empresa_id where k.id = c.id)) end);
end $function$;
