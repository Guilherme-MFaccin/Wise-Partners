import { useEffect, type ReactNode } from "react";
import { definirTituloTela } from "@/lib/tituloTela";

export function Cabecalho({ titulo, descricao, acoes }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode }) {
  // O nome da tela vai para a aba do navegador e para o leitor de tela
  useEffect(() => definirTituloTela(titulo), [titulo]);
  return (
    <div className="mb-6 flex flex-col gap-3 baixa:!mb-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] font-bold leading-[1.1] tracking-[-0.024em] sm:text-[2.125rem] baixa:!text-2xl">{titulo}</h1>
        {descricao && <p className="mt-2 max-w-[68ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}
