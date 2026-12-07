-- Migração 63 (07/12/2026): termos de serviço no lugar do contrato de parceria.
-- O contrato com Quadro de Identificação pedia CNPJ, razão social, carteira no perfil e a regra de comissão da empresa, e não
-- servia para quem não tem CNPJ brasileiro (o primeiro caso: uma empresa do Paraguai). Agora o parceiro lê os termos de serviço
-- do programa e toca em "Aceito os termos de serviço". O aceite fica guardado com quem aceitou, quando, de onde (IP e navegador),
-- a versão e o código do texto (SHA-256). No aceite, a parceria começa: data de assinatura, nível Select e onboarding.
-- Os termos seguem o modelo de negócio atual: indicação nos dois sentidos (parceiro para a Wise e Wise para o parceiro), o
-- gerente de parcerias como closer, comissão por tipo de venda e por empresa do grupo, proteção de 180 dias, níveis, Comunidade,
-- conversas registradas no portal e pagamento a empresa de outro país.
-- O contrato antigo (migração 59) continua no banco, só para leitura de algum aceite já feito; a tela não pede mais.

-- ---------------------------------------------------------------------------
-- 1. Versões dos termos (texto público, como a política de privacidade)
-- ---------------------------------------------------------------------------
create table public.termos_servico (
  versao int primary key check (versao > 0),
  titulo text not null check (length(titulo) between 3 and 120),
  texto text not null check (length(texto) between 100 and 60000 and texto !~ '[—–]'),
  hash text not null default '',
  vigente_desde date not null default current_date,
  publicado_em timestamptz not null default now(),
  publicado_por uuid references public.perfis(id) on delete set null
);
-- O código do texto é calculado pelo banco: ninguém informa um hash diferente do texto
create or replace function public.trg_termos_hash() returns trigger
language plpgsql set search_path = public as $$
begin
  new.hash := encode(sha256(convert_to(new.texto, 'UTF8')), 'hex');
  return new;
end $$;
create trigger t_termos_hash before insert or update of texto on public.termos_servico
for each row execute function public.trg_termos_hash();
-- Versão publicada não muda: para corrigir, publica-se outra
create or replace function public.trg_termos_imutavel() returns trigger
language plpgsql set search_path = public as $$
begin
  if exists (select 1 from public.termos_aceites a where a.versao = old.versao) then
    raise exception 'Esta versão dos termos já foi aceita e não pode mudar. Publique uma versão nova.' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

alter table public.termos_servico enable row level security;
create policy termos_ler on public.termos_servico for select to anon, authenticated using (true);
create policy termos_publicar on public.termos_servico for insert to authenticated with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 2. Aceites
-- ---------------------------------------------------------------------------
create table public.termos_aceites (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references public.parceiros(id) on delete cascade,
  perfil_id uuid references public.perfis(id) on delete set null,
  nome text not null,
  email text not null,
  versao int not null references public.termos_servico(versao),
  hash text not null check (hash ~ '^[0-9a-f]{64}$'),
  frase text not null,
  ip text,
  navegador text,
  aceito_em timestamptz not null default now(),
  unique (parceiro_id, versao)
);
create index termos_aceites_parceiro on public.termos_aceites (parceiro_id, aceito_em desc);
alter table public.termos_aceites enable row level security;
create policy termos_aceite_ler on public.termos_aceites for select to authenticated
  using (public.is_interno_leitura() or parceiro_id = public.parceiro_atual());

create trigger t_termos_imutavel before update or delete on public.termos_servico
for each row execute function public.trg_termos_imutavel();

-- ---------------------------------------------------------------------------
-- 3. Os termos em vigor (página pública e portal)
-- ---------------------------------------------------------------------------
create or replace function public.termos_vigentes() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('versao', t.versao, 'titulo', t.titulo, 'texto', t.texto, 'hash', t.hash, 'vigente_desde', t.vigente_desde)
    from public.termos_servico t where t.vigente_desde <= public.hoje() order by t.versao desc limit 1
$$;
revoke execute on function public.termos_vigentes() from public;
grant execute on function public.termos_vigentes() to anon, authenticated;

-- O que a tela do parceiro precisa: os termos, se ainda falta aceitar e o registro do aceite
create or replace function public.termos_do_parceiro() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_pid uuid := public.parceiro_atual(); p public.parceiros; t jsonb; a public.termos_aceites; c public.contratos_aceites;
  v_participa boolean;
begin
  if v_pid is null then raise exception 'Só a empresa parceira aceita os termos de serviço.' using errcode = '42501'; end if;
  select * into p from public.parceiros where id = v_pid;
  t := public.termos_vigentes();
  select * into a from public.termos_aceites where parceiro_id = v_pid order by versao desc limit 1;
  select * into c from public.contratos_aceites where parceiro_id = v_pid order by aceito_em desc limit 1;
  v_participa := p.tipo_parceria in ('comercial', 'institucional') and not p.demonstracao;
  return jsonb_build_object(
    'empresa', p.nome_fantasia,
    'tipo', case when p.tipo_parceria = 'institucional' then 'institucional' else 'comercial' end,
    'termos', t,
    -- Primeiro aceite: bloqueia o Início até aceitar. Quem assinou o contrato antigo ou fora do portal não precisa.
    'precisa', v_participa and t is not null and a.id is null and c.id is null and p.data_assinatura is null,
    -- Versão nova publicada depois do aceite: pede o aceite de novo, sem bloquear
    'nova_versao', v_participa and t is not null and a.id is not null and a.versao < (t->>'versao')::int,
    'data_assinatura', p.data_assinatura,
    'aceite', case when a.id is null then null else jsonb_build_object(
      'id', a.id, 'nome', a.nome, 'email', a.email, 'versao', a.versao, 'hash', a.hash, 'aceito_em', a.aceito_em, 'ip', a.ip, 'frase', a.frase,
      'texto', (select s.texto from public.termos_servico s where s.versao = a.versao),
      'titulo', (select s.titulo from public.termos_servico s where s.versao = a.versao)) end,
    'contrato_antigo', case when c.id is null then null else jsonb_build_object('aceito_em', c.aceito_em, 'caminho_pdf', c.caminho_pdf, 'nome', c.nome) end);
end $$;
revoke execute on function public.termos_do_parceiro() from public, anon;
grant execute on function public.termos_do_parceiro() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Aceito os termos de serviço
-- ---------------------------------------------------------------------------
create or replace function public.termos_aceitar(p_versao int, p_frase text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_pid uuid := public.parceiro_atual(); p public.parceiros; eu public.perfis; t jsonb; v_id uuid; v_h jsonb; v_primeiro boolean;
begin
  if v_pid is null then raise exception 'Só a empresa parceira aceita os termos de serviço.' using errcode = '42501'; end if;
  if p_frase is distinct from 'Aceito os termos de serviço' then
    raise exception 'Toque em "Aceito os termos de serviço" para aceitar.' using errcode = 'P0001';
  end if;
  select * into p from public.parceiros where id = v_pid for update;
  if p.tipo_parceria not in ('comercial', 'institucional') then
    raise exception 'Esta empresa participa da Comunidade sem parceria. Fale com a Wise.' using errcode = 'P0001';
  end if;
  t := public.termos_vigentes();
  if t is null or (t->>'versao')::int is distinct from p_versao then
    raise exception 'Os termos mudaram. Recarregue a página e leia a versão nova.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.termos_aceites where parceiro_id = v_pid and versao = p_versao) then
    raise exception 'A sua empresa já aceitou esta versão dos termos.' using errcode = 'P0001';
  end if;
  v_primeiro := not exists (select 1 from public.termos_aceites where parceiro_id = v_pid);
  select * into eu from public.perfis where id = auth.uid();
  v_h := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}');
  insert into public.termos_aceites (parceiro_id, perfil_id, nome, email, versao, hash, frase, ip, navegador)
  values (v_pid, eu.id, eu.nome, eu.email, p_versao, t->>'hash', p_frase,
          nullif(left(btrim(split_part(coalesce(v_h->>'x-forwarded-for', v_h->>'x-real-ip', ''), ',', 1)), 60), ''),
          left(v_h->>'user-agent', 300))
  returning id into v_id;
  insert into public.aprovacoes (parceiro_id, tipo, aprovado_por, observacao)
  values (v_pid, 'aceite_eletronico', null,
          format('Termos de serviço versão %s aceitos no portal por %s (%s).', p_versao, eu.nome, eu.email));
  -- Primeiro aceite sem contrato anterior: a parceria começa (Select e onboarding, com as tarefas do nível)
  if p.data_assinatura is null then
    update public.parceiros set data_assinatura = public.hoje(),
           nivel = case when tipo_parceria = 'comercial' then coalesce(nivel, 'C') else nivel end
     where id = v_pid;
    if p.etapa not in ('onboarding', 'parceria_ativa') then
      update public.parceiros set etapa = 'fechamento' where id = v_pid and etapa <> 'fechamento';
      update public.parceiros set etapa = 'onboarding' where id = v_pid;
    end if;
  end if;
  perform public.notificar_responsavel(v_pid, 'termos_aceitos',
    format('%s aceitou os termos de serviço', p.nome_fantasia),
    case when v_primeiro and p.data_assinatura is null
      then format('%s aceitou os termos no portal. A parceria começou e o onboarding também.', eu.nome)
      else format('%s aceitou a versão %s dos termos no portal.', eu.nome, p_versao) end,
    '/app/parceiros/' || v_pid || '?aba=contrato');
  return v_id;
end $$;
revoke execute on function public.termos_aceitar(int, text) from public, anon;
grant execute on function public.termos_aceitar(int, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Versão 1, em vigor desde 07/12/2026. A página pública /parceiros/termo passa a mostrar estes termos.
-- ---------------------------------------------------------------------------
insert into public.termos_servico (versao, titulo, texto, vigente_desde) values (1, 'Termos de serviço do Programa Wise Partners', $termos$## Termos de serviço do Programa Wise Partners

Estes termos valem entre a Wise Makers e a empresa que participa do Programa Wise Partners (a Parceira), no Brasil ou em outro país. Eles substituem o contrato de parceria e o termo de adesão anteriores. A Parceira aceita estes termos no portal Wise Partners, tocando em "Aceito os termos de serviço". O aceite tem o mesmo valor de uma assinatura. Quem aceita declara que pode representar a Parceira.

## 1. O programa

O Programa Wise Partners é uma parceria de indicação e cooperação entre a Wise Makers, as empresas do grupo dela (hoje Tríade e Swallow) e empresas que atendem o mesmo público. A parceria funciona nos dois sentidos:

a) a Parceira apresenta clientes dela à Wise Makers e às empresas do grupo, e a Wise conduz a venda e a entrega;

b) a Wise Makers apresenta clientes dela à Parceira, e a Parceira conduz a venda e a entrega.

A Parceira também tem uma página na Comunidade Wise Partners, a vitrine de soluções do programa, e acesso ao portal, às regras, à capacitação e ao acompanhamento das indicações.

Entidades como associações, federações e universidades participam como parceiras institucionais: divulgam o programa e convidam as empresas que reúnem. Para elas valem estes termos, sem níveis e sem comissão, salvo combinação por escrito; as contrapartidas de cada lado são combinadas por escrito com a Wise.

## 2. Início da parceria

A parceria começa quando a Parceira aceita estes termos no portal. Nesse dia ela entra no nível Select, ou no nível combinado com a Wise, e o onboarding começa. A Wise Makers pode recusar ou encerrar a participação de empresas fora do perfil atendido ou que não sigam estes termos.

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

A comissão incide uma vez por cliente novo, não incide sobre renovações e é paga depois que o pagamento do cliente compensar. O diagnóstico gratuito e o Wise Hub não geram comissão. Os percentuais em vigor ficam publicados em Regras, no portal.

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

A Parceira começa no nível Select, salvo outro nível combinado com a Wise. Ela sobe para Premium quando um cliente dela, dentro do perfil, faz o diagnóstico com a Wise, e para Elite quando um cliente trazido por ela contrata uma empresa do grupo. Os benefícios de cada nível ficam em Regras, no portal. Descer de nível é uma decisão da Wise, conversada com a Parceira.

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

Estes termos seguem a lei brasileira e são escritos em português, que prevalece sobre qualquer tradução. Fica eleito o foro de Maringá, Paraná, inclusive para a Parceira de outro país.$termos$, date '2026-12-07');

-- O termo de adesão da página de cadastro passa a ser o mesmo texto (a função de cadastro serve o texto vigente)
update public.config_landing set termo_texto = (select texto from public.termos_servico where versao = 1), termo_versao = '2026-12-07'
 where id = 1;
