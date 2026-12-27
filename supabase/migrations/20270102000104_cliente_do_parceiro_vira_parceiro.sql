-- Migração 104 (27/12/2026): o cliente do parceiro também pode ser parceiro.
--
-- 1. Quem veio pela indicação de um parceiro (parceiro_origem_id) aceita os termos, faz a prova e vira Select como qualquer empresa. O aceite
--    muda o tipo da empresa de cliente para parceria comercial.
-- 2. A consultoria não muda: tarefas, plano, levantamento, equipe, minha empresa e a marca do parceiro de origem passam a depender de
--    parceiro_origem_id, e não do tipo da empresa. A indicação continua do parceiro que trouxe a empresa.
-- 3. acesso_comunidade diz ao portal quando mostrar "Tornar-se parceiro" (pode_ser_parceiro) e quando abrir as outras abas (parceiro_aberto).
-- 4. Encerrar a parceria de quem está em consultoria não fecha as contas da empresa.
-- 5. O nome no aceite e no certificado é o da pessoa que usa a conta, e não o da empresa. Ninguém indica a própria empresa.

create or replace function pg_temp.trocar(p_funcao text, p_de text, p_para text) returns void language plpgsql as $$
declare v oid; d text;
begin
  select oid into strict v from pg_proc where proname = p_funcao and pronamespace = 'public'::regnamespace;
  d := pg_get_functiondef(v);
  if position(p_de in d) = 0 then raise exception 'Trecho não encontrado em %: %', p_funcao, p_de; end if;
  execute replace(d, p_de, p_para);
end $$;

-- ---------- 1. Aceite ----------
select pg_temp.trocar('termos_aceitar',
  $a$  if p.tipo_parceria not in ('comercial', 'institucional') then$a$,
  $b$  -- Cliente de um parceiro: o aceite é a entrada dele no programa. Se algo falhar daqui em diante, o tipo volta junto
  if p.tipo_parceria = 'cliente' and p.parceiro_origem_id is not null and not p.demonstracao then
    update public.parceiros set tipo_parceria = 'comercial' where id = v_pid returning * into p;
  end if;
  if p.tipo_parceria not in ('comercial', 'institucional') then$b$);
select pg_temp.trocar('termos_do_parceiro',
  $a$v_participa := p.tipo_parceria in ('comercial', 'institucional') and$a$,
  $b$v_participa := (p.tipo_parceria in ('comercial', 'institucional') or p.parceiro_origem_id is not null) and$b$);
select pg_temp.trocar('caminho_select', $a$'aplica', p.tipo_parceria = 'comercial',$a$,
  $b$'aplica', p.tipo_parceria = 'comercial' or (p.tipo_parceria = 'cliente' and p.parceiro_origem_id is not null),$b$);

-- ---------- 2. A consultoria segue pela origem ----------
select pg_temp.trocar('acesso_comunidade', $a$'cliente_hub', p.tipo_parceria = 'cliente' and p.parceiro_origem_id is not null,$a$,
  $b$'cliente_hub', p.parceiro_origem_id is not null,
    'pode_ser_parceiro', p.parceiro_origem_id is not null and p.select_desde is null and p.data_encerramento is null,
    'parceiro_aberto', p.parceiro_origem_id is not null and p.tipo_parceria <> 'cliente' and p.select_desde is not null and p.data_encerramento is null,$b$);
select pg_temp.trocar('acesso_comunidade', $a$'jornada', p.tipo_parceria = 'cliente' and exists$a$,
  $b$'jornada', (p.tipo_parceria = 'cliente' or p.parceiro_origem_id is not null) and exists$b$);
select pg_temp.trocar('minha_empresa_area', $a$and p.tipo_parceria = 'cliente'$a$, $b$and (p.tipo_parceria = 'cliente' or p.parceiro_origem_id is not null)$b$);
select pg_temp.trocar('marca_atual', $a$case when p.tipo_parceria = 'cliente' then$a$, $b$case when p.tipo_parceria = 'cliente' or p.parceiro_origem_id is not null then$b$);
select pg_temp.trocar('empresas_area_cliente', $a$(p.tipo_parceria = 'cliente' or p.cliente_grupo)$a$,
  $b$(p.tipo_parceria = 'cliente' or p.cliente_grupo or p.parceiro_origem_id is not null)$b$);
-- Refazer o diagnóstico com a conta que já existe
select pg_temp.trocar('concluir_formulario_cliente', $a$where id = p_empresa and tipo_parceria = 'cliente'$a$,
  $b$where id = p_empresa and (tipo_parceria = 'cliente' or parceiro_origem_id is not null)$b$);
select pg_temp.trocar('formulario_v2_concluir', $a$where id = p_empresa and tipo_parceria = 'cliente'$a$,
  $b$where id = p_empresa and (tipo_parceria = 'cliente' or parceiro_origem_id is not null)$b$);

-- ---------- 3. Ver como ----------
select pg_temp.trocar('tipo_acesso', $a$when x.tipo_parceria = 'cliente' and x.parceiro_origem_id is not null and$a$, $b$when x.parceiro_origem_id is not null and$b$);
select pg_temp.trocar('contas_para_ver_como', $a$when x.tipo_parceria = 'cliente' and o.id is not null then 'Indicada por ' || o.nome_fantasia$a$,
  $b$when o.id is not null then 'Indicada por ' || o.nome_fantasia || case
             when x.tipo_parceria = 'cliente' then '' when x.select_desde is null then ', parceira Aspirante'
             else ', parceira ' || case x.nivel when 'A' then 'Elite' when 'B' then 'Premium' else 'Select' end end$b$);

-- ---------- 4. Fim da parceria sem fim da consultoria ----------
select pg_temp.trocar('encerrar_parceria', $a$where parceiro_id = f.parceiro_id and ativo;
  perform set_config('wise.bypass_perfil', 'off', true);$a$,
  $b$where parceiro_id = f.parceiro_id and ativo
     and not exists (select 1 from public.parceiros x where x.id = f.parceiro_id and x.parceiro_origem_id is not null);
  perform set_config('wise.bypass_perfil', 'off', true);$b$);

-- ---------- 5. Nome da pessoa e indicação da própria empresa ----------
select pg_temp.trocar('_dados_termo', $a$(select nullif(btrim(nome), '') from public.perfis where id = auth.uid())$a$,
  $b$(select public.pessoa_da_conta(f.nome, f.pessoa_nome, p.nome_fantasia) from public.perfis f where f.id = auth.uid())$b$);
select pg_temp.trocar('corrigir_teste', $a$values (v_perfil.id, v_perfil.parceiro_id, t.id, t.versao, v_perfil.nome, t.titulo)$a$,
  $b$values (v_perfil.id, v_perfil.parceiro_id, t.id, t.versao, coalesce(nullif(btrim(v_perfil.pessoa_nome), ''), v_perfil.nome), t.titulo)$b$);
select pg_temp.trocar('_registrar_indicacao_core', $a$  v_pessoal := coalesce($a$,
  $b$  if v_sentido = 'parceiro_para_grupo' and p_papel = 'parceiro' and v_cnpj is not null
     and exists (select 1 from public.parceiros x where x.id = p_parceiro and public.somente_digitos(x.cnpj) = v_cnpj) then
    raise exception 'Este é o CNPJ da sua própria empresa. Indique outra empresa.' using errcode = 'P0001';
  end if;

  v_pessoal := coalesce($b$);
