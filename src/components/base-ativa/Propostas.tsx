import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { ParceiroBusca } from "@/components/comum/ParceiroBusca";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { toastErro } from "@/lib/erros";
import { data, semTravessao } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Base Ativa com proposta feita (30/11/2026): a empresa recebeu a proposta do Base Ativa e está interessada, ainda sem contrato.
// Quando fechar, passa para a fila (Aguardando início) e a Gestão inicia o ciclo de lá.
type Proposta = { id: string; parceiro_id: string; proposta_em: string | null; observacao: string | null; created_at: string; parceiro: { nome_fantasia: string } | null };

export function usePropostasBaseAtiva() {
  return useQuery({
    queryKey: ["base-ativa", "propostas"],
    queryFn: async () => {
      const { data: d, error } = await supabase.from("ciclos_base_ativa")
        .select("id, parceiro_id, proposta_em, observacao, created_at, parceiro:parceiros(nome_fantasia)")
        .eq("estado", "proposta").order("created_at");
      if (error) throw error;
      return (d ?? []) as unknown as Proposta[];
    },
  });
}

export function PropostasBaseAtiva({ podeEditar }: { podeEditar: boolean }) {
  const q = usePropostasBaseAtiva();
  const qc = useQueryClient();
  const mudar = useMutation({
    mutationFn: async (v: { id: string; acao: "fila" | "tirar" }) => {
      const r = v.acao === "fila"
        ? await supabase.from("ciclos_base_ativa").update({ estado: "fila" }).eq("id", v.id)
        : await supabase.from("ciclos_base_ativa").delete().eq("id", v.id);
      if (r.error) throw r.error;
      return v.acao;
    },
    onSuccess: (acao) => { toast.success(acao === "fila" ? "Passou para Aguardando início." : "Proposta retirada."); qc.invalidateQueries({ queryKey: ["base-ativa"] }); },
    onError: toastErro,
  });
  if (q.isLoading) return <Carregando />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  if (!q.data?.length) return <Vazio titulo="Nenhuma proposta em aberto">Quem recebeu a proposta do Base Ativa e ainda não fechou aparece aqui.</Vazio>;
  return (
    <ul className="space-y-3">
      {q.data.map((p) => (
        <li key={p.id} className={cn(CLASSE_CARD, "flex flex-col gap-3 p-4 sm:flex-row sm:items-center")}>
          <div className="min-w-0 flex-1">
            <Link to={`/app/parceiros/${p.parceiro_id}`} className="font-semibold hover:text-menta-400">{p.parceiro?.nome_fantasia ?? "Empresa"}</Link>
            <p className="text-sm text-muted-foreground">{p.proposta_em ? `Proposta em ${data(p.proposta_em)}` : "Proposta feita, sem data registrada"}</p>
            {p.observacao && <p className="mt-1 whitespace-pre-wrap text-sm">{p.observacao}</p>}
          </div>
          {podeEditar && (
            <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="outline" disabled={mudar.isPending} onClick={() => mudar.mutate({ id: p.id, acao: "fila" })}><ArrowRight /> Fechou: passar para a fila</Button>
              <Button size="sm" variant="ghost" className="text-destructive" disabled={mudar.isPending} onClick={() => mudar.mutate({ id: p.id, acao: "tirar" })}><Trash2 /> Tirar</Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function AdicionarBaseAtiva({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const qc = useQueryClient();
  const [parceiro, setParceiro] = useState<string | null>(null);
  const [estado, setEstado] = useState<"proposta" | "fila">("proposta");
  const [quando, setQuando] = useState("");
  const [obs, setObs] = useState("");
  useEffect(() => { if (aberto) { setParceiro(null); setEstado("proposta"); setQuando(""); setObs(""); } }, [aberto]);
  const salvar = useMutation({
    mutationFn: async () => {
      if (!parceiro) throw new Error("Escolha a empresa.");
      const { error } = await supabase.from("ciclos_base_ativa").insert({
        parceiro_id: parceiro, estado, proposta_em: estado === "proposta" ? quando || null : null,
        observacao: obs.trim() ? semTravessao(obs.trim()) : null,
      });
      if (error) {
        if (/ciclo_ativo_por_parceiro|duplicate/i.test(error.message)) throw new Error("Esta empresa já está no Base Ativa.");
        throw error;
      }
    },
    onSuccess: () => { toast.success("Empresa adicionada ao Base Ativa."); qc.invalidateQueries({ queryKey: ["base-ativa"] }); fechar(); },
    onError: toastErro,
  });
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Adicionar ao Base Ativa</DialogTitle>
          <DialogDescription>Para a empresa que já recebeu a proposta ou que já fechou e espera o início do ciclo.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Empresa</Label><ParceiroBusca valor={parceiro} onChange={setParceiro} /></div>
          <RadioGroup value={estado} onValueChange={(v) => setEstado(v as "proposta" | "fila")} className="space-y-2" aria-label="Situação">
            <label className="flex cursor-pointer items-start gap-2 text-sm"><RadioGroupItem value="proposta" className="mt-0.5" />
              <span><span className="font-medium">Proposta feita</span><span className="block text-muted-foreground">Está interessada, ainda sem contrato.</span></span></label>
            <label className="flex cursor-pointer items-start gap-2 text-sm"><RadioGroupItem value="fila" className="mt-0.5" />
              <span><span className="font-medium">Aguardando início</span><span className="block text-muted-foreground">Já fechou e espera o início do ciclo.</span></span></label>
          </RadioGroup>
          {estado === "proposta" && (
            <div className="space-y-1.5"><Label htmlFor="ba-data">Data da proposta (opcional)</Label><Input id="ba-data" type="date" value={quando} onChange={(e) => setQuando(e.target.value)} /></div>
          )}
          <div className="space-y-1.5"><Label htmlFor="ba-obs">Observação (opcional)</Label>
            <Textarea id="ba-obs" rows={3} maxLength={1000} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: falta enviar o contrato" /></div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={fechar}>Cancelar</Button>
          <Button disabled={salvar.isPending || !parceiro} onClick={() => salvar.mutate()}>{salvar.isPending && <Loader2 className="animate-spin" />}Adicionar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
