-- Base Ativa como quadro do programa (01/2027). A Gestão conduz cada empresa por seis encontros e um evento: o quadro mostra em que passo ela está
-- e a página do ciclo diz o que fazer agora. A Wise nunca recebe a lista de clientes do parceiro: aqui só entram números somados.
-- O que já valia continua: só administrador inicia ciclo, seis encontros a cada 14 dias, pausa com dois encontros seguidos perdidos pelo parceiro,
-- certificado e revisão em 6 meses quando o evento é registrado (evento_data). A data marcada do evento, antes de acontecer, fica em evento_previsto.

alter table public.ciclos_base_ativa
  add column origem text check (origem in ('elite', 'proposta')),
  add column responsavel_nome text check (length(responsavel_nome) <= 120),
  add column responsavel_whatsapp text check (responsavel_whatsapp ~ '^[0-9]{10,13}$'),
  add column base_total int check (base_total between 0 and 1000000),
  add column grupo_a int check (grupo_a between 0 and 1000000),
  add column grupo_b int check (grupo_b between 0 and 1000000),
  add column grupo_c int check (grupo_c between 0 and 1000000),
  add column canal_tipo text check (canal_tipo in ('comunidade_whatsapp', 'grupo_whatsapp', 'canal_whatsapp', 'email', 'outro')),
  add column canal_nome text check (length(canal_nome) <= 120),
  add column canal_link text check (length(canal_link) <= 500 and canal_link ~* '^https?://'),
  add column canal_pessoas int check (canal_pessoas between 0 and 1000000),
  add column evento_previsto date,
  add column evento_formato text check (evento_formato in ('presencial', 'online')),
  add column evento_local text check (length(evento_local) <= 200),
  add column evento_inscritos int check (evento_inscritos between 0 and 100000),
  add column evento_presentes int check (evento_presentes between 0 and 100000),
  -- o que já ficou pronto: {"mapa": "2027-01-05"}; os nomes de cada entrega ficam na tela
  add column entregas jsonb not null default '{}'::jsonb check (jsonb_typeof(entregas) = 'object'),
  add column manutencao_em date,
  add column manutencoes date[] not null default '{}',
  add column pausado_em date,
  add column pausa_motivo text check (length(pausa_motivo) <= 500),
  add column encerrado_em date,
  add constraint base_ativa_soma check (base_total is null or coalesce(grupo_a, 0) + coalesce(grupo_b, 0) + coalesce(grupo_c, 0) <= base_total);

alter table public.base_ativa_encontros
  add column hora time,
  -- vezes que este encontro não aconteceu por causa do parceiro, antes de acontecer
  add column faltas_parceiro smallint not null default 0;

update public.ciclos_base_ativa set origem = case when proposta_em is not null or estado = 'proposta' then 'proposta' else 'elite' end;

create function public.trg_ciclo_origem() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  -- Quem já tinha a proposta e chegou ao Elite passa da proposta para a fila. Antes, a segunda linha era recusada e a subida de nível falhava.
  if new.estado = 'fila' and exists (select 1 from public.parceiros where id = new.parceiro_id and nivel = 'A') then
    update public.ciclos_base_ativa set estado = 'fila', origem = 'elite' where parceiro_id = new.parceiro_id and estado = 'proposta';
    if found then return null; end if;
  end if;
  new.origem := coalesce(new.origem, case when new.estado = 'proposta' or new.proposta_em is not null then 'proposta' else 'elite' end);
  return new;
end $$;
create trigger t_ciclo_origem before insert on public.ciclos_base_ativa for each row execute function public.trg_ciclo_origem();

-- As anotações da Gestão ficam nestas tabelas: o parceiro deixa de ler as linhas direto (nenhuma tela dele usava).
alter policy ba_ler on public.ciclos_base_ativa using (public.is_interno_leitura());
alter policy bae_ler on public.base_ativa_encontros using (public.is_interno_leitura());

-- ------------------------------------------------------------------ apoio
-- A coluna do quadro: proposta, fila, e1 a e6 (o primeiro encontro que ainda não aconteceu), evento, concluido, pausado
create function public.base_ativa_coluna(c public.ciclos_base_ativa) returns text language sql stable set search_path to 'public' as $$
  select case c.estado when 'suspenso' then case when c.encerrado_em is null then 'pausado' else 'encerrado' end
    when 'em_ciclo' then coalesce((select 'e' || min(e.numero) from public.base_ativa_encontros e where e.ciclo_id = c.id and e.realizado is not true), 'evento')
    else c.estado end
$$;

create function public.base_ativa_limpo(t text) returns text language sql immutable set search_path to 'public' as $$
  select nullif(btrim(regexp_replace(t, '\s*[' || chr(8212) || chr(8211) || ']\s*', ', ', 'g')), '')
$$;

-- O ciclo aberto para mudança: confere a permissão e tranca a linha
create function public.base_ativa_abrir(p_ciclo uuid) returns public.ciclos_base_ativa language plpgsql security definer set search_path to 'public' as $$
declare c public.ciclos_base_ativa;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão muda o Base Ativa.' using errcode = '42501'; end if;
  select * into c from public.ciclos_base_ativa where id = p_ciclo for update;
  if c.id is null then raise exception 'Este ciclo não existe mais.' using errcode = 'P0001'; end if;
  return c;
end $$;

-- Uma tarefa por passo, na data do passo. Nasce já com o como fazer: não chama a IA. A entrada do Elite na fila já tem o próximo passo dela
-- (verificar_subida_nivel), por isso a fila não cria tarefa.
create function public.base_ativa_tarefa(p_ciclo uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare
  c public.ciclos_base_ativa;
  p public.parceiros;
  v_col text;
  v_dia date;
  v_hora time;
  v_chave text;
  v_titulo text;
  v_t public.tarefas;
  v_nome text;
begin
  select * into c from public.ciclos_base_ativa where id = p_ciclo;
  if c.id is null then return; end if;
  select * into p from public.parceiros where id = c.parceiro_id;
  if p.demonstracao then return; end if;
  v_nome := public.base_ativa_limpo(p.nome_fantasia);
  v_col := public.base_ativa_coluna(c);
  if v_col ~ '^e[1-6]$' then
    select data, hora into v_dia, v_hora from public.base_ativa_encontros where ciclo_id = c.id and numero = right(v_col, 1)::int;
    v_titulo := 'Base Ativa, encontro ' || right(v_col, 1) || ' de 6: ' || v_nome;
  elsif v_col = 'evento' then
    v_dia := c.evento_previsto; v_titulo := 'Base Ativa, evento: ' || v_nome;
  elsif v_col = 'concluido' then
    v_dia := c.manutencao_em; v_col := 'mes' || cardinality(c.manutencoes); v_titulo := 'Base Ativa, encontro do mês: ' || v_nome;
  end if;
  v_chave := 'base_ativa:' || c.id || ':' || v_col;

  -- O que ficou para trás fecha; o que deixou de valer é cancelado
  update public.tarefas t set status = case
      when c.estado = 'concluido' then 'feito'
      when split_part(t.chave_regra, ':', 3) ~ '^e[1-6]$' and exists (select 1 from public.base_ativa_encontros e
        where e.ciclo_id = c.id and e.numero = right(t.chave_regra, 1)::int and e.realizado) then 'feito'
      else 'cancelada' end
   where t.tipo = 'base_ativa' and t.chave_regra like 'base_ativa:' || c.id || ':%' and t.status not in ('feito', 'cancelada')
     and (t.chave_regra <> v_chave or v_dia is null);
  if v_dia is null then return; end if;

  select * into v_t from public.tarefas where tipo = 'base_ativa' and chave_regra = v_chave order by created_at desc limit 1;
  if v_t.id is null then
    insert into public.tarefas (titulo, detalhe, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo, chave_regra, link, inicio, prazo, sugestao, sugestao_em)
    values (left(v_titulo, 200), case when v_hora is not null then 'Às ' || to_char(v_hora, 'HH24:MI') end, 'a_fazer', 'alta', p.responsavel_id, null, p.id,
            'manual', 'base_ativa', 'acompanhar', v_chave, '/app/base-ativa/' || c.id, v_dia, v_dia,
            jsonb_build_object('passos', jsonb_build_array('Abrir a página do ciclo e ler a pauta.', 'Enviar a mensagem pronta para confirmar o dia e o horário.',
              'Depois, marcar o que ficou pronto e registrar como aconteceu.'), 'mensagem', null), now());
  elsif v_t.prazo is distinct from v_dia or v_t.status = 'cancelada' then
    update public.tarefas set inicio = v_dia, prazo = v_dia, detalhe = case when v_hora is not null then 'Às ' || to_char(v_hora, 'HH24:MI') end,
           status = case when status in ('feito', 'cancelada') then 'a_fazer' else status end where id = v_t.id;
  end if;
end $$;

-- ------------------------------------------------------------------ leitura
create function public.base_ativa_quadro() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão para ver o Base Ativa.' using errcode = '42501'; end if;
  return jsonb_build_object('pode_editar', public.is_parcerias(), 'pode_iniciar', public.is_admin(), 'ciclos', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'parceiro_id', p.id, 'nome', p.nome_fantasia, 'logo', p.logo_caminho, 'coluna', k.coluna, 'origem', c.origem,
      'encontro_data', e.data, 'encontro_hora', to_char(e.hora, 'HH24:MI'), 'posicao', f.posicao, 'previsao_inicio', c.previsao_inicio, 'proposta_em', c.proposta_em,
      'evento_previsto', c.evento_previsto, 'evento_data', c.evento_data, 'evento_presentes', c.evento_presentes, 'manutencao_em', c.manutencao_em,
      'pausado_em', c.pausado_em, 'pausa_motivo', c.pausa_motivo, 'encerrado_em', c.encerrado_em, 'entregas', c.entregas,
      'atrasado', coalesce(case when k.coluna = 'evento' then c.evento_previsto when k.coluna = 'concluido' then c.manutencao_em else e.data end < public.hoje(), false))
      order by f.posicao nulls last, coalesce(e.data, c.evento_previsto, c.manutencao_em) nulls last, c.concluido_em desc nulls last, c.created_at)
      from public.ciclos_base_ativa c
      join public.parceiros p on p.id = c.parceiro_id
      cross join lateral (select public.base_ativa_coluna(c) coluna) k
      left join public.base_ativa_encontros e on e.ciclo_id = c.id and k.coluna = 'e' || e.numero
      left join (select x.id, row_number() over (order by coalesce(pi.estrategico, false) desc, px.data_assinatura, x.entrou_fila_em) posicao
                   from public.ciclos_base_ativa x join public.parceiros px on px.id = x.parceiro_id
                   left join public.parceiros_interno pi on pi.parceiro_id = px.id where x.estado = 'fila') f on f.id = c.id), '[]'::jsonb));
end $$;

create function public.base_ativa_ciclo(p_ciclo uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  c public.ciclos_base_ativa;
  p public.parceiros;
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão para ver o Base Ativa.' using errcode = '42501'; end if;
  select * into c from public.ciclos_base_ativa where id = p_ciclo;
  if c.id is null then return null; end if;
  select * into p from public.parceiros where id = c.parceiro_id;
  return (to_jsonb(c) - 'created_at' - 'updated_at') || jsonb_build_object(
    'coluna', public.base_ativa_coluna(c), 'nome', p.nome_fantasia, 'logo', p.logo_caminho, 'elite', p.nivel is not distinct from 'A',
    'pode_editar', public.is_parcerias(), 'pode_iniciar', public.is_admin(),
    'posicao', case when c.estado = 'fila' then (select v.posicao from (select x.id, row_number() over (order by coalesce(pi.estrategico, false) desc, px.data_assinatura, x.entrou_fila_em) posicao
        from public.ciclos_base_ativa x join public.parceiros px on px.id = x.parceiro_id left join public.parceiros_interno pi on pi.parceiro_id = px.id where x.estado = 'fila') v where v.id = c.id) end,
    'outros_em_ciclo', (select coalesce(jsonb_agg(px.nome_fantasia order by px.nome_fantasia), '[]'::jsonb) from public.ciclos_base_ativa x join public.parceiros px on px.id = x.parceiro_id
        where x.estado = 'em_ciclo' and x.id <> c.id),
    'contato', (select jsonb_build_object('nome', ct.nome, 'whatsapp', coalesce(ct.whatsapp, ct.telefone)) from public.parceiro_contatos pc join public.contatos ct on ct.id = pc.contato_id
        where pc.parceiro_id = p.id order by 'responsavel_parceria' = any (pc.papeis) desc, pc.principal desc, ct.nome limit 1),
    'encontros', (select coalesce(jsonb_agg(jsonb_build_object('numero', e.numero, 'data', e.data, 'hora', to_char(e.hora, 'HH24:MI'), 'realizado', e.realizado, 'motivo', e.motivo_nao_realizado,
        'faltas', e.faltas_parceiro, 'observacao', e.observacao) order by e.numero), '[]'::jsonb) from public.base_ativa_encontros e where e.ciclo_id = c.id));
end $$;

-- Quem está mais perto do Elite, e portanto do Base Ativa: contratos fechados com indicados e empresas no perfil
create function public.base_ativa_perto() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare rq jsonb;
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão para ver o Base Ativa.' using errcode = '42501'; end if;
  rq := coalesce((public.requisito_vigente('A', 'resultado', public.hoje())).regra, '{}'::jsonb);
  return jsonb_build_object('meta_contratos', coalesce((rq->>'contratos_wise')::int, 5), 'meta_carteira', coalesce((rq->>'carteira_perfil')::int, 50), 'parceiros', coalesce((
    select jsonb_agg(to_jsonb(x) - 'ordem' order by x.ordem desc, x.carteira desc nulls last, x.nome) from (
      select p.id, p.nome_fantasia nome, p.logo_caminho logo, (v.r->>'contratos_wise')::int contratos, (v.r->>'carteira_perfil')::int carteira,
             least((v.r->>'contratos_wise')::numeric / greatest(coalesce((rq->>'contratos_wise')::int, 5), 1), 1)
             + least(coalesce((v.r->>'carteira_perfil')::numeric, 0) / greatest(coalesce((rq->>'carteira_perfil')::int, 50), 1), 1) ordem
        from public.parceiros p cross join lateral (select public.resultado_nivel(p.id) r) v
       where p.tipo_parceria = 'comercial' and p.nivel in ('B', 'C') and p.select_desde is not null and not p.demonstracao and public.parceiro_assinado(p.id)
         and not exists (select 1 from public.ciclos_base_ativa c where c.parceiro_id = p.id and c.encerrado_em is null)
         and ((v.r->>'contratos_wise')::int > 0 or coalesce((v.r->>'carteira_perfil')::int, 0) > 0)
       order by ordem desc, (v.r->>'carteira_perfil')::int desc nulls last limit 3) x), '[]'::jsonb));
end $$;

-- ------------------------------------------------------------------ mudança
create function public.base_ativa_incluir(p_parceiro uuid, p_coluna text default 'proposta', p_data date default null, p_observacao text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_id uuid;
begin
  if not public.is_parcerias() then raise exception 'Só a Gestão muda o Base Ativa.' using errcode = '42501'; end if;
  if p_coluna not in ('proposta', 'fila') then raise exception 'Escolha proposta ou fila.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.parceiros where id = p_parceiro) then raise exception 'Escolha a empresa.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.ciclos_base_ativa where parceiro_id = p_parceiro and (estado in ('proposta', 'fila', 'em_ciclo') or (estado = 'suspenso' and encerrado_em is null))) then
    raise exception 'Esta empresa já está no Base Ativa.' using errcode = 'P0001';
  end if;
  insert into public.ciclos_base_ativa (parceiro_id, estado, proposta_em, observacao, origem)
  values (p_parceiro, p_coluna, case when p_coluna = 'proposta' then coalesce(p_data, public.hoje()) end, left(public.base_ativa_limpo(p_observacao), 1000),
          case when p_coluna = 'fila' and (select nivel from public.parceiros where id = p_parceiro) = 'A' then 'elite' else 'proposta' end)
  returning id into v_id;
  return v_id;
end $$;

-- Leva a empresa para outra coluna. Para a frente, os encontros pulados contam como feitos; para trás, voltam a estar por fazer.
-- p_data: o dia do primeiro encontro ao começar, ou o dia do encontro da coluna de destino.
create function public.base_ativa_mover(p_ciclo uuid, p_coluna text, p_data date default null, p_hora time default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare
  c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
  v_de text := public.base_ativa_coluna(c);
  n int;
  v_ini date;
begin
  if p_coluna is null or p_coluna !~ '^(proposta|fila|e[1-6]|evento|concluido)$' then raise exception 'Coluna desconhecida.' using errcode = 'P0001'; end if;
  if p_coluna = v_de then return; end if;
  if v_de in ('pausado', 'encerrado') then raise exception 'O ciclo está parado. Retome antes de mudar de passo.' using errcode = 'P0001'; end if;
  if p_coluna = 'concluido' then raise exception 'Para concluir, registre o evento com a data e quantas pessoas foram.' using errcode = 'P0001'; end if;

  if p_coluna in ('proposta', 'fila') then
    if v_de = 'concluido' or exists (select 1 from public.base_ativa_encontros where ciclo_id = c.id and realizado) then
      raise exception 'Este ciclo já teve encontro. Se ele parou, use Pausar.' using errcode = 'P0001';
    end if;
    delete from public.base_ativa_encontros where ciclo_id = c.id;
    update public.ciclos_base_ativa set estado = p_coluna, inicio = null, proposta_em = case when p_coluna = 'proposta' then coalesce(proposta_em, public.hoje()) else proposta_em end where id = c.id;
    perform public.base_ativa_tarefa(c.id);
    return;
  end if;

  n := case when p_coluna = 'evento' then 7 else right(p_coluna, 1)::int end;
  if v_de = 'concluido' then
    begin
      update public.ciclos_base_ativa set estado = 'em_ciclo', evento_previsto = evento_data, evento_data = null, concluido_em = null, certificado_em = null, certificado_responsavel = null,
             revisao_em = null, manutencao_em = null where id = c.id;
    exception when unique_violation then raise exception 'Esta empresa já tem outro ciclo aberto.' using errcode = 'P0001'; end;
  elsif c.estado in ('proposta', 'fila') then
    -- A data informada é a do encontro de destino; o começo é contado para trás, de 14 em 14 dias
    v_ini := coalesce(p_data, public.hoje()) - (n - 1) * 14;
    update public.ciclos_base_ativa set estado = 'em_ciclo', inicio = v_ini, evento_previsto = case when n = 7 then p_data else evento_previsto end where id = c.id;
    update public.base_ativa_encontros set hora = p_hora where ciclo_id = c.id;
  end if;
  update public.base_ativa_encontros set realizado = true, data = least(data, public.hoje()), motivo_nao_realizado = null where ciclo_id = c.id and numero < n and realizado is not true;
  update public.base_ativa_encontros set realizado = null where ciclo_id = c.id and numero >= n and realizado is not null;
  perform public.base_ativa_tarefa(c.id);
end $$;

-- Um encontro: feito, remarcar, faltou ou anotar. Remarcar com p_seguintes leva os próximos junto, de 14 em 14 dias.
create function public.base_ativa_encontro(p_ciclo uuid, p_numero int, p_acao text, p_data date default null, p_hora time default null, p_motivo text default null,
  p_observacao text default null, p_seguintes boolean default true) returns text language plpgsql security definer set search_path to 'public' as $$
declare
  c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
  e public.base_ativa_encontros;
  v_seguidas int;
begin
  select * into e from public.base_ativa_encontros where ciclo_id = c.id and numero = p_numero;
  if e.id is null then raise exception 'Este encontro não existe. Comece o ciclo primeiro.' using errcode = 'P0001'; end if;
  if p_acao = 'anotar' then
    update public.base_ativa_encontros set observacao = left(public.base_ativa_limpo(p_observacao), 2000) where id = e.id;
    return c.estado;
  end if;
  if c.estado <> 'em_ciclo' then raise exception 'O ciclo não está em andamento.' using errcode = 'P0001'; end if;
  if p_acao = 'feito' then
    if exists (select 1 from public.base_ativa_encontros where ciclo_id = c.id and numero < p_numero and realizado is not true) then
      raise exception 'Registre antes o encontro anterior.' using errcode = 'P0001';
    end if;
    if p_data > public.hoje() then raise exception 'A data do encontro ainda não chegou.' using errcode = 'P0001'; end if;
    update public.base_ativa_encontros set realizado = true, data = coalesce(p_data, least(data, public.hoje()), public.hoje()), motivo_nao_realizado = null,
           observacao = coalesce(left(public.base_ativa_limpo(p_observacao), 2000), observacao) where id = e.id;
  elsif p_acao in ('remarcar', 'faltou') then
    if e.realizado then raise exception 'Este encontro já aconteceu.' using errcode = 'P0001'; end if;
    if p_acao = 'remarcar' and p_data is null then raise exception 'Informe o dia do encontro.' using errcode = 'P0001'; end if;
    if p_data < public.hoje() then raise exception 'Escolha um dia de hoje em diante.' using errcode = 'P0001'; end if;
    if p_acao = 'faltou' and coalesce(p_motivo, '') not in ('indisponibilidade_parceiro', 'indisponibilidade_wise', 'outro') then
      raise exception 'Diga por que o encontro não aconteceu.' using errcode = 'P0001';
    end if;
    update public.base_ativa_encontros set data = p_data, hora = coalesce(p_hora, hora), realizado = null,
           motivo_nao_realizado = case when p_acao = 'faltou' then p_motivo else motivo_nao_realizado end,
           faltas_parceiro = case when p_acao = 'remarcar' then faltas_parceiro when p_motivo = 'indisponibilidade_parceiro' then faltas_parceiro + 1 else 0 end
     where id = e.id returning faltas_parceiro into v_seguidas;
    if p_seguintes and p_data is not null then
      update public.base_ativa_encontros set data = p_data + (numero - p_numero) * 14, hora = coalesce(p_hora, hora) where ciclo_id = c.id and numero > p_numero and realizado is not true;
    end if;
    -- A mesma regra de sempre: duas faltas seguidas do parceiro pausam o ciclo
    if p_acao = 'faltou' and v_seguidas >= 2 then
      update public.ciclos_base_ativa set estado = 'suspenso', pausado_em = public.hoje(), pausa_motivo = 'Dois encontros seguidos não aconteceram por falta do parceiro.' where id = c.id;
      perform public.notificar_responsavel(c.parceiro_id, 'base_ativa_suspensa', 'Ciclo do Base Ativa pausado',
        format('%s faltou a dois encontros seguidos. O ciclo foi pausado.', (select nome_fantasia from public.parceiros where id = c.parceiro_id)), '/app/base-ativa/' || c.id);
      perform public.base_ativa_tarefa(c.id);
      return 'suspenso';
    end if;
  else
    raise exception 'Ação desconhecida.' using errcode = 'P0001';
  end if;
  perform public.base_ativa_tarefa(c.id);
  return 'em_ciclo';
end $$;

create function public.base_ativa_entrega(p_ciclo uuid, p_chave text, p_feita boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
begin
  if p_chave is null or p_chave !~ '^[a-z][a-z0-9_]{1,39}$' then raise exception 'Entrega desconhecida.' using errcode = 'P0001'; end if;
  update public.ciclos_base_ativa set entregas = case when p_feita then entregas || jsonb_build_object(p_chave, public.hoje()) else entregas - p_chave end where id = c.id;
end $$;

-- Números, canal, evento marcado e anotação. Só muda o que veio em p_dados; vazio apaga.
create function public.base_ativa_salvar(p_ciclo uuid, p_dados jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare
  c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
  d jsonb := '{}'::jsonb;
  k text;
  v text;
begin
  if jsonb_typeof(p_dados) is distinct from 'object' then raise exception 'Nada para salvar.' using errcode = 'P0001'; end if;
  for k, v in select * from jsonb_each_text(p_dados) loop
    if k not in ('responsavel_nome', 'responsavel_whatsapp', 'base_total', 'grupo_a', 'grupo_b', 'grupo_c', 'canal_tipo', 'canal_nome', 'canal_link', 'canal_pessoas', 'evento_previsto',
                 'evento_formato', 'evento_local', 'evento_inscritos', 'evento_descricao', 'previsao_inicio', 'observacao') then
      raise exception 'Campo desconhecido: %', k using errcode = 'P0001';
    end if;
    v := public.base_ativa_limpo(v);
    if k = 'responsavel_whatsapp' then v := nullif(regexp_replace(coalesce(v, ''), '\D', '', 'g'), ''); end if;
    d := d || jsonb_build_object(k, v);
  end loop;
  c := jsonb_populate_record(c, d);
  if c.base_total is not null and coalesce(c.grupo_a, 0) + coalesce(c.grupo_b, 0) + coalesce(c.grupo_c, 0) > c.base_total then
    raise exception 'A, B e C somam mais do que o total da base.' using errcode = 'P0001';
  end if;
  if c.responsavel_whatsapp is not null and c.responsavel_whatsapp !~ '^[0-9]{10,13}$' then raise exception 'Confira o WhatsApp, com o DDD.' using errcode = 'P0001'; end if;
  if c.canal_link is not null and c.canal_link !~* '^https?://' then raise exception 'O link do canal começa com https://.' using errcode = 'P0001'; end if;
  update public.ciclos_base_ativa set responsavel_nome = c.responsavel_nome, responsavel_whatsapp = c.responsavel_whatsapp, base_total = c.base_total, grupo_a = c.grupo_a, grupo_b = c.grupo_b,
         grupo_c = c.grupo_c, canal_tipo = c.canal_tipo, canal_nome = c.canal_nome, canal_link = c.canal_link, canal_pessoas = c.canal_pessoas, evento_previsto = c.evento_previsto,
         evento_formato = c.evento_formato, evento_local = c.evento_local, evento_inscritos = c.evento_inscritos, evento_descricao = c.evento_descricao, previsao_inicio = c.previsao_inicio,
         observacao = c.observacao where id = c.id;
  if d ? 'evento_previsto' then perform public.base_ativa_tarefa(c.id); end if;
exception when check_violation or invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format then
  raise exception 'Confira o que foi preenchido: há um valor que não cabe no campo.' using errcode = 'P0001';
end $$;

-- O evento aconteceu: o ciclo termina, sai o certificado, a revisão fica para 6 meses e o primeiro encontro do mês para dali a 30 dias
create function public.base_ativa_evento(p_ciclo uuid, p_data date, p_presentes int, p_descricao text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
begin
  if c.estado <> 'em_ciclo' then raise exception 'O ciclo não está em andamento.' using errcode = 'P0001'; end if;
  if p_data is null or p_data > public.hoje() then raise exception 'Informe o dia em que o evento aconteceu.' using errcode = 'P0001'; end if;
  if p_presentes is null or p_presentes not between 0 and 100000 then raise exception 'Informe quantas pessoas foram.' using errcode = 'P0001'; end if;
  update public.base_ativa_encontros set realizado = true, data = least(data, p_data) where ciclo_id = c.id and realizado is not true;
  update public.ciclos_base_ativa set evento_data = p_data, evento_presentes = p_presentes, evento_descricao = coalesce(left(public.base_ativa_limpo(p_descricao), 500), evento_descricao),
         certificado_responsavel = coalesce(certificado_responsavel, responsavel_nome), manutencao_em = public.hoje() + 30 where id = c.id;
  perform public.base_ativa_tarefa(c.id);
end $$;

-- Depois do ciclo: registra o encontro do mês e marca o próximo
create function public.base_ativa_manutencao(p_ciclo uuid, p_feito date, p_proximo date) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
begin
  if c.estado <> 'concluido' then raise exception 'O encontro do mês vem depois do evento.' using errcode = 'P0001'; end if;
  if p_feito > public.hoje() then raise exception 'A data do encontro ainda não chegou.' using errcode = 'P0001'; end if;
  if p_proximo is null or p_proximo < public.hoje() then raise exception 'Escolha o próximo encontro de hoje em diante.' using errcode = 'P0001'; end if;
  update public.ciclos_base_ativa set manutencao_em = p_proximo, manutencoes = case when p_feito is null then manutencoes else manutencoes || p_feito end where id = c.id;
  perform public.base_ativa_tarefa(c.id);
end $$;

create function public.base_ativa_pausar(p_ciclo uuid, p_motivo text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
begin
  if c.estado <> 'em_ciclo' then raise exception 'Só um ciclo em andamento pode ser pausado.' using errcode = 'P0001'; end if;
  update public.ciclos_base_ativa set estado = 'suspenso', pausado_em = public.hoje(), pausa_motivo = left(public.base_ativa_limpo(p_motivo), 500) where id = c.id;
  perform public.base_ativa_tarefa(c.id);
end $$;

create function public.base_ativa_retomar(p_ciclo uuid, p_data date, p_hora time default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare
  c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
  n int;
begin
  if c.estado <> 'suspenso' then raise exception 'Este ciclo não está parado.' using errcode = 'P0001'; end if;
  if p_data is null or p_data < public.hoje() then raise exception 'Escolha um dia de hoje em diante.' using errcode = 'P0001'; end if;
  begin
    update public.ciclos_base_ativa set estado = 'em_ciclo', pausado_em = null, pausa_motivo = null, encerrado_em = null where id = c.id;
  exception when unique_violation then raise exception 'Esta empresa já tem outro ciclo aberto.' using errcode = 'P0001'; end;
  select min(numero) into n from public.base_ativa_encontros where ciclo_id = c.id and realizado is not true;
  if n is null then update public.ciclos_base_ativa set evento_previsto = p_data where id = c.id;
  else
    update public.base_ativa_encontros set data = p_data + (numero - n) * 14, hora = coalesce(p_hora, hora), realizado = null, motivo_nao_realizado = null, faltas_parceiro = 0
     where ciclo_id = c.id and numero >= n;
  end if;
  perform public.base_ativa_tarefa(c.id);
end $$;

-- Encerra de vez, sem evento: sai do quadro e fica no histórico
create function public.base_ativa_encerrar(p_ciclo uuid, p_motivo text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
begin
  if c.estado not in ('em_ciclo', 'suspenso') then raise exception 'Só um ciclo que já começou pode ser encerrado.' using errcode = 'P0001'; end if;
  update public.ciclos_base_ativa set estado = 'suspenso', encerrado_em = public.hoje(), pausado_em = coalesce(pausado_em, public.hoje()),
         pausa_motivo = coalesce(left(public.base_ativa_limpo(p_motivo), 500), pausa_motivo) where id = c.id;
  perform public.base_ativa_tarefa(c.id);
end $$;

-- Tira do quadro quem não chegou a começar. Quem é Elite tem direito ao programa pelos termos: não sai.
create function public.base_ativa_excluir(p_ciclo uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.ciclos_base_ativa := public.base_ativa_abrir(p_ciclo);
begin
  if c.estado not in ('proposta', 'fila') then raise exception 'Este ciclo já começou. Use Encerrar.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.parceiros where id = c.parceiro_id and nivel = 'A') then
    raise exception 'Esta empresa é Elite, e o Base Ativa é um direito do nível. Ela continua na fila.' using errcode = 'P0001';
  end if;
  delete from public.ciclos_base_ativa where id = c.id;
end $$;

-- ------------------------------------------------------------------ permissões
revoke all on function public.base_ativa_abrir(uuid), public.base_ativa_tarefa(uuid) from public, anon, authenticated;
revoke all on function public.base_ativa_quadro(), public.base_ativa_ciclo(uuid), public.base_ativa_perto(), public.base_ativa_incluir(uuid, text, date, text),
  public.base_ativa_mover(uuid, text, date, time), public.base_ativa_encontro(uuid, int, text, date, time, text, text, boolean), public.base_ativa_entrega(uuid, text, boolean),
  public.base_ativa_salvar(uuid, jsonb), public.base_ativa_evento(uuid, date, int, text), public.base_ativa_manutencao(uuid, date, date), public.base_ativa_pausar(uuid, text),
  public.base_ativa_retomar(uuid, date, time), public.base_ativa_encerrar(uuid, text), public.base_ativa_excluir(uuid) from public, anon;
grant execute on function public.base_ativa_quadro(), public.base_ativa_ciclo(uuid), public.base_ativa_perto(), public.base_ativa_incluir(uuid, text, date, text),
  public.base_ativa_mover(uuid, text, date, time), public.base_ativa_encontro(uuid, int, text, date, time, text, text, boolean), public.base_ativa_entrega(uuid, text, boolean),
  public.base_ativa_salvar(uuid, jsonb), public.base_ativa_evento(uuid, date, int, text), public.base_ativa_manutencao(uuid, date, date), public.base_ativa_pausar(uuid, text),
  public.base_ativa_retomar(uuid, date, time), public.base_ativa_encerrar(uuid, text), public.base_ativa_excluir(uuid) to authenticated, service_role;
