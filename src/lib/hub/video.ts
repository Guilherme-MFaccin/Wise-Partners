// A posição de um vídeo embutido (31/12/2026, migração 112): de onde ele abre, o que o player conta de volta e o tempo escrito.
// YouTube e Vimeo avisam o segundo em que estão. Google Drive e Loom abrem no minuto pedido, mas não avisam onde a pessoa parou: ali ela anota.
// Instagram são cortes curtos, sempre do começo.
export type OrigemVideo = "youtube" | "vimeo" | "drive" | "loom" | "outro";

export function origemDoVideo(embed: string): OrigemVideo {
  const h = (() => { try { return new URL(embed).hostname; } catch { return ""; } })();
  if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) return "youtube";
  if (h === "player.vimeo.com") return "vimeo";
  if (h === "drive.google.com") return "drive";
  if (/(^|\.)loom\.com$/.test(h)) return "loom";
  return "outro";
}

/** O player que não conta a posição, mas abre no minuto pedido */
export const anotaNaMao = (o: OrigemVideo) => o === "drive" || o === "loom";

/** O endereço do player já no segundo em que a pessoa parou */
export function comInicio(embed: string, segundos: number, site = ""): string {
  const s = Math.max(0, Math.floor(segundos));
  const origem = origemDoVideo(embed);
  if (origem === "outro") return embed;
  const u = new URL(embed);
  if (origem === "youtube") {
    u.searchParams.set("enablejsapi", "1");
    u.searchParams.set("rel", "0");
    u.searchParams.set("playsinline", "1");
    if (site) u.searchParams.set("origin", site);
    if (s) u.searchParams.set("start", String(s));
  } else if (origem === "vimeo") {
    if (s) u.hash = `t=${s}s`;
  } else if (s) u.searchParams.set("t", String(s));
  return u.toString();
}

// "tempo" é o YouTube contando só o segundo, sem repetir se está tocando
export type AvisoDoPlayer = { tipo: "pronto" } | { tipo: "tocando" | "pausa" | "fim" | "tempo"; segundos: number | null; duracao: number | null };

const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/** Traduz a mensagem do YouTube ou do Vimeo. `null` quando ela não fala da posição. */
export function lerAviso(origem: OrigemVideo, bruto: unknown): AvisoDoPlayer | null {
  let m: any = bruto;
  if (typeof bruto === "string") { try { m = JSON.parse(bruto); } catch { return null; } }
  if (!m || typeof m !== "object") return null;
  if (origem === "vimeo") {
    if (m.event === "ready") return { tipo: "pronto" };
    const p = { segundos: numero(m.data?.seconds), duracao: numero(m.data?.duration) };
    if (m.event === "playProgress" || m.event === "timeupdate") return { tipo: "tocando", ...p };
    if (m.event === "pause") return { tipo: "pausa", ...p };
    if (m.event === "finish" || m.event === "ended") return { tipo: "fim", ...p };
    return null;
  }
  if (origem === "youtube") {
    if (m.event === "onReady") return { tipo: "pronto" };
    if ((m.event !== "infoDelivery" && m.event !== "initialDelivery") || !m.info) return null;
    const p = { segundos: numero(m.info.currentTime), duracao: numero(m.info.duration) || null };
    const e = m.info.playerState;
    if (e === 1) return { tipo: "tocando", ...p };
    if (e === 2) return { tipo: "pausa", ...p };
    if (e === 0) return { tipo: "fim", ...p };
    if (e === undefined) return { tipo: "tempo", ...p };
  }
  return null;
}

/** 750 vira "12:30"; 3850 vira "1:04:10" */
export function tempoEscrito(segundos: number) {
  const s = Math.max(0, Math.floor(segundos));
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  const dois = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${dois(m)}:${dois(r)}` : `${m}:${dois(r)}`;
}

/** "12:30" vira 750; "1:04:10" vira 3850; "12" são 12 minutos. `null` quando não dá para entender. */
export function lerTempo(texto: string): number | null {
  const p = texto.trim().split(":");
  if (!p.length || p.length > 3 || p.some((x) => !/^\d{1,3}$/.test(x)) || p.slice(1).some((x) => Number(x) > 59)) return null;
  const n = p.map(Number);
  const s = n.length === 1 ? n[0] * 60 : n.length === 2 ? n[0] * 60 + n[1] : n[0] * 3600 + n[1] * 60 + n[2];
  return s <= 86_400 ? s : null;
}

/** Visto até o fim: concluído, ou faltando só os créditos */
export const videoVisto = (p?: { concluido_em?: string | null; segundos?: number | null; duracao_seg?: number | null } | null) =>
  !!p?.concluido_em || (!!p?.segundos && !!p.duracao_seg && p.segundos >= p.duracao_seg * 0.97);

/** De onde o vídeo abre: do segundo em que parou, ou do começo se já foi visto até o fim */
export const inicioDoVideo = (p?: { segundos?: number | null; duracao_seg?: number | null } | null) =>
  !p?.segundos || (p.duracao_seg && p.segundos >= p.duracao_seg * 0.97) ? 0 : p.segundos;
