import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Folha } from "@/components/kit/Folha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatarCnpj, semTravessao, somenteDigitos } from "@/lib/formato";
import { useAdicionarUnidade } from "./dados";

// Mais uma unidade da mesma empresa (01/2027): vira outro cartão, com a própria reunião, o próprio plano e a própria vaga.
export function UnidadeDialog({ indicacaoId, cliente, aoFechar }: { indicacaoId: string; cliente: string; aoFechar: () => void }) {
  const ir = useNavigate();
  const adicionar = useAdicionarUnidade();
  const [nome, setNome] = useState("");
  const [cnpj, setCnpj] = useState("");
  const digitos = somenteDigitos(cnpj), cnpjOk = !digitos || digitos.length === 14;
  const pronto = nome.trim().length >= 2 && cnpjOk;
  return (
    <Dialog open onOpenChange={(v) => { if (!v && !adicionar.isPending) aoFechar(); }}>
      <Folha>
        <form className="space-y-5" onSubmit={(e) => {
          e.preventDefault();
          if (pronto) adicionar.mutate({ indicacaoId, unidade: semTravessao(nome.trim()), cnpj: digitos || null }, { onSuccess: (id) => { toast.success(`Unidade ${nome.trim()} adicionada. Marque a reunião dela.`); aoFechar(); ir(`/app/oportunidades/o/${id}`); } });
        }}>
          <DialogHeader className="text-left">
            <DialogTitle>Adicionar unidade</DialogTitle>
            <DialogDescription>Cada unidade de {cliente} tem a própria reunião, o próprio plano e ocupa uma vaga.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="un-nome">Nome da unidade</Label>
            <Input id="un-nome" className="h-11" value={nome} maxLength={120} placeholder="A cidade ou o bairro" autoComplete="off" onChange={(e) => setNome(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="un-cnpj">CNPJ <span className="font-normal text-muted-foreground">(opcional)</span></Label>
            <Input id="un-cnpj" className="h-11 tabular-nums" inputMode="numeric" value={cnpj} maxLength={18} autoComplete="off" aria-invalid={!cnpjOk || undefined} aria-describedby={cnpjOk ? undefined : "un-cnpj-erro"}
              onChange={(e) => setCnpj(e.target.value)} onBlur={() => { if (digitos.length === 14) setCnpj(formatarCnpj(digitos)); }} />
            {!cnpjOk && <p id="un-cnpj-erro" className="text-sm text-muted-foreground">O CNPJ tem 14 números.</p>}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" className="h-11" disabled={adicionar.isPending} onClick={aoFechar}>Cancelar</Button>
            <Button type="submit" className="h-11" disabled={!pronto || adicionar.isPending}>{adicionar.isPending && <Loader2 className="animate-spin" aria-hidden />} Adicionar</Button>
          </DialogFooter>
        </form>
      </Folha>
    </Dialog>
  );
}
