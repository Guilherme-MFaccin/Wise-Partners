-- Migração 69 (13/12/2026): níveis pela regra nova, decidida pelo patrocinador em 12/12/2026.
--   Select: aceite dos termos de serviço. Toda parceria comercial começa aqui (a carteira deixa de definir o nível de entrada).
--   Premium: um cliente indicado pelo parceiro fez a primeira reunião com a Wise Makers. A Wise passa a indicar o parceiro.
--   Elite: a Wise Makers fechou contrato com 5 clientes indicados pelo parceiro e a carteira dele tem pelo menos 50 empresas no
--   perfil (campo carteira_icp, informado pelo parceiro e conferido pela Wise). O Elite dá acesso ao Base Ativa.
-- Contam só as indicações para a Wise Makers (Tríade e Swallow ficam fora), em qualquer data, e contrato fechado é a indicação
-- na etapa "fechada" (a partir do mês 1 da jornada). As regras ficam em requisitos_nivel e podem mudar sem migração.
-- Também: termos de serviço versão 2 (cláusulas 2, 5 e 9), entregas e tarefas de cada nível sem o Wise Hub antigo, Base Ativa
-- na subida para Elite, subida na hora em que a carteira muda e a aula 6 do curso com os níveis.

-- 1. Requisitos da regra nova, vigentes desde 13/12/2026 (as versões antigas ficam para o histórico das revisões)
insert into public.requisitos_nivel (nivel, grupo, regra, descricao, vigente_desde, versao) values
  ('C', 'resultado',   '{}', 'Nenhum requisito', '2026-12-13', 2),
  ('C', 'capacitacao', '{}', 'Nenhum requisito', '2026-12-13', 2),
  ('C', 'regras',      '{"termos": true}', 'Termos de serviço aceitos', '2026-12-13', 2),
  ('B', 'resultado',   '{"reunioes_wise": 1}', 'Um cliente indicado fez a primeira reunião com a Wise', '2026-12-13', 2),
  ('B', 'capacitacao', '{}', 'Nenhum requisito', '2026-12-13', 2),
  ('B', 'regras',      '{"termos": true}', 'Termos de serviço aceitos', '2026-12-13', 2),
  ('A', 'resultado',   '{"contratos_wise": 5, "carteira_perfil": 50}',
   '5 clientes indicados com contrato fechado com a Wise e carteira com pelo menos 50 empresas no perfil', '2026-12-13', 2),
  ('A', 'capacitacao', '{}', 'Nenhum requisito', '2026-12-13', 2),
  ('A', 'regras',      '{"termos": true}', 'Termos de serviço aceitos', '2026-12-13', 2);

-- 2. Números da regra nova: reuniões e contratos com a Wise (indicações do parceiro) e a carteira no perfil
create or replace function public.resultado_nivel(p_parceiro uuid, p_ref date default null)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select jsonb_build_object(
    'reunioes_wise', count(i.id) filter (where i.data_reuniao <= coalesce(p_ref, public.hoje())
                                          or i.etapa in ('dados', 'plano', 'proposta', 'negociacao', 'fechada')),
    'contratos_wise', count(i.id) filter (where i.etapa = 'fechada'),
    'carteira_perfil', (select p.carteira_icp from public.parceiros p where p.id = p_parceiro))
  from public.indicacoes i
  where i.parceiro_id = p_parceiro and i.sentido = 'parceiro_para_grupo'
    and (i.empresa_grupo_id is null or i.empresa_grupo_id = (select e.id from public.empresas_grupo e where e.codigo = 'wise'))
$function$;
revoke execute on function public.resultado_nivel(uuid, date) from public, anon, authenticated;

-- 3. Requisitos de um nível: entende as chaves novas (termos, reunioes_wise, contratos_wise, carteira_perfil) e mantém as antigas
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
            v_falta := v_falta || 'Um cliente indicado por você fazer a primeira reunião com a Wise'::text;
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

-- 4. Subida automática: na subida para Premium, a Wise passa a indicar o parceiro; na subida para Elite, o parceiro entra na fila do
--    Base Ativa. Em ambos, um próximo passo para o responsável na Wise.
CREATE OR REPLACE FUNCTION public.verificar_subida_nivel(p_parceiro uuid)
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
  if p.tipo_parceria <> 'comercial' or p.nivel is null or not public.parceiro_assinado(p.id) or p.nivel = 'A' then return null; end if;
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

-- A regra do FO-19 (22/11/2026: uma indicação fechada levava ao Elite e um diagnóstico ao Premium) sai: indicação fechada
-- e diagnóstico passam a conferir a regra nova, pelos requisitos vigentes
create or replace function public.recalcular_nivel_hub(p_parceiro uuid) returns text
 language plpgsql security definer set search_path to 'public'
as $function$
begin
  perform public.verificar_subida_nivel(p_parceiro);
  return (select nivel from public.parceiros where id = p_parceiro);
end $function$;
revoke execute on function public.recalcular_nivel_hub(uuid) from public, anon, authenticated;

-- Carteira atualizada (por exemplo, a conferência dos 50 no perfil): confere a subida na hora, sem esperar a rotina diária
create or replace function public.trg_parceiros_carteira_nivel() returns trigger
 language plpgsql security definer set search_path to 'public'
as $function$
begin
  perform public.verificar_subida_nivel(new.id);
  return null;
end $function$;
drop trigger if exists t_parceiros_carteira_nivel on public.parceiros;
create trigger t_parceiros_carteira_nivel after update of carteira_icp on public.parceiros
for each row when (new.carteira_icp is distinct from old.carteira_icp) execute function public.trg_parceiros_carteira_nivel();

-- 5. Meu nível (portal do parceiro): os números da regra nova
CREATE OR REPLACE FUNCTION public.meu_nivel()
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
  v_acima := case p.nivel when 'C' then 'B' when 'B' then 'A' else null end;
  return jsonb_build_object(
    'nivel', p.nivel, 'tipo', p.tipo_parceria, 'assinado', public.parceiro_assinado(p.id),
    'entregas', (select n.entregas from public.niveis n where n.tipo_parceria = 'comercial' and n.codigo = p.nivel and p.tipo_parceria = 'comercial'),
    'wise_hub', coalesce((select n.wise_hub from public.niveis n where n.tipo_parceria = 'comercial' and n.codigo = p.nivel and p.tipo_parceria = 'comercial'), false),
    'em_observacao_ate', p.em_observacao_ate,
    'atual', case when p.nivel is not null and p.tipo_parceria = 'comercial' then public.cumpre_nivel(p.id, p.nivel) end,
    'acima', case when v_acima is not null and p.tipo_parceria = 'comercial' then public.cumpre_nivel(p.id, v_acima) end,
    'resultado', case when p.tipo_parceria = 'comercial' then public.resultado_nivel(p.id) end);
end $function$;

-- 6. Toda parceria comercial entra no Select: a faixa da carteira deixa de levar ao Premium e ao Elite
update public.niveis set faixa_min = 0, faixa_max = null where tipo_parceria = 'comercial' and codigo = 'C';
update public.niveis set faixa_min = null, faixa_max = null where tipo_parceria = 'comercial' and codigo in ('A', 'B');
-- O nível de entrada é sempre o Select, com ou sem carteira informada e qualquer que seja o scorecard
create or replace function public.nivel_entrada_calc(p_carteira int, p_qualidade numeric) returns text
language sql stable security definer set search_path = public as $$
  select 'C'::text
$$;
-- Recalcula o nível de entrada guardado de todas as parcerias comerciais (o gatilho de parceiros refaz o cálculo)
update public.parceiros set nivel_entrada = nivel_entrada
 where tipo_parceria = 'comercial' and (nivel_entrada is distinct from 'C' or nivel_sugerido is distinct from 'C');
-- Quem ainda não aceitou os termos e estava acima do Select pela carteira volta ao Select (quem já começou a parceria fica como está)
update public.parceiros set nivel = 'C', nivel_ajuste_motivo = 'Regra de níveis de 13/12/2026: toda parceria começa no Select'
 where tipo_parceria = 'comercial' and data_assinatura is null and nivel in ('A', 'B');

-- 7. Entregas e tarefas de cada nível, sem o Wise Hub antigo (ele está dentro do portal, para todas as empresas)
update public.niveis set wise_hub = false where tipo_parceria = 'comercial';
update public.niveis set
  entregas = '["Link de indicação e portal do parceiro", "Curso Como vender a Wise Makers", "Comissão por indicação", "Página na Comunidade Wise Partners", "Grupo de WhatsApp com a Wise", "Acompanhamento trimestral"]',
  tarefas_onboarding = '["Publicar a página do parceiro na Comunidade, com a categoria", "Criar o grupo de WhatsApp Wise Partners com o parceiro", "Solicitar logo, cores e dados cadastrais"]'
 where tipo_parceria = 'comercial' and codigo = 'C';
update public.niveis set
  entregas = '["Tudo do Select", "A Wise indica a sua empresa aos clientes dela", "Acompanhamento mensal"]',
  tarefas_onboarding = '["Publicar a página do parceiro na Comunidade, com a categoria", "Criar o grupo de WhatsApp Wise Partners com o parceiro", "Solicitar logo, cores e dados cadastrais", "Começar a indicar o parceiro aos clientes da Wise"]'
 where tipo_parceria = 'comercial' and codigo = 'B';
update public.niveis set
  entregas = '["Tudo do Premium", "Programa Base Ativa: 12 semanas, seis encontros quinzenais e um evento seu com a Wise no palco", "Formação periódica da Wise para a sua base depois do ciclo", "Acompanhamento quinzenal no ciclo do Base Ativa e mensal fora dele"]',
  tarefas_onboarding = '["Publicar a página do parceiro na Comunidade, com a categoria", "Criar o grupo de WhatsApp Wise Partners com o parceiro", "Solicitar logo, cores e dados cadastrais", "Começar a indicar o parceiro aos clientes da Wise", "Combinar a data do primeiro encontro do Base Ativa"]'
 where tipo_parceria = 'comercial' and codigo = 'A';
update public.configuracoes set descricao = 'Endereço do antigo Wise Hub (o conteúdo está dentro do portal, em Formação)' where chave = 'wise_hub_url';
update public.textos_email set corpo = replace(corpo, 'Veja os detalhes em Meu nível, no portal.', 'Veja os detalhes em Regras, no portal.')
 where chave = 'nivel_subida';

-- 8. Termos de serviço, versão 2 (vigente desde 13/12/2026): cláusula 2 (entrada no Select), 5 (o que não gera comissão) e 9 (níveis).
--    Quem aceitou a versão 1 vê o aviso de versão nova no Início e aceita de novo.
insert into public.termos_servico (versao, titulo, texto, vigente_desde)
select 2, 'Termos de serviço do Programa Wise Partners', $termos$## Termos de serviço do Programa Wise Partners

Estes termos valem entre a Wise Makers e a empresa que participa do Programa Wise Partners (a Parceira), no Brasil ou em outro país. Eles substituem o contrato de parceria e o termo de adesão anteriores. A Parceira aceita estes termos no portal Wise Partners, tocando em "Aceito os termos de serviço". O aceite tem o mesmo valor de uma assinatura. Quem aceita declara que pode representar a Parceira.

## 1. O programa

O Programa Wise Partners é uma parceria de indicação e cooperação entre a Wise Makers, as empresas do grupo dela (hoje Tríade e Swallow) e empresas que atendem o mesmo público. A parceria funciona nos dois sentidos:

a) a Parceira apresenta clientes dela à Wise Makers e às empresas do grupo, e a Wise conduz a venda e a entrega;

b) a Wise Makers apresenta clientes dela à Parceira, e a Parceira conduz a venda e a entrega.

A Parceira também tem uma página na Comunidade Wise Partners, a vitrine de soluções do programa, e acesso ao portal, às regras, à capacitação e ao acompanhamento das indicações.

Entidades como associações, federações e universidades participam como parceiras institucionais: divulgam o programa e convidam as empresas que reúnem. Para elas valem estes termos, sem níveis e sem comissão, salvo combinação por escrito; as contrapartidas de cada lado são combinadas por escrito com a Wise.

## 2. Início da parceria

A parceria começa quando a Parceira aceita estes termos no portal. Nesse dia ela entra no nível Select e o onboarding começa. A Wise Makers pode recusar ou encerrar a participação de empresas fora do perfil atendido ou que não sigam estes termos.

## 3. Custos

Não há custo, mensalidade nem taxa para a Parceira participar do programa.

## 4. Clientes que a Parceira apresenta à Wise

A Parceira indica pelo seu link exclusivo, pelo registro no portal ou no grupo de WhatsApp da parceria, com a empresa, a pessoa de contato e a necessidade. A Wise confere se o cliente está no perfil e faz o primeiro contato em até 2 dias úteis.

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

a) Select: a Parceira começa neste nível quando aceita estes termos;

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

Estes termos seguem a lei brasileira e são escritos em português, que prevalece sobre qualquer tradução. Fica eleito o foro de Maringá, Paraná, inclusive para a Parceira de outro país.$termos$, '2026-12-13'
where not exists (select 1 from public.termos_servico where versao = 2);
-- O termo da página de cadastro passa a ser a versão 2 (a função de cadastro serve o texto vigente)
update public.config_landing set termo_texto = (select texto from public.termos_servico where versao = 2), termo_versao = '2026-12-13'
 where id = 1;

-- 9. Aula 6 do curso "Como vender a Wise Makers": níveis e Base Ativa pela regra nova
update public.trilha_modulos set texto = $aula$Depois da indicação, a Wise confere se o cliente está no perfil e faz o primeiro contato em até 2 dias úteis. Você acompanha cada indicação em Minhas indicações e recebe aviso quando ela avança.

A indicação fica protegida por 180 dias desde a última interação: nesse prazo, vale o primeiro registro, mesmo que outra pessoa indique o mesmo cliente.

Comissão: quando um cliente que chegou por você segue com a Wise, você recebe 6% do mês 1 e do mês 2 da jornada e 40% da primeira mensalidade do contrato contínuo. A comissão sai depois que o pagamento do cliente compensar, para o CNPJ da sua empresa, com nota fiscal. O diagnóstico gratuito e o acesso do cliente ao portal não geram comissão.

Níveis: o programa tem três. O Select é o começo: você aceita os termos de serviço e já tem o link, o portal, o curso e a comissão. Você passa a Premium quando um cliente indicado por você faz a primeira reunião com a Wise. A partir daí, a Wise também indica a sua empresa aos clientes dela. O Elite é para quem já trouxe resultado e tem base para crescer: quando 5 clientes indicados por você fecham contrato com a Wise e a sua carteira tem pelo menos 50 empresas no perfil da Wise. O nível sobe sozinho, assim que o portal registra o resultado.

Base Ativa: é o benefício do Elite. São 12 semanas em que a Wise ajuda a sua empresa a transformar a carteira de clientes numa comunidade ativa, em seis encontros quinzenais de uma hora, só com a sua empresa. Juntos, vocês separam a base por potencial, criam um canal próprio de comunicação com ela, montam uma rotina de conteúdo e preparam um evento seu, para os seus clientes, com a Wise no palco junto com você. Depois do ciclo, a Wise segue com formação periódica para a sua base. A sua lista de clientes continua sendo só sua: a Wise trabalha com números, não com nomes. Da sua parte, basta nomear um responsável com duas a quatro horas por semana durante o ciclo.

Não há exclusividade nem meta. As regras completas estão em Minha parceria, Regras.$aula$
 where ordem = 6 and trilha_id = (select id from public.trilhas where chave = 'como_vender');
