import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { Folha } from "@/components/kit/Folha";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { valorEscrito } from "@/lib/carteira";
import { data, hojeISO, numeroCurto } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { chamar, ORIGEM_NUMERO, useGravar, type Numero } from "./dados";
import { enviar, escreverNumero, lerNumero, Rodape } from "./dialogos";
import { Barra, CARTAO } from "./pecas";

// Um número da consultoria integral: de onde partiu, onde está e aonde vai. O mesmo cartão para o consultor e para o cliente
export function DialogoMedir({ numero: n, aberto, fechar, gravar: outro }: { numero: { id?: string; nome?: string; unidade?: string; serie?: { mes?: string; valor?: number }[] } | null; aberto: boolean; fechar: () => void; gravar?: (mes: string, valor: number) => Promise<unknown> }) {
  return <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}><Folha>{aberto && n && <FormMedir n={n} fechar={fechar} outro={outro} />}</Folha></Dialog>;
}
function FormMedir({ n, fechar, outro }: { n: { id?: string; nome?: string; unidade?: string; serie?: { mes?: string; valor?: number }[] }; fechar: () => void; outro?: (mes: string, valor: number) => Promise<unknown> }) {
  const h = new Date(`${hojeISO().slice(0, 7)}-01T12:00:00`); h.setMonth(h.getMonth() - 1);
  const [mes, setMes] = useState(`${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}`);
  const ja = n.serie?.find((s) => s.mes?.startsWith(mes));
  const [valor, setValor] = useState("");
  const v = lerNumero(valor);
  const gravar = useGravar(() => (outro ? outro(`${mes}-01`, v!) : chamar("carteira_medir", { p_numero: n.id, p_mes: `${mes}-01`, p_valor: v })), () => { toast.success("Número atualizado."); fechar(); });
  return (
    <form onSubmit={enviar(() => v !== null && gravar.mutate())} className="grid gap-4">
      <DialogHeader className="text-left"><DialogTitle>{n.nome}</DialogTitle><DialogDescription>O resultado do mês fechado.{ja ? ` Este mês já tem ${escreverNumero(ja.valor)}: salvar troca o valor.` : ""}</DialogDescription></DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label htmlFor="m-m">Mês</Label><Input id="m-m" type="month" required className="h-11" max={hojeISO().slice(0, 7)} value={mes} onChange={(e) => setMes(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="m-v">Valor{n.unidade ? ` (${n.unidade})` : ""}</Label><Input id="m-v" autoFocus inputMode="decimal" required className="h-11" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
      </div>
      <Rodape rotulo="Salvar" espera={gravar.isPending} desligado={v === null || !mes} fechar={fechar} />
    </form>
  );
}

const mesCurto = (m: string) => new Date(`${m.slice(0, 7)}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(/ de |\./g, " ").trim();
export function CartaoNumero({ n, aoEditar, compacto, gravar, podeMedir = true }: { n: Pick<Numero, "id" | "nome" | "unidade" | "base" | "meta" | "meta_ate" | "atual" | "medido_em" | "variacao" | "pct" | "serie" | "direcao" | "principal"> & Partial<Pick<Numero, "origem" | "fonte" | "cliente_ve">>; projeto?: string; aoEditar?: () => void; compacto?: boolean; gravar?: (mes: string, valor: number) => Promise<unknown>; podeMedir?: boolean }) {
  const [medir, setMedir] = useState(false);
  const pontos = n.serie.map((s) => ({ mes: mesCurto(s.mes), valor: s.valor }));
  return (
    <section aria-label={n.nome} className={cn(CARTAO, "min-w-0 p-5")}>
      <DialogoMedir numero={n} aberto={medir} fechar={() => setMedir(false)} gravar={gravar} />
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-[0.9375rem] font-medium text-muted-foreground">{n.nome}</h3><p className="mt-0.5 font-display text-3xl font-bold tracking-[-0.02em] tabular-nums">{valorEscrito(n.atual ?? n.base, n.unidade)}</p></div>
        {aoEditar && <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`Editar ${n.nome}`} onClick={aoEditar}><Pencil aria-hidden /></Button>}</div>
      <p className="mt-1 text-sm text-muted-foreground">{n.medido_em ? `Em ${mesCurto(n.medido_em)}` : n.base !== null ? "Ponto de partida, ainda sem medição" : "Ainda sem medição"}{n.variacao !== null && n.medido_em ? `, ${n.variacao >= 0 ? "alta" : "queda"} de ${Math.abs(n.variacao).toLocaleString("pt-BR")}% desde o começo` : ""}</p>
      {n.meta !== null && <div className="mt-4"><div className="flex justify-between gap-3 text-sm"><span>Meta: <strong className="font-semibold tabular-nums">{valorEscrito(n.meta, n.unidade)}</strong>{n.meta_ate ? ` até ${data(n.meta_ate)}` : ""}</span>{n.pct !== null && <span className="tabular-nums text-muted-foreground">{n.pct}% do caminho</span>}</div>{n.pct !== null && <Barra pct={n.pct} rotulo={`Caminho até a meta de ${n.nome}`} className="mt-2" />}</div>}
      {!compacto && pontos.length > 1 && (
        <ChartContainer config={{ valor: { label: n.nome, color: "hsl(var(--chart-1))" } }} className="mt-4 aspect-auto h-44 w-full" role="img" aria-label={`${n.nome}: ${pontos.map((x) => `${x.mes}, ${valorEscrito(x.valor, n.unidade)}`).join("; ")}`}>
          <LineChart data={pontos} margin={{ left: 0, right: 12, top: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="mes" tickLine={false} axisLine={false} tickMargin={8} /><YAxis width={48} tickLine={false} axisLine={false} tickFormatter={(v: number) => numeroCurto(v)} />
            <ChartTooltip content={<ChartTooltipContent formatter={(v) => valorEscrito(Number(v), n.unidade)} />} />{n.meta !== null && <ReferenceLine y={n.meta} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" ifOverflow="extendDomain" label={{ value: "Meta", position: "insideTopRight", fontSize: 11 }} />}
            <Line dataKey="valor" stroke="var(--color-valor)" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} /></LineChart></ChartContainer>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">{podeMedir ? <Button variant="outline" className="h-11" onClick={() => setMedir(true)}>Atualizar o mês</Button> : <span />}{(n.origem || n.fonte) && <span className="text-xs text-muted-foreground">{[n.origem && ORIGEM_NUMERO[n.origem], n.fonte].filter(Boolean).join(": ")}</span>}</div>
    </section>
  );
}
