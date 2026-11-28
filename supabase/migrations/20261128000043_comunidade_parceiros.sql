-- Comunidade no modelo de vitrine de parceiros (28/11/2026, respostas T1 e X2 do formulário de simplificação).
-- A Prateleira saiu: o cliente entra no portal, filtra os parceiros por categoria e fala com quem quiser.
-- Cada contato fica registrado como feito pelo cliente, pelo portal (pedido com protocolo, como os pedidos de condição).
-- O perfil público vem da ficha do parceiro (campos comuns: o que faz, para quem, diferenciais, cases, fundação, clientes).
-- Campos internos (visão da Wise, sobreposição, concorrentes, faturamento, ticket) nunca saem daqui.

-- Quem aparece: parceiros comerciais com contrato e sem encerramento, e empresas que publicam ofertas (clientes do grupo)
create or replace function public.na_comunidade(p public.parceiros) returns boolean
language sql stable security definer set search_path = public as $$
  select (p.tipo_parceria = 'comercial' and p.data_assinatura is not null and p.data_encerramento is null) or public.pode_ofertar(p.id)
$$;
revoke execute on function public.na_comunidade(public.parceiros) from public, anon;

create or replace function public._texto_campo(p_parceiro uuid, p_chave text) returns text
language sql stable security definer set search_path = public as $$
  select nullif(btrim(case jsonb_typeof(v) when 'string' then v #>> '{}' when 'array' then (select string_agg(x, ', ') from jsonb_array_elements_text(v) x) else v::text end), '')
    from (select public.valor_campo(p_parceiro, p_chave) v) _
$$;
revoke execute on function public._texto_campo(uuid, text) from public, anon, authenticated;

-- Cartões da vitrine
create or replace function public.comunidade_parceiros()
returns table (parceiro_id uuid, nome text, logo_caminho text, categoria text, categorias text[], o_que_faz text, para_quem text,
               nivel text, cliente_grupo boolean, ofertas int, condicoes int, ano_fundacao int, clientes_ativos int,
               cidade text, uf text, propria boolean)
language sql stable security definer set search_path = public as $$
  with acesso as (select public.is_interno() or public.pode_ver_catalogo() as ver, public.parceiro_atual() as eu),
  oferta as (
    select o.parceiro_id, count(*)::int n, count(*) filter (where nullif(btrim(o.condicao), '') is not null)::int c
      from public.ofertas_hub o
     where o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())
     group by o.parceiro_id)
  select p.id, p.nome_fantasia, p.logo_caminho,
         (select c.nome from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
           where pc.parceiro_id = p.id order by pc.principal desc, c.nome limit 1),
         coalesce((select array_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                    join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '{}'),
         public._texto_campo(p.id, 'o_que_faz'), public._texto_campo(p.id, 'para_quem'),
         case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null then
           case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
         p.cliente_grupo, coalesce(o.n, 0),
         case when a.ver or p.id = a.eu then coalesce(o.c, 0) else 0 end,
         case when public._texto_campo(p.id, 'ano_de_fundacao') ~ '^\d{4}$' then public._texto_campo(p.id, 'ano_de_fundacao')::int end,
         case when public._texto_campo(p.id, 'clientes_ativos') ~ '^\d{1,7}$' then public._texto_campo(p.id, 'clientes_ativos')::int end,
         p.cidade, p.uf, p.id = a.eu
    from acesso a, public.parceiros_visiveis() p
    left join oferta o on o.parceiro_id = p.id
   where (public.is_interno() or a.eu is not null) and public.na_comunidade(p)
   order by (p.nivel = 'A' and p.tipo_parceria = 'comercial') desc, coalesce(o.n, 0) desc, p.nome_fantasia
$$;
revoke execute on function public.comunidade_parceiros() from public, anon;
grant execute on function public.comunidade_parceiros() to authenticated;

-- Página do parceiro: o perfil público, as soluções (ofertas) e se quem vê pode falar com ele pelo portal
create or replace function public.comunidade_parceiro(p_parceiro uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  p public.parceiros;
  v_eu uuid := public.parceiro_atual();
  v_ver boolean := public.is_interno() or public.pode_ver_catalogo();
begin
  if not (public.is_interno() or v_eu is not null) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into p from public.parceiros_visiveis() x where x.id = p_parceiro;
  if p.id is null or not public.na_comunidade(p) then return null; end if;
  return jsonb_build_object(
    'parceiro_id', p.id, 'nome', p.nome_fantasia, 'logo_caminho', p.logo_caminho, 'site', p.site, 'cidade', p.cidade, 'uf', p.uf,
    'cliente_grupo', p.cliente_grupo,
    'nivel', case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null then
               case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
    'desde', coalesce(p.data_assinatura, p.created_at::date),
    'categorias', coalesce((select jsonb_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                              join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '[]'::jsonb),
    'o_que_faz', public._texto_campo(p.id, 'o_que_faz'),
    'para_quem', public._texto_campo(p.id, 'para_quem'),
    'diferenciais', public._texto_campo(p.id, 'diferenciais'),
    'segmentos', public._texto_campo(p.id, 'segmentos'),
    'porte_cliente', public._texto_campo(p.id, 'porte_cliente'),
    'regioes', public._texto_campo(p.id, 'regioes'),
    'cases', public._texto_campo(p.id, 'cases'),
    'certificacoes', public._texto_campo(p.id, 'certificacoes_e_selos'),
    'modelo_cobranca', public._texto_campo(p.id, 'modelo_de_cobranca'),
    'ano_fundacao', case when public._texto_campo(p.id, 'ano_de_fundacao') ~ '^\d{4}$' then public._texto_campo(p.id, 'ano_de_fundacao')::int end,
    'clientes_ativos', case when public._texto_campo(p.id, 'clientes_ativos') ~ '^\d{1,7}$' then public._texto_campo(p.id, 'clientes_ativos')::int end,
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
end $$;
revoke execute on function public.comunidade_parceiro(uuid) from public, anon;
grant execute on function public.comunidade_parceiro(uuid) to authenticated;

-- Fale com este parceiro: registra o contato como feito pela empresa logada, pelo portal, e avisa o parceiro e a Wise
create or replace function public.pedir_contato_comunidade(p_parceiro uuid, p_mensagem text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  p public.parceiros;
  v_eu uuid := public.parceiro_atual();
  v_nome text;
  v_prot text;
begin
  if v_eu is null then raise exception 'Entre com o acesso da sua empresa para falar com o parceiro.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = p_parceiro;
  if p.id is null or not public.na_comunidade(p) then raise exception 'Este parceiro não está mais na comunidade.' using errcode = 'P0001'; end if;
  if p.id = v_eu then raise exception 'Esta página é da sua própria empresa.' using errcode = 'P0001'; end if;
  if length(coalesce(p_mensagem, '')) > 1000 then raise exception 'A mensagem passa de 1.000 caracteres.' using errcode = 'P0001'; end if;
  p_mensagem := regexp_replace(coalesce(p_mensagem, ''), '[' || chr(8212) || chr(8211) || ']', ',', 'g');
  if exists (select 1 from public.pedidos_hub where ofertante_id = p.id and solicitante_id = v_eu and oferta_id is null
              and created_at > now() - interval '1 day') then
    raise exception 'Sua empresa já falou com este parceiro hoje. Ele vai responder pelo contato que vocês deixaram.' using errcode = 'P0001';
  end if;
  select nome_fantasia into v_nome from public.parceiros where id = v_eu;
  insert into public.pedidos_hub (oferta_id, ofertante_id, solicitante_id, ofertante_nome, solicitante_nome, titulo_oferta, condicao, mensagem)
  values (null, p.id, v_eu, p.nome_fantasia, v_nome, 'Contato pela página na comunidade', '', nullif(btrim(p_mensagem), ''))
  returning protocolo into v_prot;
  perform public.notificar_parceiro(p.id, 'pedido_hub', 'Uma empresa quer falar com vocês',
    format('%s pediu contato pela sua página na comunidade (protocolo %s). Os dados estão em Comunidade, Pedidos.', v_nome, v_prot), '/parceiro/pedidos');
  perform public.notificar_responsavel(p.id, 'pedido_hub', 'Contato pela comunidade',
    format('%s pediu contato com %s pela comunidade (protocolo %s).', v_nome, p.nome_fantasia, v_prot), '/app/catalogo/pedidos');
  return v_prot;
end $$;
revoke execute on function public.pedir_contato_comunidade(uuid, text) from public, anon;
grant execute on function public.pedir_contato_comunidade(uuid, text) to authenticated;

-- A Prateleira saiu: as entregas e as tarefas de entrada de cada nível passam a falar da página na Comunidade.
-- Também o fim da fila da Base Ativa (a ordem agora é decidida pela Gestão).
update public.niveis
   set entregas = (select coalesce(jsonb_agg(case e #>> '{}'
                                      when 'Prateleira de fornecedores recíproca' then to_jsonb('Página na Comunidade Wise Partners'::text)
                                      when 'Programa Base Ativa conforme a fila' then to_jsonb('Programa Base Ativa'::text)
                                      else e end order by o), '[]'::jsonb)
                     from jsonb_array_elements(entregas) with ordinality x(e, o)),
       tarefas_onboarding = (select coalesce(jsonb_agg(case t #>> '{}'
                                      when 'Comunicar a entrada na prateleira, com a categoria' then to_jsonb('Publicar a página do parceiro na Comunidade, com a categoria'::text)
                                      when 'Informar a data do primeiro encontro do Base Ativa ou a posição na fila' then to_jsonb('Combinar a data do primeiro encontro do Base Ativa'::text)
                                      else t end order by o), '[]'::jsonb)
                     from jsonb_array_elements(tarefas_onboarding) with ordinality x(t, o))
 where jsonb_typeof(entregas) = 'array' and jsonb_typeof(tarefas_onboarding) = 'array';

-- A ficha saiu do scorecard (resposta G6): a etapa "proposta ao decisor" deixa de exigir o scorecard completo.
-- Mesmo gatilho da migração 40, sem esse bloco; o nível de entrada continua usando o scorecard quando ele existir.
CREATE OR REPLACE FUNCTION public.trg_parceiros_antes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_sc public.scorecards;
  v_nivel_tocado boolean := tg_op = 'INSERT' or new.nivel is distinct from old.nivel;
begin
  -- Nível de entrada: faixa da base no ICP ajustada pela qualidade do scorecard (FR-114)
  if new.tipo_parceria = 'comercial' then
    v_sc := public.scorecard_vigente(new.id);
    new.nivel_entrada := public.nivel_entrada_calc(new.carteira_icp, case when v_sc.completo then v_sc.nota_qualidade end);
    new.nivel_sugerido := new.nivel_entrada;
    if new.nivel is null then
      new.nivel := new.nivel_sugerido;
    elsif not v_nivel_tocado and new.data_assinatura is null and coalesce(btrim(new.nivel_ajuste_motivo), '') = ''
          and new.nivel_sugerido is not null then
      -- Antes da assinatura, sem ajuste manual, o nível acompanha o nível de entrada
      new.nivel := new.nivel_sugerido;
    end if;
    if new.nivel is not null and new.nivel_sugerido is not null and new.nivel <> new.nivel_sugerido
       and v_nivel_tocado and coalesce(btrim(new.nivel_ajuste_motivo), '') = '' then
      raise exception 'Ajuste manual de nível exige motivo (nível sugerido: %).', new.nivel_sugerido
        using errcode = 'P0001';
    end if;
    if new.nivel = new.nivel_sugerido and v_nivel_tocado then
      new.nivel_ajuste_motivo := null;
    end if;
  else
    new.nivel_sugerido := null;
    new.nivel_entrada := null;
  end if;

  -- Funil
  if tg_op = 'INSERT' or new.etapa is distinct from old.etapa then
    new.etapa_desde := now();
    if new.etapa = 'fechamento' and not public.tem_aprovacao_assinatura(new.id) then
      raise exception 'A passagem para fechamento exige a aprovação do Diretor registrada no portal.' using errcode = 'P0001';
    end if;
    if new.etapa = 'onboarding' then
      if not public.tem_aprovacao_assinatura(new.id) then
        raise exception 'A passagem para onboarding exige a aprovação do Diretor.' using errcode = 'P0001';
      end if;
      if new.data_assinatura is null then
        raise exception 'Anexe o contrato assinado e informe a data de assinatura antes do onboarding.' using errcode = 'P0001';
      end if;
    end if;
    if new.etapa = 'parceria_ativa' and new.data_assinatura is null then
      raise exception 'Parceria ativa exige contrato assinado.' using errcode = 'P0001';
    end if;
    -- Nutrição: pausa com data de retomada, sem morno nem dormente (FR-149)
    if new.etapa = 'nutricao' then
      if new.nutricao_ate is null or new.nutricao_ate < public.hoje() then
        raise exception 'Informe a data de retomada da nutrição.' using errcode = 'P0001';
      end if;
      if tg_op = 'UPDATE' and old.etapa <> 'nutricao' then
        new.etapa_antes_nutricao := old.etapa;
      end if;
      new.nutricao_cadencia_dias := coalesce(new.nutricao_cadencia_dias, public.config_int('nutricao_cadencia_dias', 30));
      new.pausado_ate := new.nutricao_ate;
    elsif tg_op = 'UPDATE' and old.etapa = 'nutricao' then
      if new.pausado_ate is not distinct from old.nutricao_ate then
        new.pausado_ate := null;
      end if;
      new.nutricao_ate := null;
    end if;
    if new.etapa = 'parceria_encerrada' and new.data_encerramento is null then
      new.data_encerramento := public.hoje();
    end if;
  elsif new.etapa = 'nutricao' and new.nutricao_ate is distinct from old.nutricao_ate then
    new.pausado_ate := new.nutricao_ate;
  end if;

  -- Status de atividade calculado (nunca muda o nível)
  if new.pausado_ate is not null and new.pausado_ate < public.hoje() then
    new.pausado_ate := null;
  end if;
  new.status_atividade := public.calcular_status(
    new.tipo_parceria, new.nivel, new.ultimo_contato, new.pausado_ate,
    coalesce(new.created_at, now())::date);
  if new.status_atividade = 'ativo' then
    new.motivo_inatividade := null;
  end if;
  return new;
end $function$;
