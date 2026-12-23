-- Select só com termos, curso e prova (23/12/2026, pedido do patrocinador).
-- Antes: o aceite dos termos já dava o nível Select e o link de afiliado.
-- Agora, na parceria comercial: aceitar os termos, concluir o curso "Como vender a Wise Makers" e passar na prova final.
-- Só então o parceiro é Select e o link de afiliado é liberado. Basta uma pessoa da empresa com o certificado.
-- Enquanto isso o parceiro fica "em formação": a coluna nivel continua "C" (é o nível de entrada, usado por outras regras)
-- e select_desde fica vazio. Quem já era parceiro antes desta regra mantém o Select. Links já enviados a clientes continuam abrindo.

alter table public.parceiros add column if not exists select_desde timestamptz;
comment on column public.parceiros.select_desde is
  'Quando o parceiro comercial virou Select (termos, curso e prova). Vazio: em formação, sem link de afiliado.';

-- Quem já tinha a parceria assinada antes da regra mantém o Select
update public.parceiros set select_desde = data_assinatura::timestamptz
 where tipo_parceria = 'comercial' and data_assinatura is not null and select_desde is null;

-- O portal lê a coluna, mas ninguém escreve nela direto: o Select sai do curso e da prova (conferir_select)
grant select (select_desde) on public.parceiros to authenticated;
create or replace function public.trg_parceiros_select_desde()
 returns trigger language plpgsql set search_path to 'public'
as $$
begin
  if current_user in ('authenticated', 'anon')
     and new.select_desde is distinct from (case when tg_op = 'UPDATE' then old.select_desde end) then
    raise exception 'O nível Select sai sozinho com os termos aceitos, o curso concluído e a prova aprovada.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists t_parceiros_select_desde on public.parceiros;
create trigger t_parceiros_select_desde before insert or update of select_desde on public.parceiros
  for each row execute function public.trg_parceiros_select_desde();

-- 1. O parceiro comercial já é Select (ou acima)?
create or replace function public.parceiro_credenciado(p_id uuid)
 returns boolean language sql stable security definer set search_path to 'public'
as $$
  select exists (select 1 from public.parceiros p where p.id = p_id and p.select_desde is not null and public.parceiro_assinado(p.id))
$$;

-- O link do cliente, sem conferência de permissão: uso interno das outras funções
create or replace function public._criar_link_cliente(p_parceiro uuid)
 returns text language plpgsql security definer set search_path to 'public'
as $$
declare v text;
begin
  select coalesce(apelido, codigo) into v from public.links_cliente where parceiro_id = p_parceiro;
  if v is null then
    loop
      v := lower(translate(substr(public.gerar_token_rfp(), 1, 10), '-_', 'xz'));
      exit when not exists (select 1 from public.links_cliente where codigo = v or apelido = v);
    end loop;
    insert into public.links_cliente (parceiro_id, codigo) values (p_parceiro, v) returning coalesce(apelido, codigo) into v;
  end if;
  return v;
end $$;
revoke all on function public._criar_link_cliente(uuid) from public, anon, authenticated;

-- 2. Termos aceitos, curso concluído e prova feita: vira Select e recebe o link
create or replace function public.conferir_select(p_parceiro uuid)
 returns boolean language plpgsql security definer set search_path to 'public'
as $$
declare p public.parceiros;
begin
  select * into p from public.parceiros where id = p_parceiro for update;
  if p.id is null or p.tipo_parceria <> 'comercial' or p.select_desde is not null then return false; end if;
  if not public.parceiro_assinado(p.id) or public.pessoas_certificadas(p.id) < 1 then return false; end if;
  update public.parceiros set select_desde = now() where id = p.id;
  perform public._criar_link_cliente(p.id);
  perform public.garantir_link_indicacao(p.id);
  perform public.notificar_parceiro(p.id, 'select_liberado', 'Agora vocês são parceiros Select',
    'Termos aceitos, curso concluído e prova feita. O link de afiliado da sua empresa está liberado: copie em Indicar e mande para os seus clientes.',
    '/parceiro/indicar');
  perform public.notificar_responsavel(p.id, 'select_liberado', 'Novo parceiro Select',
    format('%s aceitou os termos, concluiu o curso e passou na prova. O link de afiliado foi liberado.', p.nome_fantasia),
    '/app/parceiros/' || p.id || '?aba=nivel');
  -- Um cliente pode ter feito a reunião antes da prova: confere o próximo nível na hora
  perform public.verificar_subida_nivel(p.id);
  return true;
end $$;
revoke all on function public.conferir_select(uuid) from public, anon, authenticated;

create or replace function public.trg_conferir_select()
 returns trigger language plpgsql security definer set search_path to 'public'
as $$
begin
  if tg_table_name = 'certificados' then
    if new.ativo then perform public.conferir_select(new.parceiro_id); end if;
  else
    perform public.conferir_select(new.id);
  end if;
  return null;
end $$;
revoke all on function public.trg_conferir_select() from public, anon, authenticated;
drop trigger if exists t_certificado_select on public.certificados;
create trigger t_certificado_select after insert or update of ativo on public.certificados
  for each row execute function public.trg_conferir_select();
drop trigger if exists t_parceiros_select on public.parceiros;
create trigger t_parceiros_select after update of data_assinatura, tipo_parceria on public.parceiros
  for each row when (new.data_assinatura is not null and new.tipo_parceria = 'comercial' and new.select_desde is null)
  execute function public.trg_conferir_select();

-- 3. O link de afiliado do parceiro comercial só existe a partir do Select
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
    raise exception 'O link de afiliado é liberado no nível Select: conclua o curso Como vender a Wise Makers e passe na prova final.' using errcode = 'P0001';
  end if;
  return public._criar_link_cliente(p_parceiro);
end $function$;

-- 4. O caminho até o Select, em três passos, para o parceiro e para a ficha na Wise.
-- O progresso é o da própria pessoa; na ficha da Wise, o de quem está mais adiantado na empresa.
create or replace function public.caminho_select(p_parceiro uuid default null)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $$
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
      'pessoa', case when v_eu is distinct from p.id then (select nome from public.perfis where id = v_pessoa) end),
    'prova', jsonb_build_object('feito', v_cert.emitido_em is not null, 'em', v_cert.emitido_em, 'por', v_cert.nome_pessoa,
      'perguntas', (select count(*) from public.trilha_perguntas where trilha_id = t.id), 'nota_minima', t.nota_minima,
      'ultima_nota', v_tent.nota,
      'libera_em', case when v_tent.created_at > now() - make_interval(hours => v_horas)
                        then v_tent.created_at + make_interval(hours => v_horas) end));
end $$;
revoke all on function public.caminho_select(uuid) from public, anon;
grant execute on function public.caminho_select(uuid) to authenticated;

-- 5. Subida de nível, revisão e requisitos: nada acontece antes do Select
create or replace function public.verificar_subida_nivel(p_parceiro uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.parceiros;
  v_alvo text;
  n text;
  v_nome text;
  v_msg text;
begin
  select * into p from public.parceiros where id = p_parceiro;
  if p.tipo_parceria <> 'comercial' or p.nivel is null or p.select_desde is null or not public.parceiro_assinado(p.id) or p.nivel = 'A' then return null; end if;
  foreach n in array array['A', 'B'] loop
    if n < p.nivel and v_alvo is null and (public.cumpre_nivel(p.id, n) ->> 'cumpre')::boolean then
      v_alvo := n;
    end if;
  end loop;
  if v_alvo is null then return null; end if;
  update public.parceiros set nivel = v_alvo, nivel_ajuste_motivo = 'Subida por resultado', em_observacao_ate = null where id = p.id;
  insert into public.revisoes_nivel (parceiro_id, trimestre, nivel_no_inicio, resultado, detalhes, motivo)
  values (p.id, to_char(public.hoje(), 'YYYY-"T"Q'), p.nivel, 'subida', public.cumpre_nivel(p.id, v_alvo), 'Subida por resultado');
  v_nome := case v_alvo when 'A' then 'Elite' else 'Premium' end;
  if v_alvo = 'A' then
    if not exists (select 1 from public.ciclos_base_ativa where parceiro_id = p.id and estado in ('fila', 'em_ciclo')) then
      insert into public.ciclos_base_ativa (parceiro_id) values (p.id);
    end if;
    insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id)
    values (p.id, 'Conversa de entrada no Base Ativa: data do primeiro encontro e responsável do parceiro',
            public.add_dias_uteis(public.hoje(), 5), p.responsavel_id);
    v_msg := 'Parabéns! A Wise fechou contrato com 5 clientes indicados por vocês, e a parceria passou para o nível Elite. A Wise vai combinar com vocês o início do programa Base Ativa.';
  else
    insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id)
    values (p.id, 'Começar a indicar o parceiro aos clientes da Wise (nível Premium)', public.add_dias_uteis(public.hoje(), 5), p.responsavel_id);
    v_msg := 'Parabéns! Um cliente indicado por vocês fez a primeira reunião com a Wise, e a parceria passou para o nível Premium. A partir de agora, a Wise também indica a sua empresa aos clientes dela.';
  end if;
  perform public.notificar_parceiro(p.id, 'nivel_subida', 'Novo nível no Wise Partners', v_msg, '/parceiro/regras');
  perform public.notificar_responsavel(p.id, 'nivel_subida', 'Subida de nível por resultado',
    format('%s passou para %s por resultado.%s', p.nome_fantasia, v_nome,
           case when v_alvo = 'A' then ' Entrou na fila do Base Ativa.' else ' A Wise passa a indicar o parceiro.' end),
    '/app/parceiros/' || p.id || '?aba=nivel');
  return v_alvo;
end $function$;

create or replace function public.revisao_trimestral(p_ref date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ref date := coalesce(p_ref, public.hoje());
  v_tri text := to_char(v_ref, 'YYYY-"T"Q');
  v_prox date := (date_trunc('quarter', v_ref) + interval '3 months')::date;
  r record;
  v_res jsonb;
  v_result text;
  n int := 0;
begin
  for r in select * from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial' and public.parceiro_assinado(p.id) and p.nivel is not null and p.select_desde is not null
             and not exists (select 1 from public.revisoes_nivel x where x.parceiro_id = p.id and x.trimestre = v_tri and x.resultado <> 'subida') loop
    perform public.verificar_subida_nivel(r.id);
    select * into r from public.parceiros_visiveis() where id = r.id;
    if r.status_atividade = 'pausado' then
      insert into public.revisoes_nivel (parceiro_id, trimestre, nivel_no_inicio, resultado, motivo)
      values (r.id, v_tri, r.nivel, 'isento', 'Parceiro pausado');
    elsif v_ref - r.data_assinatura < public.config_int('isencao_revisao_dias', 180) then
      insert into public.revisoes_nivel (parceiro_id, trimestre, nivel_no_inicio, resultado, motivo)
      values (r.id, v_tri, r.nivel, 'isento', format('Assinado há menos de %s dias', public.config_int('isencao_revisao_dias', 180)));
    else
      v_res := public.cumpre_nivel(r.id, r.nivel, date_trunc('quarter', v_ref)::date);
      if (v_res->>'cumpre')::boolean then
        v_result := 'cumpre';
        update public.parceiros set em_observacao_ate = null where id = r.id;
      elsif r.em_observacao_ate is not null and r.nivel <> 'C' then
        v_result := 'proposta_rebaixamento';
        perform public.notificar_responsavel(r.id, 'proposta_rebaixamento', 'Proposta de rebaixamento',
          format('%s segue sem cumprir os requisitos do nível depois de um trimestre em observação. Confirme ou mantenha o nível, com motivo.', r.nome_fantasia),
          '/app/parceiros/' || r.id || '?aba=nivel');
      elsif r.nivel = 'C' and r.em_observacao_ate is not null then
        v_result := 'observacao';
      else
        v_result := 'observacao';
        update public.parceiros set em_observacao_ate = v_prox where id = r.id;
        perform public.notificar_parceiro(r.id, 'nivel_observacao', 'Nível em observação',
          format('Neste trimestre vocês não cumpriram todos os requisitos do nível atual. Até %s, confira o que falta em "Meu nível".', to_char(v_prox, 'DD/MM/YYYY')),
          '/parceiro/nivel');
        perform public.notificar_responsavel(r.id, 'nivel_observacao', 'Parceiro em observação',
          format('%s entrou em observação até %s.', r.nome_fantasia, to_char(v_prox, 'DD/MM/YYYY')), '/app/parceiros/' || r.id || '?aba=nivel');
      end if;
      insert into public.revisoes_nivel (parceiro_id, trimestre, nivel_no_inicio, resultado, detalhes)
      values (r.id, v_tri, r.nivel, v_result, v_res);
    end if;
    n := n + 1;
  end loop;
  return n;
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
          v_falta := v_falta || case when p_nivel = 'C' then 'Concluir o curso Como vender a Wise Makers e passar na prova final'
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

insert into public.requisitos_nivel (nivel, grupo, regra, descricao, vigente_desde, versao) values
  ('C', 'resultado', '{}', 'Nenhum requisito', '2026-12-23', 3),
  ('C', 'capacitacao', '{"pessoas_certificadas": 1}', 'Curso Como vender a Wise Makers concluído e prova final aprovada, por pelo menos uma pessoa da empresa', '2026-12-23', 3),
  ('C', 'regras', '{"termos": true}', 'Termos de serviço aceitos', '2026-12-23', 3)
on conflict do nothing;

create or replace function public.meu_nivel()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.parceiros;
  v_acima text;
begin
  select * into p from public.parceiros where id = coalesce(public.parceiro_atual(), null);
  if p.id is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  v_acima := case when p.select_desde is null then 'C' else case p.nivel when 'C' then 'B' when 'B' then 'A' else null end end;
  return jsonb_build_object(
    'nivel', p.nivel, 'tipo', p.tipo_parceria, 'assinado', public.parceiro_assinado(p.id), 'select_desde', p.select_desde,
    'entregas', (select n.entregas from public.niveis n where n.tipo_parceria = 'comercial' and n.codigo = p.nivel and p.tipo_parceria = 'comercial'),
    'wise_hub', coalesce((select n.wise_hub from public.niveis n where n.tipo_parceria = 'comercial' and n.codigo = p.nivel and p.tipo_parceria = 'comercial'), false),
    'em_observacao_ate', p.em_observacao_ate,
    'atual', case when p.nivel is not null and p.tipo_parceria = 'comercial' then public.cumpre_nivel(p.id, p.nivel) end,
    'acima', case when v_acima is not null and p.tipo_parceria = 'comercial' then public.cumpre_nivel(p.id, v_acima) end,
    'resultado', case when p.tipo_parceria = 'comercial' then public.resultado_nivel(p.id) end);
end $function$;

create or replace function public.situacao_nivel(p_parceiro uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p public.parceiros;
begin
  if not (public.is_parcerias() or public.is_consultor()) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = p_parceiro;
  return jsonb_build_object(
    'nivel', p.nivel, 'select_desde', p.select_desde, 'nivel_entrada', p.nivel_entrada, 'em_observacao_ate', p.em_observacao_ate,
    'niveis', jsonb_build_object('C', public.cumpre_nivel(p.id, 'C'), 'B', public.cumpre_nivel(p.id, 'B'), 'A', public.cumpre_nivel(p.id, 'A')),
    'regua', public.regua_status(p.id),
    'faixa', (select to_jsonb(f) from public.faixas f where f.parceiro_id = p.id));
end $function$;

-- 6. Selo na Comunidade: Select, Premium e Elite só para quem já passou do caminho
create or replace function public.comunidade_parceiros()
 RETURNS TABLE(parceiro_id uuid, nome text, logo_caminho text, banner_caminho text, tipo text, categoria text, categorias text[], chamada text, o_que_faz text, para_quem text, nivel text, cliente_grupo boolean, ofertas integer, condicoes integer, ano_fundacao integer, clientes_ativos integer, cidade text, uf text, propria boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with acesso as (select public.is_interno() or public.pode_ver_catalogo() as ver, public.parceiro_atual() as eu),
  oferta as (
    select o.parceiro_id, count(*)::int n, count(*) filter (where nullif(btrim(o.condicao), '') is not null)::int c
      from public.ofertas_hub o
     where o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())
     group by o.parceiro_id),
  base as (select p.*, public._pagina(p) pg from public.parceiros_visiveis() p where public.na_comunidade(p))
  select p.id, p.nome_fantasia, p.logo_caminho, p.banner_caminho, p.tipo_parceria,
         (select c.nome from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
           where pc.parceiro_id = p.id order by pc.principal desc, c.nome limit 1),
         coalesce((select array_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                    join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '{}'),
         p.pg->>'chamada', p.pg->>'o_que_faz', p.pg->>'para_quem',
         case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null and p.select_desde is not null then
           case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
         p.cliente_grupo, coalesce(o.n, 0),
         case when a.ver or p.id = a.eu then coalesce(o.c, 0) else 0 end,
         (p.pg->>'ano_fundacao')::int, (p.pg->>'clientes_ativos')::int,
         p.cidade, p.uf, p.id = a.eu
    from acesso a, base p
    left join oferta o on o.parceiro_id = p.id
   where public.is_interno() or a.eu is not null
   order by (p.data_assinatura is not null and p.tipo_parceria = 'comercial') desc, coalesce(o.n, 0) desc, p.nome_fantasia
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
    'parceiro_id', p.id, 'nome', p.nome_fantasia, 'logo_caminho', p.logo_caminho, 'banner_caminho', p.banner_caminho, 'site', p.site, 'cidade', p.cidade, 'uf', p.uf,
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
                  'condicao', case when v_ver or p.id = v_eu then o.condicao end,
                  'como_usar', case when v_ver or p.id = v_eu then o.como_usar end) order by o.validada_em desc nulls last)
                from public.ofertas_hub o
               where o.parceiro_id = p.id and o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())), '[]'::jsonb),
    'condicoes_liberadas', v_ver or p.id = v_eu,
    'propria', p.id = v_eu,
    'pode_contatar', v_eu is not null and p.id <> v_eu
  );
end $function$;

create or replace function public.acesso_comunidade()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when p.id is null then jsonb_build_object('empresa', false) else jsonb_build_object(
    'empresa', true,
    'parceiro_programa', p.tipo_parceria <> 'cliente',
    'cliente_grupo', p.cliente_grupo,
    'cliente_hub', p.tipo_parceria = 'cliente' and p.parceiro_origem_id is not null,
    'jornada', p.tipo_parceria = 'cliente' and exists (select 1 from public.indicacoes i where i.empresa_id = p.id and i.sentido = 'parceiro_para_grupo'),
    'tem_plano', exists (select 1 from public.planos_empresa pl where pl.parceiro_id = p.id and pl.situacao = 'publicado'),
    'nivel', case when p.tipo_parceria = 'cliente' or p.data_assinatura is null or (p.tipo_parceria = 'comercial' and p.select_desde is null) then null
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
$function$;

-- 7. Etapas do onboarding na ordem do caminho: acesso, termos, curso, prova, anúncio, link, primeiro cliente e diagnóstico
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
    select 3, 'minicurso', 'Concluir o curso Como vender a Wise Makers', 'parceiro', true, v_curso is not null, v_curso
    union all
    select 4, 'prova', 'Passar na prova final do curso', 'parceiro', true, v_prova is not null, v_prova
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

-- O link antigo de indicação (/i/) também espera o Select
create or replace function public.iniciar_onboarding(p_parceiro uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.parceiros;
  v_tarefas jsonb;
  t jsonb;
  v_hoje date := public.hoje();
  v_prazo date := public.add_dias_uteis(v_hoje, 2);
  v_dias int := public.config_int('onboarding_dias', 90);
begin
  select * into p from public.parceiros where id = p_parceiro;
  if p.tipo_parceria = 'comercial' then
    select tarefas_onboarding into v_tarefas from public.niveis where tipo_parceria = 'comercial' and codigo = p.nivel;
  else
    v_tarefas := public.config('tarefas_onboarding_institucional');
  end if;
  if not exists (select 1 from public.tarefas_onboarding where parceiro_id = p.id) then
    for t in select * from jsonb_array_elements(coalesce(v_tarefas, '[]'::jsonb)) loop
      insert into public.tarefas_onboarding (parceiro_id, descricao, prazo, responsavel_id)
      values (p.id, t #>> '{}', v_prazo, p.responsavel_id);
    end loop;
  end if;
  perform public.gerar_contrapartidas(p.id);
  perform public.gerar_acoes_wise(p.id);
  if p.tipo_parceria = 'comercial' and p.nivel = 'A' and not exists (
    select 1 from public.ciclos_base_ativa where parceiro_id = p.id and estado in ('fila', 'em_ciclo')
  ) then
    insert into public.ciclos_base_ativa (parceiro_id) values (p.id);
  end if;

  -- Plano de 90 dias (Apêndice F): só parceria comercial
  if p.tipo_parceria = 'comercial' and not exists (select 1 from public.planos_onboarding where parceiro_id = p.id) then
    insert into public.planos_onboarding (parceiro_id, inicio, prazo_final) values (p.id, v_hoje, v_hoje + v_dias);
    insert into public.marcos_onboarding (parceiro_id, tipo, prazo)
      select p.id, mc.tipo, v_hoje + coalesce(mc.dias, v_dias) from public.marcos_onboarding_config mc order by mc.ordem;
  end if;
  if p.tipo_parceria = 'comercial' and p.select_desde is not null then
    perform public.garantir_link_indicacao(p.id);
  end if;
end $function$;

-- E a Wise também não gera esse link antes do Select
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
    raise exception 'O link é liberado no nível Select: termos aceitos, curso concluído e prova aprovada.' using errcode = 'P0001';
  end if;
  select * into v_ant from public.links_indicacao where parceiro_id = p_parceiro and ativo;
  update public.links_indicacao set ativo = false, revogado_em = now() where parceiro_id = p_parceiro and ativo;
  v_token := public.gerar_token_rfp();
  insert into public.links_indicacao (parceiro_id, token, empresas)
  values (p_parceiro, v_token, coalesce(p_empresas, v_ant.empresas, '{wise}'));
  return v_token;
end $function$;

-- O cadastro pelo link aceita também o nome curto (o que Indicar entrega), não só o código interno
create or replace function public.cadastrar_cliente_parceiro(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  select * into v_link from public.links_cliente where (codigo = lower(btrim(p->>'codigo')) or apelido = lower(btrim(p->>'codigo'))) and ativo;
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
end $function$;

-- 8. Aceite dos termos: a parceria começa, o Select vem depois do curso e da prova
create or replace function public.termos_aceitar(p_versao integer, p_frase text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_pid uuid := public.parceiro_atual(); p public.parceiros; eu public.perfis; t jsonb; v_id uuid; v_h jsonb; v_primeiro boolean;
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
  v_primeiro := not exists (select 1 from public.termos_aceites where parceiro_id = v_pid);
  select * into eu from public.perfis where id = auth.uid();
  v_h := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}');
  insert into public.termos_aceites (parceiro_id, perfil_id, nome, email, versao, hash, frase, ip, navegador)
  values (v_pid, eu.id, eu.nome, eu.email, p_versao, t->>'hash', p_frase,
          nullif(left(btrim(split_part(coalesce(v_h->>'x-forwarded-for', v_h->>'x-real-ip', ''), ',', 1)), 60), ''),
          left(v_h->>'user-agent', 300))
  returning id into v_id;
  insert into public.aprovacoes (parceiro_id, tipo, aprovado_por, observacao)
  values (v_pid, 'aceite_eletronico', null,
          format('Termos de serviço versão %s aceitos no portal por %s (%s).', p_versao, eu.nome, eu.email));
  -- Primeiro aceite sem contrato anterior: a parceria começa e o onboarding também. O Select e o link vêm com o curso e a prova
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
             then '%s aceitou os termos no portal. O onboarding começou. Faltam o curso e a prova para o nível Select e o link de afiliado.'
             else '%s aceitou os termos no portal. A parceria começou e o onboarding também.' end, eu.nome)
      else format('%s aceitou a versão %s dos termos no portal.', eu.nome, p_versao) end,
    '/app/parceiros/' || v_pid || '?aba=contrato');
  return v_id;
end $function$;

-- 9. Termos de serviço, versão 3: início da parceria, link e nível Select
insert into public.termos_servico (versao, titulo, texto, vigente_desde)
select 3, 'Termos de serviço do Programa Wise Partners', $termos$## Termos de serviço do Programa Wise Partners

Estes termos valem entre a Wise Makers e a empresa que participa do Programa Wise Partners (a Parceira), no Brasil ou em outro país. Eles substituem o contrato de parceria e o termo de adesão anteriores. A Parceira aceita estes termos no portal Wise Partners, tocando em "Aceito os termos de serviço". O aceite tem o mesmo valor de uma assinatura. Quem aceita declara que pode representar a Parceira.

## 1. O programa

O Programa Wise Partners é uma parceria de indicação e cooperação entre a Wise Makers, as empresas do grupo dela (hoje Tríade e Swallow) e empresas que atendem o mesmo público. A parceria funciona nos dois sentidos:

a) a Parceira apresenta clientes dela à Wise Makers e às empresas do grupo, e a Wise conduz a venda e a entrega;

b) a Wise Makers apresenta clientes dela à Parceira, e a Parceira conduz a venda e a entrega.

A Parceira também tem uma página na Comunidade Wise Partners, a vitrine de soluções do programa, e acesso ao portal, às regras, à capacitação e ao acompanhamento das indicações.

Entidades como associações, federações e universidades participam como parceiras institucionais: divulgam o programa e convidam as empresas que reúnem. Para elas valem estes termos, sem níveis e sem comissão, salvo combinação por escrito; as contrapartidas de cada lado são combinadas por escrito com a Wise.

## 2. Início da parceria

A parceria começa quando a Parceira aceita estes termos no portal. Nesse dia o acesso ao curso e o onboarding começam.

Para entrar no nível Select e receber o link de afiliado, a Parceira cumpre três passos:

a) aceita estes termos;

b) conclui o curso Como vender a Wise Makers, no portal;

c) passa na prova final do curso, com pelo menos 70% de acertos. A prova pode ser refeita, sem limite de tentativas.

Basta que uma pessoa da empresa conclua o curso e passe na prova. O nível e o link são liberados no portal na mesma hora. As empresas que já eram parceiras antes desta versão mantêm o nível e o link que tinham.

A Wise Makers pode recusar ou encerrar a participação de empresas fora do perfil atendido ou que não sigam estes termos.

## 3. Custos

Não há custo, mensalidade nem taxa para a Parceira participar do programa.

## 4. Clientes que a Parceira apresenta à Wise

A Parceira indica pelo seu link de afiliado, liberado no nível Select, pelo registro no portal ou no grupo de WhatsApp da parceria, com a empresa, a pessoa de contato e a necessidade. A Wise confere se o cliente está no perfil e faz o primeiro contato em até 2 dias úteis.

O gerente de parcerias da Wise conduz a venda: o diagnóstico, a apresentação do plano de ação e da proposta, a negociação e o fechamento. A Parceira acompanha cada indicação no portal. Quando for útil para a venda, a Wise cria um grupo de WhatsApp com o cliente e a Parceira.

## 5. Comissão paga pela Wise à Parceira

Quando um cliente indicado pela Parceira contrata uma empresa do grupo, a Parceira recebe:

a) Wise Makers: 6% das vendas pontuais da jornada de consultoria (mês 1 e mês 2) e 40% da primeira mensalidade do contrato contínuo;

b) Tríade: 40% da primeira parcela;

c) Swallow: 6% do valor do projeto.

A comissão incide uma vez por cliente novo, não incide sobre renovações e é paga depois que o pagamento do cliente compensar. O diagnóstico gratuito e o acesso do cliente ao portal Wise Partners não geram comissão. Os percentuais em vigor ficam publicados em Regras, no portal.

## 6. Clientes que a Wise apresenta à Parceira

A Wise apresenta à Parceira clientes que precisam da solução dela, normalmente num grupo de WhatsApp com o cliente. A Parceira conduz a venda e informa o andamento no portal, em até 5 dias úteis depois de cada apresentação e a cada mudança relevante: contato feito, reunião, proposta, negociação, fechamento ou perda.

A comissão da Wise segue o programa de parceiros que a Parceira já usa com outros parceiros. Quando a Parceira não tiver programa próprio, as partes combinam o percentual por escrito, no portal, por e-mail ou por WhatsApp, antes da apresentação. A comissão da Wise é paga depois que o pagamento do cliente à Parceira compensar.

## 7. Pagamento das comissões

As comissões são calculadas em reais e pagas à empresa titular da parceria, sem repasse mínimo e sem devolução:

a) Parceira no Brasil: na conta da empresa, contra nota fiscal;

b) Parceira em outro país: por transferência internacional para a conta da empresa, contra a fatura ou o documento fiscal equivalente do país dela.

Cada parte responde pelos impostos e pelas tarifas bancárias que a lei do seu país atribui a ela.

## 8. Proteção da indicação

A indicação fica protegida por 180 dias desde a última interação registrada. Nesse prazo, vale o primeiro registro, pelo link, pelo portal ou pela mensagem no grupo de WhatsApp. Se o cliente já estava em negociação com a empresa que recebe a indicação, não há comissão.

## 9. Níveis

O programa tem três níveis, e a Parceira sobe de um para o outro pelo resultado da parceria:

a) Select: quando a Parceira aceita estes termos, conclui o curso Como vender a Wise Makers e passa na prova final. O nível Select libera o link de afiliado;

b) Premium: quando um cliente indicado pela Parceira faz a primeira reunião com a Wise Makers. A partir daí, a Wise Makers também indica a Parceira aos clientes dela;

c) Elite: quando a Wise Makers fecha contrato com 5 clientes indicados pela Parceira e a carteira da Parceira tem pelo menos 50 empresas no perfil atendido pela Wise. A carteira é informada pela Parceira e conferida pela Wise. O nível Elite dá acesso ao programa Base Ativa.

O nível sobe sozinho, assim que o portal registra o resultado. Os benefícios de cada nível ficam em Regras, no portal. Descer de nível é uma decisão da Wise, conversada com a Parceira.

## 10. Natureza das entregas

As entregas das duas partes são obrigação de meio. Não há garantia de volume de indicações, de vendas ou de resultado. Cada parte responde sozinha pela venda e pela entrega que fizer ao cliente.

## 11. Exclusividade e metas

Não há exclusividade em nenhum sentido e não há meta mínima de indicações.

## 12. Dados e conversas

Cada parte trata os dados dos clientes conforme a Lei nº 13.709/2018 (LGPD) e a lei de proteção de dados do país da Parceira, quando houver, e a política de privacidade do portal. A Wise não recebe a lista de clientes da Parceira.

As mensagens dos grupos de WhatsApp criados para a parceria e para as vendas em conjunto ficam registradas no portal, para o acompanhamento das oportunidades. A Parceira vê no portal o andamento dos clientes que indicou. Cada parte usa essas informações apenas para a venda em conjunto, mantém sigilo e não as repassa a terceiros.

## 13. Marca e página na Comunidade

Cada parte pode usar o nome e a marca da outra para divulgar a parceria. A Parceira autoriza a publicação do seu nome, logotipo, descrição e soluções na Comunidade Wise Partners e nas páginas do seu link, e responde pelas informações que fornecer. A retirada acontece em até 10 dias quando solicitada.

## 14. Confidencialidade e não aliciamento

As condições comerciais são confidenciais durante a parceria e por 2 anos depois do encerramento. Nenhuma das partes alicia profissionais nem clientes da outra durante a parceria e por 6 meses depois.

## 15. Mudanças nestes termos

A Wise pode atualizar estes termos e as regras do programa. A nova versão é publicada no portal com 30 dias de antecedência e pede um novo aceite. Mudanças não afetam indicações já registradas nem comissões já geradas.

## 16. Vigência e encerramento

Prazo indeterminado, a partir do aceite. Qualquer das partes pode encerrar a parceria a qualquer momento, com aviso de 30 dias, sem multa. As comissões já geradas continuam devidas.

## 17. Lei e foro

Estes termos seguem a lei brasileira e são escritos em português, que prevalece sobre qualquer tradução. Fica eleito o foro de Maringá, Paraná, inclusive para a Parceira de outro país.$termos$, '2026-12-23'
where not exists (select 1 from public.termos_servico where versao = 3);

update public.config_landing set termo_texto = (select texto from public.termos_servico where versao = 3), termo_versao = '2026-12-23'
 where id = 1;

-- 10. Aula 6 do curso: o texto do nível Select pela regra nova
update public.trilha_modulos set texto = replace(replace(texto,
    'Select: começa com o aceite dos termos de serviço. Você já pode indicar e receber comissão.',
    'Select: termos de serviço aceitos, este curso concluído e a prova final aprovada. É o que libera o seu link de afiliado, com comissão por indicação.'),
    'O Select é o começo: você aceita os termos de serviço e já tem o link, o portal, o curso e a comissão.',
    'O Select vem com três passos: aceitar os termos de serviço, concluir este curso e passar na prova final. Ele libera o seu link de afiliado, com comissão por indicação.')
 where ordem = 6 and trilha_id = (select id from public.trilhas where chave = 'como_vender');

update public.trilha_modulos set texto = replace(texto,
    'Com 70% de acertos, o certificado sai na hora. Depois, pegue o seu link',
    'Com 70% de acertos, o certificado sai na hora, a sua empresa vira parceira Select e o link de afiliado é liberado. Depois, pegue o seu link')
 where ordem = 6 and trilha_id = (select id from public.trilhas where chave = 'como_vender');
