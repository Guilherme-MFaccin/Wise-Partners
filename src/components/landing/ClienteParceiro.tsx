import { CheckCircle2, Circle, Compass, GraduationCap, ListChecks } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { ListaEntregas, Recibo } from "@/components/landing/Parceiros";
import { CRITERIOS, PILARES } from "@/lib/diagnostico";
import type { Marca } from "@/lib/marca";
import type { Item, Valores } from "@/lib/paginas";
import { cn } from "@/lib/utils";

// Peças da página do cliente do parceiro (/c/:codigo), 18/12/2026. A página segue a estrutura e as peças da página de
// parceiros (src/components/landing/Parceiros.tsx); aqui ficam só as que são do cliente. Cores só por tokens: com a
// identidade do parceiro, os tokens de destaque e de fundo mudam (src/lib/marca.ts) e estas peças acompanham sozinhas.

export const FOTOS_MOMENTO = ["/comunidade/_areas/vendas.jpg", "/comunidade/_areas/gestao.jpg", "/comunidade/_areas/financas.jpg", "/comunidade/_areas/tecnologia.jpg"];
export const FOTOS_MUDA = ["/comunidade/_areas/industria.jpg", "/landing/portal-empresa.webp", "/landing/aula-bant.webp"];
export const ICONES_MUDA = [Compass, ListChecks, GraduationCap];

// ---------------------------------------------------------------------------
// Logo do parceiro no cabeçalho: a versão para fundo escuro quando existe; senão o logo num quadro claro
// ---------------------------------------------------------------------------
export function LogoParceiro({ marca, className }: { marca: Marca; className?: string }) {
  if (marca.logo_negativo_url) return <img src={marca.logo_negativo_url} alt={marca.nome} className={cn("h-8 w-auto max-w-[150px] object-contain", className)} />;
  if (marca.logo_url) {
    return (
      <span className={cn("flex h-9 items-center rounded-[10px] bg-puro px-2", className)}>
        <img src={marca.logo_url} alt={marca.nome} className="h-7 w-auto max-w-[120px] object-contain" />
      </span>
    );
  }
  return <span className={cn("font-display text-lg font-bold", className)}>{marca.nome}</span>;
}

// ---------------------------------------------------------------------------
// Visuais dos três blocos de "O que muda"
// ---------------------------------------------------------------------------
// Exemplo fictício do resultado da matriz: a nota de cada pilar (de 1 a 5) e por onde começar. Os números são
// ilustração, marcados como exemplo na própria peça; nunca vêm de uma empresa real.
const NOTAS_EXEMPLO = [3.4, 2.6, 1.8, 2.9, 2.2];
const virgula = (n: number) => n.toFixed(1).replace(".", ",");
function VisualPilares() {
  const menor = NOTAS_EXEMPLO.indexOf(Math.min(...NOTAS_EXEMPLO));
  const comeco = PILARES[menor].nome;
  return (
    <figure className="rounded-[18px] border border-white/10 bg-background/70 p-5"
      aria-label={`Exemplo fictício de resultado da Matriz de Governança Comercial 5x5. Notas de 1 a 5: ${PILARES.map((p, i) => `${p.nome}, ${virgula(NOTAS_EXEMPLO[i])}`).join("; ")}. Por onde começar: ${comeco}.`}>
      <div aria-hidden>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xs text-neutro-300">Matriz de Governança Comercial 5x5</p>
          <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-neutro-300">Exemplo fictício</span>
        </div>
        <ol className="mt-4 space-y-3">
          {PILARES.map((p, i) => {
            const foco = i === menor;
            return (
              <li key={p.chave} className={cn("rounded-[12px] border px-3 py-2.5", foco ? "border-menta-500/50 bg-menta-500/10" : "border-white/10")}>
                <div className="flex items-baseline gap-3 text-sm">
                  <span className="font-display font-bold tabular-nums text-menta-400">{i + 1}</span>
                  <span className="min-w-0 flex-1">{p.nome}</span>
                  <span className={cn("shrink-0 font-display font-bold tabular-nums", foco ? "text-menta-400" : "text-neutro-100")}>{virgula(NOTAS_EXEMPLO[i])}</span>
                </div>
                <div className="ml-6 mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className={cn("h-full rounded-full", foco ? "bg-menta-400" : "bg-neutro-300/60")} style={{ width: `${(NOTAS_EXEMPLO[i] / 5) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-sm"><span className="text-neutro-300">Por onde começar: </span><span className="font-semibold text-menta-400">{comeco}</span></p>
        <p className="mt-1 text-xs text-neutro-300">Nota de 1 a 5 em cada pilar, vista por {CRITERIOS.length} critérios</p>
      </div>
    </figure>
  );
}

// Ilustração do plano em tarefas: os passos são exemplos de tipo de tarefa, sem números nem resultados
const TAREFAS_EXEMPLO = [
  { titulo: "Definir o perfil do cliente ideal", quando: "Semana 1", feita: true },
  { titulo: "Montar as etapas do funil no CRM", quando: "Semana 2", feita: true },
  { titulo: "Criar a rotina semanal de vendas", quando: "Semana 3", feita: false },
];
function VisualTarefas() {
  return (
    <div className="rounded-[18px] border border-white/10 bg-background/70 p-5" aria-hidden>
      <p className="text-xs text-neutro-300">Plano de 6 meses, mês 1</p>
      <ul className="mt-3 divide-y divide-white/10">
        {TAREFAS_EXEMPLO.map((t) => (
          <li key={t.titulo} className="flex items-center gap-3 py-3 text-sm">
            {t.feita ? <CheckCircle2 className="h-5 w-5 shrink-0 text-menta-400" /> : <Circle className="h-5 w-5 shrink-0 text-neutro-500" />}
            <span className={cn("min-w-0 flex-1", t.feita && "text-neutro-300 line-through decoration-neutro-500")}>{t.titulo}</span>
            <span className="shrink-0 text-xs text-neutro-300">{t.quando}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function VisualAulas() {
  return (
    <div className="flex items-end gap-4" aria-hidden>
      <p className="numero-vazado font-display text-[88px] font-extrabold leading-[0.85] tracking-tight tabular-nums sm:text-[112px]">20h</p>
      <p className="max-w-[18ch] pb-1 text-base text-neutro-100">de aulas, com calculadoras, planilhas e checklists</p>
    </div>
  );
}

export const VISUAIS_MUDA = [<VisualPilares key="pilares" />, <VisualTarefas key="tarefas" />, <VisualAulas key="aulas" />];

// ---------------------------------------------------------------------------
// O que está incluído: as entregas e o recibo da empresa
// ---------------------------------------------------------------------------
export function IncluidoCliente({ itens, valores, frase }: { itens: Item[]; valores: Valores; frase?: string }) {
  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-start">
      <ListaEntregas itens={itens} colunas="sm:grid-cols-2" />
      <Recibo valores={valores} frase={frase} legenda="O seu recibo" para="Para a sua empresa" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Por que é de graça: três pontos lado a lado
// ---------------------------------------------------------------------------
export function PontosGratis({ itens }: { itens: Item[] }) {
  return (
    <ul className="revelar-grupo mt-10 grid gap-x-8 gap-y-8 md:grid-cols-3">
      {itens.map((x, i) => (
        <li key={`${i}-${x.titulo}`} className="min-w-0 border-t border-menta-500/40 pt-5" style={{ ["--i" as string]: i }}>
          <h3 className="break-words text-lg font-semibold leading-snug">{x.titulo}</h3>
          {x.texto && <p className="mt-2 text-sm text-neutro-300">{x.texto}</p>}
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Quem está com você: o parceiro e a Wise Makers, cada um com o seu logo
// ---------------------------------------------------------------------------
export function CartoesQuem({ itens, marca }: { itens: Item[]; marca: Marca | null }) {
  return (
    <ul className="revelar-grupo mt-10 grid gap-4 md:grid-cols-2">
      {itens.map((x, i) => {
        const eParceiro = i === 0;
        return (
          <li key={`${i}-${x.titulo}`} style={{ ["--i" as string]: i }}
            className="relative isolate flex min-h-[220px] min-w-0 flex-col overflow-hidden rounded-[24px] border border-white/10 bg-card p-6 sm:p-8">
            <span className={cn("pointer-events-none absolute -right-16 -top-16 -z-10 h-64 w-64 rounded-full",
              eParceiro ? "bg-[radial-gradient(closest-side,rgb(var(--m2-500,var(--m-500,0_225_147))/0.3),transparent)]"
                : "bg-[radial-gradient(closest-side,rgb(var(--m-500,0_225_147)/0.22),transparent)]")} aria-hidden />
            <span className="flex h-12 items-center">
              {eParceiro
                ? (marca ? <LogoParceiro marca={marca} className="h-10 max-w-[180px]" /> : <span className="font-display text-xl font-bold">{x.titulo}</span>)
                : <Logo className="h-9" />}
            </span>
            <h3 className="sr-only">{x.titulo}</h3>
            {x.texto && <p className="mt-6 max-w-[48ch] text-base text-neutro-100">{x.texto}</p>}
          </li>
        );
      })}
    </ul>
  );
}
