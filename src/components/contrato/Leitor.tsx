import { Fragment, useMemo, type ReactNode } from "react";
import { rotuloMarcador, type Bloco, type TipoContrato } from "@/lib/contrato";
import { cn } from "@/lib/utils";

// Leitor do contrato: o Word (modelo ou contrato preenchido) como texto de ler, com o índice das cláusulas.
// Usado na minuta padrão da Gestão e no contrato que o parceiro lê antes de assinar.

export const limpar = (t: string) => t.replace(/\t+/g, " ").replace(/ {2,}/g, " ");
export const ehTitulo = (b: Bloco) => b.tipo === "p" && b.negrito && !b.centro && b.texto.trim().length > 0 && b.texto.trim().length < 80
  && (/^\d+\.\s+\S/.test(b.texto.trim()) || b.texto.trim() === b.texto.trim().toUpperCase());
const ancora = (i: number) => `clausula-${i}`;
// Onde começa o corpo: PARTES ou a primeira cláusula numerada. O que vem antes é o título do documento.
export function inicioDoCorpo(blocos: Bloco[]) {
  const i = blocos.findIndex((b) => b.tipo === "p" && (b.texto.trim() === "PARTES" || /^1\.\s+\S/.test(b.texto.trim())));
  return i < 0 ? 0 : i;
}
// "8. COMISSÃO DEVIDA PELA WISE MAKERS" vira "8. Comissão devida pela Wise Makers"
export const nomeClausula = (t: string) => {
  const m = t.match(/^(\d+\.\s+)?(.*)$/)!;
  const r = m[2].toLowerCase().replace(/wise makers/g, "Wise Makers").replace(/wise partners/g, "Wise Partners").replace(/\blgpd\b/g, "LGPD");
  return (m[1] ?? "") + r.charAt(0).toUpperCase() + r.slice(1);
};

function Titulo({ blocos, tipo }: { blocos: Bloco[]; tipo: TipoContrato }) {
  const linhas = blocos.filter((b): b is Extract<Bloco, { tipo: "p" }> => b.tipo === "p" && !!b.texto.trim() && b.texto.trim() !== "WiseMakers");
  if (!linhas.length) return null;
  const principal = linhas.findIndex((b) => /^CONTRATO/i.test(b.texto.trim()));
  return (
    <header className="space-y-2 pb-4 text-center">
      {linhas.map((b, i) => (
        <p key={i} className={cn(i === principal ? "text-[1.375rem] font-bold leading-tight tracking-[-0.017em] sm:text-[1.625rem]"
          : i < principal ? "text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground" : "text-sm leading-relaxed text-muted-foreground")}>
          <ComMarcadores texto={b.texto.trim()} tipo={tipo} />
        </p>
      ))}
    </header>
  );
}

// Texto com os marcadores do Quadro em destaque: {razao_social} vira "Razão social"; caixa de marcar vira ☐
function ComMarcadores({ texto, tipo }: { texto: string; tipo: TipoContrato }) {
  const partes = limpar(texto).split(/\{([a-z0-9_]+)\}/g);
  return (
    <>
      {partes.map((p, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{p}</Fragment>;
        const rotulo = rotuloMarcador(tipo, p);
        if (rotulo == null) return <span key={i} aria-label="caixa de marcar">☐</span>;
        return (
          <mark key={i} className="rounded-[5px] bg-primary/15 px-1 py-px font-medium text-foreground ring-1 ring-inset ring-primary/30 [box-decoration-break:clone]">
            {rotulo}
          </mark>
        );
      })}
    </>
  );
}

function Paragrafo({ b, tipo, indice }: { b: Extract<Bloco, { tipo: "p" }>; tipo: TipoContrato; indice: number }) {
  const t = b.texto.trim();
  if (!t) return null;
  if (b.centro) {
    const grande = b.negrito && b.tamanho >= 13;
    return (
      <p className={cn("text-center", grande ? "text-[1.25rem] font-bold leading-tight tracking-[-0.017em] sm:text-[1.375rem]" : b.negrito ? "text-sm font-semibold uppercase tracking-[0.06em] text-muted-foreground" : "text-sm text-muted-foreground")}>
        <ComMarcadores texto={t} tipo={tipo} />
      </p>
    );
  }
  if (ehTitulo(b)) {
    return (
      <h2 id={ancora(indice)} className="scroll-mt-28 pt-6 text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] first:pt-0">
        <ComMarcadores texto={t} tipo={tipo} />
      </h2>
    );
  }
  const numero = limpar(t).match(/^(\d+(?:\.\d+)+)\s+([\s\S]*)$/);
  return (
    <p className="text-[0.9375rem] leading-[1.65] text-foreground/90">
      {numero ? <><span className="mr-1.5 font-semibold tabular-nums text-foreground">{numero[1]}</span><ComMarcadores texto={numero[2]} tipo={tipo} /></>
        : <ComMarcadores texto={t} tipo={tipo} />}
    </p>
  );
}

function Tabela({ b, tipo }: { b: Extract<Bloco, { tipo: "tabela" }>; tipo: TipoContrato }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[28rem] border-separate border-spacing-0 overflow-hidden rounded-[12px] border text-sm">
        <tbody>
          {b.linhas.map((linha, i) => {
            const cab = b.cabecalho[i] || (i === 0 && linha.every((c) => c.negrito));
            return (
              <tr key={i} className={cn(cab && "bg-muted/60")}>
                {linha.map((c, j) => {
                  const Celula = cab ? "th" : "td";
                  return (
                    <Celula key={j} colSpan={c.span > 1 ? c.span : undefined} scope={cab ? "col" : undefined}
                      className={cn("whitespace-pre-line border-b px-3 py-2 text-left align-top leading-snug", j > 0 && "border-l",
                        i === b.linhas.length - 1 && "border-b-0", (cab || c.negrito) && "font-semibold")}>
                      <ComMarcadores texto={c.texto} tipo={tipo} />
                    </Celula>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function useIndice(blocos: Bloco[]) {
  const corpo = useMemo(() => inicioDoCorpo(blocos), [blocos]);
  const indice = useMemo(() => blocos.map((b, i) => (i >= corpo && ehTitulo(b) && b.tipo === "p" ? { i, texto: nomeClausula(limpar(b.texto.trim())) } : null))
    .filter(Boolean) as { i: number; texto: string }[], [blocos, corpo]);
  return { corpo, indice };
}

// O contrato inteiro, com o índice ao lado (no celular, recolhido no topo). `lateral` entra embaixo do índice, só na tela larga.
export function LeitorContrato({ blocos, tipo, rotulo, lateral, rodape }: {
  blocos: Bloco[]; tipo: TipoContrato; rotulo: string; lateral?: ReactNode; rodape?: ReactNode;
}) {
  const { corpo, indice } = useIndice(blocos);
  const lista = (altura: string) => (
    <nav aria-label="Cláusulas do contrato" className={cn("overflow-y-auto px-2 pb-2", altura)}>
      <ol className="space-y-px">
        {indice.map((c) => (
          <li key={c.i}>
            <a href={`#${ancora(c.i)}`} className="block rounded-[8px] px-2 py-1.5 text-sm leading-snug text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground">
              {c.texto}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
      <aside className="space-y-4 lg:sticky lg:top-24">
        {indice.length > 0 && (
          <div className="rounded-[14px] border bg-card">
            <details className="lg:hidden">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-4 text-sm font-semibold">
                Ir para uma cláusula <span className="text-xs font-normal text-muted-foreground">{indice.length}</span>
              </summary>
              {lista("max-h-[50vh]")}
            </details>
            <div className="hidden lg:block">
              <p className="px-4 pb-1 pt-3 text-sm font-semibold">Cláusulas</p>
              {lista("max-h-[calc(100dvh-20rem)]")}
            </div>
          </div>
        )}
        {lateral && <div className="hidden lg:block">{lateral}</div>}
      </aside>

      <div className="min-w-0 space-y-4">
        <article aria-label={rotulo} className="rounded-[18px] border bg-card px-5 py-8 sm:px-10 sm:py-12">
          <div className="mx-auto max-w-[68ch] space-y-3">
            <Titulo blocos={blocos.slice(0, corpo)} tipo={tipo} />
            {blocos.map((b, i) => i < corpo ? null : b.tipo === "p"
              ? <Paragrafo key={i} b={b} tipo={tipo} indice={i} />
              : <Tabela key={i} b={b} tipo={tipo} />)}
          </div>
        </article>
        {rodape}
      </div>
    </div>
  );
}
