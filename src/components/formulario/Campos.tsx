// Campos do questionário v2 (Diagnóstico 360 em autopreenchimento). Um componente por formato da configuração.
// Regras: alvo de toque de 44 px, foco visível, grupos com rótulo (radiogroup e group com aria-labelledby), nada de "0" como
// exemplo dentro do campo, unidade escrita dentro do campo e teclado numérico nos números.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, Mic, MicOff, Paperclip, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  FAIXA_VENDA_PESSOA, MESES, campoVisivel, concentracaoTime, soDono,
  type Campo, type Opcao, type Questionario, type Resposta, type Respostas,
} from "@shared/diagnostico360";

type Mudar = (id: string, r: Resposta | null) => void;
const agora = () => new Date().toISOString();

const chip = (ativo: boolean) => cn(
  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-left text-[15px] leading-snug transition-colors duration-150",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  ativo ? "border-primary bg-primary text-primary-foreground" : "border-white/25 hover:border-white/50",
);
const campoBase = "h-12 border-white/40 text-base";

// ---------- ditado (Web Speech API, quando o navegador tem) ----------
type Reconhecimento = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number } }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
function criarReconhecimento(): Reconhecimento | null {
  const w = window as unknown as { SpeechRecognition?: new () => Reconhecimento; webkitSpeechRecognition?: new () => Reconhecimento };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}
export function BotaoDitado({ aoTexto, rotulo }: { aoTexto: (t: string) => void; rotulo: string }) {
  const [ouvindo, setOuvindo] = useState(false);
  const ref = useRef<Reconhecimento | null>(null);
  const [tem] = useState(() => typeof window !== "undefined" && !!criarReconhecimento());
  if (!tem) return null;
  function alternar() {
    if (ouvindo) { ref.current?.stop(); return; }
    const r = criarReconhecimento();
    if (!r) return;
    r.lang = "pt-BR"; r.interimResults = false; r.continuous = true;
    r.onresult = (e) => {
      const ult = e.results[e.results.length - 1];
      if (ult?.[0]?.transcript) aoTexto(ult[0].transcript.trim());
    };
    r.onend = () => setOuvindo(false);
    r.onerror = () => setOuvindo(false);
    ref.current = r;
    r.start();
    setOuvindo(true);
  }
  return (
    <Button type="button" variant="outline" size="sm" className="h-11 rounded-full" onClick={alternar} aria-pressed={ouvindo} aria-label={ouvindo ? "Parar o ditado" : `Ditar: ${rotulo}`}>
      {ouvindo ? <MicOff className="mr-1.5 h-4 w-4" aria-hidden /> : <Mic className="mr-1.5 h-4 w-4" aria-hidden />}
      {ouvindo ? "Parar" : "Ditar"}
    </Button>
  );
}

// ---------- números ----------
const fmt = (n: number, milhar = true) => (milhar ? n.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : String(n));
function lerNumero(s: string): number | null {
  const t = s.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function CampoNumero({ c, r, mudar, rotuloId }: { c: Campo; r?: Resposta; mudar: Mudar; rotuloId: string }) {
  const naoSei = r?.v === "nao_sei";
  const valor = typeof r?.v === "number" ? r.v : null;
  const [texto, setTexto] = useState(valor !== null ? fmt(valor, !c.semMilhar) : "");
  useEffect(() => { if (valor === null && !naoSei) setTexto(""); }, [valor, naoSei]);
  const prefixo = c.formato === "dinheiro" ? "R$" : null;
  const sufixo = c.formato === "percentual" ? "%" : c.unidade ?? null;
  return (
    <div className="space-y-2">
      <div className="relative max-w-xs">
        {prefixo && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-neutro-300" aria-hidden>{prefixo}</span>}
        <Input id={c.id} inputMode={c.formato === "percentual" ? "decimal" : "numeric"} autoComplete="off" aria-labelledby={rotuloId}
          aria-describedby={c.exemplo || c.ajuda ? `${c.id}-ajuda` : undefined} disabled={naoSei}
          className={cn(campoBase, prefixo && "pl-11", sufixo && "pr-20")} value={naoSei ? "" : texto}
          onChange={(e) => {
            const n = lerNumero(e.target.value);
            setTexto(n === null ? "" : c.formato === "percentual" ? e.target.value.replace(/[^\d,]/g, "") : fmt(n, !c.semMilhar));
            mudar(c.id, n === null ? null : { v: c.max ? Math.min(n, c.max) : n, em: agora(), o: r?.o });
          }} />
        {sufixo && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[15px] text-neutro-300" aria-hidden>{sufixo}</span>}
      </div>
      {c.naoSei && (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px]">
          <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--primary))]" checked={naoSei}
            onChange={(e) => { setTexto(""); mudar(c.id, e.target.checked ? { v: "nao_sei", em: agora() } : null); }} />
          Não sei
        </label>
      )}
    </div>
  );
}

// ---------- escolhas ----------
function opcoesDoCampo(c: Campo, resp: Respostas, cfg: Questionario): Opcao[] {
  if (c.opcoesDe) {
    const origem = resp[c.opcoesDe];
    const base = (cfg.etapas.flatMap((e) => e.perguntas ?? []).flatMap((p) => p.campos).find((x) => x.id === c.opcoesDe)?.opcoes) ?? [];
    const sel = Array.isArray(origem?.v) ? (origem!.v as string[]) : [];
    return sel.map((v) => (v === "outro" ? { v, r: origem?.outro || "Outro" } : base.find((o) => o.v === v) ?? { v, r: v }));
  }
  return c.opcoes ?? [];
}

function CampoUnica({ c, r, mudar, rotuloId, resp, cfg }: { c: Campo; r?: Resposta; mudar: Mudar; rotuloId: string; resp: Respostas; cfg: Questionario }) {
  const ops = opcoesDoCampo(c, resp, cfg);
  const desc = ops.find((o) => o.v === r?.v)?.d;
  if (!ops.length) return <p className="text-[15px] text-neutro-300">Responda a pergunta anterior primeiro.</p>;
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-labelledby={rotuloId} className="flex flex-wrap gap-2">
        {[...ops, ...(c.outro ? [{ v: "outro", r: "Outro" }] : [])].map((o) => {
          const ativo = r?.v === o.v;
          return (
            <button key={o.v} type="button" role="radio" aria-checked={ativo} className={chip(ativo)}
              onClick={() => mudar(c.id, ativo ? null : { v: o.v, em: agora(), outro: o.v === "outro" ? r?.outro : undefined })}>
              {ativo && <Check className="h-4 w-4 shrink-0" aria-hidden />}{o.r}
            </button>
          );
        })}
      </div>
      {desc && <p className="max-w-[60ch] text-[14px] leading-snug text-neutro-300">{desc}</p>}
      {r?.v === "outro" && (
        <Input aria-label={`${c.rotulo}: outro`} className={cn(campoBase, "max-w-md")} placeholder="Escreva aqui" value={r.outro ?? ""}
          onChange={(e) => mudar(c.id, { ...r, outro: e.target.value.slice(0, 200), em: agora() })} />
      )}
    </div>
  );
}

function CampoMultipla({ c, r, mudar, rotuloId, resp, cfg }: { c: Campo; r?: Resposta; mudar: Mudar; rotuloId: string; resp: Respostas; cfg: Questionario }) {
  const ops = opcoesDoCampo(c, resp, cfg);
  const sel = Array.isArray(r?.v) ? (r!.v as string[]) : [];
  const soma = c.percentual ? Object.entries(r?.pct ?? {}).filter(([k]) => sel.includes(k)).reduce((a, [, v]) => a + (Number(v) || 0), 0) : 0;
  const alternar = (v: string) => {
    let novo = sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v];
    if (v === "nao_sei" || v === "nada" || v === "nenhum") novo = novo.includes(v) ? [v] : [];
    else novo = novo.filter((x) => !["nao_sei", "nada", "nenhum"].includes(x));
    mudar(c.id, novo.length ? { ...r, v: novo, em: agora() } : null);
  };
  const todas = [...ops, ...(c.outro ? [{ v: "outro", r: "Outro" }] : [])];
  return (
    <div className="space-y-3">
      <div role="group" aria-labelledby={rotuloId} className="flex flex-wrap gap-2">
        {todas.map((o) => {
          const ativo = sel.includes(o.v);
          return (
            <button key={o.v} type="button" role="checkbox" aria-checked={ativo} className={chip(ativo)} onClick={() => alternar(o.v)}>
              {ativo && <Check className="h-4 w-4 shrink-0" aria-hidden />}{o.r}
            </button>
          );
        })}
      </div>
      {sel.includes("outro") && (
        <Input aria-label={`${c.rotulo}: outro`} className={cn(campoBase, "max-w-md")} placeholder="Escreva aqui" value={r?.outro ?? ""}
          onChange={(e) => mudar(c.id, { ...r, v: sel, outro: e.target.value.slice(0, 200), em: agora() })} />
      )}
      {c.percentual && sel.filter((v) => v !== "nao_sei").length > 0 && (
        <div className="space-y-2 rounded-[14px] border border-white/10 p-3">
          <p className="text-[14px] text-neutro-300">Se souber, a parte de cada um. Uma conta aproximada basta.</p>
          {sel.filter((v) => v !== "nao_sei").map((v) => {
            const nome = v === "outro" ? r?.outro || "Outro" : todas.find((o) => o.v === v)?.r ?? v;
            return (
              <label key={v} className="flex items-center justify-between gap-3 text-[15px]">
                <span className="min-w-0 flex-1">{nome}</span>
                <span className="relative w-28 shrink-0">
                  <Input inputMode="numeric" aria-label={`Parte de ${nome}`} className="h-11 border-white/40 pr-8 text-base" value={r?.pct?.[v] ?? ""}
                    onChange={(e) => {
                      const n = lerNumero(e.target.value);
                      const pct = { ...(r?.pct ?? {}) };
                      if (n === null) delete pct[v]; else pct[v] = Math.min(100, n);
                      mudar(c.id, { ...r, v: sel, pct, em: agora() });
                    }} />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutro-300" aria-hidden>%</span>
                </span>
              </label>
            );
          })}
          <p className={cn("text-[14px]", soma > 0 && Math.abs(soma - 100) > 5 ? "text-warning" : "text-neutro-300")} aria-live="polite">Soma: {soma}%</p>
        </div>
      )}
    </div>
  );
}

const SNS: Opcao[] = [{ v: "sim", r: "Sim" }, { v: "parte", r: "Em parte" }, { v: "nao", r: "Não" }, { v: "nao_sei", r: "Não sei" }];
function CampoSns({ c, r, mudar, rotuloId }: { c: Campo; r?: Resposta; mudar: Mudar; rotuloId: string }) {
  const ops = c.semNaoSei ? SNS.slice(0, 3) : SNS;
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-labelledby={rotuloId} className="flex flex-wrap gap-2">
        {ops.map((o) => {
          const ativo = r?.v === o.v;
          return (
            <button key={o.v} type="button" role="radio" aria-checked={ativo} className={chip(ativo)}
              onClick={() => mudar(c.id, ativo ? null : { v: o.v, em: agora(), c: o.v === "parte" ? r?.c : undefined })}>
              {ativo && <Check className="h-4 w-4 shrink-0" aria-hidden />}{o.r}
            </button>
          );
        })}
      </div>
      {r?.v === "parte" && (
        <Input aria-label={`${c.rotulo}: em que parte`} className={cn(campoBase, "max-w-lg")} placeholder="Em que parte? Uma linha basta (opcional)" value={r.c ?? ""}
          onChange={(e) => mudar(c.id, { ...r, c: e.target.value.slice(0, 300), em: agora() })} />
      )}
    </div>
  );
}

// ---------- meses ----------
const NOME_MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const CICLO: Record<string, string> = { normal: "forte", forte: "fraco", fraco: "normal" };
function CampoMeses({ c, r, mudar, rotuloId }: { c: Campo; r?: Resposta; mudar: Mudar; rotuloId: string }) {
  const v = Array.isArray(r?.v) ? (r!.v as string[]) : Array(12).fill("normal");
  return (
    <div className="space-y-2">
      <div role="group" aria-labelledby={rotuloId} className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {MESES.map((m, i) => {
          const s = v[i] ?? "normal";
          return (
            <button key={m} type="button" aria-label={`${NOME_MES[i]}: ${s}. Toque para mudar.`}
              className={cn("flex min-h-14 flex-col items-center justify-center rounded-[12px] border text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                s === "forte" ? "border-primary bg-primary text-primary-foreground" : s === "fraco" ? "border-white/15 bg-white/[0.04] text-neutro-300" : "border-white/25")}
              onClick={() => { const n = [...v]; n[i] = CICLO[s]; mudar(c.id, { v: n, em: agora() }); }}>
              <span className="font-semibold capitalize">{m}</span><span className="text-[13px]">{s}</span>
            </button>
          );
        })}
      </div>
      <p className="text-[14px] text-neutro-300">Cada toque muda: normal, forte, fraco.</p>
    </div>
  );
}

// ---------- listas (produtos e time) ----------
type Produto = { nome?: string; pct?: number; margem?: string; papel?: string };
const PAPEIS: Opcao[] = [{ v: "atrai", r: "Atrai cliente novo" }, { v: "margem", r: "Dá margem" }, { v: "segura", r: "Segura o cliente" }, { v: "completa", r: "Completa o pedido" }];
function Seletor({ rotulo, valor, opcoes, mudar, className }: { rotulo: string; valor?: string; opcoes: Opcao[]; mudar: (v: string) => void; className?: string }) {
  return (
    <select aria-label={rotulo} value={valor ?? ""} onChange={(e) => mudar(e.target.value)}
      className={cn("h-11 min-w-0 rounded-[10px] border border-white/40 bg-background px-2 text-[15px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
      <option value="">{rotulo}</option>
      {opcoes.map((o) => <option key={o.v} value={o.v}>{o.r}</option>)}
    </select>
  );
}

function CampoProdutos({ c, r, mudar }: { c: Campo; r?: Resposta; mudar: Mudar }) {
  const lista: Produto[] = Array.isArray(r?.v) ? (r!.v as Produto[]) : [];
  const papel = c.modo === "papel";
  const set = (i: number, p: Partial<Produto>) => {
    const n = lista.map((x, k) => (k === i ? { ...x, ...p } : x));
    mudar(c.id, { v: n, em: agora() });
  };
  const soma = lista.reduce((a, p) => a + (Number(p.pct) || 0), 0);
  if (papel && !lista.length) return <p className="text-[15px] text-neutro-300">Os produtos aparecem aqui depois que você listar na etapa Sua empresa em números, parte 2.</p>;
  return (
    <div className="space-y-3">
      {lista.map((p, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-[14px] border border-white/10 p-3 sm:grid-cols-[1fr_7rem_9rem_auto] sm:items-center">
          {papel ? <p className="text-[15px] font-semibold">{p.nome || `Produto ${i + 1}`}</p> : (
            <Input aria-label={`Nome do produto ${i + 1}`} className="h-11 border-white/40 text-base" placeholder="Nome ou linha" value={p.nome ?? ""} onChange={(e) => set(i, { nome: e.target.value.slice(0, 80) })} />
          )}
          {papel ? <Seletor rotulo="Papel" valor={p.papel} opcoes={PAPEIS} mudar={(v) => set(i, { papel: v || undefined })} className="col-span-2 sm:col-span-3" /> : (
            <>
              <span className="relative col-span-1 sm:order-none">
                <Input inputMode="numeric" aria-label={`Parte do faturamento do produto ${i + 1}`} className="h-11 border-white/40 pr-8 text-base" value={p.pct ?? ""}
                  onChange={(e) => set(i, { pct: lerNumero(e.target.value) ?? undefined })} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutro-300" aria-hidden>%</span>
              </span>
              <Seletor rotulo="Margem" valor={p.margem} opcoes={[{ v: "baixa", r: "Margem baixa" }, { v: "media", r: "Margem média" }, { v: "alta", r: "Margem alta" }]} mudar={(v) => set(i, { margem: v || undefined })} />
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11" aria-label={`Tirar o produto ${i + 1}`}
                onClick={() => mudar(c.id, lista.length > 1 ? { v: lista.filter((_, k) => k !== i), em: agora() } : null)}><X className="h-4 w-4" aria-hidden /></Button>
            </>
          )}
        </div>
      ))}
      {!papel && (
        <div className="flex flex-wrap items-center gap-3">
          {lista.length < 8 && <Button type="button" variant="outline" className="h-11 rounded-full" onClick={() => mudar(c.id, { v: [...lista, {}], em: agora() })}><Plus className="mr-1.5 h-4 w-4" aria-hidden />Adicionar produto</Button>}
          {lista.length > 0 && <p className={cn("text-[15px]", soma > 0 && Math.abs(soma - 100) > 5 ? "text-warning" : "text-neutro-300")} aria-live="polite">Soma: {soma}% de 100%</p>}
        </div>
      )}
    </div>
  );
}

type Pessoa = { nome?: string; funcao?: string; contrato?: string; tempo?: string; faixa?: string; remuneracao?: string; meta?: string; recontrataria?: string };
const FUNCOES: Opcao[] = [{ v: "dono", r: "Dono ou sócio" }, { v: "interno", r: "Vendedor interno" }, { v: "externo", r: "Vendedor externo" }, { v: "representante", r: "Representante" }, { v: "pre_vendas", r: "Pré-vendas" }, { v: "gestor", r: "Gestor comercial" }];
const CONTRATOS: Opcao[] = [{ v: "clt", r: "CLT" }, { v: "pj", r: "PJ" }, { v: "comissionado", r: "Só comissão" }, { v: "socio", r: "Sócio" }];
const TEMPOS: Opcao[] = [{ v: "menos6m", r: "Menos de 6 meses" }, { v: "6a12m", r: "6 a 12 meses" }, { v: "1a3a", r: "1 a 3 anos" }, { v: "mais3a", r: "Mais de 3 anos" }];
const FAIXAS_VENDA: Opcao[] = [{ v: "ate20k", r: "Vende até R$ 20 mil" }, { v: "20a50k", r: "R$ 20 a 50 mil" }, { v: "50a100k", r: "R$ 50 a 100 mil" }, { v: "100a200k", r: "R$ 100 a 200 mil" }, { v: "mais200k", r: "Mais de R$ 200 mil" }];
const REMUNERACAO: Opcao[] = [{ v: "fixo", r: "Só fixo" }, { v: "fixo_comissao", r: "Fixo e comissão" }, { v: "comissao", r: "Só comissão" }, { v: "outro", r: "Outro jeito" }];
void FAIXA_VENDA_PESSOA;

function CampoTime({ c, r, mudar }: { c: Campo; r?: Resposta; mudar: Mudar }) {
  const lista: Pessoa[] = Array.isArray(r?.v) ? (r!.v as Pessoa[]) : [];
  const set = (i: number, p: Partial<Pessoa>) => mudar(c.id, { v: lista.map((x, k) => (k === i ? { ...x, ...p } : x)), em: agora() });
  const modo = c.modo ?? "basico";
  const conc = concentracaoTime({ time: { v: lista } });
  if (modo !== "basico" && !lista.length) return <p className="text-[15px] text-neutro-300">As pessoas aparecem aqui depois que você listar o time na etapa Sua empresa em números.</p>;
  return (
    <div className="space-y-3">
      {lista.map((p, i) => {
        const nome = p.nome || FUNCOES.find((f) => f.v === p.funcao)?.r || `Pessoa ${i + 1}`;
        if (modo === "recontratar") {
          return (
            <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-white/10 p-3">
              <span className="text-[15px] font-semibold">{nome}</span>
              <Seletor rotulo="Contrataria de novo?" valor={p.recontrataria} opcoes={[{ v: "sim", r: "Sim" }, { v: "parte", r: "Em parte" }, { v: "nao", r: "Não" }]} mudar={(v) => set(i, { recontrataria: v || undefined })} />
            </div>
          );
        }
        return (
          <div key={i} className="space-y-2 rounded-[14px] border border-white/10 p-3">
            <div className="flex items-center gap-2">
              {modo === "basico" ? (
                <Input aria-label={`Nome da pessoa ${i + 1} (opcional)`} className="h-11 flex-1 border-white/40 text-base" placeholder="Nome (opcional)" value={p.nome ?? ""} onChange={(e) => set(i, { nome: e.target.value.slice(0, 60) })} />
              ) : <span className="flex-1 text-[15px] font-semibold">{nome}</span>}
              {modo === "basico" && (
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={`Tirar ${nome}`}
                  onClick={() => mudar(c.id, lista.length > 1 ? { v: lista.filter((_, k) => k !== i), em: agora() } : null)}><X className="h-4 w-4" aria-hidden /></Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {modo === "basico" && <>
                <Seletor rotulo="Função" valor={p.funcao} opcoes={FUNCOES} mudar={(v) => set(i, { funcao: v || undefined })} />
                <Seletor rotulo="Contrato" valor={p.contrato} opcoes={CONTRATOS} mudar={(v) => set(i, { contrato: v || undefined })} />
                <Seletor rotulo="Tempo de casa" valor={p.tempo} opcoes={TEMPOS} mudar={(v) => set(i, { tempo: v || undefined })} />
                <Seletor rotulo="Venda por mês" valor={p.faixa} opcoes={FAIXAS_VENDA} mudar={(v) => set(i, { faixa: v || undefined })} />
              </>}
              {modo === "completo" && <>
                <Seletor rotulo="Como ganha" valor={p.remuneracao} opcoes={REMUNERACAO} mudar={(v) => set(i, { remuneracao: v || undefined })} />
                <Seletor rotulo="Tem meta?" valor={p.meta} opcoes={[{ v: "sim", r: "Tem meta" }, { v: "nao", r: "Sem meta" }]} mudar={(v) => set(i, { meta: v || undefined })} />
              </>}
            </div>
          </div>
        );
      })}
      {modo === "basico" && lista.length < 30 && (
        <Button type="button" variant="outline" className="h-11 rounded-full" onClick={() => mudar(c.id, { v: [...lista, {}], em: agora() })}><Plus className="mr-1.5 h-4 w-4" aria-hidden />Adicionar pessoa</Button>
      )}
      {conc && conc.pct >= 40 && <p className="text-[15px]" aria-live="polite">Uma pessoa responde por {Math.round(conc.pct)}% da venda ({conc.quem}).</p>}
    </div>
  );
}

// ---------- ordem das dores ----------
function CampoOrdem({ c, r, mudar, rotuloId, resp, cfg }: { c: Campo; r?: Resposta; mudar: Mudar; rotuloId: string; resp: Respostas; cfg: Questionario }) {
  const sel = Array.isArray(r?.v) ? (r!.v as string[]) : [];
  const max = c.maximo ?? 3;
  const propria = c.comDe && typeof resp[c.comDe]?.v === "string" && String(resp[c.comDe]!.v).trim() ? String(resp[c.comDe]!.v).trim() : null;
  const ops: Opcao[] = [...cfg.dores, ...(propria ? [{ v: "propria", r: `A que você escreveu: ${propria.slice(0, 60)}${propria.length > 60 ? "…" : ""}` }] : [])];
  const nome = (v: string) => ops.find((o) => o.v === v)?.r ?? v;
  const mover = (i: number, d: number) => { const n = [...sel]; [n[i], n[i + d]] = [n[i + d], n[i]]; mudar(c.id, { v: n, em: agora() }); };
  return (
    <div className="space-y-3">
      {sel.length > 0 && (
        <ol className="space-y-2" aria-label="Sua ordem">
          {sel.map((v, i) => (
            <li key={v} className="flex items-center gap-2 rounded-[12px] border border-primary/50 p-2 pl-3 text-[15px]">
              <span className="font-semibold tabular-nums">{i + 1}.</span><span className="min-w-0 flex-1">{nome(v)}</span>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11" disabled={i === 0} aria-label={`Subir ${nome(v)}`} onClick={() => mover(i, -1)}><ArrowUp className="h-4 w-4" aria-hidden /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11" disabled={i === sel.length - 1} aria-label={`Descer ${nome(v)}`} onClick={() => mover(i, 1)}><ArrowDown className="h-4 w-4" aria-hidden /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11" aria-label={`Tirar ${nome(v)}`} onClick={() => mudar(c.id, sel.length > 1 ? { v: sel.filter((x) => x !== v), em: agora() } : null)}><X className="h-4 w-4" aria-hidden /></Button>
            </li>
          ))}
        </ol>
      )}
      <div role="group" aria-labelledby={rotuloId} className="flex flex-wrap gap-2">
        {ops.filter((o) => !sel.includes(o.v)).map((o) => (
          <button key={o.v} type="button" className={chip(false)} disabled={sel.length >= max} onClick={() => mudar(c.id, { v: [...sel, o.v], em: agora() })}>
            <Plus className="h-4 w-4 shrink-0" aria-hidden />{o.r}
          </button>
        ))}
      </div>
      <p className="text-[14px] text-neutro-300" aria-live="polite">{sel.length} de {max} escolhidas.</p>
    </div>
  );
}

// ---------- texto ----------
function CampoTexto({ c, r, mudar, rotuloId, longo, exemplo, aoAnexar }: { c: Campo; r?: Resposta; mudar: Mudar; rotuloId: string; longo: boolean; exemplo?: string; aoAnexar?: (f: File) => Promise<string | null> }) {
  const v = typeof r?.v === "string" ? r.v : "";
  const [enviando, setEnviando] = useState(false);
  const set = (t: string) => mudar(c.id, t ? { ...r, v: t, em: agora() } : (r?.anexos?.length ? { ...r, v: "", em: agora() } : null));
  return (
    <div className="space-y-2">
      {longo ? (
        <Textarea id={c.id} aria-labelledby={rotuloId} rows={4} className="min-h-28 border-white/40 text-base" placeholder={exemplo} value={v} onChange={(e) => set(e.target.value.slice(0, 4000))} />
      ) : (
        <Input id={c.id} aria-labelledby={rotuloId} className={campoBase} placeholder={exemplo} value={v} onChange={(e) => set(e.target.value.slice(0, 400))} />
      )}
      {(c.ditado || (c.anexo && aoAnexar)) && (
        <div className="flex flex-wrap items-center gap-2">
          {c.ditado && <BotaoDitado rotulo={c.rotulo} aoTexto={(t) => set((v ? `${v} ` : "") + t)} />}
          {c.anexo && aoAnexar && (
            <label className={cn("inline-flex h-11 cursor-pointer items-center rounded-full border border-white/25 px-4 text-[14px] hover:border-white/50 focus-within:ring-2 focus-within:ring-ring", enviando && "opacity-60")}>
              <Paperclip className="mr-1.5 h-4 w-4" aria-hidden />{enviando ? "Enviando…" : "Anexar"}
              <input type="file" className="sr-only" disabled={enviando} onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setEnviando(true);
                const caminho = await aoAnexar(f);
                setEnviando(false);
                if (caminho) mudar(c.id, { ...r, v: v || "", anexos: [...(r?.anexos ?? []), caminho], em: agora() });
              }} />
            </label>
          )}
          {!!r?.anexos?.length && <span className="text-[14px] text-neutro-300">{r.anexos.length} {r.anexos.length === 1 ? "arquivo anexado" : "arquivos anexados"}</span>}
        </div>
      )}
    </div>
  );
}

// ---------- um campo com rótulo ----------
export function CampoQuestionario({ c, resp, mudar, cfg, aoAnexar }: { c: Campo; resp: Respostas; mudar: Mudar; cfg: Questionario; aoAnexar?: (f: File) => Promise<string | null> }) {
  const base = useId();
  const rotuloId = `${base}-rotulo`;
  if (!campoVisivel(c, resp)) return null;
  const r = resp[c.id];
  const seg = typeof resp.e1_segmento?.v === "string" ? String(resp.e1_segmento.v) : "";
  const exemplo = (seg && c.exemplos?.[seg]) || c.exemplo;
  const corpo: ReactNode = (() => {
    switch (c.formato) {
      case "dinheiro": case "numero": case "percentual": return <CampoNumero c={c} r={r} mudar={mudar} rotuloId={rotuloId} />;
      case "unica": return <CampoUnica c={c} r={r} mudar={mudar} rotuloId={rotuloId} resp={resp} cfg={cfg} />;
      case "multipla": return <CampoMultipla c={c} r={r} mudar={mudar} rotuloId={rotuloId} resp={resp} cfg={cfg} />;
      case "sns": return <CampoSns c={c} r={r} mudar={mudar} rotuloId={rotuloId} />;
      case "meses": return <CampoMeses c={c} r={r} mudar={mudar} rotuloId={rotuloId} />;
      case "produtos": return <CampoProdutos c={c} r={r} mudar={mudar} />;
      case "time": return <CampoTime c={c} r={r} mudar={mudar} />;
      case "ordem": return <CampoOrdem c={c} r={r} mudar={mudar} rotuloId={rotuloId} resp={resp} cfg={cfg} />;
      case "longo": return <CampoTexto c={c} r={r} mudar={mudar} rotuloId={rotuloId} longo exemplo={exemplo} aoAnexar={aoAnexar} />;
      default: return <CampoTexto c={c} r={r} mudar={mudar} rotuloId={rotuloId} longo={false} exemplo={exemplo} aoAnexar={aoAnexar} />;
    }
  })();
  const numerico = ["dinheiro", "numero", "percentual"].includes(c.formato);
  return (
    <div className="space-y-2.5">
      <p id={rotuloId} className="text-[15px] font-semibold leading-snug text-neutro-100">
        {numerico ? <label htmlFor={c.id}>{c.rotulo}</label> : c.rotulo}
      </p>
      {corpo}
      {(numerico && (exemplo || c.ajuda)) && <p id={`${c.id}-ajuda`} className="max-w-[60ch] text-[14px] leading-snug text-neutro-300">{[exemplo, c.ajuda].filter(Boolean).map((t) => (/[.!?:]$/.test(t!) ? t : `${t}.`)).join(" ")}</p>}
      {!numerico && c.ajuda && <p className="max-w-[60ch] text-[14px] leading-snug text-neutro-300">{c.ajuda}</p>}
    </div>
  );
}

export { soDono };
