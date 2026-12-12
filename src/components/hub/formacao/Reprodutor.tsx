import { ExternalLink, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { embedVideo } from "./dados";

// Vídeo do conteúdo: YouTube, Vimeo e Loom tocam aqui mesmo; outros links abrem em nova aba.
// Vídeo em retrato (insights curtos) fica estreito e centralizado.
export function Reprodutor({ link, titulo, retrato }: { link: string; titulo: string; retrato?: boolean }) {
  const embed = embedVideo(link);
  if (!embed) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-[14px] border border-white/10 bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <PlayCircle className="h-6 w-6 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-sm">O vídeo desta aula abre na plataforma em que está hospedado.</p>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <a href={link} target="_blank" rel="noreferrer noopener"><ExternalLink aria-hidden /> Assistir em nova aba</a>
        </Button>
      </div>
    );
  }
  return (
    <div className={cn("overflow-hidden rounded-[14px] bg-muted", retrato ? "mx-auto aspect-[9/16] w-full max-w-[22rem]" : "aspect-video w-full max-w-4xl")}>
      <iframe src={embed} title={`Vídeo: ${titulo}`} className="h-full w-full" loading="lazy"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    </div>
  );
}
