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
function VisualPilares() {
  return (
    <div className="rounded-[18px] border border-white/10 bg-background/70 p-5" aria-hidden>
      <p className="text-xs text-neutro-300">Matriz de Governança Comercial 5x5</p>
      <ol className="mt-3 space-y-2">
        {PILARES.map((p, i) => (
          <li key={p.chave} className={cn("flex items-center gap-3 rounded-[12px] border px-3 py-2.5 text-sm",
            i === 2 ? "border-menta-500/50 bg-menta-500/10" : "border-white/10")}>
            <span className="font-display text-sm font-bold tabular-nums text-menta-400">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">{p.nome}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-neutro-300">Cada pilar visto por {CRITERIOS.length} critérios</p>
    </div>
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
