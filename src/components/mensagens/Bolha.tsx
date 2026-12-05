import { useEffect, useRef, useState } from "react";
import { AlertCircle, Clock, Download, FileText, ImageOff, Loader2, Mic, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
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
function useEndereco(caminho: string | null, assinado: string | null | undefined) {
  const [local, setLocal] = useState<string | null>(null);
  const [erro, setErro] = useState(false);
  const tentou = useRef(false);
  const baixar = () => {
    if (!caminho || tentou.current) return;
    tentou.current = true;
    baixarArquivo(caminho).then(setLocal, () => setErro(true));
  };
  useEffect(() => { if (assinado === null) baixar(); }, [assinado]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (local) URL.revokeObjectURL(local); }, [local]);
  return { url: local ?? assinado ?? undefined, erro, aoFalhar: () => (local ? setErro(true) : baixar()) };
}

function Arquivo({ m, url: assinado, mim }: { m: Mensagem; url: string | null | undefined; mim: boolean }) {
  const { url, erro, aoFalhar } = useEndereco(m.midia_estado === "ok" ? m.midia_caminho : null, assinado);
  const aviso = (icone: React.ReactNode, texto: string) => (
    <span className={cn("flex items-center gap-2 text-sm", mim ? "text-primary-foreground/80" : "text-muted-foreground")}>{icone}{texto}</span>
  );
  if (m.midia_estado === "grande") return aviso(<Paperclip className="size-4" aria-hidden />, `Arquivo grande (${tamanho(m.midia_tamanho)}), só no celular`);
  if (m.midia_estado === "falhou") return aviso(<ImageOff className="size-4" aria-hidden />, "Não deu para trazer o arquivo. Veja no celular.");
  if (erro) return aviso(<ImageOff className="size-4" aria-hidden />, "O arquivo não abriu agora. Tente de novo em instantes.");
  if (m.midia_estado !== "ok" || !url) {
    if (!m.midia_estado) return null; // mensagem antiga, de antes de o portal guardar arquivos
    return aviso(<Loader2 className="size-4 animate-spin" aria-hidden />, "Trazendo o arquivo");
  }
  if (m.tipo === "imagem") {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[12px]">
        <img src={url} alt={legenda(m) || "Imagem"} loading="lazy" onError={aoFalhar} className="max-h-80 w-full min-w-40 bg-muted object-cover" />
      </a>
    );
  }
  if (m.tipo === "figurinha") return <img src={url} alt="Figurinha" loading="lazy" onError={aoFalhar} className="size-32 object-contain" />;
  if (m.tipo === "video") return <video src={url} controls preload="metadata" onError={aoFalhar} className="max-h-80 w-full min-w-48 rounded-[12px] bg-black" aria-label="Vídeo" />;
  if (m.tipo === "audio") {
    return (
      <span className="flex min-w-56 items-center gap-2">
        <Mic className={cn("size-4 shrink-0", mim ? "text-primary-foreground/80" : "text-muted-foreground")} aria-hidden />
        <audio src={url} controls preload="metadata" onError={aoFalhar} className="h-10 w-full min-w-0" aria-label={`Áudio ${duracao(m.midia_duracao)}`.trim()} />
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" download={m.midia_nome ?? undefined}
      className={cn("flex min-w-48 items-center gap-3 rounded-[12px] p-2.5 transition-colors", mim ? "bg-primary-foreground/10 hover:bg-primary-foreground/15" : "bg-background/60 hover:bg-background")}>
      <FileText className="size-8 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{m.midia_nome ?? "Documento"}</span>
        <span className={cn("block text-xs", mim ? "text-primary-foreground/70" : "text-muted-foreground")}>{[tamanho(m.midia_tamanho), "abrir"].filter(Boolean).join(" · ")}</span>
      </span>
      <Download className="size-4 shrink-0" aria-hidden />
    </a>
  );
}

export type Item = { tipo: "mensagem"; m: Mensagem } | { tipo: "envio"; e: Envio };

export function Bolha({ item, nomes, url, grupo, aoReenviar }: {
  item: Item; nomes: Map<string, string> | undefined; url: string | null | undefined; grupo: boolean; aoReenviar: (texto: string) => void;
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
      {temArquivo && <Arquivo m={m} url={url} mim={m.de_mim} />}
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
