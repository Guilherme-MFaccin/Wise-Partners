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
  // Identidade completa na página do link do cliente (18/12/2026)
  cor_fundo?: string | null;
  logo_negativo_url?: string | null;
  icone_url?: string | null;
  fonte_titulos?: string | null;
  fonte_titulos_url?: string | null;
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
const ajustar = (cor: Rgb, fundo: Rgb, alvo: number) => ajustarPara(cor, fundo, alvo, luminancia(fundo) > 0.5);
function ajustarPara(cor: Rgb, fundo: Rgb, alvo: number, escurecer: boolean): Rgb {
  const certo = contraste(cor, fundo) >= alvo && (luminancia(cor) < luminancia(fundo)) === escurecer;
  if (certo) return cor;
  const [h, s, l0] = rgbParaHsl(cor);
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

// O texto na cor do parceiro também aparece sobre selos e quadros tingidos com ela (até 15%), dentro de cartões:
// o contraste é medido nesse pior caso (26/12/2026), senão o selo ficava abaixo de 4,5:1.
const CARTAO_ESCURO: Rgb = [28, 28, 33];
const misturar = (cor: Rgb, fundo: Rgb, parte: number) => fundo.map((f, i) => Math.round(f + (cor[i] - f) * parte)) as Rgb;
function fundoTingido(cor: Rgb, fundo: Rgb) {
  const base = luminancia(fundo) > 0.5 || luminancia(fundo) > luminancia(CARTAO_ESCURO) ? fundo : CARTAO_ESCURO;
  return misturar(cor, base, 0.15);
}

function tokens(cor: Rgb, fundo: Rgb) {
  const botao = ajustar(cor, fundo, 3);
  const claro = luminancia(fundo) > 0.5;
  const alvos = [fundo, fundoTingido(cor, fundo)];
  // Pior caso: o fundo mais escuro no claro, o mais claro no escuro
  const pior = alvos.sort((a, b) => (claro ? 1 : -1) * (luminancia(a) - luminancia(b)))[0];
  const texto = ajustarPara(cor, pior, 4.6, claro);
  const sobre = contraste(botao, PRETO) >= contraste(botao, BRANCO) ? PRETO : BRANCO;
  return [
    `--primary: ${hsl(botao)};`,
    `--primary-foreground: ${hsl(sobre)};`,
    `--ring: ${hsl(botao)};`,
    `--chart-1: ${hsl(texto)};`,
    `--m-500: ${canais(cor)};`,
    `--m-600: ${canais(botao)};`,
    `--m-400: ${canais(texto)};`,
    `--m-300: ${canais(texto)};`,
    `--m-200: ${canais(texto)};`,
  ].join(" ");
}

/** Banners e quadros do menu na identidade do parceiro: o fundo é sempre escuro o bastante para o texto branco (7:1). */
function tokensDaFaixa(m: CoresDaFaixa, principal: Rgb) {
  const base = m.cor_fundo ? hexParaRgb(m.cor_fundo) : null;
  const segunda = m.cor_destaque ? hexParaRgb(m.cor_destaque) : null;
  return [
    `--faixa-fundo: ${canais(ajustar(base ?? principal, BRANCO, base ? 7 : 10))};`,
    `--faixa-brilho: ${canais(principal)};`,
    `--faixa-brilho-2: ${canais(segunda ?? principal)};`,
  ].join(" ");
}
type CoresDaFaixa = Pick<Marca, "cor_fundo" | "cor_destaque">;

export function corValida(hex: string | null | undefined): hex is string {
  return !!hex && !!hexParaRgb(hex);
}

/** Aplica (ou retira, com null) a cor do parceiro nos tokens de destaque das duas aparências. */
export function aplicarCores(cor: string | null | undefined, faixa: CoresDaFaixa = {}) {
  if (typeof document === "undefined") return;
  const atual = document.getElementById(ID_ESTILO);
  const rgb = cor ? hexParaRgb(cor) : null;
  if (!rgb) {
    atual?.remove();
    return;
  }
  const claro = tokens(rgb, hexParaRgb(FUNDO_CLARO)!);
  const escuro = tokens(rgb, hexParaRgb(FUNDO_ESCURO)!);
  const css = `:root{${claro} ${tokensDaFaixa(faixa, rgb)}} .dark{${escuro}}`;
  const el = atual ?? Object.assign(document.createElement("style"), { id: ID_ESTILO });
  if (el.textContent !== css) el.textContent = css;
  if (!atual) document.head.appendChild(el);
}

// ---------------------------------------------------------------------------
// Identidade completa (18/12/2026), só na página do link do cliente, que é sempre escura:
// - cor principal: destaque, como acima, com o contraste medido sobre o fundo de verdade
// - cor de destaque: segunda cor (--m2-500), no fundo animado e em detalhes; sem ela, repete a principal
// - cor de fundo: fundo, cartões, barras e véus ganham um tom bem escuro da cor da marca
// - fonte dos títulos: @font-face com o arquivo do parceiro e --fonte-marca, que a página aplica nos títulos
// ---------------------------------------------------------------------------
const FAMILIA_MARCA = "Fonte da marca";
const PILHA_TITULOS = 'ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, system-ui, "Segoe UI", Roboto, sans-serif';

const hslDe = (h: number, s: number, l: number) => `${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(0)}%`;

function fundoDaMarca(cor: Rgb) {
  const [h, s] = rgbParaHsl(cor);
  const sat = Math.min(s, 72);
  const tom = (l: number, sx = sat) => hslParaRgb(h, sx, l);
  const fundo = tom(12);
  const css = [
    `--background: ${hslDe(h, sat, 12)};`,
    `--card: ${hslDe(h, Math.min(sat, 55), 16)};`,
    `--popover: ${hslDe(h, Math.min(sat, 50), 19)};`,
    `--secondary: ${hslDe(h, Math.min(sat, 40), 23)};`,
    `--muted: ${hslDe(h, Math.min(sat, 40), 20)};`,
    `--accent: ${hslDe(h, Math.min(sat, 40), 23)};`,
    `--n-900: ${canais(fundo)};`,
    `--n-800: ${canais(tom(16, Math.min(sat, 55)))};`,
    `--n-700: ${canais(tom(24, Math.min(sat, 40)))};`,
    `--material-barra: ${canais(fundo)} / 0.74;`,
  ].join(" ");
  return { fundo, css };
}

const urlSegura = (u: string | null | undefined) => !!u && (u.startsWith("/") || /^https:\/\//.test(u)) && !/["'()\\\s]/.test(u);

/** Monta o CSS da identidade do parceiro (exportado para os testes). */
export function cssIdentidade(m: Marca | null | undefined): string {
  if (!m) return "";
  const principal = m.cor_principal ? hexParaRgb(m.cor_principal) : null;
  const destaque = m.cor_destaque ? hexParaRgb(m.cor_destaque) : null;
  const base = m.cor_fundo ? hexParaRgb(m.cor_fundo) : null;
  const partes: string[] = [];
  const escuro = base ? fundoDaMarca(base) : null;
  const fundoEscuro = escuro?.fundo ?? hexParaRgb(FUNDO_ESCURO)!;
  const dark: string[] = [];
  if (escuro) dark.push(escuro.css);
  if (principal) dark.push(tokens(principal, fundoEscuro));
  const segunda = destaque ?? principal;
  if (segunda) dark.push(`--m2-500: ${canais(ajustar(segunda, fundoEscuro, 3))};`);
  if (principal) partes.push(`:root{${tokens(principal, hexParaRgb(FUNDO_CLARO)!)}}`);
  if (dark.length) partes.push(`.dark{${dark.join(" ")}}`);
  if (m.fonte_titulos && urlSegura(m.fonte_titulos_url) && /^[A-Za-z0-9 ]{1,40}$/.test(m.fonte_titulos)) {
    partes.push(`@font-face{font-family:"${FAMILIA_MARCA}";src:url("${m.fonte_titulos_url}") format("woff2");font-weight:100 900;font-display:swap}`);
    partes.push(`:root{--fonte-marca:"${FAMILIA_MARCA}", ${PILHA_TITULOS}}`);
  }
  return partes.join(" ");
}

/** Os mesmos tokens da página do link (sempre escura), para vestir só um pedaço da tela: a prévia da página em Indicar. */
export function estiloDaMarca(m: Marca | null | undefined): Record<string, string> {
  const dark = /\.dark\{([^}]*)\}/.exec(cssIdentidade(m))?.[1] ?? "";
  return Object.fromEntries(dark.split(";").map((d) => d.split(":").map((x) => x.trim())).filter((d) => d.length === 2 && d[0].startsWith("--")));
}

/** Aplica a identidade do parceiro enquanto o componente está na tela e devolve o padrão da Wise ao sair. */
export function useIdentidadeDaMarca(m: Marca | null | undefined) {
  const css = cssIdentidade(m);
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!css) return;
    const el = document.getElementById(ID_ESTILO) ?? Object.assign(document.createElement("style"), { id: ID_ESTILO });
    el.textContent = css;
    if (!el.isConnected) document.head.appendChild(el);
    return () => el.remove();
  }, [css]);
}

/** Troca o ícone da aba pelo do parceiro enquanto a página do link dele está aberta e devolve o da Wise ao sair. */
export function useIconeDaMarca(url: string | null | undefined) {
  useEffect(() => {
    if (typeof document === "undefined" || !urlSegura(url)) return;
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]'));
    const antes = links.map((l) => l.href);
    links.forEach((l) => { l.href = url!; });
    return () => links.forEach((l, i) => { l.href = antes[i]; });
  }, [url]);
}

/** Aplica a cor enquanto o componente está na tela e devolve o padrão ao sair. */
export function useCoresDaMarca(cor: string | null | undefined, { cor_fundo, cor_destaque }: CoresDaFaixa = {}) {
  useEffect(() => {
    aplicarCores(cor, { cor_fundo, cor_destaque });
    return () => aplicarCores(null);
  }, [cor, cor_fundo, cor_destaque]);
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
