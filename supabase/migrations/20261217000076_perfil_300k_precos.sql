-- 17/12/2026: perfil para a reunião de diagnóstico e oferta paga novos.
-- 1. Faixas de faturamento com o corte em R$ 300 mil por mês. A ordem passa a ser o piso da faixa em milhares,
--    então as faixas antigas continuam válidas e se comparam certo com as novas (250 mil fica abaixo de 300 mil).
-- 2. Perfil: a partir de 2 vendedores e R$ 300 mil de faturamento por mês.
-- 3. Preços: projeto de escopo fechado de 1 mês (4 sessões) R$ 8.000 e de 2 meses R$ 14.000;
--    projeto contínuo desde o primeiro mês, quinzenal R$ 4.500 por mês (semanal R$ 7.500 fica no código).

create or replace function public.faixa_faturamento_ordem(p text) returns int
language sql immutable as $$
  select case p
    when 'ate_100k' then 0 when 'ate_130k' then 0 when 'ate_150k' then 0
    when '100k_250k' then 100 when '130k_250k' then 130 when '150k_300k' then 150
    when '250k_500k' then 250 when '300k_500k' then 300
    when '500k_1m' then 500 when '1m_5m' then 1000 when 'acima_5m' then 5000 end
$$;

update public.config_landing_cliente
   set icp_min_vendedores = 2, icp_faturamento_min = '300k_500k',
       preco_mes1 = 8000, preco_mes1_tabela = 8000, preco_mes2 = 14000, preco_continuidade = 4500
 where id = 1;

-- Contínuo semanal (R$ 7.500 por mês) guardado no banco e devolvido na jornada da área logada
alter table public.config_landing_cliente add column if not exists preco_continuidade_semanal numeric(12,2) not null default 7500
  check (preco_continuidade_semanal >= 0);

create or replace function public.jornada_wise() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'diagnostico', c.valor_diagnostico + c.valor_hub, 'preco_mes1', c.preco_mes1, 'preco_mes1_tabela', c.preco_mes1_tabela,
    'preco_mes2', c.preco_mes2, 'preco_continuidade', c.preco_continuidade, 'preco_semanal', c.preco_continuidade_semanal,
    'pct_pontual', e.pct_parceiro_pontual, 'pct_continuo', e.pct_parceiro)
  from public.config_landing_cliente c, public.empresas_grupo e
  where c.id = 1 and e.codigo = 'wise'
$$;
revoke execute on function public.jornada_wise() from public, anon;
grant execute on function public.jornada_wise() to authenticated;
