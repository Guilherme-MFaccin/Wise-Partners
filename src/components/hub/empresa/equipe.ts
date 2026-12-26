import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toastErro } from "@/lib/erros";

// Equipe da empresa (migração 89, 21/12/2026): a liderança vê, por pessoa, as aulas estudadas e as tarefas do plano que concluiu.
// Migração 90 (22/12/2026): por conta, o andamento das tarefas (a fazer, fazendo, feitas, atrasadas e a próxima).
// O banco entrega tudo contado (equipe_empresa); a tela só mostra. Quem não é a liderança recebe erro 42501 (sem permissão).

const Aula = z.object({ titulo: z.string(), slug: z.string(), concluida: z.boolean(), quando: z.string().nullable() });
const Tarefa = z.object({ titulo: z.string(), quando: z.string().nullable() });
// Migração 90 (22/12/2026): andamento das tarefas de cada conta
const Andamento = z.object({
  total: z.coerce.number(), a_fazer: z.coerce.number(), fazendo: z.coerce.number(), feitas: z.coerce.number(),
  atrasadas: z.coerce.number(), semana: z.coerce.number(),
  proxima: z.object({ titulo: z.string(), prazo: z.string().nullable() }).nullable(),
});
const ANDAMENTO_VAZIO = { total: 0, a_fazer: 0, fazendo: 0, feitas: 0, atrasadas: 0, semana: 0, proxima: null };
const Pessoa = z.object({
  id: z.string(),
  nome: z.string(),
  // Migração 100 (26/12/2026): quem usa a conta. null = falta dizer; undefined = banco ainda sem a migração
  pessoa: z.string().nullable().optional(),
  cargo: z.string().nullable().optional(),
  email: z.string().nullable(),
  lideranca: z.boolean(),
  voce: z.boolean(),
  acesso_ate: z.string().nullable(),
  foto_caminho: z.string().nullable().optional().transform((v) => v ?? null),
  ultimo_acesso: z.string().nullable(),
  aulas_concluidas: z.coerce.number(),
  aulas_abertas: z.coerce.number(),
  aulas_recentes: z.array(Aula),
  tarefas_feitas: z.coerce.number(),
  tarefas_recentes: z.array(Tarefa),
  tarefas: Andamento.optional().transform((v) => v ?? ANDAMENTO_VAZIO),
});
const Equipe = z.object({
  plano: z.object({
    total: z.coerce.number(), feitas: z.coerce.number(), atrasadas: z.coerce.number(), feitas_sem_autor: z.coerce.number(),
    sem_conta: z.coerce.number().optional().transform((v) => v ?? 0),
  }),
  pessoas: z.array(Pessoa),
});
export type PessoaEquipe = z.infer<typeof Pessoa>;
export type EquipeEmpresa = z.infer<typeof Equipe>;

export class SemPermissaoEquipe extends Error {}

export function useEquipeEmpresa() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: ["hub-empresa", "equipe", perfil?.id],
    enabled: !!perfil?.parceiro_id && !!perfil?.is_responsavel_parceiro,
    retry: (n, e) => !(e instanceof SemPermissaoEquipe) && n < 2,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("equipe_empresa" as never);
      if (error) throw error.code === "42501" ? new SemPermissaoEquipe(error.message) : error;
      return Equipe.parse(data);
    },
  });
}

/** Diz quem usa a conta (migração 100): a própria pessoa ou a conta principal */
export function useDefinirPessoa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { conta: string; nome: string; cargo: string }) => {
      const { error } = await supabase.rpc("definir_pessoa_da_conta" as never, { p_perfil: v.conta, p_nome: v.nome, p_cargo: v.cargo } as never);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["hub-empresa"] }),
    onError: toastErro,
  });
}
