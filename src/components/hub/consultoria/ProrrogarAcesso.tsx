import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Folha } from "@/components/kit/Folha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ok, toastErro } from "@/lib/erros";
import { data, hojeISO } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Até quando a empresa entra no portal (migração 113): 6 meses depois do começo do plano. O gerente pode dar mais tempo.
const Ate = z.object({ consultoria_ate: z.string().nullable() }).nullable();
const chave = (id: string) => ["projeto", id, "acesso-ate"];

export function ProrrogarAcesso({ empresaId, empresa, pode }: { empresaId: string; empresa: string; pode: boolean }) {
  const [aberto, setAberto] = useState(false);
  const q = useQuery({
    queryKey: chave(empresaId),
    queryFn: async () => Ate.parse(ok(await supabase.from("parceiros").select("consultoria_ate" as "*").eq("id", empresaId).maybeSingle()))?.consultoria_ate ?? null,
  });
  if (q.isLoading) return <div role="status" aria-label="Carregando o prazo do acesso" className="mb-5 h-14 rounded-[18px] bg-muted/60 motion-safe:animate-pulse" />;
  // Sem data, a empresa ainda não começou o plano: não há prazo para mostrar
  if (!q.error && !q.data) return null;
  const hoje = hojeISO(), ate = q.data ?? "";
  const dias = Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86_400_000);
  const acabou = dias < 0, perto = dias >= 0 && dias <= 30;
  return (
    <div className={cn("mb-5 flex flex-col gap-3 rounded-[18px] border px-5 py-4 sm:flex-row sm:items-center sm:justify-between", acabou || perto ? "border-warning/50 bg-warning/10" : "border-border bg-card")}>
      {q.error ? <p role="alert" className="text-sm">O prazo do acesso não carregou agora.</p> : (
        <p className="text-[0.9375rem] leading-snug"><strong className="font-semibold">{acabou ? `O acesso ao portal terminou em ${data(ate)}.` : `Acesso ao portal até ${data(ate)}.`}</strong>{perto && ` ${dias === 0 ? "Termina hoje." : dias === 1 ? "Falta 1 dia." : `Faltam ${dias} dias.`}`}</p>
      )}
      {q.error ? <Button variant="outline" className="h-11 shrink-0" onClick={() => q.refetch()}>Tentar de novo</Button> : pode && <Button variant="outline" className="h-11 shrink-0" onClick={() => setAberto(true)}>Prorrogar</Button>}
      {aberto && <Dialogo empresaId={empresaId} empresa={empresa} ate={ate} hoje={hoje} aoFechar={() => setAberto(false)} />}
    </div>
  );
}

const maisMeses = (iso: string, n: number) => {
  const [a, m, d] = iso.split("-").map(Number), ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10);
};

function Dialogo({ empresaId, empresa, ate, hoje, aoFechar }: { empresaId: string; empresa: string; ate: string; hoje: string; aoFechar: () => void }) {
  const qc = useQueryClient();
  const base = ate > hoje ? ate : hoje;
  const [dia, setDia] = useState(() => maisMeses(base, 1));
  const salvar = useMutation({
    mutationFn: async () => { ok(await supabase.rpc("consultoria_prorrogar" as any, { p_empresa: empresaId, p_ate: dia } as any)); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: chave(empresaId) }); toast.success(`${empresa} usa o portal até ${data(dia)}.`); aoFechar(); },
    onError: toastErro,
  });
  const valido = !!dia && dia >= hoje;
  return (
    <Dialog open onOpenChange={(v) => { if (!v && !salvar.isPending) aoFechar(); }}>
      <Folha>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (valido) salvar.mutate(); }}>
          <DialogHeader className="text-left">
            <DialogTitle>Até quando {empresa} usa o portal?</DialogTitle>
            <DialogDescription>Hoje o acesso vai até {data(ate)}. O plano e as tarefas continuam como estão.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-2">
            {[1, 3, 6].map((n) => { const d = maisMeses(base, n); return <Button key={n} type="button" variant="outline" aria-pressed={dia === d} className={cn("h-11", dia === d && "border-primary bg-primary/5")} onClick={() => setDia(d)}>{n === 1 ? "1 mês" : `${n} meses`}</Button>; })}
          </div>
          <div className="space-y-1.5"><Label htmlFor="pr-ate">Novo prazo</Label><Input id="pr-ate" type="date" className="h-11" min={hoje} value={dia} onChange={(e) => setDia(e.target.value)} /></div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" className="h-11" disabled={salvar.isPending} onClick={aoFechar}>Cancelar</Button>
            <Button type="submit" className="h-11" disabled={!valido || salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" aria-hidden />} Prorrogar</Button>
          </DialogFooter>
        </form>
      </Folha>
    </Dialog>
  );
}
