import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Copia e avisa. Devolve se deu certo, para a tela seguir. */
export async function copiarTexto(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true; }
  catch { toast.error("Não foi possível copiar agora. Selecione o texto e copie."); return false; }
}

// Um texto longo, pronto para levar a outro lugar (o Claude, um e-mail): o documento à vista e um botão só, que copia tudo.
// falta: o que ainda não foi preenchido. Copiar continua possível, mas o recado aparece antes.
export function TextoPronto({ titulo, texto, falta = [], rotulo = "Copiar tudo", children, className }: {
  titulo: string; texto: string; falta?: string[]; rotulo?: string; children?: ReactNode; className?: string;
}) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    if (!(await copiarTexto(texto))) return;
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }
  return (
    <section aria-label={titulo} className={cn("sombra-cartao flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-border bg-card", className)}>
      <div className="p-4 sm:p-5">
        <h2 className="text-lg font-semibold tracking-[-0.012em]">{titulo}</h2>
        <Button size="lg" className="mt-3 h-12 w-full text-base" onClick={copiar}>
          {copiado ? <Check aria-hidden /> : <Copy aria-hidden />}<span aria-live="polite">{copiado ? "Copiado" : rotulo}</span>
        </Button>
        {falta.length > 0 && <p className="mt-3 text-sm text-muted-foreground">Falta preencher: {falta.join(", ")}.</p>}
      </div>
      <pre tabIndex={0} aria-label={`Texto: ${titulo}`} className="max-h-[32rem] min-h-48 flex-1 overflow-y-auto overscroll-contain whitespace-pre-wrap break-words border-t border-border bg-muted/40 p-4 font-sans text-[0.8125rem] leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:p-5">{texto}</pre>
      {children && <div className="border-t border-border p-4 sm:p-5">{children}</div>}
    </section>
  );
}
