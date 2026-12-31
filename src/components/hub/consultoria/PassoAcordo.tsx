import { useId, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { data, semTravessao } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { useAcordoNaReuniao, type AcordoDoLead, type RespostaAcordo, type TipoAcordo } from "./acordo";

const MEIO: Record<NonNullable<RespostaAcordo["meio"]>, string> = { pagina: "pela página do link", portal: "pelo portal", reuniao: "na reunião" };

// Uma leitura da reunião: o texto para ler em voz alta, quem respondeu e Sim ou Não. Quem já respondeu antes aparece com o nome e a data.
export function PassoAcordo({ indicacaoId, tipo, acordo, pergunta, sugestao, depoisDoNao }: {
  indicacaoId: string; tipo: TipoAcordo; acordo: AcordoDoLead; pergunta: string; sugestao?: string | null; depoisDoNao: string;
}) {
  const id = useId();
  const r = acordo[tipo], t = acordo.textos[tipo];
  const registrar = useAcordoNaReuniao(indicacaoId);
  const [mudar, setMudar] = useState(false);
  const [digitado, setDigitado] = useState<string | null>(null);
  const [falta, setFalta] = useState(false);
  const nome = digitado ?? r.nome ?? sugestao ?? "";
  const respondido = r.aceitou !== null && !mudar;
  const responder = (aceitou: boolean) => {
    if (nome.trim().length < 2) { setFalta(true); document.getElementById(`${id}-nome`)?.focus(); return; }
    registrar.mutate({ tipo, aceitou, nome: semTravessao(nome.trim()) }, { onSuccess: () => setMudar(false) });
  };

  if (respondido) {
    return (
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-3 text-[0.9375rem] leading-snug">
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", r.aceitou ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              {r.aceitou ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
            </span>
            <span className="pt-0.5"><strong className="font-semibold">{r.aceitou ? "Sim." : "Não."}</strong> {[r.nome && `Resposta de ${r.nome}`, r.em && `em ${data(r.em)}`, r.meio && MEIO[r.meio]].filter(Boolean).join(" ")}.</span>
          </p>
          <Button variant="ghost" className="h-11 self-start max-sm:-ml-4" onClick={() => setMudar(true)}>Registrar outra resposta</Button>
        </div>
        {!r.aceitou && <p className="text-sm text-muted-foreground">{depoisDoNao}</p>}
        <Dobras><Dobra titulo="Ver o texto"><TextoLegal texto={`## ${t.titulo}\n\n${t.texto}`} comTitulo={false} className="text-foreground" /></Dobra></Dobras>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <div tabIndex={0} role="region" aria-label={`Texto para ler: ${t.titulo}`} className="max-h-[26rem] overflow-y-auto overscroll-contain rounded-[14px] bg-muted/60 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5">
        <TextoLegal texto={t.texto} comTitulo className="[&_h1]:text-[1.0625rem]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-nome`}>Quem respondeu</Label>
          <Input id={`${id}-nome`} className="h-12" value={nome} maxLength={160} placeholder="Nome e sobrenome" aria-invalid={falta || undefined} aria-describedby={falta ? `${id}-falta` : undefined}
            onChange={(e) => { setDigitado(e.target.value); setFalta(false); }} />
        </div>
        <div role="group" aria-labelledby={`${id}-p`}>
          <p id={`${id}-p`} className="mb-1.5 text-sm font-medium leading-none">{pergunta}</p>
          <div className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <Button key={String(v)} type="button" variant="outline" className="h-12 text-base" disabled={registrar.isPending} onClick={() => responder(v)}>
                {registrar.isPending && registrar.variables?.aceitou === v && <Loader2 className="animate-spin" aria-hidden />}{v ? "Sim" : "Não"}
              </Button>
            ))}
          </div>
        </div>
      </div>
      {falta && <p id={`${id}-falta`} role="alert" className="text-sm text-destructive">Escreva o nome de quem respondeu.</p>}
      {mudar && <Button variant="ghost" className="-ml-4 h-11" onClick={() => setMudar(false)}>Manter a resposta anterior</Button>}
    </div>
  );
}
