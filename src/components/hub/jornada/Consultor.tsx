import { useState } from "react";
import { Mail, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { urlImagemEmpresa } from "@/lib/imagens";
import { cn } from "@/lib/utils";

// Quem acompanha a empresa na Wise (16/12/2026): foto, nome, e-mail, telefone e o botão que abre a conversa no WhatsApp.
// Sem foto (ou se ela não abrir), as iniciais. Sem telefone, só o e-mail.

export type ConsultorContato = { nome?: string | null; email?: string | null; telefone?: string | null; foto_caminho?: string | null };

/** Só os dígitos, com o 55 do Brasil quando o número vier sem ele */
export function numeroWhatsApp(telefone: string | null | undefined) {
  const d = (telefone ?? "").replace(/\D/g, "");
  if (!d) return null;
  return /^\d{10,11}$/.test(d) ? `55${d}` : d;
}

/** 5544998588389 vira (44) 99858-8389 */
export function telefoneLegivel(telefone: string | null | undefined) {
  const d = (numeroWhatsApp(telefone) ?? "").replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return telefone ?? "";
}

export function FotoPessoa({ nome, caminho, className }: { nome: string; caminho?: string | null; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  const url = !falhou ? urlImagemEmpresa(caminho) : null;
  const iniciais = nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return url ? (
    <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFalhou(true)}
      className={cn("size-16 shrink-0 rounded-full border border-border object-cover", className)} />
  ) : (
    <span aria-hidden className={cn("flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg font-semibold text-foreground", className)}>{iniciais}</span>
  );
}

export function CartaoConsultor({ consultor, empresa, className }: { consultor: ConsultorContato; empresa?: string | null; className?: string }) {
  const nome = consultor.nome ?? "Consultor da Wise";
  const whats = numeroWhatsApp(consultor.telefone);
  const primeiro = nome.split(" ")[0];
  const texto = `Olá, ${primeiro}! Aqui é da ${empresa ?? "empresa"}, pelo portal da Wise.`;
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-center", className)}>
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <FotoPessoa nome={nome} caminho={consultor.foto_caminho} />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">{nome}</p>
          <p className="text-sm text-muted-foreground">Consultor da Wise Makers</p>
          {consultor.email && (
            <a href={`mailto:${consultor.email}`}
              className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-[4px] text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Mail className="size-4 shrink-0" aria-hidden /><span className="truncate">{consultor.email}</span>
            </a>
          )}
          {whats && <p className="text-sm tabular-nums text-muted-foreground">{telefoneLegivel(consultor.telefone)}</p>}
        </div>
      </div>
      {whats && (
        <Button asChild className="shrink-0">
          <a href={`https://wa.me/${whats}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden />Falar no WhatsApp<span className="sr-only"> (abre em outra aba)</span>
          </a>
        </Button>
      )}
    </div>
  );
}
