import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { toastErro } from "@/lib/erros";
import type { Contexto, IdPasso } from "@/lib/baseAtiva";
import { PASSOS } from "@/lib/baseAtiva";

// Dados do Base Ativa (migração 107). Toda leitura e toda mudança passam por função do banco, com o retorno conferido aqui.

const dia = z.string().nullable();
const num = z.number().nullable();
const coluna = z.enum(["proposta", "fila", "e1", "e2", "e3", "e4", "e5", "e6", "evento", "concluido", "pausado", "encerrado"]);
const entregas = z.record(z.string(), z.unknown());

const cartao = z.object({
  id: z.string(), parceiro_id: z.string(), nome: z.string(), logo: z.string().nullable(), coluna, origem: z.string().nullable(),
  encontro_data: dia, encontro_hora: z.string().nullable(), posicao: num, previsao_inicio: dia, proposta_em: dia,
  evento_previsto: dia, evento_data: dia, evento_presentes: num, manutencao_em: dia, pausado_em: dia, pausa_motivo: z.string().nullable(), encerrado_em: dia, entregas, atrasado: z.boolean(),
});
export type Cartao = z.infer<typeof cartao>;
const quadro = z.object({ pode_editar: z.boolean(), pode_iniciar: z.boolean(), ciclos: z.array(cartao) });

const encontro = z.object({ numero: z.number(), data: dia, hora: z.string().nullable(), realizado: z.boolean().nullable(), motivo: z.string().nullable(), faltas: z.number(), observacao: z.string().nullable() });
export type Encontro = z.infer<typeof encontro>;
const ciclo = z.object({
  id: z.string(), parceiro_id: z.string(), nome: z.string(), logo: z.string().nullable(), coluna, elite: z.boolean(), origem: z.string().nullable(), pode_editar: z.boolean(), pode_iniciar: z.boolean(),
  posicao: num, outros_em_ciclo: z.array(z.string()), contato: z.object({ nome: z.string(), whatsapp: z.string().nullable() }).nullable(), encontros: z.array(encontro),
  proposta_em: dia, previsao_inicio: dia, inicio: dia, observacao: z.string().nullable(), responsavel_nome: z.string().nullable(), responsavel_whatsapp: z.string().nullable(),
  base_total: num, grupo_a: num, grupo_b: num, grupo_c: num, canal_tipo: z.string().nullable(), canal_nome: z.string().nullable(), canal_link: z.string().nullable(), canal_pessoas: num,
  evento_previsto: dia, evento_data: dia, evento_descricao: z.string().nullable(), evento_formato: z.string().nullable(), evento_local: z.string().nullable(), evento_inscritos: num, evento_presentes: num,
  entregas, manutencao_em: dia, manutencoes: z.array(z.string()), pausado_em: dia, pausa_motivo: z.string().nullable(), encerrado_em: dia,
  concluido_em: dia, certificado_responsavel: z.string().nullable(), certificado_em: dia, revisao_em: dia,
});
export type Ciclo = z.infer<typeof ciclo>;

const perto = z.object({
  meta_contratos: z.number(), meta_carteira: z.number(),
  parceiros: z.array(z.object({ id: z.string(), nome: z.string(), logo: z.string().nullable(), contratos: z.number(), carteira: num })),
});

async function chamar(nome: string, args?: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(nome as never, args as never);
  if (error) throw error;
  return data as unknown;
}

export const useQuadroBaseAtiva = () => useQuery({ queryKey: ["base-ativa", "quadro"], queryFn: async () => quadro.parse(await chamar("base_ativa_quadro")) });
export const usePertoDoElite = () => useQuery({ queryKey: ["base-ativa", "perto"], queryFn: async () => perto.parse(await chamar("base_ativa_perto")) });
export const useCicloBaseAtiva = (id: string) => useQuery({
  queryKey: ["base-ativa", "ciclo", id], enabled: z.string().uuid().safeParse(id).success,
  queryFn: async () => ciclo.nullable().parse(await chamar("base_ativa_ciclo", { p_ciclo: id })),
});

type Mudanca =
  | { rpc: "base_ativa_incluir"; p_parceiro: string; p_coluna: string; p_data: string | null; p_observacao: string | null }
  | { rpc: "base_ativa_mover"; p_ciclo: string; p_coluna: string; p_data?: string; p_hora?: string | null }
  | { rpc: "base_ativa_encontro"; p_ciclo: string; p_numero: number; p_acao: "feito" | "remarcar" | "faltou" | "anotar"; p_data?: string | null; p_hora?: string | null; p_motivo?: string; p_observacao?: string | null; p_seguintes?: boolean }
  | { rpc: "base_ativa_entrega"; p_ciclo: string; p_chave: string; p_feita: boolean }
  | { rpc: "base_ativa_salvar"; p_ciclo: string; p_dados: Record<string, string | number | null> }
  | { rpc: "base_ativa_evento"; p_ciclo: string; p_data: string; p_presentes: number; p_descricao: string | null }
  | { rpc: "base_ativa_manutencao"; p_ciclo: string; p_feito: string | null; p_proximo: string }
  | { rpc: "base_ativa_pausar" | "base_ativa_encerrar"; p_ciclo: string; p_motivo: string | null }
  | { rpc: "base_ativa_retomar"; p_ciclo: string; p_data: string; p_hora: string | null }
  | { rpc: "base_ativa_excluir"; p_ciclo: string };

/** Uma mudança no Base Ativa. `aviso`: a frase que aparece quando dá certo. */
export function useMudarBaseAtiva() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ mudanca: { rpc, ...args } }: { mudanca: Mudanca; aviso?: string; desfazer?: () => void }) => chamar(rpc, args),
    onSuccess: (_r, { aviso, desfazer }) => { if (aviso) toast.success(aviso, desfazer ? { action: { label: "Desfazer", onClick: desfazer } } : undefined); },
    onError: toastErro,
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: ["base-ativa"] }), qc.invalidateQueries({ queryKey: ["tarefas-lista"] })]),
  });
}

/** O passo que a tela mostra: num ciclo parado, o passo em que ele parou */
export function passoDe(c: Ciclo): IdPasso {
  if (c.coluna !== "pausado" && c.coluna !== "encerrado") return c.coluna;
  const e = c.encontros.find((x) => x.realizado !== true);
  return e ? (`e${e.numero}` as IdPasso) : "evento";
}

export const encontroDe = (c: Ciclo) => c.encontros.find((e) => `e${e.numero}` === passoDe(c)) ?? null;

export function contextoDe(c: Ciclo): Contexto {
  const passo = passoDe(c);
  const e = encontroDe(c);
  const parado = c.coluna === "pausado" || c.coluna === "encerrado";
  return {
    ...c, empresa: c.nome, responsavel: c.responsavel_nome ?? c.contato?.nome ?? null, passo,
    dia: parado ? null : passo === "evento" ? c.evento_previsto : passo === "concluido" ? c.manutencao_em : e?.data ?? null, hora: parado ? null : e?.hora ?? null,
    evento_data: c.evento_data ?? c.evento_previsto,
    notas: c.encontros.filter((x) => x.observacao).map((x) => ({ titulo: PASSOS[`e${x.numero}` as IdPasso].titulo, texto: x.observacao as string })),
  } as Contexto;
}
