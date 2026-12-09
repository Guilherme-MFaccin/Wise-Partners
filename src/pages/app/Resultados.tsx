import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { moeda, moedaCurta, numeroCurto } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Resultados (30/11/2026): um BI por jornada. Pergunta: o programa está trazendo clientes, parceiros e receita para a Wise?
// Camadas (skill wise-dashboards): número principal, indicadores de apoio com comparação, explicação (tendência e funis),
// o que pede atenção. O banco entrega tudo pronto (resultados_painel); a tela só desenha. Período e indicador ficam na URL.

const Indicador = z.object({ atual: z.coerce.number(), anterior: z.coerce.number(), serie: z.array(z.object({ mes: z.string(), valor: z.coerce.number() })) });
const Etapa = z.object({ etapa: z.string(), valor: z.coerce.number() });
const Painel = z.object({
  periodo: z.object({ inicio: z.string(), fim: z.string(), anterior_inicio: z.string(), anterior_fim: z.string() }),
  indicadores: z.record(Indicador),
  funil_indicacao: z.array(Etapa),
  funil_parceiros: z.array(Etapa),
  atencao: z.object({ cadastros_na_fila: z.coerce.number(), reunioes_7_dias: z.coerce.number(), planos_atrasados: z.coerce.number(), comissoes_a_pagar: z.coerce.number() }),
});
// Tipo explícito: com o strict desligado no projeto, o z.infer deixa os campos opcionais
type Serie = { mes: string; valor: number }[];
type Painel = {
  periodo: { inicio: string; fim: string; anterior_inicio: string; anterior_fim: string };
  indicadores: Record<string, { atual: number; anterior: number; serie: Serie }>;
  funil_indicacao: { etapa: string; valor: number }[];
  funil_parceiros: { etapa: string; valor: number }[];
  atencao: { cadastros_na_fila: number; reunioes_7_dias: number; planos_atrasados: number; comissoes_a_pagar: number };
};

type Periodo = "mes" | "trimestre" | "semestre" | "ano";
const PERIODOS: { id: Periodo; rotulo: string }[] = [
  { id: "mes", rotulo: "Este mês" }, { id: "trimestre", rotulo: "Este trimestre" }, { id: "semestre", rotulo: "Últimos 6 meses" }, { id: "ano", rotulo: "Este ano" },
];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function intervalo(p: Periodo) {
  const h = new Date();
  const ini = p === "mes" ? new Date(h.getFullYear(), h.getMonth(), 1)
    : p === "trimestre" ? new Date(h.getFullYear(), Math.floor(h.getMonth() / 3) * 3, 1)
    : p === "semestre" ? new Date(h.getFullYear(), h.getMonth() - 5, 1)
    : new Date(h.getFullYear(), 0, 1);
  return { inicio: iso(ini), fim: iso(h) };
}

// Indicadores de apoio, na ordem da jornada. `link` leva à lista que explica o número.
const KPIS: { chave: string; rotulo: string; dica: string; dinheiro?: boolean; link: string }[] = [
  { chave: "diagnosticos", rotulo: "Diagnósticos pedidos", dica: "Clientes de parceiros que pediram a reunião ou fizeram o autodiagnóstico", link: "/app/oportunidades/wise" },
  { chave: "candidatos", rotulo: "Candidatos a parceiro", dica: "Empresas que se cadastraram pela página querendo ser parceiras", link: "/app/candidatos/funil" },
  { chave: "novos_parceiros", rotulo: "Novos parceiros com contrato", dica: "Parceiros comerciais que assinaram no período", link: "/app/parceiros" },
  { chave: "empresas", rotulo: "Empresas na comunidade", dica: "Clientes do grupo e empresas que se cadastraram para entrar na comunidade", link: "/app/parceiros" },
  { chave: "indicacoes_grupo", rotulo: "Indicações do grupo", dica: "Parceiros que o grupo indicou para os seus clientes", link: "/app/rfp" },
  { chave: "comissoes_pagas", rotulo: "Comissões pagas", dica: "Valor pago aos parceiros no período", dinheiro: true, link: "/app/comissoes" },
];
const HEROI = { chave: "clientes_fechados", rotulo: "Clientes fechados por indicação de parceiros", link: "/app/oportunidades/wise" };
const NOMES: Record<string, string> = Object.fromEntries([...KPIS, HEROI].map((k) => [k.chave, k.rotulo]));
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotuloMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}${m.slice(5, 7) === "01" ? ` ${m.slice(2, 4)}` : ""}`;

function Variacao({ atual, anterior, dinheiro }: { atual: number; anterior: number; dinheiro?: boolean }) {
  const dif = atual - anterior;
  const Icone = dif > 0 ? ArrowUpRight : dif < 0 ? ArrowDownRight : Minus;
  const valor = dinheiro ? moedaCurta(Math.abs(dif)) : numeroCurto(Math.abs(dif));
  const texto = dif === 0 ? "igual ao período anterior" : dif > 0 ? `+${valor} sobre o período anterior` : `${valor} a menos que o período anterior`;
  return (
    <p className={cn("mt-1 inline-flex items-center gap-1 text-xs", dif > 0 ? "text-menta-400" : "text-muted-foreground")}>
      <Icone className="h-3.5 w-3.5 shrink-0" aria-hidden />{texto}
    </p>
  );
}

// Minigráfico de 12 meses em barras CSS; os meses do período escolhido em menta
function Mini({ serie, inicio, alto }: { serie: { mes: string; valor: number }[]; inicio: string; alto?: boolean }) {
  const max = Math.max(1, ...serie.map((s) => s.valor));
  return (
    <div className={cn("mt-3 flex items-end gap-[3px]", alto ? "mt-auto h-24 pt-4" : "h-8")} aria-hidden>
      {serie.map((s) => (
        <span key={s.mes} className={cn("flex-1 rounded-[2px]", s.mes >= inicio.slice(0, 7) ? "bg-menta-500" : "bg-[hsl(var(--chart-muted))]")}
          style={{ height: `${Math.max(6, (s.valor / max) * 100)}%`, opacity: s.valor ? 1 : 0.45 }} />
      ))}
    </div>
  );
}

function Funil({ titulo, leitura, etapas, link, coorte }: { titulo: string; leitura: string; etapas: { etapa: string; valor: number }[]; link: string; coorte?: boolean }) {
  const max = Math.max(1, ...etapas.map((e) => e.valor));
  return (
    <section className="min-w-0 rounded-[18px] border border-white/10 bg-card p-4 sm:p-6" aria-label={titulo}>
      <h2 className="text-[1.25rem] font-semibold tracking-[-0.017em]">{titulo}</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">{leitura}</p>
      <ol className="space-y-3">
        {etapas.map((e, i) => {
          const taxa = coorte && i > 0 && etapas[i - 1].valor > 0 ? Math.round((e.valor / etapas[i - 1].valor) * 100) : null;
          return (
            <li key={e.etapa}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0">{e.etapa}</span>
                <span className="shrink-0 tabular-nums"><strong>{e.valor.toLocaleString("pt-BR")}</strong>{taxa !== null && <span className="ml-2 text-xs text-muted-foreground">{taxa}% da etapa anterior</span>}</span>
              </div>
              <div className="h-2.5 rounded-full bg-white/5">
                <div className={cn("h-full rounded-full", i === 0 ? "bg-menta-500" : "bg-menta-500/60")} style={{ width: `${(e.valor / max) * 100}%`, minWidth: e.valor ? 6 : 0 }} />
              </div>
            </li>
          );
        })}
      </ol>
      <Link to={link} className="mt-4 inline-flex items-center gap-1 text-sm text-menta-400 hover:underline">Ver a lista <ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link>
    </section>
  );
}

export default function Resultados() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const periodo = (PERIODOS.some((p) => p.id === params.get("periodo")) ? params.get("periodo") : "trimestre") as Periodo;
  const foco = params.get("indicador") && NOMES[params.get("indicador")!] ? params.get("indicador")! : HEROI.chave;
  const mudar = (k: string, v: string) => setParams((a) => { const n = new URLSearchParams(a); n.set(k, v); return n; }, { replace: true });
  const [verDados, setVerDados] = useState(false);
  const { inicio, fim } = intervalo(periodo);
  const q = useQuery({
    queryKey: ["resultados-painel", inicio, fim], enabled: isParcerias,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("resultados_painel" as any, { p_inicio: inicio, p_fim: fim });
      if (error) throw error;
      return Painel.parse(data) as unknown as Painel;
    },
  });
  const d = q.data;
  const serieFoco = useMemo(() => (d?.indicadores[foco]?.serie ?? []).map((s) => ({ ...s, rotulo: rotuloMes(s.mes), noPeriodo: s.mes >= inicio.slice(0, 7) })), [d, foco, inicio]);
  const dinheiroFoco = KPIS.find((k) => k.chave === foco)?.dinheiro;
  const config = { valor: { label: NOMES[foco], color: "hsl(var(--chart-1))" } } satisfies ChartConfig;

  const seletor = (
    <div role="radiogroup" aria-label="Período" className="flex flex-wrap gap-1 rounded-[10px] border border-white/10 bg-card p-1">
      {PERIODOS.map((p) => (
        <button key={p.id} type="button" role="radio" aria-checked={periodo === p.id} onClick={() => mudar("periodo", p.id)}
          className={cn("min-h-9 rounded-[8px] px-3 text-sm font-medium text-muted-foreground hover:text-foreground", periodo === p.id && "bg-white/10 text-foreground")}>{p.rotulo}</button>
      ))}
    </div>
  );
  const cab = <Cabecalho titulo="Resultados" descricao="O programa está trazendo clientes, parceiros e receita para a Wise?" acoes={isParcerias ? seletor : undefined} />;
  if (!isParcerias) return <div>{cab}<Vazio titulo="Sem permissão">Só a Gestão vê os resultados.</Vazio></div>;
  if (q.isLoading) return <div>{cab}<Carregando /></div>;
  if (q.error || !d) return <div>{cab}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>;

  const heroi = d.indicadores[HEROI.chave];
  const comparacao = `${d.periodo.anterior_inicio.split("-").reverse().join("/")} a ${d.periodo.anterior_fim.split("-").reverse().join("/")}`;
  const atencao = [
    { n: d.atencao.cadastros_na_fila, texto: "cadastros novos esperando contato", link: "/app/candidatos/funil" },
    { n: d.atencao.reunioes_7_dias, texto: "reuniões de diagnóstico nos próximos 7 dias", link: "/app/oportunidades/wise" },
    { n: d.atencao.planos_atrasados, texto: "planos de ação atrasados", link: "/app/oportunidades/wise" },
  ];

  return (
    <div className="space-y-6">
      {cab}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* 1. Número principal */}
        <Link to={HEROI.link} onClick={(e) => { e.preventDefault(); mudar("indicador", HEROI.chave); }}
          className={cn("pressionavel flex min-w-0 flex-col rounded-[18px] border bg-card p-5 sm:p-6 lg:col-span-5", foco === HEROI.chave ? "border-menta-500/50" : "border-white/10")}>
          <p className="text-sm font-semibold text-muted-foreground">{HEROI.rotulo}</p>
          <p className="mt-2 text-[3rem] font-bold leading-none tracking-[-0.03em] tabular-nums">{heroi.atual.toLocaleString("pt-BR")}</p>
          <Variacao atual={heroi.atual} anterior={heroi.anterior} />
          <p className="mt-1 text-xs text-muted-foreground">Comparado com {comparacao}</p>
          <Mini serie={heroi.serie} inicio={d.periodo.inicio} alto />
          <p className="mt-2 text-xs text-muted-foreground">Últimos 12 meses</p>
        </Link>

        {/* 2. Indicadores de apoio: clicar troca o gráfico de tendência */}
        <ul className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
          {KPIS.map((k) => {
            const v = d.indicadores[k.chave];
            return (
              <li key={k.chave}>
                <button type="button" onClick={() => mudar("indicador", k.chave)} aria-pressed={foco === k.chave} title={k.dica}
                  className={cn("pressionavel flex h-full w-full flex-col rounded-[14px] border bg-card p-4 text-left hover:border-menta-500/40",
                    foco === k.chave ? "border-menta-500/50" : "border-white/10")}>
                  <span className="text-sm text-muted-foreground">{k.rotulo}</span>
                  <span className="mt-1 text-[1.5rem] font-bold leading-tight tabular-nums" title={k.dinheiro ? moeda(v.atual) : undefined}>
                    {k.dinheiro ? moedaCurta(v.atual) : v.atual.toLocaleString("pt-BR")}
                  </span>
                  <Variacao atual={v.atual} anterior={v.anterior} dinheiro={k.dinheiro} />
                  <Mini serie={v.serie} inicio={d.periodo.inicio} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* 3. Tendência do indicador escolhido */}
        <section aria-labelledby="t-tendencia" className="min-w-0 rounded-[18px] border border-white/10 bg-card p-4 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="t-tendencia" className="text-[1.25rem] font-semibold tracking-[-0.017em]">{NOMES[foco]} mês a mês</h2>
              <p className="mt-1 text-sm text-muted-foreground">Últimos 12 meses. Em menta, os meses do período escolhido. Toque num indicador acima para trocar.</p>
            </div>
            <button type="button" className="text-sm text-menta-400 hover:underline" onClick={() => setVerDados((v) => !v)} aria-expanded={verDados}>
              {verDados ? "Ver gráfico" : "Ver dados"}
            </button>
          </div>
          {verDados ? (
            <table className="mt-4 w-full text-sm">
              <thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Mês</th><th className="py-1 text-right font-medium">{NOMES[foco]}</th></tr></thead>
              <tbody>{serieFoco.map((s) => <tr key={s.mes} className="border-t border-white/5"><td className="py-1.5">{s.mes.split("-").reverse().join("/")}</td><td className="py-1.5 text-right tabular-nums">{dinheiroFoco ? moeda(s.valor) : s.valor.toLocaleString("pt-BR")}</td></tr>)}</tbody>
            </table>
          ) : (
            <ChartContainer config={config} className="mt-4 h-[220px] w-full sm:h-[280px]" role="img"
              aria-label={`${NOMES[foco]} por mês nos últimos 12 meses: ${serieFoco.map((s) => `${s.rotulo} ${s.valor}`).join(", ")}`}>
              <BarChart data={serieFoco} margin={{ left: -12, right: 4, top: 8 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--chart-grid))" />
                <XAxis dataKey="rotulo" tickLine={false} axisLine={false} tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={dinheiroFoco ? 64 : 36}
                  tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} tickFormatter={(v: number) => (dinheiroFoco ? moedaCurta(v) : numeroCurto(v))} />
                <ChartTooltip cursor={{ fill: "hsl(var(--chart-grid))" }}
                  content={<ChartTooltipContent formatter={(v) => <span className="tabular-nums">{dinheiroFoco ? moeda(Number(v)) : Number(v).toLocaleString("pt-BR")}</span>} />} />
                <Bar dataKey="valor" radius={4}>
                  {serieFoco.map((s) => <Cell key={s.mes} fill={s.noPeriodo ? "hsl(var(--chart-1))" : "hsl(var(--chart-muted))"} />)}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </section>

        {/* 4. O que pede atenção agora */}
        <section aria-labelledby="t-atencao" className="min-w-0 rounded-[18px] border border-white/10 bg-card p-4 sm:p-6 lg:col-span-4">
          <h2 id="t-atencao" className="text-[1.25rem] font-semibold tracking-[-0.017em]">Pede atenção agora</h2>
          <ul className="mt-3 divide-y divide-white/5">
            {atencao.map((a) => (
              <li key={a.texto}>
                <Link to={a.link} className="flex min-h-12 items-center gap-3 py-2 hover:text-menta-400">
                  <span className={cn("w-10 shrink-0 text-right text-xl font-bold tabular-nums", a.n ? "text-foreground" : "text-muted-foreground")}>{a.n}</span>
                  <span className="min-w-0 flex-1 text-sm">{a.texto}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
            <li>
              <Link to="/app/comissoes" className="flex min-h-12 items-center gap-3 py-2 hover:text-menta-400">
                <span className="w-10 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 text-sm"><strong className="tabular-nums" title={moeda(d.atencao.comissoes_a_pagar)}>{moedaCurta(d.atencao.comissoes_a_pagar)}</strong> em comissões a pagar</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          </ul>
        </section>
      </div>

      {/* 5. Com quem a Wise mais interage (05/12/2026): o programa gira em torno do contato com os parceiros */}
      <Interacao />

      {/* Explicação: as duas jornadas */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Funil titulo="Jornada do diagnóstico" coorte link="/app/oportunidades/wise" etapas={d.funil_indicacao}
          leitura="Dos clientes que pediram o diagnóstico no período, quantos chegaram a cada etapa." />
        <Funil titulo="Entrada de parceiros hoje" link="/app/candidatos/funil" etapas={d.funil_parceiros}
          leitura="Quantas empresas estão em cada fase do funil de parceiros agora, de quem se cadastrou até quem já está ativo." />
      </div>
    </div>
  );
}

// Parceiros com mais interação nos últimos 90 dias, e os que esfriaram em relação aos 90 dias anteriores.
// O banco soma e ordena (resultados_interacao); a tela só lista. Pesos explicados no rodapé do bloco.
type LinhaInteracao = {
  grupo: "mais" | "esfriando"; parceiro_id: string; parceiro: string; pontos: number; pontos_antes: number;
  indicacoes_recebidas: number; cadastros_link: number; reunioes: number; encontros: number; indicacoes_enviadas: number;
  contatos: number; dias_whatsapp: number; ultima_interacao: string | null;
};
const PARTES: { k: keyof LinhaInteracao; um: string; varios: string }[] = [
  { k: "indicacoes_recebidas", um: "indicação recebida", varios: "indicações recebidas" },
  { k: "cadastros_link", um: "cadastro pelo link", varios: "cadastros pelo link" },
  { k: "reunioes", um: "reunião", varios: "reuniões" },
  { k: "encontros", um: "encontro da Base Ativa", varios: "encontros da Base Ativa" },
  { k: "indicacoes_enviadas", um: "indicação enviada", varios: "indicações enviadas" },
  { k: "contatos", um: "contato registrado", varios: "contatos registrados" },
  { k: "dias_whatsapp", um: "dia de conversa no WhatsApp", varios: "dias de conversa no WhatsApp" },
];
const resumoPartes = (l: LinhaInteracao) =>
  PARTES.filter((p) => Number(l[p.k]) > 0).map((p) => `${l[p.k]} ${Number(l[p.k]) === 1 ? p.um : p.varios}`).join(" · ");

function Interacao() {
  const q = useQuery({
    queryKey: ["resultados-interacao"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("resultados_interacao" as any, { p_dias: 90, p_limite: 10 });
      if (error) throw error;
      return (data ?? []) as unknown as LinhaInteracao[];
    },
  });
  const mais = (q.data ?? []).filter((l) => l.grupo === "mais");
  const esfriando = (q.data ?? []).filter((l) => l.grupo === "esfriando");
  return (
    <section aria-labelledby="t-interacao" className="min-w-0 rounded-[18px] border border-white/10 bg-card p-4 sm:p-6">
      <h2 id="t-interacao" className="text-[1.25rem] font-semibold tracking-[-0.017em]">Parceiros com mais interação</h2>
      <p className="mt-1 text-sm text-muted-foreground">Com quem a Wise mais trocou nos últimos 90 dias: indicações, cadastros, reuniões, encontros e conversas.</p>
      {q.isLoading ? <Carregando /> : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} /> : (
        <div className="mt-4 grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            {!mais.length ? <p className="rounded-[14px] bg-muted/50 p-4 text-sm">Nenhuma interação registrada nos últimos 90 dias.</p> : (
              <ol className="divide-y divide-white/5">
                {mais.map((l, i) => (
                  <li key={l.parceiro_id}>
                    <Link to={`/app/parceiros/${l.parceiro_id}`} className="flex min-h-14 items-center gap-3 py-2.5 hover:text-menta-400">
                      <span className="w-6 shrink-0 text-right text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{l.parceiro}</span>
                        <span className="block text-xs text-muted-foreground">{resumoPartes(l)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-lg font-bold leading-none tabular-nums">{l.pontos}</span>
                        <span className="text-[0.6875rem] text-muted-foreground">pontos</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="min-w-0 lg:col-span-4">
            <h3 className="text-sm font-semibold">Esfriando</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Tinham bastante contato nos 90 dias anteriores e agora caíram para menos da metade.</p>
            {!esfriando.length ? <p className="mt-3 text-sm text-muted-foreground">Nenhum parceiro esfriou.</p> : (
              <ul className="mt-2 divide-y divide-white/5">
                {esfriando.map((l) => (
                  <li key={l.parceiro_id}>
                    <Link to={`/app/parceiros/${l.parceiro_id}`} className="flex min-h-12 items-center gap-3 py-2 hover:text-menta-400">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{l.parceiro}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">de {l.pontos_antes} para {l.pontos}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Pontos: indicação recebida 8, cadastro pelo link 6, reunião 5, encontro da Base Ativa 4, indicação enviada 3, contato registrado 2,
        dia com mensagem do parceiro no WhatsApp 1.
      </p>
    </section>
  );
}
