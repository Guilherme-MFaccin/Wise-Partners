import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  AFIRMACOES, CRITERIOS, ESCALA, NIVEIS, PILARES, TOTAL_PERGUNTAS, chaveResposta, nomeCriterio, nomePilar, type ChavePilar, type ResultadoMatriz,
} from "@/lib/diagnostico";
import { cn } from "@/lib/utils";

// Matriz 5x5 na reunião de diagnóstico (11/12/2026): o decisor dá a nota de 1 a 5 para cada afirmação e o consultor marca.
// O resultado é calculado no banco quando as 25 notas estão preenchidas (gatilho de diagnosticos_lead).
// Roteiro v3 (14/12/2026): o bloco pode trazer só um pilar (pilares) e registrar duas notas: a do cliente, com "não sei" (0),
// e a do consultor pela evidência, que é a oficial e vai para o resultado.
export function MatrizEditor({ notas, onChange, resultado, desabilitado, pilares, notasCliente, onChangeCliente, mostrarResultado = true }: {
  notas: Record<string, number>;
  onChange: (chave: string, nota: number) => void;
  resultado: ResultadoMatriz | null;
  desabilitado?: boolean;
  pilares?: readonly ChavePilar[];
  notasCliente?: Record<string, number>;
  onChangeCliente?: (chave: string, nota: number) => void;
  mostrarResultado?: boolean;
}) {
  const lista: (typeof PILARES)[number][] = PILARES.filter((p) => !pilares?.length || pilares.includes(p.chave));
  const total = lista.length * CRITERIOS.length;
  const feitas = lista.reduce((s: number, p) => s + CRITERIOS.filter((c) => valida(notas[chaveResposta(p.chave, c.chave)])).length, 0);
  const todas = Object.keys(notas).filter((k) => valida(notas[k])).length;
  const duas = !!onChangeCliente;
  const [aberto, setAberto] = useState<string | null>(() => lista.find((p) => CRITERIOS.some((c) => !notas[chaveResposta(p.chave, c.chave)]))?.chave ?? null);

  const afirmacoes = (p: (typeof PILARES)[number]) => (
    <ol className="space-y-4">
      {CRITERIOS.map((c) => {
        const k = chaveResposta(p.chave, c.chave);
        return (
          <li key={k}>
            <fieldset className="grid gap-2 md:grid-cols-[minmax(0,1fr)_18rem] md:items-start md:gap-4" disabled={desabilitado}>
              <legend className="sr-only">{p.nome}, {c.nome}</legend>
              <p className="text-sm leading-snug">
                <span className="mb-0.5 block text-xs font-medium text-muted-foreground">{c.nome}</span>
                {AFIRMACOES[p.chave][c.chave]}
              </p>
              <div className="space-y-2">
                {duas && (
                  <Notas rotulo="Cliente" nome={`${k}-cliente`} valor={notasCliente?.[k]} naoSei
                    descricao={`Nota do cliente para ${c.nome} em ${p.nome}`} onChange={(n) => onChangeCliente!(k, n)} />
                )}
                <Notas rotulo={duas ? "Consultor" : undefined} nome={k} valor={notas[k]} alinharComNaoSei={duas}
                  descricao={duas ? `Sua nota, pela evidência, para ${c.nome} em ${p.nome}` : `Nota para ${c.nome} em ${p.nome}`}
                  onChange={(n) => onChange(k, n)} />
              </div>
            </fieldset>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="max-w-[60ch] text-muted-foreground">
          {duas ? "Cliente primeiro, depois a sua nota pela evidência. A sua é a oficial." : "Leia cada frase para o decisor e marque a nota que ele der."}
        </p>
        <p className="tabular-nums font-medium">{feitas} de {total} {duas ? "notas oficiais" : "notas"}</p>
      </div>

      {lista.length === 1 ? afirmacoes(lista[0]) : (
        <ul className="space-y-2">
          {lista.map((p) => {
            const n = CRITERIOS.filter((c) => notas[chaveResposta(p.chave, c.chave)]).length;
            const estaAberto = aberto === p.chave;
            return (
              <li key={p.chave} className="rounded-[12px] border border-white/10">
                <button type="button" aria-expanded={estaAberto} onClick={() => setAberto(estaAberto ? null : p.chave)}
                  className="pressionavel flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{p.nome}</span>
                    <span className="block text-xs text-muted-foreground">{p.dica}</span>
                  </span>
                  <span className={cn("shrink-0 text-xs tabular-nums", n === 5 ? "text-menta-400" : "text-muted-foreground")}>{n} de 5</span>
                  <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", estaAberto && "rotate-180")} aria-hidden />
                </button>
                {estaAberto && <div className="border-t border-white/10 p-3">{afirmacoes(p)}</div>}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        Escala: {ESCALA.map((e) => `${e.nota} ${e.rotulo.toLowerCase()}`).join(", ")}.{duas && " Não sei fica fora da média."}
      </p>

      {mostrarResultado && (resultado ? <ResultadoMatrizCard r={resultado} />
        : todas > 0 && <p className="rounded-[10px] bg-muted/60 p-3 text-sm text-muted-foreground">O resultado aparece quando as {TOTAL_PERGUNTAS} notas oficiais estiverem marcadas. Faltam {TOTAL_PERGUNTAS - todas}.</p>)}
    </div>
  );
}

const valida = (n: number | undefined) => typeof n === "number" && n >= 1 && n <= 5;

// Uma fileira de notas de 1 a 5 (e "Não sei", que grava 0), com rótulo curto à esquerda
function Notas({ rotulo, nome, valor, descricao, onChange, naoSei, alinharComNaoSei }: {
  rotulo?: string; nome: string; valor: number | undefined; descricao: string; onChange: (n: number) => void; naoSei?: boolean;
  // Sem "Não sei", mas na mesma grade da fileira de cima, para os números ficarem um embaixo do outro
  alinharComNaoSei?: boolean;
}) {
  const opcoes: { nota: number; texto: string; titulo: string }[] = [
    ...ESCALA.map((e) => ({ nota: e.nota as number, texto: String(e.nota), titulo: e.rotulo as string })),
    ...(naoSei ? [{ nota: 0, texto: "Não sei", titulo: "Não sei, fica fora da média" }] : []),
  ];
  return (
    <div className={cn("grid items-center gap-2", rotulo ? "grid-cols-[4.75rem_minmax(0,1fr)]" : "grid-cols-1")}>
      {rotulo && <span className="text-xs font-medium text-muted-foreground">{rotulo}</span>}
      <div className={cn("grid gap-1", naoSei || alinharComNaoSei ? "grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,1.9fr)]" : "grid-cols-5")} role="radiogroup" aria-label={descricao}>
        {opcoes.map((o) => {
          const marcado = valor === o.nota;
          return (
            <label key={o.nota} title={o.titulo}
              className={cn("pressionavel flex min-h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] border px-1 text-sm font-semibold tabular-nums transition-colors focus-within:ring-2 focus-within:ring-ring",
                marcado ? "border-menta-500 bg-menta-500/15 text-foreground" : "border-white/15 text-muted-foreground hover:border-white/40 hover:text-foreground")}>
              <input type="radio" name={nome} value={o.nota} checked={marcado} onChange={() => onChange(o.nota)} className="sr-only" />
              {o.texto}{o.nota > 0 && <span className="sr-only">, {o.titulo}</span>}
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function ResultadoMatrizCard({ r }: { r: ResultadoMatriz }) {
  const nivel = NIVEIS[r.nivel];
  return (
    <section className="rounded-[14px] border border-white/10 bg-muted/40 p-4" aria-label="Resultado da Matriz 5x5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Resultado da Matriz</p>
          <p className="text-lg font-semibold">Nível {nivel?.nome ?? r.nivel}</p>
        </div>
        <p className="font-display text-3xl font-bold tabular-nums">{r.percentual}%</p>
      </div>
      {nivel && <p className="mt-2 max-w-[68ch] text-sm text-muted-foreground">{nivel.texto}</p>}
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <Barras titulo="Por pilar" itens={r.pilares.map((p) => ({ chave: p.chave, nome: nomePilar(p.chave), percentual: p.percentual, media: p.media }))} destaque={r.pilar_mais_fragil} />
        <Barras titulo="Por critério" itens={r.criterios.map((c) => ({ chave: c.chave, nome: nomeCriterio(c.chave), percentual: c.percentual, media: c.media }))} />
      </div>
    </section>
  );
}

function Barras({ titulo, itens, destaque }: { titulo: string; itens: { chave: string; nome: string; percentual: number; media: number }[]; destaque?: string }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-medium text-muted-foreground">{titulo}</h4>
      <ul className="space-y-2.5">
        {itens.map((i) => {
          const fragil = i.chave === destaque;
          return (
            <li key={i.chave}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className={cn("min-w-0", fragil && "font-semibold")}>
                  {i.nome}{fragil && <span className="ml-2 text-xs font-normal text-menta-400">mais frágil</span>}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{i.media.toLocaleString("pt-BR")} · {i.percentual}%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-white/10">
                <div className={cn("h-1.5 rounded-full", fragil ? "bg-menta-500" : "bg-neutro-300")} style={{ width: `${Math.max(i.percentual, 2)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
