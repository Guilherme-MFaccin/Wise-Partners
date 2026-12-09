-- Contas de demonstração, passo 4: links da página do cliente para as contas de demonstração (pedido do patrocinador em 09/12/2026, para ver a página).
-- Só parceiros marcados como demonstração; quem não tem contrato fica com o link liberado sem contrato.
-- Rodar como sistema. Pode rodar de novo.
begin;
do $$
declare r record; v text;
begin
  for r in select p.id from public.parceiros p
            where p.demonstracao and not exists (select 1 from public.links_cliente l where l.parceiro_id = p.id) loop
    loop
      v := lower(translate(substr(public.gerar_token_rfp(), 1, 10), '-_', 'xz'));
      exit when not exists (select 1 from public.links_cliente where codigo = v);
    end loop;
    insert into public.links_cliente (parceiro_id, codigo) values (r.id, v);
  end loop;
end $$;
update public.links_cliente l set liberado_sem_contrato = true, ativo = true
  from public.parceiros p
 where p.id = l.parceiro_id and p.demonstracao and (not l.liberado_sem_contrato or not l.ativo);
commit;
select json_agg(x) from (select p.nome_fantasia, l.codigo, l.ativo, l.liberado_sem_contrato
  from public.parceiros p join public.links_cliente l on l.parceiro_id = p.id where p.demonstracao order by 1) x;
