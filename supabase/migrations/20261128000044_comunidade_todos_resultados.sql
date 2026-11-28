-- Ajustes do patrocinador em 28/11/2026, depois de usar o portal publicado:
-- 1. Toda empresa do portal (parceiros em qualquer etapa, entidades e empresas da comunidade) faz parte da Comunidade e tem
--    uma página no mesmo padrão. O texto vem da ficha (o que a própria empresa preencheu), da página gerada pela Wise
--    (paginas_comunidade, a partir do site público) ou, na falta dos dois, de um texto montado com categoria e cidade.
--    A empresa ajusta a chamada e as soluções da própria página e publica ofertas especiais (validadas pela Wise).
-- 2. Ações conjuntas e contrapartidas saíram do portal: os avisos delas deixam de ser criados.
-- 3. Primeiros passos sem a mensagem pronta.
-- 4. Minicurso "Como vender a Wise Makers" com as aulas em texto e a prova, publicado.
-- 5. Resultados em uma tela só: números do período e a série dos últimos seis meses, prontos para o gráfico.

-- ---------------------------------------------------------------------------
-- 1. Páginas da Comunidade
-- ---------------------------------------------------------------------------
create table if not exists public.paginas_comunidade (
  parceiro_id uuid primary key references public.parceiros(id) on delete cascade,
  chamada text check (length(chamada) <= 120),
  o_que_faz text, para_quem text,
  diferenciais jsonb not null default '[]'::jsonb,
  solucoes jsonb not null default '[]'::jsonb,
  segmentos jsonb not null default '[]'::jsonb,
  regioes text, ano_fundacao int, clientes_ativos int,
  fontes text[] not null default '{}',
  gerada_em timestamptz, atualizada_em timestamptz not null default now(), atualizada_por uuid references public.perfis(id) on delete set null
);
alter table public.paginas_comunidade enable row level security;
create policy pc_ler_interno on public.paginas_comunidade for select to authenticated using (public.is_interno() or parceiro_id = public.parceiro_atual());
create policy pc_gestao on public.paginas_comunidade for all to authenticated using (public.is_parcerias()) with check (public.is_parcerias());

-- Toda empresa que não saiu do funil (perda, sem interesse, não elegível, encerrada) está na Comunidade
create or replace function public.na_comunidade(p public.parceiros) returns boolean
language sql stable security definer set search_path = public as $$
  select p.data_encerramento is null and p.tipo_parceria in ('comercial', 'institucional', 'cliente')
     and not exists (select 1 from public.etapas_funil e where e.codigo = p.etapa and e.perda)
$$;
revoke execute on function public.na_comunidade(public.parceiros) from public, anon;

create or replace function public._lista_texto(v jsonb) returns text
language sql immutable as $$
  select nullif(string_agg(x, E'\n'), '') from jsonb_array_elements_text(case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end) x
$$;

-- Texto da página, campo por campo: ficha da empresa, depois a página gerada, depois o padrão
create or replace function public._pagina(p public.parceiros) returns jsonb
language sql stable security definer set search_path = public as $$
  with pg as (select * from public.paginas_comunidade where parceiro_id = p.id),
  cat as (select c.nome from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
           where pc.parceiro_id = p.id order by pc.principal desc, c.nome limit 1),
  seg as (select nullif(btrim(m.segmento), '') s from public.membros_comunidade m where m.parceiro_id = p.id limit 1),
  lugar as (select nullif(concat_ws(', ', nullif(btrim(p.cidade), ''), nullif(btrim(p.uf), '')), '') l)
  select jsonb_build_object(
    'chamada', coalesce((select chamada from pg), (select nome from cat), (select s from seg)),
    'o_que_faz', coalesce(public._texto_campo(p.id, 'o_que_faz'), (select o_que_faz from pg),
       case when p.tipo_parceria = 'cliente'
            then format('%s é uma empresa da Comunidade Wise Partners%s%s.', p.nome_fantasia,
                        coalesce(' que atua em ' || lower((select s from seg)), ''), coalesce(', de ' || (select l from lugar), ''))
            when p.tipo_parceria = 'institucional'
            then format('%s é uma entidade parceira do Wise Partners%s%s.', p.nome_fantasia,
                        coalesce(' na área de ' || lower((select nome from cat)), ''), coalesce(', de ' || (select l from lugar), ''))
            else format('%s é uma empresa de %s%s.', p.nome_fantasia, coalesce(lower((select nome from cat)), 'soluções para empresas'),
                        coalesce(', de ' || (select l from lugar), '')) end),
    'para_quem', coalesce(public._texto_campo(p.id, 'para_quem'), (select para_quem from pg)),
    'diferenciais', coalesce(public._texto_campo(p.id, 'diferenciais'), public._lista_texto((select diferenciais from pg))),
    'segmentos', coalesce(public._texto_campo(p.id, 'segmentos'), replace(public._lista_texto((select segmentos from pg)), E'\n', ', ')),
    'regioes', coalesce(public._texto_campo(p.id, 'regioes'), (select regioes from pg)),
    'solucoes', coalesce((select solucoes from pg), '[]'::jsonb),
    'ano_fundacao', coalesce(case when public._texto_campo(p.id, 'ano_de_fundacao') ~ '^\d{4}$' then public._texto_campo(p.id, 'ano_de_fundacao')::int end,
                             (select ano_fundacao from pg)),
    'clientes_ativos', coalesce(case when public._texto_campo(p.id, 'clientes_ativos') ~ '^\d{1,7}$' then public._texto_campo(p.id, 'clientes_ativos')::int end,
                                (select clientes_ativos from pg)))
$$;
revoke execute on function public._pagina(public.parceiros) from public, anon, authenticated;

-- Cartões da vitrine (substitui a versão da migração 43)
drop function if exists public.comunidade_parceiros();
create function public.comunidade_parceiros()
returns table (parceiro_id uuid, nome text, logo_caminho text, tipo text, categoria text, categorias text[], chamada text, o_que_faz text,
               para_quem text, nivel text, cliente_grupo boolean, ofertas int, condicoes int, ano_fundacao int, clientes_ativos int,
               cidade text, uf text, propria boolean)
language sql stable security definer set search_path = public as $$
  with acesso as (select public.is_interno() or public.pode_ver_catalogo() as ver, public.parceiro_atual() as eu),
  oferta as (
    select o.parceiro_id, count(*)::int n, count(*) filter (where nullif(btrim(o.condicao), '') is not null)::int c
      from public.ofertas_hub o
     where o.estado = 'publicada' and (o.validade is null or o.validade >= public.hoje())
     group by o.parceiro_id),
  base as (select p.*, public._pagina(p) pg from public.parceiros_visiveis() p where public.na_comunidade(p))
  select p.id, p.nome_fantasia, p.logo_caminho, p.tipo_parceria,
         (select c.nome from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id
           where pc.parceiro_id = p.id order by pc.principal desc, c.nome limit 1),
         coalesce((select array_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                    join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '{}'),
         p.pg->>'chamada', p.pg->>'o_que_faz', p.pg->>'para_quem',
         case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null then
           case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
         p.cliente_grupo, coalesce(o.n, 0),
         case when a.ver or p.id = a.eu then coalesce(o.c, 0) else 0 end,
         (p.pg->>'ano_fundacao')::int, (p.pg->>'clientes_ativos')::int,
         p.cidade, p.uf, p.id = a.eu
    from acesso a, base p
    left join oferta o on o.parceiro_id = p.id
   where public.is_interno() or a.eu is not null
   order by (p.data_assinatura is not null and p.tipo_parceria = 'comercial') desc, coalesce(o.n, 0) desc, p.nome_fantasia
$$;
revoke execute on function public.comunidade_parceiros() from public, anon;
grant execute on function public.comunidade_parceiros() to authenticated;

-- Página do parceiro (substitui a versão da migração 43)
create or replace function public.comunidade_parceiro(p_parceiro uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  p public.parceiros;
  v_eu uuid := public.parceiro_atual();
  v_ver boolean := public.is_interno() or public.pode_ver_catalogo();
  pg jsonb;
begin
  if not (public.is_interno() or v_eu is not null) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into p from public.parceiros_visiveis() x where x.id = p_parceiro;
  if p.id is null or not public.na_comunidade(p) then return null; end if;
  pg := public._pagina(p);
  return pg || jsonb_build_object(
    'parceiro_id', p.id, 'nome', p.nome_fantasia, 'logo_caminho', p.logo_caminho, 'site', p.site, 'cidade', p.cidade, 'uf', p.uf,
    'tipo', p.tipo_parceria, 'cliente_grupo', p.cliente_grupo,
    'nivel', case when p.tipo_parceria = 'comercial' and p.data_assinatura is not null then
               case p.nivel when 'A' then 'elite' when 'B' then 'premium' else 'select' end end,
    'desde', coalesce(p.data_assinatura, p.created_at::date),
    'categorias', coalesce((select jsonb_agg(c.nome order by pc.principal desc, c.nome) from public.parceiro_categorias pc
                              join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id), '[]'::jsonb),
    'cases', public._texto_campo(p.id, 'cases'),
    'certificacoes', public._texto_campo(p.id, 'certificacoes_e_selos'),
    'modelo_cobranca', public._texto_campo(p.id, 'modelo_de_cobranca'),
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

-- A própria empresa ajusta a chamada e as soluções da página (o resto vem da Wise e da ficha)
create or replace function public.salvar_minha_pagina(p_chamada text, p_solucoes jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_eu uuid := public.parceiro_atual();
  v_sol jsonb;
  s jsonb;
  v_lim text := '[' || chr(8212) || chr(8211) || ']';
begin
  if v_eu is null then raise exception 'Só a própria empresa ajusta a página.' using errcode = '42501'; end if;
  p_chamada := nullif(btrim(regexp_replace(coalesce(p_chamada, ''), v_lim, ',', 'g')), '');
  if length(p_chamada) > 120 then raise exception 'A chamada passa de 120 caracteres.' using errcode = 'P0001'; end if;
  if jsonb_typeof(coalesce(p_solucoes, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_solucoes, '[]'::jsonb)) > 6 then
    raise exception 'Até 6 soluções.' using errcode = 'P0001';
  end if;
  v_sol := '[]'::jsonb;
  for s in select * from jsonb_array_elements(coalesce(p_solucoes, '[]'::jsonb)) loop
    if nullif(btrim(s->>'titulo'), '') is null then continue; end if;
    if length(s->>'titulo') > 80 or length(coalesce(s->>'descricao', '')) > 300 then
      raise exception 'Cada solução tem até 80 caracteres no nome e 300 na descrição.' using errcode = 'P0001';
    end if;
    v_sol := v_sol || jsonb_build_object('titulo', btrim(regexp_replace(s->>'titulo', v_lim, ',', 'g')),
                                         'descricao', nullif(btrim(regexp_replace(coalesce(s->>'descricao', ''), v_lim, ',', 'g')), ''));
  end loop;
  insert into public.paginas_comunidade (parceiro_id, chamada, solucoes, atualizada_em, atualizada_por)
  values (v_eu, p_chamada, v_sol, now(), auth.uid())
  on conflict (parceiro_id) do update set chamada = excluded.chamada, solucoes = excluded.solucoes, atualizada_em = now(), atualizada_por = auth.uid();
end $$;
revoke execute on function public.salvar_minha_pagina(text, jsonb) from public, anon;
grant execute on function public.salvar_minha_pagina(text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Avisos que saem com ações conjuntas e contrapartidas
-- ---------------------------------------------------------------------------
create or replace function public.trg_notificacao_simplificada() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo in ('proposta_rebaixamento', 'nivel_observacao', 'regua_atrasada', 'pesquisa_satisfacao', 'premiacao', 'cruzamento',
                  'base_ativa_suspensa', 'marco_onboarding', 'rfp_clique',
                  'acao_wise_atrasada', 'comprovacao_enviada', 'comprovacao_recusada') then
    return null;
  end if;
  if new.tipo in ('comunicado', 'parceiro_ativado', 'nivel_subida', 'nivel_subiu', 'certificado_emitido', 'membro_confirmado',
                  'membro_nao_confirmado', 'indicacao_atualizada', 'aprovacao_registrada', 'proposta_ficha_aprovada',
                  'indicacao_link_recebida', 'membro_comunidade', 'indicacao_duplicada', 'nutricao_fim') then
    new.enviar_email := false;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Primeiros passos sem a mensagem pronta
-- ---------------------------------------------------------------------------
create or replace function public.etapas_onboarding(p_parceiro uuid)
returns table (ordem int, chave text, titulo text, quem text, automatica boolean, feita boolean, feita_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  v_cnpj text;
  v_acesso timestamptz;
  v_minicurso timestamptz;
  v_cliente timestamptz;
  v_diag timestamptz;
begin
  if not (public.is_interno() or p_parceiro = public.parceiro_atual()) then return; end if;
  select public.somente_digitos(cnpj) into v_cnpj from public.parceiros where id = p_parceiro;
  select min(u.last_sign_in_at) into v_acesso from public.perfis pf join auth.users u on u.id = pf.id
   where pf.parceiro_id = p_parceiro and u.last_sign_in_at is not null
     and coalesce(u.raw_user_meta_data->>'senha_provisoria', 'false') <> 'true';
  select min(c.emitido_em) into v_minicurso from public.certificados c join public.trilhas t on t.id = c.trilha_id
   where c.parceiro_id = p_parceiro and t.chave = 'como_vender' and c.ativo;
  select min(c.created_at) into v_cliente from public.cadastros_cliente c
   where c.parceiro_id = p_parceiro and c.status <> 'descartado' and public.somente_digitos(c.cnpj) is distinct from v_cnpj;
  select min(coalesce(c.plano_enviado_em, c.diagnostico_em)) into v_diag from public.cadastros_cliente c
   where c.parceiro_id = p_parceiro and (c.status = 'diagnostico_feito' or c.diagnostico_em is not null)
     and public.somente_digitos(c.cnpj) is distinct from v_cnpj;
  return query
    select 1, 'acesso', 'Entrar no portal e criar a sua senha', 'parceiro', true, v_acesso is not null, v_acesso
    union all
    select 2, 'minicurso', 'Fazer o minicurso Como vender a Wise Makers', 'parceiro', true, v_minicurso is not null, v_minicurso
    union all
    select 3, 'anuncio', 'Publicar o anúncio da parceria e marcar aqui', 'parceiro', false,
           exists (select 1 from public.marcas_onboarding m where m.parceiro_id = p_parceiro and m.etapa = 'anuncio'),
           (select m.marcado_em from public.marcas_onboarding m where m.parceiro_id = p_parceiro and m.etapa = 'anuncio')
    union all
    select 4, 'link_enviado', 'Mandar o seu link para a sua base e marcar aqui', 'parceiro', false,
           exists (select 1 from public.marcas_onboarding m where m.parceiro_id = p_parceiro and m.etapa = 'link_enviado'),
           (select m.marcado_em from public.marcas_onboarding m where m.parceiro_id = p_parceiro and m.etapa = 'link_enviado')
    union all
    select 5, 'primeiro_cliente', 'Primeiro cliente cadastrado pelo seu link: a parceria fica ativa', 'cliente', true, v_cliente is not null, v_cliente
    union all
    select 6, 'primeiro_diagnostico', 'Primeiro diagnóstico feito na sua base: onboarding concluído', 'cliente', true, v_diag is not null, v_diag;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Minicurso "Como vender a Wise Makers": aulas em texto, prova e publicação
-- ---------------------------------------------------------------------------
update public.trilhas
   set descricao = 'Seis aulas curtas, em texto, sobre o que a Wise Makers faz, para quem e como indicar. No fim, uma prova de cinco perguntas; com 70% de acertos, o certificado sai na hora.',
       publicada = true, nota_minima = 70, updated_at = now()
 where chave = 'como_vender';

update public.trilha_modulos m set tipo = 'texto', texto = x.texto
  from (values
  (1, $t$A Wise Makers é uma consultoria de estrutura e gestão comercial de Maringá, Paraná, e faz parte do Grupo Tríade. Ela já estruturou o comercial de mais de 40 indústrias e empresas B2B.

O problema que ela resolve é comum: a empresa cresce, contrata vendedores, mas as vendas dependem do dono e de um ou dois vendedores bons. Não há meta por vendedor, funil acompanhado, rotina de gestão nem processo para reativar a base. O resultado é venda que oscila, margem apertada e desconto para fechar.

A Wise trabalha com um método próprio, a Matriz de Governança Comercial 5x5, que avalia cinco frentes do comercial: posicionamento, aquisição de clientes, conversão, retenção e governança do time. A partir dela, a empresa sabe onde está, o que priorizar e o que fazer nos próximos seis meses.

Para você, parceiro, isso significa uma coisa simples: oferecer aos seus clientes algo que vale dinheiro, sem custo para ninguém, e ganhar comissão quando o cliente quiser ir além.$t$),
  (2, $t$Nem toda empresa aproveita a consultoria. O cliente ideal da Wise (o ICP) atende a cinco critérios:

1. Tem dois ou mais vendedores.
2. Fatura a partir de R$ 250 mil por mês.
3. Precisa estruturar o comercial: não tem metas por vendedor, funil acompanhado ou rotina de gestão.
4. Vende produto, não só serviço.
5. Não é varejo de ticket baixo e giro alto.

Exemplos de quem entra: uma indústria de embalagens com cinco vendedores externos e metas só no total da empresa; uma distribuidora de peças com representantes em três estados e nenhum acompanhamento de funil.

Exemplos de quem não entra: uma loja de roupas no centro da cidade; um escritório de advocacia com um sócio que vende sozinho; uma empresa com um único vendedor.

A reunião de diagnóstico com a equipe da Wise é para quem está no perfil. Quem está abaixo dele faz o autodiagnóstico online, vê o resultado na hora e recebe o acesso ao Wise Hub. Na dúvida, indique: a Wise confere.$t$),
  (3, $t$Você já conversa com os seus clientes toda semana. A oportunidade aparece em frases como estas:

"As vendas caíram e eu não sei bem por quê."
"Meus vendedores não usam o sistema."
"Só eu consigo fechar as vendas grandes."
"Contratei vendedor novo e ele não deu resultado."
"Estou dando desconto demais para fechar."

Também aparece em momentos: na renovação de contrato, quando o cliente pede desconto, na implantação de um sistema novo e quando ele conta que quer crescer ou abrir uma filial.

Nessa hora, não é preciso vender nada. Basta dizer que existe um diagnóstico comercial gratuito, feito por uma consultoria especializada, que mostra onde o comercial dele trava e o que fazer nos próximos seis meses.$t$),
  (4, $t$Um roteiro curto que funciona:

"Você comentou que as vendas oscilam. Nós temos uma parceria com a Wise Makers, uma consultoria de gestão comercial. Ela faz um diagnóstico gratuito do seu comercial, com um plano de ação para os próximos seis meses e acesso ao Wise Hub, que tem treinamentos e ferramentas. Vale uns R$ 5 mil e, por ser nosso cliente, sai sem custo. Posso te mandar o link?"

Há dois jeitos de indicar pelo portal:

1. O seu link de afiliado. Copie o link em Indicar e mande para o cliente. Quem se cadastra por ele fica registrado como seu, e você acompanha em Minhas indicações.
2. O formulário de indicação. Se o cliente prefere que você passe o contato, registre a indicação em Indicar, com a empresa, a pessoa e a necessidade. A Wise fala com ele.

Antes de indicar, avise o cliente de que a Wise vai entrar em contato. Indicação combinada vira reunião muito mais vezes.$t$),
  (5, $t$O que o cliente recebe sem custo: uma reunião de diagnóstico de cerca de 2 horas, online, pela Matriz de Governança Comercial 5x5; um plano de ação para os próximos seis meses, por e-mail, em até 2 dias úteis; e o acesso ao Wise Hub, com uma imersão de mais de 20 horas em quatro módulos, treinamentos curtos, calculadoras, planilhas e checklists. O valor de referência é de R$ 5 mil.

Se quiser ir além, ele tem a jornada da Wise: o mês 1, com quatro encontros semanais de acompanhamento guiado; o mês 2, o Plano de Tração, com metas por vendedor, comissão, playbook e reativação da base; e, do mês 3 em diante, o plano mensal de continuidade. Ao fim de cada etapa, ele decide se segue.

Resultados de clientes, comparando os meses de trabalho com os mesmos meses do ano anterior: Florart's Decor, mais 89%; Maringá Portas, mais 44%; Fusion Alumínios, mais 26%; Protectpool, mais 21%.

Objeções comuns:
"Não tenho tempo." O diagnóstico leva cerca de 2 horas e o plano chega pronto.
"É venda disfarçada?" Não. A conversa comercial só acontece se o cliente pedir.
"Já tenho consultoria." O diagnóstico mostra o que falta; ele decide o que fazer com isso.$t$),
  (6, $t$Depois da indicação, a Wise confere se o cliente está no perfil e faz o primeiro contato em até 2 dias úteis. Você acompanha cada indicação em Minhas indicações e recebe aviso quando ela avança.

A indicação fica protegida por 180 dias desde a última interação: nesse prazo, vale o primeiro registro, mesmo que outra pessoa indique o mesmo cliente.

Comissão: quando um cliente que chegou por você segue com a Wise, você recebe 6% do mês 1 e do mês 2 da jornada e 40% da primeira mensalidade do contrato contínuo. A comissão sai depois que o pagamento do cliente compensar, para o CNPJ da sua empresa, com nota fiscal. O Wise Hub não gera comissão.

Não há exclusividade nem meta. As regras completas, com os níveis do programa, estão em Minha parceria, Regras.$t$)
  ) as x(ordem, texto)
 where m.ordem = x.ordem and m.trilha_id = (select id from public.trilhas where chave = 'como_vender');

do $$
declare
  v_trilha uuid := (select id from public.trilhas where chave = 'como_vender');
  v_id uuid;
  r record;
begin
  if v_trilha is null or exists (select 1 from public.trilha_perguntas where trilha_id = v_trilha) then return; end if;
  for r in select * from (values
    (1, 'Qual destas empresas está no perfil de cliente ideal da Wise?',
        '["Uma loja de roupas no centro da cidade", "Uma indústria com cinco vendedores que fatura R$ 400 mil por mês", "Um escritório com um único sócio que vende sozinho", "Uma empresa com um vendedor e faturamento de R$ 80 mil por mês"]'::jsonb, 1),
    (2, 'O que o cliente recebe sem custo?',
        '["Seis meses de consultoria", "Um software de CRM", "Reunião de diagnóstico, plano de ação para seis meses e acesso ao Wise Hub", "Treinamento presencial para o time"]'::jsonb, 2),
    (3, 'Quanto você recebe quando um cliente seu segue com a Wise?',
        '["6% do mês 1 e do mês 2 e 40% da primeira mensalidade do contrato contínuo", "10% de tudo o que o cliente pagar", "Um valor fixo por indicação", "Nada, o programa é só um benefício"]'::jsonb, 0),
    (4, 'Por quanto tempo a sua indicação fica protegida?',
        '["30 dias", "90 dias", "180 dias desde a última interação", "Para sempre"]'::jsonb, 2),
    (5, 'Qual é o melhor momento para falar da Wise com um cliente?',
        '["Só quando ele pedir uma consultoria", "Quando ele conta que as vendas oscilam ou pede desconto", "Na cobrança de uma fatura atrasada", "Nunca, a Wise faz o contato sozinha"]'::jsonb, 1)
  ) as x(ordem, enunciado, opcoes, correta) loop
    insert into public.trilha_perguntas (trilha_id, ordem, enunciado, opcoes) values (v_trilha, r.ordem, r.enunciado, r.opcoes) returning id into v_id;
    insert into public.trilha_gabarito (pergunta_id, correta) values (v_id, r.correta);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Resultados: números do período e a série dos últimos seis meses (Gestão)
-- ---------------------------------------------------------------------------
create or replace function public.resultados_periodo(p_inicio date, p_fim date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v jsonb;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  with par as (select id from public.parceiros_visiveis()),
  ind as (select i.* from public.indicacoes i join par on par.id = i.parceiro_id where i.sentido = 'parceiro_para_grupo'),
  meses as (select generate_series(date_trunc('month', p_fim::timestamp) - interval '5 months', date_trunc('month', p_fim::timestamp), interval '1 month')::date m)
  select jsonb_build_object(
    'numeros', jsonb_build_object(
      'cadastros', (select count(*) from public.cadastros_landing c where c.created_at::date between p_inicio and p_fim),
      'novos_parceiros', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial' and p.data_assinatura between p_inicio and p_fim),
      'indicacoes', (select count(*) from ind where ind.created_at::date between p_inicio and p_fim),
      'clientes_fechados', (select count(*) from ind where ind.etapa = 'fechada' and ind.data_fechamento between p_inicio and p_fim),
      'comissoes_pagas', (select coalesce(sum(c.valor), 0) from public.comissoes c join par on par.id = c.parceiro_id
                           where c.estado = 'paga' and c.paga_em::date between p_inicio and p_fim),
      'comissoes_a_pagar', (select coalesce(sum(c.valor), 0) from public.comissoes c join par on par.id = c.parceiro_id where c.estado = 'a_pagar'),
      'parceiros_ativos', (select count(*) from public.parceiros_visiveis() p where p.tipo_parceria = 'comercial' and p.etapa = 'parceria_ativa')),
    'serie', (select jsonb_agg(jsonb_build_object(
                 'mes', to_char(m, 'YYYY-MM'),
                 'cadastros', (select count(*) from public.cadastros_landing c where date_trunc('month', c.created_at)::date = m),
                 'indicacoes', (select count(*) from ind where date_trunc('month', ind.created_at)::date = m),
                 'fechados', (select count(*) from ind where ind.etapa = 'fechada' and date_trunc('month', ind.data_fechamento)::date = m)) order by m)
              from meses)
  ) into v;
  return v;
end $$;
revoke execute on function public.resultados_periodo(date, date) from public, anon;
grant execute on function public.resultados_periodo(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Toda empresa da Comunidade pode publicar ofertas especiais na própria página (a Wise valida antes de publicar).
--    Antes, só parceiros Elite e clientes do grupo ofereciam. Ver as condições continua sendo de clientes do grupo e Premium e Elite.
-- ---------------------------------------------------------------------------
create or replace function public.pode_ofertar(p_parceiro uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select public.na_comunidade(p) from public.parceiros p where p.id = coalesce(p_parceiro, public.parceiro_atual())), false)
$$;

-- Aulas do minicurso em texto, para a página "O que a Wise faz" (qualquer empresa logada) e os Links do time
create or replace function public.aulas_wise() returns table (id uuid, ordem int, titulo text, texto text)
language sql stable security definer set search_path = public as $$
  select m.id, m.ordem, m.titulo, m.texto
    from public.trilha_modulos m join public.trilhas t on t.id = m.trilha_id
   where t.chave = 'como_vender' and t.publicada and m.tipo = 'texto' and nullif(btrim(m.texto), '') is not null
     and (public.is_interno() or public.parceiro_atual() is not null)
   order by m.ordem
$$;
revoke execute on function public.aulas_wise() from public, anon;
grant execute on function public.aulas_wise() to authenticated;
