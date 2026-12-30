-- Migração 110 (30/12/2026): o funil sem o modelo Comunidade.
--
-- Não existe empresa que entra só para aparecer na vitrine. O caminho é um só: a empresa preenche o cadastro, recebe o acesso, aceita os
-- termos no portal e, com eles aceitos, ganha a página na Comunidade. Para indicar, ela passa na prova.
-- 1. funil_entrada: quem vinha como Comunidade entra no quadro de Parceiros.
-- 2. Quem não aceitou o termo no cadastro também entra como parceiro. O aceite acontece no portal.
-- 3. Página nova só com os termos aceitos. As páginas que já existem continuam no ar.

-- ---------- 1. O quadro ----------
create or replace function public.funil_entrada()
returns table(
  tipo text, id uuid, nome text, logo_caminho text, modelo text, coluna text, etapa text, situacao text, desde timestamptz,
  contato text, email text, whatsapp text, campanha text, responsavel text, passo text, passo_data date, nutricao_ate date, motivo_perda text,
  conta_criada boolean, pode_apagar boolean
)
language sql stable security definer set search_path to 'public' as $$
  with cad as (
    select 'cadastro'::text tipo, c.id, c.empresa nome, null::text logo_caminho,
           case when c.cliente_grupo then 'cliente' else 'parceiro' end modelo,
           case c.status when 'contatado' then 'chamado' when 'reuniao_marcada' then 'reuniao' else 'chegou' end coluna,
           c.status etapa, case when c.status = 'descartado' then 'saiu' else 'andando' end situacao, coalesce(c.atualizado_em, c.created_at) desde, c.nome contato, c.email, c.whatsapp, c.utm_campaign campanha,
           null::text responsavel, null::text passo, null::date passo_data, null::date nutricao_ate, null::text motivo_perda, false conta_criada, true pode_apagar
      from public.cadastros_landing c
     where c.status in ('fila', 'contatado', 'reuniao_marcada', 'descartado')
  ), fatos as (
    select p.*,
           exists (select 1 from public.perfis f where f.parceiro_id = p.id and f.ativo) conta,
           exists (select 1 from public.perfis f join auth.users u on u.id = f.id where f.parceiro_id = p.id and u.last_sign_in_at is not null) entrou,
           exists (select 1 from public.certificados c join public.trilhas t on t.id = c.trilha_id where c.parceiro_id = p.id and t.chave = 'como_vender' and c.ativo) prova,
           (select min(d) from (select min(i.created_at) d from public.indicacoes i where i.parceiro_id = p.id and i.sentido = 'parceiro_para_grupo'
                                union all select min(c.created_at) from public.cadastros_cliente c
                                 where c.parceiro_id = p.id and c.status <> 'descartado' and public.somente_digitos(c.cnpj) is distinct from public.somente_digitos(p.cnpj)) x) indicou
      from public.parceiros_visiveis() p
     -- A empresa que um parceiro trouxe está na consultoria: só entra aqui se decidiu ser parceira também
     where p.parceiro_origem_id is null or p.data_assinatura is not null
  ), emp as (
    select 'empresa'::text tipo, f.id, f.nome_fantasia nome, f.logo_caminho,
           case when f.cliente_grupo then 'cliente' when f.tipo_parceria = 'institucional' then 'instituicao' else 'parceiro' end modelo,
           case
             when f.tipo_parceria = 'institucional' then case
               when f.etapa = 'parceria_ativa' then 'ativa' when f.data_assinatura is not null then 'termos' when f.conta then 'acesso'
               when f.etapa in ('proposta_decisor', 'fechamento', 'onboarding') then 'decisao' when f.etapa in ('reuniao_realizada', 'qualificacao') then 'conversou'
               when f.etapa in ('retornou', 'reuniao_agendada') then 'reuniao' when f.etapa = 'contato_feito' then 'chamado' else 'chegou' end
             when f.indicou is not null then 'indicou'
             when f.prova or f.select_desde is not null then 'prova'
             when f.data_assinatura is not null then 'termos'
             when f.cliente_grupo and f.entrou then 'entrou'
             when f.conta or (f.cliente_grupo and f.etapa = 'onboarding') then 'acesso'
             when f.etapa in ('proposta_decisor', 'fechamento', 'onboarding', 'parceria_ativa') then 'decisao'
             when f.etapa in ('reuniao_realizada', 'qualificacao') then 'conversou'
             when f.etapa in ('retornou', 'reuniao_agendada') then 'reuniao'
             when f.etapa = 'contato_feito' then 'chamado'
             else 'chegou' end coluna,
           f.etapa, case when f.etapa = 'nutricao' then 'pausa' when public.is_etapa_perda(f.etapa) then 'saiu' else 'andando' end situacao,
           greatest(f.etapa_desde, f.indicou) desde, f.indicou, f.responsavel_id, f.nutricao_ate, f.motivo_perda, f.conta, f.entrou, f.data_assinatura,
           f.created_at
      from fatos f
  )
  select c.* from cad c where public.is_parcerias()
  union all
  select e.tipo, e.id, e.nome, e.logo_caminho, e.modelo, e.coluna, e.etapa, e.situacao, e.desde,
         ct.nome, ct.email, coalesce(ct.whatsapp, ct.telefone), null, r.nome, pp.descricao, pp.data, e.nutricao_ate, e.motivo_perda, e.conta,
         not e.entrou and e.data_assinatura is null and e.indicou is null
    from emp e
    left join public.perfis r on r.id = e.responsavel_id
    left join lateral (select x.nome, x.email, x.whatsapp, x.telefone from public.parceiro_contatos pc join public.contatos x on x.id = pc.contato_id
                        where pc.parceiro_id = e.id order by pc.principal desc, x.nome limit 1) ct on true
    left join lateral (select s.descricao, s.data from public.proximos_passos s where s.parceiro_id = e.id and s.estado in ('aberto', 'vencido') order by s.data limit 1) pp on true
   where public.is_interno_leitura()
     -- Quem terminou de entrar há mais de 45 dias já está na Lista, com o acompanhamento dela
     and not (e.situacao = 'andando' and e.coluna in ('indicou', 'ativa') and coalesce(e.indicou, e.desde, e.created_at) < now() - interval '45 days')
   order by desde desc nulls last
$$;

-- ---------- 2. A aprovação ----------
-- Troca um trecho exato de uma função e falha se o trecho não estiver lá, para a migração nunca passar sem efeito
create or replace function pg_temp.trocar(p_funcao text, p_de text, p_para text) returns void language plpgsql as $$
declare v oid; d text;
begin
  select oid into strict v from pg_proc where proname = p_funcao and pronamespace = 'public'::regnamespace;
  d := pg_get_functiondef(v);
  if position(p_de in d) = 0 then raise exception 'Trecho não encontrado em %: %', p_funcao, p_de; end if;
  execute replace(d, p_de, p_para);
end $$;

-- O aceite no portal vale o mesmo que o aceite no cadastro, então a aprovação não depende mais dele
drop trigger if exists t_aprovar_exige_termo on public.cadastros_landing;
drop function if exists public.trg_aprovar_exige_termo();

-- Sem o termo no cadastro, a empresa entra como parceira que ainda vai aceitar (sem data de assinatura), pelo mesmo caminho do cliente da Wise
select pg_temp.trocar('aprovar_cadastro_comunidade', $a$c.cidade, c.uf, 'cliente', 'comunidade'$a$, $b$c.cidade, c.uf, 'comercial', 'comunidade'$b$);
select pg_temp.trocar('aprovar_cadastro_landing', $a$  select * into v_existente from public.parceiros$a$,
  $b$  if c.termo_versao is null then return public.aprovar_cadastro_comunidade(p_id, false); end if;
  select * into v_existente from public.parceiros$b$);

select pg_temp.trocar('excecoes_abertas', $a$'Avaliar a empresa e dar o acesso à comunidade'$a$, $b$'Falar com a empresa e criar o acesso'$b$);

-- ---------- 3. A página ----------
create or replace function public.trg_pagina_exige_termos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Vale para quem usa o portal. A página que já existe segue editável
  if auth.uid() is not null
     and not exists (select 1 from public.paginas_comunidade g where g.parceiro_id = new.parceiro_id)
     and not exists (select 1 from public.parceiros p where p.id = new.parceiro_id and p.data_assinatura is not null) then
    raise exception 'A página na Comunidade abre depois que a empresa aceita os termos de serviço.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.trg_pagina_exige_termos() from public, anon, authenticated;
create trigger t_pagina_exige_termos before insert on public.paginas_comunidade
  for each row execute function public.trg_pagina_exige_termos();
