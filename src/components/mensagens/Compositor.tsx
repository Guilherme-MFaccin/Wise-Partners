import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUp, FileText, Loader2, Mic, Paperclip, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { webmParaOgg } from "@/lib/oggOpus";
import { LIMITE_ARQUIVO, tipoDoArquivo, useEnviarArquivo, useEnviarMensagem, type SituacaoRobo } from "./dados";

// Escrever, anexar e gravar (05/12/2026). O texto escrito com um arquivo escolhido vira a legenda. O áudio gravado vai como
// mensagem de voz: o Chrome grava em WebM e o portal troca para Ogg, que o WhatsApp toca como voz (o som não muda).

const ACEITA = "image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip";
const formatoGravacao = () =>
  ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/mp4"].find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";

function useGravador() {
  const [estado, setEstado] = useState<"parado" | "gravando">("parado");
  const [segundos, setSegundos] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const partes = useRef<Blob[]>([]);
  const fim = useRef<((b: Blob | null) => void) | null>(null);
  const relogio = useRef<number>();
  const parar = (manter: boolean) => {
    const r = rec.current;
    if (!r) return Promise.resolve(null);
    return new Promise<Blob | null>((ok) => {
      fim.current = manter ? ok : () => ok(null);
      r.stop();
    });
  };
  const comecar = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("Este navegador não grava áudio.");
    const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
    const tipo = formatoGravacao();
    const r = new MediaRecorder(fluxo, tipo ? { mimeType: tipo } : undefined);
    partes.current = [];
    r.ondataavailable = (e) => { if (e.data.size) partes.current.push(e.data); };
    r.onstop = () => {
      fluxo.getTracks().forEach((t) => t.stop());
      window.clearInterval(relogio.current);
      setEstado("parado");
      rec.current = null;
      fim.current?.(new Blob(partes.current, { type: r.mimeType || tipo }));
      fim.current = null;
    };
    r.start(250);
    rec.current = r;
    setSegundos(0);
    setEstado("gravando");
    const inicio = Date.now();
    relogio.current = window.setInterval(() => {
      const s = Math.floor((Date.now() - inicio) / 1000);
      setSegundos(s);
      if (s >= 300 && r.state === "recording") r.stop(); // até 5 minutos
    }, 250);
  };
  useEffect(() => () => { if (rec.current?.state === "recording") rec.current.stop(); window.clearInterval(relogio.current); }, []);
  return { estado, segundos, comecar, parar };
}

async function prepararAudio(b: Blob, segundos: number) {
  if (/webm/.test(b.type)) {
    const ogg = webmParaOgg(await b.arrayBuffer());
    if (ogg) return { arquivo: new Blob([ogg], { type: "audio/ogg; codecs=opus" }), nome: "audio.ogg", tipo: "audio" as const, duracao: segundos };
    return { arquivo: b, nome: "audio.webm", tipo: "documento" as const, duracao: segundos };
  }
  return { arquivo: b, nome: /ogg/.test(b.type) ? "audio.ogg" : "audio.m4a", tipo: "audio" as const, duracao: segundos };
}

export function Compositor({ jid, podeEnviar, situacao, texto, setTexto, destino }: {
  jid: string; podeEnviar: boolean; situacao: SituacaoRobo; texto: string; setTexto: (t: string) => void; destino: string;
}) {
  const enviar = useEnviarMensagem();
  const enviarArquivo = useEnviarArquivo();
  const gravador = useGravador();
  const campo = useRef<HTMLTextAreaElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const [anexo, setAnexo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  useEffect(() => { setAnexo(null); }, [jid]);
  useEffect(() => {
    if (!anexo || !anexo.type.startsWith("image/")) { setPrevia(null); return; }
    const u = URL.createObjectURL(anexo);
    setPrevia(u);
    return () => URL.revokeObjectURL(u);
  }, [anexo]);
  // O campo cresce com o texto, até umas seis linhas
  useLayoutEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [texto]);
  const ocupado = enviar.isPending || enviarArquivo.isPending;

  const mandar = () => {
    const t = texto.trim();
    if (ocupado) return;
    if (anexo) {
      enviarArquivo.mutate({ jid, arquivo: anexo, nome: anexo.name, tipo: tipoDoArquivo(anexo.type), legenda: t || undefined },
        { onSuccess: () => { setAnexo(null); setTexto(""); campo.current?.focus(); } });
      return;
    }
    if (!t) return;
    enviar.mutate({ jid, texto: t }, { onSuccess: () => { setTexto(""); campo.current?.focus(); } });
  };
  const escolher = (f: File | undefined) => {
    if (!f) return;
    if (f.size > LIMITE_ARQUIVO) { toast.error("O arquivo passa de 30 MB. Mande pelo celular."); return; }
    setAnexo(f);
    campo.current?.focus();
  };
  const gravar = async () => {
    try { await gravador.comecar(); } catch (e) {
      toast.error(e instanceof Error && e.name === "NotAllowedError" ? "O navegador não liberou o microfone." : e instanceof Error ? e.message : "Não deu para gravar.");
    }
  };
  const mandarAudio = async () => {
    const s = gravador.segundos;
    const b = await gravador.parar(true);
    if (!b || !b.size) return;
    const a = await prepararAudio(b, s);
    enviarArquivo.mutate({ jid, ...a });
  };

  if (!podeEnviar) {
    return (
      <p className="border-t p-3 text-center text-sm text-muted-foreground">
        {situacao === "antigo" ? "Para responder daqui, atualize o robô do computador da Wise." : "Para responder daqui, o robô precisa estar ligado e conectado."}
      </p>
    );
  }
  if (gravador.estado === "gravando") {
    return (
      <div className="flex items-center gap-2 border-t p-3" role="group" aria-label="Gravando áudio">
        <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" onClick={() => gravador.parar(false)} aria-label="Descartar o áudio"><Trash2 /></Button>
        <span className="flex flex-1 items-center gap-2 text-sm" aria-live="polite">
          <span className="size-2.5 animate-pulse rounded-full bg-destructive motion-reduce:animate-none" aria-hidden />
          Gravando {Math.floor(gravador.segundos / 60)}:{String(gravador.segundos % 60).padStart(2, "0")}
        </span>
        <Button type="button" size="icon" className="size-10 shrink-0 rounded-full" onClick={mandarAudio} aria-label="Parar e enviar o áudio"><ArrowUp /></Button>
      </div>
    );
  }
  return (
    <div className="border-t">
      {anexo && (
        <div className="flex items-center gap-3 px-3 pt-3">
          {previa ? <img src={previa} alt="" className="size-14 shrink-0 rounded-[10px] object-cover" />
            : <span className="grid size-14 shrink-0 place-items-center rounded-[10px] bg-muted"><FileText className="size-6 text-muted-foreground" aria-hidden /></span>}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{anexo.name}</span>
            <span className="block text-xs text-muted-foreground">{(anexo.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB · o texto abaixo vai como legenda</span>
          </span>
          <Button type="button" variant="ghost" size="icon" className="shrink-0" onClick={() => setAnexo(null)} aria-label="Tirar o arquivo"><X /></Button>
        </div>
      )}
      <form className="flex items-end gap-2 p-3" onSubmit={(e) => { e.preventDefault(); mandar(); }}>
        <input ref={seletor} type="file" accept={ACEITA} className="hidden" onChange={(e) => { escolher(e.target.files?.[0]); e.target.value = ""; }} />
        <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" onClick={() => seletor.current?.click()} aria-label="Anexar arquivo"
          disabled={ocupado}><Paperclip /></Button>
        <label htmlFor="msg-texto" className="sr-only">Mensagem</label>
        <textarea id="msg-texto" ref={campo} rows={1} value={texto} maxLength={4000} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); } }}
          onPaste={(e) => { const f = [...e.clipboardData.files][0]; if (f) { e.preventDefault(); escolher(f); } }}
          placeholder={anexo ? "Legenda (opcional)" : `Mensagem para ${destino}`}
          className="min-h-10 min-w-0 flex-1 resize-none rounded-[20px] border border-input bg-background px-4 py-2 text-base leading-snug placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-[0.9375rem]" />
        {texto.trim() || anexo ? (
          <Button type="submit" size="icon" className="size-10 shrink-0 rounded-full" disabled={ocupado} aria-label="Enviar">
            {ocupado ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          </Button>
        ) : (
          <Button type="button" size="icon" variant="secondary" className="size-10 shrink-0 rounded-full" onClick={gravar} disabled={ocupado} aria-label="Gravar áudio">
            {ocupado ? <Loader2 className="animate-spin" /> : <Mic />}
          </Button>
        )}
      </form>
    </div>
  );
}
