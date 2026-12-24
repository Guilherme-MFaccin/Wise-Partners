import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Check, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fonteVideo, type FormatoVideo } from "@/lib/landing";
import { useCarrosselInfinito } from "@/hooks/useCarrosselInfinito";
import { percentualCase, reais, type ResumoCases, type Valores } from "@/lib/paginas";

// Blocos das páginas públicas (parceiros e clientes dos parceiros): prova, vídeo, o que a empresa recebe e campos.
// Textos, valores de referência e cases vêm do banco (editados em Programa, Páginas); os vídeos de depoimento ficam aqui.

// Logos de clientes da Wise Makers (grade original da apresentação de parceria, recortada e ampliada).
// Fora: Havan, Bayer, Implemar e Café Jandaia, que são clientes do grupo Tríade, não da Wise Makers.
// Sem nome: logos que não trazem o nome escrito; ficam como decoração para leitor de tela.
export const CLIENTES: [number, string][] = [
  [6, "Fusion Alumínios"], [5, "Telhaço"], [27, "Beckhauser"], [1, "Giannini"], [3, "Gelaboca"], [19, "Polifest"],
  [17, "Natural Produtos"], [13, "Magro"], [2, "Nicopel"], [7, "Colli"], [8, "Chamego Bandeiras"], [9, "Powerfit"],
  [12, "Aggi"], [15, "Glück"], [16, "Heck"], [20, "Dates"], [23, "Ostellato"], [25, "F.A. Colchões"], [26, "Karams"],
  [4, ""], [11, ""], [22, ""], [24, ""], [28, ""],
];

// Casos completos: a versão de celular é outra página, então cada caso tem os dois endereços
export const CASOS = {
  protectpool: {
    desktop: "https://triade-emails.vercel.app/uploads/03-caso-grupo-protectpool-260821-1125",
    celular: "https://triade-emails.vercel.app/uploads/03-caso-grupo-protectpool-mobile-260821-1125",
  },
  fusion: {
    desktop: "https://triade-emails.vercel.app/uploads/02-caso-fusion-aluminios-260821-1124",
    celular: "https://triade-emails.vercel.app/uploads/02-caso-fusion-aluminios-mobile-260821-1124",
  },
};

// Depoimentos em vídeo (os mesmos da plataformawise.com) e os números de cada caso. Só B2B: o da Cristal Móveis (B2C) saiu em 26/11/2026.
export type Depoimento = {
  video: string; capa: string; empresa: string; segmento: string; numero: string; legenda: string; texto: string;
  detalhe?: string; caso?: { desktop: string; celular: string; nome: string };
  /** Frase curta do depoimento, no lugar do número quando o vídeo não traz um */
  frase?: string;
};
// Números da página de cases da Wise (09/12/2026): o período com a Wise contra os mesmos meses do ano anterior
export const DEPOIMENTOS: Depoimento[] = [
  {
    video: "8trnyTsn6RY", capa: "/landing/depoimento-protectpool.webp", empresa: "Grupo Protectpool",
    segmento: "Indústria líder em proteção para piscinas, com mais de 200 parceiros e franqueados",
    numero: "+20,8%", legenda: "de faturamento em 22 meses",
    texto: "Já estava no topo do setor. Estruturou o CRM e o processo comercial da rede e bateu o recorde de faturamento seis meses antes do planejado.",
    detalhe: "Em agosto de 2026, o maior faturamento mensal desde 2022.",
    caso: { ...CASOS.protectpool, nome: "do Grupo Protectpool" },
  },
  {
    video: "rw0lCWnnQ9Q", capa: "/landing/depoimento-fusion.webp", empresa: "Fusion Alumínios",
    segmento: "Indústria do ramo moveleiro, 18 anos de mercado",
    numero: "+25,7%", legenda: "de faturamento em 10 meses",
    texto: "Análise dos dados comerciais, treinamento do time e ajuste do processo, com a operação rodando com uma equipe mais enxuta.",
    detalhe: "Em novembro de 2025, +105% sobre novembro de 2024: o maior mês desde 2024.",
    caso: { ...CASOS.fusion, nome: "da Fusion Alumínios" },
  },

];

// Página de parceiros (18/12/2026): só cases com vídeo, inclusive os de varejo e locação. Número só quando a Wise tem o dado; sem número, o cartão chama para o vídeo.
const PROTECTPOOL = DEPOIMENTOS[0];
const FUSION = DEPOIMENTOS[1];
export const DEPOIMENTOS_PARCEIROS: Depoimento[] = [
  { video: "WdlDRgd4iac", capa: "/landing/depoimento-florarts.webp", empresa: "Florart's Decor", segmento: "Decoração e ambientes de alto padrão",
    numero: "+89,4%", legenda: "de faturamento em 22 meses", texto: "" },
  // Números e frases dos três abaixo tirados das transcrições dos próprios vídeos (18/12/2026)
  { video: "4DtnNtCxlac", capa: "/landing/depoimento-cristal.webp", empresa: "Cristal Móveis", segmento: "Móveis planejados, 12 anos em Maringá",
    numero: "3x", legenda: "o faturamento do mês nos primeiros 6 meses",
    texto: "Dobrou o faturamento num mês, triplicou no seguinte e bateu a meta do semestre." },
  FUSION,
  { video: "FvTVZjdCjlA", capa: "/landing/depoimento-totonho.webp", empresa: "Totonho Locações", segmento: "Locação de móveis e peças para festas e eventos",
    numero: "+25,4%", legenda: "de faturamento em 10 meses", texto: "" },
  PROTECTPOOL,
  { video: "O7JmMLLU9h0", capa: "/landing/depoimento-casa-marceneiro.webp", empresa: "Casa do Marceneiro", segmento: "Rede de lojas em Minas Gerais",
    numero: "", frase: "“Divisor de águas”", legenda: "Reunião semanal e processo levados a todas as lojas",
    texto: "Processo, estrutura e reunião semanal de vendas, começando por uma loja e indo para as outras." },
  { video: "1ktMEULL7Q4", capa: "/landing/depoimento-ponto-borracheiro.webp", empresa: "Ponto do Borracheiro", segmento: "Loja completa para borracharias",
    numero: "10x", legenda: "o retorno do tráfego pago em 6 meses",
    texto: "O ROAS do tráfego pago foi de 2 para 20, com prospecção ativa e rotina para o time." },
];

export function Secao({ id, eyebrow, titulo, texto, children, className = "" }: { id?: string; eyebrow?: string; titulo: string; texto?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 ${className}`}>
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.12em] text-menta-400">{eyebrow}</p>}
      <h2 className="mt-2 max-w-3xl text-balance break-words text-[28px] font-semibold leading-tight sm:text-[36px]">{titulo}</h2>
      {texto && <p className="mt-4 max-w-[64ch] text-neutro-100">{texto}</p>}
      <div className="mt-8 sm:mt-10">{children}</div>
    </section>
  );
}

export const CAPA_VIDEO = "/landing/igor-capa.webp";

// Sem vídeo configurado, mostra a capa com o Igor no lugar do vídeo que ainda vai ser gravado.
// O quadro segue o formato escolhido em Configurações; no automático, Shorts do YouTube ficam em 9:16 e o resto em 16:9.
const QUADRO: Record<Exclude<FormatoVideo, "auto">, string> = {
  horizontal: "aspect-video w-full",
  vertical: "mx-auto aspect-[9/16] w-full max-w-[320px]",
  quadrado: "mx-auto aspect-square w-full max-w-[520px]",
};

export function Video({ url, formato = "auto", carregando = false }: { url: string | null; formato?: FormatoVideo; carregando?: boolean }) {
  const fonte = fonteVideo(url);
  // Enquanto a configuração não chega, um quadro vazio no formato do vídeo (e não a capa provisória, que pisca e troca)
  if (carregando) {
    return <div aria-hidden className={`${QUADRO[formato === "auto" ? "quadrado" : formato]} animate-pulse rounded-[14px] border border-white/10 bg-white/5 motion-reduce:animate-none`} />;
  }
  if (!fonte) {
    return (
      <img src={CAPA_VIDEO} width={670} height={514} decoding="async" {...{ fetchpriority: "high" }}
        alt="Igor, diretor da Wise Makers, na capa do vídeo de apresentação"
        className="h-auto w-full rounded-[14px] border border-white/10 bg-black" />
    );
  }
  const quadro = QUADRO[formato === "auto" ? (fonte.vertical ? "vertical" : "horizontal") : formato];
  if (fonte.youtube) return <VideoYoutube id={fonte.youtube} quadro={quadro} />;
  if (fonte.tipo === "iframe") {
    return (
      <div className={`${quadro} overflow-hidden rounded-[14px] border border-white/10 bg-black`}>
        <iframe src={fonte.src} title="Vídeo do Programa Wise Partners" className="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
      </div>
    );
  }
  return <video src={fonte.src} poster={CAPA_VIDEO} controls playsInline preload="metadata" className={`${quadro} block rounded-[14px] border border-white/10 bg-black object-contain`} />;
}

// ---------------------------------------------------------------------------
// Player do YouTube sem nada além de assistir e pausar: capa própria com play, vídeo sem controles do YouTube,
// clique pausa e a capa volta na pausa e no fim (cobre título, logo e sugestões do YouTube).
// ---------------------------------------------------------------------------
type PlayerYT = { playVideo(): void; pauseVideo(): void; seekTo(s: number, a: boolean): void; destroy(): void; setPlaybackRate?(v: number): void; unloadModule?(m: string): void };

// Desliga as legendas do YouTube (automáticas ou não): o vídeo aparece sem nada por cima
function semLegenda(p: PlayerYT) {
  try {
    p.unloadModule?.("captions");
    p.unloadModule?.("cc");
  } catch {
    // player sem o módulo: nada a desligar
  }
}
type ApiYT = { Player: new (el: HTMLElement, o: Record<string, unknown>) => PlayerYT };
let apiYT: Promise<ApiYT> | null = null;
function carregarApiYT(): Promise<ApiYT> {
  const w = window as unknown as { YT?: ApiYT & { Player?: unknown }; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT as ApiYT);
  if (!apiYT) {
    apiYT = new Promise((ok, falhou) => {
      const antes = w.onYouTubeIframeAPIReady;
      w.onYouTubeIframeAPIReady = () => { antes?.(); ok(w.YT as ApiYT); };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      // Rede que bloqueia o YouTube: quem chamou mostra o caminho alternativo, e a próxima tentativa carrega de novo
      s.onerror = () => { apiYT = null; s.remove(); falhou(new Error("YouTube indisponível")); };
      document.head.appendChild(s);
    });
  }
  return apiYT;
}

// Capas próprias para vídeos do YouTube (17/12/2026): no formato do vídeo, sem a legenda que o quadro automático do YouTube traz.
// Se o vídeo da página mudar, volta a capa do YouTube até ter uma capa nova aqui.
export const CAPA_PAGINA_CLIENTE = "/landing/capa-video-cliente-2.webp";
const CAPAS_YOUTUBE: Record<string, string> = {
  VuiajIahb24: "/landing/capa-video-parceiros.webp",
  TrZBSttntl0: "/landing/capa-video-parceiros.webp", // vídeo editado da página de parceiros (19/12/2026)
  rxKzlgvb4Mc: CAPA_PAGINA_CLIENTE, // vídeo da página do cliente do parceiro (19/12/2026)
  // As seis aulas do curso Como vender a Wise Makers (26/12/2026), sem a legenda gravada no quadro
  "8YAQWHJV1cE": "/curso/aula-1.webp", "MT-Wq17Lg5w": "/curso/aula-2.webp", qqyV8DsHSzw: "/curso/aula-3.webp",
  "tGJSx8pM-LU": "/curso/aula-4.webp", "49q53qVDSzg": "/curso/aula-5.webp", y6vnQndLWlY: "/curso/aula-6.webp",
};

/** A capa pequena de um vídeo do YouTube, para as listas. */
export function capaPequena(url: string | null | undefined): string | null {
  const id = fonteVideo(url ?? null)?.youtube;
  if (!id) return null;
  const propria = CAPAS_YOUTUBE[id];
  return propria?.startsWith("/curso/") ? propria.replace(".webp", "-mini.webp") : propria ?? `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

const LINK_CAPA = "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-puro underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-puro";

// `aula` (26/12/2026): no curso, com os controles do YouTube (avançar, tela cheia), porque a pessoa volta para rever um trecho.
// No fim, avisa quem usa e mostra `fim` sobre a capa, no lugar de recomeçar.
export function VideoYoutube({ id, quadro, aula, velocidade, tocar, titulo, aoTerminar, fim }: {
  id: string; quadro: string; aula?: boolean; velocidade?: number; tocar?: boolean; titulo?: string; aoTerminar?: () => void; fim?: ReactNode;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const estadoAtual = useRef("capa");
  const player = useRef<PlayerYT | null>(null);
  const [estado, setEstado] = useState<"capa" | "carregando" | "tocando" | "pausado" | "fim" | "falhou">("capa");
  const terminou = useRef(aoTerminar);
  useEffect(() => { terminou.current = aoTerminar; });
  const [livre, setLivre] = useState(false); // se o navegador não deixar começar sozinho, libera o toque no próprio player
  const [capa, setCapa] = useState(CAPAS_YOUTUBE[id] ?? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`);

  useEffect(() => { estadoAtual.current = estado; }, [estado]);
  useEffect(() => () => player.current?.destroy(), []);
  const ritmo = useRef(velocidade);
  useEffect(() => { ritmo.current = velocidade; if (velocidade) player.current?.setPlaybackRate?.(velocidade); }, [velocidade]);

  async function assistir() {
    if (player.current) { player.current.playVideo(); return; }
    setEstado("carregando");
    let YT: ApiYT;
    try { YT = await carregarApiYT(); } catch { setEstado("falhou"); return; }
    if (!caixa.current) return;
    // O YouTube troca este elemento por um iframe: ele é criado fora do React para não confundir a árvore
    const el = document.createElement("div");
    caixa.current.appendChild(el);
    player.current = new YT.Player(el, {
      host: "https://www.youtube-nocookie.com",
      videoId: id,
      width: "100%",
      height: "100%",
      playerVars: { autoplay: 1, controls: aula ? 1 : 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, disablekb: aula ? 0 : 1, fs: aula ? 1 : 0, cc_load_policy: 0 },
      events: {
        onReady: (e: { target: PlayerYT }) => { semLegenda(e.target); if (ritmo.current) e.target.setPlaybackRate?.(ritmo.current); e.target.playVideo(); },
        onApiChange: (e: { target: PlayerYT }) => semLegenda(e.target),
        onStateChange: (e: { data: number; target: PlayerYT }) => {
          if (e.data === 1) { semLegenda(e.target); setEstado("tocando"); setLivre(false); }
          if (e.data === 2) setEstado("pausado");
          if (e.data === 0 && aula) {
            // Em tela cheia o aviso do fim ficaria escondido atrás do vídeo
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            setEstado("fim");
            terminou.current?.();
            return;
          }
          if (e.data === 0) { e.target.seekTo(0, false); e.target.pauseVideo(); setEstado("capa"); }
        },
      },
    });
    window.setTimeout(() => { if (estadoAtual.current === "carregando") setLivre(true); }, 2500);
  }

  // Quem tocou em "próxima aula" já escolheu assistir: o vídeo seguinte começa sem outro toque
  const comecar = useRef(tocar);
  useEffect(() => { if (comecar.current) { comecar.current = false; assistir(); } });

  const coberto = aula ? (estado === "capa" || (estado === "carregando" && !livre)) : estado !== "tocando" && !livre;
  const fundo = (
    <img src={capa} alt="" width={1920} height={1080} onError={() => setCapa(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`)} decoding="async" {...{ fetchpriority: "high" }}
      className="absolute inset-0 h-full w-full object-cover" />
  );
  return (
    <div className={`${quadro} relative overflow-hidden rounded-[14px] border border-white/10 bg-black`}>
      <div ref={caixa} className="absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full" />
      {estado === "tocando" && !aula && (
        <button type="button" onClick={() => player.current?.pauseVideo()} aria-label="Pausar o vídeo" className="absolute inset-0 cursor-pointer" />
      )}
      {(estado === "fim" || estado === "falhou") && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto">
          {fundo}
          <span className="absolute inset-0 bg-neutro-1000/85" aria-hidden />
          <div className="relative flex max-w-[34rem] flex-col items-center gap-3 p-4 text-center text-puro">
            {estado === "fim" ? fim : <p className="text-[0.9375rem]">O vídeo não abriu por aqui.</p>}
            {estado === "fim"
              ? <button type="button" onClick={() => { player.current?.seekTo(0, true); player.current?.playVideo(); }} className={LINK_CAPA}>Ver de novo</button>
              : <a href={`https://youtu.be/${id}`} target="_blank" rel="noopener noreferrer" className={LINK_CAPA}>Abrir no YouTube<span className="sr-only"> (abre em outra aba)</span></a>}
          </div>
        </div>
      )}
      {coberto && estado !== "falhou" && (
        <button type="button" onClick={assistir} aria-label={titulo ? `Assistir: ${titulo}` : "Assistir ao vídeo"} className="group absolute inset-0 cursor-pointer">
          {fundo}
          <span className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-black/20" aria-hidden />
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-menta-500 text-primary-foreground shadow-lg transition-transform duration-150 ease-out group-hover:scale-105 motion-reduce:transition-none sm:h-20 sm:w-20" aria-hidden>
            {estado === "carregando" ? <span className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Play className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8" />}
          </span>
        </button>
      )}
    </div>
  );
}

// Caso completo: a página de celular só aparece em tela pequena, a de computador nas demais
export function LinkCaso({ caso, nome }: { caso: { desktop: string; celular: string }; nome: string }) {
  const classe = "min-h-11 items-center gap-1 font-semibold text-menta-300 underline-offset-4 hover:underline";
  const texto = <>Ver o caso completo <ArrowUpRight className="h-4 w-4" aria-hidden /><span className="sr-only"> {nome} (abre em outra aba)</span></>;
  return (
    <p className="mt-4 text-sm sm:mt-5">
      <a href={caso.desktop} target="_blank" rel="noopener noreferrer" className={`hidden sm:inline-flex ${classe}`}>{texto}</a>
      <a href={caso.celular} target="_blank" rel="noopener noreferrer" className={`inline-flex sm:hidden ${classe}`}>{texto}</a>
    </p>
  );
}

// Depoimento: a capa é local; o vídeo do YouTube só carrega quando a pessoa clica
export function CartaoDepoimento({ d, aoAssistir }: { d: Depoimento; aoAssistir: () => void }) {
  return (
    <article className="grid grid-cols-[112px_1fr] gap-4 rounded-[14px] border border-white/10 bg-card p-4 sm:flex sm:flex-col sm:p-5">
      <button type="button" onClick={aoAssistir} aria-label={`Assistir ao depoimento ${d.caso?.nome ?? "da " + d.empresa}`}
        className="group relative block self-start overflow-hidden rounded-[10px] border border-white/10 bg-black">
        <img src={d.capa} alt="" width={360} height={640} loading="lazy" decoding="async"
          className="aspect-[3/4] h-auto w-full object-cover object-[50%_25%] transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none sm:aspect-[4/3]" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" aria-hidden />
        <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-lg sm:h-14 sm:w-14" aria-hidden>
          <Play className="ml-0.5 h-5 w-5 fill-current sm:h-6 sm:w-6" />
        </span>
        <span className="absolute bottom-2 left-2 hidden text-xs font-semibold text-puro sm:block" aria-hidden>Assistir ao depoimento</span>
      </button>
      <div className="min-w-0 sm:mt-5 sm:flex sm:flex-1 sm:flex-col">
        <h3 className="font-semibold">{d.empresa}</h3>
        <p className="mt-0.5 text-xs text-neutro-300">{d.segmento}</p>
        <p className="mt-3 text-[28px] font-bold leading-none tabular-nums text-menta-400 sm:mt-4 sm:text-[36px]">{d.numero}</p>
        <p className="mt-1 text-sm text-neutro-300">{d.legenda}</p>
        <p className="mt-3 text-sm text-neutro-100">{d.texto}</p>
        {d.detalhe && <p className="mt-2 text-sm text-neutro-300">{d.detalhe}</p>}
        {d.caso && <div className="sm:mt-auto"><LinkCaso caso={d.caso} nome={d.caso.nome} /></div>}
      </div>
    </article>
  );
}

export function Campo({ id, rotulo, opcional, erro, children }: { id: string; rotulo: string; opcional?: boolean; erro?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-[13px] font-medium">
        {rotulo} {opcional && <span className="font-normal text-neutro-300">(opcional)</span>}
      </Label>
      {children}
      {erro && <p id={`${id}-erro`} className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}

// Faixa de logos logo abaixo do topo: anda sozinha, dá para arrastar com o dedo ou o mouse, e o fim emenda no começo
// (useCarrosselInfinito, 18/12/2026). Pausa com o mouse por cima, enquanto alguém arrasta e por um botão discreto (a escolha
// fica guardada). Com "reduzir movimento" fica parada, mas continua arrastável e sem fim. A cópia original carrega já.
const COPIAS_LOGOS = 4; // a original é a segunda; quatro cópias cobrem até telas de 2560 px
export function FaixaLogos({ titulo }: { titulo: string }) {
  const [pausada, setPausada] = useState(() => { try { return localStorage.getItem("wp_logos_pausadas") === "1"; } catch { return false; } });
  const alternar = () => setPausada((p) => { try { localStorage.setItem("wp_logos_pausadas", p ? "0" : "1"); } catch { /* só nesta visita */ } return !p; });
  const lista = useRef<HTMLUListElement>(null);
  useCarrosselInfinito(lista, CLIENTES.length, { segundosPorVolta: 60, pausado: pausada });
  // Espaço como padding de cada item (e não gap): todas as cópias ficam com a mesma largura e a emenda não dá salto
  const item = (n: number, nome: string, copia: number) => {
    const original = copia === 1;
    return (
      <li key={`${copia}-${n}`} className="shrink-0 pr-4 sm:pr-5" aria-hidden={!original || undefined}>
        <img src={`/landing/cliente-${String(n).padStart(2, "0")}.webp`} alt={original ? nome : ""} width={424} height={424}
          loading={copia <= 1 ? "eager" : "lazy"} decoding="async" draggable={false} className="h-24 w-24 rounded-[14px] sm:h-28 sm:w-28" />
      </li>
    );
  };
  return (
    <section aria-labelledby="clientes-titulo" className="w-full pb-14 lg:pb-20">
      <h2 id="clientes-titulo" className="mx-auto max-w-6xl px-4 text-center text-sm font-medium text-neutro-300 sm:px-6">{titulo}</h2>
      <ul ref={lista} className="sem-barra mt-6 flex cursor-grab select-none overflow-x-auto overscroll-x-contain [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
        {Array.from({ length: COPIAS_LOGOS }, (_, c) => CLIENTES.map(([n, nome]) => item(n, nome, c)))}
      </ul>
      <div className="mx-auto mt-2 flex max-w-6xl justify-end px-4 motion-reduce:hidden sm:px-6">
        <button type="button" onClick={alternar} aria-pressed={pausada}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs text-neutro-300 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {pausada ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pause className="h-3.5 w-3.5" aria-hidden />}
          {pausada ? "Retomar os logos" : "Pausar os logos"}
        </button>
      </div>
    </section>
  );
}

// Quadro de valor do que a empresa recebe (diagnóstico, plano e portal), com a tela do portal ao lado. Valores de referência vêm do banco (total já somado).
export function QuadroValorHub({ paraQuem, destaque, vantagens, valores, perfil }: {
  paraQuem: string; destaque?: ReactNode; vantagens: string[]; valores: Valores; perfil: string;
}) {
  const linhas = [
    { titulo: "Reunião de diagnóstico e plano de ação", texto: `Cerca de 2 horas, online ou presencial, com a equipe da Wise Makers, pela Matriz de Governança Comercial 5x5. O plano de ação de 6 meses é apresentado numa segunda reunião. Para empresas ${perfil}.`, valor: reais(valores.diagnostico) },
    { titulo: "Acesso ao portal", texto: "Os 3 primeiros meses do plano em tarefas, imersão de mais de 20 horas em quatro módulos, calculadoras, planilhas e checklists.", valor: reais(valores.hub) },
  ];
  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-10">
      <div className="rounded-[14px] border border-white/10 bg-card">
        <ul className="divide-y divide-white/10">
          {linhas.map((h) => (
            <li key={h.titulo} className="flex items-start justify-between gap-4 px-5 py-4">
              <span className="min-w-0"><span className="block font-semibold">{h.titulo}</span><span className="text-sm text-neutro-300">{h.texto}</span></span>
              <span className="shrink-0 pt-0.5 text-sm tabular-nums text-neutro-300">{h.valor}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-end justify-between gap-4 rounded-b-[14px] border-t border-white/10 bg-white/[0.03] px-5 py-4">
          <span className="text-sm text-neutro-300">Valor de referência<span className="block text-base tabular-nums line-through decoration-neutro-500">{reais(valores.total)}</span></span>
          <span className="text-right text-sm text-neutro-300">{paraQuem}<span className="block text-[28px] font-bold leading-none tabular-nums text-menta-400">R$&nbsp;0</span></span>
        </div>
      </div>
      <div>
        <img src="/landing/portal-empresa.webp" width={1200} height={519} loading="lazy" decoding="async"
          alt="Início da empresa no portal: o mês do plano, as tarefas feitas e as próximas, a autoavaliação e as aulas"
          className="h-auto w-full rounded-[14px] border border-white/10" />
        {vantagens.length > 0 && (
          <ul className="mt-5 grid gap-2 text-sm text-neutro-100 sm:grid-cols-2">
            {vantagens.map((t) => (
              <li key={t} className="flex items-center gap-2"><Check className="h-4 w-4 shrink-0 text-menta-400" aria-hidden />{t}</li>
            ))}
          </ul>
        )}
        {destaque && <p className="mt-6 border-l-2 border-menta-500/60 pl-4 text-lg font-semibold leading-snug">{destaque}</p>}
      </div>
    </div>
  );
}

// Cases de resultado (tabela cases_resultado), com a média que o banco calcula
export function QuadroCases({ cases, nota }: { cases: ResumoCases; nota?: string }) {
  if (!cases.itens.length) return null;
  return (
    <div className="rounded-[14px] border border-white/10 bg-card">
      <div className="flex flex-col gap-1 border-b border-white/10 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        {cases.media !== null && (
          <p><span className="block text-[36px] font-bold leading-none tabular-nums text-menta-400">{cases.media > 0 ? "+" : ""}{cases.media}%</span>
            <span className="mt-2 block font-semibold">de faturamento em média, {cases.quantidade === 1 ? "em 1 empresa" : `nas ${cases.quantidade} empresas`}</span></p>
        )}
        {nota && <p className="max-w-[44ch] text-sm text-neutro-300">{nota}</p>}
      </div>
      <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-b-[14px] bg-white/10 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {cases.itens.map((c) => (
          <li key={c.empresa} className="min-w-0 bg-card px-4 py-4 sm:px-5">
            <span className="block text-xl font-bold leading-none tabular-nums sm:text-[22px]">{percentualCase(Number(c.crescimento))}</span>
            <span className="mt-2 block break-words font-semibold leading-snug">{c.empresa}</span>
            <span className="block break-words text-sm text-neutro-300">{c.segmento}</span>
            <span className="mt-1 block text-xs tabular-nums text-neutro-300">{c.periodo}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Seção de depoimentos em vídeo, com a janela do YouTube
export function SecaoDepoimentos({ eyebrow, titulo }: { eyebrow?: string; titulo: string }) {
  const [videoAberto, setVideoAberto] = useState<Depoimento | null>(null);
  return (
    <>
      <Secao eyebrow={eyebrow} titulo={titulo}>
        <div className={`grid gap-4 sm:grid-cols-2 ${DEPOIMENTOS.length >= 3 ? "lg:grid-cols-3" : ""}`}>
          {DEPOIMENTOS.map((d) => <CartaoDepoimento key={d.video} d={d} aoAssistir={() => setVideoAberto(d)} />)}
        </div>
        <figure className="mt-6 rounded-[14px] border border-white/10 bg-card p-5 sm:p-6">
          <blockquote className="text-lg text-neutro-100 sm:text-[22px] sm:leading-snug">"Loucura é esperar resultados diferentes fazendo sempre as mesmas coisas."</blockquote>
          <figcaption className="mt-2 text-sm text-neutro-300">João Vitor, sócio e gerente comercial do Grupo Protectpool</figcaption>
        </figure>
      </Secao>
      <Dialog open={!!videoAberto} onOpenChange={(v) => !v && setVideoAberto(null)}>
        <DialogContent className="w-[min(400px,calc(100vw-2rem))] max-w-none gap-0 overflow-hidden rounded-[14px] border-white/10 bg-black p-0">
          <div className="px-4 py-3 pr-12">
            <DialogTitle className="text-sm font-semibold">Depoimento {videoAberto?.empresa}</DialogTitle>
            <DialogDescription className="text-xs text-neutro-300">{videoAberto?.numero} {videoAberto?.legenda}</DialogDescription>
          </div>
          {videoAberto && (
            <iframe src={`https://www.youtube-nocookie.com/embed/${videoAberto.video}?autoplay=1&rel=0&playsinline=1`} title={`Depoimento ${videoAberto.empresa}`}
              className="aspect-[9/16] max-h-[78vh] w-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// Faixa com a foto do evento, um número de prova e a chamada
export function FaixaEvento({ titulo, texto, botao, aoClicar, nota }: { titulo: string; texto?: string; botao: string; aoClicar: () => void; nota?: string; }) {
  return (
    <section className="border-y border-white/10 bg-card">
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-10 sm:px-6 md:grid-cols-[1fr_1.1fr] md:gap-10 lg:py-12">
        <img src="/landing/evento.webp" width={1278} height={795} loading="lazy" decoding="async"
          alt="Equipe da Wise Makers com dezenas de profissionais de vendas de clientes num encontro presencial"
          className="h-auto w-full rounded-[14px] border border-white/10" />
        <div>
          <p className="text-[22px] font-semibold leading-snug">{titulo}</p>
          {texto && <p className="mt-2 text-neutro-300">{texto}</p>}
          <Button size="lg" onClick={aoClicar} className="mt-6 h-12 px-6 text-base">{botao}</Button>
          {nota && <p className="mt-2 text-xs text-neutro-300">{nota}</p>}
        </div>
      </div>
    </section>
  );
}
