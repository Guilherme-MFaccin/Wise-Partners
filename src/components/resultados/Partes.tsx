import { useContext, useId, useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus } from "lucide-react";
import { Linha } from "@/components/kit/Lista";
import { cn } from "@/lib/utils";
import { Comparar, useAbrirLista, type Par } from "./dados";

// Peças das seis visões de Resultados. Um cartão só tem: o título que já é a leitura, o conteúdo e, quando há gráfico, o Ver dados.
export const cartao = "sombra-cartao min-w-0 rounded-[22px] border border-border bg-card";
const foco = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const inteiro = (v: number) => v.toLocaleString("pt-BR");

export type Tabela = { cabecalho: string[]; linhas: (string | number)[][] };

export function Secao({ titulo, texto, tabela, children, className, rodape }: { titulo: string; texto?: ReactNode; tabela?: Tabela; children: ReactNode; className?: string; rodape?: ReactNode }) {
  const [dados, setDados] = useState(false);
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn(cartao, "flex flex-col p-5 sm:p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 id={id} className="min-w-0 text-pretty text-[1.1875rem] font-semibold leading-snug tracking-[-0.017em] sm:text-[1.3125rem]">{titulo}</h2>
        {tabela && (
          <button type="button" aria-expanded={dados} onClick={() => setDados((v) => !v)} className={cn("pressionavel -my-1.5 -mr-3 min-h-9 shrink-0 rounded-full px-3 text-[0.8125rem] font-medium text-muted-foreground hover:bg-muted hover:text-foreground", foco)}>
            {dados ? "Ver gráfico" : "Ver dados"}
          </button>
        )}
      </div>
      {texto && <p className="mt-1 max-w-[68ch] text-pretty text-[0.875rem] leading-relaxed text-muted-foreground">{texto}</p>}
      <div className="mt-5 min-w-0 flex-1">{dados && tabela ? <TabelaDados t={tabela} /> : children}</div>
      {rodape && <p className="mt-4 text-[0.8125rem] leading-relaxed text-muted-foreground">{rodape}</p>}
    </section>
  );
}

function TabelaDados({ t }: { t: Tabela }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-muted-foreground">{t.cabecalho.map((c, i) => <th key={c} scope="col" className={cn("py-2 pr-3 font-medium", i && "pr-0 text-right")}>{c}</th>)}</tr></thead>
        <tbody>{t.linhas.map((l, j) => <tr key={j} className="border-t border-border">{l.map((v, i) => <td key={i} className={cn("py-2 pr-3", i && "pl-3 pr-0 text-right tabular-nums")}>{typeof v === "number" ? inteiro(v) : v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** A comparação com o período anterior de mesma duração. Some quando o programa ainda não existia. */
export function Variacao({ par, formato = inteiro }: { par: Par; formato?: (v: number) => string }) {
  const { comparacao, antes } = useContext(Comparar);
  if (comparacao === "sem") return null;
  const dif = par.atual - par.anterior;
  const Icone = dif > 0 ? ArrowUpRight : dif < 0 ? ArrowDownRight : Minus;
  return (
    <span className="block text-[0.8125rem] leading-snug text-muted-foreground">
      <Icone className={cn("mr-1 inline size-3.5 align-[-0.15em]", dif > 0 && "text-menta-300")} aria-hidden />
      <span className={cn("font-medium tabular-nums", dif > 0 ? "text-menta-300" : "text-foreground")}>{dif === 0 ? "Igual" : `${formato(Math.abs(dif))} a ${dif > 0 ? "mais" : "menos"}`}</span>{" "}
      <span>{dif === 0 ? `a${antes}` : `que n${antes}`}</span>
    </span>
  );
}

/** O número principal da visão, um por tela */
export function Heroi({ rotulo, valor, lista, item, children, className }: { rotulo: string; valor: string; lista: string; item?: string; children?: ReactNode; className?: string }) {
  const abrir = useAbrirLista();
  return (
    <section aria-label={rotulo} className={cn(cartao, "flex flex-col p-5 sm:p-6", className)}>
      <h2 className="text-[0.9375rem] font-medium text-muted-foreground">{rotulo}</h2>
      <button type="button" onClick={() => abrir(lista, item)} aria-label={`${rotulo}: ${valor}. Ver a lista`} className={cn("pressionavel group -mx-2 mt-1 flex w-fit max-w-full items-center gap-2 rounded-[14px] px-2 py-1 text-left", foco)}>
        <span className={cn("whitespace-nowrap font-bold tracking-[-0.035em] sm:text-[4rem]", valor.length > 6 ? "text-[2.75rem]" : "text-[3.25rem]", "leading-none sm:leading-none")}>{valor}</span>
        <ChevronRight className="size-6 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </button>
      {children && <div className="mt-3 flex flex-1 flex-col gap-1.5">{children}</div>}
    </section>
  );
}

export type Indicador = { rotulo: string; valor: string; detalhe?: ReactNode; lista?: string; item?: string; alerta?: boolean };

/** Os indicadores de apoio, juntos em um cartão com divisórias, para a tela não virar uma parede de caixas iguais */
export function Indicadores({ itens, className }: { itens: Indicador[]; className?: string }) {
  const abrir = useAbrirLista();
  return (
    <ul className={cn(cartao, "grid grid-cols-2 gap-px overflow-hidden bg-border", className)}>
      {itens.map((k, i) => {
        const conteudo = (
          <>
            <span className="flex items-start justify-between gap-1 text-[0.8125rem] leading-snug text-muted-foreground">{k.rotulo}{k.lista && <ChevronRight className="mt-px size-4 shrink-0" aria-hidden />}</span>
            <span className={cn("mt-2 flex items-center gap-2 text-[1.5rem] font-bold leading-tight tracking-[-0.022em] sm:text-[1.75rem]", k.valor.length > 9 && "text-[1.1875rem] sm:text-[1.375rem]")}>
              {k.alerta && <span aria-hidden className="size-2 shrink-0 rounded-full bg-[hsl(var(--warning))]" />}{k.valor}
            </span>
            {k.detalhe && <span className="mt-1 block text-[0.8125rem] leading-snug text-muted-foreground">{k.detalhe}</span>}
          </>
        );
        return (
          <li key={k.rotulo} className={cn("min-w-0 bg-card", itens.length % 2 === 1 && i === itens.length - 1 && "col-span-2")}>
            {k.lista ? <button type="button" onClick={() => abrir(k.lista!, k.item)} className={cn("flex h-full w-full flex-col p-4 text-left transition-colors duration-100 active:bg-muted sm:p-5 [@media(hover:hover)]:hover:bg-muted/50", foco, "focus-visible:ring-inset")}>{conteudo}</button>
              : <div className="flex h-full flex-col p-4 sm:p-5">{conteudo}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export type Barra = { chave: string; nome: string; detalhe?: ReactNode; n: number; valor?: string; lado?: ReactNode; lista?: string; item?: string; cor?: "principal" | "neutra" | "alerta"; parte?: number };
const CORES = { principal: "bg-[hsl(var(--chart-1))]", neutra: "bg-[hsl(var(--chart-muted))]", alerta: "bg-[hsl(var(--chart-3))]" };

/** Barras deitadas, do zero, com o número ao lado. Tocar na linha abre a lista. `parte` pinta o começo da barra em alerta. */
export function Barras({ itens, maximo }: { itens: Barra[]; maximo?: number }) {
  const abrir = useAbrirLista();
  const max = maximo ?? Math.max(1, ...itens.map((i) => i.n));
  return (
    <ul className="-mx-2">
      {itens.map((b) => {
        const largura = `${Math.max(b.n ? 1.5 : 0, (100 * b.n) / max)}%`;
        const conteudo = (
          <>
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-[0.9375rem] font-medium leading-snug">{b.nome}</span>
              <span className="flex shrink-0 items-baseline gap-2">{b.lado}<span className="text-[1.0625rem] font-semibold tabular-nums">{b.valor ?? inteiro(b.n)}</span></span>
            </span>
            <span aria-hidden className="mt-1.5 block h-2.5 overflow-hidden rounded-[4px] bg-muted">
              <span className="flex h-full gap-0.5" style={{ width: largura }}>
                {b.parte ? <span className={cn("h-full rounded-[4px]", CORES.alerta)} style={{ width: `${(100 * b.parte) / b.n}%` }} /> : null}
                {b.parte !== b.n && <span className={cn("h-full flex-1 rounded-[4px]", CORES[b.cor ?? "principal"])} />}
              </span>
            </span>
            {b.detalhe && <span className="mt-1.5 block text-[0.8125rem] leading-snug text-muted-foreground">{b.detalhe}</span>}
          </>
        );
        return (
          <li key={b.chave}>
            {b.lista && b.n > 0 ? <button type="button" onClick={() => abrir(b.lista!, b.item)} className={cn("block w-full rounded-[12px] px-2 py-2.5 text-left transition-colors duration-100 active:bg-muted [@media(hover:hover)]:hover:bg-muted/60", foco)}>{conteudo}</button>
              : <div className="px-2 py-2.5">{conteudo}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Linha de lista com número. No celular o número desce para baixo do nome, para o nome não quebrar no meio. */
export function LinhaNumero({ forte, fraco, detalhe, ...linha }: Omit<Parameters<typeof Linha>[0], "direita"> & { forte: string; fraco?: string }) {
  return (
    <Linha {...linha}
      detalhe={<>{detalhe}<span className="mt-0.5 block font-medium text-foreground sm:hidden">{forte}{fraco && <span className="font-normal text-muted-foreground">, {fraco}</span>}</span></>}
      direita={<span className="hidden sm:block"><span className="block text-[0.9375rem] font-medium tabular-nums">{forte}</span>{fraco && <span className="block text-[0.8125rem] text-muted-foreground">{fraco}</span>}</span>} />
  );
}

/** Quando ainda não dá para medir: diz o que falta, no lugar de um gráfico vazio */
export function Poucos({ children }: { children: ReactNode }) {
  return <p className="rounded-[14px] bg-muted/60 p-4 text-[0.9375rem] leading-relaxed text-muted-foreground">{children}</p>;
}

export function Legenda({ itens }: { itens: { nome: string; cor: string }[] }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-muted-foreground">
      {itens.map((i) => <li key={i.nome} className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: `hsl(var(${i.cor}))` }} />{i.nome}</li>)}
    </ul>
  );
}
