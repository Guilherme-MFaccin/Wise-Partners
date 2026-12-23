import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { toastErro } from "@/lib/erros";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Folha } from "@/components/kit/Folha";
import { Escolha } from "@/components/kit/Escolha";
import { atualizarApp, type ClienteDetalhe } from "./dados";

// O parceiro conta como está a venda de um cliente que a Wise apresentou. Uma pergunta, respostas em linguagem comum e, quando
// faz falta, mais um campo. A atualização vale depois da conferência da Wise.
const RESPOSTAS = [
  { valor: "em_contato", titulo: "Já conversamos" },
  { valor: "reuniao", titulo: "Marcamos ou fizemos a reunião" },
  { valor: "proposta", titulo: "Mandei a proposta" },
  { valor: "negociacao", titulo: "Estamos negociando" },
  { valor: "fechada", titulo: "Fechamos negócio" },
  { valor: "perdida", titulo: "Não avançou" },
];

export function ContarAndamento({ c, aberto, onClose }: { c: ClienteDetalhe; aberto: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [etapa, setEtapa] = useState("");
  const [dia, setDia] = useState("");
  const [valor, setValor] = useState("");
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    if (!aberto) return;
    setEtapa(RESPOSTAS.some((r) => r.valor === c.etapa) ? c.etapa! : "");
    setDia(c.reuniao_em ?? "");
    setValor(c.valor_base?.toString().replace(".", ",") ?? "");
  }, [aberto, c]);

  const numero = Number(valor.replace(/\./g, "").replace(",", "."));
  const falta = !etapa || (etapa === "reuniao" && !dia) || (etapa === "fechada" && !(numero > 0));

  async function enviar() {
    setSalvando(true);
    try {
      const { error } = await supabase.rpc("parceiro_atualizar_indicacao", {
        p_id: c.id,
        p: { etapa, valor_base: etapa === "fechada" ? numero : c.valor_base, data_reuniao: (etapa === "reuniao" ? dia : c.reuniao_em) || null, observacao: null },
      });
      if (error) throw error;
      toast.success("Obrigado. A Wise vai conferir e o andamento muda.");
      atualizarApp(qc);
      onClose();
    } catch (e) {
      toastErro(e);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onClose()}>
      <Folha>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Como está a venda?</DialogTitle>
          <DialogDescription>{c.cliente}</DialogDescription>
        </DialogHeader>
        <Escolha rotulo="Como está a venda" valor={etapa} aoMudar={setEtapa} opcoes={RESPOSTAS} />
        {etapa === "reuniao" && (
          <div className="space-y-1.5"><Label htmlFor="dia-reuniao">Dia da reunião</Label><Input id="dia-reuniao" type="date" className="h-12" value={dia} onChange={(e) => setDia(e.target.value)} /></div>
        )}
        {etapa === "fechada" && (
          <div className="space-y-1.5"><Label htmlFor="valor-venda">Valor da venda, em reais</Label>
            <Input id="valor-venda" inputMode="decimal" className="h-12" placeholder="15.000,00" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
        )}
        <Button size="lg" className="w-full" disabled={falta || salvando} onClick={enviar}>{salvando && <Loader2 className="animate-spin" aria-hidden />} Enviar</Button>
      </Folha>
    </Dialog>
  );
}
