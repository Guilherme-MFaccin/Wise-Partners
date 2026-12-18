// Retrato que cresce enquanto a pessoa responde: radar dos pilares, grade 5x5, mini-retrato e alertas de coerência.
// Os números vêm prontos de @shared/diagnostico360; aqui só se desenha. Gráfico só com shadcn chart e tokens --chart-*.
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { AlertTriangle } from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import type { Alerta, Questionario, Retrato } from "@shared/diagnostico360";

const configRadar = {
  nota: { label: "Agora", color: "hsl(var(--chart-1))" },
  antes: { label: "Antes", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

/** Radar dos 5 pilares. Com `antes`, desenha as duas leituras (antes tracejado), para a reavaliação de 90 dias. */
export function RadarRetrato({ retrato, antes }: { retrato: Retrato; antes?: Retrato }) {
  const dados = retrato.pilares.map((p, i) => ({ pilar: p.curto || p.nome, nota: p.media ?? 0, antes: antes?.pilares[i]?.media ?? 0 }));
  const resumo = antes
    ? `Média por pilar, de 1 a 5, antes e agora: ${retrato.pilares.map((p, i) => `${p.nome} de ${antes.pilares[i]?.media ?? "sem nota"} para ${p.media ?? "sem nota"}`).join(", ")}.`
    : `Média por pilar, de 1 a 5: ${retrato.pilares.map((p) => `${p.nome} ${p.media ?? "sem nota"}`).join(", ")}.`;
  return (
    <div className="space-y-2">
      <ChartContainer config={configRadar} className="mx-auto aspect-square h-[260px] w-full max-w-[340px]" role="img" aria-label={resumo}>
        <RadarChart data={dados} outerRadius="70%" margin={{ top: 12, right: 28, bottom: 12, left: 28 }}>
          <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v, nome) => <span className="tabular-nums">{antes ? `${configRadar[nome as "nota" | "antes"]?.label}: ` : ""}<span className="font-semibold">{String(v)} de 5</span></span>} />} />
          <PolarGrid stroke="hsl(var(--chart-grid))" />
          <PolarRadiusAxis domain={[0, 5]} tick={false} axisLine={false} tickCount={6} />
          <PolarAngleAxis dataKey="pilar" tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} />
          {antes && (
            <Radar dataKey="antes" stroke="var(--color-antes)" strokeWidth={2} strokeDasharray="4 4" fill="var(--color-antes)" fillOpacity={0.08}
              dot={{ r: 2, fill: "var(--color-antes)", fillOpacity: 1 }} isAnimationActive={false} />
          )}
          <Radar dataKey="nota" stroke="var(--color-nota)" strokeWidth={2} fill="var(--color-nota)" fillOpacity={0.2}
            dot={{ r: 3, fill: "var(--color-nota)", fillOpacity: 1 }} isAnimationActive={false} />
        </RadarChart>
      </ChartContainer>
      {antes && (
        <ul className="flex justify-center gap-5 text-[13px] text-neutro-300" aria-hidden>
          <li className="flex items-center gap-2"><span className="h-0.5 w-5 border-t-2 border-dashed border-chart-2" />Antes</li>
          <li className="flex items-center gap-2"><span className="h-0.5 w-5 bg-chart-1" />Agora</li>
        </ul>
      )}
    </div>
  );
}

/** Grade 5x5: pilares nas linhas, ângulos nas colunas. A intensidade da cor segue a nota (escala sequencial em --chart-1). */
export function Grade5x5({ cfg, retrato, antes }: { cfg: Questionario; retrato: Retrato; antes?: Retrato }) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full min-w-[280px] border-separate border-spacing-1 text-center text-[13px]">
        <caption className="sr-only">Notas das 25 frases: pilares nas linhas e ângulos nas colunas. Traço é frase sem resposta; ? é Não sei.</caption>
        <thead>
          <tr>
            <th scope="col" className="text-left font-normal text-neutro-300">Pilar</th>
            {cfg.angulos.map((a) => (
              <th key={a.chave} scope="col" className="font-normal text-neutro-300">
                <abbr title={a.nome} className="no-underline sm:hidden">{a.nome.slice(0, 3)}</abbr>
                <span className="hidden sm:inline">{a.nome.split(" ")[0]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {retrato.pilares.map((p) => (
            <tr key={p.chave}>
              <th scope="row" className="pr-1 text-left font-normal">{p.curto || p.nome}</th>
              {cfg.angulos.map((a) => {
                const n = p.notas[a.chave];
                const v = antes?.pilares.find((x) => x.chave === p.chave)?.notas[a.chave];
                const delta = antes && n && n > 0 && v && v > 0 ? n - v : null;
                return (
                  <td key={a.chave} className={cn("h-9 rounded-[6px] tabular-nums", n === null && "border border-dashed border-white/15 text-neutro-300", n === 0 && "border border-white/20 text-neutro-300")}
                    style={n && n > 0 ? { background: `hsl(var(--chart-1) / ${0.12 + (n / 5) * 0.6})`, color: n >= 4 ? "hsl(var(--primary-foreground))" : undefined } : undefined}>
                    {n === null ? "-" : n === 0 ? "?" : n}
                    {delta !== null && delta !== 0 && (
                      <span className="ml-0.5 align-super text-[10px] font-semibold">{delta > 0 ? `+${delta}` : delta}
                        <span className="sr-only"> em relação ao antes, que era {v}</span></span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MiniRetrato({ itens }: { itens: { rotulo: string; valor: string; nota?: string }[] }) {
  if (!itens.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {itens.map((i) => (
        <div key={i.rotulo} className="rounded-[14px] border border-white/10 p-3">
          <dt className="text-[13px] text-neutro-300">{i.rotulo}</dt>
          <dd className="mt-1 text-[19px] font-semibold tabular-nums">{i.valor}</dd>
          {i.nota && <dd className="mt-0.5 text-[13px] leading-snug text-neutro-300">{i.nota}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Alertas({ alertas, irPara }: { alertas: Alerta[]; irPara?: (perguntaId: string) => void }) {
  if (!alertas.length) return null;
  return (
    <div role="status" className="space-y-2">
      {alertas.map((a) => (
        <div key={a.id} className="flex gap-3 rounded-[14px] border border-warning/50 bg-warning/10 p-3 text-[15px] leading-snug">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          <div className="space-y-1">
            <p>{a.texto}</p>
            {irPara && <button type="button" className="min-h-11 text-[14px] font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => irPara(a.pergunta)}>Rever a resposta</button>}
          </div>
        </div>
      ))}
    </div>
  );
}
