-- Tipos de acesso mais simples (28/11/2026, respostas A1 e A2 do formulário de simplificação).
-- Time interno: dois papéis, Gestão (admin) e Time do grupo (consultor), e duas marcações, Diretor e Financeiro.
-- Os papéis antigos continuam aceitos pelo banco (parcerias, comercial, financeiro), mas as pessoas passam para os novos:
-- gerente de parcerias vira Gestão; comercial vira Time do grupo; financeiro vira Time do grupo com a marcação Financeiro.
-- Empresas: duas áreas, Parceiro (o nível muda benefícios, não o menu) e Empresa da comunidade (cliente do grupo é um selo).

-- ---------------------------------------------------------------------------
-- 1. Marcação Financeiro
-- ---------------------------------------------------------------------------
alter table public.perfis add column if not exists is_financeiro boolean not null default false;
alter table public.convites add column if not exists is_financeiro boolean not null default false;

create or replace function public.is_financeiro() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select papel = 'financeiro' or is_financeiro from public.perfis where id = auth.uid() and ativo), false)
$$;

-- Só administrador muda papel, vínculo e marcações
create or replace function public.trg_perfis_protege() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() or current_setting('wise.bypass_perfil', true) = 'on' then
    return new;
  end if;
  if (new.papel, new.empresa_grupo_id, new.parceiro_id, new.is_diretor, new.is_financeiro, new.is_responsavel_parceiro, new.ativo, new.email)
     is distinct from (old.papel, old.empresa_grupo_id, old.parceiro_id, old.is_diretor, old.is_financeiro, old.is_responsavel_parceiro, old.ativo, old.email) then
    raise exception 'Somente administradores alteram papel e acesso.' using errcode = '42501';
  end if;
  return new;
end $$;

-- O convite leva a marcação para o perfil
create or replace function public.trg_novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.convites;
begin
  select * into c from public.convites where lower(email) = lower(new.email);
  if c.email is not null then
    insert into public.perfis (id, nome, email, papel, empresa_grupo_id, parceiro_id, is_diretor, is_financeiro, is_responsavel_parceiro)
    values (new.id, coalesce(c.nome, split_part(new.email, '@', 1)), lower(new.email), c.papel, c.empresa_grupo_id,
            c.parceiro_id, c.is_diretor, c.is_financeiro, c.is_responsavel_parceiro)
    on conflict (id) do nothing;
    delete from public.convites where email = c.email;
  end if;
  return new;
end $$;

drop trigger if exists t_hist on public.perfis;
create trigger t_hist after insert or update on public.perfis
for each row execute function public.trg_historico('email', 'papel', 'ativo', 'is_diretor', 'is_financeiro', 'is_responsavel_parceiro', 'parceiro_id');

-- Aviso de comissão a pagar: quem tem a marcação Financeiro (ou o papel antigo)
create or replace function public.sincronizar_comissoes(p_indicacao uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  i public.indicacoes;
  p public.parceiros;
  e public.empresas_grupo;
  ins public.parceiros_instrumento;
  r public.comissoes;
  v_estado text;
  v_fin record;
  v_email_fin text;
  v_sem_comissao boolean;
  v_base numeric;
  v_comp date;
begin
  select * into i from public.indicacoes where id = p_indicacao;
  select * into p from public.parceiros where id = i.parceiro_id;
  select * into e from public.empresas_grupo where id = i.empresa_grupo_id;

  -- Instituição pública: sem comissão em nenhuma direção. Cliente existente: sem comissão, salvo exceção.
  v_sem_comissao := (p.tipo_parceria = 'institucional' and p.natureza_juridica = 'publica')
                    or (i.cliente_existente and coalesce(btrim(i.excecao_duplicidade), '') = '');

  if not exists (select 1 from public.comissoes where indicacao_id = i.id) then
    if v_sem_comissao then return; end if;
    if i.sentido = 'parceiro_para_grupo' and e.codigo = 'wise' then
      -- Wise (proposta comercial de 26/11/2026): a primeira venda costuma ser pontual (mês 1, ou mês 1 e mês 2)
      insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, percentual, base_descricao, parcela)
      values (i.id, i.parceiro_id, 'parceiro', e.pct_parceiro_pontual, e.base_calculo_pontual, 'pontual');
      insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, responsavel_perfil_id, percentual, base_descricao, parcela)
      values (i.id, i.parceiro_id, 'responsavel', p.responsavel_id, e.pct_responsavel_pontual, e.base_calculo_pontual, 'pontual');
    elsif i.sentido = 'parceiro_para_grupo' then
      insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, percentual, base_descricao)
      values (i.id, i.parceiro_id, 'parceiro', e.pct_parceiro, e.base_calculo);
      insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, responsavel_perfil_id, percentual, base_descricao)
      values (i.id, i.parceiro_id, 'responsavel', p.responsavel_id, e.pct_responsavel, e.base_calculo);
    else
      select * into ins from public.parceiros_instrumento where parceiro_id = i.parceiro_id;
      insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, percentual, base_descricao, observacao)
      values (i.id, i.parceiro_id, 'grupo', ins.comissao_pct,
              coalesce(ins.comissao_base, 'Conforme instrumento do parceiro'),
              case when ins.programa_proprio then 'Instrumento: ' || coalesce(ins.instrumento_nome, 'programa do parceiro') end);
    end if;
  end if;

  -- Wise: o contrato contínuo (plano mensal a partir do 3º mês) abre a sua parcela quando a primeira mensalidade é informada
  if not v_sem_comissao and i.sentido = 'parceiro_para_grupo' and e.codigo = 'wise' and i.valor_base is not null
     and not exists (select 1 from public.comissoes where indicacao_id = i.id and parcela = 'continuo') then
    insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, percentual, base_descricao, parcela)
    values (i.id, i.parceiro_id, 'parceiro', e.pct_parceiro, e.base_calculo, 'continuo');
    insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, responsavel_perfil_id, percentual, base_descricao, parcela)
    values (i.id, i.parceiro_id, 'responsavel', p.responsavel_id, e.pct_responsavel, e.base_calculo, 'continuo');
  end if;

  for r in select * from public.comissoes where indicacao_id = i.id and estado not in ('paga', 'nf_recebida') loop
    -- Cada parcela tem a sua base e a sua compensação: pontual (meses 1 e 2) ou mensalidade (contínuo e demais empresas)
    v_base := case when r.parcela = 'pontual' then i.valor_pontual else i.valor_base end;
    v_comp := case when r.parcela = 'pontual' then i.data_compensacao_pontual else i.data_compensacao end;
    if i.etapa = 'perdida' then
      v_estado := 'cancelada';
    elsif i.etapa = 'fechada' and v_base is not null then
      v_estado := case when v_comp is not null then 'a_pagar' else 'aguardando_compensacao' end;
    elsif i.etapa = 'fechada' and r.parcela = 'pontual' and i.valor_base is not null then
      v_estado := 'cancelada';  -- fechou direto o contrato contínuo, sem venda pontual
    else
      v_estado := 'aguardando_fechamento';
    end if;
    -- "a pagar" já registrado não volta atrás por edição da indicação
    if r.estado = 'a_pagar' and v_estado <> 'cancelada' then v_estado := 'a_pagar'; end if;

    update public.comissoes
       set base_valor = v_base,
           valor = case when v_base is not null and r.percentual is not null
                        then round(v_base * r.percentual / 100, 2) end,
           estado = v_estado,
           a_pagar_em = case when v_estado = 'a_pagar' then coalesce(r.a_pagar_em, now()) else r.a_pagar_em end
     where id = r.id;

    if v_estado = 'a_pagar' and r.estado <> 'a_pagar' and r.beneficiario in ('parceiro', 'responsavel') then
      for v_fin in select id from public.perfis where (papel = 'financeiro' or is_financeiro) and ativo loop
        perform public.notificar(v_fin.id, 'comissao_a_pagar', 'Comissão a pagar',
          format('%s: comissão de %s sobre o cliente indicado para %s%s.', p.nome_fantasia,
                 case r.beneficiario when 'parceiro' then 'parceiro' else 'responsável pela parceria' end, e.nome, case r.parcela when 'pontual' then ' (venda pontual)' when 'continuo' then ' (contrato contínuo)' else '' end),
          '/app/comissoes', jsonb_build_object('comissao_id', r.id), true);
      end loop;
      v_email_fin := public.config('email_financeiro') #>> '{}';
      if coalesce(v_email_fin, '') <> '' and not exists (select 1 from public.perfis where (papel = 'financeiro' or is_financeiro) and ativo and lower(email) = lower(v_email_fin)) then
        insert into public.notificacoes (email_destino, tipo, titulo, mensagem, link, dados)
        values (v_email_fin, 'comissao_a_pagar', 'Comissão a pagar',
                format('%s: comissão de %s sobre o cliente indicado para %s%s.', p.nome_fantasia,
                       case r.beneficiario when 'parceiro' then 'parceiro' else 'responsável pela parceria' end, e.nome, case r.parcela when 'pontual' then ' (venda pontual)' when 'continuo' then ' (contrato contínuo)' else '' end),
                '/app/comissoes', jsonb_build_object('comissao_id', r.id));
      end if;
    end if;
  end loop;
end $$;
revoke execute on function public.sincronizar_comissoes(uuid) from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- 2. Pessoas nos papéis novos
-- ---------------------------------------------------------------------------
update public.perfis set papel = 'admin' where papel = 'parcerias';
update public.perfis set papel = 'consultor' where papel = 'comercial';
update public.perfis set papel = 'consultor', is_financeiro = true where papel = 'financeiro';
update public.convites set papel = 'admin' where papel = 'parcerias';
update public.convites set papel = 'consultor' where papel = 'comercial';
update public.convites set papel = 'consultor', is_financeiro = true where papel = 'financeiro';

-- ---------------------------------------------------------------------------
-- 3. Tipos de acesso do Ver como: Gestão, Time do grupo, Financeiro, Parceiro e Empresa da comunidade
-- ---------------------------------------------------------------------------
create or replace function public.tipo_acesso(p public.perfis) returns text
language sql stable security definer set search_path = public as $$
  select case
    when p.papel in ('admin', 'parcerias') then 'gestao'
    when p.papel = 'financeiro' or p.is_financeiro then 'financeiro'
    when p.papel <> 'parceiro' then 'time'
    when x.tipo_parceria = 'cliente' then 'empresa'
    else 'parceiro' end
  from (select 1) _ left join public.parceiros x on x.id = p.parceiro_id
$$;
revoke execute on function public.tipo_acesso(public.perfis) from public, anon;

-- Detalhe de cada conta: o nível do parceiro (ou "em entrada") e o selo de cliente do grupo
drop function if exists public.contas_para_ver_como();
create function public.contas_para_ver_como()
returns table (perfil_id uuid, nome text, email text, papel text, responsavel boolean, ativo boolean, parceiro_id uuid, empresa text,
               tipo text, detalhe text, ultimo_acesso timestamptz, ultima_visualizacao timestamptz, demonstracao boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.email, p.papel, p.is_responsavel_parceiro, p.ativo, p.parceiro_id, x.nome_fantasia,
         public.tipo_acesso(p),
         case
           when x.tipo_parceria = 'cliente' and x.cliente_grupo then 'Cliente do Grupo Tríade'
           when x.tipo_parceria = 'cliente' then null
           when p.papel = 'parceiro' and x.data_assinatura is null then 'Em entrada'
           when p.papel = 'parceiro' then case x.nivel when 'A' then 'Elite' when 'B' then 'Premium' else 'Select' end
         end,
         u.last_sign_in_at,
         (select max(h.created_at) from public.historico h where h.tabela = 'perfis' and h.registro_id = p.id and h.campo = 'ver como'),
         p.demonstracao
    from public.perfis p
    left join public.parceiros x on x.id = p.parceiro_id
    left join auth.users u on u.id = p.id
   where public.is_parcerias() and p.papel not in ('admin', 'parcerias')
   order by public.tipo_acesso(p), p.demonstracao, x.nome_fantasia nulls first, p.nome
$$;
revoke execute on function public.contas_para_ver_como() from public, anon;
grant execute on function public.contas_para_ver_como() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Regras automáticas mais leves (respostas G8, G9, G10, R3 e X1)
-- ---------------------------------------------------------------------------
-- Avisos de regras que saíram deixam de ser criados: revisão trimestral com observação e proposta de rebaixamento (o nível só
-- sobe sozinho; descer é decisão da Gestão), régua de atendimento, pesquisa de satisfação, premiação, cruzamento, suspensão
-- automática da Base Ativa, marcos do plano de 90 dias e cliques na Prateleira.
-- E-mail só para o que pede uma ação de quem recebe; o resto fica no sino.
create or replace function public.trg_notificacao_simplificada() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo in ('proposta_rebaixamento', 'nivel_observacao', 'regua_atrasada', 'pesquisa_satisfacao', 'premiacao', 'cruzamento',
                  'base_ativa_suspensa', 'marco_onboarding', 'rfp_clique') then
    return null;
  end if;
  if new.tipo in ('comunicado', 'parceiro_ativado', 'nivel_subida', 'nivel_subiu', 'certificado_emitido', 'membro_confirmado',
                  'membro_nao_confirmado', 'indicacao_atualizada', 'aprovacao_registrada', 'proposta_ficha_aprovada',
                  'indicacao_link_recebida', 'membro_comunidade', 'indicacao_duplicada', 'nutricao_fim') then
    new.enviar_email := false;
  end if;
  return new;
end $$;
drop trigger if exists t_notificacao_simplificada on public.notificacoes;
create trigger t_notificacao_simplificada before insert on public.notificacoes
for each row execute function public.trg_notificacao_simplificada();
