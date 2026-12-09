-- Leads Wise (09/12/2026): Odonto Excellence e Império Grill passam para a Coleta de dados.
-- Roda uma vez na produção, DEPOIS da migração 20261209000067_leads_wise. Pode rodar de novo sem efeito.
--
-- Odonto Excellence: diagnóstico em 01/12, grupo criado em 02/12, lista de dados mandada no grupo em 08/12.
--   Dados até 15/12 (5 dias úteis depois da lista). O registro do diagnóstico e a lista já foram feitos.
-- Império Grill: diagnóstico em 08/12, dados combinados até 22/12. O registro do diagnóstico já foi feito.
--   A tarefa manual "Mandar no grupo a lista de perguntas do diagnóstico" dá lugar à tarefa automática da etapa,
--   que tem o mesmo objetivo e entra na cadência de follow-up.
begin;

update public.indicacoes set etapa = 'dados', dados_ate = date '2026-12-15'
 where id = 'a8210e77-41d6-442c-8195-9f8b7e74ef55' and etapa <> 'dados';
update public.indicacoes set etapa = 'dados', dados_ate = date '2026-12-22'
 where id = 'b0b43f28-4aba-4fbc-9937-b463145b0687' and etapa <> 'dados';

-- O que já foi feito antes da etapa existir: concluído como feito pela pessoa (não volta sozinho)
update public.tarefas t set status = 'feito', concluida_em = now()
 where t.indicacao_id in ('a8210e77-41d6-442c-8195-9f8b7e74ef55', 'b0b43f28-4aba-4fbc-9937-b463145b0687')
   and t.status = 'a_fazer' and t.chave_regra like 'oportunidade:%:dados:%:registrar';
update public.tarefas t set status = 'feito', concluida_em = now()
 where t.indicacao_id = 'a8210e77-41d6-442c-8195-9f8b7e74ef55'
   and t.status = 'a_fazer' and t.chave_regra like 'oportunidade:%:dados:%:lista';
update public.tarefas set status = 'cancelada'
 where indicacao_id = 'b0b43f28-4aba-4fbc-9937-b463145b0687' and status = 'a_fazer' and tipo = 'oportunidade_manual'
   and titulo = 'Mandar no grupo a lista de perguntas do diagnóstico da Império Grill';

-- Conferência: etapa, datas e tarefas abertas de cada um
select json_agg(x) from (
  select c.razao_social, i.etapa, i.dados_ate,
         (select json_agg(json_build_object('titulo', t.titulo, 'prazo', t.prazo) order by t.prazo)
            from public.tarefas t where t.indicacao_id = i.id and t.status not in ('feito', 'cancelada')) as abertas
    from public.indicacoes i join public.clientes c on c.id = i.cliente_id
   where i.id in ('a8210e77-41d6-442c-8195-9f8b7e74ef55', 'b0b43f28-4aba-4fbc-9937-b463145b0687')) x;

commit;
