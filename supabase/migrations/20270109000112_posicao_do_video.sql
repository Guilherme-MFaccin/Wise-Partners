-- Migração 112 (31/12/2026): a aula continua do minuto em que a pessoa parou.
--
-- O Início da empresa abre com a tarefa que está em Fazendo e o vídeo dela. Para o vídeo voltar ao ponto certo, o portal guarda a posição de
-- cada pessoa em cada conteúdo. Guardar a posição não mexe em concluído nem em favorito.

alter table public.formacao_progresso
  add column if not exists segundos integer check (segundos >= 0),
  add column if not exists duracao_seg integer check (duracao_seg > 0),
  add column if not exists assistido_em timestamptz;
comment on column public.formacao_progresso.segundos is 'Em que segundo do vídeo a pessoa parou';
comment on column public.formacao_progresso.duracao_seg is 'Duração do vídeo, em segundos, quando o player informa';
comment on column public.formacao_progresso.assistido_em is 'Quando a posição foi guardada pela última vez';

create or replace function public.formacao_posicao(p_conteudo uuid, p_segundos integer, p_duracao integer default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_dur integer := nullif(greatest(coalesce(p_duracao, 0), 0), 0); v_seg integer := greatest(coalesce(p_segundos, 0), 0);
begin
  if not public.tem_acesso_portal() then raise exception 'Sem acesso.' using errcode = '42501'; end if;
  -- Nenhuma aula passa de um dia: o que vier além disso é erro de leitura do player
  if v_seg > 86400 or v_dur > 86400 then raise exception 'Posição do vídeo inválida.' using errcode = '22023'; end if;
  if v_dur is not null then v_seg := least(v_seg, v_dur); end if;
  insert into public.formacao_progresso (perfil_id, conteudo_id, segundos, duracao_seg, assistido_em)
  values (auth.uid(), p_conteudo, v_seg, v_dur, now())
  on conflict (perfil_id, conteudo_id) do update
    set segundos = excluded.segundos, duracao_seg = coalesce(excluded.duracao_seg, formacao_progresso.duracao_seg),
        assistido_em = now(), ultimo_acesso = now();
end $$;
revoke execute on function public.formacao_posicao(uuid, integer, integer) from public, anon;
grant execute on function public.formacao_posicao(uuid, integer, integer) to authenticated, service_role;
