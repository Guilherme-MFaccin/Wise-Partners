import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { BotaoI } from "@/components/kit/BotaoI";
import { cn } from "@/lib/utils";

// Quadro de acompanhar (27/12/2026): colunas com cartões, só para ver em que pé cada coisa está. Ninguém arrasta nada: quem muda a etapa
// é o time da Wise. ajuda: o que a coluna espera, no "i" ao lado do título. No celular as colunas correm de lado e a primeira que tem cartão já aparece na tela.
// Com o quadro inteiro vazio, quem usa explica em cima dele, e as colunas não repetem o recado.
export type ColunaKanban<T> = { id: string; titulo: string; itens: T[]; ajuda?: ReactNode };

export function Kanban<T>({ rotulo, colunas, chave, cartao, vazio = "Nada aqui agora" }: {
  rotulo: string; colunas: ColunaKanban<T>[]; chave: (x: T) => string; cartao: (x: T) => ReactNode; vazio?: string;
}) {
  const trilho = useRef<HTMLDivElement>(null);
  // Com muitas etapas, a coluna vazia encolhe para o quadro caber em menos tela
  const muitas = colunas.length > 6;
  const primeira = colunas.findIndex((c) => c.itens.length > 0);
  useEffect(() => {
    const t = trilho.current;
    const alvo = t?.children[0]?.children[primeira] as HTMLElement | undefined;
    if (t && alvo && t.scrollWidth > t.clientWidth) t.scrollLeft = alvo.offsetLeft - parseFloat(getComputedStyle(t).scrollPaddingLeft || "0");
  }, [primeira]);
  return (
    <div ref={trilho} role="region" aria-label={rotulo} tabIndex={0}
      className="relative -mx-4 snap-x snap-mandatory scroll-px-4 overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:thin] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:snap-none lg:rounded-[22px] lg:px-0">
      <ol className={cn("grid grid-flow-col gap-3", muitas ? "w-max auto-cols-auto" : "auto-cols-[minmax(15.5rem,1fr)] lg:auto-cols-[minmax(11rem,1fr)]")}>
        {colunas.map((c) => (
          <li key={c.id} aria-labelledby={`k-${c.id}`} className={cn("flex min-w-0 snap-start flex-col rounded-[22px] bg-foreground/[0.035] p-2.5 dark:bg-foreground/[0.05] lg:min-h-[26rem]",
            muitas && (c.itens.length ? "w-[13.5rem]" : "w-[8.75rem]"))}>
            <div className={cn("flex justify-between gap-2 px-2 pb-3 pt-1.5", c.ajuda ? "min-h-[3.5rem] items-start" : "items-center")}>
              <div className="flex min-w-0 items-start gap-1">
                <h2 id={`k-${c.id}`} className={cn("min-w-0 text-[0.9375rem] font-semibold tracking-[-0.01em]", muitas || c.ajuda ? "text-balance pt-0.5 leading-tight" : "truncate")}>{c.titulo}</h2>
                {c.ajuda && <BotaoI sobre={c.titulo}>{c.ajuda}</BotaoI>}
              </div>
              {c.itens.length > 0 && <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-foreground/[0.08] px-1.5 text-xs font-semibold tabular-nums">{c.itens.length}<span className="sr-only">{c.itens.length === 1 ? " cartão" : " cartões"}</span></span>}
            </div>
            {c.itens.length ? <ul className="space-y-2.5">{c.itens.map((x) => <li key={chave(x)}>{cartao(x)}</li>)}</ul>
              : <p className={cn(primeira < 0 && "sr-only", "px-2 pb-3 text-[0.8125rem] text-muted-foreground")}>{vazio}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

// O cartão: o logo primeiro, depois o nome e uma frase do que está acontecendo. O cartão inteiro abre a página. aviso: pede uma ação;
// etiqueta: um selo do kit (SeloVenda); feito: deu certo, o cartão inteiro ganha o verde.
export function CartaoKanban({ to, nome, logo, titulo, frase, aviso, etiqueta, feito, rodape, className }: {
  to: string; nome: string; logo: string | null; titulo?: string; frase: string; aviso?: string; etiqueta?: ReactNode; feito?: boolean; rodape?: ReactNode; className?: string;
}) {
  return (
    <Link to={to} className={cn("pressionavel sombra-cartao block rounded-[18px] border border-border bg-card p-3.5 transition-colors hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", aviso && "border-foreground/30", feito && "border-menta-500/60 bg-menta-500/[0.07]", className)}>
      <span className="flex items-start justify-between gap-2">
        <AvatarEmpresa nome={nome} caminho={logo} tamanho="lg" className="rounded-[14px] !border-border p-1" />
        {aviso ? <span className="rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold text-background">{aviso}</span>
          : etiqueta}
      </span>
      <span className="mt-3 line-clamp-3 break-words text-base font-semibold leading-tight tracking-[-0.012em]">{nome}</span>
      {titulo && <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{titulo}</span>}
      <span className={cn("mt-1.5 block text-sm leading-snug", titulo ? "text-foreground" : "text-muted-foreground")}>{frase}</span>
      {rodape && <span className="mt-3 block border-t border-border pt-2.5 text-[0.8125rem] text-muted-foreground">{rodape}</span>}
    </Link>
  );
}
