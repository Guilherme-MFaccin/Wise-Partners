import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Carregando } from "@/components/comum/Estados";

// Aulas do minicurso "Como vender a Wise Makers" (em texto), para ler direto na página: O que a Wise faz e Links do time.
// A fonte é a mesma trilha da Capacitação (trilhas e trilha_modulos, chave como_vender).
type Modulo = { id: string; ordem: number; titulo: string; texto: string | null };

export function useAulasWise() {
  return useQuery({
    queryKey: ["aulas-wise"], staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("aulas_wise" as any);
      if (error) throw error;
      return (data ?? []) as Modulo[];
    },
  });
}

export function AulasWise() {
  const q = useAulasWise();
  if (q.isLoading) return <Carregando />;
  if (q.error || !q.data?.length) return <p className="text-sm text-muted-foreground">As aulas aparecem aqui assim que forem publicadas.</p>;
  return (
    <ol className="space-y-2">
      {q.data.map((m, i) => (
        <li key={m.id}>
          <details className="group rounded-[14px] border border-white/10 bg-card open:border-menta-500/30">
            <summary className="pressionavel flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-menta-500/15 text-sm font-semibold tabular-nums text-menta-400">{i + 1}</span>
              <span className="min-w-0 flex-1 font-semibold">{m.titulo}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
            </summary>
            <div className="whitespace-pre-line px-4 pb-5 pl-14 text-[0.9375rem] leading-relaxed">{m.texto}</div>
          </details>
        </li>
      ))}
    </ol>
  );
}
