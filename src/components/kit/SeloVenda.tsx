import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

// Em que pé está a venda: amarelo enquanto o cliente avalia a proposta, verde com o tique quando ele fecha. O verde só aparece para quem fechou,
// e o texto e o tique dizem o mesmo que a cor. Curto de propósito: cabe em uma linha no cartão do quadro.
export type EstadoVenda = "proposta" | "fechou";

export function SeloVenda({ estado, className }: { estado: EstadoVenda; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-tight text-primary-foreground",
      estado === "fechou" ? "bg-menta-500" : "bg-espera", className)}>
      {estado === "fechou" && <Check className="size-3.5 shrink-0" strokeWidth={3} aria-hidden />}{estado === "fechou" ? "Fechou" : "Com proposta"}
    </span>
  );
}
