import { useState } from "react";
import { Users } from "lucide-react";
import { cn } from "@/lib/utils";

// Foto do grupo de WhatsApp (cópia que o robô guardou no portal). Sem foto, um círculo neutro com o ícone de grupo; numa conversa
// particular (05/12/2026), as iniciais da pessoa.
const iniciais = (nome: string) => {
  const p = nome.replace(/[^\p{L}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};
export function FotoGrupo({ url, nome, tamanho = "md", className, pessoa }: {
  url?: string | null; nome: string; tamanho?: "sm" | "md" | "lg"; className?: string; pessoa?: boolean;
}) {
  const [falhou, setFalhou] = useState(false);
  const lado = tamanho === "lg" ? "size-16" : tamanho === "sm" ? "size-9" : "size-11";
  if (url && !falhou) {
    return <img src={url} alt="" onError={() => setFalhou(true)} className={cn("shrink-0 rounded-full bg-muted object-cover", lado, className)} title={nome} />;
  }
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full bg-muted text-muted-foreground", lado, className)}>
      {pessoa && iniciais(nome) ? <span className={cn("font-semibold", tamanho === "lg" ? "text-xl" : "text-sm")}>{iniciais(nome)}</span>
        : <Users className={tamanho === "lg" ? "size-7" : "size-5"} />}
    </span>
  );
}
