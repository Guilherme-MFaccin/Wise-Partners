-- Migração 47 (30/11/2026): a jornada do diagnóstico em Resultados fica com três etapas (pediram, reunião feita, plano enviado).
-- A etapa "No perfil da reunião" saiu: em produção houve reunião com cliente fora do perfil, e o funil passava a crescer de uma
-- etapa para a seguinte. O resto da função é igual ao da migração 46.
create or replace function public.resultados_painel(p_inicio date, p_fim date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_dias int := p_fim - p_inicio + 1;
  v_ant_ini date := p_inicio - (p_fim - p_inicio + 1);
  v_ant_fim date := p_inicio - 1;
  v_chaves text[] := array['clientes_fechados', 'diagnosticos', 'candidatos', 'novos_parceiros', 'empresas', 'indicacoes_grupo', 'comissoes_pagas'];
  v_ind jsonb := '{}'::jsonb;
  k text;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_fim < p_inicio or v_dias > 1100 then raise exception 'Período inválido.' using errcode = 'P0001'; end if;
  foreach k in array v_chaves loop
    v_ind := v_ind || jsonb_build_object(k, jsonb_build_object(
      'atual', public._valor_indicador(k, p_inicio, p_fim),
      'anterior', public._valor_indicador(k, v_ant_ini, v_ant_fim),
      'serie', (select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
                  'valor', public._valor_indicador(k, m::date, (m + interval '1 month - 1 day')::date)) order by m)
                  from generate_series(date_trunc('month', p_fim::timestamp) - interval '11 months', date_trunc('month', p_fim::timestamp), interval '1 month') m)));
  end loop;
  return jsonb_build_object(
    'periodo', jsonb_build_object('inicio', p_inicio, 'fim', p_fim, 'anterior_inicio', v_ant_ini, 'anterior_fim', v_ant_fim),
    'indicadores', v_ind,
    -- Jornada do diagnóstico, em coorte: dos clientes que pediram o diagnóstico no período, quantos já tiveram a reunião e o plano
    'funil_indicacao', (select jsonb_build_array(
        jsonb_build_object('etapa', 'Pediram o diagnóstico', 'valor', count(*)),
        jsonb_build_object('etapa', 'Reunião feita', 'valor', count(*) filter (where c.status in ('reuniao_feita', 'diagnostico_feito'))),
        jsonb_build_object('etapa', 'Plano de ação enviado', 'valor', count(*) filter (where c.plano_enviado_em is not null or c.status = 'diagnostico_feito')))
      from public.cadastros_cliente c join public.parceiros_visiveis() p on p.id = c.parceiro_id
      where c.created_at::date between p_inicio and p_fim),
    -- Entrada de parceiros hoje: quantas empresas em cada etapa do funil
    'funil_parceiros', jsonb_build_array(
      jsonb_build_object('etapa', 'Cadastro pela página', 'valor', (select count(*) from public.cadastros_landing where status in ('fila', 'contatado', 'reuniao_marcada'))),
      jsonb_build_object('etapa', 'Primeiros contatos', 'valor', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial'
          and p.etapa in ('sem_contato', 'contato_feito', 'retornou'))),
      jsonb_build_object('etapa', 'Reuniões', 'valor', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial'
          and p.etapa in ('reuniao_agendada', 'reuniao_realizada', 'qualificacao'))),
      jsonb_build_object('etapa', 'Proposta e fechamento', 'valor', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial'
          and p.etapa in ('proposta_decisor', 'fechamento'))),
      jsonb_build_object('etapa', 'Onboarding e ativos', 'valor', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial'
          and p.etapa in ('onboarding', 'parceria_ativa')))),
    'atencao', jsonb_build_object(
      'cadastros_na_fila', (select count(*) from public.cadastros_landing where status = 'fila'),
      'reunioes_7_dias', (select count(*) from public.cadastros_cliente c join public.parceiros_visiveis() p on p.id = c.parceiro_id
          where c.reuniao_em >= now() and c.reuniao_em < now() + interval '7 days' and c.status not in ('descartado', 'reuniao_feita', 'diagnostico_feito')),
      'planos_atrasados', (select count(*) from public.cadastros_cliente c join public.parceiros_visiveis() p on p.id = c.parceiro_id
          where c.status = 'reuniao_feita' and c.plano_enviado_em is null and c.reuniao_em < now() - interval '2 days'),
      'comissoes_a_pagar', (select coalesce(sum(c.valor), 0) from public.comissoes c join public.parceiros_visiveis() p on p.id = c.parceiro_id where c.estado = 'a_pagar'))
  );
end $$;
revoke execute on function public.resultados_painel(date, date) from public, anon;
grant execute on function public.resultados_painel(date, date) to authenticated;
