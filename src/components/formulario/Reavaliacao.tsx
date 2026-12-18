import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EsqueletoPagina, PaginaAviso } from "@/components/landing/Secoes";
import { useEhCelular } from "@/components/landing/cliente/Retomada";
import { CampoQuestionario } from "@/components/formulario/Campos";
import { MatrizPilar } from "@/components/formulario/Matriz";
import { Grade5x5, RadarRetrato } from "@/components/formulario/Graficos";
import { Moldura } from "@/components/formulario/Moldura";
import { reavaliacaoCarregar, reavaliacaoSalvar, type CarregadoV2 } from "@/lib/formulario/api";
import { cn } from "@/lib/utils";
import {
  frasesRespondidas, retrato, textoDaResposta, vendedores,
  type Campo, type Questionario, type Resposta, type Respostas,
} from "@shared/diagnostico360";

// Reavaliação de 90 dias (?reavaliar=1, link do lembrete): os números essenciais e as 25 frases de novo,
// e no fim o antes e o depois no radar e na grade 5 x 5. Pergunta da tela: "O que mudou na empresa desde o diagnóstico?"

/** Números que voltam na reavaliação: faturamento, time, pedido típico, pedidos por mês e ciclo de venda. */
const NUMEROS: Record<string, string> = {
  e2_fat: "Faturamento médio por mês",
  time: "Quem vende hoje",
  e5_ticket: "Valor de um pedido típico",
  e5_pedidos: "Pedidos por mês",
  e5_ciclo: "Do primeiro contato ao fechamento",
};

function camposNumeros(cfg: Questionario): Campo[] {
  const todos = cfg.etapas.flatMap((e) => (e.perguntas ?? []).flatMap((p) => p.campos));
  const lista: Campo[] = [];
  for (const [id, rotulo] of Object.entries(NUMEROS)) {
    const c = todos.find((x) => x.id === id);
    if (c) lista.push({ ...c, se: undefined, rotulo: id === "time" ? `${rotulo}. ${c.rotulo ?? ""}`.trim() : rotulo });
  }
  return lista;
}

/** Texto curto de uma resposta. O time vira "8 pessoas, 7 vendem", em vez da lista de códigos. */
function resumo(c: Campo, r: Respostas, cfg: Questionario): string {
  if (c.id === "time") {
    const t = r.time?.v;
    if (!Array.isArray(t) || !t.length) return "";
    return `${t.length} ${t.length === 1 ? "pessoa" : "pessoas"}, ${vendedores(r)} ${vendedores(r) === 1 ? "vende" : "vendem"}`;
  }
  return textoDaResposta(c, r[c.id], cfg);
}
const virgula = (n: number | null) => (n === null ? "sem nota" : String(n).replace(".", ","));

export function Reavaliacao({ dados, id, chave }: { dados: CarregadoV2; id: string; chave: string }) {
  const cfg = dados.config;
  const celular = useEhCelular();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["reavaliacao", id, chave], queryFn: () => reavaliacaoCarregar(id, chave), retry: 1, staleTime: Infinity,
  });
  const [resp, setResp] = useState<Respostas>({});
  const [passo, setPasso] = useState(0);
  const [estado, setEstado] = useState<"ok" | "salvando" | "erro">("ok");
  const [concluida, setConcluida] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);
  const pend = useRef<Respostas>({});
  const timer = useRef<number>();
  const tituloRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!data) return;
    const ultima = data.reavaliacoes[data.reavaliacoes.length - 1];
    if (ultima?.concluida_em) { setResp(ultima.respostas ?? {}); setConcluida(true); setPronto(true); return; }
    const atual: Respostas = { ...(ultima?.respostas ?? {}) };
    // O time vem preenchido com o de antes: a pessoa só ajusta quem entrou ou saiu
    if (!atual.time && data.respostas_antes?.time) { atual.time = data.respostas_antes.time; pend.current = { ...pend.current, time: atual.time }; }
    setResp(atual);
    setPronto(true);
  }, [data]);

  const salvar = useCallback(async () => {
    window.clearTimeout(timer.current);
    const lote = pend.current;
    if (!Object.keys(lote).length) return;
    pend.current = {};
    setEstado("salvando");
    try { await reavaliacaoSalvar(id, chave, lote); setEstado("ok"); } catch { pend.current = { ...lote, ...pend.current }; setEstado("erro"); }
  }, [id, chave]);

  const mudar = useCallback((campo: string, r: Resposta | null) => {
    setResp((a) => { const n = { ...a }; if (r) n[campo] = r; else delete n[campo]; return n; });
    pend.current = { ...pend.current, [campo]: r ?? ({ v: null } as unknown as Resposta) };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void salvar(), 1200);
  }, [salvar]);

  const pilares = useMemo(() => cfg.etapas.filter((e) => e.tipo === "pilar"), [cfg]);
  const numeros = useMemo(() => camposNumeros(cfg), [cfg]);
  const antes = data?.respostas_antes ?? {};
  const total = 1 + pilares.length;
  const n25 = frasesRespondidas(cfg, resp);

  function ir(n: number) {
    void salvar();
    setPasso(n);
    window.scrollTo({ top: 0 });
    window.setTimeout(() => tituloRef.current?.focus({ preventScroll: true }), 50);
  }

  async function concluir() {
    setEnviando(true); setAviso(null);
    await salvar();
    try { await reavaliacaoSalvar(id, chave, {}, true); setConcluida(true); window.scrollTo({ top: 0 }); }
    catch (e) { setAviso(e instanceof Error ? e.message : "Não conseguimos concluir agora. Tente de novo."); }
    finally { setEnviando(false); }
  }

  if (isLoading || (data && !pronto)) return <EsqueletoPagina />;
  if (error || !data) {
    const msg = error instanceof Error ? error.message : "";
    if (/Conclua o diagnóstico/i.test(msg)) {
      return <PaginaAviso titulo="A reavaliação abre depois do diagnóstico." texto={<>Termine o diagnóstico primeiro: <Link className="underline" to={`?id=${id}&chave=${chave}`}>continuar de onde parei</Link>.</>} />;
    }
    return <PaginaAviso titulo="Não conseguimos abrir a reavaliação agora." texto="Pode ser a conexão. Tente de novo em instantes."
      acao={<Button className="h-11 rounded-full" onClick={() => refetch()}>Tentar de novo</Button>} />;
  }

  const salvamento = estado === "erro" ? <span className="text-warning">Não salvou. Tentamos de novo.</span> : estado === "salvando" ? "Salvando…" : null;

  if (concluida) {
    const rAntes = retrato(cfg, antes);
    const rAgora = retrato(cfg, resp);
    const subiram = rAgora.pilares.filter((p, i) => p.media !== null && rAntes.pilares[i].media !== null && p.media > rAntes.pilares[i].media!);
    return (
      <Moldura marca={dados.marca}>
        <div className="mx-auto w-full max-w-[760px] space-y-6">
          <header className="space-y-2">
            <h1 ref={tituloRef} tabIndex={-1} className="text-balance text-[28px] font-semibold leading-tight focus:outline-none sm:text-[34px]">Antes e depois</h1>
            <p className="max-w-[62ch] text-[16px] leading-relaxed text-neutro-300">
              O que mudou na empresa desde o diagnóstico? {subiram.length
                ? `Subiram ${subiram.length === 1 ? "o pilar" : "os pilares"} ${subiram.map((p) => p.nome).join(", ")}.`
                : "As médias dos pilares ficaram parecidas com as do diagnóstico."} Média geral de {virgula(rAntes.geral)} para {virgula(rAgora.geral)}.
            </p>
          </header>
          <section aria-label="Radar antes e depois" className="rounded-[20px] border border-white/10 bg-white/[0.03] p-4 sm:p-6">
            <RadarRetrato retrato={rAgora} antes={rAntes} />
          </section>
          <section aria-labelledby="g-agora" className="space-y-3 rounded-[20px] border border-white/10 bg-white/[0.03] p-4 sm:p-6">
            <h2 id="g-agora" className="text-[19px] font-semibold">As 25 frases agora</h2>
            <p className="text-[14px] text-neutro-300">O número pequeno ao lado da nota mostra quanto ela mudou desde o diagnóstico.</p>
            <Grade5x5 cfg={cfg} retrato={rAgora} antes={rAntes} />
          </section>
          <section aria-labelledby="n-agora" className="space-y-3 rounded-[20px] border border-white/10 bg-white/[0.03] p-4 sm:p-6">
            <h2 id="n-agora" className="text-[19px] font-semibold">Números principais</h2>
            <dl className="divide-y divide-white/10">
              {numeros.map((c) => (
                <div key={c.id} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto_auto] sm:gap-6">
                  <dt className="text-[15px]">{NUMEROS[c.id] ?? c.rotulo}</dt>
                  <dd className="text-[14px] text-neutro-300 tabular-nums">Antes: {resumo(c, antes, cfg) || "sem resposta"}</dd>
                  <dd className="text-[15px] font-semibold tabular-nums">Agora: {resumo(c, resp, cfg) || "sem resposta"}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="h-12 rounded-full px-6"><Link to="/login">Ver o plano no portal</Link></Button>
          </div>
        </div>
      </Moldura>
    );
  }

  const pilar = passo > 0 ? pilares[passo - 1] : null;
  const ultimo = passo === total - 1;
  return (
    <Moldura marca={dados.marca} salvamento={salvamento}>
      <div className="mx-auto w-full max-w-[760px] space-y-6">
        <div className="space-y-2">
          <p className="text-[14px] text-neutro-300">Reavaliação de 90 dias. Parte {passo + 1} de {total}. {n25} de 25 frases.</p>
          <div className="flex gap-1" aria-hidden>
            {Array.from({ length: total }, (_, i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= passo ? "bg-primary" : "bg-white/15")} />)}
          </div>
        </div>
        <header className="space-y-2">
          <h1 ref={tituloRef} tabIndex={-1} className="text-balance text-[28px] font-semibold leading-tight focus:outline-none sm:text-[34px]">
            {pilar ? pilar.titulo : "Os números de hoje"}
          </h1>
          <p className="max-w-[62ch] text-[16px] leading-relaxed text-neutro-300">
            {pilar ? "Dê a nota de hoje para cada frase, sem olhar a de antes. No fim mostramos o que mudou."
              : "O que mudou desde o diagnóstico? Responda com os números de hoje. Embaixo de cada campo está o que você disse na primeira vez; o time já vem como era, ajuste quem entrou ou saiu."}
          </p>
        </header>

        {pilar ? (
          <MatrizPilar key={pilar.id} cfg={cfg} etapa={pilar} resp={resp} mudar={mudar} celular={celular} />
        ) : (
          <div className="space-y-5">
            {numeros.map((c) => (
              <section key={c.id} className="space-y-2 rounded-[20px] border border-white/10 bg-white/[0.03] p-4 sm:p-6">
                <CampoQuestionario c={c} resp={resp} mudar={mudar} cfg={cfg} />
                {resumo(c, antes, cfg) && <p className="text-[14px] text-neutro-300">Na primeira vez: {resumo(c, antes, cfg)}</p>}
              </section>
            ))}
          </div>
        )}

        {aviso && <p role="alert" className="text-[15px] text-warning">{aviso}</p>}
        <nav aria-label="Partes da reavaliação" className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6">
          <Button variant="outline" className="h-12 rounded-full px-5" disabled={passo === 0} onClick={() => ir(passo - 1)}>
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />Voltar
          </Button>
          {ultimo ? (
            <Button className="h-12 rounded-full px-6" disabled={enviando || n25 < 25} onClick={concluir}>
              {n25 < 25 ? `Faltam ${25 - n25} frases` : enviando ? "Comparando…" : "Ver o antes e depois"}
            </Button>
          ) : (
            <Button className="h-12 rounded-full px-6" onClick={() => ir(passo + 1)}>
              {pilares[passo]?.curto ?? pilares[passo]?.titulo}<ArrowRight className="ml-2 h-4 w-4" aria-hidden />
            </Button>
          )}
        </nav>
      </div>
    </Moldura>
  );
}
