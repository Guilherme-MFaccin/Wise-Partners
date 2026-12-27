import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { copiarTexto } from "@/components/kit/TextoPronto";
import { Button } from "@/components/ui/button";

// O texto pronto em tamanho pequeno, para quando há mais de um na tela (o grande é o TextoPronto): o que é, copiar e, se a pessoa quiser conferir, o texto inteiro.
export function TextoParaCopiar({ titulo, detalhe, texto, extra }: { titulo: string; detalhe: string; texto: string; extra?: ReactNode }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    if (!(await copiarTexto(texto))) return;
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }
  return (
    <article className="flex min-w-0 flex-col rounded-[18px] border border-border bg-card p-5">
      <h3 className="text-base font-semibold tracking-[-0.012em]">{titulo}</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detalhe}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="h-11" onClick={copiar}>{copiado ? <Check aria-hidden /> : <Copy aria-hidden />}<span aria-live="polite">{copiado ? "Copiado" : "Copiar"}</span></Button>
        {extra}
      </div>
      <details className="group mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-[10px] text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          Ver o texto<ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <p className="mt-1 max-h-80 select-text overflow-y-auto whitespace-pre-line break-words rounded-[14px] bg-muted px-4 py-3 text-sm leading-relaxed" tabIndex={0}>{texto}</p>
      </details>
    </article>
  );
}
