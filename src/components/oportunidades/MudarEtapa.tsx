import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { hojeISO } from "@/lib/formato";
import { ETAPAS_DO_FUNIL, FUNIL_DO_SENTIDO, NOME_ETAPA, useMudarEtapa, type Etapa, type Oportunidade } from "./dados";

// Troca de etapa de uma oportunidade. Reunião pede a data, coleta de dados pede até quando o cliente manda, plano de ação
// pede (se já houver) o dia da apresentação, nutrição pede o próximo contato e perda pede o motivo; as outras etapas
// mudam direto. O banco cria as tarefas da etapa nova e fecha as da anterior.
const PEDE_DADO: Etapa[] = ["reuniao", "dados", "plano", "nutricao", "perdida"];
const somarDias = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const somarDiasUteis = (n: number) => {
  const d = new Date();
  while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) n--; }
  return d.toISOString().slice(0, 10);
};

export function useTrocaDeEtapa() {
  const mudar = useMudarEtapa();
  const [pedido, setPedido] = useState<{ o: Oportunidade; etapa: Etapa } | null>(null);
  function escolher(o: Oportunidade, etapa: Etapa) {
    if (etapa === o.etapa) return;
    if (PEDE_DADO.includes(etapa)) { setPedido({ o, etapa }); return; }
    mudar.mutate({ id: o.id, etapa }, { onSuccess: () => toast.success(`${o.cliente?.razao_social ?? "Oportunidade"}: ${NOME_ETAPA[FUNIL_DO_SENTIDO[o.sentido]][etapa]}. A próxima tarefa já foi criada.`) });
  }
  const dialogo = <DadosDaEtapa pedido={pedido} onClose={() => setPedido(null)} />;
  return { escolher, dialogo, pendente: mudar.isPending };
}

function DadosDaEtapa({ pedido, onClose }: { pedido: { o: Oportunidade; etapa: Etapa } | null; onClose: () => void }) {
  const mudar = useMudarEtapa();
  const [valor, setValor] = useState("");
  useEffect(() => {
    if (!pedido) return;
    const { o, etapa } = pedido;
    setValor(
      etapa === "reuniao" ? o.data_reuniao ?? hojeISO()
        : etapa === "dados" ? o.dados_ate ?? somarDiasUteis(5)
          : etapa === "plano" ? o.devolutiva_em ?? ""
            : etapa === "nutricao" ? somarDias(30) : "",
    );
  }, [pedido]);
  if (!pedido) return null;
  const { o, etapa } = pedido;
  const nomes = NOME_ETAPA[FUNIL_DO_SENTIDO[o.sentido]];
  const cliente = o.cliente?.razao_social ?? "o cliente";
  const wise = o.sentido === "parceiro_para_grupo";
  const textos = {
    reuniao: wise
      ? { titulo: "Data do diagnóstico", desc: `Quando é (ou foi) o Diagnóstico Comercial 360 com ${cliente}? Na véspera nascem as tarefas de preparar e confirmar.`, rotulo: "Data" }
      : { titulo: "Data da reunião", desc: `Quando é (ou foi) a reunião com ${cliente}? A tarefa de conduzir a reunião fica para esse dia.`, rotulo: "Data" },
    dados: { titulo: "Prazo dos dados", desc: `Até quando ${cliente} manda os dados no grupo? Nesse dia nasce a tarefa de conferir, e o follow-up cobra se não chegarem.`, rotulo: "Dados até" },
    plano: { titulo: "Apresentação do plano", desc: `Já está marcado o dia de apresentar o plano de ação a ${cliente}? Se ainda não, deixe em branco e a tarefa de combinar a data fica aberta.`, rotulo: "Apresentação (opcional)" },
    nutricao: { titulo: "Próximo contato da nutrição", desc: `Quando retomar o contato com ${cliente}? Nesse dia nasce a tarefa de retomar.`, rotulo: "Retomar em" },
    perdida: { titulo: "Motivo da perda", desc: `Por que a venda para ${cliente} não vai seguir? O motivo fica no histórico.`, rotulo: "Motivo" },
  }[etapa as "reuniao" | "dados" | "plano" | "nutricao" | "perdida"];
  const valido = etapa === "perdida" ? valor.trim().length >= 3 : etapa === "plano" ? true : !!valor;
  const salvar = () => mudar.mutate(
    {
      id: o.id, etapa, data_reuniao: etapa === "reuniao" ? valor : undefined, nutricao_ate: etapa === "nutricao" ? valor : undefined,
      motivo_perda: etapa === "perdida" ? valor : undefined, dados_ate: etapa === "dados" ? valor : undefined,
      devolutiva_em: etapa === "plano" && valor ? valor : undefined,
    },
    { onSuccess: () => { toast.success(`${cliente}: ${nomes[etapa]}.`); onClose(); } },
  );
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{textos.titulo}</DialogTitle>
          <DialogDescription>{textos.desc}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="etapa-dado">{textos.rotulo}</Label>
          {etapa === "perdida" ? (
            <Textarea id="etapa-dado" value={valor} onChange={(e) => setValor(e.target.value)} maxLength={500} rows={3}
              placeholder="Ex.: sem orçamento até março; escolheu outra consultoria" />
          ) : (
            <Input id="etapa-dado" type="date" value={valor} onChange={(e) => setValor(e.target.value)}
              min={etapa === "nutricao" || etapa === "dados" || etapa === "plano" ? hojeISO() : undefined} />
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valido || mudar.isPending} onClick={salvar}>{mudar.isPending && <Loader2 className="animate-spin" />} Mover para {nomes[etapa]}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Seletor de etapa (teclado e leitor de tela; no quadro o cartão também pode ser arrastado)
export function SeletorEtapaOportunidade({ o, aoEscolher, className, rotulo }: {
  o: Oportunidade; aoEscolher: (e: Etapa) => void; className?: string; rotulo?: string;
}) {
  const nomes = NOME_ETAPA[FUNIL_DO_SENTIDO[o.sentido]];
  return (
    <Select value={o.etapa} onValueChange={(v) => aoEscolher(v as Etapa)}>
      <SelectTrigger className={className} aria-label={rotulo ?? `Etapa de ${o.cliente?.razao_social ?? "oportunidade"}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ETAPAS_DO_FUNIL[FUNIL_DO_SENTIDO[o.sentido]].map((e) => <SelectItem key={e} value={e}>{nomes[e]}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
