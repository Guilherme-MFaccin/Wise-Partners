import { Ticket } from "lucide-react";
import { fraseVagas, useVagas } from "@/hooks/useVagas";
import { cn } from "@/lib/utils";

// Quantas vagas de consultoria sem custo ainda existem. Os números vêm do banco (useVagas); carregando ou com erro, fica só a frase.
// compacto: uma linha de texto, sem quadro, para caber dentro de um cartão ou de um banner.
// tom "foto": texto branco literal, para usar sobre foto ou cor escura que não muda com o tema.
export function VagasConsultoria({ compacto = false, tom = "tema", className }: { compacto?: boolean; tom?: "tema" | "foto"; className?: string }) {
  const { data } = useVagas();
  const { frase, destaque } = fraseVagas(data);
  const foto = tom === "foto";
  const texto = <>{frase}{destaque && <> <strong className={cn("whitespace-nowrap font-semibold tabular-nums", foto ? "text-puro" : "text-menta-400")}>{destaque}</strong></>}</>;
  if (compacto) return <p data-vagas className={cn("text-sm leading-snug", foto ? "text-puro/85" : "text-muted-foreground", className)}>{texto}</p>;
  return (
    <p data-vagas className={cn("flex w-fit max-w-full items-center gap-3 rounded-[16px] border px-4 py-3 text-[0.9375rem] leading-snug",
      foto ? "border-puro/25 bg-neutro-1000/40 text-puro" : "border-menta-500/40 bg-menta-500/10 text-foreground", className)}>
      <Ticket className={cn("size-5 shrink-0", foto ? "text-puro" : "text-menta-400")} aria-hidden />
      <span className="min-w-0">{texto}</span>
    </p>
  );
}
