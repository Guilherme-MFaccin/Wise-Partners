import { useEffect, useRef, useState } from "react";
import { AlertCircle, Clock, Download, FileText, ImageOff, Loader2, Mic, Paperclip, Play, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { ehOgg, linkBaixar, nomeArquivo, oggParaWav, tocaOgg } from "./audio";
import { baixarArquivo, type Envio, type Mensagem } from "./dados";

// Uma mensagem da conversa (05/12/2026): texto, emoji, imagem, figurinha, vídeo, áudio e documento. O arquivo fica guardado no
// portal; enquanto o robô ainda não mandou, aparece "baixando". Arquivo grande demais fica só no celular.

export const hora = (d: string) => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const tamanho = (b: number | null) => (!b ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`);
const duracao = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "");

// O texto guardado começa com "[imagem]" etc.; com o arquivo na tela, sobra só a legenda
function legenda(m: Pick<Mensagem, "tipo" | "texto" | "midia_nome">) {
  if (m.tipo === "texto") return m.texto;
  let t = m.texto.replace(/^\[(imagem|vídeo|áudio|figurinha|documento)\]\s*/i, "");
  if (m.tipo === "documento" && m.midia_nome && t.startsWith(m.midia_nome)) t = t.slice(m.midia_nome.length).replace(/^:\s*/, "");
  return t.trim();
}
// Só emoji (até três): aparece grande, sem balão
const soEmoji = (t: string) => t.length <= 12 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s)+$/u.test(t) && /\p{Extended_Pictographic}/u.test(t);

// O endereço do arquivo: o link assinado e, se o navegador não conseguir abrir (ou não houver link), o arquivo baixado
// direto com a sessão de quem está vendo. undefined: os links ainda estão chegando; null: não há link assinado.
// erro "rede": não deu para baixar agora; "formato": baixou, mas este navegador não abre o arquivo.
function useEndereco(caminho: string | null, assinado: string | null | undefined) {
  const [local, setLocal] = useState<string | null>(null);
  const [erro, setErro] = useState<"rede" | "formato" | null>(null);
  const tentou = useRef(false);
  const baixar = () => {
    if (!caminho || tentou.current) return;
    tentou.current = true;
    baixarArquivo(caminho).then(setLocal, () => setErro("rede"));
  };
  useEffect(() => { if (assinado === null) baixar(); }, [assinado]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (local) URL.revokeObjectURL(local); }, [local]);
  return { url: local ?? assinado ?? undefined, erro, aoFalhar: () => (local ? setErro("formato") : baixar()) };
}

// O que o navegador mostra numa aba nova; o resto, baixa com o nome do arquivo
const abreNoNavegador = (mime: string | null) => /^(application\/pdf|image\/|text\/plain|video\/|audio\/)/i.test(mime ?? "");

function Baixar({ url, m, mim }: { url: string; m: Mensagem; mim: boolean }) {
  const nome = nomeArquivo(m);
  return (
    <a href={linkBaixar(url, nome)} download={nome}
      className={cn("relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors after:absolute after:-inset-2.5",
        mim ? "text-primary-foreground/85 hover:bg-primary-foreground/10" : "text-muted-foreground hover:bg-background/60 hover:text-foreground")}>
      <Download className="size-3.5" aria-hidden /> Baixar
    </a>
  );
}

// Áudio: o navegador toca direto quando consegue. A mensagem de voz do WhatsApp (Ogg com Opus) que o navegador não toca,
// como no Safari, é convertida aqui mesmo quando a pessoa toca em Ouvir.
function Audio({ m, url, caminho, mim, aoFalhar }: { m: Mensagem; url: string; caminho: string; mim: boolean; aoFalhar: () => void }) {
  const ogg = ehOgg(m.midia_mime);
  const [converter, setConverter] = useState(() => ogg && !tocaOgg());
  const [estado, setEstado] = useState<"parado" | "preparando" | "pronto" | "erro">("parado");
  const [convertido, setConvertido] = useState<string | null>(null);
  const tocador = useRef<HTMLAudioElement>(null);
  useEffect(() => () => { if (convertido) URL.revokeObjectURL(convertido); }, [convertido]);
  const tom = mim ? "text-primary-foreground/80" : "text-muted-foreground";
  const rotulo = `Áudio ${duracao(m.midia_duracao)}`.trim();

  const preparar = async () => {
    setEstado("preparando");
    try {
      let dados: ArrayBuffer;
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(String(r.status));
        dados = await r.arrayBuffer();
      } catch {
        const local = await baixarArquivo(caminho);
        try { dados = await (await fetch(local)).arrayBuffer(); } finally { URL.revokeObjectURL(local); }
      }
      setConvertido(URL.createObjectURL(await oggParaWav(dados)));
      setEstado("pronto");
    } catch {
      setEstado("erro");
    }
  };

  if (!converter || convertido) {
    return (
      <span className="flex min-w-56 items-center gap-2">
        <Mic className={cn("size-4 shrink-0", tom)} aria-hidden />
        <audio ref={tocador} src={convertido ?? url} controls preload="metadata" className="h-10 w-full min-w-0" aria-label={rotulo}
          onLoadedData={() => { if (convertido) tocador.current?.play().catch(() => undefined); }}
          onError={() => (convertido ? setEstado("erro") : ogg ? setConverter(true) : aoFalhar())} />
      </span>
    );
  }
  if (estado === "erro") {
    return (
      <span className="flex flex-col items-start gap-1">
        <span className={cn("flex items-center gap-2 text-sm", tom)}><Mic className="size-4" aria-hidden />Não deu para tocar este áudio aqui.</span>
        <Baixar url={url} m={m} mim={mim} />
      </span>
    );
  }
  const preparando = estado === "preparando";
  return (
    <button type="button" onClick={preparar} disabled={preparando} aria-busy={preparando}
      className={cn("flex min-h-11 min-w-56 items-center gap-3 rounded-full py-1 pl-1 pr-4 text-left text-sm font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:active:scale-100",
        mim ? "hover:bg-primary-foreground/10" : "hover:bg-background/60")}>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", mim ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")}>
        {preparando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Play className="size-4 translate-x-px fill-current" aria-hidden />}
      </span>
      <span className="min-w-0">
        <span className="block">{preparando ? "Preparando o áudio" : "Ouvir"}</span>
        {m.midia_duracao ? <span className={cn("block text-xs font-normal tabular-nums", tom)}>{duracao(m.midia_duracao)}</span> : null}
      </span>
    </button>
  );
}

function Arquivo({ m, url: assinado, mim, aoTrazerArquivo }: {
  m: Mensagem; url: string | null | undefined; mim: boolean; aoTrazerArquivo?: (id: string) => Promise<unknown>;
}) {
  const caminho = m.midia_estado === "ok" ? m.midia_caminho : null;
  const { url, erro, aoFalhar } = useEndereco(caminho, assinado);
  const [pedido, setPedido] = useState<"nao" | "pedindo" | "pedido">("nao");
  const tom = mim ? "text-primary-foreground/80" : "text-muted-foreground";
  const aviso = (icone: React.ReactNode, texto: string) => (
    <span className={cn("flex items-center gap-2 text-sm", tom)}>{icone}{texto}</span>
  );
  if (m.midia_estado === "grande") return aviso(<Paperclip className="size-4" aria-hidden />, `Arquivo grande (${tamanho(m.midia_tamanho)}), só no celular`);
  if (m.midia_estado === "falhou") {
    if (pedido === "pedido") return aviso(<Clock className="size-4" aria-hidden />, "Pedido ao celular. O arquivo chega em alguns minutos.");
    return (
      <span className="flex flex-col items-start gap-1">
        {aviso(<ImageOff className="size-4" aria-hidden />, "O robô não conseguiu trazer este arquivo.")}
        {aoTrazerArquivo && (
          <button type="button" disabled={pedido === "pedindo"}
            onClick={() => { setPedido("pedindo"); aoTrazerArquivo(m.id).then(() => setPedido("pedido"), () => setPedido("nao")); }}
            className={cn("relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors after:absolute after:-inset-2.5",
              mim ? "hover:bg-primary-foreground/10" : "text-foreground hover:bg-background/60")}>
            {pedido === "pedindo" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RotateCw className="size-3.5" aria-hidden />} Tentar de novo
          </button>
        )}
      </span>
    );
  }
  if (erro === "rede") return aviso(<ImageOff className="size-4" aria-hidden />, "O arquivo não abriu agora. Tente de novo em instantes.");
  if (m.midia_estado !== "ok" || !url || !caminho) {
    if (!m.midia_estado) return null; // mensagem antiga, de antes de o portal guardar arquivos
    return aviso(<Loader2 className="size-4 animate-spin" aria-hidden />, "Trazendo o arquivo");
  }
  if (erro === "formato") {
    return (
      <span className="flex flex-col items-start gap-1">
        {aviso(<ImageOff className="size-4" aria-hidden />, "Este navegador não abre o arquivo. Baixe para ver.")}
        <Baixar url={url} m={m} mim={mim} />
      </span>
    );
  }
  if (m.tipo === "imagem") {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[12px]">
        <img src={url} alt={legenda(m) || "Imagem"} loading="lazy" onError={aoFalhar} className="max-h-80 w-full min-w-40 bg-muted object-cover" />
      </a>
    );
  }
  if (m.tipo === "figurinha") return <img src={url} alt="Figurinha" loading="lazy" onError={aoFalhar} className="size-32 object-contain" />;
  if (m.tipo === "video") {
    return (
      <span className="flex flex-col items-end gap-1">
        <video src={url} controls playsInline preload="metadata" onError={aoFalhar} className="max-h-80 w-full min-w-48 rounded-[12px] bg-black" aria-label="Vídeo" />
        <Baixar url={url} m={m} mim={mim} />
      </span>
    );
  }
  if (m.tipo === "audio") {
    return (
      <span className="flex flex-col items-end gap-0.5">
        <Audio key={url} m={m} url={url} caminho={caminho} mim={mim} aoFalhar={aoFalhar} />
        <Baixar url={url} m={m} mim={mim} />
      </span>
    );
  }
  const abre = abreNoNavegador(m.midia_mime);
  const nome = nomeArquivo(m);
  return (
    <a href={abre ? url : linkBaixar(url, nome)} target={abre ? "_blank" : undefined} rel="noreferrer" download={abre ? undefined : nome}
      className={cn("flex w-max min-w-48 max-w-full items-center gap-3 rounded-[12px] p-2.5 transition-colors", mim ? "bg-primary-foreground/10 hover:bg-primary-foreground/15" : "bg-background/60 hover:bg-background")}>
      <FileText className="size-8 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{m.midia_nome ?? "Documento"}</span>
        <span className={cn("block text-xs", mim ? "text-primary-foreground/70" : "text-muted-foreground")}>{[tamanho(m.midia_tamanho), abre ? "abrir" : "baixar"].filter(Boolean).join(" · ")}</span>
      </span>
      <Download className="size-4 shrink-0" aria-hidden />
    </a>
  );
}

export type Item = { tipo: "mensagem"; m: Mensagem } | { tipo: "envio"; e: Envio };

export function Bolha({ item, nomes, url, grupo, aoReenviar, aoTrazerArquivo }: {
  item: Item; nomes: Map<string, string> | undefined; url: string | null | undefined; grupo: boolean; aoReenviar: (texto: string) => void;
  aoTrazerArquivo?: (id: string) => Promise<unknown>;
}) {
  if (item.tipo === "envio") {
    const e = item.e;
    const erro = e.estado === "erro";
    const arquivo = e.dados?.midia as { tipo: string; nome: string } | undefined;
    return (
      <div className="flex flex-col items-end">
        <div className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-[6px] px-3.5 py-2 text-[0.9375rem] leading-snug sm:max-w-[70%]",
          erro ? "border border-destructive/50 bg-destructive/10" : "bg-primary/60 text-primary-foreground")}>
          {arquivo && <span className="flex items-center gap-2 font-medium">{arquivo.tipo === "audio" ? <Mic className="size-4" aria-hidden /> : <Paperclip className="size-4" aria-hidden />}{arquivo.tipo === "audio" ? "Áudio" : arquivo.nome}</span>}
          {e.texto}
        </div>
        <span className={cn("mt-1 flex items-center gap-1 text-[0.6875rem]", erro ? "text-destructive" : "text-muted-foreground")}>
          {erro ? (
            <>
              <AlertCircle className="size-3" aria-hidden /> Não saiu: {e.erro}.
              {!arquivo && <button type="button" className="font-semibold underline underline-offset-2" onClick={() => aoReenviar(e.texto ?? "")}>Tentar de novo</button>}
            </>
          ) : e.estado === "feito" ? <>Enviada, chegando aqui</>
            : <><Clock className="size-3" aria-hidden /> {e.estado === "enviando" ? "Enviando" : "Na fila"}</>}
        </span>
      </div>
    );
  }
  const m = item.m;
  const texto = legenda(m);
  const temArquivo = m.tipo !== "texto" && m.tipo !== "outro" && !!m.midia_estado;
  const grande = !temArquivo && soEmoji(texto);
  const semBalao = grande || (m.tipo === "figurinha" && m.midia_estado === "ok");
  const corpo = (
    <>
      {temArquivo && <Arquivo m={m} url={url} mim={m.de_mim} aoTrazerArquivo={aoTrazerArquivo} />}
      {(texto || !temArquivo) && (
        <p className={cn("whitespace-pre-wrap break-words leading-snug", grande ? "text-4xl" : "text-[0.9375rem]", temArquivo && "mt-1.5",
          !temArquivo && m.tipo !== "texto" && "italic", !temArquivo && m.tipo !== "texto" && !m.de_mim && "text-muted-foreground")}>
          {texto || m.texto}
        </p>
      )}
    </>
  );
  if (m.de_mim) {
    const quem = m.enviada_por ? `${nomes?.get(m.enviada_por) ?? "alguém do time"} pelo portal` : "Você, pelo WhatsApp";
    return (
      <div className="flex flex-col items-end">
        <div className={cn("max-w-[85%] sm:max-w-[70%]", !semBalao && "rounded-[18px] rounded-br-[6px] bg-primary px-3.5 py-2 text-primary-foreground", temArquivo && !semBalao && "p-1.5 pb-2")}>
          <div className={cn(temArquivo && !semBalao && "[&>p]:px-2")}>{corpo}</div>
        </div>
        <span className="mt-1 text-[0.6875rem] text-muted-foreground">{quem} · {hora(m.enviada_em)}</span>
      </div>
    );
  }
  const autor = m.autor ?? (m.autor_numero ? `+${m.autor_numero}` : "Alguém");
  return (
    <div className="flex flex-col items-start">
      <div className={cn("max-w-[85%] sm:max-w-[70%]", !semBalao && "rounded-[18px] rounded-bl-[6px] bg-muted px-3.5 py-2", temArquivo && !semBalao && "p-1.5 pb-2")}>
        {grupo && <p className={cn("text-xs font-semibold text-menta-200", temArquivo && !semBalao && "px-2 pb-1 pt-0.5")}>{autor}</p>}
        <div className={cn(temArquivo && !semBalao && "[&>p]:px-2")}>{corpo}</div>
      </div>
      <span className="mt-1 text-[0.6875rem] text-muted-foreground">{hora(m.enviada_em)}</span>
    </div>
  );
}
