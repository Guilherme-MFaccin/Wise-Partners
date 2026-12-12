import { useEffect } from "react";

// White label (11/12/2026): a cor do parceiro entra no lugar do menta nos tokens de destaque (--primary, --ring e a
// família menta usada em texto), com o contraste garantido em cada aparência: no claro a cor escurece até ter 4,5:1
// sobre o fundo; no escuro clareia até ter 4,5:1. Os botões usam a cor original quando ela já tem 3:1 sobre o fundo.
// Quem chega pelo link do parceiro guarda a marca neste navegador para o login e o formulário mostrarem a mesma cara.

export type Marca = {
  nome: string;
  logo_url: string | null;
  banner_url?: string | null;
  cor_principal: string | null;
  cor_destaque?: string | null;
};

const CHAVE = "wp-marca";
const ID_ESTILO = "marca-parceiro";
const FUNDO_CLARO = "#f5f5f7";
const FUNDO_ESCURO = "#101012";

type Rgb = [number, number, number];

function hexParaRgb(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminancia([r, g, b]: Rgb) {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function contraste(a: Rgb, b: Rgb) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function rgbParaHsl([r, g, b]: Rgb): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s * 100, l * 100];
}

function hslParaRgb(h: number, s: number, l: number): Rgb {
  const S = s / 100;
  const L = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

// Escurece (fundo claro) ou clareia (fundo escuro) só a luminosidade até chegar ao contraste pedido
function ajustar(cor: Rgb, fundo: Rgb, alvo: number): Rgb {
  if (contraste(cor, fundo) >= alvo) return cor;
  const [h, s, l0] = rgbParaHsl(cor);
  const escurecer = luminancia(fundo) > 0.5;
  for (let l = l0; l >= 0 && l <= 100; l += escurecer ? -1 : 1) {
    const c = hslParaRgb(h, s, l);
    if (contraste(c, fundo) >= alvo) return c;
  }
  return escurecer ? [0, 0, 0] : [255, 255, 255];
}

const hsl = (c: Rgb) => {
  const [h, s, l] = rgbParaHsl(c);
  return `${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(0)}%`;
};
const canais = (c: Rgb) => c.join(" ");
const PRETO: Rgb = [17, 17, 19];
const BRANCO: Rgb = [255, 255, 255];

function tokens(cor: Rgb, fundo: Rgb) {
  const botao = ajustar(cor, fundo, 3);
  const texto = ajustar(cor, fundo, 4.5);
  const sobre = contraste(botao, PRETO) >= contraste(botao, BRANCO) ? PRETO : BRANCO;
  return [
    `--primary: ${hsl(botao)};`,
    `--primary-foreground: ${hsl(sobre)};`,
    `--ring: ${hsl(botao)};`,
    `--m-500: ${canais(cor)};`,
    `--m-600: ${canais(botao)};`,
    `--m-400: ${canais(texto)};`,
    `--m-300: ${canais(texto)};`,
    `--m-200: ${canais(texto)};`,
  ].join(" ");
}

export function corValida(hex: string | null | undefined): hex is string {
  return !!hex && !!hexParaRgb(hex);
}

/** Aplica (ou retira, com null) a cor do parceiro nos tokens de destaque das duas aparências. */
export function aplicarCores(cor: string | null | undefined) {
  if (typeof document === "undefined") return;
  const atual = document.getElementById(ID_ESTILO);
  const rgb = cor ? hexParaRgb(cor) : null;
  if (!rgb) {
    atual?.remove();
    return;
  }
  const claro = tokens(rgb, hexParaRgb(FUNDO_CLARO)!);
  const escuro = tokens(rgb, hexParaRgb(FUNDO_ESCURO)!);
  const css = `:root{${claro}} .dark{${escuro}}`;
  const el = atual ?? Object.assign(document.createElement("style"), { id: ID_ESTILO });
  if (el.textContent !== css) el.textContent = css;
  if (!atual) document.head.appendChild(el);
}

/** Aplica a cor enquanto o componente está na tela e devolve o padrão ao sair. */
export function useCoresDaMarca(cor: string | null | undefined) {
  useEffect(() => {
    aplicarCores(cor);
    return () => aplicarCores(null);
  }, [cor]);
}

export function guardarMarca(m: Marca | null) {
  try {
    if (m) localStorage.setItem(CHAVE, JSON.stringify({ nome: m.nome, logo_url: m.logo_url, cor_principal: m.cor_principal }));
  } catch {
    // Sem armazenamento: o login fica com a marca da Wise
  }
}

export function marcaGuardada(): Marca | null {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    return v && typeof v.nome === "string" ? (v as Marca) : null;
  } catch {
    return null;
  }
}
