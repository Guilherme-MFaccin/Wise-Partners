import { useRef, useState, type ReactNode } from "react";
import { ExternalLink, FileUp, ImagePlus, Images, Loader2, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TrocarImagem } from "@/components/kit/NoLugar";
import { toastErro } from "@/lib/erros";
import { urlImagemEmpresa } from "@/lib/imagens";
import { arrumarLink, lerVideo, type VideoLido } from "@/lib/midia";
import { cn } from "@/lib/utils";

// Imagem ou vídeo de uma página da Comunidade, sempre no mesmo quadro (27/12/2026). A capa é igual para tudo; ao tocar, o vídeo abre no
// formato dele: deitado no YouTube e no Vimeo, em pé no reel, no Shorts e no TikTok. Nada do player carrega antes do toque.
export type ValorMidia = { imagem?: string | null; video?: string | null; link?: string | null };

/** O YouTube abre no segundo que o link traz (t=1277s ou t=21m17s). */
function comInicio(v: VideoLido, video?: string | null): VideoLido {
  const t = v.onde === "YouTube" ? video?.match(/[?&](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?(?:&|$)/i) : null;
  const s = t ? Number(t[1] ?? 0) * 3600 + Number(t[2] ?? 0) * 60 + Number(t[3] ?? 0) : 0;
  return s ? { ...v, src: `${v.src}&start=${s}` } : v;
}

function Tocador({ v, titulo }: { v: VideoLido; titulo: string }) {
  const [empe, setEmpe] = useState(v.vertical);
  const caixa = empe ? "aspect-[9/16] h-[min(80svh,46rem)] max-w-full" : "aspect-video w-[min(calc(100vw-2rem),60rem)] max-h-[80svh]";
  if (v.onde === "arquivo") {
    return <video src={v.src} controls autoPlay playsInline onLoadedMetadata={(e) => setEmpe(e.currentTarget.videoHeight > e.currentTarget.videoWidth)} className={cn(caixa, "bg-black object-contain")} />;
  }
  return <iframe src={v.src} title={titulo} className={cn(caixa, "block bg-black")} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
}

/** O quadro com a capa. Com vídeo, o toque abre o player; com `ampliar`, a imagem abre grande. */
export function Midia({ imagem, video, titulo, ampliar, className, children }: ValorMidia & { titulo: string; ampliar?: boolean; className?: string; children?: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const v = lerVideo(video);
  const foto = urlImagemEmpresa(imagem);
  const capa = foto ? (tentativa ? null : foto) : v?.capas[tentativa] ?? null;
  const toca = !!v || (!!ampliar && !!foto);
  const fundo = (
    <>
      {capa ? <img src={capa} alt="" loading="lazy" decoding="async" onError={() => setTentativa((t) => t + 1)}
        // Sem capa grande, o YouTube devolve um quadro cinza de 120 px no lugar do erro; a capa menor vem com faixas pretas, que o corte tira
        onLoad={(e) => { if (!foto && e.currentTarget.naturalWidth <= 120) setTentativa((t) => t + 1); }} className={cn("absolute inset-0 size-full object-cover", !foto && tentativa > 0 && "scale-[1.35]")} />
        : v?.onde === "arquivo" ? <video src={`${v.src}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden className="absolute inset-0 size-full object-cover" />
          : v ? <span aria-hidden className="absolute inset-0 bg-[linear-gradient(135deg,hsl(var(--primary)/0.35),hsl(var(--muted))_75%)]" /> : null}
      {v && (
        <span aria-hidden className="absolute inset-0 grid place-items-center">
          <span className="grid size-14 place-items-center rounded-full bg-black/60 text-puro shadow-lg backdrop-blur-sm"><Play className="ml-0.5 size-6 fill-current" /></span>
        </span>
      )}
      {v && !capa && v.onde !== "arquivo" && <span className="absolute inset-x-4 bottom-4 text-center text-sm font-medium text-foreground">Vídeo no {v.onde}</span>}
    </>
  );
  return (
    <div className={cn("group/midia relative overflow-hidden bg-muted", className)}>
      {toca ? (
        <button type="button" onClick={() => setAberto(true)} aria-label={v ? `Ver o vídeo: ${titulo}` : `Ver a imagem maior: ${titulo}`}
          className="absolute inset-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring">{fundo}</button>
      ) : fundo}
      {children}
      {toca && (
        <Dialog open={aberto} onOpenChange={setAberto}>
          <DialogContent onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} className="grid w-fit max-w-[calc(100vw-1rem)] place-items-center gap-0 overflow-hidden rounded-[20px] border-0 bg-black p-0 text-puro sm:max-w-[calc(100vw-4rem)] [&>button:last-child]:bg-black/70 [&>button:last-child]:text-puro [&>button:last-child]:opacity-100">
            <DialogTitle className="sr-only">{titulo}</DialogTitle>
            <DialogDescription className="sr-only">{v ? "Vídeo" : "Imagem"}</DialogDescription>
            {v ? <Tocador v={comInicio(v, video)} titulo={titulo} /> : <img src={foto!} alt={titulo} className="max-h-[85svh] w-auto max-w-full object-contain" />}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export type EnviosMidia = { imagem: (f: File) => Promise<string>; arquivo: (f: File) => Promise<string> };

/** O botão que abre a escolha: imagem, vídeo colado ou enviado e link. `cheio` ocupa o quadro vazio. */
export function EditarMidia({ valor, campos, envios, aoSalvar, rotulo, cheio, className, pdf }: {
  valor: ValorMidia; campos: ("imagem" | "video" | "link")[]; envios: EnviosMidia; aoSalvar: (v: ValorMidia) => void; rotulo: string; cheio?: boolean; pdf?: boolean; className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [v, setV] = useState<ValorMidia>(valor);
  const [enviando, setEnviando] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const doc = useRef<HTMLInputElement>(null);
  const tem = (c: "imagem" | "video" | "link") => campos.includes(c);
  const proprio = (x?: string | null) => !!x && !/^https?:/i.test(x);
  const lido = lerVideo(v.video);
  const erroVideo = v.video?.trim() && !lido ? "Cole o link de um vídeo do YouTube, Instagram, TikTok ou Vimeo." : null;
  const link = v.link?.trim() ? arrumarLink(v.link) : null;
  const erroLink = v.link?.trim() && !link ? "Confira o endereço do link." : null;
  const nomes = campos.map((c) => ({ imagem: "imagem", video: "vídeo", link: pdf ? "link ou PDF" : "link" })[c]);
  const oQue = nomes.join(", ").replace(/, ([^,]*)$/, " e $1").replace(/^./, (c) => c.toUpperCase());
  const subir = async (f: File | undefined, campo: "video" | "link") => {
    if (!f) return;
    setEnviando(campo);
    try { const c = await envios.arquivo(f); setV((x) => ({ ...x, [campo]: c })); } catch (e) { toastErro(e); } finally { setEnviando(null); }
  };
  return (
    <>
      <button type="button" onClick={() => { setV(valor); setAberto(true); }} aria-label={`${rotulo}: ${oQue.toLowerCase()}`}
        className={cn("pressionavel z-10 inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          cheio ? "absolute inset-0 flex-col rounded-[inherit] border border-dashed border-foreground/30 bg-foreground/[0.04] p-3 text-center text-muted-foreground hover:text-foreground" : "rounded-full bg-black/65 px-4 text-puro backdrop-blur", className)}>
        {tem("imagem") || tem("video") ? <ImagePlus className="size-4" aria-hidden /> : <ExternalLink className="size-4" aria-hidden />}{cheio ? oQue : valor.imagem || valor.video || valor.link ? "Trocar" : oQue}
      </button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{oQue}</DialogTitle>
            <DialogDescription>{tem("video") ? "Com vídeo, a imagem vira a capa dele." : "Aparece neste lugar da página."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            {tem("imagem") && (
              <div>
                <p className="mb-2 text-sm font-medium">Imagem</p>
                <div className="flex items-center gap-4">
                  <div className="relative aspect-[16/10] w-40 shrink-0 overflow-hidden rounded-[14px] bg-muted">
                    {v.imagem ? <img src={urlImagemEmpresa(v.imagem)!} alt="" className="size-full object-cover" /> : <span className="grid size-full place-items-center text-muted-foreground"><Images className="size-6" aria-hidden /></span>}
                  </div>
                  <div className="flex flex-col items-start gap-2">
                    <TrocarImagem rotulo={v.imagem ? "Trocar imagem" : "Escolher imagem"} className="border border-border bg-transparent text-foreground" aoEscolher={async (f) => { const c = await envios.imagem(f); setV((x) => ({ ...x, imagem: c })); }} />
                    {v.imagem && <Button variant="ghost" size="sm" onClick={() => setV((x) => ({ ...x, imagem: null }))}><Trash2 aria-hidden />Tirar</Button>}
                  </div>
                </div>
              </div>
            )}
            {tem("video") && (
              <div>
                <Label htmlFor="midia-video" className="mb-2 block">Vídeo ou reel</Label>
                {proprio(v.video) && lido ? <p className="flex min-h-11 items-center justify-between gap-3 rounded-[12px] bg-muted px-4 text-sm">Vídeo enviado<Button variant="ghost" size="sm" onClick={() => setV((x) => ({ ...x, video: null }))}><Trash2 aria-hidden />Tirar</Button></p> : (
                  <Input id="midia-video" inputMode="url" value={v.video ?? ""} onChange={(e) => setV((x) => ({ ...x, video: e.target.value }))} placeholder="Cole o link do vídeo" aria-invalid={!!erroVideo} aria-describedby="midia-video-dica" className="h-11" />
                )}
                <p id="midia-video-dica" role={erroVideo ? "alert" : undefined} className={cn("mt-1.5 text-sm", erroVideo ? "text-destructive" : "text-muted-foreground")}>
                  {erroVideo ?? (lido && lido.onde !== "arquivo" ? `Vídeo do ${lido.onde}.${lido.capas.length || v.imagem ? "" : " Escolha uma imagem para ser a capa."}` : "YouTube, Shorts, reel do Instagram, TikTok ou Vimeo.")}
                </p>
                <input ref={arquivo} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => { subir(e.target.files?.[0], "video"); e.target.value = ""; }} />
                <Button variant="outline" className="mt-2" disabled={!!enviando} onClick={() => arquivo.current?.click()}>{enviando === "video" ? <Loader2 className="animate-spin" aria-hidden /> : <FileUp aria-hidden />}{enviando === "video" ? "Enviando" : "Enviar um arquivo de vídeo"}</Button>
              </div>
            )}
            {tem("link") && (
              <div>
                <Label htmlFor="midia-link" className="mb-2 block">Link</Label>
                {proprio(v.link) && /\.pdf$/i.test(v.link!) && v.link!.includes("/") ? <p className="flex min-h-11 items-center justify-between gap-3 rounded-[12px] bg-muted px-4 text-sm">PDF enviado<Button variant="ghost" size="sm" onClick={() => setV((x) => ({ ...x, link: null }))}><Trash2 aria-hidden />Tirar</Button></p> : (
                  <Input id="midia-link" inputMode="url" value={v.link ?? ""} onChange={(e) => setV((x) => ({ ...x, link: e.target.value }))} placeholder="suaempresa.com.br/pagina" aria-invalid={!!erroLink} aria-describedby="midia-link-dica" className="h-11" />
                )}
                <p id="midia-link-dica" role={erroLink ? "alert" : undefined} className={cn("mt-1.5 text-sm", erroLink ? "text-destructive" : "text-muted-foreground")}>{erroLink ?? "Abre em outra aba para quem visita."}</p>
                {pdf && (
                  <>
                    <input ref={doc} type="file" accept="application/pdf" className="hidden" onChange={(e) => { subir(e.target.files?.[0], "link"); e.target.value = ""; }} />
                    <Button variant="outline" className="mt-2" disabled={!!enviando} onClick={() => doc.current?.click()}>{enviando === "link" ? <Loader2 className="animate-spin" aria-hidden /> : <FileUp aria-hidden />}{enviando === "link" ? "Enviando" : "Enviar um PDF"}</Button>
                  </>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button disabled={!!enviando || !!erroVideo || !!erroLink}
              onClick={() => { aoSalvar({ ...(tem("imagem") && { imagem: v.imagem ?? null }), ...(tem("video") && { video: v.video?.trim() || null }), ...(tem("link") && { link }) }); setAberto(false); }}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
