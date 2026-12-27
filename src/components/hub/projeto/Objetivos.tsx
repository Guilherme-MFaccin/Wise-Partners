import { useMemo, useState, type FormEvent } from "react";
import { ChevronDown, Gauge, Loader2, Pencil, Plus, Target, Trash2, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Segmentado } from "@/components/comum/Visoes";
import { Anel } from "@/components/kit/Anel";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { Folha } from "@/components/kit/Folha";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { lerValor } from "@/lib/formulario/pedidos";
import { diaCurto, hojeISO, numeroBr } from "@/lib/formato";
import { cn } from "@/lib/utils";
import {
  FONTES, SITUACAO, medida, useApagarObjetivo, useApagarResultado, useEmpresaDoProjeto, useMedir, useObjetivos, useSalvarObjetivo, useSalvarResultado, type Objetivo, type Resultado,
} from "./dados";

// Objetivos do projeto (01/2027), no formato OKR: aonde a empresa quer chegar e os resultados que provam que ela chegou. Pergunta: "Estamos
// chegando aonde combinamos?". Saem prontos do plano; a conta principal ajusta, e quem cuida de cada número registra a medição.
const cartao = "sombra-cartao rounded-[22px] border border-border bg-card";
const numeroDe = (s: string) => (s.trim() ? lerValor(s) : null);
const paraCampo = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));

type Janela = { tipo: "medir" } | { tipo: "objetivo"; o?: Objetivo } | { tipo: "resultado"; o: Objetivo; r?: Resultado } | { tipo: "ver"; o: Objetivo; r: Resultado } | null;

export function PainelObjetivos({ semPlano }: { semPlano?: React.ReactNode }) {
  const q = useObjetivos();
  const { lider } = useEmpresaDoProjeto();
  const [janela, setJanela] = useState<Janela>(null);
  const fechar = () => setJanela(null);
  const lista = useMemo(() => q.data ?? [], [q.data]);
  if (q.isLoading) return <EsqueletoTela blocos={["h-40", "h-28", "h-28"]} rotulo="Carregando os objetivos" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;

  const criar = lider && <Button variant="outline" className="h-11" onClick={() => setJanela({ tipo: "objetivo" })}><Plus />Criar objetivo</Button>;
  const janelas = (
    <Dialog open={!!janela} onOpenChange={(v) => !v && fechar()}>
      {janela?.tipo === "medir" && <Medir lista={lista} aoFechar={fechar} />}
      {janela?.tipo === "objetivo" && <EditarObjetivo o={janela.o} aoFechar={fechar} />}
      {janela?.tipo === "resultado" && <EditarResultado o={janela.o} r={janela.r} aoFechar={fechar} />}
      {janela?.tipo === "ver" && <VerResultado o={janela.o} r={janela.r} aoFechar={fechar} aoEditar={() => setJanela({ tipo: "resultado", o: janela.o, r: janela.r })} />}
    </Dialog>
  );
  if (!lista.length) {
    return (
      <>
        {semPlano ?? (
          <section className={cn(cartao, "p-6 sm:p-8")}>
            <Target className="size-7 text-menta-400" aria-hidden />
            <h2 className="mt-3 text-xl font-semibold tracking-[-0.018em]">Nenhum objetivo ainda</h2>
            <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Os objetivos chegam junto com o plano de ação. {lider ? "Se quiser, crie o primeiro agora." : "Quem cria é a conta principal da empresa."}</p>
            {criar && <div className="mt-5">{criar}</div>}
          </section>
        )}
        {janelas}
      </>
    );
  }
  const medir = lista.reduce((n, o) => n + o.medir, 0);
  const media = Math.round(lista.reduce((n, o) => n + (o.pct ?? 0), 0) / lista.length);
  const ritmo = lista.filter((o) => o.situacao === "no_ritmo" || o.situacao === "concluido").length;
  const risco = lista.filter((o) => o.situacao === "atencao" || o.situacao === "atrasado").length;
  // Abertos: os que pedem atenção agora; sem nenhum, o primeiro
  const abrir = new Set(lista.filter((o) => o.situacao !== "futuro" && o.situacao !== "concluido").slice(0, 2).map((o) => o.id));

  return (
    <div className="space-y-5">
      <section className={cn(cartao, "flex flex-col gap-6 p-5 sm:flex-row sm:items-center sm:gap-8 sm:p-7")} aria-labelledby="t-geral">
        <Anel pct={media} rotulo="Avanço dos objetivos" />
        <div className="min-w-0 flex-1">
          <h2 id="t-geral" className="text-balance text-xl font-semibold tracking-[-0.018em] sm:text-2xl">{ritmo === lista.length ? "Todos os objetivos estão no ritmo" : `${ritmo} de ${lista.length} objetivos no ritmo`}</h2>
          <p className="mt-1.5 max-w-[56ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            {risco ? `${risco === 1 ? "Um objetivo está" : `${risco} objetivos estão`} atrás do prazo combinado. ` : ""}O que ainda não foi medido conta como zero.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {medir > 0 && <Button className="h-11" onClick={() => setJanela({ tipo: "medir" })}><Gauge />{medir === 1 ? "Medir 1 resultado" : `Medir ${medir} resultados`}</Button>}
            {criar}
          </div>
        </div>
      </section>

      <ul className="space-y-4">
        {lista.map((o) => <li key={o.id}><CartaoObjetivo o={o} aberto={abrir.has(o.id) || lista.length === 1} lider={lider} aoAbrir={setJanela} /></li>)}
      </ul>
      {janelas}
    </div>
  );
}

export function Barra({ pct, rotulo, className }: { pct: number; rotulo: string; className?: string }) {
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className={cn("h-2 overflow-hidden rounded-full bg-foreground/10", className)}>
      <div className="h-full origin-left rounded-full bg-primary transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `scaleX(${pct / 100})` }} />
    </div>
  );
}

function CartaoObjetivo({ o, aberto, lider, aoAbrir }: { o: Objetivo; aberto: boolean; lider: boolean; aoAbrir: (j: Janela) => void }) {
  const s = SITUACAO[o.situacao];
  const { wise } = useEmpresaDoProjeto();
  const quando = o.mes ? `Mês ${o.mes}` : o.do_plano ? "Plano inteiro" : "Criado pela empresa";
  return (
    <details open={aberto} className={cn(cartao, "group overflow-hidden")}>
      <summary className="cursor-pointer list-none p-5 transition-colors active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:p-6 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.8125rem] text-muted-foreground"><Pilula tom={s.tom}>{s.rotulo}</Pilula>{quando}{o.prazo && `, até ${diaCurto(o.prazo)}`}</p>
            <h3 className="mt-2 text-pretty text-lg font-semibold leading-snug tracking-[-0.012em]">{o.titulo}</h3>
          </div>
          <span className="shrink-0 pt-1 text-right font-display text-2xl font-bold leading-none tabular-nums">{o.pct ?? 0}%</span>
          <ChevronDown className="mt-1.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </div>
        <Barra pct={o.pct ?? 0} rotulo={`Avanço: ${o.titulo}`} className="mt-4" />
      </summary>
      <div className="border-t border-border">
        {o.por_que && <p className="max-w-[68ch] px-5 pt-4 text-[0.9375rem] leading-relaxed text-muted-foreground sm:px-6">{o.por_que}</p>}
        {o.resultados.length ? (
          <ul className="divide-y divide-border">{o.resultados.map((r) => <li key={r.id}><LinhaResultado r={r} aoTocar={() => aoAbrir({ tipo: "ver", o, r })} /></li>)}</ul>
        ) : <p className="px-5 py-4 text-[0.9375rem] leading-relaxed text-muted-foreground sm:px-6">{o.por_tarefas ? "Este objetivo anda conforme as tarefas dele ficam prontas." : "Ainda sem um resultado para medir."}</p>}
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3 sm:px-5">
          {o.tarefas.total > 0 && (wise ? <p className="mr-auto px-1 text-sm text-muted-foreground">{o.tarefas.feitas} de {o.tarefas.total} tarefas feitas</p>
            : <Link to={`/parceiro/cronograma?objetivo=${o.id}`} className="mr-auto inline-flex min-h-10 items-center rounded-[6px] px-1 text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{o.tarefas.feitas} de {o.tarefas.total} tarefas feitas</Link>)}
          {lider && <>
            <Button variant="ghost" size="sm" className={cn("min-h-10", !o.tarefas.total && "ml-auto")} onClick={() => aoAbrir({ tipo: "resultado", o })}><Plus />Resultado</Button>
            <Button variant="ghost" size="sm" className="min-h-10" onClick={() => aoAbrir({ tipo: "objetivo", o })}><Pencil />Editar</Button>
          </>}
        </div>
      </div>
    </details>
  );
}

/** "De 42% para 15%", ou o que faltar escrito com as palavras do plano */
function caminho(r: Resultado) {
  if (r.reservado) return "Só a conta principal vê os valores";
  if (r.tipo === "entrega") return "Entrega do mês";
  const de = r.base !== null ? medida(r.base, r) : r.base_texto && r.base_texto.length < 40 ? r.base_texto : null;
  if (r.meta === null) return r.meta_texto && /defin/i.test(r.meta_texto) ? "Meta a definir depois da primeira medição" : r.meta_texto ? `Meta: ${r.meta_texto}` : "Meta a definir";
  return de && !/^(ausente|n[aã]o medid)/i.test(de) ? `De ${de} para ${medida(r.meta, r)}` : `Meta de ${medida(r.meta, r)}`;
}

function LinhaResultado({ r, aoTocar }: { r: Resultado; aoTocar: () => void }) {
  const feito = r.pct === 100;
  return (
    <button type="button" onClick={aoTocar} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 text-left transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_9rem_7rem] sm:px-6 [@media(hover:hover)]:hover:bg-muted/50">
      <span className="min-w-0">
        <span className="block text-pretty text-[0.9375rem] font-medium leading-snug">{r.titulo}</span>
        <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{caminho(r)}</span>
      </span>
      <span className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">{r.pct !== null && r.tipo === "numero" && <Barra pct={r.pct} rotulo={`Avanço: ${r.titulo}`} className="h-1.5" />}</span>
      <span className="text-right">
        <span className={cn("block text-[0.9375rem] font-semibold tabular-nums", feito && "text-menta-400", r.atual === null && "text-muted-foreground")}>{r.reservado ? (r.pct !== null ? `${r.pct}%` : "Reservado") : r.atual === null ? (r.tipo === "entrega" ? "A fazer" : r.fonte === "manual" ? "Sem medida" : "Sem vendas") : medida(r.atual, r)}</span>
        <span className={cn("block text-xs", r.medir ? "text-warning" : "text-muted-foreground")}>{r.medir ? "Hora de medir" : r.medido_em ? diaCurto(r.medido_em) : ""}</span>
      </span>
    </button>
  );
}

// ------------------------------------------------------------------ medir de uma vez o que está na hora
function CampoMedida({ r, valor, aoMudar }: { r: Resultado; valor: string; aoMudar: (v: string) => void }) {
  if (r.tipo === "entrega") {
    return <Segmentado rotulo={r.titulo} valor={valor || "0"} onChange={aoMudar} opcoes={[{ id: "0", rotulo: "A fazer" }, { id: "1", rotulo: "Feito" }]} className="w-full [&_button]:min-h-10" />;
  }
  return (
    <div className="flex items-center gap-2">
      <Input id={`m-${r.id}`} inputMode="decimal" className="h-11 text-base" value={valor} onChange={(e) => aoMudar(e.target.value)} placeholder={r.atual !== null ? `Último: ${numeroBr(r.atual)}` : "Quanto está hoje"} aria-describedby={`u-${r.id}`} />
      <span id={`u-${r.id}`} className="shrink-0 text-sm text-muted-foreground">{r.unidade}</span>
    </div>
  );
}

function Medir({ lista, aoFechar }: { lista: Objetivo[]; aoFechar: () => void }) {
  const itens = lista.flatMap((o) => o.resultados.filter((r) => r.medir));
  const [v, setV] = useState<Record<string, string>>({});
  const medir = useMedir();
  const prontos = itens.map((r) => ({ id: r.id, valor: r.tipo === "entrega" ? (v[r.id] === "1" ? 1 : null) : numeroDe(v[r.id] ?? "") })).filter((m): m is { id: string; valor: number } => m.valor !== null);
  function enviar(e: FormEvent) { e.preventDefault(); if (prontos.length) medir.mutate({ medicoes: prontos }, { onSuccess: aoFechar }); }
  return (
    <Folha className="sm:max-w-lg">
      <form onSubmit={enviar} className="space-y-5">
        <div>
          <DialogTitle className="text-xl">Como estão os números hoje?</DialogTitle>
          <DialogDescription className="mt-1.5 leading-relaxed">Preencha só o que você sabe. O resto fica para depois.</DialogDescription>
        </div>
        <ul className="space-y-4">
          {itens.map((r) => (
            <li key={r.id} className="space-y-1.5">
              <Label htmlFor={r.tipo === "entrega" ? undefined : `m-${r.id}`} className="text-[0.9375rem] leading-snug">{r.titulo}</Label>
              <CampoMedida r={r} valor={v[r.id] ?? ""} aoMudar={(x) => setV((a) => ({ ...a, [r.id]: x }))} />
            </li>
          ))}
        </ul>
        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={!prontos.length || medir.isPending}>{medir.isPending && <Loader2 className="animate-spin" />}{prontos.length > 1 ? `Salvar ${prontos.length} medições` : "Salvar"}</Button>
      </form>
    </Folha>
  );
}

// ------------------------------------------------------------------ um resultado: história, medição e edição
function VerResultado({ o, r, aoFechar, aoEditar }: { o: Objetivo; r: Resultado; aoFechar: () => void; aoEditar: () => void }) {
  const { lider } = useEmpresaDoProjeto();
  const medir = useMedir();
  const [v, setV] = useState(r.tipo === "entrega" ? String(r.atual ?? 0) : "");
  const [nota, setNota] = useState("");
  const [data, setData] = useState(hojeISO());
  const valor = r.tipo === "entrega" ? Number(v || 0) : numeroDe(v);
  function enviar(e: FormEvent) { e.preventDefault(); if (valor !== null) medir.mutate({ medicoes: [{ id: r.id, valor, nota: nota.trim() || null }], data }, { onSuccess: aoFechar }); }
  return (
    <Folha className="sm:max-w-lg">
      <div className="space-y-5">
        <div className="pr-6">
          <DialogTitle className="text-xl leading-snug">{r.titulo}</DialogTitle>
          <DialogDescription className="mt-1.5 leading-relaxed">{caminho(r)}{r.prazo && `, até ${diaCurto(r.prazo)}`}.{r.responsavel && ` Quem cuida: ${r.responsavel}.`}</DialogDescription>
        </div>
        {r.formula && <p className="rounded-[12px] bg-muted/60 p-3 text-sm leading-relaxed"><span className="font-medium">Como calcular: </span>{r.formula}</p>}
        {r.marcos.length > 0 && <p className="text-sm text-muted-foreground">{r.marcos.map((m) => `No mês ${m.mes}: ${m.texto}`).join(". ")}</p>}
        {r.fonte !== "manual" ? (
          <p className="flex items-start gap-2 rounded-[12px] bg-muted/60 p-3 text-sm leading-relaxed"><TrendingUp className="mt-0.5 size-4 shrink-0 text-menta-400" aria-hidden />Este número sai sozinho das vendas lançadas em Resultados.</p>
        ) : (
          <form onSubmit={enviar} className="space-y-3">
            <Label htmlFor={`m-${r.id}`}>{r.tipo === "entrega" ? "Está pronto?" : "Quanto está agora?"}</Label>
            <CampoMedida r={r} valor={v} aoMudar={setV} />
            <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
              <div className="space-y-1.5"><Label htmlFor="med-data">Dia</Label><Input id="med-data" type="date" className="h-11" max={hojeISO()} value={data} onChange={(e) => setData(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="med-nota">Nota <span className="font-normal text-muted-foreground">(opcional)</span></Label><Input id="med-nota" className="h-11" maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} /></div>
            </div>
            <Button type="submit" className="h-11 w-full" disabled={valor === null || !data || medir.isPending}>{medir.isPending && <Loader2 className="animate-spin" />}Salvar medição</Button>
          </form>
        )}
        {r.historico.length > 0 && (
          <section aria-labelledby="hist">
            <h3 id="hist" className="text-sm font-semibold">Medições</h3>
            <ol className="mt-2 divide-y divide-border rounded-[14px] border border-border">
              {[...r.historico].reverse().slice(0, 8).map((h) => (
                <li key={h.data} className="flex items-baseline gap-3 px-3.5 py-2.5 text-sm"><span className="w-16 shrink-0 text-muted-foreground">{diaCurto(h.data)}</span><span className="min-w-0 flex-1 text-muted-foreground">{h.nota}</span><span className="font-semibold tabular-nums">{medida(h.valor, r)}</span></li>
              ))}
            </ol>
          </section>
        )}
        {lider && <Button variant="ghost" className="w-full" onClick={aoEditar}><Pencil />{r.meta === null ? "Definir a meta" : "Editar o resultado"}</Button>}
      </div>
      <span className="sr-only">Do objetivo {o.titulo}</span>
    </Folha>
  );
}

function Apagar({ titulo, texto, aoApagar }: { titulo: string; texto: string; aoApagar: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button type="button" variant="ghost" className="h-11 text-red-300"><Trash2 />Apagar</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{titulo}</AlertDialogTitle><AlertDialogDescription>{texto}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Manter</AlertDialogCancel><AlertDialogAction onClick={aoApagar}>Apagar</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function EditarObjetivo({ o, aoFechar }: { o?: Objetivo; aoFechar: () => void }) {
  const salvar = useSalvarObjetivo();
  const apagar = useApagarObjetivo();
  const [f, setF] = useState({ titulo: o?.titulo ?? "", por_que: o?.por_que ?? "", inicio: o?.inicio ?? hojeISO(), prazo: o?.prazo ?? "" });
  const datas = !f.inicio || !f.prazo || f.inicio <= f.prazo;
  const ok = f.titulo.trim().length >= 3 && datas;
  return (
    <Folha className="sm:max-w-lg">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ok) salvar.mutate({ id: o?.id, ...f }, { onSuccess: aoFechar }); }}>
        <div><DialogTitle className="text-xl">{o ? "Editar objetivo" : "Criar objetivo"}</DialogTitle><DialogDescription className="mt-1.5">Uma frase curta, que qualquer pessoa do time entenda.</DialogDescription></div>
        <div className="space-y-1.5"><Label htmlFor="ob-t">Aonde a empresa quer chegar</Label><Textarea id="ob-t" rows={2} maxLength={300} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder="Ex.: Fazer os clientes antigos voltarem a comprar" /></div>
        <div className="space-y-1.5"><Label htmlFor="ob-p">Por que isso importa <span className="font-normal text-muted-foreground">(opcional)</span></Label><Textarea id="ob-p" rows={2} maxLength={1000} value={f.por_que} onChange={(e) => setF({ ...f, por_que: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5"><Label htmlFor="ob-i">Começa</Label><Input id="ob-i" type="date" className="h-11" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="ob-f">Termina</Label><Input id="ob-f" type="date" className="h-11" value={f.prazo} aria-invalid={!datas} aria-describedby={datas ? undefined : "ob-e"} onChange={(e) => setF({ ...f, prazo: e.target.value })} /></div>
        </div>
        {!datas && <p id="ob-e" role="alert" className="text-sm text-red-300">O fim precisa ser depois do começo.</p>}
        <div className="flex gap-2">
          {o && <Apagar titulo="Apagar este objetivo?" texto="Ele sai da lista com os resultados e as medições. As tarefas continuam." aoApagar={() => apagar.mutate(o.id, { onSuccess: aoFechar })} />}
          <Button type="submit" className="ml-auto h-11" disabled={!ok || salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" />}Salvar</Button>
        </div>
      </form>
    </Folha>
  );
}

const RITMOS = ["semanal", "quinzenal", "mensal"];
function EditarResultado({ o, r, aoFechar }: { o: Objetivo; r?: Resultado; aoFechar: () => void }) {
  const salvar = useSalvarResultado();
  const apagar = useApagarResultado();
  const [f, setF] = useState({
    titulo: r?.titulo ?? "", tipo: r?.tipo ?? "numero", unidade: r?.unidade ?? "", base: r?.tipo === "entrega" ? "" : paraCampo(r?.base ?? null), meta: r?.tipo === "entrega" ? "" : paraCampo(r?.meta ?? null),
    direcao: r?.direcao ?? "subir", fonte: r?.fonte ?? "manual", frequencia: r?.frequencia && RITMOS.includes(r.frequencia.toLowerCase()) ? r.frequencia.toLowerCase() : "mensal", responsavel: r?.responsavel ?? "", prazo: r?.prazo ?? o.prazo ?? "",
  });
  const base = numeroDe(f.base), meta = numeroDe(f.meta);
  const ok = f.titulo.trim().length >= 2 && (f.tipo === "entrega" || meta !== null);
  return (
    <Folha className="sm:max-w-lg">
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        salvar.mutate({ id: r?.id, objetivo_id: o.id, titulo: f.titulo, tipo: f.tipo, unidade: f.tipo === "entrega" ? "" : f.unidade, base, meta, fonte: f.fonte, frequencia: f.frequencia, responsavel: f.responsavel || null, prazo: f.prazo || null,
          direcao: base !== null && meta !== null && base !== meta ? (meta < base ? "descer" : "subir") : f.direcao }, { onSuccess: aoFechar });
      }}>
        <div><DialogTitle className="text-xl">{r ? "Editar resultado" : "Novo resultado"}</DialogTitle><DialogDescription className="mt-1.5">Como a empresa vai saber que chegou lá?</DialogDescription></div>
        <Segmentado rotulo="Tipo de resultado" valor={f.tipo} onChange={(tipo) => setF({ ...f, tipo })} opcoes={[{ id: "numero", rotulo: "Um número" }, { id: "entrega", rotulo: "Uma entrega" }]} className="[&_button]:min-h-10" />
        {f.tipo === "numero" && (
          <div className="space-y-1.5">
            <Label htmlFor="rc-fonte">De onde vem o número</Label>
            <Select value={f.fonte} onValueChange={(v) => { const x = v as Resultado["fonte"]; setF({ ...f, fonte: x, ...(x === "manual" ? {} : { unidade: FONTES[x].unidade, titulo: f.titulo || FONTES[x].rotulo }) }); }}>
              <SelectTrigger id="rc-fonte" className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">A empresa mede e escreve</SelectItem>
                {(Object.keys(FONTES) as (keyof typeof FONTES)[]).map((k) => <SelectItem key={k} value={k}>{FONTES[k].rotulo}, das vendas lançadas</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-1.5"><Label htmlFor="rc-t">{f.tipo === "entrega" ? "O que vai ficar pronto" : "O que vai ser medido"}</Label><Input id="rc-t" className="h-11" maxLength={200} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder={f.tipo === "entrega" ? "Ex.: Meta de cada vendedor publicada" : "Ex.: Clientes que voltaram a comprar"} /></div>
        {f.tipo === "numero" && (
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5"><Label htmlFor="rc-b">Hoje</Label><Input id="rc-b" inputMode="decimal" className="h-11" value={f.base} onChange={(e) => setF({ ...f, base: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="rc-m">Meta</Label><Input id="rc-m" inputMode="decimal" className="h-11" value={f.meta} onChange={(e) => setF({ ...f, meta: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="rc-u">Unidade</Label><Input id="rc-u" className="h-11" maxLength={20} value={f.unidade} disabled={f.fonte !== "manual"} onChange={(e) => setF({ ...f, unidade: e.target.value })} placeholder="R$, %, pedidos" /></div>
          </div>
        )}
        {f.tipo === "numero" && base === null && <Segmentado rotulo="Para onde o número precisa ir" valor={f.direcao} onChange={(direcao) => setF({ ...f, direcao })} opcoes={[{ id: "subir", rotulo: "Precisa subir" }, { id: "descer", rotulo: "Precisa cair" }]} className="[&_button]:min-h-10" />}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5"><Label htmlFor="rc-r">Quem cuida</Label><Input id="rc-r" className="h-11" maxLength={120} value={f.responsavel} onChange={(e) => setF({ ...f, responsavel: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="rc-f">Medir a cada</Label>
            <Select value={f.frequencia} onValueChange={(frequencia) => setF({ ...f, frequencia })}><SelectTrigger id="rc-f" className="h-11"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="semanal">Semana</SelectItem><SelectItem value="quinzenal">Quinzena</SelectItem><SelectItem value="mensal">Mês</SelectItem></SelectContent></Select></div>
          <div className="space-y-1.5"><Label htmlFor="rc-p">Até</Label><Input id="rc-p" type="date" className="h-11" value={f.prazo} onChange={(e) => setF({ ...f, prazo: e.target.value })} /></div>
        </div>
        <div className="flex gap-2">
          {r && <Apagar titulo="Apagar este resultado?" texto="As medições dele também saem. Não dá para desfazer." aoApagar={() => apagar.mutate(r.id, { onSuccess: aoFechar })} />}
          <Button type="submit" className="ml-auto h-11" disabled={!ok || salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" />}Salvar</Button>
        </div>
      </form>
    </Folha>
  );
}
