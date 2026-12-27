import { createContext, useContext } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok, toastErro } from "@/lib/erros";
import { moedaInteira, numeroBr } from "@/lib/formato";
import type { LinhaVenda } from "@/lib/hub/vendas";

// O projeto de consultoria da empresa (01/2027, migração 105): objetivos medidos, cronograma e vendas antes e depois do plano.
// O banco entrega tudo calculado. As mesmas telas servem à empresa e à Wise: dentro de EmpresaDoProjeto, falam da empresa indicada.

const num = z.coerce.number();
const numNulo = z.union([z.number(), z.string()]).nullable().transform((v) => (v === null || v === "" ? null : Number(v)));
const texto = z.string().nullable();

const Resultado = z.object({
  id: z.string(), titulo: z.string(), formula: texto, tipo: z.enum(["numero", "entrega"]), unidade: z.string(), direcao: z.enum(["subir", "descer"]),
  fonte: z.enum(["manual", "faturamento", "ticket", "conversao", "por_vendedor"]), frequencia: texto, responsavel: texto, prazo: texto, pct: numNulo, medido_em: texto, medir: z.boolean(),
  reservado: z.boolean(), base: numNulo, atual: numNulo, meta: numNulo, base_texto: texto, meta_texto: texto,
  marcos: z.array(z.object({ mes: num, texto: z.coerce.string() })), historico: z.array(z.object({ data: z.string(), valor: num, nota: texto })),
});
export type Resultado = z.infer<typeof Resultado>;
const SITUACOES = ["concluido", "no_ritmo", "atencao", "atrasado", "sem_medida", "futuro"] as const;
export type SituacaoObjetivo = (typeof SITUACOES)[number];
const Objetivo = z.object({
  id: z.string(), titulo: z.string(), por_que: texto, mes: num.nullable(), inicio: texto, prazo: texto, do_plano: z.boolean(), pct: numNulo, situacao: z.enum(SITUACOES),
  medir: num, por_tarefas: z.boolean(), tarefas: z.object({ total: num, feitas: num }), resultados: z.array(Resultado),
});
export type Objetivo = z.infer<typeof Objetivo>;

const TarefaCronograma = z.object({
  id: z.string(), titulo: z.string(), mes: num.nullable(), frente: texto, status: z.enum(["a_fazer", "fazendo", "feito"]), inicio: texto, prazo: texto, prazo_plano: texto,
  desvio: num.nullable(), atrasada: z.boolean(), dono: texto, conta: texto, objetivo_id: texto, depende: z.array(z.string()), pode: z.boolean(),
});
export type TarefaCronograma = z.infer<typeof TarefaCronograma>;
const Cronograma = z.object({
  hoje: z.string(), inicio: texto, fim: texto,
  meses: z.array(z.object({ mes: num, tema: texto, objetivo: texto, inicio: texto, fim: texto, verificar: z.array(z.coerce.string()) })),
  tarefas: z.array(TarefaCronograma),
});
export type Cronograma = z.infer<typeof Cronograma>;

const Periodo = z.object({ meses: num, de: z.string(), ate: z.string(), faturamento: numNulo, vendedores: numNulo, por_vendedor: numNulo, ticket: numNulo, conversao: numNulo });
const Vendas = z.object({
  tem_dados: z.boolean(), inicio_plano: texto, mes_plano: texto, referencia: z.enum(["antes", "depois"]), antes: Periodo.nullable(), depois: Periodo.nullable(),
  variacao: z.object({ faturamento: numNulo, por_vendedor: numNulo, ticket: numNulo, conversao: numNulo, vendedores: numNulo }).nullable(),
  serie: z.array(z.object({
    mes: z.string(), valor: num, meta: numNulo, vendedores: numNulo, vendas: numNulo, propostas: numNulo, fase: z.enum(["antes", "depois"]), parcial: z.boolean(), por_vendedor: numNulo, ticket: numNulo, conversao: numNulo,
  })),
  vendedores: z.array(z.object({ nome: z.string(), antes: numNulo, depois: numNulo, variacao: numNulo, vendas: numNulo, ticket: numNulo, conversao: numNulo, parte: numNulo })),
  linhas: z.array(z.object({ mes: z.string(), vendedor: z.string(), valor: num, vendas: numNulo, propostas: numNulo })),
  metas: z.array(z.object({ mes: z.string(), valor: num })), compartilha: z.boolean().nullable(), parceiro: texto,
});
export type Vendas = z.infer<typeof Vendas>;
export type PontoVenda = Vendas["serie"][number];

const Projeto = z.object({
  empresa: texto, fase: z.enum(["diagnostico", "levantamento", "plano", "execucao", "fechamento"]), hoje: z.string(),
  plano: z.object({ inicio: texto, fim: texto, meses: num, mes: num.nullable(), tema: texto, tempo: numNulo }).nullable(),
  tarefas: z.object({ total: num, feitas: num, atrasadas: num, semana: num, previstas: num, pct: numNulo }),
  objetivos: z.object({ total: num, concluidos: num, risco: num, medir: num, pct: numNulo }),
  vendas: z.object({ antes: numNulo, agora: numNulo, variacao: numNulo, meses_depois: num.nullable(), tem_dados: z.boolean(), falta_mes: texto }).nullable(),
});
export type Projeto = z.infer<typeof Projeto>;

// ------------------------------------------------------------------ de qual empresa
const Empresa = createContext<string | null>(null);
/** A Wise olhando o projeto de uma empresa. Fora dele, é a empresa de quem está logado */
export const EmpresaDoProjeto = Empresa.Provider;
export function useEmpresaDoProjeto() {
  const id = useContext(Empresa);
  const { perfil } = useAuth();
  return { p_parceiro: id, chave: id ?? perfil?.parceiro_id ?? null, wise: !!id, lider: !!id || !!perfil?.is_responsavel_parceiro };
}

function useLeitura<S extends z.ZodTypeAny>(nome: string, funcao: string, schema: S, ligado = true) {
  const { p_parceiro, chave } = useEmpresaDoProjeto();
  return useQuery({
    queryKey: ["projeto", chave, nome], enabled: !!chave && ligado,
    queryFn: async () => schema.parse(ok<unknown>(await supabase.rpc(funcao as never, { p_parceiro } as never))) as z.output<S>,
  });
}
export const useObjetivos = () => useLeitura("objetivos", "objetivos_empresa", z.array(Objetivo));
export const useCronograma = () => useLeitura("cronograma", "cronograma_empresa", Cronograma);
export const useVendas = () => useLeitura("vendas", "resultados_empresa", Vendas, useEmpresaDoProjeto().lider);
export const useProjeto = (ligado = true) => useLeitura("resumo", "projeto_empresa", Projeto, ligado);

/** Tudo do projeto se mexe junto: uma venda nova muda o resultado, o objetivo e o resumo */
function useMudanca<V>(fazer: (v: V, p_parceiro: string | null) => Promise<unknown>, aviso: string | ((v: V) => string)) {
  const qc = useQueryClient();
  const { p_parceiro } = useEmpresaDoProjeto();
  return useMutation({
    mutationFn: (v: V) => fazer(v, p_parceiro),
    onSuccess: (_r, v) => { qc.invalidateQueries({ queryKey: ["projeto"] }); toast.success(typeof aviso === "string" ? aviso : aviso(v)); },
    onError: toastErro,
  });
}
const chamar = async (f: string, args: Record<string, unknown>) => ok<unknown>(await supabase.rpc(f as never, args as never));

export type FormObjetivo = { id?: string; titulo: string; por_que: string; inicio: string; prazo: string };
export const useSalvarObjetivo = () => useMudanca((p: FormObjetivo, p_parceiro) => chamar("objetivo_salvar", { p, p_parceiro }), "Objetivo salvo.");
export const useApagarObjetivo = () => useMudanca((p_id: string, p_parceiro) => chamar("objetivo_apagar", { p_id, p_parceiro }), "Objetivo apagado.");
export type FormResultado = {
  id?: string; objetivo_id: string; titulo: string; tipo: Resultado["tipo"]; unidade: string; direcao: Resultado["direcao"]; base: number | null; meta: number | null;
  fonte: Resultado["fonte"]; frequencia: string | null; responsavel: string | null; prazo: string | null;
};
export const useSalvarResultado = () => useMudanca((p: FormResultado, p_parceiro) => chamar("resultado_salvar", { p, p_parceiro }), "Resultado salvo.");
export const useApagarResultado = () => useMudanca((p_id: string, p_parceiro) => chamar("resultado_apagar", { p_id, p_parceiro }), "Resultado apagado.");
export type Medicao = { id: string; valor: number; nota?: string | null };
export const useMedir = () => useMudanca((v: { medicoes: Medicao[]; data?: string | null }, p_parceiro) => chamar("resultados_medir", { p_medicoes: v.medicoes, p_data: v.data || null, p_parceiro }),
  (v) => (v.medicoes.length > 1 ? `${v.medicoes.length} medições salvas.` : "Medição salva."));
export type LancarVendas = { linhas: LinhaVenda[]; metas?: { mes: string; valor: number | null }[]; apagar?: string[]; origem?: "manual" | "planilha" };
export const useSalvarVendas = () => useMudanca((v: LancarVendas, p_parceiro) =>
  chamar("vendas_salvar", { p_linhas: v.linhas, p_metas: v.metas ?? [], p_apagar: v.apagar ?? [], p_origem: v.origem ?? "manual", p_parceiro }), (v) => (v.linhas.length ? "Vendas salvas." : "Mês apagado."));
export const useCompartilhar = () => useMudanca((p_sim: boolean) => chamar("compartilhar_resultado", { p_sim }), (v) => (v ? "O parceiro passa a ver a evolução, em percentual." : "O parceiro não vê mais a evolução."));

// Datas no cronograma: a barra muda na hora e volta se o banco recusar
export type MudancaData = { id: string; inicio: string | null; prazo: string };
export function useMudarDatas() {
  const qc = useQueryClient();
  const { chave } = useEmpresaDoProjeto();
  const k = ["projeto", chave, "cronograma"];
  return useMutation({
    mutationFn: async (ms: MudancaData[]) => { for (const { id, ...m } of ms) ok(await supabase.from("tarefas_empresa" as never).update(m as never).eq("id", id)); },
    onMutate: async (ms) => {
      await qc.cancelQueries({ queryKey: k });
      const antes = qc.getQueryData<Cronograma>(k);
      if (antes) qc.setQueryData<Cronograma>(k, { ...antes, tarefas: antes.tarefas.map((t) => { const m = ms.find((x) => x.id === t.id); return m ? { ...t, inicio: m.inicio, prazo: m.prazo } : t; }) });
      return { antes };
    },
    onError: (e, _v, c) => { if (c?.antes) qc.setQueryData(k, c.antes); toastErro(e); },
    onSettled: () => { qc.invalidateQueries({ queryKey: ["projeto"] }); qc.invalidateQueries({ queryKey: ["hub-empresa"] }); },
  });
}

// ------------------------------------------------------------------ como cada coisa se escreve
export const SITUACAO: Record<SituacaoObjetivo, { rotulo: string; tom: "menta" | "alerta" | "perigo" | "neutro" }> = {
  concluido: { rotulo: "Alcançado", tom: "menta" }, no_ritmo: { rotulo: "No ritmo", tom: "menta" }, atencao: { rotulo: "Pede atenção", tom: "alerta" },
  atrasado: { rotulo: "Atrasado", tom: "perigo" }, sem_medida: { rotulo: "Falta medir", tom: "neutro" }, futuro: { rotulo: "Mais à frente", tom: "neutro" },
};
export function medida(v: number | null | undefined, r: Pick<Resultado, "unidade" | "tipo">) {
  if (v === null || v === undefined) return "";
  if (r.tipo === "entrega") return v >= 1 ? "Feito" : "A fazer";
  if (/^R\$$/i.test(r.unidade.trim())) return moedaInteira(v);
  return r.unidade.trim() === "%" ? `${numeroBr(v)}%` : `${numeroBr(v)}${r.unidade ? ` ${r.unidade}` : ""}`;
}
export const FONTES: Record<Exclude<Resultado["fonte"], "manual">, { rotulo: string; unidade: string }> = {
  faturamento: { rotulo: "Faturamento do mês", unidade: "R$" }, por_vendedor: { rotulo: "Faturamento por vendedor", unidade: "R$" },
  ticket: { rotulo: "Ticket médio", unidade: "R$" }, conversao: { rotulo: "Taxa de fechamento", unidade: "%" },
};
const MES = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const MES_LONGO = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const dia = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00Z`);
/** "out/26" */
export const mesCurto = (s: string) => `${MES.format(dia(s)).replace(".", "")}/${s.slice(2, 4)}`;
/** "outubro de 2026" */
export const mesLongo = (s: string) => `${MES_LONGO.format(dia(s))} de ${s.slice(0, 4)}`;
export const variacao = (v: number) => `${v > 0 ? "+" : v < 0 ? "-" : ""}${numeroBr(Math.abs(v))}%`;
