import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ok, toastErro } from "@/lib/erros";
import { data, diaCurto, hojeISO } from "@/lib/formato";

// As vagas de consultoria sem custo, por dentro (migração 113). O banco conta e diz a situação de cada empresa; a tela só mostra.
const n = z.number().int();
export const SITUACOES_VAGA = ["a_concluir", "marcada", "fila", "prazo_vencido", "usada", "sem_pesquisa", "piloto"] as const;
export type SituacaoVaga = (typeof SITUACOES_VAGA)[number];
const Vaga = z.object({
  indicacao_id: z.string(), empresa: z.string(), unidade: z.string().nullable(), empresa_id: z.string().nullable(), parceiro_id: z.string(), parceiro: z.string(),
  pedida_em: z.string().nullable(), prazo: z.string().nullable(), reuniao: z.string().nullable(), concluida_em: z.string().nullable(),
  pesquisa: z.boolean().nullable(), pesquisa_resposta: z.enum(["sim", "nao"]).nullable(), situacao: z.enum(SITUACOES_VAGA), virou_venda: z.boolean(),
});
export type Vaga = z.infer<typeof Vaga>;
export const EsquemaPainel = z.object({
  total: n, usadas: n, marcadas: n, reservadas: n, restam: n, valendo: z.boolean(), gratis: z.boolean(), valendo_desde: z.string().nullable(), parecer: z.string().nullable(),
  pode_comecar: z.boolean(), pilotos: n, sem_pesquisa: n, fila: n, vendas: n, lista: z.array(Vaga),
});
export type PainelDasVagas = z.infer<typeof EsquemaPainel>;

const CHAVE = ["vagas-painel"];
export function useVagasPainel(ativo = true) {
  return useQuery({ queryKey: CHAVE, enabled: ativo, queryFn: async () => EsquemaPainel.parse(ok(await supabase.rpc("vagas_painel" as any))) });
}

function useDepois() {
  const qc = useQueryClient();
  return () => { qc.invalidateQueries({ queryKey: CHAVE }); qc.invalidateQueries({ queryKey: ["vagas-publico"] }); };
}

export function useComecarContagem() {
  const depois = useDepois();
  return useMutation({
    mutationFn: async (parecer: string) => { ok(await supabase.rpc("oferta_comecar" as any, { p_parecer: parecer } as any)); },
    onSuccess: depois, onError: toastErro,
  });
}

export function useNovoPrazo() {
  const depois = useDepois();
  return useMutation({
    mutationFn: async (indicacao: string) => { ok(await supabase.rpc("vaga_novo_prazo" as any, { p_indicacao: indicacao } as any)); },
    onSuccess: depois, onError: toastErro,
  });
}

export const SITUACAO_VAGA: Record<SituacaoVaga, { rotulo: string; tom: "menta" | "alerta" | "neutro" | "info" }> = {
  a_concluir: { rotulo: "Falta concluir", tom: "alerta" }, marcada: { rotulo: "Reunião marcada", tom: "info" }, fila: { rotulo: "Na fila", tom: "neutro" },
  prazo_vencido: { rotulo: "Prazo vencido", tom: "alerta" }, usada: { rotulo: "Vaga usada", tom: "menta" }, sem_pesquisa: { rotulo: "Sem pesquisa", tom: "neutro" }, piloto: { rotulo: "Piloto", tom: "neutro" },
};

/** Quem ainda pede alguma coisa do time. O resto já passou pelo diagnóstico */
export const pedePasso = (v: Pick<Vaga, "situacao">) => v.situacao === "a_concluir" || v.situacao === "marcada" || v.situacao === "fila" || v.situacao === "prazo_vencido";

/** O próximo passo de uma empresa, em uma frase */
export function passoDaVaga(v: Pick<Vaga, "situacao" | "prazo" | "reuniao" | "concluida_em">): string {
  switch (v.situacao) {
    case "a_concluir": return "A reunião passou. Abra o diagnóstico, complete as notas e conclua.";
    case "marcada": return `Reunião em ${diaCurto(v.reuniao)}.`;
    case "fila": return v.prazo && v.prazo >= hojeISO() ? `Marque a reunião até ${diaCurto(v.prazo)}.` : "Marque a reunião.";
    case "prazo_vencido": return `O prazo para marcar era ${diaCurto(v.prazo)}. Fale com a empresa ou dê mais prazo.`;
    case "usada": return `Diagnóstico concluído em ${data(v.concluida_em)}.`;
    case "sem_pesquisa": return `Diagnóstico concluído em ${data(v.concluida_em)}. Não quis participar da pesquisa, então não ocupa vaga.`;
    case "piloto": return `Diagnóstico feito em ${data(v.concluida_em)}, antes da contagem.`;
  }
}
