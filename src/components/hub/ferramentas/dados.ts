import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok } from "@/lib/erros";
import type { Entradas, TipoCalculadora } from "./calculadoras";

// Dados das Ferramentas (calculadoras e autoavaliações rápidas). Tabelas em supabase/migrations/20261211000068_hub_integrado.sql, seção 5.
// Escopo do histórico: a empresa vê o que foi salvo pela empresa (parceiro_id); quem é interno vê só o que salvou (perfil_id),
// porque a RLS libera tudo para o time e a tela é pessoal.

export const CHAVE = "hub-ferramentas";

export function useEscopo() {
  const { perfil } = useAuth();
  if (!perfil) return null;
  if (perfil.papel === "parceiro" && perfil.parceiro_id) return { coluna: "parceiro_id", valor: perfil.parceiro_id } as const;
  return { coluna: "perfil_id", valor: perfil.id } as const;
}

// ---------- Calculadoras ----------
export type CalculoSalvo = {
  id: string;
  perfil_id: string;
  tipo: TipoCalculadora;
  entradas: Record<string, unknown>;
  resultado: { rotulo?: string; valor?: string; numero?: number; legenda?: string } | null;
  created_at: string;
};

export function useCalculos(tipo?: TipoCalculadora) {
  const escopo = useEscopo();
  return useQuery({
    queryKey: [CHAVE, "calculos", escopo?.valor, tipo ?? "todos"],
    enabled: !!escopo,
    queryFn: async () => {
      let q = supabase.from("calculos_empresa" as any).select("id,perfil_id,tipo,entradas,resultado,created_at")
        .eq(escopo!.coluna, escopo!.valor);
      if (tipo) q = q.eq("tipo", tipo);
      return ok(await q.order("created_at", { ascending: false }).limit(tipo ? 50 : 300)) as unknown as CalculoSalvo[];
    },
  });
}

export function useSalvarCalculo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { tipo: TipoCalculadora; entradas: Entradas; resultado: Record<string, unknown> }) => {
      // perfil_id e parceiro_id vêm dos padrões da tabela (auth.uid() e parceiro_atual(), nulo para o time interno)
      ok(await supabase.from("calculos_empresa" as any).insert(v));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [CHAVE, "calculos"] }),
  });
}

// ---------- Autoavaliações ----------
const Opcao = z.object({ label: z.string(), score: z.coerce.number() });
const Pergunta = z.object({
  id: z.string(),
  text: z.string(),
  pillar: z.string().optional().nullable(),
  step: z.string().optional().nullable(),
  options: z.array(Opcao).min(1),
});
export const ConfigAutoavaliacao = z.object({
  questions: z.array(Pergunta).min(1),
  pillars: z.array(z.object({ id: z.string(), label: z.string() })).default([]),
  levels: z.array(z.object({ min: z.coerce.number(), label: z.string(), summary: z.string().optional().nullable() })).default([]),
});
export type Config = z.infer<typeof ConfigAutoavaliacao>;

export const ResultadoAutoavaliacao = z.object({
  nota: z.coerce.number(),
  maximo: z.coerce.number(),
  nivel: z.string().nullable().optional(),
  resumo: z.string().nullable().optional(),
  pilares: z.array(z.object({ id: z.string(), rotulo: z.string(), nota: z.coerce.number() })).default([]),
});
export type ResultadoAvaliacao = z.infer<typeof ResultadoAutoavaliacao>;

export type Autoavaliacao = {
  id: string;
  slug: string;
  titulo: string;
  objetivo: string | null;
  minutos: number | null;
  modo: "soma" | "percentual";
  config: unknown;
  ordem: number;
};

const COLS_AVALIACAO = "id,slug,titulo,objetivo,minutos,modo,config,ordem";

export function useAutoavaliacoes() {
  return useQuery({
    queryKey: [CHAVE, "autoavaliacoes"],
    queryFn: async () =>
      ok(await supabase.from("diagnosticos_rapidos" as any).select(COLS_AVALIACAO).eq("publicado", true).order("ordem")) as unknown as Autoavaliacao[],
  });
}

export function useAutoavaliacao(slug: string | undefined) {
  return useQuery({
    queryKey: [CHAVE, "autoavaliacao", slug],
    enabled: !!slug,
    queryFn: async () => {
      const linhas = ok(await supabase.from("diagnosticos_rapidos" as any).select(COLS_AVALIACAO)
        .eq("slug", slug!).eq("publicado", true).limit(1)) as unknown as Autoavaliacao[];
      return linhas[0] ?? null;
    },
  });
}

export type RespostaSalva = { id: string; diagnostico_id: string; resultado: unknown; created_at: string };

export function useRespostas(diagnosticoId?: string) {
  const escopo = useEscopo();
  return useQuery({
    queryKey: [CHAVE, "respostas", escopo?.valor, diagnosticoId ?? "todas"],
    enabled: !!escopo,
    queryFn: async () => {
      let q = supabase.from("respostas_diagnostico" as any).select("id,diagnostico_id,resultado,created_at").eq(escopo!.coluna, escopo!.valor);
      if (diagnosticoId) q = q.eq("diagnostico_id", diagnosticoId);
      return ok(await q.order("created_at", { ascending: false }).limit(diagnosticoId ? 30 : 200)) as unknown as RespostaSalva[];
    },
  });
}

export function useResponder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { slug: string; respostas: Record<string, number> }) => {
      const r = ok(await supabase.rpc("responder_diagnostico_rapido" as any, { p_slug: v.slug, p_respostas: v.respostas }));
      const lido = ResultadoAutoavaliacao.safeParse(r);
      if (!lido.success) throw new Error("O resultado veio num formato inesperado. Tente de novo.");
      return lido.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [CHAVE, "respostas"] }),
  });
}

export function semPermissao(e: any) {
  return e?.code === "42501" || /row-level security|permission denied/i.test(e?.message ?? "");
}

// Nota no formato da autoavaliação: "7 de 12" (soma) ou "65%" (percentual)
export function textoNota(r: ResultadoAvaliacao, modo: string) {
  const n = Math.round(r.nota);
  return modo === "percentual" ? `${n}%` : `${n} de ${Math.round(r.maximo)}`;
}
