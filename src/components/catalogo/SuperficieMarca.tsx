import { useState, type CSSProperties, type ReactNode } from "react";
import { urlImagemEmpresa } from "@/lib/imagens";
import { estiloDaMarca, type Marca } from "@/lib/marca";
import { cn } from "@/lib/utils";

export type CoresMarca = Partial<Pick<Marca, "cor_principal" | "cor_destaque" | "cor_fundo">>;

// A superfície escura com a cor da empresa (27/12/2026): capa de Empresa e os momentos fortes da página na Comunidade.
// A cor entra só por tokens, com o contraste ajustado (estiloDaMarca). Sem cor cadastrada, fica o escuro do portal ou, com `wise`, o verde da Wise.
// `imagem` entra à direita (no alto, no celular) e se desfaz na cor de fundo, então o texto nunca fica por cima da foto.
export function SuperficieMarca({ nome, cores, imagem, reserva, wise, acao, className, children }: {
  nome: string; cores: CoresMarca; imagem?: string | null; reserva?: string; wise?: boolean; acao?: ReactNode; className?: string; children: ReactNode;
}) {
  const [falhou, setFalhou] = useState<string | null>(null);
  const propria = urlImagemEmpresa(imagem);
  const url = propria && propria !== falhou ? propria : reserva ?? null;
  const marca: Marca = { nome, logo_url: null, cor_principal: cores.cor_principal ?? null, cor_destaque: cores.cor_destaque, cor_fundo: cores.cor_fundo ?? cores.cor_principal };
  return (
    <div style={estiloDaMarca(marca) as CSSProperties} className={cn("dark relative isolate overflow-hidden rounded-[22px] bg-background text-foreground sm:rounded-[28px]", wise && !cores.cor_principal && !cores.cor_fundo && "superficie-wise", url && "pt-36 sm:pt-0", className)}>
      {url && (
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-52 sm:inset-y-0 sm:left-[42%] sm:h-auto">
          <img src={url} alt="" decoding="async" onError={() => setFalhou(propria)} className="size-full object-cover" />
          <span className="absolute inset-0 bg-[linear-gradient(0deg,hsl(var(--background)),hsl(var(--background)/0.1)_70%)] sm:bg-[linear-gradient(90deg,hsl(var(--background)),hsl(var(--background)/0.55)_35%,hsl(var(--background)/0.1))]" />
        </div>
      )}
      {acao && <div className="absolute right-3 top-3 z-10 sm:right-5 sm:top-5">{acao}</div>}
      {children}
    </div>
  );
}
