import { useMemo, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, Download, FileSpreadsheet, Loader2, Plus, Trash2, X } from "lucide-react";
import { Segmentado } from "@/components/comum/Visoes";
import { Folha } from "@/components/kit/Folha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { lerValor } from "@/lib/formulario/pedidos";
import { hojeISO, moedaInteira } from "@/lib/formato";
import { MODELO_CSV, lerArquivoDeVendas, type Leitura } from "@/lib/hub/vendas";
import { cn } from "@/lib/utils";
import { mesCurto, mesLongo, useSalvarVendas, type Vendas } from "./dados";

// Lançar as vendas (01/2027): mandar a planilha (lida aqui no navegador, com conferência antes de gravar) ou digitar um mês.
const mesDe = (n: number) => { const d = new Date(`${hojeISO().slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 10); };
const MESES = Array.from({ length: 36 }, (_, i) => mesDe(i));
const n = (s: string) => (s.trim() ? lerValor(s) : null);
const campo = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

type Modo = "planilha" | "digitar";
const MODOS: { id: Modo; rotulo: string }[] = [{ id: "planilha", rotulo: "Mandar planilha" }, { id: "digitar", rotulo: "Digitar um mês" }];

export function LancarVendas({ aberto, aoFechar, vendas, mes }: { aberto: boolean; aoFechar: () => void; vendas: Vendas; mes?: string | null }) {
  const [modo, setModo] = useState<Modo>("planilha");
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <Folha className="sm:max-w-2xl">
        <div className="space-y-5">
          <div className="pr-6">
            <DialogTitle className="text-xl">Lançar as vendas</DialogTitle>
            <DialogDescription className="mt-1.5 leading-relaxed">O total de cada mês, por vendedor. Quanto mais meses de antes do plano, melhor a comparação.</DialogDescription>
          </div>
          <Segmentado rotulo="Como lançar" valor={modo} onChange={(m) => setModo(m)} opcoes={MODOS} className="[&_button]:min-h-10" />
          {modo === "planilha" ? <Planilha vendas={vendas} aoFechar={aoFechar} /> : <Digitar key={mes ?? ""} vendas={vendas} mesInicial={mes} aoFechar={aoFechar} />}
        </div>
      </Folha>
    </Dialog>
  );
}

function Planilha({ vendas, aoFechar }: { vendas: Vendas; aoFechar: () => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const salvar = useSalvarVendas();
  const [lendo, setLendo] = useState(false);
  const [r, setR] = useState<(Leitura & { nome: string }) | null>(null);
  const [sobre, setSobre] = useState(false);
  async function ler(f?: File | null) {
    if (!f) return;
    setLendo(true);
    try { setR({ ...(await lerArquivoDeVendas(f, hojeISO())), nome: f.name }); }
    catch { setR({ linhas: [], ignoradas: 0, erro: "Não conseguimos abrir este arquivo. Salve de novo como .xlsx ou CSV e tente outra vez.", nome: f.name }); }
    finally { setLendo(false); }
  }
  const resumo = useMemo(() => {
    if (!r?.linhas.length) return null;
    const meses = new Map<string, { total: number; pessoas: number }>();
    for (const l of r.linhas) { const m = meses.get(l.mes) ?? { total: 0, pessoas: 0 }; meses.set(l.mes, { total: m.total + l.valor, pessoas: m.pessoas + (l.vendedor ? 1 : 0) }); }
    const ja = new Set(vendas.linhas.map((l) => l.mes));
    return { meses: [...meses.entries()], nomes: [...new Set(r.linhas.map((l) => l.vendedor).filter(Boolean))], troca: [...meses.keys()].filter((m) => ja.has(m)).length };
  }, [r, vendas.linhas]);
  function modelo() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([MODELO_CSV], { type: "text/csv" }));
    a.download = "modelo-vendas.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className="space-y-4">
      <input ref={entrada} type="file" accept=".xlsx,.csv,.txt" className="sr-only" tabIndex={-1} aria-label="Planilha de vendas" onChange={(e) => { ler(e.target.files?.[0]); e.target.value = ""; }} />
      <button type="button" onClick={() => entrada.current?.click()} disabled={lendo}
        onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); ler(e.dataTransfer.files[0]); }}
        className={cn("pressionavel flex w-full flex-col items-center gap-2 rounded-[18px] border border-dashed border-foreground/25 px-5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:bg-muted/50", resumo ? "py-4" : "py-8", sobre && "border-primary bg-primary/10")}>
        {lendo ? <Loader2 className="size-7 animate-spin text-muted-foreground" aria-hidden /> : <FileSpreadsheet className="size-7 text-menta-400" aria-hidden />}
        <span className="font-semibold">{lendo ? "Lendo a planilha" : r ? "Escolher outra planilha" : "Escolher a planilha"}</span>
        <span className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{r ? r.nome : "Excel ou CSV, do sistema ou feita à mão"}</span>
      </button>
      <div aria-live="polite" className="space-y-4 empty:hidden">
        {r?.erro && <p className="flex items-start gap-2 rounded-[12px] border border-warning/50 bg-warning/[0.08] p-3 text-sm leading-relaxed"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />{r.erro}</p>}
        {resumo && (
          <section aria-labelledby="conferir">
            <h3 id="conferir" className="font-semibold">Confira antes de salvar</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {resumo.nomes.length ? `${resumo.nomes.length} ${resumo.nomes.length === 1 ? "vendedor" : "vendedores"}: ${resumo.nomes.slice(0, 6).join(", ")}${resumo.nomes.length > 6 ? ` e mais ${resumo.nomes.length - 6}` : ""}.` : "Sem separação por vendedor."}
              {resumo.troca > 0 && ` ${resumo.troca === 1 ? "Um mês já estava lançado e será trocado" : `${resumo.troca} meses já estavam lançados e serão trocados`} por estes.`}
              {r!.ignoradas > 0 && ` ${r!.ignoradas} ${r!.ignoradas === 1 ? "linha ficou" : "linhas ficaram"} de fora, sem mês ou valor.`}
            </p>
            <ul className="mt-3 max-h-56 divide-y divide-border overflow-y-auto rounded-[14px] border border-border" tabIndex={0} aria-label="Total de cada mês">
              {resumo.meses.map(([m, x]) => (
                <li key={m} className="flex items-baseline gap-3 px-3.5 py-2 text-sm"><span className="w-16 shrink-0">{mesCurto(m)}</span><span className="flex-1 text-muted-foreground">{x.pessoas ? `${x.pessoas} ${x.pessoas === 1 ? "vendedor" : "vendedores"}` : ""}</span><span className="font-medium tabular-nums">{moedaInteira(Math.round(x.total))}</span></li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {resumo ? (
        <Button size="lg" className="h-12 w-full text-base" disabled={salvar.isPending} onClick={() => salvar.mutate({ linhas: r!.linhas, origem: "planilha" }, { onSuccess: aoFechar })}>
          {salvar.isPending && <Loader2 className="animate-spin" />}Salvar {resumo.meses.length} {resumo.meses.length === 1 ? "mês" : "meses"}
        </Button>
      ) : (
        <div className="rounded-[14px] bg-muted/60 p-4 text-sm leading-relaxed">
          <p className="font-medium">A planilha pode estar de três jeitos</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">
            <li>Uma linha por venda, com data, vendedor e valor.</li>
            <li>Uma linha por mês, com o faturamento.</li>
            <li>Vendedores de um lado e meses do outro.</li>
          </ul>
          <Button variant="link" className="mt-2 h-auto min-h-10 p-0" onClick={modelo}><Download />Baixar um modelo</Button>
          <p className="text-muted-foreground">O arquivo é lido no seu aparelho. Só os totais por mês e vendedor são guardados.</p>
        </div>
      )}
    </div>
  );
}

type Linha = { nome: string; valor: string; vendas: string; propostas: string };
const vazia = (nome = ""): Linha => ({ nome, valor: "", vendas: "", propostas: "" });

function Digitar({ vendas, mesInicial, aoFechar }: { vendas: Vendas; mesInicial?: string | null; aoFechar: () => void }) {
  const salvar = useSalvarVendas();
  function doMes(m: string): Linha[] {
    const ja = vendas.linhas.filter((l) => l.mes === m);
    if (ja.length) return ja.map((l) => ({ nome: l.vendedor, valor: campo(l.valor), vendas: campo(l.vendas), propostas: campo(l.propostas) }));
    // Os nomes do último mês lançado, para não digitar tudo de novo
    const ultimo = vendas.linhas.reduce((u, l) => (l.mes > u && l.mes < m ? l.mes : u), "");
    const nomes = vendas.linhas.filter((l) => l.mes === ultimo).map((l) => l.vendedor);
    return nomes.length ? nomes.map((x) => vazia(x)) : [vazia()];
  }
  const metaDe = (m: string) => campo(vendas.metas.find((x) => x.mes === m)?.valor);
  const [mes, setMes] = useState(mesInicial ?? MESES[1]);
  const [linhas, setLinhas] = useState(() => doMes(mes));
  const [meta, setMeta] = useState(() => metaDe(mes));
  const existe = vendas.linhas.some((l) => l.mes === mes);
  const mudar = (i: number, m: Partial<Linha>) => setLinhas((ls) => ls.map((l, k) => (k === i ? { ...l, ...m } : l)));
  const prontas = linhas.map((l) => ({ mes, vendedor: l.nome.trim(), valor: n(l.valor), vendas: n(l.vendas), propostas: n(l.propostas) })).filter((l): l is typeof l & { valor: number } => l.valor !== null);
  const nomes = prontas.map((l) => l.vendedor.toLowerCase());
  const repetido = new Set(nomes).size < nomes.length;
  const total = prontas.reduce((s, l) => s + l.valor, 0);
  const metaMudou = meta !== metaDe(mes);
  function enviar(e: FormEvent) {
    e.preventDefault();
    if ((!prontas.length && !metaMudou) || repetido) return;
    salvar.mutate({ linhas: prontas, metas: metaMudou ? [{ mes, valor: n(meta) }] : [], origem: "manual" }, { onSuccess: aoFechar });
  }
  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="v-mes">Mês</Label>
          <Select value={mes} onValueChange={(m) => { setMes(m); setLinhas(doMes(m)); setMeta(metaDe(m)); }}>
            <SelectTrigger id="v-mes" className="h-11"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">{MESES.map((m) => <SelectItem key={m} value={m}>{mesLongo(m)}{vendas.linhas.some((l) => l.mes === m) ? " (lançado)" : ""}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="v-meta">Meta do mês <span className="font-normal text-muted-foreground">(opcional)</span></Label><Input id="v-meta" inputMode="decimal" className="h-11" value={meta} onChange={(e) => setMeta(e.target.value)} placeholder="R$" /></div>
      </div>
      <ul className="space-y-3">
        {linhas.map((l, i) => (
          <li key={i} className="grid grid-cols-3 gap-2 rounded-[14px] border border-border p-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,0.7fr)_minmax(0,0.8fr)_2.5rem] sm:items-end sm:border-0 sm:p-0">
            <div className="col-span-2 space-y-1 sm:col-span-1"><Label htmlFor={`v-n${i}`} className={cn("text-xs", i && "sm:sr-only")}>Vendedor</Label><Input id={`v-n${i}`} className="h-11" maxLength={120} value={l.nome} onChange={(e) => mudar(i, { nome: e.target.value })} placeholder="Empresa toda" /></div>
            <div className="flex items-end justify-end sm:order-last"><Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Tirar ${l.nome || "esta linha"}`} disabled={linhas.length === 1} onClick={() => setLinhas((ls) => ls.filter((_, k) => k !== i))}><X /></Button></div>
            <div className="space-y-1"><Label htmlFor={`v-v${i}`} className={cn("text-xs", i && "sm:sr-only")}>Vendeu, em R$</Label><Input id={`v-v${i}`} inputMode="decimal" className="h-11" value={l.valor} onChange={(e) => mudar(i, { valor: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor={`v-q${i}`} className={cn("text-xs", i && "sm:sr-only")}>Vendas</Label><Input id={`v-q${i}`} inputMode="numeric" className="h-11" value={l.vendas} onChange={(e) => mudar(i, { vendas: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor={`v-p${i}`} className={cn("text-xs", i && "sm:sr-only")}>Propostas</Label><Input id={`v-p${i}`} inputMode="numeric" className="h-11" value={l.propostas} onChange={(e) => mudar(i, { propostas: e.target.value })} /></div>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" className="h-11" onClick={() => setLinhas((ls) => [...ls, vazia()])}><Plus />Outro vendedor</Button>
      <p className="text-sm leading-relaxed text-muted-foreground">Vendas é quantos pedidos fecharam. Propostas é quantos orçamentos saíram. Com os dois, o portal calcula a taxa de fechamento.</p>
      {repetido && <p role="alert" className="text-sm text-red-300">O mesmo vendedor aparece duas vezes. Junte em uma linha.</p>}
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        {existe && <Button type="button" variant="ghost" className="h-11 text-red-300" disabled={salvar.isPending} onClick={() => salvar.mutate({ linhas: [], apagar: [mes] }, { onSuccess: aoFechar })}><Trash2 />Apagar o mês</Button>}
        <p className="ml-auto text-sm text-muted-foreground">Total <span className="font-semibold tabular-nums text-foreground">{moedaInteira(total)}</span></p>
        <Button type="submit" className="h-11" disabled={(!prontas.length && !metaMudou) || repetido || salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" />}Salvar</Button>
      </div>
    </form>
  );
}
