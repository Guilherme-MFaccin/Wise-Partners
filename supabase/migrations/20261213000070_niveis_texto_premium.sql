-- Migração 70 (13/12/2026): texto do que falta para o Premium, no Regras do parceiro, em frase completa.
-- Copia de cumpre_nivel da migração 69, só com essa mensagem mudada.
CREATE OR REPLACE FUNCTION public.cumpre_nivel(p_parceiro uuid, p_nivel text, p_ref date DEFAULT NULL::date)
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
        if v_cert < coalesce((rq.regra->>'pessoas_certificadas')::int, 0) then
          v_ok := false; v_falta := v_falta || format('%s pessoas certificadas (hoje: %s)', rq.regra->>'pessoas_certificadas', v_cert);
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
