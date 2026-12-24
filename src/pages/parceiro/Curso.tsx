import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, BookOpen, Check, Download, Link2, ListChecks, Loader2, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toastErro } from "@/lib/erros";
import { fonteVideo } from "@/lib/landing";
import { nomeNivel } from "@/lib/rotulos";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { FundoWise } from "@/components/kit/Quadro";
import { LinkCopiavel } from "@/components/kit/LinkCopiavel";
import { useLinkAfiliado } from "@/components/app-parceiro/dados";
import { BlocoDaAula } from "@/components/curso/BlocoDaAula";
import { Equipe } from "@/components/curso/Equipe";
import { MaterialAula } from "@/components/curso/MaterialAula";
import { Prova } from "@/components/curso/Prova";
import { VideoYoutube, capaPequena } from "@/components/landing/Blocos";
import { Aurora } from "@/components/landing/Parceiros";
import { CHAVE_CAMINHO } from "@/components/portal/CaminhoSelect";
import { useMeuParceiro } from "@/components/portal/dados";
import { baixarCertificadoPdf, useProgresso, useTrilha, useTrilhas, useUltimaTentativa, type Certificado, type Modulo } from "@/components/capacitacao-parceiro/dados";

const DA_WISE = "como_vender";

// Curso (26/12/2026): a página de parceiros com o curso no lugar do formulário. Um vídeo grande por vez, um botão, a lista das aulas ao
// lado e, embaixo, a parte da página que mostra o assunto da aula. A aula fica no endereço (?aula=3 ou ?aula=prova).
// 27/12/2026: a prova é o que vale e abre na hora, em cima; as aulas são opcionais e ajudam a passar (trilhas.aulas_opcionais).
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
  const titulo = useRef<HTMLHeadingElement>(null);
  const pedida = url.get("aula");
  const andou = useRef(false);
  const entrada = useRef<{ trilha: string; aula: string } | null>(null);
  useEffect(() => {
    if (!andou.current) return;
    window.scrollTo({ top: 0 });
    titulo.current?.focus({ preventScroll: true });
  }, [pedida]);

  // Endereço antigo da prova, ainda em avisos já enviados
  if (hash === "#prova") return <Navigate to="?aula=prova" replace />;
  if (q.isLoading || meuQ.isLoading || parceiroQ.isLoading || tentativaQ.isLoading) return <EsqueletoTela blocos={["h-16", "aspect-video", "h-24"]} rotulo="Abrindo o curso" />;
  const falha = q.error || meuQ.error || parceiroQ.error;
  if (falha) return <ErroCarga erro={falha} aoTentar={() => { q.refetch(); meuQ.refetch(); parceiroQ.refetch(); }} />;
  if (!q.data) return <><Cabecalho titulo="Certificado" descricao="O que a Wise faz e quem indicar?" /><Vazio titulo="Curso em preparação">Quando a Wise publicar o curso, ele aparece aqui.</Vazio></>;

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
  if (entrada.current?.trilha !== trilha.id) entrada.current = { trilha: trilha.id, aula: todas && !cert ? "prova" : String(proxima || 1) };
  const aula = pedida ?? entrada.current.aula;
  const naProva = aula === "prova";
  const n = Math.min(Math.max(1, Number(aula) || 1), Math.max(1, modulos.length));
  const m = modulos[n - 1];
  const faltaLink = daWise && p?.tipo_parceria === "comercial" && !p.select_desde;

  function ir(aula: number | "prova", comecar = false) {
    andou.current = true;
    setTocar(comecar);
    setUrl({ aula: String(aula) });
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
  const seguinte = n < modulos.length ? n + 1 : "prova" as const;
  const rotuloSeguinte = seguinte !== "prova" ? `Ir para a aula ${seguinte}` : cert ? "Ver o certificado" : "Fazer a prova";
  async function avancar() {
    setConcluindo(true);
    const deu = await concluir(m);
    setConcluindo(false);
    if (deu) ir(seguinte, true);
  }

  return (
    <div className="relative">
      <Aurora pausada />
      <div className="relative z-[1]">
        <Cabecalho titulo={trilha.titulo} descricao={daWise ? "O que a Wise faz, quem indicar e quanto você ganha?" : trilha.descricao ?? undefined} />
        {trilha.aulas_opcionais && !cert && !naProva && perguntas.length > 0 && (
          <>
            <section aria-labelledby="t-fazer-prova" className="relative isolate mb-8 flex flex-col gap-4 rounded-[22px] p-5 text-puro sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-7 sm:py-6">
              <FundoWise imagem="curso" forte />
              <div className="min-w-0">
                <h2 id="t-fazer-prova" className="text-balance font-display text-2xl font-bold leading-[1.12] tracking-[-0.022em] sm:text-[1.75rem]">{faltaLink ? "Passe na prova e receba o seu link" : "Faça a prova quando quiser"}</h2>
                <p className="mt-1.5 text-[0.9375rem] leading-snug text-puro/85">{perguntas.length} perguntas, {trilha.nota_minima}% de acertos para passar.{faltaLink && " Basta uma pessoa da empresa."}</p>
              </div>
              <Button size="lg" className="h-12 shrink-0 px-7 text-base" onClick={() => ir("prova")}>Fazer a prova</Button>
            </section>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.018em] sm:text-2xl">Chegue à prova sabendo tudo</h2>
                <p className="mt-1 text-[0.9375rem] text-muted-foreground">
                  {modulos.length} aulas curtas{duracao > 0 && `, ${minutos(duracao)} minutos no total. Em velocidade 2x, menos de ${Math.ceil(duracao / 120)}`}. Você assiste às que quiser.
                </p>
              </div>
              <Velocidade valor={velocidade} aoMudar={mudarVelocidade} />
            </div>
          </>
        )}
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:gap-8">
          <div className="min-w-0">
            {naProva ? (
              cert ? <Concluido cert={cert} parceiro={p?.nome_fantasia} nivel={p?.nivel} comLink={daWise && !faltaLink && !!p?.data_assinatura} titulo={titulo} />
                : !provaAberta ? (
                  <Aviso titulo="A prova abre depois das aulas" botao={`Ir para a aula ${proxima}`} aoTocar={() => ir(proxima)} refTitulo={titulo}>Você fez {nFeitas} de {modulos.length}.</Aviso>
                ) : !p?.data_assinatura ? (
                  <Aviso titulo="Falta aceitar os termos" botao="Ler e aceitar" para="/parceiro" refTitulo={titulo}>A prova abre logo depois do aceite. As aulas já estão abertas.</Aviso>
                ) : (
                  <>
                    <h2 ref={titulo} tabIndex={-1} className="sr-only">Prova final</h2>
                    <Prova key={trilha.id} trilha={trilha} perguntas={perguntas} tentativa={tentativaQ.data ?? null}
                      aoAprovar={() => { qc.invalidateQueries().then(() => { window.scrollTo({ top: 0 }); titulo.current?.focus({ preventScroll: true }); }); }}
                      aoTentar={() => qc.invalidateQueries({ queryKey: ["portal-trilha-tentativa"] })} aoRever={() => ir(1)} />
                  </>
                )
            ) : m ? (
              <article aria-labelledby="t-aula">
                <Video m={m} tocar={tocar} velocidade={velocidade} aoTerminar={() => concluir(m)} fim={
                  <>
                    <p className="flex items-center gap-2 text-lg font-semibold"><Check className="size-5 text-menta-500" strokeWidth={3} aria-hidden /> Aula vista</p>
                    <Button size="lg" className="h-12 px-6 text-base" disabled={concluindo} onClick={avancar}>{rotuloSeguinte} <ArrowRight aria-hidden /></Button>
                  </>
                } />
                <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-muted-foreground">Aula {n} de {modulos.length}{!!m.duracao_seg && `, ${minutos(m.duracao_seg)} min`}{feitas.has(m.id) && ", vista"}</p>
                    <h2 id="t-aula" ref={titulo} tabIndex={-1} className="mt-1 text-balance font-display text-2xl font-bold leading-[1.12] tracking-[-0.022em] outline-none sm:text-[2rem]">{m.titulo}</h2>
                  </div>
                  <Button size="lg" variant="outline" className="h-12 shrink-0 px-6 text-base" disabled={concluindo} onClick={avancar}>
                    {concluindo && <Loader2 className="animate-spin" aria-hidden />}{feitas.has(m.id) ? rotuloSeguinte : seguinte === "prova" ? "Já vi, fazer a prova" : `Já vi, ir para a aula ${seguinte}`}
                  </Button>
                </div>
                {m.texto && fonteVideo(m.link)?.youtube && (
                  <Dobras className="mt-6"><Dobra key={m.id} titulo="Resumo da aula em texto"><p className="max-w-[68ch] whitespace-pre-line text-[0.9375rem] text-foreground">{m.texto}</p></Dobra></Dobras>
                )}
              </article>
            ) : <Vazio titulo="Curso em preparação">As aulas aparecem aqui assim que a Wise publicar.</Vazio>}
          </div>

          <nav aria-label="Aulas do curso" className="lg:sticky lg:top-20 lg:self-start">
            <div className="mb-2 flex items-baseline justify-between px-2 text-sm">
              <span className="font-semibold">Aulas</span><span className="tabular-nums text-muted-foreground">{nFeitas} de {modulos.length} vistas</span>
            </div>
            <ol className="space-y-1">
              {modulos.map((x, i) => (
                <li key={x.id}>
                  <Item atual={!naProva && n === i + 1} aoTocar={() => ir(i + 1)} capa={capaPequena(x.link)} feita={feitas.has(x.id)} titulo={x.titulo} rotulo={`Aula ${i + 1}${x.duracao_seg ? `, ${minutos(x.duracao_seg)} min` : ""}`} />
                </li>
              ))}
              {(perguntas.length > 0 || cert) && (
                <li>
                  <Item atual={naProva} aoTocar={() => ir("prova")} icone={provaAberta || cert ? ListChecks : Lock} feita={!!cert}
                    titulo={cert ? "Prova e certificado" : "Prova final"} rotulo={cert ? "Aprovada" : `${perguntas.length} perguntas`} />
                </li>
              )}
              {faltaLink && (
                <li className="flex items-center gap-3 rounded-[14px] p-2 text-muted-foreground">
                  <span className="grid aspect-video w-[5.5rem] shrink-0 place-items-center rounded-[8px] border border-dashed border-border"><Link2 className="size-5" aria-hidden /></span>
                  <span className="text-sm leading-snug">O seu link sai ao passar na prova</span>
                </li>
              )}
            </ol>
          </nav>
        </div>

        {daWise && !naProva && m && <BlocoDaAula key={n} n={n} />}
        {(cert || (trilhasQ.data?.trilhas.length ?? 0) > 1) && (
          <div className="mt-14 max-w-2xl">
            <GrupoLinhas titulo="Para ir além">
              {(trilhasQ.data?.trilhas ?? []).filter((t) => t.id !== trilha.id).map((t) => <Linha key={t.id} icone={ListChecks} titulo={t.titulo} detalhe="Outro curso da Wise" to={t.chave === DA_WISE ? "/parceiro/curso" : `/parceiro/curso/${t.id}`} />)}
              {cert && <Linha icone={BookOpen} titulo="Aulas e ferramentas" detalhe="Gestão comercial, para você e para o seu cliente" to="/parceiro/formacao" />}
            </GrupoLinhas>
          </div>
        )}
        {!!perfil?.is_responsavel_parceiro && !!trilhasQ.data?.trilhas.length && naProva && !!p?.data_assinatura && (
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

function Item({ atual, aoTocar, capa, icone: Icone, feita, titulo, rotulo }: {
  atual: boolean; aoTocar: () => void; capa?: string | null; icone?: typeof Lock; feita: boolean; titulo: string; rotulo: string;
}) {
  return (
    <button type="button" onClick={aoTocar} aria-current={atual ? "step" : undefined}
      className={cn("pressionavel flex w-full items-center gap-3 rounded-[14px] p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        atual ? "bg-foreground/[0.08]" : "hover:bg-foreground/[0.04]")}>
      <span className="relative grid aspect-video w-[5.5rem] shrink-0 place-items-center overflow-hidden rounded-[8px] bg-muted">
        {capa ? <img src={capa} alt="" width={320} height={180} loading="lazy" decoding="async" className="size-full object-cover" /> : Icone && <Icone className="size-5 text-muted-foreground" aria-hidden />}
        {feita && <span className="absolute bottom-1 right-1 grid size-5 place-items-center rounded-full bg-menta-500 text-primary-foreground"><Check className="size-3" strokeWidth={3.5} aria-hidden /></span>}
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{rotulo}{feita && <span className="sr-only">, feita</span>}</span>
        <span className={cn("line-clamp-2 text-sm leading-snug", atual ? "font-semibold" : "font-medium")}>{titulo}</span>
      </span>
    </button>
  );
}

function Aviso({ titulo, botao, para, aoTocar, refTitulo, children }: {
  titulo: string; botao: string; para?: string; aoTocar?: () => void; refTitulo: React.RefObject<HTMLHeadingElement>; children: React.ReactNode;
}) {
  return (
    <section className="rounded-[22px] border border-border bg-card p-6 sm:p-8">
      <h2 ref={refTitulo} tabIndex={-1} className="text-2xl font-semibold tracking-[-0.02em] outline-none">{titulo}</h2>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">{children}</p>
      <Button asChild={!!para} size="lg" className="mt-6 h-12 w-full text-base sm:w-auto sm:px-8" onClick={aoTocar}>{para ? <Link to={para}>{botao}</Link> : botao}</Button>
    </section>
  );
}

// Passou na prova: o certificado e, na parceria com link, a página da empresa pronta para mandar
function Concluido({ cert, parceiro, nivel, comLink, titulo }: {
  cert: Certificado; parceiro?: string; nivel?: string | null; comLink: boolean; titulo: React.RefObject<HTMLHeadingElement>;
}) {
  const linkQ = useLinkAfiliado(comLink);
  return (
    <section className="rounded-[22px] border border-menta-500/40 bg-card p-6 sm:p-8">
      <span className="grid size-14 place-items-center rounded-full bg-menta-500 text-primary-foreground"><Check className="size-7" strokeWidth={3} aria-hidden /></span>
      <h2 ref={titulo} tabIndex={-1} className="mt-5 text-balance font-display text-[1.75rem] font-bold leading-[1.1] tracking-[-0.024em] outline-none sm:text-4xl">
        {comLink && nivel ? `${parceiro} é parceira ${nomeNivel("comercial", nivel as never)}` : "Você passou na prova"}
      </h2>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">{comLink ? "A sua página está no ar. Mande o link para o primeiro cliente." : "O certificado é seu."}</p>
      {linkQ.data && (
        <div className="mt-6">
          <LinkCopiavel link={linkQ.data} />
          <Button asChild size="lg" variant="outline" className="mt-2 h-12 w-full text-base"><a href={linkQ.data} target="_blank" rel="noopener">Ver a minha página <ArrowUpRight aria-hidden /><span className="sr-only"> (abre em outra aba)</span></a></Button>
        </div>
      )}
      <Button size="lg" variant={comLink ? "ghost" : "default"} className="mt-2 h-12 w-full text-base" onClick={() => baixarCertificadoPdf(cert, parceiro)}><Download aria-hidden /> Baixar o certificado</Button>
    </section>
  );
}
