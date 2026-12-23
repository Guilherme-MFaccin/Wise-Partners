import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

// Um link para copiar: o endereço inteiro à vista (um toque seleciona tudo) e o botão. Nada além disso.
export function LinkCopiavel({ link, rotulo = "Seu link" }: { link: string; rotulo?: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch { toast.error("Não foi possível copiar agora. Selecione o link e copie."); }
  }
  return (
    <div>
      <p className="text-sm font-medium text-muted-foreground">{rotulo}</p>
      <p className="mt-1.5 select-all break-all rounded-[14px] bg-muted px-4 py-3 text-base font-medium leading-snug">{link}</p>
      <Button size="lg" className="mt-3 h-12 w-full text-base" onClick={copiar}>
        {copiado ? <Check aria-hidden /> : <Copy aria-hidden />}<span aria-live="polite">{copiado ? "Link copiado" : "Copiar link"}</span>
      </Button>
    </div>
  );
}
