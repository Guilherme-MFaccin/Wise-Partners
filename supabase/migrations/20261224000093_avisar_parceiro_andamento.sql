-- Migração 93: o parceiro é avisado quando a indicação dele anda e quando a comissão dele muda.
-- Até aqui, só a Wise recebia esses avisos: o parceiro precisava entrar no portal e procurar.
-- O aviso sai uma vez por etapa e por indicação (mover o cartão para trás e para a frente não repete).
-- Quem se cadastrou pelo link e não autorizou mostrar o andamento ao parceiro continua sem aviso.

create or replace function public.trg_indicacao_avisar_parceiro()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_cliente text;
  v_empresa text;
  v_titulo text;
  v_texto text;
begin
  if new.sentido <> 'parceiro_para_grupo' or new.etapa is not distinct from old.etapa then return null; end if;
  if new.cadastro_id is not null
     and exists (select 1 from public.cadastros_cliente c where c.id = new.cadastro_id and not coalesce(c.autoriza_parceiro, false)) then
    return null;
  end if;
  if exists (select 1 from public.notificacoes n
              where n.tipo = 'indicacao_andamento' and n.dados->>'indicacao_id' = new.id::text and n.dados->>'etapa' = new.etapa) then
    return null;
  end if;
  select razao_social into v_cliente from public.clientes where id = new.cliente_id;
  select nome into v_empresa from public.empresas_grupo where id = new.empresa_grupo_id;
  v_cliente := coalesce(v_cliente, 'O cliente que você indicou');
  v_empresa := coalesce(v_empresa, 'Wise Makers');

  case new.etapa
    when 'em_contato' then v_titulo := 'Já falamos com o seu cliente'; v_texto := format('A %s começou a conversar com %s.', v_empresa, v_cliente);
    when 'reuniao' then
      v_titulo := 'Reunião com o seu cliente';
      v_texto := case when new.data_reuniao is not null then format('%s tem reunião com a %s em %s.', v_cliente, v_empresa, to_char(new.data_reuniao, 'DD/MM/YYYY'))
                      else format('%s está na etapa de reunião com a %s.', v_cliente, v_empresa) end;
    when 'dados' then v_titulo := 'Diagnóstico em andamento'; v_texto := format('%s está reunindo os dados para o diagnóstico.', v_cliente);
    when 'plano' then v_titulo := 'Plano de ação em preparação'; v_texto := format('A %s está montando o plano de ação de %s.', v_empresa, v_cliente);
    when 'proposta' then v_titulo := 'Proposta na mesa'; v_texto := format('%s está avaliando a proposta da %s.', v_cliente, v_empresa);
    when 'negociacao' then v_titulo := 'Em negociação'; v_texto := format('%s e a %s estão acertando os detalhes.', v_cliente, v_empresa);
    when 'fechada' then v_titulo := 'Negócio fechado'; v_texto := format('%s fechou com a %s. Acompanhe a sua comissão em Minhas indicações.', v_cliente, v_empresa);
    when 'nutricao' then v_titulo := 'Conversa em pausa'; v_texto := format('%s pediu para retomar mais para a frente. A %s volta a falar com a empresa.', v_cliente, v_empresa);
    when 'perdida' then v_titulo := 'Indicação encerrada'; v_texto := format('Desta vez %s não seguiu com a %s.', v_cliente, v_empresa);
    else return null;
  end case;
  perform public.notificar_parceiro(new.parceiro_id, 'indicacao_andamento', v_titulo, v_texto, '/parceiro/indicacoes',
    jsonb_build_object('indicacao_id', new.id, 'etapa', new.etapa));
  return null;
end $$;

drop trigger if exists t_indicacao_avisar_parceiro on public.indicacoes;
-- Sem "of etapa": marcar a data da reunião muda a etapa dentro de outro gatilho, e com a lista de colunas o aviso não sairia
create trigger t_indicacao_avisar_parceiro after update on public.indicacoes
  for each row execute function public.trg_indicacao_avisar_parceiro();

create or replace function public.trg_comissao_avisar_parceiro()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_cliente text;
  v_valor text;
begin
  if new.beneficiario <> 'parceiro' or new.estado is not distinct from old.estado or new.estado not in ('a_pagar', 'paga') then return null; end if;
  if exists (select 1 from public.notificacoes n
              where n.tipo = 'comissao_parceiro' and n.dados->>'comissao_id' = new.id::text and n.dados->>'estado' = new.estado) then
    return null;
  end if;
  select c.razao_social into v_cliente from public.indicacoes i join public.clientes c on c.id = i.cliente_id where i.id = new.indicacao_id;
  v_valor := case when new.valor is not null then ' de R$ ' || translate(to_char(new.valor, 'FM999,999,990.00'), ',.', '.,') else '' end;
  perform public.notificar_parceiro(new.parceiro_id, 'comissao_parceiro',
    case new.estado when 'a_pagar' then 'Comissão liberada' else 'Comissão paga' end,
    case new.estado
      when 'a_pagar' then format('A sua comissão%s pela indicação de %s foi liberada. Envie a nota fiscal (ou a fatura, fora do Brasil) para receber.', v_valor, coalesce(v_cliente, 'um cliente'))
      else format('A sua comissão%s pela indicação de %s foi paga.', v_valor, coalesce(v_cliente, 'um cliente')) end,
    '/parceiro/indicacoes', jsonb_build_object('comissao_id', new.id, 'estado', new.estado));
  return null;
end $$;

drop trigger if exists t_comissao_avisar_parceiro on public.comissoes;
create trigger t_comissao_avisar_parceiro after update on public.comissoes
  for each row execute function public.trg_comissao_avisar_parceiro();

-- Duas telas abertas ao mesmo tempo pediam o primeiro link juntas e uma delas mostrava erro
create or replace function public._criar_link_cliente(p_parceiro uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  select coalesce(apelido, codigo) into v from public.links_cliente where parceiro_id = p_parceiro;
  if v is null then
    loop
      v := lower(translate(substr(public.gerar_token_rfp(), 1, 10), '-_', 'xz'));
      exit when not exists (select 1 from public.links_cliente where codigo = v or apelido = v);
    end loop;
    insert into public.links_cliente (parceiro_id, codigo) values (p_parceiro, v) on conflict (parceiro_id) do nothing;
    select coalesce(apelido, codigo) into v from public.links_cliente where parceiro_id = p_parceiro;
  end if;
  return v;
end $$;

revoke all on function public.trg_indicacao_avisar_parceiro(), public.trg_comissao_avisar_parceiro() from public, anon, authenticated;
