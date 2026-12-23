import { Mail, MessageCircle } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { FotoPessoa } from "@/components/hub/jornada/Consultor";
import { linkDoContato } from "@/lib/whatsapp";
import type { Contato } from "./dados";

export function BotaoContato({ contato, texto, rotulo, ...resto }: { contato: Contato | undefined; texto: string; rotulo?: string } & Omit<ButtonProps, "asChild">) {
  const href = linkDoContato(contato, texto);
  if (!href) return null;
  const whats = href.startsWith("https");
  return (
    <Button asChild {...resto}>
      <a href={href} target={whats ? "_blank" : undefined} rel="noreferrer">
        {whats ? <MessageCircle aria-hidden /> : <Mail aria-hidden />} {rotulo ?? `Falar com ${contato!.nome.split(" ")[0]}`}{whats && <span className="sr-only"> (abre o WhatsApp)</span>}
      </a>
    </Button>
  );
}

// Quem atende o parceiro na Wise, com o botão da conversa
export function CartaoContato({ contato, texto }: { contato: Contato | undefined; texto: string }) {
  if (!contato) return null;
  return (
    <section aria-label="Seu contato na Wise" className="flex flex-wrap items-center gap-3 rounded-[18px] border border-border bg-card p-4">
      <FotoPessoa nome={contato.nome} caminho={contato.foto} className="size-11 text-sm" />
      <div className="min-w-0 flex-1">
        <p className="break-words text-[0.9375rem] font-medium">{contato.nome}</p>
        <p className="text-[0.8125rem] text-muted-foreground">Atende você</p>
      </div>
      <BotaoContato contato={contato} texto={texto} rotulo="Conversar" variant="outline" />
    </section>
  );
}
