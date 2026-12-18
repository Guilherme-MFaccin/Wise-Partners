-- Editor dos textos do questionário (18/12/2026): o portal só muda texto.
-- O banco recusa mudança no que vem do Diagnóstico 360 (escala, ângulos, regra das frases e, nos pilares,
-- título, descrição e frases) e na estrutura (ids e tipos das etapas, ids e formatos de perguntas e campos, opções).

create or replace function public._questionario_esqueleto(c jsonb)
returns jsonb language sql immutable set search_path to 'public' as $$
  select jsonb_build_object(
    'escala', c->'escala', 'angulos', c->'angulos', 'regra_frases', c->'regra_frases',
    'etapas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e->'id', 'tipo', e->'tipo', 'pilar', e->'pilar',
        'fixo', case when e->>'tipo' = 'pilar' then jsonb_build_object('titulo', e->'titulo', 'descricao', e->'descricao', 'frases', e->'frases') end,
        'perguntas', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', p->'id', 'angulo', p->'angulo',
            'campos', coalesce((
              select jsonb_agg(jsonb_build_object('id', f->'id', 'formato', f->'formato', 'opcoes', f->'opcoes', 'se', f->'se') order by o3)
              from jsonb_array_elements(p->'campos') with ordinality as x3(f, o3)), '[]'::jsonb)
          ) order by o2)
          from jsonb_array_elements(e->'perguntas') with ordinality as x2(p, o2)), '[]'::jsonb)
      ) order by o1)
      from jsonb_array_elements(c->'etapas') with ordinality as x1(e, o1)), '[]'::jsonb)
  )
$$;

create or replace function public.questionario_salvar(p_versao text, p_config jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare v_atual jsonb;
begin
  if not public.is_parcerias() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if jsonb_typeof(p_config->'etapas') <> 'array' or jsonb_typeof(p_config->'angulos') <> 'array' then
    raise exception 'Configuração inválida: faltam etapas ou ângulos.' using errcode = 'P0001';
  end if;
  if p_config::text ~ '[–—]' then raise exception 'Tire os travessões do texto.' using errcode = 'P0001'; end if;
  select config into v_atual from public.questionarios where versao = p_versao for update;
  if not found then raise exception 'Versão não encontrada.' using errcode = 'P0001'; end if;
  if public._questionario_esqueleto(v_atual) is distinct from public._questionario_esqueleto(p_config) then
    raise exception 'Só os textos podem mudar por aqui. Pilares, frases, escala e a estrutura das perguntas ficam como estão.' using errcode = 'P0001';
  end if;
  update public.questionarios set config = p_config, atualizado_em = now(), atualizado_por = auth.uid() where versao = p_versao;
  return jsonb_build_object('versao', p_versao, 'atualizado_em', now());
end $function$;

revoke all on function public._questionario_esqueleto(jsonb) from public, anon;
