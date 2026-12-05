-- Recebidas e interação (05/12/2026)
-- 1. Oportunidades começa pelo que os parceiros trazem para a Wise: os cadastros feitos pelo link do parceiro e as indicações
--    do parceiro para o grupo registradas pela Wise. Antes, a indicação registrada não aparecia em lista nenhuma.
-- 2. Resultados mostra os parceiros com quem a Wise mais interage (e os que esfriaram), somando o que já existe no banco:
--    indicação recebida 8, cadastro pelo link 6, reunião 5, encontro da Base Ativa 4, indicação enviada 3,
--    ponto de contato 2, dia com conversa no WhatsApp 1. Janela padrão de 90 dias, comparada com os 90 dias anteriores.

-- 1. Recebidas: uma linha por oportunidade, com a RLS de cada tabela (security_invoker)
create or replace view public.oportunidades_recebidas with (security_invoker = on) as
select 'link'::text as tipo, c.id, c.parceiro_id, p.nome_fantasia as parceiro, c.empresa, c.nome as contato,
       (c.created_at at time zone 'America/Sao_Paulo')::date as data, c.status as etapa, c.icp as aderente_icp,
       c.caminho as detalhe, c.status not in ('diagnostico_feito', 'descartado') as aberta, c.created_at
  from public.cadastros_cliente c
  join public.parceiros p on p.id = c.parceiro_id
union all
select 'indicacao', i.id, i.parceiro_id, p.nome_fantasia, cl.razao_social, cl.contato_nome,
       i.data, i.etapa, i.aderente_icp, i.origem, i.etapa not in ('fechada', 'perdida'), i.created_at
  from public.indicacoes i
  join public.parceiros p on p.id = i.parceiro_id
  join public.clientes cl on cl.id = i.cliente_id
 where i.sentido = 'parceiro_para_grupo';

comment on view public.oportunidades_recebidas is 'O que os parceiros trazem para a Wise: cadastros pelo link e indicações do parceiro para o grupo';
grant select on public.oportunidades_recebidas to authenticated;

-- 2. Parceiros com mais interação
create or replace function public.resultados_interacao(p_dias int default 90, p_limite int default 10)
returns table (
  grupo text, parceiro_id uuid, parceiro text, pontos int, pontos_antes int,
  indicacoes_recebidas int, cadastros_link int, reunioes int, encontros int, indicacoes_enviadas int, contatos int, dias_whatsapp int,
  ultima_interacao timestamptz
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_fim timestamptz := now();
  v_ini timestamptz;
  v_antes timestamptz;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão' using errcode = '42501'; end if;
  p_dias := least(greatest(coalesce(p_dias, 90), 7), 365);
  p_limite := least(greatest(coalesce(p_limite, 10), 1), 50);
  v_ini := v_fim - make_interval(days => p_dias);
  v_antes := v_ini - make_interval(days => p_dias);
  return query
  with eventos as (
    select i.parceiro_id, case when i.sentido = 'parceiro_para_grupo' then 'ir' else 'ie' end as k, i.created_at as em
      from indicacoes i where i.created_at >= v_antes
    union all
    select c.parceiro_id, 'cl', c.created_at from cadastros_cliente c where c.created_at >= v_antes
    union all
    -- Reuniões: as da Read AI (não descartadas) e as registradas à mão que não vieram de uma leitura da Read AI
    select l.parceiro_id, 're', coalesce(l.ocorrida_em, l.created_at) from leituras_ia l
     where l.origem = 'readai' and l.parceiro_id is not null and l.estado <> 'descartada' and coalesce(l.ocorrida_em, l.created_at) >= v_antes
    union all
    select pc.parceiro_id, case when pc.tipo in ('reuniao_presencial', 'reuniao_online') then 're' else 'pc' end, pc.data
      from pontos_contato pc
     where pc.data >= v_antes
       and not exists (select 1 from leituras_ia l where l.ponto_id = pc.id and l.origem in ('readai', 'whatsapp'))
    union all
    select cb.parceiro_id, 'ba', e.data::timestamptz from base_ativa_encontros e join ciclos_base_ativa cb on cb.id = e.ciclo_id
     where e.realizado and e.data >= v_antes::date
    union all
    -- Um ponto por dia com mensagem da empresa numa conversa ligada a ela
    select d.parceiro_id, 'wa', d.dia from (
      select distinct g.parceiro_id, date_trunc('day', m.enviada_em at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' as dia
        from whatsapp_mensagens m join whatsapp_grupos g on g.jid = m.grupo_jid
       where g.parceiro_id is not null and not m.de_mim and m.enviada_em >= v_antes
    ) d
  ),
  peso as (
    select e.parceiro_id, e.k, e.em, e.em >= v_ini as atual,
           case e.k when 'ir' then 8 when 'cl' then 6 when 're' then 5 when 'ba' then 4 when 'ie' then 3 when 'pc' then 2 else 1 end as w
      from eventos e where e.em <= v_fim
  ),
  soma as (
    select w.parceiro_id,
           coalesce(sum(w.w) filter (where w.atual), 0)::int as pts,
           coalesce(sum(w.w) filter (where not w.atual), 0)::int as pts_antes,
           count(*) filter (where w.atual and w.k = 'ir')::int as ir,
           count(*) filter (where w.atual and w.k = 'cl')::int as cl,
           count(*) filter (where w.atual and w.k = 're')::int as re,
           count(*) filter (where w.atual and w.k = 'ba')::int as ba,
           count(*) filter (where w.atual and w.k = 'ie')::int as ie,
           count(*) filter (where w.atual and w.k = 'pc')::int as pc,
           count(*) filter (where w.atual and w.k = 'wa')::int as wa,
           max(w.em) as ultima
      from peso w group by w.parceiro_id
  ),
  base as (
    select s.*, p.nome_fantasia from soma s join parceiros p on p.id = s.parceiro_id where not p.demonstracao
  ),
  mais as (
    select 'mais'::text as g, b.* from base b where b.pts > 0 order by b.pts desc, b.ultima desc limit p_limite
  ),
  -- Esfriando: tinha interação boa antes e agora caiu para menos da metade
  esfriando as (
    select 'esfriando'::text as g, b.* from base b
     where b.pts_antes >= 10 and b.pts * 2 < b.pts_antes and b.parceiro_id not in (select m.parceiro_id from mais m)
     order by b.pts_antes - b.pts desc limit 5
  )
  select x.g, x.parceiro_id, x.nome_fantasia, x.pts, x.pts_antes, x.ir, x.cl, x.re, x.ba, x.ie, x.pc, x.wa, x.ultima
    from (select * from mais union all select * from esfriando) x
   order by x.g desc, x.pts desc, x.pts_antes desc;
end $$;

revoke all on function public.resultados_interacao(int, int) from public, anon;
grant execute on function public.resultados_interacao(int, int) to authenticated;
