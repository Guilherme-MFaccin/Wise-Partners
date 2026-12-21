import { CheckCircle2, Circle, Compass, GraduationCap, ListChecks } from "lucide-react";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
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
// Exemplo fictício do resultado da matriz: a nota de cada pilar (de 1 a 5) num pentágono, por onde começar e quanto
// vale chegar à nota 5. Os números são ilustração, marcados como exemplo na própria peça; nunca vêm de uma empresa real.
// O valor do potencial (21/12/2026) foi dado pelo patrocinador como exemplo de ordem de grandeza, sem identificar a empresa.
const NOTAS_EXEMPLO = [3.4, 2.6, 1.8, 2.9, 2.2];
const POTENCIAL_EXEMPLO = "R$ 505.300,00";
const CURTOS = ["Identidade", "Demanda", "Conversão", "Expansão", "Governança"];
const virgula = (n: number) => n.toFixed(1).replace(".", ",");
const configPentagono = {
  hoje: { label: "Hoje", color: "rgb(var(--m-400))" },
  meta: { label: "Nota 5", color: "hsl(var(--chart-axis))" },
} satisfies ChartConfig;

// Rótulo de cada ponta do pentágono: o nome curto do pilar e a nota logo abaixo
function RotuloPilar({ x, y, textAnchor, payload, index, menor }: { x?: number; y?: number; textAnchor?: "start" | "middle" | "end"; payload?: { value: string }; index?: number; menor: number }) {
  const i = index ?? 0;
  const foco = i === menor;
  const acima = i === 0; // a ponta de cima leva o texto para cima, as outras para baixo
  return (
    <text x={x} y={y} textAnchor={textAnchor} fontSize={12}>
      <tspan x={x} dy={acima ? -18 : 2} fill="hsl(var(--chart-axis))">{payload?.value}</tspan>
      <tspan x={x} dy={15} fontWeight={700} fill={foco ? "rgb(var(--m-400))" : "rgb(var(--n-100))"}>{virgula(NOTAS_EXEMPLO[i])}</tspan>
    </text>
  );
}

function VisualPilares() {
  const menor = NOTAS_EXEMPLO.indexOf(Math.min(...NOTAS_EXEMPLO));
  const comeco = PILARES[menor].nome;
  const dados = CURTOS.map((pilar, i) => ({ pilar, hoje: NOTAS_EXEMPLO[i], meta: 5 }));
  return (
    <figure className="rounded-[18px] border border-white/10 bg-background/70 p-5"
      aria-label={`Exemplo fictício de resultado da Matriz de Governança Comercial 5x5, em pentágono. Notas de 1 a 5: ${PILARES.map((p, i) => `${p.nome}, ${virgula(NOTAS_EXEMPLO[i])}`).join("; ")}. Por onde começar: ${comeco}. Com nota 5 em todos os pilares, ${POTENCIAL_EXEMPLO} a mais de faturamento por mês, dinheiro que hoje fica na mesa por ações comerciais não executadas.`}>
      <div aria-hidden>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xs text-neutro-300">Matriz de Governança Comercial 5x5</p>
          <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-neutro-300">Exemplo fictício</span>
        </div>
        <ChartContainer config={configPentagono} className="mx-auto mt-2 aspect-square h-[270px] w-full max-w-[360px] sm:h-[300px]">
          <RadarChart data={dados} outerRadius="64%" margin={{ top: 26, right: 46, bottom: 14, left: 46 }}>
            <PolarGrid stroke="hsl(var(--chart-grid))" />
            <PolarRadiusAxis domain={[0, 5]} tick={false} axisLine={false} tickCount={6} />
            <PolarAngleAxis dataKey="pilar" tick={(props) => <RotuloPilar {...props} menor={menor} />} />
            <Radar dataKey="meta" stroke="var(--color-meta)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" isAnimationActive={false} />
            <Radar dataKey="hoje" stroke="var(--color-hoje)" strokeWidth={2} fill="var(--color-hoje)" fillOpacity={0.22}
              dot={{ r: 3, fill: "var(--color-hoje)", fillOpacity: 1 }} isAnimationActive={false} />
          </RadarChart>
        </ChartContainer>
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-[13px] text-neutro-300">
          <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-menta-400" />Hoje</li>
          <li className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-neutro-300" />Nota 5</li>
        </ul>
        <p className="mt-4 text-sm"><span className="text-neutro-300">Por onde começar: </span><span className="font-semibold text-menta-400">{comeco}</span></p>
        <p className="mt-1 text-xs text-neutro-300">Nota de 1 a 5 em cada pilar, vista por {CRITERIOS.length} critérios</p>
        <div className="mt-4 rounded-[14px] border border-menta-500/40 bg-menta-500/10 p-4">
          <p className="text-sm text-neutro-100">Com nota 5 em todos os pilares</p>
          <p className="mt-1 font-display text-[26px] font-extrabold leading-tight tabular-nums text-menta-400 lg:text-[34px]">
            <span className="whitespace-nowrap">+{POTENCIAL_EXEMPLO}</span>{" "}<span className="whitespace-nowrap text-base font-semibold text-neutro-100">por mês</span>
          </p>
          <p className="mt-1.5 text-sm text-neutro-300">de faturamento que hoje fica na mesa por ações comerciais não executadas.</p>
        </div>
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
              eParceiro ? "bg-[radial-gradient(closest-side,rgb(var(--m-500,0_225_147)/0.28),transparent)]"
                : "bg-[radial-gradient(closest-side,rgb(var(--wise-500,0_225_147)/0.24),transparent)]")} aria-hidden />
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
