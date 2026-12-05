// Áudio do WhatsApp (05/12/2026). A mensagem de voz vem em Ogg com Opus, que o Safari (Mac e iPhone) nem sempre toca. Quando o
// navegador não toca, o portal converte para WAV aqui mesmo, no navegador, só quando a pessoa toca em Ouvir. O conversor é
// carregado só nessa hora.

let suporta: boolean | null = null;
export function tocaOgg() {
  if (suporta == null) {
    try { suporta = typeof document !== "undefined" && document.createElement("audio").canPlayType("audio/ogg; codecs=opus") !== ""; }
    catch { suporta = false; }
  }
  return suporta;
}
export const ehOgg = (mime: string | null | undefined) => /ogg|opus/i.test(mime ?? "");

// PCM em ponto flutuante para WAV de 16 bits
export function wav(canais: Float32Array[], amostras: number, taxa: number): Blob {
  const n = Math.max(1, canais.length);
  const bytes = amostras * n * 2;
  const b = new DataView(new ArrayBuffer(44 + bytes));
  const texto = (o: number, t: string) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
  texto(0, "RIFF"); b.setUint32(4, 36 + bytes, true); texto(8, "WAVE");
  texto(12, "fmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, n, true);
  b.setUint32(24, taxa, true); b.setUint32(28, taxa * n * 2, true); b.setUint16(32, n * 2, true); b.setUint16(34, 16, true);
  texto(36, "data"); b.setUint32(40, bytes, true);
  let o = 44;
  for (let i = 0; i < amostras; i++) {
    for (let c = 0; c < n; c++) {
      const v = Math.max(-1, Math.min(1, canais[c]?.[i] ?? 0));
      b.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([b.buffer], { type: "audio/wav" });
}

// Metade da taxa (48 kHz para 24 kHz, média de cada par): voz continua clara e o arquivo fica com a metade do tamanho
function metade(c: Float32Array, n: number) {
  const r = new Float32Array(Math.floor(n / 2));
  for (let i = 0; i < r.length; i++) r[i] = (c[2 * i] + c[2 * i + 1]) / 2;
  return r;
}

export async function oggParaWav(dados: ArrayBuffer): Promise<Blob> {
  const { OggOpusDecoder } = await import("ogg-opus-decoder");
  const decodificador = new OggOpusDecoder();
  await decodificador.ready;
  try {
    const r = await decodificador.decodeFile(new Uint8Array(dados));
    if (!r.samplesDecoded) throw new Error("Áudio vazio.");
    const canais = r.channelData.map((c) => metade(c, r.samplesDecoded));
    return wav(canais, canais[0].length, r.sampleRate / 2);
  } finally {
    decodificador.free();
  }
}

// Link para baixar com o nome do arquivo: no link assinado, o servidor manda baixar; no endereço local (blob), vale o atributo download
export function linkBaixar(url: string, nome: string) {
  if (url.startsWith("blob:")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}download=${encodeURIComponent(nome)}`;
}
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/3gpp": "3gp", "video/quicktime": "mov",
  "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "application/pdf": "pdf",
};
export function nomeArquivo(m: { midia_nome: string | null; midia_mime: string | null; tipo: string; enviada_em: string }) {
  if (m.midia_nome) return m.midia_nome;
  const ext = EXT[(m.midia_mime ?? "").split(";")[0].trim()] ?? "bin";
  return `whatsapp-${m.tipo}-${m.enviada_em.slice(0, 10)}.${ext}`;
}
