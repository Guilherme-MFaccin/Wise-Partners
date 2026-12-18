import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ClipboardCopy, Info, WifiOff } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { EsqueletoPagina, PaginaAviso, useCabecalhoPagina } from "@/components/landing/Secoes";
import { useEhCelular } from "@/components/landing/cliente/Retomada";
import { CampoQuestionario } from "@/components/formulario/Campos";
import { MatrizPilar } from "@/components/formulario/Matriz";
import { Alertas, Grade5x5, MiniRetrato, RadarRetrato } from "@/components/formulario/Graficos";
import { EtapaDados, enviarArquivo } from "@/components/formulario/Dados";
import { Acesso, Previa, agrupar } from "@/components/formulario/Fim";
import { carregarV2, concluirV2, eventoV2, salvarV2, type CarregadoV2 } from "@/lib/formulario/api";
import { guardarMarca, useIconeDaMarca, useIdentidadeDaMarca } from "@/lib/marca";
import { cn } from "@/lib/utils";
import {
  alertasCoerencia, ajustesDeRevisao, campoVisivel, frasesRespondidas, miniRetrato, minutosEtapa, notaFrase, perguntaRespondida,
  retrato, revisoes, soDono, textoDaEtapa,
  type Etapa, type Pergunta, type Questionario, type Resposta, type Respostas, type Revisao,
} from "@shared/diagnostico360";

// Questionário v2 (/c/:codigo/plano?id=&chave=), 18/12/2026: o Diagnóstico 360 em autopreenchimento.
// Ordem: Combinados, Sua empresa em números (2 partes), os 5 pilares (perguntas e, no fim, as 5 frases), Envio de dados,
// Próximos passos, prévia do retrato e acesso sem senha. Cada resposta salva sozinha; sem conexão, fica guardada no
// aparelho e sobe quando a conexão volta. Quem fecha a aba volta pelo mesmo link (ou pelo "Continuar de onde parei").
// Pergunta que a tela responde: "O que preciso contar para receber um plano de 90 dias feito para a minha empresa?"

type Passo = { id: string; titulo: string; curto: string; etapa?: Etapa };
const CHAVE_LOCAL = (id: string) => `wise-form-v2:${id}`;

function lerLocal(id: string): Respostas {
  try { return JSON.parse(localStorage.getItem(CHAVE_LOCAL(id)) ?? "{}") as Respostas; } catch { return {}; }
}
function gravarLocal(id: string, pend: Respostas) {
  try {
    if (Object.keys(pend).length) localStorage.setItem(CHAVE_LOCAL(id), JSON.stringify(pend));
    else localStorage.removeItem(CHAVE_LOCAL(id));
  } catch { /* sem armazenamento: segue só com o servidor */ }
}

/** Perguntas principais visíveis e ainda sem resposta numa etapa (-1 quando só faltam frases do pilar). */
function faltamNaEtapa(cfg: Questionario, e: Etapa, r: Respostas): number {
  if (e.tipo === "dados") return (e.itens ?? []).filter((i) => i.essencial && !r[i.id]).length;
  let n = 0;
  for (const p of e.perguntas ?? []) {
    if (!p.essencial || !p.campos.some((c) => campoVisivel(c, r))) continue;
    if (!perguntaRespondida(p, r)) n++;
  }
  if (e.tipo === "pilar" && cfg.angulos.some((a) => notaFrase(r, e.pilar!, a.chave) === null)) return n || -1;
  return n;
}

/** Duas etapas com o mesmo título (Sua empresa em números) ganham "parte 1" e "parte 2", para não confundir. */
function tituloComParte(cfg: Questionario, passo: Passo): string {
  const iguais = cfg.etapas.filter((e) => e.titulo === passo.titulo);
  if (iguais.length < 2) return passo.titulo;
  return `${passo.titulo}, parte ${iguais.findIndex((e) => e.id === passo.id) + 1}`;
}

function Moldura({ marca, children, salvamento }: { marca: CarregadoV2["marca"]; children: React.ReactNode; salvamento?: React.ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <header className="material-barra borda-material sticky top-0 z-20 border-b">
        <div className="mx-auto flex h-16 w-full max-w-[1100px] items-center gap-3 px-4 sm:px-8">
          {marca?.logo_url ? (
            <>
              <img src={marca.logo_url} alt={marca.nome} className="h-8 max-w-[110px] object-contain" />
              <span className="text-[13px] text-neutro-300">com</span>
              <Logo className="h-5" />
            </>
          ) : <Logo className="h-7" />}
          <div className="ml-auto max-w-[45%] text-right text-[13px] leading-tight text-neutro-300" aria-live="polite">{salvamento}</div>
        </div>
      </header>
      <main className="px-4 pb-32 pt-8 sm:px-8 sm:pt-12">{children}</main>
    </div>
  );
}

function BlocoPergunta({ p, cfg, resp, mudar, dono, aoAnexar }: {
  p: Pergunta; cfg: Questionario; resp: Respostas; mudar: (id: string, r: Resposta | null) => void; dono: boolean; aoAnexar: (campo: string, f: File) => Promise<string | null>;
}) {
  const [porque, setPorque] = useState(false);
  if (!p.campos.some((c) => campoVisivel(c, resp))) return null;
  const feita = perguntaRespondida(p, resp);
  return (
    <section id={`p-${p.id}`} aria-labelledby={`p-${p.id}-t`} className="scroll-mt-24 space-y-4 rounded-[20px] border border-white/10 bg-white/[0.03] p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h3 id={`p-${p.id}-t`} className="text-[17px] font-semibold leading-snug sm:text-[19px]">{(dono && p.textoSoDono) || p.texto}</h3>
          {p.ajuda && <p className="max-w-[62ch] text-[14px] leading-snug text-neutro-300">{p.ajuda}</p>}
        </div>
        {feita && <Check className="mt-1 h-5 w-5 shrink-0 text-menta-400" aria-label="Respondida" />}
        {p.porque && (
          <button type="button" aria-expanded={porque} aria-controls={`p-${p.id}-pq`} onClick={() => setPorque(!porque)}
            className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutro-300 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Info className="h-5 w-5" aria-hidden /><span className="sr-only">Por que perguntamos</span>
          </button>
        )}
      </div>
      {porque && p.porque && <p id={`p-${p.id}-pq`} className="rounded-[12px] bg-white/[0.05] p-3 text-[14px] leading-snug">Por que perguntamos: {p.porque}</p>}
      <div className="space-y-5">
        {p.campos.map((c) => <CampoQuestionario key={c.id} c={c} resp={resp} mudar={mudar} cfg={cfg} aoAnexar={(f) => aoAnexar(c.id, f)} />)}
      </div>
    </section>
  );
}

/** Retrato que cresce: mini-retrato e alertas nos números; radar, grade e percepção x dados nos pilares. */
function RetratoAqui({ cfg, resp, faixa, pilar, irParaPergunta, revisoesDoPilar }: {
  cfg: Questionario; resp: Respostas; faixa: string; pilar: boolean; irParaPergunta: (p: string) => void; revisoesDoPilar: Revisao[];
}) {
  const mini = miniRetrato(resp, faixa);
  const alertas = alertasCoerencia(resp, faixa);
  const ret = pilar ? retrato(cfg, resp, ajustesDeRevisao(revisoes(cfg, resp))) : null;
  if (!mini.length && !alertas.length && !(ret && ret.respondidas > 0)) return null;
  return (
    <section aria-label="Retrato até aqui" className="space-y-4 rounded-[20px] border border-white/10 bg-white/[0.03] p-4 sm:p-6">
      <h2 className="text-[19px] font-semibold">Retrato até aqui</h2>
      {revisoesDoPilar.length > 0 && (
        <div className="space-y-1 rounded-[14px] border border-warning/40 p-3 text-[15px] leading-snug">
          <p className="font-semibold">O que você disse e o que os dados mostram</p>
          {agrupar(revisoesDoPilar).map((g) => <p key={g.chave}>{g.motivos.join(" ")} Por isso, no plano, a nota {g.nota} em {cfg.angulos.find((a) => a.chave === g.angulo)?.nome ?? g.angulo} conta como até {g.teto}.</p>)}
        </div>
      )}
      {ret && ret.respondidas > 0 && (
        <div className="grid gap-5">
          <div className="min-w-0"><RadarRetrato retrato={ret} /></div>
          <div className="min-w-0"><Grade5x5 cfg={cfg} retrato={ret} /></div>
        </div>
      )}
      <MiniRetrato itens={mini} />
      <Alertas alertas={alertas} irPara={irParaPergunta} />
    </section>
  );
}

export default function FormularioEmpresa() {
  const { codigo = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const id = params.get("id") ?? "";
  const chave = params.get("chave") ?? "";
  const celular = useEhCelular();
  useCabecalhoPagina("Diagnóstico da sua empresa | Wise Makers");

  const { data: dados, isLoading, error, refetch } = useQuery({
    queryKey: ["formulario-v2", id, chave], queryFn: () => carregarV2(id, chave), enabled: !!id && !!chave, retry: 1, staleTime: Infinity,
  });
  useIdentidadeDaMarca(dados?.marca ?? null);
  useIconeDaMarca(dados?.marca?.icone_url ?? dados?.marca?.logo_url ?? null);
  useEffect(() => { if (dados?.marca) guardarMarca(dados.marca); }, [dados?.marca]);

  const [resp, setResp] = useState<Respostas>({});
  const [pesquisa, setPesquisa] = useState<boolean | null>(null);
  const [passoId, setPassoId] = useState<string | null>(null);
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const [estado, setEstado] = useState<"ok" | "salvando" | "offline" | "erro">("ok");
  const [salvoEm, setSalvoEm] = useState<Date | null>(null);
  const [fim, setFim] = useState<{ lead?: boolean; conta?: string; email?: string } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [enviandoLead, setEnviandoLead] = useState(false);
  const pend = useRef<Respostas>({});
  const timer = useRef<number>();
  const inicioEtapa = useRef<number>(Date.now());
  const tituloRef = useRef<HTMLHeadingElement>(null);

  const salvarAgora = useCallback(async (etapa?: string | null, pesq?: boolean | null) => {
    window.clearTimeout(timer.current);
    const lote = pend.current;
    if (!Object.keys(lote).length && etapa == null && pesq == null) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) { setEstado("offline"); return; }
    setEstado("salvando");
    pend.current = {};
    try {
      await salvarV2(id, chave, lote, etapa ?? null, pesq ?? null);
      gravarLocal(id, pend.current);
      setEstado("ok"); setSalvoEm(new Date());
    } catch {
      pend.current = { ...lote, ...pend.current };
      gravarLocal(id, pend.current);
      setEstado(navigator.onLine ? "erro" : "offline");
    }
  }, [id, chave]);

  // Primeira carga: respostas do servidor mais o que ficou guardado no aparelho sem subir
  useEffect(() => {
    if (!dados) return;
    const local = lerLocal(id);
    pend.current = local;
    setResp({ ...dados.respostas, ...local });
    setPesquisa(dados.pesquisa);
    const pedido = params.get("etapa");
    const ids = dados.config.etapas.map((e) => e.id);
    const inicial = dados.concluido ? (pedido === "dados" ? "dados" : null) : pedido && ids.includes(pedido) ? pedido : dados.etapa && ids.includes(dados.etapa) ? dados.etapa : ids[0];
    setPassoId(inicial);
    if (inicial) eventoV2(id, chave, "etapa_inicio", inicial);
    inicioEtapa.current = Date.now();
    if (Object.keys(local).length) void salvarAgora();
  }, [dados]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const volta = () => void salvarAgora();
    const sai = () => { if (Object.keys(pend.current).length) gravarLocal(id, pend.current); };
    window.addEventListener("online", volta);
    window.addEventListener("pagehide", sai);
    return () => { window.removeEventListener("online", volta); window.removeEventListener("pagehide", sai); };
  }, [id, salvarAgora]);

  const mudar = useCallback((campo: string, r: Resposta | null) => {
    // Resposta apagada sobe como {v: null}, para o servidor também esquecer
    const valor = r ?? ({ v: null } as unknown as Resposta);
    setResp((atual) => {
      const novo = { ...atual };
      if (r) novo[campo] = r; else delete novo[campo];
      return novo;
    });
    pend.current = { ...pend.current, [campo]: valor };
    gravarLocal(id, pend.current);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void salvarAgora(), 1200);
  }, [id, salvarAgora]);

  const aoAnexar = useCallback(async (campo: string, f: File) => {
    try { return await enviarArquivo(id, chave, `dados_anexo_${campo.replace(/[^a-z0-9_]/g, "")}`, f); } catch { return null; }
  }, [id, chave]);

  const cfg = dados?.config;
  const passos: Passo[] = useMemo(() => cfg ? [
    ...cfg.etapas.map((e) => ({ id: e.id, titulo: e.titulo, curto: e.curto ?? e.titulo, etapa: e })),
    { id: "previa", titulo: "Seu retrato", curto: "Retrato" },
    ...(dados?.caminho === "lead" ? [] : [{ id: "acesso", titulo: "Acesso ao plano", curto: "Acesso" }]),
  ] : [], [cfg, dados?.caminho]);
  const idx = Math.max(0, passos.findIndex((p) => p.id === passoId));
  const passo = passoId ? passos[idx] : undefined;

  const irPara = useCallback((novo: string) => {
    if (!passo || novo === passo.id) return;
    eventoV2(id, chave, "etapa_fim", passo.id, (Date.now() - inicioEtapa.current) / 1000);
    eventoV2(id, chave, novo === "previa" ? "previa" : "etapa_inicio", novo);
    inicioEtapa.current = Date.now();
    setPassoId(novo);
    if (params.get("etapa")) { params.delete("etapa"); setParams(params, { replace: true }); }
    void salvarAgora(novo === "previa" || novo === "acesso" ? null : novo);
    window.scrollTo({ top: 0 });
    window.setTimeout(() => tituloRef.current?.focus({ preventScroll: true }), 50);
  }, [passo, id, chave, params, setParams, salvarAgora]);

  const irParaPergunta = useCallback((pid: string) => {
    const et = cfg?.etapas.find((e) => e.perguntas?.some((p) => p.id === pid));
    if (!et) return;
    if (!et.perguntas!.find((x) => x.id === pid)!.essencial) setAbertas((a) => new Set(a).add(et.id));
    if (et.id !== passo?.id) irPara(et.id);
    window.setTimeout(() => document.getElementById(`p-${pid}`)?.scrollIntoView({ block: "start" }), 150);
  }, [cfg, passo, irPara]);

  // ---------- estados da página ----------
  if (!id || !chave) {
    return <PaginaAviso titulo="Este link está incompleto." texto={<>Abra o link inteiro que chegou por e-mail ou WhatsApp, ou volte à página e use o <Link className="underline" to={`/c/${codigo}`}>Continuar de onde parei</Link>.</>} />;
  }
  if (isLoading) return <EsqueletoPagina />;
  if (error || !dados || !cfg) {
    const msg = error instanceof Error ? error.message : "";
    if (/inválido|vencido/i.test(msg)) {
      return <PaginaAviso titulo="Este link não abre mais." texto={<>Peça um link novo na <Link className="underline" to={`/c/${codigo}`}>página da Wise Makers</Link>, em Continuar de onde parei.</>} />;
    }
    return <PaginaAviso titulo="Não conseguimos abrir o diagnóstico agora." texto="Pode ser a conexão. As suas respostas estão guardadas."
      acao={<Button className="h-11 rounded-full" onClick={() => refetch()}>Tentar de novo</Button>} />;
  }

  const salvamento = estado === "offline"
    ? <span className="inline-flex items-center gap-1.5 text-warning"><WifiOff className="h-4 w-4 shrink-0" aria-hidden />Sem conexão. Salvamos quando voltar.</span>
    : estado === "erro" ? <span className="text-warning">Não salvou. Tentamos de novo.</span>
    : estado === "salvando" ? "Salvando…"
    : salvoEm ? `Salvo às ${salvoEm.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : null;

  // Concluído: o plano está na conta (ou com a Wise, no caminho do consultor)
  if (fim || !passo) {
    const lead = fim?.lead || dados.caminho === "lead";
    return (
      <Moldura marca={dados.marca}>
        <div className="mx-auto max-w-xl space-y-5 pt-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-menta-400" aria-hidden />
          <h1 className="text-balance text-[28px] font-semibold leading-tight">
            {lead ? "Diagnóstico enviado para a Wise Makers" : fim?.conta === "confirmar" ? "Falta só confirmar o e-mail" : "Seu plano está sendo preparado"}
          </h1>
          <p className="text-[16px] leading-relaxed text-neutro-300">
            {lead ? "Um consultor lê tudo e fala com você pelo WhatsApp em até 24 horas úteis para marcar a conversa."
              : fim?.conta === "confirmar" ? `Mandamos um link para ${fim.email}. Abra o e-mail e confirme para entrar no portal.`
              : "O plano de 90 dias fica pronto em alguns minutos na sua conta. Entre com o seu e-mail."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {!lead && <Button asChild className="h-12 rounded-full px-6"><Link to="/login">Entrar no portal</Link></Button>}
            <Button variant="outline" className="h-12 rounded-full px-6" onClick={() => { setFim(null); setPassoId("dados"); }}>Enviar dados</Button>
          </div>
        </div>
      </Moldura>
    );
  }

  const dono = soDono(resp);
  const etapa = passo.etapa;
  const extrasDaEtapa = (etapa?.perguntas ?? []).filter((p) => !p.essencial);
  const tudo = !!etapa && (abertas.has(etapa.id) || extrasDaEtapa.some((p) => p.campos.some((c) => resp[c.id])));
  const perguntas = (etapa?.perguntas ?? []).filter((p) => p.essencial || tudo);
  const n25 = frasesRespondidas(cfg, resp);
  const faltam = cfg.etapas.map((e) => ({ etapa: e, quantas: faltamNaEtapa(cfg, e, resp) })).filter((f) => f.quantas !== 0 && f.etapa.tipo !== "dados");
  const posConclusao = dados.concluido;
  const ultimo = idx === passos.length - 1;
  const proximo = passos[idx + 1];
  const anterior = passos[idx - 1];
  const rv = etapa?.tipo === "pilar" ? revisoes(cfg, resp).filter((x) => x.pilar === etapa.pilar) : [];
  const mostraRetrato = !!etapa && (etapa.retrato || etapa.tipo === "pilar");

  async function copiar() {
    if (!etapa || !cfg) return;
    try {
      await navigator.clipboard.writeText(textoDaEtapa(cfg, etapa, resp));
      setCopiado(true); window.setTimeout(() => setCopiado(false), 2000);
    } catch { /* sem área de transferência */ }
  }

  async function enviarLead() {
    setEnviandoLead(true);
    await salvarAgora();
    try { setFim(await concluirV2(id, chave, {})); } catch { setEstado("erro"); } finally { setEnviandoLead(false); }
  }

  return (
    <Moldura marca={dados.marca} salvamento={salvamento}>
      <div className="mx-auto w-full max-w-[760px] space-y-6">
        {/* Progresso: cada parte é um botão; a cor mais forte mostra as etapas com as respostas principais completas */}
        {!posConclusao && (
          <nav aria-label="Etapas do diagnóstico" className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-[14px]">
              <span className="font-semibold">Etapa {idx + 1} de {passos.length}: {passo.curto}</span>
              <span className="shrink-0 tabular-nums text-neutro-300">{n25} de 25 frases</span>
            </div>
            <ol className="flex gap-1">
              {passos.map((p, i) => {
                const ok = p.etapa ? faltamNaEtapa(cfg, p.etapa, resp) === 0 && (p.etapa.tipo !== "combinados" || i < idx) : false;
                return (
                  <li key={p.id} className="min-w-0 flex-1">
                    <button type="button" onClick={() => irPara(p.id)} aria-current={i === idx ? "step" : undefined}
                      aria-label={`${p.titulo}${ok ? ", principais respondidas" : ""}`}
                      className="group flex h-8 w-full items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className={cn("h-1.5 w-full rounded-full transition-colors duration-150", i === idx ? "bg-primary" : ok ? "bg-primary/45" : "bg-white/15 group-hover:bg-white/30")} />
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        <header className="space-y-2">
          <h1 ref={tituloRef} tabIndex={-1} className="text-balance text-[28px] font-semibold leading-tight focus:outline-none sm:text-[34px]">
            {etapa?.tipo === "pilar" ? `Pilar ${etapa.numero}. ${etapa.titulo}` : tituloComParte(cfg, passo)}
          </h1>
          <p className="max-w-[62ch] text-[16px] leading-relaxed text-neutro-300">
            {etapa?.descricao ?? (passo.id === "previa" ? "O que as suas respostas mostram até aqui, antes de abrir o plano." : passo.id === "acesso" ? "Entre sem senha, com o código que mandamos para você." : "")}
          </p>
          {etapa && etapa.tipo !== "combinados" && (
            <div className="flex flex-wrap items-center gap-x-4 text-[14px] text-neutro-300">
              <span>Cerca de {minutosEtapa(etapa, tudo)} min{extrasDaEtapa.length > 0 && !tudo ? `, ou ${minutosEtapa(etapa, true)} contando tudo` : ""}</span>
              <button type="button" onClick={copiar} className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <ClipboardCopy className="h-4 w-4" aria-hidden />{copiado ? "Copiado" : "Copiar respostas"}
              </button>
            </div>
          )}
        </header>

        {etapa?.tipo === "combinados" && (
          <div className="space-y-5">
            <ul className="space-y-3">
              {cfg.combinados.map((t) => (
                <li key={t} className="flex gap-3 rounded-[16px] border border-white/10 p-4 text-[16px] leading-snug">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />{t}
                </li>
              ))}
            </ul>
            <label className="flex min-h-11 cursor-pointer gap-3 rounded-[16px] border border-white/10 p-4 text-[15px] leading-snug">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" checked={!!pesquisa}
                onChange={(e) => { setPesquisa(e.target.checked); void salvarAgora(null, e.target.checked); }} />
              <span>{cfg.pesquisa} <span className="text-neutro-300">(opcional)</span></span>
            </label>
          </div>
        )}

        {etapa && etapa.tipo !== "dados" && perguntas.map((p) => (
          <BlocoPergunta key={p.id} p={p} cfg={cfg} resp={resp} mudar={mudar} dono={dono} aoAnexar={aoAnexar} />
        ))}

        {etapa && extrasDaEtapa.length > 0 && (
          <button type="button" aria-expanded={tudo}
            onClick={() => setAbertas((a) => { const n = new Set(a); if (n.has(etapa.id)) n.delete(etapa.id); else n.add(etapa.id); return n; })}
            className="flex min-h-12 w-full items-center justify-center rounded-[16px] border border-dashed border-white/25 px-4 text-[15px] hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {tudo ? "Mostrar só as principais" : `Quero contar mais (${extrasDaEtapa.length} ${extrasDaEtapa.length === 1 ? "pergunta opcional" : "perguntas opcionais"})`}
          </button>
        )}

        {etapa?.tipo === "pilar" && <MatrizPilar cfg={cfg} etapa={etapa} resp={resp} mudar={mudar} celular={celular} />}
        {etapa?.tipo === "dados" && <EtapaDados etapa={etapa} resp={resp} mudar={mudar} id={id} chave={chave} />}
        {mostraRetrato && <RetratoAqui cfg={cfg} resp={resp} faixa={dados.faixa} pilar={etapa?.tipo === "pilar"} irParaPergunta={irParaPergunta} revisoesDoPilar={rv} />}

        {passo.id === "previa" && (
          <Previa cfg={cfg} resp={resp} faixa={dados.faixa} id={id} chave={chave} faltam={faltam} irPara={irPara} irParaPergunta={irParaPergunta} />
        )}

        {passo.id === "acesso" && (n25 < 25 ? (
          <div className="rounded-[20px] border border-white/10 p-4 sm:p-6">
            <p className="text-[16px]">Para abrir o plano faltam {25 - n25} das 25 frases. "Não sei" também vale.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {cfg.etapas.filter((e) => e.tipo === "pilar" && cfg.angulos.some((a) => notaFrase(resp, e.pilar!, a.chave) === null)).map((e) => (
                <li key={e.id}><Button variant="outline" className="h-11 rounded-full" onClick={() => irPara(e.id)}>{e.curto ?? e.titulo}</Button></li>
              ))}
            </ul>
          </div>
        ) : (
          <Acesso dados={dados} id={id} chave={chave} aoConcluir={(r) => { void salvarAgora(); setFim(r); }} />
        ))}

        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-5">
          {posConclusao ? (
            <Button className="h-12 rounded-full px-6" onClick={() => { void salvarAgora(); setPassoId(null); }}>Pronto</Button>
          ) : (
            <>
              {anterior ? (
                <Button variant="ghost" className="h-12 rounded-full px-4" onClick={() => irPara(anterior.id)}>
                  <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />Voltar
                </Button>
              ) : <span />}
              {!ultimo && proximo && (
                <Button className="h-12 rounded-full px-6" onClick={() => irPara(proximo.id)}>
                  {passo.id === "previa" ? "Abrir meu plano" : etapa?.tipo === "combinados" ? "Começar" : `Continuar: ${proximo.curto}`}
                  <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
                </Button>
              )}
              {ultimo && dados.caminho === "lead" && (
                <Button className="h-12 rounded-full px-6" disabled={n25 < 25 || enviandoLead} onClick={enviarLead}>Enviar para a Wise Makers</Button>
              )}
            </>
          )}
        </div>
      </div>
    </Moldura>
  );
}
