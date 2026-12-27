import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok, toastErro } from "@/lib/erros";
import { hojeISO } from "@/lib/formato";
import type { ResultadoMatriz } from "@/lib/diagnostico";
import type { PlanoConteudo, StatusTarefa, TarefaEmpresa } from "@/lib/hub/plano";

// Dados da área da empresa cliente (antigo Wise Hub, 11/12/2026): resumo do Início, marca do parceiro, plano publicado,
// tarefas, autoavaliações e os dados da empresa. O banco entrega tudo pronto (resumo_area_empresa, minha_empresa_area);
// a tela só ordena e filtra. A empresa só lê o que é dela (RLS) e só muda andamento, dono, prazo e notas das tarefas do plano.

const CHAVE = "hub-empresa";

// ------------------------------------------------------------------ resumo do Início
const Resumo = z.object({
  empresa: z.string().nullable().optional(),
  plano: z.object({
    id: z.string(), origem: z.enum(["solo", "consultoria"]), inicio: z.string().nullable(), fim: z.string().nullable(),
    publicado_em: z.string().nullable(), tese: z.string().nullable().optional(), estagio: z.string().nullable().optional(),
  }).nullable().optional(),
  gerando: z.boolean().optional(),
  tarefas: z.object({ total: z.coerce.number(), feitas: z.coerce.number(), atrasadas: z.coerce.number(), semana: z.coerce.number() }).nullable().optional(),
  aulas_feitas: z.coerce.number().optional(),
  aulas_total: z.coerce.number().optional(),
});
export type ResumoEmpresa = {
  empresa: string | null;
  plano: { id: string; origem: "solo" | "consultoria"; inicio: string | null; fim: string | null; publicado_em: string | null; tese: string | null; estagio: string | null } | null;
  gerando: boolean;
  tarefas: { total: number; feitas: number; atrasadas: number; semana: number };
  aulas_feitas: number;
  aulas_total: number;
};

/** Resumo do Início. Enquanto o plano está sendo preparado, relê sozinho (a cada 5 s no plano automático, a cada minuto na consultoria). */
export function useResumoEmpresa(caminho?: string | null) {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: [CHAVE, "resumo", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    queryFn: async (): Promise<ResumoEmpresa | null> => {
      const bruto = ok<unknown>(await supabase.rpc("resumo_area_empresa" as any));
      if (!bruto) return null;
      const r = Resumo.parse(bruto);
      return {
        empresa: r.empresa ?? null,
        plano: r.plano ? ({ ...r.plano, tese: r.plano.tese ?? null, estagio: r.plano.estagio ?? null } as ResumoEmpresa["plano"]) : null,
        gerando: !!r.gerando,
        tarefas: (r.tarefas ?? { total: 0, feitas: 0, atrasadas: 0, semana: 0 }) as ResumoEmpresa["tarefas"],
        aulas_feitas: r.aulas_feitas ?? 0,
        aulas_total: r.aulas_total ?? 0,
      };
    },
    refetchInterval: (q) => {
      const d = q.state.data as ResumoEmpresa | null | undefined;
      if (!d || d.plano || !d.gerando) return false;
      return caminho === "lead" ? 60_000 : 5_000;
    },
  });
}

// ------------------------------------------------------------------ marca do parceiro que trouxe a empresa
export type MarcaAtual = {
  parceiro_id: string; nome: string; logo_caminho: string | null; banner_caminho?: string | null;
  // Migração 75: o que o parceiro faz (página dele na Comunidade) e o site, para a parceria aparecer na área da empresa
  site?: string | null; chamada?: string | null; o_que_faz?: string | null; para_quem?: string | null;
  solucoes?: { titulo: string; descricao?: string | null }[] | null;
} | null;
export function useMarcaAtual() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: [CHAVE, "marca", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    staleTime: 5 * 60_000,
    queryFn: async () => (ok<any>(await supabase.rpc("marca_atual" as any)) ?? null) as MarcaAtual,
  });
}

// ------------------------------------------------------------------ dados da empresa (Minha empresa)
const DadosEmpresaZ = z.object({
  nome: z.string().nullable().optional(),
  cnpj: z.string().nullable().optional(),
  cidade: z.string().nullable().optional(),
  segmento: z.string().nullable().optional(),
  faturamento_faixa: z.string().nullable().optional(),
  vendedores: z.coerce.number().nullable().optional(),
  caminho: z.string().nullable().optional(),
  desde: z.string().nullable().optional(),
  contato: z.object({ nome: z.string().nullable(), cargo: z.string().nullable(), email: z.string().nullable(), whatsapp: z.string().nullable() }).nullable().optional(),
  origem: z.object({ nome: z.string(), logo_caminho: z.string().nullable() }).nullable().optional(),
  consultor: z.object({ nome: z.string().nullable(), email: z.string().nullable(), telefone: z.string().nullable().optional(), foto_caminho: z.string().nullable().optional() }).nullable().optional(),
  // 16/12/2026 (migração 74): o site e a ficha que a Wise compilou do diagnóstico, das respostas e do relatório
  site: z.string().nullable().optional(),
  ficha: z.object({
    secoes: z.array(z.object({ titulo: z.string(), itens: z.array(z.object({ rotulo: z.string(), valor: z.string() })) })).default([]),
    fonte: z.string().nullable().optional(),
    atualizado_em: z.string().nullable().optional(),
  }).nullable().optional(),
});
export type DadosEmpresa = z.infer<typeof DadosEmpresaZ> & { parcial?: boolean };

/** Dados da empresa. Sem a função minha_empresa_area no banco, cai para a linha da própria empresa (parcial). */
export function useDadosEmpresa() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: [CHAVE, "dados", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    queryFn: async (): Promise<DadosEmpresa | null> => {
      const r = await supabase.rpc("minha_empresa_area" as any);
      if (!r.error) return r.data ? DadosEmpresaZ.parse(r.data) : null;
      if (!["PGRST202", "42883"].includes(r.error.code ?? "")) throw r.error;
      const p = ok<any>(await supabase.from("parceiros").select("nome_fantasia, cnpj, cidade, uf, created_at").eq("id", perfil!.parceiro_id!).maybeSingle());
      if (!p) return null;
      return { nome: p.nome_fantasia, cnpj: p.cnpj, cidade: [p.cidade, p.uf].filter(Boolean).join(", ") || null, desde: p.created_at, parcial: true };
    },
  });
}

// ------------------------------------------------------------------ planos (o publicado e os arquivados)
export type PlanoResumo = {
  id: string; origem: "solo" | "consultoria"; situacao: "publicado" | "arquivado"; conteudo: PlanoConteudo | null;
  feito_por: "ia" | "regras" | "consultor" | null; inicio: string | null; fim: string | null; publicado_em: string | null; updated_at: string;
};
export function usePlanosEmpresa() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: [CHAVE, "planos", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    queryFn: async () => {
      const linhas = ok<any[]>(await supabase.from("planos_empresa" as any)
        .select("id, origem, situacao, conteudo, feito_por, inicio, fim, publicado_em, updated_at")
        .eq("parceiro_id", perfil!.parceiro_id!).in("situacao", ["publicado", "arquivado"])
        .order("publicado_em", { ascending: false })) as PlanoResumo[];
      return {
        publicado: linhas.find((p) => p.situacao === "publicado") ?? null,
        arquivados: linhas.filter((p) => p.situacao === "arquivado"),
      };
    },
  });
}

// ------------------------------------------------------------------ tarefas
export type Tarefa = TarefaEmpresa & { notas?: string | null; conteudo?: { slug: string; titulo: string; tipo?: string | null; minutos?: number | null } | null };

export function useTarefasEmpresa() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: [CHAVE, "tarefas", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    queryFn: async () => {
      const linhas = ok<any[]>(await supabase.from("tarefas_empresa" as any)
        .select("*, conteudo:formacao_conteudos(slug, titulo, tipo, minutos)").eq("parceiro_id", perfil!.parceiro_id!).order("ordem")) as Tarefa[];
      // Prazo sempre como AAAA-MM-DD (o campo de data e as contas de dias dependem disso)
      return linhas.map((t) => ({ ...t, prazo: t.prazo ? String(t.prazo).slice(0, 10) : null })).sort(ordemTarefas);
    },
  });
}

// Ordem de trabalho: abertas primeiro, por prazo (sem prazo no fim), depois a ordem do plano
export function ordemTarefas(a: Tarefa, b: Tarefa) {
  const fa = a.status === "feito" ? 1 : 0;
  const fb = b.status === "feito" ? 1 : 0;
  if (fa !== fb) return fa - fb;
  const pa = a.prazo ?? "9999";
  const pb = b.prazo ?? "9999";
  if (pa !== pb) return pa < pb ? -1 : 1;
  return a.ordem - b.ordem;
}

// Campos que a empresa pode mudar. Nas tarefas do plano o gatilho trg_tarefa_empresa devolve o resto ao valor do plano;
// a tela nem oferece. Nas tarefas próprias (sem plano) também dá para mudar o título e a descrição.
// A conta principal também troca a conta dona (responsavel_perfil_id, migração 90); as outras contas não.
export type MudancaTarefa = Partial<Pick<Tarefa, "status" | "responsavel_nome" | "responsavel_perfil_id" | "inicio" | "prazo" | "notas" | "titulo" | "o_que_produzir">>;

export function useAtualizarTarefa() {
  const qc = useQueryClient();
  const { perfil } = useAuth();
  const chave = [CHAVE, "tarefas", perfil?.parceiro_id];
  return useMutation({
    mutationFn: async ({ id, mudanca }: { id: string; mudanca: MudancaTarefa }) => {
      ok(await supabase.from("tarefas_empresa" as any).update(mudanca as any).eq("id", id));
    },
    // Resposta na hora: a lista muda antes do banco responder e volta se der erro
    onMutate: async ({ id, mudanca }) => {
      await qc.cancelQueries({ queryKey: chave });
      const antes = qc.getQueryData<Tarefa[]>(chave);
      if (antes) {
        qc.setQueryData<Tarefa[]>(chave, antes.map((t) => (t.id === id ? {
          ...t, ...mudanca,
          concluida_em: mudanca.status ? (mudanca.status === "feito" ? new Date().toISOString() : null) : t.concluida_em,
        } : t)));
      }
      return { antes };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.antes) qc.setQueryData(chave, ctx.antes);
      toastErro(e);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: chave });
      qc.invalidateQueries({ queryKey: [CHAVE, "resumo"] });
      qc.invalidateQueries({ queryKey: ["projeto"] });
      qc.invalidateQueries({ queryKey: [CHAVE, "equipe"] });
    },
  });
}

export type NovaTarefa = {
  titulo: string; o_que_produzir: string | null; responsavel_nome: string | null; prazo: string | null; mes: number | null;
  // Conta dona; quem não é a principal fica sempre com a tarefa que cria (o banco garante)
  responsavel_perfil_id?: string | null;
};
export function useCriarTarefa() {
  const qc = useQueryClient();
  const { perfil } = useAuth();
  return useMutation({
    mutationFn: async (t: NovaTarefa) => {
      ok(await supabase.from("tarefas_empresa" as any).insert({
        ...t, parceiro_id: perfil!.parceiro_id, plano_id: null, status: "a_fazer" as StatusTarefa, ordem: 1000,
      } as any));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [CHAVE, "tarefas"] });
      qc.invalidateQueries({ queryKey: [CHAVE, "resumo"] });
      qc.invalidateQueries({ queryKey: ["projeto"] });
      qc.invalidateQueries({ queryKey: [CHAVE, "equipe"] });
      toast.success("Tarefa criada.");
    },
    onError: toastErro,
  });
}

export function useApagarTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      ok(await supabase.from("tarefas_empresa" as any).delete().eq("id", id).is("plano_id", null));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [CHAVE, "tarefas"] });
      qc.invalidateQueries({ queryKey: [CHAVE, "resumo"] });
      qc.invalidateQueries({ queryKey: ["projeto"] });
      toast.success("Tarefa apagada.");
    },
    onError: toastErro,
  });
}

// Sugestão de como fazer (função gerar-plano, modo sugestao). Se a função não responder, a tela continua funcionando.
export function useGerarSugestao() {
  const qc = useQueryClient();
  const { perfil } = useAuth();
  const chave = [CHAVE, "tarefas", perfil?.parceiro_id];
  return useMutation({
    mutationFn: async (tarefaId: string) => {
      const { data, error } = await supabase.functions.invoke("gerar-plano", { body: { modo: "sugestao", tarefa_id: tarefaId } });
      const sugestao = (data as any)?.sugestao;
      if (error || !sugestao || !Array.isArray(sugestao.passos) || sugestao.passos.length === 0) throw new Error("sem sugestao");
      return { tarefaId, sugestao: sugestao as NonNullable<Tarefa["sugestao"]> };
    },
    onSuccess: ({ tarefaId, sugestao }) => {
      qc.setQueryData<Tarefa[]>(chave, (l) => l?.map((t) => (t.id === tarefaId ? { ...t, sugestao, sugestao_em: new Date().toISOString() } : t)));
      qc.invalidateQueries({ queryKey: chave });
    },
    onError: () => toast.error("Não deu para montar a sugestão agora. Tente de novo em alguns minutos."),
  });
}

// ------------------------------------------------------------------ autoavaliações (Matriz 5x5)
export type Avaliacao = { id: string; origem: "formulario" | "diagnostico" | "reavaliacao"; created_at: string; resultado: ResultadoMatriz };
export const ROTULO_ORIGEM_AVALIACAO: Record<Avaliacao["origem"], string> = {
  formulario: "Formulário de entrada", diagnostico: "Diagnóstico com a Wise", reavaliacao: "Reavaliação no portal",
};

export function useAvaliacoes() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: [CHAVE, "avaliacoes", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    queryFn: async () => ok<any[]>(await supabase.from("avaliacoes_empresa" as any)
      .select("id, origem, created_at, resultado").eq("parceiro_id", perfil!.parceiro_id!).order("created_at", { ascending: true })) as Avaliacao[],
  });
}

export function useReavaliar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (respostas: Record<string, number>) => ok<any>(await supabase.rpc("reavaliar_empresa" as any, { p_respostas: respostas })) as ResultadoMatriz,
    onSuccess: () => qc.invalidateQueries({ queryKey: [CHAVE, "avaliacoes"] }),
    onError: toastErro,
  });
}

// ------------------------------------------------------------------ apoio
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** "24 out", ou "5 jan 2027" quando o ano não é o atual */
export function diaMes(d: string | null | undefined) {
  if (!d) return "";
  const [a, m, dia] = d.slice(0, 10).split("-").map(Number);
  const ano = Number(hojeISO().slice(0, 4));
  return `${dia} ${MESES[m - 1]}${a !== ano ? ` ${a}` : ""}`;
}

export function diasAte(prazo: string, hoje = hojeISO()) {
  const a = Date.UTC(+prazo.slice(0, 4), +prazo.slice(5, 7) - 1, +prazo.slice(8, 10));
  const b = Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, +hoje.slice(8, 10));
  return Math.round((a - b) / 86_400_000);
}

/** Mês do plano em que a empresa está (1 até o último mês do plano), pela data de início */
export function mesAtual(inicio: string | null | undefined, hoje = hojeISO(), meses = 3) {
  if (!inicio) return 1;
  return Math.min(meses, Math.max(1, Math.floor(-diasAte(inicio, hoje) / 30) + 1));
}

export const donoDe = (t: Pick<Tarefa, "responsavel_nome" | "responsavel_cargo">) => t.responsavel_nome?.trim() || t.responsavel_cargo?.trim() || null;
