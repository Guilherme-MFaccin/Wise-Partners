import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ok } from "@/lib/erros";

// As vagas de consultoria sem custo (31/12/2026, migração 113). O número vem sempre do banco, por vagas_publico: nunca escreva 50 no código.

export type Vagas = { total: number; restam: number; gratis: boolean };
export const EsquemaVagas = z.object({ total: z.number().int().nonnegative(), restam: z.number().int().nonnegative(), gratis: z.boolean() });

export async function carregarVagas(): Promise<Vagas> {
  return EsquemaVagas.parse(ok(await supabase.rpc("vagas_publico" as any))) as Vagas;
}

export function useVagas() {
  return useQuery({ queryKey: ["vagas-publico"], queryFn: carregarVagas, staleTime: 5 * 60_000, retry: 1 });
}

/** O texto da oferta em duas partes: a frase e o destaque. Sem os números (carregando ou com erro), a frase sai sem eles. */
export function fraseVagas(v: Vagas | null | undefined): { frase: string; destaque: string | null } {
  if (!v) return { frase: "Consultoria gratuita para as primeiras empresas.", destaque: null };
  if (!v.gratis) return { frase: `As ${v.total} vagas de consultoria sem custo já foram usadas. O consultor passa o valor na conversa.`, destaque: null };
  return {
    frase: `Consultoria gratuita para as ${v.total} primeiras empresas.`,
    destaque: v.restam === 0 ? "As últimas vagas estão reservadas." : v.restam === 1 ? "Resta 1." : `Restam ${v.restam}.`,
  };
}
