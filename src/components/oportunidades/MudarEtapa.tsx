import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Folha } from "@/components/kit/Folha";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { hojeISO } from "@/lib/formato";
import { ETAPAS_DO_FUNIL, FUNIL_DO_SENTIDO, NOME_ETAPA, PRODUTOS, useMudarEtapa, type Etapa, type Oportunidade, type Produto } from "./dados";

// Troca de etapa de uma oportunidade. Reunião pede a data, coleta de dados pede até quando o cliente manda, plano de ação
// pede (se já houver) o dia da apresentação, nutrição pede o próximo contato e perda pede o motivo; as outras etapas
// mudam direto. Fechar uma venda da Wise pede o que foi vendido. O banco cria as tarefas da etapa nova e fecha as da anterior.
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
    if (PEDE_DADO.includes(etapa) || (etapa === "fechada" && o.sentido === "parceiro_para_grupo")) { setPedido({ o, etapa }); return; }
    mudar.mutate({ id: o.id, etapa }, { onSuccess: () => toast.success(`${o.cliente?.razao_social ?? "Oportunidade"}: ${NOME_ETAPA[FUNIL_DO_SENTIDO[o.sentido]][etapa]}. A próxima tarefa já foi criada.`) });
  }
  const dialogo = <DadosDaEtapa pedido={pedido} onClose={() => setPedido(null)} />;
  return { escolher, dialogo, pendente: mudar.isPending };
}

function DadosDaEtapa({ pedido, onClose }: { pedido: { o: Oportunidade; etapa: Etapa } | null; onClose: () => void }) {
  const mudar = useMudarEtapa();
  const [valor, setValor] = useState("");
  const [produto, setProduto] = useState<Produto>("acompanhada");
  useEffect(() => {
    if (!pedido) return;
    const { o, etapa } = pedido;
    setProduto(o.produto ?? "acompanhada");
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
    fechada: { titulo: "O que foi vendido?", desc: `A venda para ${cliente} passa para Fechada. O valor e o contrato entram depois, em Contrato, valor e comissão.`, rotulo: "" },
  }[etapa as "reuniao" | "dados" | "plano" | "nutricao" | "perdida" | "fechada"];
  const valido = etapa === "perdida" ? valor.trim().length >= 3 : etapa === "plano" || etapa === "fechada" ? true : !!valor;
  const salvar = () => mudar.mutate(
    {
      id: o.id, etapa, data_reuniao: etapa === "reuniao" ? valor : undefined, nutricao_ate: etapa === "nutricao" ? valor : undefined,
      motivo_perda: etapa === "perdida" ? valor : undefined, dados_ate: etapa === "dados" ? valor : undefined,
      devolutiva_em: etapa === "plano" && valor ? valor : undefined, produto: etapa === "fechada" ? produto : undefined,
    },
    { onSuccess: () => { toast.success(`${cliente}: ${nomes[etapa]}.`); onClose(); } },
  );
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <Folha>
        <DialogHeader className="text-left">
          <DialogTitle>{textos.titulo}</DialogTitle>
          <DialogDescription>{textos.desc}</DialogDescription>
        </DialogHeader>
        {etapa === "perdida" && wise && (
          <p className="rounded-[14px] bg-muted/60 p-3.5 text-sm leading-relaxed">Se a consultoria já começou, ela continua: o plano, as tarefas e o acesso ao portal seguem até o fim do prazo.</p>
        )}
        {etapa === "fechada" ? <EscolhaProduto valor={produto} onChange={setProduto} /> : <div className="space-y-1.5">
          <Label htmlFor="etapa-dado">{textos.rotulo}</Label>
          {etapa === "perdida" ? (
            <Textarea id="etapa-dado" value={valor} onChange={(e) => setValor(e.target.value)} maxLength={500} rows={3}
              placeholder="Ex.: sem orçamento até março; escolheu outra consultoria" />
          ) : (
            <Input id="etapa-dado" type="date" value={valor} onChange={(e) => setValor(e.target.value)}
              min={etapa === "nutricao" || etapa === "dados" || etapa === "plano" ? hojeISO() : undefined} />
          )}
        </div>}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valido || mudar.isPending} onClick={salvar}>{mudar.isPending && <Loader2 className="animate-spin" />} Mover para {nomes[etapa]}</Button>
        </DialogFooter>
      </Folha>
    </Dialog>
  );
}

function EscolhaProduto({ valor, onChange }: { valor: Produto; onChange: (p: Produto) => void }) {
  return (
    <RadioGroup value={valor} onValueChange={(v) => onChange(v as Produto)} aria-label="O que foi vendido" className="gap-2">
      {PRODUTOS.map((p) => (
        <Label key={p.id} htmlFor={`prod-${p.id}`} className="flex cursor-pointer items-start gap-3 rounded-[14px] border border-border p-4 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
          <RadioGroupItem value={p.id} id={`prod-${p.id}`} className="mt-0.5" />
          <span className="min-w-0"><span className="block text-[0.9375rem] font-medium leading-snug">{p.nome}</span><span className="mt-1 block text-sm font-normal leading-snug text-muted-foreground">{p.detalhe}</span></span>
        </Label>
      ))}
    </RadioGroup>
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
