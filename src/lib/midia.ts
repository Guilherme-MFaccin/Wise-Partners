import { urlImagemEmpresa } from "@/lib/imagens";

// O que a empresa cola ou manda na página da Comunidade (27/12/2026): vídeo do YouTube, Shorts, Vimeo, reel do Instagram, TikTok ou arquivo.
// Cada um abre no formato dele. Antes do toque só a capa carrega, nada do player.
export type VideoLido = { onde: "YouTube" | "Vimeo" | "Instagram" | "TikTok" | "arquivo"; src: string; vertical: boolean; capas: string[] };

export function lerVideo(v: string | null | undefined): VideoLido | null {
  const t = v?.trim();
  if (!t) return null;
  const yt = t.match(/^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/i);
  if (yt) return { onde: "YouTube", src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0&playsinline=1`, vertical: /\/shorts\//i.test(t), capas: [`https://i.ytimg.com/vi/${yt[1]}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`] };
  const vm = t.match(/^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/i);
  if (vm) return { onde: "Vimeo", src: `https://player.vimeo.com/video/${vm[1]}?autoplay=1${vm[2] ? `&h=${vm[2]}` : ""}`, vertical: false, capas: [] };
  const ig = t.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]{5,})/i);
  if (ig) return { onde: "Instagram", src: `https://www.instagram.com/${ig[1].toLowerCase() === "p" ? "p" : "reel"}/${ig[2]}/embed/`, vertical: true, capas: [] };
  const tt = t.match(/^https:\/\/(?:www\.|m\.)?tiktok\.com\/@[\w.-]+\/video\/(\d{8,})/i);
  if (tt) return { onde: "TikTok", src: `https://www.tiktok.com/embed/v2/${tt[1]}`, vertical: true, capas: [] };
  if (/^[^/:]+\/[\w.-]+\.(mp4|webm|mov)$/i.test(t)) return { onde: "arquivo", src: urlImagemEmpresa(t)!, vertical: false, capas: [] };
  return null;
}

/** O endereço de um link da página: site de fora ou PDF que a empresa mandou. */
export function abrirLink(v: string | null | undefined): string | null {
  const t = v?.trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  return /^[^/:]+\/[\w.-]+\.pdf$/i.test(t) ? urlImagemEmpresa(t) : null;
}

/** Aceita "empresa.com.br" e completa com https://. Devolve null quando não parece um endereço. */
export function arrumarLink(v: string): string | null {
  const t = v.trim();
  if (/^[^/:]+\/[\w.-]+\.pdf$/i.test(t)) return t;
  const u = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  return /^https?:\/\/[^\s"<>]+\.[^\s"<>]+$/i.test(u) ? u : null;
}
