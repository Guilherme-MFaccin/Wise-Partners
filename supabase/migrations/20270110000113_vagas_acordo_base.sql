-- Acordo da consultoria, termo da pesquisa e as 50 vagas (31/12/2026)
-- 1. Antes do diagnóstico a empresa aceita o acordo da consultoria (obrigatório) e responde se participa da pesquisa (à parte, opcional).
--    O aceite acontece na página do link, no primeiro acesso ao portal ou em voz alta na reunião, registrado por quem conduziu.
-- 2. A pesquisa não muda a consultoria. Resposta dada antes da aprovação do projeto pelo comitê de ética fica marcada como 'piloto'
--    e nunca entra na amostra. A contagem das 50 vagas e a fase 'valendo' começam juntas, por decisão registrada em oferta_comecar.
-- 3. Cada diagnóstico é uma vaga. Empresa com mais de uma unidade tem um lead por unidade.
-- 4. A Matriz 5x5 é preenchida pelo consultor na reunião. Sem as 25 notas o diagnóstico não se conclui e o plano não publica.
--    Não existe segunda medição.
-- 5. O acesso à consultoria dura 6 meses e é da empresa (parceiros.consultoria_ate). Quem virou parceiro segue no portal sem ela.

insert into public.configuracoes (chave, valor, descricao) values
  ('oferta_consultoria', '{"total": 50, "valendo_desde": null, "reserva_a_partir_de": 5, "prazo_reuniao_dias_uteis": 10, "meses_acesso": 6, "parecer": null}'::jsonb,
   'As 50 vagas da consultoria sem custo: total, desde quando conta, a partir de quantas vagas o agendamento já reserva, prazo da reunião e meses de acesso.'),
  ('pesquisa_dados', '{"pesquisador": null, "orientadora": null, "contatos": null}'::jsonb,
   'Quem responde pela pesquisa e como falar com eles. Entra no termo de consentimento.'),
  ('plano_com_ia', 'false'::jsonb,
   'Liga a geração do plano pela IA do portal (paga por uso). Desligada, o consultor copia o texto, gera no Claude e cola o plano pronto.')
on conflict (chave) do nothing;

create table public.acordos_textos (
  tipo text not null check (tipo in ('consultoria', 'pesquisa')),
  versao int not null check (versao > 0),
  titulo text not null, resumo text not null, texto text not null,
  created_at timestamptz not null default now(),
  primary key (tipo, versao),
  check (titulo || resumo || texto !~ ('[' || chr(8212) || chr(8211) || ']'))
);
alter table public.acordos_textos enable row level security;
create policy acordos_textos_ler on public.acordos_textos for select to authenticated using (true);
grant select on public.acordos_textos to authenticated;

-- Só acrescenta: a resposta que vale é a última de cada tipo
create table public.acordos_respostas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null, versao int not null,
  aceitou boolean not null,
  meio text not null check (meio in ('pagina', 'portal', 'reuniao')),
  fase text not null check (fase in ('piloto', 'valendo')),
  indicacao_id uuid references public.indicacoes(id) on delete cascade,
  cadastro_id uuid references public.cadastros_cliente(id) on delete cascade,
  empresa_id uuid references public.parceiros(id) on delete cascade,
  nome text not null default '' check (length(nome) <= 160),
  perfil_id uuid references public.perfis(id) on delete set null,
  registrado_por uuid references public.perfis(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (tipo, versao) references public.acordos_textos (tipo, versao),
  check (indicacao_id is not null or cadastro_id is not null or empresa_id is not null)
);
create index on public.acordos_respostas (indicacao_id);
create index on public.acordos_respostas (cadastro_id);
create index on public.acordos_respostas (empresa_id);
alter table public.acordos_respostas enable row level security;
create policy acordos_respostas_ler on public.acordos_respostas for select to authenticated using (public.is_interno_leitura());
grant select on public.acordos_respostas to authenticated;

alter table public.indicacoes add column unidade text check (length(unidade) <= 120), add column unidade_de uuid references public.indicacoes(id) on delete set null,
  add column vaga_pedida_em date;
alter table public.diagnosticos_lead add column concluido_em timestamptz, add column concluido_por uuid references public.perfis(id) on delete set null;
alter table public.parceiros add column consultoria_ate date;
comment on column public.parceiros.consultoria_ate is 'Último dia da consultoria (tarefas, plano, aulas do plano). A parceria, quando existe, continua depois dele.';

insert into public.acordos_textos (tipo, versao, titulo, resumo, texto) values
('consultoria', 1, 'Acordo da consultoria',
'A consultoria é sem custo dentro das 50 vagas, o acesso ao portal vale por 6 meses e a empresa que indicou você acompanha tudo.',
'## O que a sua empresa recebe

Uma reunião de diagnóstico com um consultor da Wise Makers, de cerca de 2 horas, um plano de ação e o acesso ao portal por 6 meses. Os 3 primeiros meses do plano viram tarefas, com aula e passo a passo.

Se a empresa tem mais de uma unidade, cada unidade tem a própria reunião e o próprio plano.

## Quanto custa

Quem faz o diagnóstico dentro das 50 vagas não paga nada até o fim do plano. A consultoria acompanhada, com visitas do consultor, é paga e opcional.

## Prazos

A reunião acontece em até 10 dias úteis depois do pedido. Sem reunião nesse prazo, a vaga passa para outra empresa.

O acesso ao portal termina 6 meses depois do começo do plano. O portal avisa 30 dias antes.

## Quem vê as informações da sua empresa

A equipe da Wise Makers e a empresa que indicou você. Quem indicou acompanha tudo: a etapa, o diagnóstico, o plano, as tarefas e os resultados. Ninguém mais tem acesso.

## A reunião

A reunião pode ser gravada para o consultor escrever o plano. A gravação e os dados ficam com a Wise Makers e são tratados conforme a Lei nº 13.709/2018 (LGPD) e a política de privacidade do portal.

Mande relatórios sem o nome e o telefone dos seus clientes sempre que der.

## A sua página na Comunidade

As empresas atendidas aparecem na Comunidade Wise Partners, com uma página própria. No primeiro acesso você escolhe se quer aparecer, e pode mudar de ideia depois.

## Se quiser parar

A empresa para quando quiser, sem custo e sem justificativa.'),
('pesquisa', 1, 'Convite para a pesquisa',
'A sua empresa pode participar de uma pesquisa da UniCesumar sobre o uso do CRM. É opcional e não muda a consultoria.',
'## O que é

Uma pesquisa de iniciação científica do curso de Administração da UniCesumar, chamada "Ociosidade técnico-estratégica do CRM: diagnóstico da ausência de governança em Revenue Operations (RevOps) na adoção de plataformas de CRM em organizações B2B e B2C". CRM é o sistema em que a empresa registra os clientes e as vendas.

## Quem responde por ela

{responsaveis}

## Como a sua empresa participa

As respostas e as notas que você já dá no diagnóstico são usadas também na pesquisa. Não há nada a mais para preencher.

## O que protege você

Participar é voluntário. Quem diz não recebe a mesma consultoria, igual em tudo.

Você pode deixar de responder a qualquer pergunta e pode sair quando quiser, sem explicar e sem prejuízo.

Os resultados são publicados em conjunto. O nome da empresa e das pessoas não aparece.

Os riscos são pequenos: cansaço, algum desconforto com uma pergunta ou a chance de alguém reconhecer a empresa. Não há pagamento nem custo para participar.

## Como sair ou tirar dúvidas

Fale com quem responde pela pesquisa ou mude a sua resposta no portal, em Minha empresa. O Comitê de Ética em Pesquisa da UniCesumar atende em Maringá pelo telefone (44) 3027-6360, ramal 1345, de segunda a sexta, das 8h às 17h.');

-- Oferta e fase ----------------------------------------------------------------------------------------------------------------

create function public._oferta() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce((select valor from public.configuracoes where chave = 'oferta_consultoria'), '{}'::jsonb)
$$;

create function public._valendo_desde() returns date language sql stable security definer set search_path to 'public' as $$
  select nullif(public._oferta()->>'valendo_desde', '')::date
$$;

create function public._fase_pesquisa() returns text language sql stable security definer set search_path to 'public' as $$
  select case when public._valendo_desde() <= public.hoje() then 'valendo' else 'piloto' end
$$;

-- Última resposta de uma empresa, por qualquer porta de entrada
create function public._acordo_resposta(p_tipo text, p_indicacao uuid, p_cadastro uuid, p_empresa uuid) returns public.acordos_respostas
language sql stable security definer set search_path to 'public' as $$
  select r.* from public.acordos_respostas r
   where r.tipo = p_tipo and (r.indicacao_id = p_indicacao or r.cadastro_id = p_cadastro or r.empresa_id = p_empresa)
   order by r.created_at desc limit 1
$$;

create function public._acordo_do_lead(p_indicacao uuid, p_tipo text) returns public.acordos_respostas
language sql stable security definer set search_path to 'public' as $$
  select r.* from public.indicacoes i cross join lateral public._acordo_resposta(p_tipo, i.id, i.cadastro_id, i.empresa_id) r where i.id = p_indicacao and r.id is not null
$$;

create function public._registrar_acordo(p_tipo text, p_aceitou boolean, p_meio text, p_nome text, p_indicacao uuid, p_cadastro uuid, p_empresa uuid) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v uuid; a public.acordos_respostas;
begin
  a := public._acordo_resposta(p_tipo, p_indicacao, p_cadastro, p_empresa);
  -- Repetir a mesma resposta na mesma fase não grava de novo
  if a.id is not null and a.aceitou = p_aceitou and a.fase = public._fase_pesquisa() and a.versao = (select max(versao) from public.acordos_textos where tipo = p_tipo) then return a.id; end if;
  insert into public.acordos_respostas (tipo, versao, aceitou, meio, fase, indicacao_id, cadastro_id, empresa_id, nome, perfil_id, registrado_por)
  values (p_tipo, (select max(versao) from public.acordos_textos where tipo = p_tipo), p_aceitou, p_meio, public._fase_pesquisa(), p_indicacao, p_cadastro, p_empresa,
          left(btrim(regexp_replace(coalesce(p_nome, ''), '[' || chr(8212) || chr(8211) || ']', ',', 'g')), 160),
          case when p_meio = 'portal' then auth.uid() end, case when p_meio = 'reuniao' then auth.uid() end)
  returning id into v;
  return v;
end $$;
revoke all on function public._registrar_acordo(text, boolean, text, text, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public._acordo_resposta(text, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public._acordo_do_lead(uuid, text) from public, anon, authenticated;

-- Entra na amostra só quem aceitou com o projeto já aprovado
create function public._pesquisa_aceita(p_indicacao uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select a.aceitou and a.fase = 'valendo' from public._acordo_do_lead(p_indicacao, 'pesquisa') a), false)
$$;
revoke all on function public._pesquisa_aceita(uuid) from public, anon, authenticated;

-- Os textos com quem responde pela pesquisa e a situação dela
create function public.acordo_textos() returns jsonb language sql stable security definer set search_path to 'public' as $$
  with d as (select coalesce((select valor from public.configuracoes where chave = 'pesquisa_dados'), '{}'::jsonb) v)
  select jsonb_object_agg(t.tipo, jsonb_build_object('versao', t.versao, 'titulo', t.titulo, 'resumo', t.resumo,
           'texto', replace(t.texto, '{responsaveis}', coalesce(nullif(concat_ws(' ',
              'Pesquisador: ' || nullif(d.v->>'pesquisador', '') || '.', 'Orientadora e pesquisadora responsável: ' || nullif(d.v->>'orientadora', '') || '.',
              'Contato: ' || nullif(d.v->>'contatos', '') || '.'), ''), 'O pesquisador é aluno da UniCesumar, com a orientação de uma professora do curso.')))
         || case when t.tipo = 'pesquisa' then jsonb_build_object('aprovada', public._fase_pesquisa() = 'valendo', 'parecer', public._oferta()->>'parecer') else '{}'::jsonb end)
    from public.acordos_textos t, d
   where t.versao = (select max(x.versao) from public.acordos_textos x where x.tipo = t.tipo)
$$;
grant execute on function public.acordo_textos() to anon, authenticated;

-- Vagas ------------------------------------------------------------------------------------------------------------------------

-- Uma linha por pedido de diagnóstico com consultor. O autodiagnóstico pela página não ocupa vaga.
create function public._vagas() returns table (indicacao_id uuid, empresa text, unidade text, empresa_id uuid, parceiro_id uuid, parceiro text, pedida_em date, prazo date,
  reuniao date, concluida_em date, pesquisa boolean, pesquisa_resposta text, situacao text, virou_venda boolean)
language sql stable security definer set search_path to 'public' as $$
  with b as (
    select i.*, c.razao_social, p.nome_fantasia, d.concluido_em,
           coalesce(i.vaga_pedida_em, i.data) pedido,
           d.concluido_em is not null or i.etapa in ('dados', 'plano', 'proposta', 'negociacao', 'fechada') feito,
           coalesce((d.concluido_em at time zone 'America/Sao_Paulo')::date, d.realizado_em, i.data_reuniao, i.data) feito_em
      from public.indicacoes i join public.clientes c on c.id = i.cliente_id join public.parceiros p on p.id = i.parceiro_id
      join public.empresas_grupo e on e.id = i.empresa_grupo_id and e.codigo = 'wise'
      left join public.diagnosticos_lead d on d.indicacao_id = i.id
     where i.sentido = 'parceiro_para_grupo' and not p.demonstracao
  ), r as (
    select b.*, public._valendo_desde() valendo, public.dia_util_mais(b.pedido, coalesce((public._oferta()->>'prazo_reuniao_dias_uteis')::int, 10)) limite,
           public._pesquisa_aceita(b.id) aceitou, (select a.aceitou from public._acordo_do_lead(b.id, 'pesquisa') a) resp
      from b
  )
  select r.id, r.razao_social, r.unidade, r.empresa_id, r.parceiro_id, r.nome_fantasia, r.pedido, r.limite, r.data_reuniao,
         case when r.feito then r.feito_em end, r.aceitou, case when r.resp then 'sim' when not r.resp then 'nao' end,
         case when r.feito and (r.valendo is null or r.feito_em < r.valendo) then 'piloto'
              when r.concluido_em is not null then case when r.aceitou then 'usada' else 'sem_pesquisa' end
              when r.feito then 'a_concluir'
              when r.etapa in ('perdida', 'nutricao') then 'saiu'
              when r.data_reuniao >= public.hoje() then 'marcada'
              when r.valendo is not null and greatest(r.limite, public.dia_util_mais(r.valendo, 10)) < public.hoje() then 'prazo_vencido'
              when r.data_reuniao is not null then 'a_concluir'
              else 'fila' end,
         r.etapa = 'fechada'
    from r
$$;
revoke all on function public._vagas() from public, anon, authenticated;

create function public._vagas_numeros() returns jsonb language sql stable security definer set search_path to 'public' as $$
  with o as (select coalesce((public._oferta()->>'total')::int, 50) total, coalesce((public._oferta()->>'reserva_a_partir_de')::int, 5) perto),
  v as (select count(*) filter (where situacao = 'usada')::int usadas, count(*) filter (where situacao = 'marcada')::int marcadas from public._vagas()),
  x as (select o.total, v.usadas, v.marcadas,
               -- Reserva só existe com a contagem valendo e no fim das vagas. Reunião que não aconteceu deixa de contar no dia seguinte ou quando a data sai
               case when public._fase_pesquisa() = 'valendo' and o.total - v.usadas <= o.perto then least(v.marcadas, greatest(o.total - v.usadas, 0)) else 0 end reservadas from o, v)
  select jsonb_build_object('total', total, 'usadas', usadas, 'marcadas', marcadas, 'reservadas', reservadas, 'restam', greatest(total - usadas - reservadas, 0),
                            'valendo', public._fase_pesquisa() = 'valendo', 'gratis', total - usadas > 0) from x
$$;
revoke all on function public._vagas_numeros() from public, anon, authenticated;

-- O que qualquer página pode mostrar: só os números da oferta
create function public.vagas_publico() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('total', n->'total', 'restam', n->'restam', 'gratis', n->'gratis') from public._vagas_numeros() n
$$;
grant execute on function public.vagas_publico() to anon, authenticated;

create function public.vagas_painel() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return public._vagas_numeros() || jsonb_build_object('valendo_desde', public._valendo_desde(), 'parecer', public._oferta()->'parecer',
    'pode_comecar', public.is_parcerias(),
    'pilotos', (select count(*) from public._vagas() where situacao = 'piloto'),
    'sem_pesquisa', (select count(*) from public._vagas() where situacao = 'sem_pesquisa'),
    'fila', (select count(*) from public._vagas() where situacao = 'fila'),
    'vendas', (select count(*) from public._vagas() where virou_venda),
    'lista', coalesce((select jsonb_agg(to_jsonb(v) order by array_position(array['a_concluir','marcada','fila','prazo_vencido','usada','sem_pesquisa','piloto'], v.situacao), v.prazo)
                         from public._vagas() v where v.situacao <> 'saiu'), '[]'::jsonb));
end $$;
grant execute on function public.vagas_painel() to authenticated;

-- O ok do patrocinador: projeto aprovado pelo comitê de ética. Daqui em diante os diagnósticos contam
create function public.oferta_comecar(p_parecer text, p_data date default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if public._valendo_desde() is not null then raise exception 'A contagem já começou.' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p_parecer, ''))) < 4 then raise exception 'Escreva o número do parecer do comitê de ética.' using errcode = 'P0001'; end if;
  if coalesce(p_data, public.hoje()) < public.hoje() then raise exception 'A contagem começa hoje ou depois.' using errcode = 'P0001'; end if;
  update public.configuracoes set valor = valor || jsonb_build_object('valendo_desde', coalesce(p_data, public.hoje()), 'parecer', left(btrim(p_parecer), 60)) where chave = 'oferta_consultoria';
  return public.vagas_painel();
end $$;
grant execute on function public.oferta_comecar(text, date) to authenticated;

create function public.vaga_novo_prazo(p_indicacao uuid) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_interno() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  update public.indicacoes set vaga_pedida_em = public.hoje() where id = p_indicacao and sentido = 'parceiro_para_grupo';
end $$;
grant execute on function public.vaga_novo_prazo(uuid) to authenticated;

-- Outra unidade da mesma empresa: outro diagnóstico, outra vaga, outro plano
create function public.unidade_adicionar(p_indicacao uuid, p_unidade text, p_cnpj text default null) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare i public.indicacoes; c public.clientes; v uuid; v_nome text := btrim(regexp_replace(coalesce(p_unidade, ''), '[' || chr(8212) || chr(8211) || ']', ',', 'g'));
begin
  if not public.is_interno() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into i from public.indicacoes where id = p_indicacao and sentido = 'parceiro_para_grupo';
  if i.id is null then raise exception 'Cliente não encontrado.' using errcode = 'P0001'; end if;
  if length(v_nome) not between 2 and 120 then raise exception 'Escreva o nome da unidade, por exemplo a cidade.' using errcode = 'P0001'; end if;
  select * into c from public.clientes where id = i.cliente_id;
  v := public._registrar_indicacao_core(jsonb_build_object('sentido', 'parceiro_para_grupo', 'empresa_grupo_id', i.empresa_grupo_id,
         'cliente_razao_social', left(c.razao_social || ', ' || v_nome, 200), 'cliente_cnpj', nullif(btrim(p_cnpj), ''), 'contato_nome', c.contato_nome, 'contato_email', c.email,
         'contato_telefone', c.telefone, 'consentimento', coalesce(c.consentimento, false), 'responsavel_id', i.responsavel_id), 'interno', i.parceiro_id, i.origem);
  update public.indicacoes set unidade = v_nome, unidade_de = coalesce(i.unidade_de, i.id) where id = v;
  return v;
end $$;
grant execute on function public.unidade_adicionar(uuid, text, text) to authenticated;

-- Acordo no portal da empresa ----------------------------------------------------------------------------------------------------

create function public.acordo_do_cliente() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare e public.parceiros; i public.indicacoes; c public.acordos_respostas; q public.acordos_respostas;
begin
  select * into e from public.parceiros where id = public.parceiro_atual();
  if e.id is null or e.parceiro_origem_id is null then return null; end if;
  select * into i from public.indicacoes where empresa_id = e.id and sentido = 'parceiro_para_grupo' order by created_at desc limit 1;
  c := public._acordo_resposta('consultoria', i.id, i.cadastro_id, e.id);
  q := public._acordo_resposta('pesquisa', i.id, i.cadastro_id, e.id);
  return jsonb_build_object('precisa', not e.demonstracao and not coalesce(c.aceitou, false), 'administra', public.is_responsavel_parceiro(),
    'quem_indicou', (select nome_fantasia from public.parceiros where id = e.parceiro_origem_id), 'aceito_em', c.created_at, 'aceito_por', c.nome,
    'pesquisa', case when q.id is null then null else jsonb_build_object('aceitou', q.aceitou, 'em', q.created_at, 'fase', q.fase) end, 'textos', public.acordo_textos());
end $$;
grant execute on function public.acordo_do_cliente() to authenticated;

create function public.acordo_responder(p_consultoria boolean, p_pesquisa boolean, p_nome text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_emp uuid := public.parceiro_atual(); i public.indicacoes; eu public.perfis; v_nome text;
begin
  if v_emp is null or not exists (select 1 from public.parceiros where id = v_emp and parceiro_origem_id is not null) then raise exception 'Este acordo é da empresa atendida na consultoria.' using errcode = '42501'; end if;
  if not public.is_responsavel_parceiro() then raise exception 'Só o administrador da conta da empresa responde o acordo.' using errcode = '42501'; end if;
  select * into eu from public.perfis where id = auth.uid();
  v_nome := coalesce(nullif(btrim(p_nome), ''), eu.pessoa_nome, eu.nome);
  select * into i from public.indicacoes where empresa_id = v_emp and sentido = 'parceiro_para_grupo' order by created_at desc limit 1;
  if p_consultoria is not null then
    if not p_consultoria then raise exception 'Para usar a área da consultoria é preciso aceitar o acordo.' using errcode = 'P0001'; end if;
    perform public._registrar_acordo('consultoria', true, 'portal', v_nome, i.id, i.cadastro_id, v_emp);
  end if;
  if p_pesquisa is not null then perform public._registrar_acordo('pesquisa', p_pesquisa, 'portal', v_nome, i.id, i.cadastro_id, v_emp); end if;
  return public.acordo_do_cliente();
end $$;
grant execute on function public.acordo_responder(boolean, boolean, text) to authenticated;

-- Acordo dito em voz alta na reunião, registrado por quem conduziu. Só o que a pessoa respondeu: sim ou não
create function public.acordo_do_lead(p_indicacao uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v jsonb;
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select jsonb_object_agg(t, (select jsonb_build_object('aceitou', a.aceitou, 'meio', a.meio, 'fase', a.fase, 'nome', a.nome, 'em', a.created_at,
           'por', (select nome from public.perfis where id = a.registrado_por)) from public._acordo_do_lead(p_indicacao, t) a)) into v from unnest(array['consultoria', 'pesquisa']) t;
  return v || jsonb_build_object('textos', public.acordo_textos(), 'concluido_em', (select concluido_em from public.diagnosticos_lead where indicacao_id = p_indicacao));
end $$;
grant execute on function public.acordo_do_lead(uuid) to authenticated;

create function public.acordo_na_reuniao(p_indicacao uuid, p_tipo text, p_aceitou boolean, p_nome text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare i public.indicacoes;
begin
  if not public.is_interno() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into i from public.indicacoes where id = p_indicacao and sentido = 'parceiro_para_grupo';
  if i.id is null then raise exception 'Cliente não encontrado.' using errcode = 'P0001'; end if;
  if p_tipo not in ('consultoria', 'pesquisa') or p_aceitou is null then raise exception 'Marque o que a pessoa respondeu.' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p_nome, ''))) < 2 then raise exception 'Escreva o nome de quem respondeu.' using errcode = 'P0001'; end if;
  perform public._registrar_acordo(p_tipo, p_aceitou, 'reuniao', p_nome, i.id, i.cadastro_id, i.empresa_id);
  return public.acordo_do_lead(p_indicacao);
end $$;
grant execute on function public.acordo_na_reuniao(uuid, text, boolean, text) to authenticated;

-- Diagnóstico feito por inteiro: acordo aceito e as 25 notas. Só aqui a vaga é gasta
create function public.diagnostico_concluir(p_indicacao uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare i public.indicacoes; d public.diagnosticos_lead;
begin
  if not public.is_interno() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into i from public.indicacoes where id = p_indicacao and sentido = 'parceiro_para_grupo' for update;
  if i.id is null then raise exception 'Cliente não encontrado.' using errcode = 'P0001'; end if;
  select * into d from public.diagnosticos_lead where indicacao_id = p_indicacao for update;
  if d.concluido_em is not null then return; end if;
  if not coalesce((select a.aceitou from public._acordo_do_lead(p_indicacao, 'consultoria') a), false) then raise exception 'Falta o aceite do acordo da consultoria.' using errcode = 'P0001'; end if;
  if d.matriz_resultado is null then
    raise exception 'Faltam notas da Matriz 5x5: % de 25 marcadas.', (select count(*) from jsonb_each_text(coalesce(d.matriz, '{}'::jsonb)) x where x.value ~ '^[1-5]$') using errcode = 'P0001';
  end if;
  update public.diagnosticos_lead set concluido_em = now(), concluido_por = auth.uid(), realizado_em = coalesce(realizado_em, i.data_reuniao, public.hoje()) where indicacao_id = p_indicacao;
  if i.etapa in ('em_contato', 'reuniao') then
    update public.indicacoes set data_reuniao = coalesce(data_reuniao, public.hoje()), etapa = 'dados' where id = p_indicacao;
  end if;
end $$;
grant execute on function public.diagnostico_concluir(uuid) to authenticated;

-- Depois de concluído, as notas ficam como foram dadas
create function public.trg_matriz_congelada() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if old.concluido_em is not null and new.matriz is distinct from old.matriz then raise exception 'O diagnóstico foi concluído. As notas da Matriz não mudam mais.' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger t_matriz_congelada before update on public.diagnosticos_lead for each row execute function public.trg_matriz_congelada();

-- Plano escrito no Claude e colado pelo consultor. Entra como rascunho, para revisar e publicar
create function public.plano_colar(p_indicacao uuid, p_conteudo jsonb) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare i public.indicacoes; v uuid;
begin
  if not public.is_interno() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into i from public.indicacoes where id = p_indicacao and sentido = 'parceiro_para_grupo';
  if i.id is null then raise exception 'Cliente não encontrado.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_conteudo) is distinct from 'object' or jsonb_typeof(p_conteudo->'roteiro') is distinct from 'array' or jsonb_array_length(p_conteudo->'roteiro') = 0 then
    raise exception 'O texto colado não tem o roteiro dos meses. Copie a resposta inteira do Claude.' using errcode = 'P0001';
  end if;
  if p_conteudo::text ~ ('[' || chr(8212) || chr(8211) || ']') then p_conteudo := regexp_replace(p_conteudo::text, '[' || chr(8212) || chr(8211) || ']', ',', 'g')::jsonb; end if;
  update public.planos_empresa set situacao = 'arquivado' where indicacao_id = p_indicacao and situacao in ('rascunho', 'erro', 'gerando');
  insert into public.planos_empresa (indicacao_id, parceiro_id, origem, situacao, conteudo, feito_por, gerado_em, gerado_por)
  values (p_indicacao, i.empresa_id, 'consultoria', 'rascunho', p_conteudo, 'consultor', now(), auth.uid()) returning id into v;
  return v;
end $$;
grant execute on function public.plano_colar(uuid, jsonb) to authenticated;

-- Fim da consultoria -----------------------------------------------------------------------------------------------------------

create function public._consultoria_encerrada(p public.parceiros) returns boolean language sql stable security definer set search_path to 'public' as $$
  select p.parceiro_origem_id is not null and p.consultoria_ate < public.hoje()
$$;
revoke all on function public._consultoria_encerrada(public.parceiros) from public, anon;
grant execute on function public._consultoria_encerrada(public.parceiros) to authenticated;

create or replace function public.parceiro_atual() returns uuid language sql stable security definer set search_path to 'public' as $$
  -- Fim da consultoria fecha a conta só de quem não é parceiro
  select f.parceiro_id from public.perfis f join public.parceiros p on p.id = f.parceiro_id
   where f.id = auth.uid() and f.ativo and f.papel = 'parceiro' and (f.acesso_ate is null or f.acesso_ate >= public.hoje())
     and not (p.parceiro_origem_id is not null and p.data_assinatura is null and coalesce(p.consultoria_ate < public.hoje(), false))
$$;

-- Vale também depois do fim, para a tela de encerramento
create function public.minha_consultoria() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare e public.parceiros; g public.perfis; v_dias int; a jsonb; d jsonb;
begin
  select p.* into e from public.perfis f join public.parceiros p on p.id = f.parceiro_id where f.id = auth.uid() and f.ativo and f.papel = 'parceiro';
  if e.id is null or e.parceiro_origem_id is null then return null; end if;
  select * into g from public.perfis where id = public._gerente_de(e.id);
  v_dias := e.consultoria_ate - public.hoje();
  if v_dias <= 30 then
    a := public._vendas_periodo(e.id, 'antes'); d := public._vendas_periodo(e.id, 'depois');
  end if;
  return jsonb_build_object('empresa', e.nome_fantasia, 'ate', e.consultoria_ate, 'dias', v_dias, 'encerrada', coalesce(v_dias < 0, false), 'perto', coalesce(v_dias between 0 and 30, false),
    'parceira', e.data_assinatura is not null, 'gerente', jsonb_build_object('nome', g.nome, 'telefone', public.somente_digitos(g.telefone)),
    'resumo', case when v_dias <= 30 then jsonb_build_object('antes', a, 'depois', d, 'variacao', public._variacao((a->>'faturamento')::numeric, (d->>'faturamento')::numeric),
      'tarefas', (select jsonb_build_object('total', count(*), 'feitas', count(*) filter (where status = 'feito')) from public.tarefas_empresa where parceiro_id = e.id),
      'objetivos', coalesce((select jsonb_agg(jsonb_build_object('titulo', o.titulo, 'pct', c.pct, 'situacao', c.situacao) order by o.ordem)
                               from public.objetivos_empresa o join public._objetivos_calculados(e.id) c on c.id = o.id), '[]'::jsonb)) end);
end $$;
grant execute on function public.minha_consultoria() to authenticated;

-- Quem indicou acompanha tudo: faz parte do acordo, que é condição do diagnóstico
create or replace function public.cadastro_mostra_andamento(p_cadastro uuid) returns boolean language sql stable security definer set search_path to 'public' as $$ select true $$;

-- Mudanças nas funções que já existem ----------------------------------------------------------------------------------------------
create function pg_temp.troca(p_f regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_f);
begin
  if position(p_de in d) = 0 then raise exception 'trecho nao achado em %: %', p_f, left(p_de, 80); end if;
  execute replace(d, p_de, p_para);
end $$;

-- A. Quem indicou vê tudo, sem autorização à parte
alter table public.cadastros_cliente alter column autoriza_parceiro set default true;
update public.cadastros_cliente set autoriza_parceiro = true where not autoriza_parceiro;
alter table public.cadastros_cliente add column razao_social text not null default '' check (length(razao_social) <= 200);

-- B. A venda não mexe na consultoria: negócio perdido não cancela mais as mensagens de acompanhamento
select pg_temp.troca('trg_indicacao_funil_depois()', $x$  if tg_op = 'UPDATE' and new.etapa = 'perdida' and old.etapa <> 'perdida' then
    update public.acompanhamentos set situacao = 'pulada' where indicacao_id = new.id and situacao = 'pendente';
    update public.tarefas set status = 'cancelada' where indicacao_id = new.id and tipo = 'acompanhamento' and status not in ('feito', 'cancelada');
  end if;
$x$, '');

-- C. Consultoria com plano (as 50 vagas, quando passar a ser paga) e consultoria acompanhada são vendas diferentes. Só a acompanhada conta para o Elite
alter table public.indicacoes add column produto text not null default 'acompanhada' check (produto in ('acompanhada', 'plano'));
comment on column public.indicacoes.produto is 'O que foi vendido: consultoria acompanhada (mês 1, mês 2 e contínuo) ou só o diagnóstico com plano de ação.';

create or replace function public.resultado_nivel(p_parceiro uuid, p_ref date default null) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    -- Só reunião que aconteceu: diagnóstico concluído ou etapa que vem depois dele. Reunião marcada não conta
    'reunioes_wise', count(i.id) filter (where i.etapa in ('dados', 'plano', 'proposta', 'negociacao', 'fechada')
                                          or exists (select 1 from public.diagnosticos_lead d where d.indicacao_id = i.id and d.concluido_em is not null)),
    'contratos_wise', count(i.id) filter (where i.etapa = 'fechada' and i.produto = 'acompanhada'),
    'carteira_perfil', (select p.carteira_icp from public.parceiros p where p.id = p_parceiro))
  from public.indicacoes i
  where i.parceiro_id = p_parceiro and i.sentido = 'parceiro_para_grupo'
    and (i.empresa_grupo_id is null or i.empresa_grupo_id = (select e.id from public.empresas_grupo e where e.codigo = 'wise'))
$$;
insert into public.requisitos_nivel (nivel, grupo, regra, descricao, vigente_desde, versao) values
  ('B', 'resultado', '{"reunioes_wise": 1}', 'Um cliente indicado fez o diagnóstico com a Wise', public.hoje(), 3),
  ('A', 'resultado', '{"contratos_wise": 5, "carteira_perfil": 50}', '5 clientes indicados que contrataram a consultoria acompanhada e carteira com pelo menos 50 empresas no perfil', public.hoje(), 3);
select pg_temp.troca('cumpre_nivel(uuid,text,date)', $x$'Primeira reunião de um cliente indicado por você com a Wise'$x$, $x$'O primeiro diagnóstico de um cliente indicado por você'$x$);
select pg_temp.troca('cumpre_nivel(uuid,text,date)', $x$'%s clientes indicados com contrato fechado com a Wise (hoje: %s)'$x$, $x$'%s clientes indicados com a consultoria acompanhada contratada (hoje: %s)'$x$);
select pg_temp.troca('verificar_subida_nivel(uuid)', $x$Parabéns! Um cliente indicado por vocês fez a primeira reunião com a Wise, e a parceria passou para o nível Premium. A partir de agora, a Wise também indica a sua empresa aos clientes dela.$x$,
  $x$Parabéns! Um cliente indicado por vocês fez o diagnóstico com a Wise, e a parceria passou para o nível Premium. A partir de agora, a Wise também indica a sua empresa aos clientes dela, e vocês podem participar de RFP.$x$);

-- D. RFP: participa quem é Premium ou Elite. Quem já estava num pedido aberto continua nele
create or replace function public.elegivel_rfp(p_parceiro uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.parceiro_assinado(p_parceiro) and exists (select 1 from public.parceiros p where p.id = p_parceiro and p.nivel in ('A', 'B'))
     and coalesce(btrim(public.valor_campo(p_parceiro, 'o_que_faz') #>> '{}'), '') <> ''
$$;
create function public.trg_rfp_so_premium() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.parceiro_id is not null and not exists (select 1 from public.parceiros p where p.id = new.parceiro_id and (p.nivel in ('A', 'B') or p.demonstracao)) then
    raise exception 'Só parceiro Premium ou Elite participa de RFP.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger t_rfp_so_premium before insert on public.rfp_participantes for each row execute function public.trg_rfp_so_premium();

-- E. Parceria não se encerra por falta de movimento. O que existia para isso sai; quem esfria entra na Base de parceiros
select pg_temp.troca('rotina_diaria()', $x$n_desl := public.avaliar_desligamentos();$x$, $x$n_desl := 0;
  perform public.consultoria_rotina();
  perform public.base_rotina();$x$);
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('avaliar_desligamentos', 'abrir_desligamento_inadequacao', 'decidir_desligamento', 'gerar_aviso_desligamento', 'registrar_tentativa_retomada', 'encerrar_parceria') loop
    execute 'drop function ' || f;
  end loop;
end $$;

-- F. Base Ativa é só do Elite. Empresa que já estava no quadro segue
select pg_temp.troca('base_ativa_incluir(uuid,text,date,text)', $x$  if exists (select 1 from public.ciclos_base_ativa where parceiro_id = p_parceiro and$x$,
  $x$  if (select nivel from public.parceiros where id = p_parceiro) is distinct from 'A' then raise exception 'O Base Ativa é dos parceiros Elite.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.ciclos_base_ativa where parceiro_id = p_parceiro and$x$);

-- G. O parceiro pode indicar a própria empresa
select pg_temp.troca('_registrar_indicacao_core(jsonb,text,uuid,text)', $x$  if v_sentido = 'parceiro_para_grupo' and p_papel = 'parceiro' and v_cnpj is not null
     and exists (select 1 from public.parceiros x where x.id = p_parceiro and public.somente_digitos(x.cnpj) = v_cnpj) then
    raise exception 'Este é o CNPJ da sua própria empresa. Indique outra empresa.' using errcode = 'P0001';
  end if;

$x$, '');

-- H. Empresa que já tem cadastro: diz isso e com quem falar para receber o login e a senha
create function public._gerente_da_porta() returns public.perfis language sql stable security definer set search_path to 'public' as $$
  select f.* from public.perfis f where f.papel in ('admin', 'parcerias') and f.ativo and not f.demonstracao and not f.is_diretor
   order by (public.somente_digitos(f.telefone) is null), (select count(*) from public.parceiros p where p.responsavel_id = f.id) desc, f.id limit 1
$$;
revoke all on function public._gerente_da_porta() from public, anon, authenticated;

create function public._ja_cadastrada() returns text language sql stable security definer set search_path to 'public' as $$
  select 'Esta empresa já tem cadastro no Wise Partners. Fale com ' || coalesce(split_part(g.nome, ' ', 1), 'a Wise') || ', gerente de parcerias, pelo WhatsApp'
         || coalesce(' ' || public.somente_digitos(g.telefone), '') || ' para receber o seu login e a sua senha.' from public._gerente_da_porta() g
$$;
revoke all on function public._ja_cadastrada() from public, anon, authenticated;

create function public.cnpj_situacao(p_cnpj text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v text := public.somente_digitos(p_cnpj); g public.perfis;
begin
  if length(coalesce(v, '')) <> 14 then return jsonb_build_object('valido', false); end if;
  if not exists (select 1 from public.parceiros where public.somente_digitos(cnpj) = v) and not exists (select 1 from public.cadastros_cliente where public.somente_digitos(cnpj) = v) then
    return jsonb_build_object('valido', true, 'cadastrada', false);
  end if;
  g := public._gerente_da_porta();
  return jsonb_build_object('valido', true, 'cadastrada', true, 'mensagem', public._ja_cadastrada(), 'gerente', split_part(g.nome, ' ', 1), 'whatsapp', public.somente_digitos(g.telefone));
end $$;
grant execute on function public.cnpj_situacao(text) to anon, authenticated;

select pg_temp.troca('entrar_fila_landing(jsonb)', $x$raise exception 'Sua empresa já tem cadastro no Wise Partners. Peça um acesso a quem cuida do portal na sua empresa ou fale com a Wise.' using errcode = '23505';$x$,
  $x$raise exception '%', public._ja_cadastrada() using errcode = '23505';$x$);
select pg_temp.troca('cadastrar_parceiro_landing(jsonb)', $x$raise exception 'Esta empresa já está cadastrada no programa.' using errcode = '23505';$x$, $x$raise exception '%', public._ja_cadastrada() using errcode = '23505';$x$);

-- Dado parecido com o de outra empresa (nome, e-mail ou telefone): o gerente recebe um aviso para conferir
create function public._parecidas(p_nome text, p_email text, p_fone text, p_cnpj text) returns text language sql stable security definer set search_path to 'public' as $$
  with a as (select public.normalizar_texto(p_nome) nome, lower(btrim(p_email)) email, right(public.somente_digitos(p_fone), 8) fone, public.somente_digitos(p_cnpj) cnpj),
  b as (
    select p.nome_fantasia nome, public.normalizar_texto(p.nome_fantasia) n, public.normalizar_texto(p.razao_social) r, public.somente_digitos(p.cnpj) cnpj, null::text email, null::text fone from public.parceiros p where not p.demonstracao
    union all select p.nome_fantasia, null, null, public.somente_digitos(p.cnpj), lower(c.email), right(public.somente_digitos(c.whatsapp), 8)
      from public.contatos c join public.parceiro_contatos pc on pc.contato_id = c.id join public.parceiros p on p.id = pc.parceiro_id where not p.demonstracao
    union all select p.nome_fantasia, null, null, public.somente_digitos(p.cnpj), lower(f.email), right(public.somente_digitos(f.telefone), 8) from public.perfis f join public.parceiros p on p.id = f.parceiro_id where not p.demonstracao
    union all select c.razao_social, public.normalizar_texto(c.razao_social), null, c.cnpj_digitos, lower(c.email), right(public.somente_digitos(c.telefone), 8) from public.clientes c
    union all select c.empresa, public.normalizar_texto(c.empresa), public.normalizar_texto(c.razao_social), public.somente_digitos(c.cnpj), lower(c.email), right(public.somente_digitos(c.whatsapp), 8) from public.cadastros_cliente c
    union all select c.empresa, public.normalizar_texto(c.empresa), null, c.cnpj, lower(c.email), right(public.somente_digitos(c.whatsapp), 8) from public.cadastros_landing c)
  select string_agg(distinct b.nome, ', ') from a, b
   where (b.cnpj is null or a.cnpj is null or b.cnpj <> a.cnpj)
     and ((length(a.nome) >= 4 and (b.n = a.nome or b.r = a.nome or (length(b.n) >= 6 and length(a.nome) >= 6 and (b.n like '%' || a.nome || '%' or a.nome like '%' || b.n || '%'))))
          or b.email = a.email or (length(a.fone) = 8 and b.fone = a.fone))
$$;
revoke all on function public._parecidas(text, text, text, text) from public, anon, authenticated;

create function public.trg_cadastro_parecido() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v text; g public.perfis; n jsonb := to_jsonb(new);
begin
  if coalesce((n->>'demonstracao')::boolean, false) then return new; end if;
  -- Antes de gravar, para não achar o próprio cadastro
  v := public._parecidas(new.empresa, new.email, new.whatsapp, new.cnpj);
  if v is not null then
    g := public._gerente_da_porta();
    if g.id is not null then
      perform public.notificar(g.id, 'cadastro_parecido', 'Cadastro parecido com outro', format('%s tem nome, e-mail ou telefone igual ou parecido com: %s. Confira se é a mesma empresa.', new.empresa, left(v, 300)),
        case when tg_table_name = 'cadastros_landing' then '/app/candidatos?id=' || new.id else '/app/oportunidades/wise' end);
    end if;
  end if;
  return new;
end $$;
create trigger t_cadastro_parecido before insert on public.cadastros_cliente for each row execute function public.trg_cadastro_parecido();
create trigger t_cadastro_parecido before insert on public.cadastros_landing for each row execute function public.trg_cadastro_parecido();

-- I. Página do link: CNPJ, vendedores e o acordo; pesquisa à parte
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$  v_ip text := nullif(p->>'ip_hash', '');$x$, $x$  v_ip text := nullif(p->>'ip_hash', '');
  v_cnpj text := public.somente_digitos(p->>'cnpj');
  v_vend int := case when p->>'vendedores' ~ '^\d{1,4}$' then (p->>'vendedores')::int end;
  v_gratis boolean := coalesce((public.vagas_publico()->>'gratis')::boolean, true);$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$  -- Um cadastro por e-mail no portal inteiro.$x$, $x$  if length(coalesce(v_cnpj, '')) <> 14 then raise exception 'Confira o CNPJ da empresa.' using errcode = 'P0001'; end if;
  if v_vend is null then raise exception 'Diga quantas pessoas vendem na empresa.' using errcode = 'P0001'; end if;
  if coalesce((p->>'aceite_acordo')::boolean, false) is not true then raise exception 'É preciso aceitar o acordo da consultoria.' using errcode = 'P0001'; end if;

  -- Um cadastro por e-mail no portal inteiro.$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$  v_sit := public.situacao_email_cliente(v_email);$x$, $x$  -- A mesma empresa com outro e-mail: o cadastro é um só, pelo CNPJ
  if exists (select 1 from public.cadastros_cliente where public.somente_digitos(cnpj) = v_cnpj)
     or exists (select 1 from public.parceiros where public.somente_digitos(cnpj) = v_cnpj and parceiro_origem_id is not null) then
    raise exception '%', public._ja_cadastrada() using errcode = '23505';
  end if;
  v_sit := public.situacao_email_cliente(v_email);$x$);
-- Perfil da consultoria com especialista: faixa de faturamento e o mínimo de vendedores. Sem vaga livre, todo pedido vira conversa com o consultor
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$public.faixa_faturamento_ordem(v_cfg.icp_faturamento_min);
  select$x$, $x$public.faixa_faturamento_ordem(v_cfg.icp_faturamento_min)
           and v_vend >= coalesce(v_cfg.icp_min_vendedores, 2);
  select$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$utm_source, utm_medium, utm_campaign, utm_content, utm_term, referencia, questionario_versao, respostas, ip_hash)
$x$, $x$utm_source, utm_medium, utm_campaign, utm_content, utm_term, referencia, questionario_versao, respostas, ip_hash, razao_social, pesquisa_aceite)
$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$btrim(p->>'empresa'), '',
    '', v_faixa, 0, '', '', coalesce((p->>'autoriza_parceiro')::boolean, false),$x$, $x$btrim(p->>'empresa'), v_cnpj,
    '', v_faixa, v_vend, '', '', true,$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$case when v_icp then 'lead' else 'solo' end,
    case when v_icp then 'cadastrado' else 'formulario' end, v_chave,$x$, $x$case when v_icp or not v_gratis then 'lead' else 'solo' end,
    case when v_icp or not v_gratis then 'cadastrado' else 'formulario' end, v_chave,$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$public.questionario_ativo(), '{}'::jsonb, v_ip)$x$, $x$public.questionario_ativo(), '{}'::jsonb, v_ip, left(btrim(coalesce(p->>'razao_social', '')), 200), coalesce((p->>'aceite_pesquisa')::boolean, false))$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$  insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id, dados)
  values ('cadastro',$x$, $x$  perform public._registrar_acordo('consultoria', true, 'pagina', p->>'nome', null, v_id, null);
  if p ? 'aceite_pesquisa' then perform public._registrar_acordo('pesquisa', coalesce((p->>'aceite_pesquisa')::boolean, false), 'pagina', p->>'nome', null, v_id, null); end if;
  insert into public.formulario_eventos (tipo, cadastro_id, link_id, parceiro_id, dados)
  values ('cadastro',$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$  if v_icp then
    begin$x$, $x$  if v_icp or not v_gratis then
    begin$x$);
select pg_temp.troca('cadastrar_cliente_parceiro(jsonb)', $x$'caminho', case when v_icp then 'lead' else 'solo' end,$x$, $x$'caminho', case when v_icp or not v_gratis then 'lead' else 'solo' end,$x$);
update public.config_landing_cliente set texto_parceiro = regexp_replace(texto_parceiro, '^Oi\M', 'Olá') where texto_parceiro ~ '^Oi\M';

-- Lembrete para terminar o diagnóstico é só de quem está fazendo sozinho. Quem espera o consultor não recebe. E não existe segunda medição
select pg_temp.troca('formulario_lembretes_pendentes()', $x$             when c.formulario_concluido_em < now() - interval '90 days' and c.reavaliacao_lembrete_em is null
                  and c.empresa_id is not null then '90'
$x$, '');
select pg_temp.troca('formulario_lembretes_pendentes()', $x$when c.formulario_concluido_em is null and c.lembretes_enviados < 4 and c.lembrete_72_em is null$x$,
  $x$when c.caminho = 'solo' and c.formulario_concluido_em is null and c.lembretes_enviados < 4 and c.lembrete_72_em is null$x$);
select pg_temp.troca('formulario_lembretes_pendentes()', $x$when c.formulario_concluido_em is null and c.lembretes_enviados < 4 and c.lembrete_24_em is null$x$,
  $x$when c.caminho = 'solo' and c.formulario_concluido_em is null and c.lembretes_enviados < 4 and c.lembrete_24_em is null$x$);

-- J. Os termos da parceria são aceitos no primeiro acesso, com os dados da empresa. O cadastro pela página não vale como assinatura
select pg_temp.troca('cadastrar_parceiro_landing(jsonb)', $x$  insert into public.aprovacoes (parceiro_id, tipo, aprovado_por, observacao)
  values (v_parceiro, 'aceite_eletronico', null, format('Termo padrão versão %s aceito na landing page.', v_cfg.termo_versao));
$x$, '');
select pg_temp.troca('cadastrar_parceiro_landing(jsonb)', $x$,
         data_assinatura = public.hoje(), etapa = 'onboarding'$x$, '');
select pg_temp.troca('aprovar_cadastro_landing(uuid)', $x$,
         data_assinatura = public.hoje(), etapa = 'onboarding'$x$, '');
select pg_temp.troca('aprovar_cadastro_landing(uuid)', $x$  insert into public.aprovacoes (parceiro_id, tipo, aprovado_por, observacao)
  values (v_parceiro, 'aceite_eletronico', null,
    format('Termo padrão versão %s aceito %s em %s; aprovado da fila.', c.termo_versao,
           case c.origem when 'comunidade' then 'no cadastro da Comunidade Wise Partners' else 'na landing page' end,
           to_char(c.aceite_em at time zone 'America/Sao_Paulo', 'DD/MM/YYYY')));
$x$, '');

-- K. Comunidade: aviso no primeiro acesso, com a escolha de não aparecer
alter table public.parceiros add column aparece_comunidade boolean not null default true, add column comunidade_aceite_em timestamptz, add column comunidade_aceite_por text check (length(comunidade_aceite_por) <= 160);
create or replace function public.na_comunidade(p public.parceiros) returns boolean language sql stable security definer set search_path to 'public' as $$
  select p.aparece_comunidade and p.data_encerramento is null and p.tipo_parceria in ('comercial', 'institucional', 'cliente')
     and not exists (select 1 from public.etapas_funil e where e.codigo = p.etapa and e.perda)
$$;
create function public.minha_comunidade() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('aparece', p.aparece_comunidade, 'respondido', p.comunidade_aceite_em is not null, 'administra', public.is_responsavel_parceiro(), 'demonstracao', p.demonstracao,
           'publicada', exists (select 1 from public.paginas_comunidade g where g.parceiro_id = p.id), 'id', p.id)
    from public.parceiros p where p.id = public.parceiro_atual()
$$;
grant execute on function public.minha_comunidade() to authenticated;
create function public.comunidade_escolher(p_aparece boolean) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v uuid := public.parceiro_atual(); f public.perfis;
begin
  if v is null or not public.is_responsavel_parceiro() then raise exception 'Só o administrador da conta da empresa escolhe isso.' using errcode = '42501'; end if;
  if p_aparece is null then raise exception 'Escolha se a empresa aparece.' using errcode = 'P0001'; end if;
  select * into f from public.perfis where id = auth.uid();
  update public.parceiros set aparece_comunidade = p_aparece, comunidade_aceite_em = now(), comunidade_aceite_por = left(coalesce(f.pessoa_nome, f.nome), 160) where id = v;
  if not p_aparece then
    perform public.notificar_responsavel(v, 'comunidade', 'Empresa saiu da Comunidade', format('%s escolheu não aparecer na Comunidade.', (select nome_fantasia from public.parceiros where id = v)), '/app/parceiros/' || v);
  end if;
  return public.minha_comunidade();
end $$;
grant execute on function public.comunidade_escolher(boolean) to authenticated;
-- Aceite que chegou por conversa, registrado pelo gerente
create function public.comunidade_registrar_aceite(p_parceiro uuid, p_aparece boolean, p_nome text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_nome, ''))) < 2 then raise exception 'Escreva o nome de quem respondeu.' using errcode = 'P0001'; end if;
  update public.parceiros set aparece_comunidade = coalesce(p_aparece, true), comunidade_aceite_em = now(), comunidade_aceite_por = left(btrim(p_nome), 160) where id = p_parceiro;
end $$;
grant execute on function public.comunidade_registrar_aceite(uuid, boolean, text) to authenticated;
-- Quem aceitou os termos aceitou a página (seção 11 dos termos)
update public.parceiros p set comunidade_aceite_em = a.em, comunidade_aceite_por = a.nome
  from (select distinct on (parceiro_id) parceiro_id, aceito_em em, nome from public.termos_aceites order by parceiro_id, aceito_em) a where a.parceiro_id = p.id;

-- L. Interesse em uma empresa da Comunidade (o toque no botão de falar sobre ela) vira tarefa
select pg_temp.troca('pedir_contato_comunidade(uuid,text,text)', $x$  perform public._avisar_interesse($x$, $x$  if not exists (select 1 from public.parceiros where id = v_eu and demonstracao) then
    insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, criado_por, parceiro_id, origem, tipo, grupo, chave_regra, link, etiquetas, inicio, prazo)
    values (left(format('Responder %s, que quer falar com %s', v_nome, p.nome_fantasia), 200),
            left(format('%s tocou no botão de falar sobre %s na Comunidade (protocolo %s).%s Pergunte o que a empresa precisa e, se fizer sentido, abra o pedido no RFP.', v_nome, p.nome_fantasia, v_prot,
                   coalesce(' Mensagem: ' || nullif(btrim(p_mensagem), ''), '')), 5000),
            'a_fazer', 'alta', public._gerente_de(v_eu), null, v_eu, 'manual', 'interesse', 'responder', 'interesse:' || v_prot, '/app/parceiros/' || v_eu, array['Comunidade'],
            public.dia_util_mais(public.hoje(), 0), public.dia_util_mais(public.hoje(), 1));
  end if;
  perform public._avisar_interesse($x$);

-- M. Plano: matriz obrigatória, 6 meses de acesso, sem reavaliação e uma mensagem de acompanhamento por vez
create function public._proximo_acompanhamento(p_indicacao uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare a public.acompanhamentos; i public.indicacoes; v_cli text; v_t uuid; v_dia date;
begin
  if exists (select 1 from public.tarefas where indicacao_id = p_indicacao and tipo = 'acompanhamento' and status not in ('feito', 'cancelada')) then return; end if;
  select * into a from public.acompanhamentos where indicacao_id = p_indicacao and situacao = 'pendente' order by quando limit 1;
  if a.id is null then return; end if;
  select * into i from public.indicacoes where id = p_indicacao;
  select razao_social into v_cli from public.clientes where id = i.cliente_id;
  v_dia := public.dia_util_mais(greatest(a.quando, public.hoje()), 0);
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, parceiro_id, origem, tipo, grupo, chave_regra, link, etiquetas, inicio, prazo, indicacao_id)
  values (left(format('Mandar a mensagem de acompanhamento para %s', coalesce(v_cli, 'a empresa')), 200),
          'O texto está pronto no cartão do cliente. Revise e envie no grupo.', 'a_fazer', 'normal', i.responsavel_id, i.parceiro_id, 'manual', 'acompanhamento', 'acompanhar',
          'acompanhamento:' || a.id, '/app/oportunidades/o/' || i.id || '?aba=plano', array['Consultoria'], v_dia, v_dia, i.id) returning id into v_t;
  update public.acompanhamentos set tarefa_id = v_t where id = a.id;
end $$;
revoke all on function public._proximo_acompanhamento(uuid) from public, anon, authenticated;

create function public.trg_acompanhamento_seguinte() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.situacao <> 'pendente' and old.situacao = 'pendente' and new.indicacao_id is not null then
    update public.tarefas set status = case when new.situacao = 'pulada' then 'cancelada' else 'feito' end where id = new.tarefa_id and status not in ('feito', 'cancelada');
    perform public._proximo_acompanhamento(new.indicacao_id);
  end if;
  return null;
end $$;
create trigger t_acompanhamento_seguinte after update of situacao on public.acompanhamentos for each row execute function public.trg_acompanhamento_seguinte();

select pg_temp.troca('_publicar_plano(uuid,uuid)', $x$  v_emp := pl.parceiro_id;
$x$, $x$  -- O plano da consultoria sai do diagnóstico inteiro: as 25 notas da Matriz 5x5 e o acordo aceito
  if pl.origem = 'consultoria' and pl.indicacao_id is not null
     and not exists (select 1 from public.diagnosticos_lead d where d.indicacao_id = pl.indicacao_id and d.concluido_em is not null and d.matriz_resultado is not null)
     and not exists (select 1 from public.planos_empresa x where x.indicacao_id = pl.indicacao_id and x.publicado_em is not null) then
    raise exception 'Conclua o diagnóstico antes de publicar o plano: as 25 notas da Matriz 5x5 e o acordo aceito.' using errcode = 'P0001';
  end if;
  v_emp := pl.parceiro_id;
$x$);
select pg_temp.troca('_publicar_plano(uuid,uuid)', $x$o roteiro dos 3 meses.$x$, $x$o roteiro dos meses.$x$);
select pg_temp.troca('_publicar_plano(uuid,uuid)', $x$fim = coalesce(fim, public.hoje() + 90)
   where id = p_plano returning fim into v_fim;
$x$, $x$fim = coalesce(fim, (coalesce(inicio, public.hoje()) + make_interval(months => coalesce((public._oferta()->>'meses_acesso')::int, 6)))::date)
   where id = p_plano returning fim into v_fim;
  -- O prazo é da consultoria, não da conta: quem também é parceiro continua no portal
  update public.parceiros set consultoria_ate = greatest(v_fim, (select (l.inicio + make_interval(months => coalesce((public._oferta()->>'meses_acesso')::int, 6)))::date from public.planos_empresa l where l.id = p_plano))
   where id = v_emp and consultoria_ate is null;
$x$);
do $$
declare d text := pg_get_functiondef('public._publicar_plano(uuid,uuid)'::regprocedure); a int; b int;
begin
  -- As tarefas de acompanhamento passam a nascer uma por vez, e a reavaliação do mês 3 sai
  a := position('      returning id into v_ac_id;' in d); b := position('    end loop;
    insert into public.tarefas (titulo' in d);
  if a = 0 or b = 0 then raise exception 'trecho do acompanhamento nao achado'; end if;
  d := left(d, a - 1) || '      ;
' || substr(d, b);
  a := position('    insert into public.tarefas (titulo' in d); b := position('    perform public.lead_wise_tarefas(pl.indicacao_id);' in d);
  if a = 0 or b = 0 then raise exception 'trecho da reavaliacao nao achado'; end if;
  d := left(d, a - 1) || '    perform public._proximo_acompanhamento(pl.indicacao_id);
' || substr(d, b);
  execute d;
end $$;

-- As empresas que já estão na consultoria: o prazo sai das contas e passa para a empresa
update public.parceiros p set consultoria_ate = coalesce((select max(f.acesso_ate) from public.perfis f where f.parceiro_id = p.id),
         (select greatest(l.fim, (l.inicio + interval '6 months')::date) from public.planos_empresa l where l.parceiro_id = p.id and l.situacao = 'publicado' order by l.publicado_em desc limit 1))
 where p.parceiro_origem_id is not null and not p.demonstracao;
select set_config('wise.bypass_perfil', 'on', true);
update public.perfis f set acesso_ate = null from public.parceiros p where p.id = f.parceiro_id and p.parceiro_origem_id is not null and f.acesso_ate = p.consultoria_ate;
select set_config('wise.bypass_perfil', 'off', true);

create function public.consultoria_prorrogar(p_empresa uuid, p_ate date) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_interno() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_ate is null or p_ate < public.hoje() then raise exception 'Escolha hoje ou um dia depois.' using errcode = 'P0001'; end if;
  update public.parceiros set consultoria_ate = p_ate where id = p_empresa and parceiro_origem_id is not null;
  if not found then raise exception 'Empresa não encontrada na consultoria.' using errcode = 'P0001'; end if;
end $$;
grant execute on function public.consultoria_prorrogar(uuid, date) to authenticated;

-- 30 dias antes do fim: avisa a empresa e abre uma tarefa só, a conversa de fechamento
create function public.consultoria_rotina() returns int language plpgsql security definer set search_path to 'public' as $$
declare e public.parceiros; i public.indicacoes; n int := 0;
begin
  for e in select * from public.parceiros where parceiro_origem_id is not null and not demonstracao and consultoria_ate between public.hoje() and public.hoje() + 30 loop
    continue when exists (select 1 from public.tarefas where chave_regra = 'continuidade:' || e.id || ':' || e.consultoria_ate);
    select * into i from public.indicacoes where empresa_id = e.id and sentido = 'parceiro_para_grupo' order by created_at desc limit 1;
    insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, parceiro_id, origem, tipo, grupo, chave_regra, link, etiquetas, inicio, prazo, indicacao_id)
    values (left(format('Fazer a reunião de fechamento com %s', e.nome_fantasia), 200),
            format('A consultoria termina em %s. Mostre o antes e o depois que está em Resultados, o que falta do plano e a proposta de continuidade.', to_char(e.consultoria_ate, 'DD/MM/YYYY')),
            'a_fazer', 'alta', public._gerente_de(e.id), coalesce(i.parceiro_id, e.parceiro_origem_id), 'manual', 'continuidade', 'acompanhar', 'continuidade:' || e.id || ':' || e.consultoria_ate,
            '/app/hub/empresas/' || e.id, array['Consultoria'], public.hoje(), public.dia_util_mais(public.hoje(), 5), i.id);
    perform public.notificar_parceiro(e.id, 'consultoria_fim', 'A sua consultoria termina em 30 dias',
      format('O acesso ao plano e às tarefas vai até %s. Veja o que mudou desde o começo e fale com a Wise sobre a continuidade.', to_char(e.consultoria_ate, 'DD/MM/YYYY')), '/parceiro');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.consultoria_rotina() from public, anon, authenticated;

-- N. Uma tarefa por etapa do cliente. Os passos menores ficam na lista de conferência dela
create or replace function public.lead_wise_tarefas(p_id uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare
  i public.indicacoes; v_cli text; v_par text; v_hoje date := public.hoje(); v_pre text; v_ch text; v_id uuid; v_lista text[] := '{}'; v_grupo boolean; v_plano boolean;
begin
  select * into i from public.indicacoes where id = p_id;
  if not found or i.sentido <> 'parceiro_para_grupo' then return; end if;
  i.data_reuniao := coalesce(i.data_reuniao, i.etapa_desde::date);
  i.dados_ate := coalesce(i.dados_ate, public.dia_util_mais(i.etapa_desde::date, 5));
  i.nutricao_ate := coalesce(i.nutricao_ate, i.etapa_desde::date + 30);
  select razao_social into v_cli from public.clientes where id = i.cliente_id;
  select nome_fantasia into v_par from public.parceiros where id = i.parceiro_id;
  v_cli := coalesce(v_cli, 'o cliente'); v_par := coalesce(v_par, 'o parceiro');
  v_pre := public._lead_prefixo(i);
  v_grupo := exists (select 1 from public.whatsapp_grupos g where g.indicacao_id = p_id);
  v_plano := exists (select 1 from public.planos_empresa x where x.indicacao_id = p_id and x.situacao = 'publicado');

  case i.etapa
    when 'em_contato' then
      v_ch := 'agendar';
      v_lista := array['Falar com quem decide', format('Convidar %s para a reunião', v_par)];
      v_id := public._lead_tarefa(i, v_pre || v_ch, format('Agendar o diagnóstico com %s', v_cli),
        format('Indicação de %s. A reunião precisa acontecer em até 10 dias úteis depois do pedido. Com a data no cartão, o cliente passa para Diagnóstico.', v_par), public.dia_util_mais(v_hoje, 1), 'alta');
    when 'reuniao' then
      if i.data_reuniao >= v_hoje then
        v_ch := 'conduzir:' || i.data_reuniao;
        v_lista := array['Confirmar horário, local e quem participa, na véspera', 'Gravar a reunião', 'Ler o acordo e a pesquisa em voz alta e marcar as respostas', 'Marcar as 25 notas da Matriz 5x5', 'Combinar o grupo de WhatsApp e os dados'];
        v_id := public._lead_tarefa(i, v_pre || v_ch, format('Fazer o diagnóstico de %s', v_cli), 'O roteiro está no cartão. No fim, toque em Concluir o diagnóstico.', i.data_reuniao, 'alta', 'acompanhar');
      else
        v_ch := 'registrar:' || i.data_reuniao;
        v_id := public._lead_tarefa(i, v_pre || v_ch, format('Concluir o diagnóstico de %s', v_cli),
          format('A reunião foi em %s. Confira as 25 notas e o acordo e toque em Concluir o diagnóstico. Se ela não aconteceu, marque outra data.', to_char(i.data_reuniao, 'DD/MM')), v_hoje, 'alta');
      end if;
    when 'dados' then
      if i.dados_recebidos_em is null then
        v_ch := 'conferir:' || i.dados_ate;
        v_lista := case when v_grupo then '{}'::text[] else array['Criar o grupo de WhatsApp'] end || array['Mandar a lista de dados no grupo', 'Conferir o que chegou e cobrar o que falta'];
        v_id := public._lead_tarefa(i, v_pre || v_ch, format('Receber os dados de %s', v_cli), format('Prazo combinado: %s. Com os dados completos, mude para Plano de ação.', to_char(i.dados_ate, 'DD/MM')), i.dados_ate, 'alta');
      end if;
    when 'plano' then
      if not v_plano or i.devolutiva_em is null or i.devolutiva_em >= v_hoje then
        v_ch := 'montar';
        v_lista := array['Copiar o texto do diagnóstico e gerar o plano no Claude', 'Colar, revisar e publicar', 'Marcar o dia e apresentar aos sócios'];
        v_id := public._lead_tarefa(i, v_pre || v_ch, format('Montar e apresentar o plano de %s', v_cli), 'Depois da apresentação, mude para Proposta, ou para Nutrição se não for o momento da consultoria acompanhada.',
          case when i.devolutiva_em is not null then greatest(i.devolutiva_em, v_hoje) else public.dia_util_mais(v_hoje, 5) end, 'alta');
      end if;
    when 'proposta' then
      v_ch := 'followup';
      v_lista := array['Proposta por escrito no grupo', 'Valor registrado no cartão'];
      v_id := public._lead_tarefa(i, v_pre || v_ch, format('Fazer o follow-up da proposta com %s', v_cli), 'Pergunte o que falta para decidir e quem mais participa da decisão.', public.dia_util_mais(v_hoje, 3), 'alta');
    when 'negociacao' then
      v_ch := 'negociar';
      v_id := public._lead_tarefa(i, v_pre || v_ch, format('Conduzir a negociação com %s', v_cli), 'Trate objeções, condições e o dia de começar.', public.dia_util_mais(v_hoje, 2), 'alta');
    when 'nutricao' then
      v_ch := 'retomar:' || i.nutricao_ate;
      v_id := public._lead_tarefa(i, v_pre || v_ch, format('Retomar o contato com %s', v_cli), 'Mande uma novidade útil e veja se o momento mudou.', public.dia_util_mais(i.nutricao_ate, 0), 'baixa', 'acompanhar');
    when 'fechada' then
      v_ch := 'inicio';
      v_lista := array['Conferir valor, prazo do contrato e início no cartão', format('Contar a %s que o cliente fechou', v_par), 'Combinar a primeira visita no grupo'];
      v_id := public._lead_tarefa(i, v_pre || v_ch, format('Começar a consultoria com %s', v_cli), format('A comissão de %s sai dos valores do cartão.', v_par), public.dia_util_mais(v_hoje, 2), 'alta');
    when 'perdida' then
      v_ch := 'parceiro';
      v_id := public._lead_tarefa(i, v_pre || v_ch, format('Contar a %s o resultado de %s', v_par, v_cli),
        format('Motivo: %s. A consultoria sem custo continua até o fim do plano.', coalesce(nullif(btrim(i.motivo_perda), ''), 'não registrado')), public.dia_util_mais(v_hoje, 1));
    else null;
  end case;

  if v_id is not null and cardinality(v_lista) > 0 then
    update public.tarefas set checklist = (select jsonb_agg(jsonb_build_object('texto', x, 'feito', false)) from unnest(v_lista) x)
     where id = v_id and coalesce(checklist, '[]'::jsonb) = '[]'::jsonb;
  end if;
  -- Etapa ou data que mudou: a tarefa anterior sai da lista. A de grupo parado fica
  update public.tarefas set status = 'feito', resolvida_pela_regra = true
   where indicacao_id = p_id and tipo in ('oportunidade', 'oportunidade_followup') and status not in ('feito', 'cancelada')
     and coalesce(chave_regra, '') not like format('oportunidade:%s:grupo:%%', p_id)
     and not (tipo = 'oportunidade_followup' and coalesce(chave_regra, '') like v_pre || '%')
     and chave_regra is distinct from v_pre || coalesce(v_ch, '');
end $$;

select pg_temp.troca('trg_tarefa_oportunidade()', $x$new.chave_regra like v_pre || 'conduzir:%' then
$x$, $x$new.chave_regra like v_pre || 'conduzir:%' then
      if not exists (select 1 from public.diagnosticos_lead where indicacao_id = i.id and concluido_em is not null) then
        raise exception 'Toque em Concluir o diagnóstico no cartão do cliente. A tarefa fecha sozinha.' using errcode = 'P0001';
      end if;
$x$);
-- O. A reunião de quem já está no funil tem a tarefa do funil; não precisa de outra
select pg_temp.troca('trg_reuniao_diagnostico()', $x$  if exists (select 1 from public.parceiros where id = new.parceiro_id and demonstracao) then return null; end if;$x$,
  $x$  if exists (select 1 from public.parceiros where id = new.parceiro_id and demonstracao) or exists (select 1 from public.indicacoes where cadastro_id = new.id) then return null; end if;$x$);

-- P. Regras repetidas por parceiro saem: a Base de parceiros tem uma tarefa por parceiro, com data
CREATE OR REPLACE FUNCTION public.excecoes_abertas()
 RETURNS TABLE(chave text, tipo text, grupo text, prioridade integer, titulo text, detalhe text, parceiro_id uuid, parceiro text, responsavel_id uuid, responsavel text, desde date, prazo date, ref_id uuid, link text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- Todas as exceções abertas, sem filtro de papel. Só o sistema chama (sincronizar_tarefas); a tela usa a tabela tarefas.
  with cfg as (
    select public.hoje() as hoje,
           public.config_int('indicacao_parada_dias', 15) as ip
  ),
  itens as (
    -- Decidir -------------------------------------------------------------
    select 'assinatura'::text tipo, 'decidir'::text grupo, 1 prioridade, 'Aprovar a assinatura'::text titulo,
           'Em proposta com o decisor; só o Diretor aprova'::text detalhe,
           p.id parceiro_id, p.responsavel_id, p.etapa_desde::date desde, null::date prazo, p.id ref_id,
           '/app/parceiros/' || p.id || '?aba=contrato' link
      from public.parceiros_visiveis() p
     where p.etapa = 'proposta_decisor' and not public.tem_aprovacao_assinatura(p.id)
    union all
    select 'rebaixamento', 'decidir', 2, 'Decidir a revisão de nível',
           'Revisão ' || r.trimestre || ': confirmar o rebaixamento ou manter, com motivo',
           r.parceiro_id, p.responsavel_id, r.created_at::date, null, r.id, '/app/parceiros/' || r.parceiro_id || '?aba=nivel'
      from public.revisoes_nivel r join public.parceiros_visiveis() p on p.id = r.parceiro_id
     where r.resultado = 'proposta_rebaixamento' and r.decisao is null
    union all
    select 'comprovacao', 'decidir', 2, 'Validar a comprovação de contrapartida', c.nome,
           x.parceiro_id, p.responsavel_id, x.created_at::date, null, x.id, '/app/parceiros/' || x.parceiro_id || '?aba=contrapartidas'
      from public.comprovacoes x join public.contrapartidas c on c.id = x.contrapartida_id join public.parceiros_visiveis() p on p.id = x.parceiro_id
     where x.estado = 'enviada'
    union all
    select 'ficha', 'decidir', 3, 'Revisar a ficha de apresentação', 'O parceiro propôs alterações na ficha da Prateleira',
           f.parceiro_id, p.responsavel_id, f.created_at::date, null, f.id, '/app/parceiros/' || f.parceiro_id || '?aba=ficha'
      from public.propostas_ficha f join public.parceiros_visiveis() p on p.id = f.parceiro_id
     where f.estado = 'pendente'
    union all
    select 'atualizacao_indicacao', 'decidir', 2, 'Confirmar a atualização da indicação', cl.razao_social,
           i.parceiro_id, coalesce(i.responsavel_id, p.responsavel_id), i.atualizacao_em::date, null, i.id, '/app/indicacoes?id=' || i.id
      from public.indicacoes i join public.parceiros_visiveis() p on p.id = i.parceiro_id left join public.clientes cl on cl.id = i.cliente_id
     where i.atualizacao_pendente is not null
    -- Responder -----------------------------------------------------------
    union all
    select 'candidato', 'responder', case when c.status = 'fila' then 1 else 2 end,
           case public.perfil_cadastro(c)
             when 'cliente_grupo' then 'Confirmar o cliente do Grupo Tríade e dar o acesso'
             when 'comunidade' then 'Falar com a empresa e criar o acesso'
             else case c.status when 'fila' then 'Falar com o candidato pelo WhatsApp'
                                when 'contatado' then 'Retomar o candidato sem resposta'
                                else 'Registrar a conversa de entrada' end end,
           c.empresa || case public.perfil_cadastro(c)
             when 'cliente_grupo' then ' · cliente da ' || coalesce((select string_agg(e.nome, ' e da ' order by e.ordem) from public.empresas_grupo e where e.id = any(c.empresas_grupo)), 'empresa do grupo')
             when 'comunidade' then coalesce(' · ' || c.segmento, '')
             else coalesce(' · ' || c.categoria_nome, '') end || case when c.origem = 'comunidade' then ' · pela Comunidade' else '' end,
           null, null, coalesce(c.atualizado_em, c.created_at)::date,
           case when c.status = 'fila' then c.created_at::date + 1 end, c.id, '/app/candidatos?id=' || c.id
      from public.cadastros_landing c, cfg
     where c.status = 'fila'
        or (c.status = 'contatado' and coalesce(c.atualizado_em, c.created_at) < now() - interval '2 days')
        or (c.status = 'reuniao_marcada' and coalesce(c.atualizado_em, c.created_at) < now() - interval '1 day')
    union all
    select 'diagnostico', 'responder', 1,
           case when d.status = 'reuniao_feita' then 'Enviar o plano de ação' else 'Confirmar a reunião de diagnóstico' end,
           d.empresa || ' · ' || d.vendedores || ' vendedores',
           d.parceiro_id, coalesce(d.consultor_id, p.responsavel_id),
           coalesce(d.reuniao_em, d.created_at)::date,
           case when d.status = 'reuniao_feita' then coalesce(d.reuniao_em, d.atualizado_em, d.created_at)::date + 2 end,
           d.id, '/app/diagnosticos?id=' || d.id
      from public.cadastros_cliente d join public.parceiros_visiveis() p on p.id = d.parceiro_id
     where d.icp and not exists (select 1 from public.indicacoes n where n.cadastro_id = d.id) and ((d.status in ('cadastrado', 'agenda_liberada') and d.created_at < now() - interval '2 days')
                      or (d.status = 'reuniao_feita' and d.plano_enviado_em is null))
    union all
    select 'sla', 'responder', 1,
           case when count(*) = 1 then 'Indicação com prazo vencido' else count(*) || ' indicações com prazo vencido' end,
           string_agg(coalesce(cl.razao_social, 'Cliente'), '; ' order by i.ultima_atualizacao),
           i.parceiro_id, min(coalesce(i.responsavel_id, p.responsavel_id)::text)::uuid, min(i.ultima_atualizacao)::date, null, i.parceiro_id,
           case when count(*) = 1 then '/app/indicacoes?id=' || min(i.id::text) else '/app/parceiros/' || i.parceiro_id || '?aba=indicacoes' end
      from public.indicacoes i join public.parceiros_visiveis() p on p.id = i.parceiro_id left join public.clientes cl on cl.id = i.cliente_id
     where cardinality(public.sla_vencidos(i)) > 0 and i.etapa <> 'nutricao' and not public.is_etapa_perda(p.etapa)
       and not exists (select 1 from public.tarefas t where t.indicacao_id = i.id and t.tipo <> 'acompanhamento' and t.status not in ('feito', 'cancelada'))
     group by i.parceiro_id
    union all
    select 'indicacao_parada', 'responder', 2, 'Dar retorno ao parceiro sobre a indicação',
           coalesce(cl.razao_social, 'Cliente') || ': sem atualização há mais de ' || cfg.ip || ' dias',
           i.parceiro_id, coalesce(i.responsavel_id, p.responsavel_id), i.ultima_atualizacao::date, null, i.id, '/app/indicacoes?id=' || i.id
      from cfg, public.indicacoes i join public.parceiros_visiveis() p on p.id = i.parceiro_id left join public.clientes cl on cl.id = i.cliente_id
     where i.etapa not in ('fechada', 'perdida', 'nutricao') and not public.is_etapa_perda(p.etapa)
       and not exists (select 1 from public.tarefas t where t.indicacao_id = i.id and t.tipo <> 'acompanhamento' and t.status not in ('feito', 'cancelada')) and i.ultima_atualizacao < now() - make_interval(days => cfg.ip)
       and cardinality(public.sla_vencidos(i)) = 0
    union all
    select 'checagem', 'responder', 2, 'Checar o cliente aos ' || case c.marco when '6m' then '6' else '12' end || ' meses',
           coalesce(cl.razao_social, 'Cliente'),
           c.parceiro_id, coalesce(i.responsavel_id, p.responsavel_id), c.prevista_para, c.prevista_para, c.id, '/app/indicacoes?id=' || c.indicacao_id
      from cfg, public.checagens_cliente c join public.indicacoes i on i.id = c.indicacao_id
      join public.parceiros_visiveis() p on p.id = c.parceiro_id left join public.clientes cl on cl.id = i.cliente_id
     where c.registrada_em is null and c.prevista_para <= cfg.hoje
    union all
    select 'comissao', 'responder', 2, case c.estado when 'a_pagar' then 'Pedir a nota fiscal da comissão' else 'Pagar a comissão' end,
           coalesce(cl.razao_social, 'Cliente') || coalesce(' · R$ ' || translate(to_char(c.valor, 'FM999,999,990.00'), ',.', '.,'), ''),
           c.parceiro_id, null, coalesce(c.nf_recebida_em, c.a_pagar_em, c.updated_at)::date, null, c.id, '/app/comissoes'
      from public.comissoes c join public.indicacoes i on i.id = c.indicacao_id left join public.clientes cl on cl.id = i.cliente_id
     where c.estado in ('a_pagar', 'nf_recebida') and c.beneficiario = 'parceiro'
    -- Acompanhar ----------------------------------------------------------
    union all
    select 'acao_wise', 'acompanhar', 2,
           case when count(*) = 1 then 'Ação da Wise atrasada' else count(*) || ' ações da Wise atrasadas' end,
           string_agg(a.nome, '; ' order by a.data_prevista),
           a.parceiro_id, min(coalesce(a.responsavel_id, p.responsavel_id)::text)::uuid, min(a.data_prevista), min(a.data_prevista), a.parceiro_id,
           '/app/parceiros/' || a.parceiro_id || '?aba=acoes'
      from public.acoes_wise a join public.parceiros_visiveis() p on p.id = a.parceiro_id
     where a.ativa and a.estado = 'atrasada'
     group by a.parceiro_id
    union all
    select 'membro_vinculo', 'decidir', 2, 'Confirmar o cliente do Grupo Tríade',
           m.empresa || ' diz ser cliente de ' || coalesce((select string_agg(e.nome, ', ' order by e.ordem) from public.empresas_grupo e where e.id = any(m.empresas_grupo)), 'empresa do grupo'),
           m.parceiro_id, null, m.created_at::date, m.created_at::date + 2, m.id, '/app/catalogo/membros?id=' || m.id
      from public.membros_comunidade m
     where m.vinculo_cliente = 'a_confirmar'
    union all
    select 'lead_comunidade', 'responder', 2, 'Falar com a empresa que quer conhecer a consultoria',
           m.empresa || coalesce(' · ' || m.vendedores || ' vendedores', '') || ' · ' || m.whatsapp,
           m.parceiro_id, null, m.created_at::date, m.created_at::date + 1, m.id, '/app/catalogo/membros?id=' || m.id
      from public.membros_comunidade m
     where 'conhecer_consultoria' = any(m.interesses) and m.lead_atendido_em is null
  )
  select i.tipo || ':' || i.ref_id, i.tipo, i.grupo, i.prioridade, i.titulo, i.detalhe,
         i.parceiro_id, p.nome_fantasia, i.responsavel_id, r.nome, i.desde, i.prazo, i.ref_id, i.link
    from itens i
    left join public.parceiros_visiveis() p on p.id = i.parceiro_id
    left join public.perfis r on r.id = i.responsavel_id
   order by i.prioridade, coalesce(i.prazo, i.desde) nulls last, i.titulo;
$function$;

-- Q. Base de parceiros: recência, frequência e valor de cada parceiro, o segmento e o que fazer com ele
create table public.segmentos_base (
  codigo text primary key, ordem int not null, nome text not null, regra text not null, plano text not null, mensagem text not null,
  cadencia_dias int check (cadencia_dias between 1 and 180)
);
alter table public.segmentos_base enable row level security;
create policy segmentos_base_ler on public.segmentos_base for select to authenticated using (public.is_interno_leitura());
grant select on public.segmentos_base to authenticated;
insert into public.segmentos_base (codigo, ordem, nome, regra, plano, mensagem, cadencia_dias) values
('vendeu', 1, 'Já gerou venda', 'Pelo menos um cliente indicado contratou nos últimos 12 meses.',
 'Agradeça, conte como o cliente está indo e peça a próxima indicação parecida com essa.',
 'Olá, {nome}! O cliente que você indicou já está com a gente. Você tem outra empresa parecida com ela para o diagnóstico?', 14),
('frequente', 2, 'Indica com frequência', 'Duas ou mais indicações nos últimos 180 dias, ainda sem venda.',
 'Dê retorno de cada cliente indicado e ajude a escolher os próximos pelo perfil.',
 'Olá, {nome}! Passando para contar como estão os clientes que você indicou. Quer ver comigo quais outros entram no perfil?', 14),
('indicou', 3, 'Indicou uma vez', 'Uma indicação nos últimos 90 dias.',
 'Conte o andamento da indicação em até 2 dias úteis e combine a segunda.',
 'Olá, {nome}! A sua indicação já está andando. Quem mais da sua carteira tem equipe de vendas e fatura acima de R$ 300 mil por mês?', 14),
('esfriou', 4, 'Parou de indicar', 'Já indicou, mas nada nos últimos 90 dias.',
 'Pergunte o que mudou e leve um nome da carteira dele para começar.',
 'Olá, {nome}! Faz um tempo que não falamos de indicação. O que mudou por aí? Separei uma ideia de cliente para a gente começar.', 21),
('pronto', 5, 'Aceitou e ainda não indicou', 'Aceitou os termos e ainda não tem indicação.',
 'Ajude a fazer a prova e a mandar o link para o primeiro cliente, os dois na mesma conversa.',
 'Olá, {nome}! Falta pouco para a sua primeira indicação. Tem 15 minutos nesta semana para escolhermos juntos o primeiro cliente?', 14),
('conversa', 6, 'Em conversa', 'Ainda sem termos aceitos, com contato nos últimos 14 dias.',
 'Resolva a dúvida que falta e mande o acesso para a empresa aceitar os termos.',
 'Olá, {nome}! Ficou alguma dúvida sobre a parceria? O seu acesso ao portal está pronto, e os termos você aceita por lá.', 14),
('parado', 7, 'Conversa parada', 'Ainda sem termos aceitos, sem contato há mais de 14 dias.',
 'Retome com uma pergunta simples, confirme se a página na Comunidade pode ficar no ar e ofereça o acesso ao portal.',
 'Olá, {nome}! Retomando a nossa conversa sobre a parceria. A página da sua empresa está na Comunidade Wise Partners. Podemos deixar no ar? O seu acesso ao portal já está liberado.', 30),
('sem_contato', 8, 'Ainda sem contato', 'Nenhuma conversa registrada.',
 'Faça o primeiro contato e confirme se a página na Comunidade pode ficar no ar.',
 'Olá, {nome}! Sou da Wise Makers, consultoria comercial. Temos um programa de parceria em que os dois lados indicam clientes. Posso explicar em 10 minutos?', null),
('consultoria', 9, 'Na consultoria', 'Empresa atendida, com movimento nos últimos 14 dias.',
 'Veja o que falta das tarefas do mês e mande a mensagem de acompanhamento.',
 'Olá, {nome}! Vi que as tarefas andaram. Ficou alguma dúvida para esta semana?', 14),
('consultoria_parada', 10, 'Consultoria parada', 'Empresa atendida, sem tarefa concluída nem conversa há mais de 14 dias.',
 'Fale com quem cuida das tarefas, descubra o que travou e combine uma tarefa pequena para esta semana. Avise quem indicou.',
 'Olá, {nome}! Percebi que as tarefas pararam. O que travou? Vamos escolher uma só para fazer nesta semana.', 7);

create function public._base_linhas() returns table (id uuid, nome text, logo text, nivel text, etapa text, segmento text, dias int, ultimo date, indicacoes int, valor numeric,
  responsavel_id uuid, termos boolean, pagina text, tarefa_id uuid, tarefa_prazo date, passos text)
language sql stable security definer set search_path to 'public' as $$
  with b as (
    select p.*, p.parceiro_origem_id is not null and p.data_assinatura is null atendida,
           greatest(p.ultimo_contato,
             (select max(c.data)::date from public.pontos_contato c where c.parceiro_id = p.id),
             (select (max(m.enviada_em) at time zone 'America/Sao_Paulo')::date from public.whatsapp_grupos g join public.whatsapp_mensagens m on m.grupo_jid = g.jid
               where g.parceiro_id = p.id and g.indicacao_id is null),
             case when p.parceiro_origem_id is not null then (select (max(m.enviada_em) at time zone 'America/Sao_Paulo')::date from public.indicacoes i join public.whatsapp_grupos g on g.indicacao_id = i.id
               join public.whatsapp_mensagens m on m.grupo_jid = g.jid where i.empresa_id = p.id) end,
             case when p.parceiro_origem_id is not null then (select (max(t.concluida_em) at time zone 'America/Sao_Paulo')::date from public.tarefas_empresa t where t.parceiro_id = p.id) end) ult
      from public.parceiros p
     where not p.demonstracao and p.data_encerramento is null and p.tipo_parceria in ('comercial', 'institucional', 'cliente')
       and not exists (select 1 from public.etapas_funil e where e.codigo = p.etapa and e.perda)
       and not exists (select 1 from public.empresas_grupo e where split_part(public.normalizar_texto(p.nome_fantasia), 'digital', 1) = public.normalizar_texto(e.nome)
                         or split_part(public.normalizar_texto(p.nome_fantasia), 'filmes', 1) = public.normalizar_texto(e.nome))
  ), f as (
    select b.*, x.n12, x.n180, x.n90, x.nt, x.valor, x.vendas
      from b cross join lateral (
        select count(*) filter (where i.data > public.hoje() - 365)::int n12, count(*) filter (where i.data > public.hoje() - 180)::int n180,
               count(*) filter (where i.data > public.hoje() - 90)::int n90, count(*)::int nt,
               count(*) filter (where i.etapa = 'fechada' and i.data_fechamento > public.hoje() - 365)::int vendas,
               coalesce(sum(coalesce(i.valor_total, i.valor_base * coalesce(i.prazo_meses, 1), 0) + coalesce(i.valor_pontual, 0)) filter (where i.etapa = 'fechada' and i.data_fechamento > public.hoje() - 365), 0) valor
          from public.indicacoes i where i.parceiro_id = b.id and i.sentido = 'parceiro_para_grupo') x
  )
  select f.id, f.nome_fantasia, coalesce(f.icone_caminho, f.logo_caminho), f.nivel, f.etapa,
         case when f.atendida then case when f.ult >= public.hoje() - 14 then 'consultoria' else 'consultoria_parada' end
              when f.vendas > 0 then 'vendeu' when f.n180 >= 2 then 'frequente' when f.n90 >= 1 then 'indicou' when f.nt > 0 then 'esfriou'
              when f.data_assinatura is not null then 'pronto'
              when f.ult is null and f.etapa = 'sem_contato' then 'sem_contato'
              when f.ult >= public.hoje() - 14 then 'conversa' else 'parado' end,
         public.hoje() - f.ult, f.ult, f.n12, f.valor, f.responsavel_id, f.data_assinatura is not null,
         case when not f.aparece_comunidade then 'fora' when not exists (select 1 from public.paginas_comunidade g where g.parceiro_id = f.id) then 'sem_pagina'
              when f.comunidade_aceite_em is null then 'falta_aceite' else 'aceita' end,
         t.id, t.prazo,
         (select string_agg(btrim(regexp_replace(x.descricao, '\s*\(sem data na coleta\)', '', 'i')), '; ' order by x.data) from public.proximos_passos x where x.parceiro_id = f.id and x.estado in ('aberto', 'vencido') and x.data <= public.hoje())
    from f left join lateral (select t.id, t.prazo from public.tarefas t where t.status not in ('feito', 'cancelada') and ((t.parceiro_id = f.id and t.tipo = 'contato_base')
                         or (f.atendida and t.indicacao_id in (select i.id from public.indicacoes i where i.empresa_id = f.id))) order by t.prazo nulls last limit 1) t on true
$$;
revoke all on function public._base_linhas() from public, anon, authenticated;

create function public.base_parceiros() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_interno_leitura() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return (with l as materialized (select * from public._base_linhas())
    select jsonb_build_object(
      'total', (select count(*) from l), 'sem_data', (select count(*) from l where tarefa_id is null and segmento <> 'sem_contato'),
      'falta_termos', (select count(*) from l where not termos and segmento not like 'consultoria%'), 'falta_pagina', (select count(*) from l where pagina = 'falta_aceite'),
      'segmentos', (select jsonb_agg(to_jsonb(s) || jsonb_build_object('total', (select count(*) from l where l.segmento = s.codigo)) order by s.ordem) from public.segmentos_base s),
      'parceiros', coalesce((select jsonb_agg(to_jsonb(l) order by s.ordem, l.dias desc nulls last, l.nome) from l join public.segmentos_base s on s.codigo = l.segmento), '[]'::jsonb)));
end $$;
grant execute on function public.base_parceiros() to authenticated;

create function public._base_tarefa(p_parceiro uuid, p_dia date) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare l record; s public.segmentos_base; v uuid; v_lista text[];
begin
  select * into l from public._base_linhas() x where x.id = p_parceiro;
  if l.id is null then return null; end if;
  if l.tarefa_id is not null then return l.tarefa_id; end if;
  select * into s from public.segmentos_base where codigo = l.segmento;
  v_lista := array_remove(array[
    case when l.passos is not null then left('Pendente de antes: ' || l.passos, 400) end,
    case when not l.termos and l.segmento not like 'consultoria%' then 'Mandar o acesso e pedir o aceite dos termos no portal' end,
    case when l.pagina = 'falta_aceite' then 'Confirmar se a página na Comunidade pode ficar no ar' end], null);
  insert into public.tarefas (titulo, descricao, status, prioridade, responsavel_id, parceiro_id, origem, tipo, grupo, chave_regra, link, etiquetas, checklist, inicio, prazo)
  values (left(format('Falar com %s', l.nome), 200),
          left(regexp_replace(format(E'%s: %s\n\nMensagem para adaptar:\n%s', s.nome, s.plano, replace(s.mensagem, ', {nome}!', '!')), '[' || chr(8212) || chr(8211) || ']', ',', 'g'), 5000),
          'a_fazer', case when l.segmento in ('vendeu', 'frequente', 'indicou', 'pronto', 'consultoria_parada') then 'alta' else 'normal' end,
          public._gerente_de(l.id), l.id, 'manual', 'contato_base', 'acompanhar', 'base:' || l.id || ':' || p_dia, '/app/parceiros/' || l.id, array[s.nome],
          coalesce((select jsonb_agg(jsonb_build_object('texto', regexp_replace(x, '[' || chr(8212) || chr(8211) || ']', ',', 'g'), 'feito', false)) from unnest(v_lista) x), '[]'::jsonb),
          p_dia, p_dia) returning id into v;
  return v;
end $$;
revoke all on function public._base_tarefa(uuid, date) from public, anon, authenticated;

-- Primeiro dia útil, a partir de um dia, com menos conversas marcadas do que o limite
create function public._base_vaga_no_dia(p_de date, p_por_dia int) returns date language plpgsql stable security definer set search_path to 'public' as $$
declare d date := public.dia_util_mais(p_de, 0);
begin
  while (select count(*) from public.tarefas where tipo = 'contato_base' and prazo = d and status not in ('feito', 'cancelada')) >= greatest(p_por_dia, 1) loop d := public.dia_util_mais(d, 1); end loop;
  return d;
end $$;
revoke all on function public._base_vaga_no_dia(date, int) from public, anon, authenticated;

-- Marca uma conversa por parceiro, na ordem dos segmentos, com um limite por dia
create function public._base_planejar(p_inicio date, p_por_dia int, p_segmentos text[]) returns int language plpgsql security definer set search_path to 'public' as $$
declare r record; n int := 0;
begin
  for r in select l.id from public._base_linhas() l join public.segmentos_base s on s.codigo = l.segmento
            where l.tarefa_id is null and case when p_segmentos is null then l.segmento <> 'sem_contato' else l.segmento = any (p_segmentos) end
            order by (l.segmento like 'consultoria%') desc, s.ordem, case l.etapa when 'fechamento' then 0 when 'proposta_decisor' then 1 when 'reuniao_realizada' then 2 when 'reuniao_agendada' then 3 when 'retornou' then 4 else 5 end, l.dias desc nulls last, l.nome loop
    if public._base_tarefa(r.id, public._base_vaga_no_dia(greatest(p_inicio, public.hoje()), p_por_dia)) is not null then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function public._base_planejar(date, int, text[]) from public, anon, authenticated;

create function public.base_planejar(p_inicio date, p_por_dia int default 5, p_segmentos text[] default null) returns int language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_inicio is null or p_inicio < public.hoje() then raise exception 'Escolha hoje ou um dia depois.' using errcode = 'P0001'; end if;
  if p_por_dia not between 1 and 30 then raise exception 'Escolha de 1 a 30 conversas por dia.' using errcode = 'P0001'; end if;
  return public._base_planejar(p_inicio, p_por_dia, p_segmentos);
end $$;
grant execute on function public.base_planejar(date, int, text[]) to authenticated;

-- Todo dia: quem passou da cadência do segmento ganha uma conversa marcada. O primeiro plano é pedido na tela
create function public.base_rotina() returns int language plpgsql security definer set search_path to 'public' as $$
declare r record; n int := 0;
begin
  if not exists (select 1 from public.tarefas where tipo = 'contato_base') then return 0; end if;
  for r in select l.id from public._base_linhas() l join public.segmentos_base s on s.codigo = l.segmento
            where l.tarefa_id is null and s.cadencia_dias is not null and coalesce(l.dias, 999) >= s.cadencia_dias order by s.ordem loop
    perform public._base_tarefa(r.id, public._base_vaga_no_dia(public.hoje(), 5)); n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.base_rotina() from public, anon, authenticated;

-- Conversa feita: vale como último contato e fecha os passos antigos daquele parceiro
create function public.trg_contato_base_feito() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.status = 'feito' and old.status <> 'feito' and not coalesce(new.resolvida_pela_regra, false) then
    update public.parceiros set ultimo_contato = greatest(ultimo_contato, public.hoje()) where id = new.parceiro_id;
    update public.proximos_passos set estado = 'feito', concluido_em = now() where parceiro_id = new.parceiro_id and estado in ('aberto', 'vencido') and data <= public.hoje();
  end if;
  return null;
end $$;
create trigger t_contato_base_feito after update of status on public.tarefas for each row when (new.tipo = 'contato_base') execute function public.trg_contato_base_feito();

-- Vendeu a consultoria acompanhada: o acesso ao portal vai junto com o contrato
create function public.trg_venda_prorroga_acesso() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.etapa = 'fechada' and new.empresa_id is not null and new.sentido = 'parceiro_para_grupo' and new.produto = 'acompanhada' then
    update public.parceiros set consultoria_ate = greatest(consultoria_ate, (coalesce(new.data_fechamento, public.hoje()) + make_interval(months => coalesce(new.prazo_meses, 2)))::date)
     where id = new.empresa_id and consultoria_ate is not null;
  end if;
  return null;
end $$;
create trigger t_venda_prorroga_acesso after update of etapa, prazo_meses, data_fechamento, produto on public.indicacoes for each row execute function public.trg_venda_prorroga_acesso();

-- R. Termos de serviço, versão 5
insert into public.termos_servico (versao, titulo, texto, vigente_desde) values (5, 'Termos de serviço do Programa Wise Partners', $termos$## Termos de serviço do Programa Wise Partners

Este é o contrato entre a Wise Makers e a empresa que participa do Programa Wise Partners (a Parceira), no Brasil ou em outro país. Ele substitui os contratos e termos anteriores do programa. A Parceira preenche os seus dados e o quadro "Quanto a Wise ganha" e toca em "Aceito os termos de serviço". O aceite vale como assinatura, e o que foi preenchido faz parte deste contrato. Quem aceita declara que pode representar a Parceira.

## 1. Como funciona

A parceria funciona nos dois sentidos:

a) a Parceira apresenta clientes à Wise Makers e às empresas do grupo dela (hoje Tríade e Swallow). A Wise conduz a venda e a entrega, e paga comissão à Parceira;

b) a Wise apresenta clientes à Parceira, do nível Premium em diante. A Parceira conduz a venda e a entrega, e paga comissão à Wise.

Participar não custa nada: sem mensalidade, sem taxa, sem exclusividade e sem meta de indicações. A Parceira pode indicar a própria empresa.

Associações, federações, universidades e outras entidades participam como parceiras institucionais. Para elas não há níveis nem comissão, salvo combinação por escrito.

## 2. Os níveis

A Parceira comercial começa como Aspirante e sobe pelos três níveis do programa:

a) Aspirante: aceitou estes termos. Já pode passar contatos de clientes pelo portal, assistir às aulas e fazer a prova;

b) Select: passou na prova do portal, com pelo menos 70% de acertos. Recebe o link de afiliado e a página dela para mandar aos clientes;

c) Premium: um cliente indicado pela Parceira fez o diagnóstico com a Wise Makers. Conta a reunião que aconteceu, não a marcada. A Wise passa a indicar a Parceira aos clientes dela, e a Parceira pode participar de concorrências (RFP);

d) Elite: 5 clientes indicados pela Parceira contrataram a consultoria acompanhada da Wise Makers, e a Parceira tem na carteira pelo menos 50 empresas no perfil atendido pela Wise. Recebe o programa Base Ativa, que é só deste nível. Prazo, formato, divulgação e custos de cada edição são combinados com a Parceira. A carteira é informada pela Parceira e conferida pela Wise.

A prova é obrigatória para o Select. As aulas são um apoio para a prova e não são obrigatórias. Basta uma pessoa da empresa ser aprovada, e a prova pode ser refeita sem limite de tentativas, com o intervalo que o portal mostra.

O nível sobe sozinho quando o portal registra o resultado. Descer de nível é uma decisão da Wise, conversada com a Parceira. Quem já era Select antes desta versão mantém o nível e o link. O que cada nível dá fica em Regras, no portal.

## 3. Quando a Parceira indica um cliente

A Parceira indica pelo link de afiliado, pelo portal ou no grupo de WhatsApp da parceria. A Wise confere se o cliente está no perfil e faz o primeiro contato em até 2 dias úteis. O gerente de parcerias da Wise conduz a venda, e a Parceira acompanha cada cliente no portal.

O cliente indicado tem direito à consultoria sem custo enquanto houver vaga. São 50 vagas no programa inteiro, uma por diagnóstico, e cada unidade de uma empresa usa uma vaga. Ela inclui a reunião de diagnóstico, o plano de ação e 6 meses de acesso ao portal. Quem fez o diagnóstico dentro das vagas tem a gratuidade garantida até o fim do plano. Depois das 50, o diagnóstico e o plano são pagos.

Antes do diagnóstico, o cliente aceita o acordo da consultoria. Por ele, a Parceira que indicou vê a etapa, o diagnóstico, o plano, as tarefas e os resultados. A Parceira usa essas informações só para atender esse cliente.

## 4. Quanto a Parceira ganha

Quando o cliente indicado contrata uma empresa do grupo, a Parceira recebe:

a) Wise Makers: 6% das vendas pontuais, que são o diagnóstico com plano de ação, quando for pago, e a consultoria acompanhada do mês 1 e do mês 2, e 40% da primeira mensalidade do contrato contínuo;

b) Tríade: 40% da primeira parcela;

c) Swallow: 6% do valor do projeto.

A comissão é a mesma em todos os níveis, vale uma vez por cliente novo e não incide sobre renovações. O diagnóstico sem custo e o acesso do cliente ao portal não geram comissão. A venda do diagnóstico com plano de ação paga comissão, mas não conta entre os 5 clientes do nível Elite.

## 5. Quando a Wise indica um cliente

A Wise apresenta à Parceira Premium ou Elite clientes que precisam da solução dela, normalmente num grupo de WhatsApp com o cliente. Nas concorrências (RFP), participam só parceiras desses dois níveis. A Parceira conduz a venda e informa a Wise em até 5 dias úteis depois da apresentação e a cada mudança: contato feito, reunião, proposta, negociação, fechamento ou perda.

## 6. Quanto a Wise ganha

Por cliente apresentado pela Wise que contratar a Parceira, a Parceira paga à Wise o que ela mesma preencheu no quadro "Quanto a Wise ganha", no aceite. O quadro aceita uma ou mais formas:

a) mensalidade: uma parte de cada mensalidade, por um número de parcelas ou enquanto o cliente pagar;

b) primeira mensalidade: uma parte dela, uma vez;

c) projeto: uma parte do valor do projeto ou da venda única;

d) valor fixo por cliente fechado;

e) outra forma, descrita pela Parceira.

Os valores incidem sobre o que o cliente efetivamente pagar à Parceira. Para mudar o quadro depois do aceite, as partes combinam por escrito, e a mudança vale para as próximas apresentações.

## 7. Pagamento

As comissões dos dois lados são pagas depois que o pagamento do cliente compensar, em reais, à empresa titular, sem valor mínimo e sem devolução:

a) no Brasil: na conta da empresa, contra nota fiscal;

b) em outro país: por transferência internacional para a conta da empresa, contra a fatura ou o documento fiscal equivalente.

Cada parte responde pelos impostos e pelas tarifas que a lei do seu país atribui a ela.

## 8. Proteção da indicação

O cliente fica protegido para quem indicou primeiro por 180 dias desde a última interação registrada. Vale o primeiro registro: pelo link, pelo portal ou pela mensagem no grupo de WhatsApp. Se o cliente já estava em negociação com a empresa que recebe a indicação, não há comissão.

## 9. Responsabilidades

Cada parte responde sozinha pela venda e pela entrega que fizer ao cliente. As entregas são obrigação de meio: não há garantia de volume de indicações, de vendas ou de resultado. A parceria não cria sociedade nem vínculo de trabalho entre as partes.

A Parceira responde pelos dados que preencheu e avisa quando eles mudarem. A Wise pode recusar o cadastro de empresas fora do perfil.

## 10. Dados, conversas e sigilo

Cada parte trata os dados dos clientes conforme a Lei nº 13.709/2018 (LGPD), a lei de proteção de dados do país da Parceira, quando houver, e a política de privacidade do portal. A Wise não recebe a lista de clientes da Parceira.

As mensagens dos grupos de WhatsApp criados para a parceria e para as vendas em conjunto ficam registradas no portal. Cada parte usa essas informações só para a venda em conjunto e não as repassa a terceiros.

As condições comerciais são confidenciais durante a parceria e por 2 anos depois. Nenhuma das partes alicia profissionais nem clientes da outra durante a parceria e por 6 meses depois.

## 11. Marca e página na Comunidade

Cada parte pode usar o nome e a marca da outra para divulgar a parceria. A Parceira autoriza a publicação do seu nome, logotipo, imagens, descrição, soluções e ofertas na Comunidade Wise Partners e nas páginas do seu link, e responde pelo que publicar. No primeiro acesso, o portal pergunta se a empresa quer aparecer. A escolha pode mudar a qualquer momento, na página da empresa.

## 12. Prazo e mudanças

O prazo é indeterminado, a partir do aceite. A Wise não encerra a parceria por falta de indicação ou de movimento: a conta continua aberta. A Parceira pode sair quando quiser, com aviso por escrito e sem multa. As comissões já geradas continuam devidas.

A Wise pode atualizar estes termos. A versão nova aparece no portal e pede um novo aceite, e até lá vale a versão que a Parceira aceitou. Mudanças não afetam indicações já registradas nem comissões já geradas.

## 13. Lei e foro

Este contrato segue a lei brasileira e é escrito em português, que prevalece sobre qualquer tradução. Fica eleito o foro de Maringá, Paraná, inclusive para a Parceira de outro país.$termos$, public.hoje());

-- S. Sair do desligamento, das tarefas repetidas e das mensagens em série no que já existe
update public.tarefas set status = 'cancelada' where chave_regra like 'reavaliacao%' and status not in ('feito', 'cancelada');
select public.lead_wise_tarefas(id) from public.indicacoes where sentido = 'parceiro_para_grupo' and etapa <> 'perdida';
select public.sincronizar_tarefas(true);

-- Financeiro (01/2027): quem tem a marcação cuida do dinheiro dos dois lados. Vê todas as comissões, inclusive as que ainda não venceram, e
-- registra nota e pagamento das que a Wise paga e das que a Wise recebe do parceiro. Mudar o resto continua com a gestão de parcerias.
drop policy if exists com_financeiro on public.comissoes;
create policy com_financeiro on public.comissoes for select to authenticated using (public.is_financeiro());

create or replace function public.atualizar_estado_comissao(p_id uuid, p_estado text, p_observacao text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare
  c public.comissoes;
begin
  select * into c from public.comissoes where id = p_id for update;
  if c.id is null then raise exception 'Comissão não encontrada.' using errcode = 'P0001'; end if;
  if public.is_parcerias() then
    null;
  elsif public.is_financeiro() then
    if c.estado not in ('a_pagar', 'nf_recebida') or p_estado not in ('nf_recebida', 'paga') then
      raise exception 'O financeiro registra a nota fiscal e o pagamento das comissões já liberadas.' using errcode = '42501';
    end if;
  else
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  update public.comissoes
     set estado = p_estado,
         nf_recebida_em = case when p_estado = 'nf_recebida' then now() else nf_recebida_em end,
         paga_em = case when p_estado = 'paga' then now() else paga_em end,
         observacao = coalesce(nullif(btrim(p_observacao), ''), observacao)
   where id = p_id;
end $$;

-- ------------------------------------------------------------------ 7. Acertos depois dos testes: quem indicou vê tudo, empresa do próprio parceiro, unidades
create or replace function pg_temp.trocar(p_funcao text, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(('public.' || p_funcao)::regprocedure);
begin
  if strpos(d, p_de) = 0 then raise exception 'Trecho não encontrado em %', p_funcao; end if;
  execute replace(d, p_de, p_para);
end $$;

-- A página de cadastro mostra e registra a mesma versão dos termos do portal
update public.config_landing set termo_versao = '2026-12-31', termo_texto = (select texto from public.termos_servico where versao = 5) where id = 1;

-- A primeira tarefa do lead agora é agendar: ela também marca o primeiro contato
select pg_temp.trocar('trg_tarefa_oportunidade()', 'new.chave_regra = public._lead_prefixo(i) || ''contato''', 'new.chave_regra in (public._lead_prefixo(i) || ''contato'', public._lead_prefixo(i) || ''agendar'')');
-- Quem aceitou na página e fez o diagnóstico sozinho não responde de novo no portal
select pg_temp.trocar('_acordo_resposta(text,uuid,uuid,uuid)', 'or r.empresa_id = p_empresa)', 'or r.empresa_id = p_empresa or r.cadastro_id in (select c.id from public.cadastros_cliente c where c.empresa_id = p_empresa))');
-- Unidade criada a partir de outra unidade leva o nome da empresa, sem repetir a cidade
select pg_temp.trocar('unidade_adicionar(uuid,text,text)', 'select * into c from public.clientes where id = i.cliente_id;',
  'select * into c from public.clientes where id = (select x.cliente_id from public.indicacoes x where x.id = coalesce(i.unidade_de, i.id));');
-- Quem escolheu não aparecer sai também da página pública
select pg_temp.trocar('resumo_comunidade()', 'from public.parceiros_visiveis() p
      cross join', 'from (select x.* from public.parceiros_visiveis() x where public.na_comunidade(x)) p
      cross join');
-- Plano sem o roteiro dos meses não é publicado
select pg_temp.trocar('_publicar_plano(uuid,uuid)', 'jsonb_typeof(pl.conteudo->''roteiro'') <> ''array''', 'jsonb_typeof(pl.conteudo->''roteiro'') is distinct from ''array''');
-- Venda fechada antes do plano também conta para o prazo
select pg_temp.trocar('_publicar_plano(uuid,uuid)', 'set consultoria_ate = greatest(v_fim,', 'set consultoria_ate = greatest(v_fim,
           (select max((coalesce(s.data_fechamento, public.hoje()) + make_interval(months => coalesce(s.prazo_meses, 2)))::date) from public.indicacoes s
             where s.empresa_id = v_emp and s.sentido = ''parceiro_para_grupo'' and s.etapa = ''fechada'' and s.produto = ''acompanhada''),');
-- Empresa que já está no portal, inclusive a do próprio parceiro, também ganha a área da consultoria
select pg_temp.trocar('_empresa_do_lead(uuid)', 'where id = v and tipo_parceria = ''cliente'';', 'where id = v;');

-- Quem indicou acompanha tudo depois que a empresa aceita o acordo: resultado, diagnóstico e plano
create or replace function public._parceiro_ve_tudo(p_empresa uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (public._acordo_resposta('consultoria', i.id, i.cadastro_id, p_empresa)).aceitou
                     from (select 1) u left join lateral (select x.id, x.cadastro_id from public.indicacoes x where x.empresa_id = p_empresa and x.sentido = 'parceiro_para_grupo' order by x.created_at desc limit 1) i on true), false)
$$;
revoke all on function public._parceiro_ve_tudo(uuid) from public, anon, authenticated;
select pg_temp.trocar('_projeto_para_parceiro(uuid)', 'select compartilha_resultado sim from', 'select compartilha_resultado or public._parceiro_ve_tudo(p_emp) sim from');

create or replace function public.cliente_plano(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.parceiro_atual(); c record; v_emp uuid; pl public.planos_empresa;
begin
  if v is null then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into c from public._carteira_parceiro(v) x where x.id = p_id and x.visivel and x.sentido = 'parceiro_para_grupo';
  if c.id is null then return null; end if;
  v_emp := public._empresa_do_cliente(c.id);
  if v_emp is null then return jsonb_build_object('cliente', c.cliente, 'situacao', 'sem_plano'); end if;
  if not public._parceiro_ve_tudo(v_emp) then return jsonb_build_object('cliente', c.cliente, 'situacao', 'sem_acordo'); end if;
  select * into pl from public.planos_empresa where parceiro_id = v_emp and situacao = 'publicado' order by publicado_em desc limit 1;
  if pl.id is null then return jsonb_build_object('cliente', c.cliente, 'situacao', 'sem_plano'); end if;
  return jsonb_build_object('cliente', c.cliente, 'situacao', 'publicado', 'inicio', pl.inicio, 'fim', pl.fim, 'conteudo', pl.conteudo);
end $$;
revoke all on function public.cliente_plano(uuid) from public, anon;
grant execute on function public.cliente_plano(uuid) to authenticated;
select pg_temp.trocar('parceiro_cliente(uuid)', '''passo'', public._passo_do_cliente(c.id),', '''passo'', public._passo_do_cliente(c.id),
    ''plano'', case when c.visivel and c.sentido = ''parceiro_para_grupo'' then (select case when not exists (select 1 from public.planos_empresa pl where pl.parceiro_id = e.id and pl.situacao = ''publicado'') then null
      when public._parceiro_ve_tudo(e.id) then ''aberto'' else ''falta_acordo'' end from (select public._empresa_do_cliente(c.id) id) e where e.id is not null) end,');
select pg_temp.trocar('_projeto_para_parceiro(uuid)', '''meses'', a.d->''meses'')', '''meses'', a.d->''meses'')
      || case when public._parceiro_ve_tudo(p_emp) then jsonb_build_object(''antes'', a.a->''faturamento'', ''depois'', a.d->''faturamento'') else ''{}''::jsonb end');

-- ===== h. O diagnóstico que a empresa faz sozinha chega à Consultoria, e os acertos do cadastro =====

-- Resposta do formulário em palavras: o rótulo das opções, as listas em linha e os campos com nome
create or replace function public._resposta_em_texto(p_campo jsonb, p_valor jsonb) returns text language plpgsql immutable set search_path = public as $$
declare v text;
begin
  if p_valor is null or jsonb_typeof(p_valor) = 'null' then return null; end if;
  if jsonb_typeof(p_valor) = 'array' then
    select string_agg(t, '; ') into v from (select public._resposta_em_texto(p_campo, x) t from jsonb_array_elements(p_valor) with ordinality e(x, n) order by n) y where t is not null;
  elsif jsonb_typeof(p_valor) = 'object' then
    if p_valor ? 'v' then
      v := concat_ws(', ', public._resposta_em_texto(p_campo, p_valor->'v'), nullif(btrim(p_valor->>'outro'), ''));
    else
      select string_agg(replace(key, '_', ' ') || ': ' || t, ', ') into v from (select key, public._resposta_em_texto('{}'::jsonb, value) t from jsonb_each(p_valor)) y where t is not null;
    end if;
  elsif jsonb_typeof(p_valor) = 'boolean' then v := case when p_valor::text = 'true' then 'sim' else 'não' end;
  else
    v := btrim(p_valor #>> '{}');
    v := coalesce((select o->>'r' from jsonb_array_elements(case when jsonb_typeof(p_campo->'opcoes') = 'array' then p_campo->'opcoes' else '[]'::jsonb end) o where o->>'v' = v limit 1),
                  case v when 'nao' then 'Não' when 'nao_sei' then 'Não sabe' when 'sim' then 'Sim' when 'parte' then 'Em parte' else v end);
  end if;
  return nullif(btrim(v), '');
end $$;
revoke all on function public._resposta_em_texto(jsonb, jsonb) from public, anon, authenticated;

-- As perguntas do formulário são as do roteiro da reunião: e1 é a 1.1, i1 é a 2.1, d1 a 3.1, c1 a 4.1, x1 a 5.1 e g1 a 6.1
create or replace function public._respostas_no_roteiro(p_cadastro uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(id, texto), '{}'::jsonb) from (
    select (case left(q->>'id', 1) when 'e' then '1.' when 'i' then '2.' when 'd' then '3.' when 'c' then '4.' when 'x' then '5.' when 'g' then '6.' else '7.' end) || substr(q->>'id', 2) id,
           string_agg(case when jsonb_array_length(q->'campos') > 1 and coalesce(f->>'rotulo', '') <> '' then rtrim(f->>'rotulo', '?:. ') || ': ' else '' end || t, '. ' order by n) texto
      from public.cadastros_cliente c join public.questionarios z on z.versao = c.questionario_versao
      cross join lateral jsonb_array_elements(z.config->'etapas') e cross join lateral jsonb_array_elements(coalesce(e->'perguntas', '[]'::jsonb)) q
      cross join lateral jsonb_array_elements(coalesce(q->'campos', '[]'::jsonb)) with ordinality k(f, n)
      cross join lateral (select public._resposta_em_texto(f, c.respostas->(f->>'id')) t) r
     where c.id = p_cadastro and r.t is not null and left(q->>'id', 1) <> 'f'
     group by 1) x
$$;
revoke all on function public._respostas_no_roteiro(uuid) from public, anon, authenticated;

-- Quem fez o diagnóstico sozinho entra na Consultoria em Plano de ação, com as respostas e as 25 notas prontas para o texto do Claude.
-- Não usa vaga: a vaga é da reunião com o consultor.
create or replace function public._diagnostico_sozinho(p_cadastro uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v uuid;
begin
  select * into c from public.cadastros_cliente where id = p_cadastro;
  if c.id is null or c.caminho <> 'solo' or c.formulario_concluido_em is null or c.parceiro_id is null then return null; end if;
  v := public._lead_do_cadastro(c.id);
  insert into public.diagnosticos_lead (indicacao_id, roteiro_versao, respostas, matriz, matriz_cliente, participantes, realizado_em, observacoes)
  values (v, (select versao from public.roteiros_diagnostico where ativo limit 1), public._respostas_no_roteiro(c.id),
          (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from jsonb_each(c.diagnostico_respostas) where value::text ~ '^[1-5]$'), c.diagnostico_respostas, c.nome, public.hoje(),
          'A empresa respondeu sozinha, pela página do link, sem reunião. As notas são dela. Confira com ela o que parecer alto demais.')
  on conflict (indicacao_id) do nothing;
  update public.diagnosticos_lead set matriz_resultado = c.diagnostico_resultado, concluido_em = now() where indicacao_id = v and concluido_em is null;
  update public.indicacoes set empresa_id = coalesce(empresa_id, c.empresa_id), etapa = 'plano' where id = v and etapa in ('em_contato', 'reuniao', 'dados');
  return v;
end $$;
revoke all on function public._diagnostico_sozinho(uuid) from public, anon, authenticated;

select pg_temp.trocar('formulario_v2_concluir(uuid,text,uuid,jsonb)', $t$  if c.autoriza_parceiro then
    perform public.notificar_parceiro(c.parceiro_id, 'cliente_link', 'Cliente concluiu o diagnóstico',
      format('%s concluiu o diagnóstico e recebeu o plano de ação de 90 dias no portal.', c.empresa), '/parceiro/indicar');
  end if;$t$, $t$  begin
    v_dup := public._diagnostico_sozinho(c.id);
    perform public.notificar_responsavel(c.parceiro_id, 'cliente_link', 'Escreva o plano de ' || c.empresa,
      format('%s fez o diagnóstico sozinha, pela página do link. O texto para o Claude já está pronto no cartão.', c.empresa), '/app/oportunidades/' || coalesce('o/' || v_dup, 'wise'));
  exception when others then
    perform public.notificar_responsavel(c.parceiro_id, 'cliente_link', 'Diagnóstico sem cartão na Consultoria',
      format('%s concluiu o diagnóstico, mas o cartão não foi criado: %s', c.empresa, sqlerrm), '/app/oportunidades/wise');
  end;
  perform public.notificar_parceiro(c.parceiro_id, 'cliente_link', 'Cliente concluiu o diagnóstico',
    format('%s concluiu o diagnóstico. A Wise Makers prepara o plano.', c.empresa), '/parceiro/clientes');$t$);
select pg_temp.trocar('_vagas()', 'where i.sentido = ''parceiro_para_grupo'' and not p.demonstracao', 'where i.sentido = ''parceiro_para_grupo'' and not p.demonstracao
       and not exists (select 1 from public.cadastros_cliente cc where cc.id = i.cadastro_id and cc.caminho = ''solo'')');

-- A empresa do próprio parceiro pode fazer o diagnóstico pelo link dele. Qualquer outra já cadastrada fala com o gerente
drop function if exists public.cnpj_situacao(text);
create function public.cnpj_situacao(p_cnpj text, p_codigo text default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v text := public.somente_digitos(p_cnpj); g public.perfis; v_parc uuid;
begin
  if length(coalesce(v, '')) <> 14 then return jsonb_build_object('valido', false); end if;
  select parceiro_id into v_parc from public.links_cliente where ativo and (codigo = lower(btrim(p_codigo)) or apelido = lower(btrim(p_codigo))) limit 1;
  if not exists (select 1 from public.parceiros where public.somente_digitos(cnpj) = v and id is distinct from v_parc)
     and not exists (select 1 from public.cadastros_cliente where public.somente_digitos(cnpj) = v) then
    return jsonb_build_object('valido', true, 'cadastrada', false);
  end if;
  g := public._gerente_da_porta();
  return jsonb_build_object('valido', true, 'cadastrada', true, 'mensagem', public._ja_cadastrada(), 'gerente', split_part(g.nome, ' ', 1), 'whatsapp', public.somente_digitos(g.telefone));
end $$;
revoke all on function public.cnpj_situacao(text, text) from public, anon, authenticated;
grant execute on function public.cnpj_situacao(text, text) to service_role;
select pg_temp.trocar('cadastrar_cliente_parceiro(jsonb)', 'where public.somente_digitos(cnpj) = v_cnpj and parceiro_origem_id is not null)', 'where public.somente_digitos(cnpj) = v_cnpj and id <> v_parc.id)');
select pg_temp.trocar('cadastrar_cliente_parceiro(jsonb)', 'else format(''%s se cadastrou para fazer o diagnóstico no portal.'', btrim(p->>''empresa'')) end,',
  'when not v_gratis then format(''%s se cadastrou. As vagas gratuitas acabaram, e a Wise Makers vai chamar no WhatsApp para falar da consultoria paga.'', btrim(p->>''empresa''))
      else format(''%s se cadastrou para fazer o diagnóstico no portal.'', btrim(p->>''empresa'')) end,');

-- Sem segunda medição. As respostas antigas ficam guardadas na tabela
drop function if exists public.reavaliar_empresa(jsonb);
drop function if exists public.reavaliacao_salvar(uuid, text, jsonb, boolean);
drop function if exists public.reavaliacao_carregar(uuid, text);
drop function if exists public.minha_reavaliacao();

-- Os combinados do formulário dizem quem vê as respostas, como o acordo
update public.questionarios set config = jsonb_set(config, '{combinados,3}', to_jsonb('A Wise Makers e a empresa que indicou você acompanham as respostas, como está no acordo.'::text)) - 'pesquisa' where versao = '2';

-- O roteiro da reunião fala do que vale hoje: plano de 6 meses, uma nota só, a do consultor, e o acordo respondido antes da conversa
update public.roteiros_diagnostico r set conteudo = jsonb_set(r.conteudo, '{blocos}', (
  select jsonb_agg(case when b->>'tipo' = 'matriz' then jsonb_set(b, '{objetivo}', to_jsonb('Leia as 5 frases do pilar, uma de cada vez. Para cada uma, peça um exemplo concreto: quem faz, onde está, desde quando. Marque uma nota de 1 a 5 pelo que ouviu e viu na conversa. A nota é sua. Sem as 25 notas, o plano não pode ser publicado.'::text))
    else jsonb_set(b, '{perguntas}', coalesce((
      select jsonb_agg(case p->>'id'
          when '0.1' then jsonb_set(p, '{ajuda}', to_jsonb(replace(p->>'ajuda', 'um plano de 90 dias', 'um plano de 6 meses')))
          when '7.5' then jsonb_set(p, '{ajuda}', to_jsonb(replace(p->>'ajuda', 'devolutiva com plano de 90 dias', 'apresentação do plano de 6 meses')))
          else p end order by k)
        from jsonb_array_elements(b->'perguntas') with ordinality x(p, k) where not (p->>'id' = '0.2' and p->>'texto' ilike 'Pesquisa:%')), '[]'::jsonb)) end order by n)
  from jsonb_array_elements(r.conteudo->'blocos') with ordinality y(b, n)))
 where r.ativo and r.conteudo ? 'blocos';
