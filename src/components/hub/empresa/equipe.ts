import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

// Equipe da empresa (migração 89, 21/12/2026): a liderança vê, por pessoa, as aulas estudadas e as tarefas do plano que concluiu.
// O banco entrega tudo contado (equipe_empresa); a tela só mostra. Quem não é a liderança recebe erro 42501 (sem permissão).

const Aula = z.object({ titulo: z.string(), slug: z.string(), concluida: z.boolean(), quando: z.string().nullable() });
const Tarefa = z.object({ titulo: z.string(), quando: z.string().nullable() });
const Pessoa = z.object({
  id: z.string(),
  nome: z.string(),
  email: z.string().nullable(),
  lideranca: z.boolean(),
  voce: z.boolean(),
  acesso_ate: z.string().nullable(),
  ultimo_acesso: z.string().nullable(),
  aulas_concluidas: z.coerce.number(),
  aulas_abertas: z.coerce.number(),
  aulas_recentes: z.array(Aula),
  tarefas_feitas: z.coerce.number(),
  tarefas_recentes: z.array(Tarefa),
});
const Equipe = z.object({
  plano: z.object({
    total: z.coerce.number(), feitas: z.coerce.number(), atrasadas: z.coerce.number(), feitas_sem_autor: z.coerce.number(),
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
