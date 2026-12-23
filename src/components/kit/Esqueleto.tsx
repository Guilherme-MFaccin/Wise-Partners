import { cn } from "@/lib/utils";

// Esqueletos com a forma do que vai chegar, para a tela não pular quando os dados entram.
export function Bloco({ className }: { className?: string }) {
  return <div className={cn("rounded-[18px] border border-border bg-card motion-safe:animate-pulse", className)} />;
}

export function EsqueletoTela({ blocos = ["h-44", "h-72"], rotulo = "Carregando" }: { blocos?: string[]; rotulo?: string }) {
  return (
    <div className="space-y-5" role="status" aria-label={rotulo}>
      {blocos.map((b, i) => <Bloco key={i} className={b} />)}
    </div>
  );
}
