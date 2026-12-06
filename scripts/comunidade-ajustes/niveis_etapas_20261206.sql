-- Níveis e etapas das empresas reais (06/12/2026, pedido do gerente de parcerias). Rodar como sistema, em transação.
-- Fora as contas de demonstração (marca demonstracao), que não são tocadas.
begin;

-- 1. Nível: todas as empresas no nível de entrada (Select; nas institucionais, Institucional C), menos a PluggMe Hub, em Premium.
--    O motivo impede que o nível sugerido pelo scorecard volte a sobrescrever o nível escolhido.
update public.parceiros
   set nivel = case when id = '969ac282-f078-4db0-ac22-667191d46cec' then 'B' else 'C' end,
       nivel_ajuste_motivo = 'Nível definido pela gestão em 06/12/2026'
 where not demonstracao;

-- 2. Etapas que avançaram nas conversas de novembro e dezembro (WhatsApp e reuniões).
create temp table _etapa (id uuid primary key, etapa text not null, desde date not null) on commit drop;
insert into _etapa values
  ('5d4c376f-c422-486e-9675-7ea226204ed2', 'qualificacao', date '2026-11-25'),  -- Agendor: reunião de proposta com a Hidromatic, cliente indicado pela Wise, em 25/11
  ('3d53f29a-9417-4b49-953d-8a5cafe4d620', 'reuniao_realizada', date '2026-11-16'),  -- BAS Asesores y Asociados: videochamada de alinhamento de parceria em 16/11
  ('5936c40b-6db9-490a-a870-14fb32faa237', 'proposta_decisor', date '2026-11-05'),  -- Bioma Equilíbrio: proposta feita (Base Ativa) e conversa no WhatsApp até 05/11
  ('efae9330-0a34-43df-af0c-c3291f8fbf2f', 'reuniao_agendada', date '2026-11-17'),  -- Ecoty: reunião proposta pelo Wendrius para quinta às 10h, sem registro de que aconteceu
  ('feb14d29-b983-46f9-8f88-a7aa97e35823', 'reuniao_realizada', date '2026-11-19'),  -- In Growth: alinhamento de parceria em 19/11 e call com a Pinheiro Papéis em 23/11
  ('fc669fee-7cbf-4f5b-ae53-e74a2f00f16c', 'retornou', date '2026-11-17'),  -- InteliDesk: Saulo respondeu em 16/11 e 17/11, horário da reunião não confirmado
  ('21cc54ff-f2da-4dd1-8cb1-4f3c2027f4e6', 'proposta_decisor', date '2026-11-10'),  -- Marcomim Advocacia Empresarial: videochamada em 10/11 e modelo de parceria enviado, aguardando o Nicolas
  ('271de8f6-0f34-45f9-b9c7-451e1721e836', 'reuniao_realizada', date '2026-11-18'),  -- Oferta Nacional: reunião presencial no Hug Café em 18/11
  ('969ac282-f078-4db0-ac22-667191d46cec', 'fechamento', date '2026-12-04'),  -- PluggMe Hub: abordagens conjuntas de clientes em andamento, contrato ainda não assinado
  ('ee672f79-e583-4de1-acea-c69bf961c187', 'reuniao_agendada', date '2026-12-04')  -- Starmeta IA: reunião remarcada para 07/12 às 15h
;

update public.parceiros p set etapa = e.etapa from _etapa e where e.id = p.id and p.etapa is distinct from e.etapa;
-- A etapa conta desde a data do fato, não desde hoje.
update public.parceiros p set etapa_desde = e.desde::timestamptz + interval '12 hours' from _etapa e where e.id = p.id;

-- 3. Último contato: a data mais recente entre o que já estava na ficha, os contatos registrados e as mensagens
--    da própria empresa nos grupos de WhatsApp ligados a ela. O status de atividade (ativo, morno, dormente) é recalculado
--    pelo gatilho a partir dessa data.
update public.parceiros p set ultimo_contato = n.d
  from (select p2.id, greatest(p2.ultimo_contato,
          (select max(pc.data::date) from public.pontos_contato pc where pc.parceiro_id = p2.id),
          (select max(m.enviada_em::date) from public.whatsapp_mensagens m join public.whatsapp_grupos g on g.jid = m.grupo_jid
            where g.parceiro_id = p2.id and not coalesce(m.de_mim, false))) d
          from public.parceiros p2 where not p2.demonstracao) n
 where n.id = p.id and n.d is not null and n.d is distinct from p.ultimo_contato;

-- Os demais campos não mudam; o gatilho recalcula o status de atividade em todas as linhas tocadas acima.
update public.parceiros set updated_at = now() where not demonstracao;

commit;
