-- Roteiro do Diagnóstico 360 versão 3 (14/12/2026): a Matriz 5x5 passa a registrar duas notas por afirmação.
-- matriz continua sendo a nota oficial (do consultor, pela evidência) e é a única que entra no resultado.
-- matriz_cliente guarda a nota que o cliente deu, de 1 a 5, ou 0 para "não sei" (fora da média).
alter table public.diagnosticos_lead
  add column if not exists matriz_cliente jsonb not null default '{}'::jsonb;

comment on column public.diagnosticos_lead.matriz_cliente is
  'Nota do cliente por afirmação da Matriz 5x5 (chave pilar.criterio, 1 a 5, 0 = não sei). A oficial é matriz, do consultor.';
