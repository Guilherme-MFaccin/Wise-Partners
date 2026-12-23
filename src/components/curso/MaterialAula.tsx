import { useQuery } from "@tanstack/react-query";
import { ExternalLink, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import type { Modulo } from "@/components/capacitacao-parceiro/dados";

// O conteúdo de uma aula que não é vídeo do YouTube: texto, PDF, vídeo enviado para o portal ou de outro site.
// Vídeos e PDFs enviados ficam no bucket privado "trilhas" e abrem por link temporário de 1 hora
function useLinkTemporario(caminho: string | null) {
  return useQuery({
    enabled: !!caminho,
    queryKey: ["trilha-link", caminho],
    staleTime: 50 * 60_000,
    gcTime: 55 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("trilhas").createSignedUrl(caminho!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

function embedVideo(link: string): string | null {
  try {
    const u = new URL(link);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtube.com" || host === "m.youtube.com") {
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube-nocookie.com/embed/${v}?rel=0`;
      const m = u.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/);
      if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0`;
    }
    if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0`;
    if (host === "vimeo.com") {
      const m = u.pathname.match(/^\/(\d+)/);
      if (m) return `https://player.vimeo.com/video/${m[1]}`;
    }
    if (host === "player.vimeo.com" || host === "youtube-nocookie.com") return link;
  } catch {
    return null;
  }
  return null;
}

export function MaterialAula({ m }: { m: Modulo }) {
  const arquivo = m.tipo === "video_arquivo" || m.tipo === "pdf" ? m.caminho : null;
  const linkQ = useLinkTemporario(arquivo);
  if (m.tipo === "texto") {
    return m.texto ? <div className="whitespace-pre-line text-sm leading-relaxed">{m.texto}</div>
      : <p className="text-sm text-muted-foreground">Conteúdo em preparação.</p>;
  }
  if (m.tipo === "video_link") {
    if (!m.link) return <p className="text-sm text-muted-foreground">Vídeo em preparação.</p>;
    const embed = embedVideo(m.link);
    return (
      <div className="space-y-2">
        {embed && (
          <div className="aspect-video overflow-hidden rounded-[10px] bg-black">
            <iframe src={embed} title={m.titulo} className="h-full w-full" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
          </div>
        )}
        <a href={m.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-menta-400 hover:underline">
          <ExternalLink className="h-4 w-4" /> Abrir o vídeo em outra aba
        </a>
        {m.texto && <div className="whitespace-pre-line text-sm leading-relaxed">{m.texto}</div>}
      </div>
    );
  }
  if (!m.caminho) return <p className="text-sm text-muted-foreground">Arquivo em preparação.</p>;
  if (linkQ.isLoading) return <Carregando texto="Preparando o arquivo..." />;
  if (linkQ.error || !linkQ.data) return <ErroCarga erro={linkQ.error ?? "Arquivo indisponível."} />;
  return (
    <div className="space-y-2">
      {m.tipo === "video_arquivo" ? (
        <video src={linkQ.data} controls controlsList="nodownload" preload="metadata" className="aspect-video w-full rounded-[10px] bg-black" />
      ) : (
        <Button asChild variant="outline">
          <a href={linkQ.data} target="_blank" rel="noreferrer"><FileText /> Abrir o PDF</a>
        </Button>
      )}
      {m.texto && <div className="whitespace-pre-line text-sm leading-relaxed">{m.texto}</div>}
      <p className="text-xs text-muted-foreground">O link do arquivo vale por 1 hora. Se expirar, recarregue a página.</p>
    </div>
  );
}
