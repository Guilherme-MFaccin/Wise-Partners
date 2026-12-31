import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { toastErro } from "@/lib/erros";
import { semTravessao } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Edição no lugar (27/12/2026): o texto e a imagem são trocados onde aparecem, com a mesma cara de quem visita. O texto salva quando a
// pessoa sai dele. Sem `editar`, mostra só o conteúdo.
const MARCA = "rounded-[10px] outline-dashed outline-1 outline-offset-4 outline-foreground/30 transition-[outline-color,background-color] duration-100 hover:bg-foreground/[0.05] hover:outline-foreground/60 focus-visible:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";

export function TextoNoLugar({ valor, editar, aoSalvar, max, rotulo, exemplo, linhas, className, discreto }: {
  valor: string | null | undefined; editar?: boolean; aoSalvar?: (v: string) => void; max: number; rotulo: string; exemplo?: string; linhas?: boolean; className?: string; /** Dentro de um campo já desenhado: a linha tracejada só aparece ao passar o mouse */ discreto?: boolean;
}) {
  const [v, setV] = useState(valor ?? "");
  const [foco, setFoco] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEffect(() => { if (!foco) setV(valor ?? ""); }, [valor, foco]);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const medir = () => { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; };
    medir();
    // A largura muda com o aparelho e com o menu aberto ou recolhido
    let largura = el.clientWidth;
    const o = new ResizeObserver(() => { if (el.clientWidth !== largura) { largura = el.clientWidth; medir(); } });
    o.observe(el);
    return () => o.disconnect();
  }, [v, editar]);
  if (!editar) return valor ? <span className={cn("block whitespace-pre-line break-words", className)}>{valor}</span> : null;
  return (
    <span className={cn("relative block", className)}>
      <textarea ref={area} rows={1} value={v} maxLength={max} aria-label={rotulo} aria-describedby={foco ? id : undefined} placeholder={exemplo ?? rotulo}
        onFocus={() => setFoco(true)}
        onChange={(e) => setV(linhas ? e.target.value : e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => { if (e.key === "Enter" && !linhas) { e.preventDefault(); e.currentTarget.blur(); } if (e.key === "Escape") { setV(valor ?? ""); e.stopPropagation(); } }}
        onBlur={() => { setFoco(false); const t = semTravessao(v.trim()); setV(t); if (t !== (valor ?? "")) aoSalvar?.(t); }}
        className={cn("block w-full resize-none overflow-hidden bg-transparent p-0 text-inherit placeholder:text-current placeholder:opacity-60 [font:inherit] [letter-spacing:inherit] [text-align:inherit]", MARCA, discreto && "outline-transparent")} />
      {foco && <span id={id} className="absolute -bottom-6 right-0 z-10 rounded-full bg-popover px-2 py-0.5 text-xs font-normal tabular-nums tracking-normal text-popover-foreground shadow-sm">{v.length} de {max}</span>}
    </span>
  );
}

/** Botão que abre o seletor de arquivo. Fica por cima da imagem ou no lugar dela. */
export function TrocarImagem({ rotulo, aoEscolher, cheio, className }: { rotulo: string; aoEscolher: (f: File) => Promise<unknown>; cheio?: boolean; className?: string }) {
  const [enviando, setEnviando] = useState(false);
  return (
    <label className={cn("pressionavel inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
      cheio ? "size-full flex-col rounded-[inherit] border border-dashed border-foreground/30 bg-foreground/[0.04] p-3 text-center text-muted-foreground" : "rounded-full bg-black/65 px-4 text-puro backdrop-blur", className)}>
      {enviando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}{enviando ? "Enviando" : rotulo}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" disabled={enviando}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setEnviando(true);
          try { await aoEscolher(f); } catch (erro) { toastErro(erro); } finally { setEnviando(false); }
        }} />
    </label>
  );
}
