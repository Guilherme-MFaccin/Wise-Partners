import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ok, toastErro } from "@/lib/erros";
import type { Acompanhamento, Conferencia, PlanoConteudo, PlanoEmpresa } from "@/lib/hub/plano";
import type { SituacaoObjetivo } from "@/components/hub/projeto/dados";

// Consultoria (11/12/2026): o roteiro do diagnóstico, o diagnóstico registrado no lead, o plano (escrito no Claude e colado aqui)
// e as mensagens de acompanhamento. Tabelas da seção 6 e 7 da migração do Hub.

// ---------- Roteiro do diagnóstico (roteiros_diagnostico.conteudo) ----------
const perguntaSchema = z.object({
  id: z.string().min(1, "Toda pergunta precisa de id."),
  texto: z.string().min(1, "Toda pergunta precisa de texto."),
  essencial: z.boolean().optional().default(false),
  origem: z.array(z.string()).optional().default([]),
  ajuda: z.string().optional().default(""),
  nota: z.string().optional().default(""),
});
const blocoSchema = z.object({
  id: z.string().min(1, "Todo bloco precisa de id."),
  titulo: z.string().min(1, "Todo bloco precisa de título."),
  minutos: z.number().int().min(0).nullish().transform((v) => v ?? undefined),
  objetivo: z.string().optional().default(""),
  tipo: z.enum(["perguntas", "matriz", "dados"], { errorMap: () => ({ message: "O tipo do bloco é perguntas, matriz ou dados." }) }),
  // Roteiro v3 (14/12/2026): um bloco de Matriz por pilar, logo depois da conversa sobre ele. Sem pilar, o bloco traz as 25 afirmações.
  pilar: z.enum(["identidade", "demanda", "conversao", "expansao", "governanca"], { errorMap: () => ({ message: "O pilar é identidade, demanda, conversao, expansao ou governanca." }) }).optional(),
  perguntas: z.array(perguntaSchema).optional().default([]),
});
export const roteiroSchema = z.object({
  versao: z.string().min(1, "Informe a versão."),
  titulo: z.string().min(1, "Informe o título."),
  duracao_min: z.number().int().positive().optional(),
  blocos: z.array(blocoSchema).min(1, "O roteiro precisa de pelo menos um bloco."),
});
export type ConteudoRoteiro = z.infer<typeof roteiroSchema>;
export type BlocoRoteiro = z.infer<typeof blocoSchema>;
export type PerguntaRoteiro = z.infer<typeof perguntaSchema>;

// Valida o JSON do roteiro e devolve a lista de problemas em português (ids repetidos inclusive)
export function validarRoteiro(texto: string): { ok: true; roteiro: ConteudoRoteiro } | { ok: false; erros: string[] } {
  let bruto: unknown;
  try { bruto = JSON.parse(texto); } catch (e) {
    return { ok: false, erros: [`O texto não é um JSON válido: ${e instanceof Error ? e.message : "erro de leitura"}.`] };
  }
  const r = roteiroSchema.safeParse(bruto);
  if (!r.success) {
    return { ok: false, erros: r.error.issues.slice(0, 8).map((i) => `${i.path.length ? i.path.join(".") + ": " : ""}${i.message}`) };
  }
  const erros: string[] = [];
  const blocos = new Set<string>(); const perguntas = new Set<string>();
  for (const b of r.data.blocos) {
    if (blocos.has(b.id)) erros.push(`Bloco ${b.id} repetido.`);
    blocos.add(b.id);
    for (const p of b.perguntas) {
      if (perguntas.has(p.id)) erros.push(`Pergunta ${p.id} repetida.`);
      perguntas.add(p.id);
    }
  }
  const matrizes = r.data.blocos.filter((b) => b.tipo === "matriz");
  if (matrizes.length > 1) {
    if (matrizes.some((b) => !b.pilar)) erros.push("Com mais de um bloco de Matriz, cada um precisa do seu pilar.");
    const pilares = matrizes.map((b) => b.pilar).filter(Boolean);
    if (new Set(pilares).size !== pilares.length) erros.push("Dois blocos de Matriz com o mesmo pilar.");
    if (pilares.length !== 5) erros.push("Com a Matriz dividida por pilar, os 5 pilares precisam ter o seu bloco.");
  } else if (matrizes.length === 1 && matrizes[0].pilar) erros.push("Um bloco de Matriz só com um pilar deixa 20 afirmações de fora. Tire o pilar ou crie os 5 blocos.");
  if (/[\u2013\u2014]/.test(texto)) erros.push("O texto tem travessão ou meia-risca. Troque por vírgula, dois-pontos ou ponto.");
  return erros.length ? { ok: false, erros } : { ok: true, roteiro: r.data };
}

export const minutosDoRoteiro = (r: Pick<ConteudoRoteiro, "blocos">) => r.blocos.reduce((s, b) => s + (b.minutos ?? 0), 0);

export type LinhaRoteiro = { versao: string; titulo: string; conteudo: ConteudoRoteiro; ativo: boolean; updated_at: string; autor: { nome: string } | null };

export function useRoteiros(ativo = true) {
  return useQuery({
    queryKey: ["consultoria", "roteiros"],
    enabled: ativo,
    queryFn: async () => ok(await supabase.from("roteiros_diagnostico" as any)
      .select("versao, titulo, conteudo, ativo, updated_at, autor:perfis!roteiros_diagnostico_updated_by_fkey(nome)")
      .order("updated_at", { ascending: false })) as unknown as LinhaRoteiro[],
  });
}

// O roteiro do diagnóstico: o da versão usada no lead ou, se ainda não começou, o ativo
export function useRoteiroDoDiagnostico(versao: string | null | undefined, ativo = true) {
  return useQuery({
    queryKey: ["consultoria", "roteiro", versao ?? "ativo"],
    enabled: ativo,
    queryFn: async () => {
      let q = supabase.from("roteiros_diagnostico" as any).select("versao, titulo, conteudo, ativo");
      q = versao ? q.eq("versao", versao) : q.eq("ativo", true);
      const linhas = ok(await q.limit(1)) as unknown as { versao: string; titulo: string; conteudo: unknown; ativo: boolean }[];
      const l = linhas[0];
      if (!l) return null;
      const r = roteiroSchema.safeParse(l.conteudo);
      if (!r.success) throw new Error(`O roteiro ${l.versao} está com o formato errado. Peça para a Gestão corrigir em Roteiro e prompts.`);
      return { versao: l.versao, ativo: l.ativo, conteudo: r.data };
    },
  });
}

export function useSalvarRoteiro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ roteiro, novo }: { roteiro: ConteudoRoteiro; novo: boolean }) => {
      const linha = { versao: roteiro.versao, titulo: roteiro.titulo, conteudo: roteiro };
      if (novo) ok(await supabase.from("roteiros_diagnostico" as any).insert(linha));
      else ok(await supabase.from("roteiros_diagnostico" as any).update({ titulo: roteiro.titulo, conteudo: roteiro }).eq("versao", roteiro.versao));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria"] }),
    onError: toastErro,
  });
}

// Só um roteiro ativo por vez (índice único): o banco troca a versão ativa numa transação só
export function useAtivarRoteiro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (versao: string) => {
      ok(await supabase.rpc("ativar_roteiro" as any, { p_versao: versao } as any));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria"] }),
    onError: toastErro,
  });
}

// ---------- Prompts da IA ----------
export const CHAVES_PROMPT = [
  { chave: "conferencia", nome: "Conferência", uso: "Confere o diagnóstico antes do plano. Só roda com a IA do plano ligada." },
  { chave: "planejamento_consultoria", nome: "Plano da consultoria", uso: "Escreve o plano a partir da reunião. Só roda com a IA do plano ligada; sem ela, o plano é escrito no Claude." },
  { chave: "planejamento_solo", nome: "Plano do formulário guiado", uso: "Escreve o plano da empresa fora do perfil, a partir do formulário." },
  { chave: "sugestao_tarefa", nome: "Sugestão de tarefa", uso: "Sugere à empresa como fazer uma tarefa, em 2 a 4 passos." },
] as const;
export type ChavePrompt = (typeof CHAVES_PROMPT)[number]["chave"];
export type LinhaPrompt = { chave: ChavePrompt; versao: number; texto: string; modelo: string | null; ativo: boolean; updated_at: string; autor: { nome: string } | null };

export function usePrompts(ativo = true) {
  return useQuery({
    queryKey: ["consultoria", "prompts"],
    enabled: ativo,
    queryFn: async () => ok(await supabase.from("prompts_ia" as any)
      .select("chave, versao, texto, modelo, ativo, updated_at, autor:perfis!prompts_ia_updated_by_fkey(nome)")
      .order("versao", { ascending: false })) as unknown as LinhaPrompt[],
  });
}

// Nova versão do prompt: entra ativa e desliga a anterior (o histórico fica)
export function useNovaVersaoPrompt() {
  const qc = useQueryClient();
  return useMutation({
    // O banco numera a versão e troca a ativa numa transação só
    mutationFn: async ({ chave, texto, modelo }: { chave: ChavePrompt; versao?: number; texto: string; modelo: string | null }) => {
      ok(await supabase.rpc("nova_versao_prompt" as any, { p_chave: chave, p_texto: texto, p_modelo: modelo } as any));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria", "prompts"] }),
    onError: toastErro,
  });
}

export function useAtivarPrompt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ chave, versao }: { chave: ChavePrompt; versao: number }) => {
      ok(await supabase.rpc("ativar_prompt" as any, { p_chave: chave, p_versao: versao } as any));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria", "prompts"] }),
    onError: toastErro,
  });
}

// ---------- Diagnóstico do lead ----------
export type StatusDado = "pendente" | "recebido" | "nao_tem";
export type Modalidade = "online" | "presencial";
export type DiagnosticoLead = {
  indicacao_id: string;
  roteiro_versao: string | null;
  respostas: Record<string, string>;
  matriz: Record<string, number>;
  // Só nos diagnósticos antigos: a nota que o cliente deu (0 é não sei). Desde 01/2027 quem marca as 25 é o consultor (matriz).
  matriz_cliente: Record<string, number>;
  matriz_resultado: import("@/lib/diagnostico").ResultadoMatriz | null;
  dados: Record<string, { status: StatusDado; nota?: string }>;
  participantes: string | null;
  modalidade: Modalidade | null;
  transcricao: string | null;
  observacoes: string | null;
  realizado_em: string | null;
  // Migração 113: concluído, as notas não mudam mais
  concluido_em: string | null;
  updated_at: string;
};
export type CamposDiagnostico = Partial<Omit<DiagnosticoLead, "indicacao_id" | "matriz_cliente" | "matriz_resultado" | "concluido_em" | "updated_at">>;

export function useDiagnosticoLead(indicacaoId: string | undefined) {
  return useQuery({
    queryKey: ["consultoria", "diagnostico", indicacaoId],
    enabled: !!indicacaoId,
    queryFn: async () => {
      const linhas = ok(await supabase.from("diagnosticos_lead" as any).select("*").eq("indicacao_id", indicacaoId!).limit(1)) as unknown as DiagnosticoLead[];
      return linhas[0] ?? null;
    },
  });
}

// Grava só os campos mudados. Atualiza a linha; se ainda não existe, cria com a versão do roteiro usada.
export async function gravarDiagnostico(indicacaoId: string, campos: CamposDiagnostico, roteiroVersao: string | null) {
  const atualizado = ok(await supabase.from("diagnosticos_lead" as any).update(campos).eq("indicacao_id", indicacaoId).select("*")) as unknown as DiagnosticoLead[];
  if (atualizado.length) return atualizado[0];
  const criado = ok(await supabase.from("diagnosticos_lead" as any)
    .insert({ indicacao_id: indicacaoId, roteiro_versao: roteiroVersao, ...campos }).select("*")) as unknown as DiagnosticoLead[];
  return criado[0];
}

// ---------- Plano do lead ----------
export function usePlanoDoLead(indicacaoId: string | undefined) {
  return useQuery({
    queryKey: ["consultoria", "plano", indicacaoId],
    enabled: !!indicacaoId,
    queryFn: async () => {
      const linhas = ok(await supabase.from("planos_empresa" as any).select("*").eq("indicacao_id", indicacaoId!)
        .neq("situacao", "arquivado").order("created_at", { ascending: false }).limit(1)) as unknown as PlanoEmpresa[];
      return linhas[0] ?? null;
    },
    // Enquanto a IA trabalha, a tela relê a linha a cada 4 s
    refetchInterval: (q) => ((q.state.data as PlanoEmpresa | null | undefined)?.situacao === "gerando" ? 4000 : false),
  });
}

/** Cliente que já teve um plano publicado pode receber outro sem refazer o diagnóstico (o banco confere do mesmo jeito) */
export function useJaPublicou(indicacaoId: string) {
  return useQuery({
    queryKey: ["consultoria", "ja-publicou", indicacaoId],
    queryFn: async () => (ok(await supabase.from("planos_empresa" as any).select("id").eq("indicacao_id", indicacaoId).not("publicado_em", "is", null).limit(1)) as unknown[]).length > 0,
  });
}

async function chamarGerarPlano(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("gerar-plano", { body });
  if (error) {
    let msg = "";
    try {
      const corpo = await (error as { context?: { json?: () => Promise<{ erro?: string }> } }).context?.json?.();
      if (corpo?.erro) msg = corpo.erro;
    } catch { /* sem corpo legível */ }
    throw new Error(msg || "O gerador de planos não respondeu agora. Tente de novo em alguns minutos; o diagnóstico continua salvo.");
  }
  return data as { plano_id?: string; conferencia?: Conferencia } | null;
}

export function useGerarPlano(indicacaoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => chamarGerarPlano({ modo: "plano", indicacao_id: indicacaoId }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["consultoria", "plano", indicacaoId] }),
    onError: toastErro,
  });
}

/** O plano escrito fora do portal, já conferido por lerPlanoColado: vira o rascunho deste cliente */
export function useColarPlano(indicacaoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (conteudo: PlanoConteudo) => { ok(await supabase.rpc("plano_colar" as any, { p_indicacao: indicacaoId, p_conteudo: conteudo } as any)); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria", "plano", indicacaoId] }),
    onError: toastErro,
  });
}

export function useSalvarConteudoPlano(indicacaoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ planoId, conteudo }: { planoId: string; conteudo: PlanoConteudo }) =>
      ok(await supabase.from("planos_empresa" as any).update({ conteudo, feito_por: "consultor" }).eq("id", planoId).select("*")),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria", "plano", indicacaoId] }),
    onError: toastErro,
  });
}

export function usePublicarPlano(indicacaoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (planoId: string) => ok(await supabase.rpc("publicar_plano" as any, { p_plano: planoId })) as unknown as string,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["consultoria"] });
      qc.invalidateQueries({ queryKey: ["oportunidade"] });
      qc.invalidateQueries({ queryKey: ["oportunidades"] });
    },
    onError: toastErro,
  });
}

// ---------- Acompanhamentos (plano publicado) ----------
export function useAcompanhamentos(planoId: string | undefined) {
  return useQuery({
    queryKey: ["consultoria", "acompanhamentos", planoId],
    enabled: !!planoId,
    queryFn: async () => ok(await supabase.from("acompanhamentos" as any).select("*").eq("plano_id", planoId!)
      .order("quando", { ascending: true })) as unknown as Acompanhamento[],
  });
}

export function useEnviarAcompanhamento(planoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, texto }: { id: string; texto: string }) => {
      ok(await supabase.rpc("enviar_acompanhamento" as any, { p_id: id, p_texto: texto }));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria", "acompanhamentos", planoId] }),
    onError: toastErro,
  });
}

export function usePularAcompanhamento(planoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      ok(await supabase.rpc("pular_acompanhamento" as any, { p_id: id }));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria", "acompanhamentos", planoId] }),
    onError: toastErro,
  });
}

// Rascunho da mensagem antes de enviar (sem mudar a situação)
export function useSalvarTextoAcompanhamento(planoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, texto }: { id: string; texto: string }) => {
      ok(await supabase.from("acompanhamentos" as any).update({ mensagem: texto }).eq("id", id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["consultoria", "acompanhamentos", planoId] }),
    onError: toastErro,
  });
}

// ---------- Empresas da área do cliente ----------
export type EmpresaArea = {
  parceiro_id: string; empresa: string; origem_parceiro: string | null; caminho: string | null;
  plano_situacao: string | null; plano_origem: "solo" | "consultoria" | null;
  tarefas_feitas: number; tarefas_total: number; usuarios: number;
  ultimo_acesso: string | null; ultima_atividade?: string | null; criada_em: string; indicacao_id: string | null; logo: string | null; pagina: boolean;
  // 01/2027 (migração 109): a meta principal e o andamento do projeto, quando o plano tem objetivos medidos
  projeto: {
    fase: "execucao" | "fechamento"; tempo: number | null; inicio: string | null; fim: string | null;
    meta: { titulo: string; pct: number | null; prazo: string | null; situacao: SituacaoObjetivo } | null; objetivos: number; atencao: number;
  } | null;
};

export function useEmpresasArea(ativo = true) {
  return useQuery({
    queryKey: ["consultoria", "empresas"],
    enabled: ativo,
    queryFn: async () => (ok(await supabase.rpc("empresas_da_consultoria" as any)) ?? []) as unknown as EmpresaArea[],
  });
}
