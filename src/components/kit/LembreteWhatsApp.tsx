import { useState, type ReactNode } from "react";
import { Check, CheckCheck, Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { FundoBanner } from "@/components/kit/Quadro";
import { Button } from "@/components/ui/button";
import { linkWhatsApp } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

// Faixa que lembra o parceiro de chamar o cliente (27/12/2026): o celular mostra a mensagem pronta, com o logo do cliente quando há um.
export function LembreteWhatsApp({ nome, logo, titulo, texto, destaque, className }: { nome: string; logo?: string | null; titulo: string; texto: string; destaque?: ReactNode; className?: string }) {
  const [copiada, setCopiada] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiada(true);
      setTimeout(() => setCopiada(false), 2000);
    } catch { toast.error("Não foi possível copiar agora. Tente de novo."); }
  }
  return (
    <section aria-labelledby="t-lembrete" className={cn("relative isolate flex overflow-hidden rounded-[28px] text-puro", className)}>
      <FundoBanner foto="/landing/evento.webp" />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 py-6 pl-5 pr-3 sm:py-9 sm:pl-10">
        <div>
          <h2 id="t-lembrete" className="max-w-[28ch] text-balance text-[1.0625rem] font-semibold leading-snug tracking-[-0.012em] sm:text-xl">{titulo}</h2>
          {destaque && <p className="mt-2.5 max-w-[17ch] text-balance font-display text-xl font-bold leading-[1.12] tracking-[-0.024em] sm:text-[2rem]">{destaque}</p>}
        </div>
        <div className="flex gap-1 sm:gap-2">
          <Button asChild className="shrink-0 px-4">
            <a href={linkWhatsApp(texto)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Mandar<span className="sr-only"> esta mensagem no WhatsApp: {texto} (abre em outra aba)</span></a>
          </Button>
          <Button size="icon" variant="ghost" onClick={copiar} aria-label={copiada ? "Mensagem copiada" : "Copiar a mensagem"} className="shrink-0 text-puro hover:bg-puro/10 hover:text-puro">
            {copiada ? <Check aria-hidden /> : <Copy aria-hidden />}
          </Button>
        </div>
      </div>
      {/* O celular sai pela borda de baixo da faixa. Só imagem: a mensagem está no nome do botão. As cores são as do WhatsApp escuro. */}
      <div aria-hidden className="mr-4 mt-4 w-[8.25rem] shrink-0 self-end min-[360px]:w-[9.25rem] min-[400px]:w-[10.5rem] overflow-hidden rounded-t-[20px] border-[3px] border-b-0 border-[#2b2f31] bg-[#0b141a] sm:mr-8 sm:w-60">
        <div className="flex items-center gap-2 bg-[#1f2c33] px-2.5 py-2">
          <AvatarEmpresa nome={nome} caminho={logo ?? null} tamanho="xs" className="!size-6 !rounded-full !border-0" />
          <span className="min-w-0 truncate text-[0.6875rem] font-semibold text-[#e9edef] sm:text-xs">{nome}</span>
        </div>
        <div className="px-2 pb-3 pt-2.5">
          <p className="ml-auto w-[94%] rounded-[10px] rounded-tr-[3px] bg-[#005c4b] px-2.5 py-1.5 text-[0.625rem] leading-[1.4] text-[#e9edef] sm:text-xs">
            {texto}
            <CheckCheck className="ml-1 inline size-3 text-[#53bdeb]" />
          </p>
        </div>
      </div>
    </section>
  );
}
