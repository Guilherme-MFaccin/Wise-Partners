-- E-mail já cadastrado no formulário guiado (18/12/2026). Antes, quem terminava o formulário com um e-mail que já tinha
-- conta no portal concluía mesmo assim: a empresa era criada, o plano gerado, e a pessoa ia para a conta que já existia
-- (às vezes de outro tipo, como a de um administrador), sem senha nem resultado. Agora:
--
-- 1. situacao_email_cliente: "nova" (ninguém usa), "cliente" (conta ativa de cliente de parceiro: entra com a senha e o
--    diagnóstico novo vai para a empresa dessa conta) ou "outra" (qualquer outra conta, inclusive a de login sem perfil:
--    precisa de outro e-mail).
-- 2. formulario_cliente_trocar_email: troca o e-mail de um cadastro ainda não concluído.
-- 3. concluir_formulario_cliente ganha p_empresa: a empresa da conta que já existe, conferida pela senha na função.

create or replace function public.situacao_email_cliente(p_email text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); p public.perfis;
begin
  select * into p from public.perfis where lower(email) = v_email limit 1;
  if found then
    if p.ativo and public.tipo_acesso(p) = 'cliente_parceiro' then
      return jsonb_build_object('situacao', 'cliente', 'empresa_id', p.parceiro_id);
    end if;
    return jsonb_build_object('situacao', 'outra');
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    return jsonb_build_object('situacao', 'outra');
  end if;
  return jsonb_build_object('situacao', 'nova');
end $$;
revoke execute on function public.situacao_email_cliente(text) from public, anon, authenticated;
grant execute on function public.situacao_email_cliente(text) to service_role;

create or replace function public.formulario_cliente_trocar_email(p_id uuid, p_chave text, p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_email text := lower(btrim(coalesce(p_email, '')));
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  if c.formulario_concluido_em is not null then
    raise exception 'Este formulário já foi concluído.' using errcode = 'P0001';
  end if;
  if length(v_email) > 160 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Confira o e-mail.' using errcode = 'P0001';
  end if;
  update public.cadastros_cliente set email = v_email, atualizado_em = now() where id = c.id;
  return public.situacao_email_cliente(v_email) || jsonb_build_object('email', v_email);
end $$;
revoke execute on function public.formulario_cliente_trocar_email(uuid, text, text) from public, anon, authenticated;
grant execute on function public.formulario_cliente_trocar_email(uuid, text, text) to service_role;

drop function if exists public.concluir_formulario_cliente(uuid, text);
create or replace function public.concluir_formulario_cliente(p_id uuid, p_chave text, p_empresa uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.cadastros_cliente; v_emp uuid; v_res jsonb; v_cnpj text;
begin
  c := public._cadastro_por_chave(p_id, p_chave);
  v_cnpj := coalesce(nullif(c.cnpj, ''), nullif(public.somente_digitos(c.formulario #>> '{geral,cnpj}'), ''));
  if v_cnpj is not null and length(v_cnpj) <> 14 then v_cnpj := null; end if;
  if c.empresa_id is not null then
    return jsonb_build_object('empresa_id', c.empresa_id, 'email', c.email, 'nome', c.nome, 'ja_existia', true);
  end if;
  if coalesce(c.formulario->'matriz', '{}'::jsonb) = '{}'::jsonb then
    raise exception 'Responda a matriz de governança antes de concluir.' using errcode = 'P0001';
  end if;
  if p_empresa is not null then
    -- Conta de cliente que já existe: o diagnóstico novo vai para a empresa dela
    select id into v_emp from public.parceiros where id = p_empresa and tipo_parceria = 'cliente';
    if v_emp is null then raise exception 'Empresa da conta não encontrada.' using errcode = 'P0001'; end if;
  else
    if v_cnpj is not null then
      select id into v_emp from public.parceiros where public.somente_digitos(cnpj) = v_cnpj limit 1;
    end if;
    if v_emp is null then
      insert into public.parceiros (nome_fantasia, cnpj, tipo_parceria, origem, etapa, parceiro_origem_id)
      values (coalesce(nullif(btrim(c.formulario #>> '{geral,empresa}'), ''), c.empresa), v_cnpj, 'cliente', 'hub', 'qualificacao', c.parceiro_id)
      returning id into v_emp;
    else
      update public.parceiros set parceiro_origem_id = coalesce(parceiro_origem_id, c.parceiro_id) where id = v_emp and tipo_parceria = 'cliente';
    end if;
  end if;
  begin
    v_res := public.resultado_matriz_5x5(c.formulario->'matriz');
  exception when others then v_res := null;
  end;
  update public.cadastros_cliente
     set empresa_id = v_emp, formulario_concluido_em = now(), status = 'conta_criada', cnpj = coalesce(v_cnpj, cnpj),
         diagnostico_respostas = c.formulario->'matriz', diagnostico_resultado = v_res, diagnostico_em = now(), atualizado_em = now()
   where id = c.id;
  perform public.notificar_parceiro(c.parceiro_id, 'cliente_link', 'Cliente com plano de ação no portal',
    format('%s concluiu o formulário e recebeu o plano de ação de 3 meses no portal.', c.empresa), '/parceiro/indicar');
  return jsonb_build_object('empresa_id', v_emp, 'email', c.email, 'nome', c.nome, 'ja_existia', false);
end $$;
revoke execute on function public.concluir_formulario_cliente(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.concluir_formulario_cliente(uuid, text, uuid) to service_role;
