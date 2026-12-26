-- Migração 101 (26/12/2026): todo cliente da Wise entra no programa de parceiros.
--
-- 1. A empresa com cliente_grupo passa a ser parceira comercial no nível Aspirante: vê o mesmo portal do parceiro, contrata serviços da
--    Comunidade desde o primeiro dia e só indica depois dos termos e da prova. cliente_grupo diz quem já contratou o grupo e quem não.
--    A empresa que veio pelo link de um parceiro (parceiro_origem_id) continua com a área do cliente do parceiro.
-- 2. O link de afiliado sai só com a prova, também para quem é cliente.
-- 3. Contratações: a tela de quem compra. Os avisos do pedido levam para ela.
-- 4. O cliente que ainda não aceitou os termos não é prospecção: fica fora dos números do funil de entrada.

-- ---------- 1. Cliente da Wise = parceiro Aspirante ----------
create or replace function public.trg_cliente_vira_parceiro() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.cliente_grupo and new.tipo_parceria = 'cliente' and new.parceiro_origem_id is null then
    new.tipo_parceria := 'comercial';
  end if;
  return new;
end $$;
-- O nome vem antes de t_parceiros_antes na ordem alfabética: o nível de entrada já é calculado com o tipo certo
drop trigger if exists t_cliente_vira_parceiro on public.parceiros;
create trigger t_cliente_vira_parceiro before insert or update on public.parceiros
  for each row execute function public.trg_cliente_vira_parceiro();

update public.parceiros set tipo_parceria = 'comercial'
 where cliente_grupo and tipo_parceria = 'cliente' and parceiro_origem_id is null;

-- ---------- 2. O link sai com a prova ----------
create or replace function public.garantir_link_cliente(p_parceiro uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_parcerias() or p_parceiro = public.parceiro_atual()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if not public.parceiro_assinado(p_parceiro) then
    raise exception 'O link é de empresas que já aceitaram os termos da parceria.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.parceiros where id = p_parceiro and tipo_parceria = 'comercial' and select_desde is null) then
    raise exception 'O link de afiliado é liberado no nível Select: passe na prova do curso Como vender a Wise Makers.' using errcode = 'P0001';
  end if;
  return public._criar_link_cliente(p_parceiro);
end $$;

-- Os links criados na regra antiga esperam a prova. O endereço é guardado e volta a funcionar no Select; quem já trouxe cadastro não muda
update public.links_cliente l set liberado_sem_contrato = false
  from public.parceiros p
 where p.id = l.parceiro_id and p.cliente_grupo and p.select_desde is null and l.liberado_sem_contrato
   and not exists (select 1 from public.cadastros_cliente c where c.parceiro_id = p.id);

create or replace function public.trg_aprovar_exige_termo() returns trigger
language plpgsql as $$
begin
  -- O cliente do grupo aceita os termos dentro do portal, como qualquer Aspirante
  if new.status = 'aprovado' and old.status is distinct from 'aprovado' and new.termo_versao is null
     and not exists (select 1 from public.parceiros p where p.id = new.parceiro_id and (p.tipo_parceria = 'cliente' or p.cliente_grupo)) then
    raise exception 'Esta empresa não aceitou o termo de adesão no cadastro. Adicione como cliente do grupo ou como empresa da comunidade.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ---------- Ajustes pontuais em funções grandes ----------
-- Troca um trecho exato de uma função e falha se o trecho não estiver lá, para a migração nunca passar sem efeito
create or replace function pg_temp.trocar(p_funcao text, p_de text, p_para text) returns void language plpgsql as $$
declare v oid; d text;
begin
  select oid into strict v from pg_proc where proname = p_funcao and pronamespace = 'public'::regnamespace;
  d := pg_get_functiondef(v);
  if position(p_de in d) = 0 then raise exception 'Trecho não encontrado em %: %', p_funcao, p_de; end if;
  execute replace(d, p_de, p_para);
end $$;

select pg_temp.trocar('contas_para_ver_como',
  $a$when x.tipo_parceria = 'cliente' and x.cliente_grupo then 'Cliente do Grupo Tríade'$a$,
  $b$when x.cliente_grupo and x.select_desde is null then 'Aspirante, cliente da Wise'
           when x.cliente_grupo then case x.nivel when 'A' then 'Elite' when 'B' then 'Premium' else 'Select' end || ', cliente da Wise'$b$);
select pg_temp.trocar('_pagina', $a$case when p.tipo_parceria = 'cliente'$a$,
  $b$case when p.tipo_parceria = 'cliente' or (p.cliente_grupo and not exists (select 1 from cat))$b$);
select pg_temp.trocar('resumo_comunidade', $a$p.tipo_parceria = 'cliente' or p.data_assinatura$a$, $b$p.tipo_parceria = 'cliente' or p.cliente_grupo or p.data_assinatura$b$);
select pg_temp.trocar('desfazer_membro_comunidade', $a$tipo_parceria = 'cliente' and origem$a$, $b$(tipo_parceria = 'cliente' or cliente_grupo) and data_assinatura is null and origem$b$);
select pg_temp.trocar('empresas_area_cliente', $a$and p.tipo_parceria = 'cliente'$a$, $b$and (p.tipo_parceria = 'cliente' or p.cliente_grupo)$b$);
select pg_temp.trocar('decidir_vinculo_cliente',
  $a$'As condições especiais do Catálogo de parceiros e o seu link de indicação estão liberados.', '/parceiro/catalogo'$a$,
  $b$'As condições especiais da Comunidade estão liberadas e a sua empresa entrou no programa de parceiros. Para indicar, aceite os termos e passe na prova.', '/parceiro/catalogo'$b$);

-- ---------- 3. Contratações ----------
select pg_temp.trocar('trg_pedido_rfp_depois',
  $a$'O seu pedido de RFP mudou de etapa. Veja os fornecedores e o próximo passo no portal.', '/parceiro/rfp'$a$,
  $b$'A contratação mudou de etapa. Veja as empresas que estão concorrendo e o próximo passo no portal.', '/parceiro/contratacoes/' || new.id$b$);
-- A empresa que concorre leva à página dela na Comunidade, quando tem uma
select pg_temp.trocar('rfp_do_portal', $a$'logo_caminho', pa.logo_caminho, 'site', pa.site)$a$,
  $b$'logo_caminho', pa.logo_caminho, 'site', pa.site, 'pagina', case when public.na_comunidade(pa) then pa.id end)$b$);
update public.notificacoes set link = '/parceiro/contratacoes' where tipo = 'rfp_etapa' and link = '/parceiro/rfp';

-- A aba Pedidos saiu da Comunidade; o contato de quem pediu fica em Empresa, Pedidos recebidos
do $$
declare r record;
begin
  for r in select oid, pg_get_functiondef(oid) d from pg_proc
            where pronamespace = 'public'::regnamespace and prokind = 'f' and prosrc ~ 'estão em (Comunidade|Catálogo), Pedidos' loop
    execute replace(replace(r.d, 'estão em Comunidade, Pedidos', 'estão em Empresa, Pedidos recebidos'), 'estão em Catálogo, Pedidos', 'estão em Empresa, Pedidos recebidos');
  end loop;
end $$;

-- ---------- 4. Funil de entrada sem os clientes que ainda não aceitaram ----------
select pg_temp.trocar('resultados_painel', $a$and p.etapa in ('reuniao_agendada', 'reuniao_realizada', 'qualificacao')$a$,
  $b$and p.etapa in ('reuniao_agendada', 'reuniao_realizada', 'qualificacao') and not (p.cliente_grupo and p.data_assinatura is null)$b$);
select pg_temp.trocar('funil_reverso', $a$where p.etapa = e.codigo and p.data_assinatura is null$a$,
  $b$where p.etapa = e.codigo and p.data_assinatura is null and not p.cliente_grupo$b$);
select pg_temp.trocar('_indicadores_valores', $a$where tipo_parceria = 'comercial' and etapa <> 'sem_contato'$a$,
  $b$where tipo_parceria = 'comercial' and etapa <> 'sem_contato' and not (cliente_grupo and data_assinatura is null)$b$);

-- ---------- 5. Quem atende na Wise ----------
-- O cliente do grupo tem consultor, e nem sempre um gerente de parcerias: na falta do gerente, quem atende é o consultor
create or replace function public._contato_wise(p_parceiro uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nome', f.nome, 'email', f.email, 'telefone', nullif(public.somente_digitos(f.telefone), ''), 'foto', f.foto_caminho)
    from public.parceiros p join public.perfis f on f.id in (p.responsavel_id, p.consultor_cliente_id) and f.ativo
   where p.id = p_parceiro
   order by (f.id = p.responsavel_id) desc nulls last
   limit 1
$$;
