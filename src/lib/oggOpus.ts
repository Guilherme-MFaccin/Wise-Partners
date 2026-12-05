// Áudio gravado no navegador vira mensagem de voz do WhatsApp (05/12/2026).
// O Chrome grava em WebM com Opus; o WhatsApp só toca como mensagem de voz o Ogg com Opus. O som não muda: este arquivo só
// tira os pacotes Opus de dentro do WebM e os coloca num Ogg. Devolve null se o arquivo não for WebM com Opus.

const ID = { segmento: 0x18538067, cluster: 0x1f43b675, grupoBloco: 0xa0, faixas: 0x1654ae6b, faixa: 0xae, audio: 0xe1,
  canais: 0x9f, codec: 0x86, privado: 0x63a2, blocoSimples: 0xa3, bloco: 0xa1 };
const CONTEINERES = new Set([ID.segmento, ID.cluster, ID.grupoBloco, ID.faixas, ID.faixa, ID.audio]);

function lerVint(b: Uint8Array, i: number, manterMarca: boolean): { valor: number; tamanho: number; desconhecido: boolean } | null {
  const primeiro = b[i];
  if (primeiro === undefined || primeiro === 0) return null;
  let tamanho = 1;
  while (tamanho <= 8 && !(primeiro & (0x80 >> (tamanho - 1)))) tamanho++;
  if (tamanho > 8 || i + tamanho > b.length) return null;
  let valor = manterMarca ? primeiro : primeiro & (0xff >> tamanho);
  let todosUm = valor === (0xff >> tamanho);
  for (let k = 1; k < tamanho; k++) {
    valor = valor * 256 + b[i + k];
    if (b[i + k] !== 0xff) todosUm = false;
  }
  return { valor, tamanho, desconhecido: !manterMarca && todosUm };
}

// Duração de um pacote Opus em amostras a 48 kHz, pelo primeiro byte (RFC 6716, seção 3.1)
export function amostrasOpus(p: Uint8Array): number {
  if (!p.length) return 0;
  const config = p[0] >> 3;
  const ms = config < 12 ? [10, 20, 40, 60][config % 4] : config < 16 ? [10, 20][config % 2] : [2.5, 5, 10, 20][config % 4];
  const c = p[0] & 3;
  const quadros = c === 0 ? 1 : c < 3 ? 2 : (p[1] ?? 0) & 0x3f;
  return Math.round(quadros * ms * 48);
}

function lerWebm(b: Uint8Array): { cabecalho: Uint8Array | null; canais: number; pacotes: Uint8Array[]; opus: boolean } {
  const pacotes: Uint8Array[] = [];
  let cabecalho: Uint8Array | null = null;
  let canais = 1;
  let opus = false;
  let i = 0;
  while (i < b.length) {
    const id = lerVint(b, i, true);
    if (!id) break;
    const tam = lerVint(b, i + id.tamanho, false);
    if (!tam) break;
    const dados = i + id.tamanho + tam.tamanho;
    if (CONTEINERES.has(id.valor)) { i = dados; continue; } // entra no contêiner
    if (tam.desconhecido) break;
    const fim = Math.min(dados + tam.valor, b.length);
    if (id.valor === ID.codec) opus = new TextDecoder().decode(b.subarray(dados, fim)) === "A_OPUS";
    else if (id.valor === ID.privado) cabecalho = b.slice(dados, fim);
    else if (id.valor === ID.canais) canais = b[dados] || 1;
    else if (id.valor === ID.blocoSimples || id.valor === ID.bloco) {
      const faixa = lerVint(b, dados, false);
      if (faixa) {
        const inicio = dados + faixa.tamanho + 3; // faixa, tempo (2 bytes), opções (1 byte)
        const lacing = (b[dados + faixa.tamanho + 2] >> 1) & 3;
        if (lacing === 0 && inicio < fim) pacotes.push(b.slice(inicio, fim));
      }
    }
    i = fim;
  }
  return { cabecalho, canais, pacotes, opus };
}

const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let r = n << 24;
    for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    t[n] = r >>> 0;
  }
  return t;
})();
function crcOgg(b: Uint8Array) {
  let crc = 0;
  for (let i = 0; i < b.length; i++) crc = ((crc << 8) ^ TABELA_CRC[((crc >>> 24) ^ b[i]) & 0xff]) >>> 0;
  return crc;
}

function pagina(pacotes: Uint8Array[], granulo: number, serie: number, seq: number, tipo: number): Uint8Array {
  const segmentos: number[] = [];
  for (const p of pacotes) {
    let resto = p.length;
    while (resto >= 255) { segmentos.push(255); resto -= 255; }
    segmentos.push(resto);
  }
  const corpo = pacotes.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(27 + segmentos.length + corpo);
  const v = new DataView(out.buffer);
  out.set([0x4f, 0x67, 0x67, 0x53], 0); // "OggS"
  out[5] = tipo;
  v.setUint32(6, granulo % 0x100000000, true);
  v.setUint32(10, Math.floor(granulo / 0x100000000), true);
  v.setUint32(14, serie, true);
  v.setUint32(18, seq, true);
  out[26] = segmentos.length;
  out.set(segmentos, 27);
  let o = 27 + segmentos.length;
  for (const p of pacotes) { out.set(p, o); o += p.length; }
  v.setUint32(22, crcOgg(out), true);
  return out;
}

function cabecalhoOpus(canais: number): Uint8Array {
  const h = new Uint8Array(19);
  h.set(new TextEncoder().encode("OpusHead"), 0);
  const v = new DataView(h.buffer);
  h[8] = 1; h[9] = canais;
  v.setUint16(10, 312, true); v.setUint32(12, 48000, true);
  return h;
}

export function webmParaOgg(entrada: ArrayBuffer | Uint8Array): Uint8Array | null {
  const b = entrada instanceof Uint8Array ? entrada : new Uint8Array(entrada);
  const { cabecalho, canais, pacotes, opus } = lerWebm(b);
  if (!opus || !pacotes.length) return null;
  const head = cabecalho && new TextDecoder().decode(cabecalho.subarray(0, 8)) === "OpusHead" ? cabecalho : cabecalhoOpus(canais);
  const fornecedor = new TextEncoder().encode("Wise Partners");
  const tags = new Uint8Array(8 + 4 + fornecedor.length + 4);
  tags.set(new TextEncoder().encode("OpusTags"), 0);
  new DataView(tags.buffer).setUint32(8, fornecedor.length, true);
  tags.set(fornecedor, 12);
  const serie = (Math.random() * 0xffffffff) >>> 0;
  const paginas: Uint8Array[] = [pagina([head], 0, serie, 0, 0x02), pagina([tags], 0, serie, 1, 0)];
  let granulo = 0;
  let seq = 2;
  for (let i = 0; i < pacotes.length; i += 50) {
    const lote = pacotes.slice(i, i + 50);
    granulo += lote.reduce((s, p) => s + amostrasOpus(p), 0);
    paginas.push(pagina(lote, granulo, serie, seq++, i + 50 >= pacotes.length ? 0x04 : 0));
  }
  const total = paginas.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of paginas) { out.set(p, o); o += p.length; }
  return out;
}
