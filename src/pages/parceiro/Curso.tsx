import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Check, Download, ListChecks, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toastErro } from "@/lib/erros";
import { fonteVideo } from "@/lib/landing";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { Banner } from "@/components/kit/Quadro";
import { BlocoDaAula } from "@/components/curso/BlocoDaAula";
import { Equipe } from "@/components/curso/Equipe";
import { MaterialAula } from "@/components/curso/MaterialAula";
import { Prova } from "@/components/curso/Prova";
import { VideoYoutube, capaPequena } from "@/components/landing/Blocos";
import { Aurora } from "@/components/landing/Parceiros";
import { CHAVE_CAMINHO } from "@/components/portal/CaminhoSelect";
import { useMeuParceiro } from "@/components/portal/dados";
import { baixarCertificadoPdf, useProgresso, useTrilha, useTrilhas, useUltimaTentativa, type Modulo } from "@/components/capacitacao-parceiro/dados";

const DA_WISE = "como_vender";

// Formação (28/12/2026): enquanto a pessoa não passou, a prova é a primeira coisa da tela, já com a pergunta aberta, sem botão para começar.
// As aulas vêm embaixo, um vídeo por vez (?aula=3), e ajudam a passar. Depois da prova, o certificado fica no alto e as aulas seguem abertas.
// Nas trilhas em que as aulas são obrigatórias (trilhas.aulas_opcionais = false), a prova só abre no fim delas.
const VELOCIDADES = [1, 1.5, 2];
const CHAVE_VELOCIDADE = "wp-velocidade-aulas";
const minutos = (seg: number) => Math.max(1, Math.round(seg / 60));
export default function Curso() {
  const { trilha: param = DA_WISE } = useParams();
  const { hash } = useLocation();
  const { perfil } = useAuth();
  const qc = useQueryClient();
  const [url, setUrl] = useSearchParams();
  const q = useTrilha(param);
  const meuQ = useProgresso("eu");
  const parceiroQ = useMeuParceiro();
  const trilhasQ = useTrilhas();
  const tentativaQ = useUltimaTentativa(q.data?.trilha.id);
  const [concluindo, setConcluindo] = useState(false);
  const [tocar, setTocar] = useState(false);
  const [velocidade, setVelocidade] = useState(() => { try { const v = Number(localStorage.getItem(CHAVE_VELOCIDADE)); return VELOCIDADES.includes(v) ? v : 1; } catch { return 1; } });
  function mudarVelocidade(v: number) {
    setVelocidade(v);
    try { localStorage.setItem(CHAVE_VELOCIDADE, String(v)); } catch { /* sem armazenamento, vale até fechar a página */ }
  }
  const pedida = url.get("aula");
  // Para onde a tela rola depois de um toque: a aula, embaixo, ou a prova (e o certificado), no alto
  const [alvo, setAlvo] = useState<{ id: string } | null>(null);
  const entrada = useRef<{ trilha: string; aula: number } | null>(null);
  useEffect(() => {
    if (!alvo) return;
    const el = document.getElementById(alvo.id);
    if (alvo.id === "t-aula") el?.closest("article")?.scrollIntoView({ block: "start" }); else window.scrollTo({ top: 0 });
    el?.focus({ preventScroll: true });
  }, [alvo]);

  // Endereço antigo da prova, ainda em avisos já enviados
  if (hash === "#prova" || pedida === "prova") return <Navigate to={{ search: "" }} replace />;
  if (q.isLoading || meuQ.isLoading || parceiroQ.isLoading || tentativaQ.isLoading) return <EsqueletoTela blocos={["h-16", "h-96", "aspect-video"]} rotulo="Abrindo a formação" />;
  const falha = q.error || meuQ.error || parceiroQ.error;
  if (falha) return <ErroCarga erro={falha} aoTentar={() => { q.refetch(); meuQ.refetch(); parceiroQ.refetch(); }} />;
  if (!q.data) return <><Cabecalho titulo="Formação" descricao="O que a Wise faz e quem indicar?" /><Vazio titulo="Curso em preparação">Quando a Wise publicar o curso, ele aparece aqui.</Vazio></>;

  const { trilha, modulos, perguntas } = q.data;
  const p = parceiroQ.data;
  const daWise = trilha.chave === DA_WISE;
  const feitas = new Set((meuQ.data?.progresso ?? []).map((x) => x.modulo_id));
  const nFeitas = modulos.filter((m) => feitas.has(m.id)).length;
  const todas = modulos.length > 0 && nFeitas === modulos.length;
  const provaAberta = trilha.aulas_opcionais || todas;
  const duracao = modulos.reduce((s, m) => s + (m.duracao_seg ?? 0), 0);
  const cert = (meuQ.data?.certificados ?? []).find((c) => c.trilha_id === trilha.id && c.versao === trilha.versao);
  const proxima = modulos.findIndex((m) => !feitas.has(m.id)) + 1; // 0 quando não falta nenhuma
  // Sem aula no endereço, abre onde a pessoa parou e fica ali: concluir a aula não troca o que está na tela
  if (entrada.current?.trilha !== trilha.id) entrada.current = { trilha: trilha.id, aula: proxima || 1 };
  const n = Math.min(Math.max(1, Number(pedida ?? entrada.current.aula) || 1), Math.max(1, modulos.length));
  const m = modulos[n - 1];
  const faltaLink = daWise && p?.tipo_parceria === "comercial" && !p.select_desde;
  const temProva = perguntas.length > 0;
  const provaNoAlto = !cert && temProva && provaAberta;

  const irProva = () => setAlvo({ id: "t-prova" });
  function ir(aula: number, comecar = false) {
    setTocar(comecar);
    setUrl({ aula: String(aula) }, { preventScrollReset: true });
    setAlvo({ id: "t-aula" });
  }
  async function concluir(x: Modulo) {
    if (feitas.has(x.id)) return true;
    const { error } = await supabase.rpc("concluir_modulo", { p_modulo: x.id });
    if (error) { toastErro(error); return false; }
    await qc.invalidateQueries({ queryKey: ["portal-trilha-progresso"] });
    qc.invalidateQueries({ queryKey: [CHAVE_CAMINHO] });
    qc.invalidateQueries({ queryKey: ["etapas-onboarding"] });
    return true;
  }
  const ultima = n >= modulos.length;
  const rotuloSeguinte = !ultima ? `Ir para a aula ${n + 1}` : cert ? "Ver o certificado" : "Responder a prova";
  async function avancar() {
    setConcluindo(true);
    const deu = await concluir(m);
    setConcluindo(false);
    if (!deu) return;
    if (ultima) irProva(); else ir(n + 1, true);
  }
  const pergunta = cert ? "O que você quer rever ou aprender agora?"
    : !temProva ? "O que a Wise faz e quem indicar?"
      : `${faltaLink ? "Pronto para receber o seu link" : "Pronto para o certificado"}? São ${perguntas.length} perguntas, com ${trilha.nota_minima}% de acertos você passa.`;

  return (
    <div className="relative">
      <Aurora pausada />
      <div className="relative z-[1]">
        <Cabecalho titulo={daWise ? "Formação" : trilha.titulo} descricao={pergunta} />

        {cert ? (
          <Banner id="t-prova" foto="/landing/equipe.webp" titulo="Você passou na prova"
            texto={daWise && p?.select_desde ? "A sua página está no ar e o certificado é seu. As aulas continuam aqui embaixo para rever quando quiser." : "O certificado é seu. As aulas continuam aqui embaixo para rever quando quiser."}>
            <div className="mt-5 flex flex-wrap gap-2">
              {daWise && !!p?.select_desde && <Button asChild size="lg" className="h-12 px-6 text-base"><Link to="/parceiro/indicar">Mandar o meu link</Link></Button>}
              <button type="button" onClick={() => baixarCertificadoPdf(cert, p?.nome_fantasia)} className="pressionavel inline-flex min-h-12 items-center gap-2 rounded-full bg-puro/15 px-5 text-[0.9375rem] font-semibold backdrop-blur-md transition-colors hover:bg-puro/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-puro">
                <Download className="size-4" aria-hidden /> Baixar o certificado
              </button>
            </div>
          </Banner>
        ) : provaNoAlto && (
          !p?.data_assinatura ? (
            <Aviso id="t-prova" titulo="Falta aceitar os termos" botao="Ler e aceitar" para="/parceiro">A prova abre aqui logo depois do aceite. As aulas já estão abertas.</Aviso>
          ) : (
            <Prova key={trilha.id} trilha={trilha} perguntas={perguntas} tentativa={tentativaQ.data ?? null}
              aoAprovar={() => { qc.invalidateQueries().then(irProva); }}
              aoTentar={() => qc.invalidateQueries({ queryKey: ["portal-trilha-tentativa"] })} aoRever={() => ir(n)} />
          )
        )}

        {provaNoAlto && <Banner className="mt-12" foto="/landing/aula-bant.webp" titulo="As respostas estão nas aulas" texto={`${modulos.length} aulas curtas${duracao > 0 ? `, ${minutos(duracao)} minutos no total. Em velocidade 2x, menos de ${Math.ceil(duracao / 120)}` : ""}. Veja as que quiser, na ordem que quiser.`} />}
        <div className={cn("mb-4 flex flex-wrap items-center justify-between gap-3", cert ? "mt-10" : provaNoAlto ? "mt-6" : "")}>
          <h2 className="text-xl font-semibold tracking-[-0.018em] sm:text-2xl">Aulas</h2>
          <Velocidade valor={velocidade} aoMudar={mudarVelocidade} />
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:gap-8">
          <div className="min-w-0">
            {m ? (
              <article aria-labelledby="t-aula" className="scroll-mt-20">
                <Video m={m} tocar={tocar} velocidade={velocidade} aoTerminar={() => concluir(m)} fim={
                  <>
                    <p className="flex items-center gap-2 text-lg font-semibold"><Check className="size-5 text-menta-500" strokeWidth={3} aria-hidden /> Aula vista</p>
                    {(!ultima || cert || provaNoAlto) && <Button size="lg" className="h-12 px-6 text-base" disabled={concluindo} onClick={avancar}>{rotuloSeguinte} <ArrowRight aria-hidden /></Button>}
                  </>
                } />
                <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-muted-foreground">Aula {n} de {modulos.length}{!!m.duracao_seg && `, ${minutos(m.duracao_seg)} min`}{feitas.has(m.id) && ", vista"}</p>
                    <h3 id="t-aula" tabIndex={-1} className="mt-1 text-balance font-display text-2xl font-bold leading-[1.12] tracking-[-0.022em] outline-none sm:text-[2rem]">{m.titulo}</h3>
                  </div>
                  <Button size="lg" variant="outline" className="h-12 shrink-0 px-6 text-base" disabled={concluindo} onClick={avancar}>
                    {concluindo && <Loader2 className="animate-spin" aria-hidden />}{feitas.has(m.id) ? rotuloSeguinte : ultima ? "Já vi, responder a prova" : `Já vi, ir para a aula ${n + 1}`}
                  </Button>
                </div>
                {m.texto && fonteVideo(m.link)?.youtube && (
                  <Dobras className="mt-6"><Dobra key={m.id} titulo="Resumo da aula em texto"><p className="max-w-[68ch] whitespace-pre-line text-[0.9375rem] text-foreground">{m.texto}</p></Dobra></Dobras>
                )}
              </article>
            ) : <Vazio titulo="Curso em preparação">As aulas aparecem aqui assim que a Wise publicar.</Vazio>}
          </div>

          <nav aria-label="Aulas do curso" className="lg:sticky lg:top-20 lg:self-start">
            <p className="mb-2 px-2 text-sm tabular-nums text-muted-foreground">{nFeitas} de {modulos.length} vistas</p>
            <ol className="space-y-1">
              {modulos.map((x, i) => (
                <li key={x.id}>
                  <Item atual={n === i + 1} aoTocar={() => ir(i + 1)} capa={capaPequena(x.link)} feita={feitas.has(x.id)} titulo={x.titulo} rotulo={`Aula ${i + 1}${x.duracao_seg ? `, ${minutos(x.duracao_seg)} min` : ""}`} />
                </li>
              ))}
            </ol>
          </nav>
        </div>
        {!cert && temProva && !provaAberta && (
          <div className="mt-8"><Aviso id="t-prova" titulo="A prova abre depois das aulas" botao={`Ir para a aula ${proxima}`} aoTocar={() => ir(proxima)}>Você fez {nFeitas} de {modulos.length}.{faltaLink && " Passando nela, o seu link sai na hora."}</Aviso></div>
        )}

        {daWise && m && <BlocoDaAula key={n} n={n} />}
        {(cert || (trilhasQ.data?.trilhas.length ?? 0) > 1) && (
          <div className="mt-14 max-w-2xl">
            <GrupoLinhas titulo="Para ir além">
              {(trilhasQ.data?.trilhas ?? []).filter((t) => t.id !== trilha.id).map((t) => <Linha key={t.id} icone={ListChecks} titulo={t.titulo} detalhe="Outro curso da Wise" to={t.chave === DA_WISE ? "/parceiro/curso" : `/parceiro/curso/${t.id}`} />)}
              {cert && <Linha icone={BookOpen} titulo="Aulas e ferramentas" detalhe="Gestão comercial, para você e para o seu cliente" to="/parceiro/formacao" />}
            </GrupoLinhas>
          </div>
        )}
        {!!cert && !!perfil?.is_responsavel_parceiro && !!trilhasQ.data?.trilhas.length && !!p?.data_assinatura && (
          <div className="mt-10 max-w-2xl"><Equipe trilhas={trilhasQ.data.trilhas} modulos={trilhasQ.data.modulos} parceiro={p?.nome_fantasia} /></div>
        )}
      </div>
    </div>
  );
}

function Velocidade({ valor, aoMudar }: { valor: number; aoMudar: (v: number) => void }) {
  return (
    <div role="group" aria-label="Velocidade das aulas" className="flex w-fit shrink-0 rounded-full bg-foreground/[0.07] p-1">
      {VELOCIDADES.map((v) => (
        <button key={v} type="button" aria-pressed={valor === v} onClick={() => aoMudar(v)}
          className={cn("pressionavel min-h-9 min-w-12 rounded-full px-3 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11", valor === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}>
          {String(v).replace(".", ",")}x
        </button>
      ))}
    </div>
  );
}

function Video({ m, tocar, velocidade, aoTerminar, fim }: { m: Modulo; tocar: boolean; velocidade: number; aoTerminar: () => void; fim: React.ReactNode }) {
  const id = m.tipo === "video_link" ? fonteVideo(m.link)?.youtube : undefined;
  if (id) return <VideoYoutube key={m.id} id={id} quadro="aspect-video w-full sm:!rounded-[22px]" aula velocidade={velocidade} tocar={tocar} titulo={m.titulo} aoTerminar={aoTerminar} fim={fim} />;
  return <div className="rounded-[22px] border border-border bg-card p-5 sm:p-8"><MaterialAula m={m} /></div>;
}

function Item({ atual, aoTocar, capa, feita, titulo, rotulo }: {
  atual: boolean; aoTocar: () => void; capa?: string | null; feita: boolean; titulo: string; rotulo: string;
}) {
  return (
    <button type="button" onClick={aoTocar} aria-current={atual ? "step" : undefined}
      className={cn("pressionavel flex w-full items-center gap-3 rounded-[14px] p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        atual ? "bg-foreground/[0.08]" : "hover:bg-foreground/[0.04]")}>
      <span className="relative grid aspect-video w-[5.5rem] shrink-0 place-items-center overflow-hidden rounded-[8px] bg-muted">
        {capa ? <img src={capa} alt="" width={320} height={180} loading="lazy" decoding="async" className="size-full object-cover" /> : <BookOpen className="size-5 text-muted-foreground" aria-hidden />}
        {feita && <span className="absolute bottom-1 right-1 grid size-5 place-items-center rounded-full bg-menta-500 text-primary-foreground"><Check className="size-3" strokeWidth={3.5} aria-hidden /></span>}
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{rotulo}{feita && <span className="sr-only">, feita</span>}</span>
        <span className={cn("line-clamp-2 text-sm leading-snug", atual ? "font-semibold" : "font-medium")}>{titulo}</span>
      </span>
    </button>
  );
}

function Aviso({ id, titulo, botao, para, aoTocar, children }: {
  id: string; titulo: string; botao: string; para?: string; aoTocar?: () => void; children: React.ReactNode;
}) {
  return (
    <section className="rounded-[22px] border border-border bg-card p-6 sm:p-8">
      <h2 id={id} tabIndex={-1} className="text-2xl font-semibold tracking-[-0.02em] outline-none">{titulo}</h2>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">{children}</p>
      <Button asChild={!!para} size="lg" className="mt-6 h-12 w-full text-base sm:w-auto sm:px-8" onClick={aoTocar}>{para ? <Link to={para}>{botao}</Link> : botao}</Button>
    </section>
  );
}
