// Páginas públicas (parceiros e cliente do parceiro): chamada às funções públicas, origem do anúncio (UTM) e medição (pixel do Meta e GA4).
// O conteúdo editável, os valores de referência e os cases chegam pelas funções; o padrão fica em src/lib/paginas.ts.
// Os IDs de medição vêm da configuração do portal; nada é carregado enquanto o administrador não os preencher.

import type { Conteudo, Icp, ResumoCases, Valores } from "@/lib/paginas";
import type { Marca } from "@/lib/marca";
import type { Formulario } from "@/lib/hub/formulario";

export const URL_CADASTRO = `${import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321"}/functions/v1/cadastro-parceiro`;
const CHAVE = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? "anon") as string;
export const CABECALHOS = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}` };

// Comunidade Wise Partners (/comunidade e /comunidade/cadastro)
export const URL_COMUNIDADE = `${import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321"}/functions/v1/cadastro-comunidade`;
export type EmpresaGrupo = { id: string; codigo: string; nome: string; site: string | null; descricao: string | null };
export type ResumoComunidade = {
  ofertas: number; empresas_ofertando: number; membros: number; categorias: string[];
  // 17/12/2026: empresas por área e as marcas que autorizaram aparecer na página (migração 77)
  areas?: { area: string; empresas: number }[];
  marcas?: { nome: string; logo: string; area: string }[];
  // 18/12/2026: todas as empresas visíveis com categoria e todas as categorias de cada área, com a contagem (migração 78)
  empresas?: { nome: string; logo: string | null; area: string; categoria: string }[];
  categorias_area?: { area: string; categoria: string; empresas: number }[];
};
export type ConfigComunidade = {
  publicada: boolean; video_url: string | null; video_formato?: FormatoVideo;
  termo_uso_versao?: string; privacidade_versao?: string | null; termo_parceiro_versao?: string | null;
  empresas_grupo?: EmpresaGrupo[]; categorias?: { id: string; nome: string; grupo?: "comercial" | "institucional" }[];
  resumo?: ResumoComunidade | null;
} & DadosPagina;

export async function carregarComunidade(): Promise<ConfigComunidade> {
  const r = await fetch(URL_COMUNIDADE, { headers: CABECALHOS });
  if (!r.ok) throw new Error("Não foi possível carregar a página agora.");
  return r.json();
}

export type FormatoVideo = "auto" | "horizontal" | "vertical" | "quadrado";

// Parte comum das duas páginas: conteúdo salvo no portal, valores de referência, perfil da reunião e cases.
// Campos opcionais: enquanto a função publicada for a anterior, a página usa os padrões do código.
export type DadosPagina = {
  conteudo?: Conteudo | null;
  valores?: Valores | null;
  icp?: Icp | null;
  cases?: ResumoCases | null;
};

export type ConfigLanding = {
  publicada: boolean;
  video_url: string | null;
  video_formato?: FormatoVideo;
  modo_cadastro?: "fila";
  pixel_meta_id: string | null;
  ga4_id: string | null;
  termo_versao: string;
  categorias: { id: string; nome: string; grupo?: "comercial" | "institucional" }[];
  // Entrada única (26/11/2026): empresas do grupo e números do catálogo, para qualquer empresa
  empresas_grupo?: EmpresaGrupo[];
  resumo?: ResumoComunidade | null;
  termo_uso_versao?: string | null;
} & DadosPagina;

export type TextoLegal = { titulo: string; versao: string; texto: string; contato?: string };

export async function carregarConfig(): Promise<ConfigLanding> {
  const r = await fetch(URL_CADASTRO, { headers: CABECALHOS });
  if (!r.ok) throw new Error("Não foi possível carregar a página agora.");
  return r.json();
}

export async function carregarTexto(qual: "termo" | "privacidade" | "uso"): Promise<TextoLegal> {
  const r = await fetch(qual === "uso" ? `${URL_COMUNIDADE}?texto=uso` : `${URL_CADASTRO}?texto=${qual}`, { headers: CABECALHOS });
  if (!r.ok) throw new Error("Não foi possível carregar o texto agora.");
  return r.json();
}

const CHAVES_ORIGEM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"] as const;
export type Origem = Partial<Record<(typeof CHAVES_ORIGEM)[number] | "referencia", string>>;

// Guarda a origem da primeira visita da sessão: quem navega pela página e volta ao topo não perde a UTM.
export function capturarOrigem(): Origem {
  let salva: Origem = {};
  try {
    salva = JSON.parse(sessionStorage.getItem("wp_origem") ?? "{}");
  } catch {
    salva = {};
  }
  const p = new URLSearchParams(window.location.search);
  const nova: Origem = {};
  for (const k of CHAVES_ORIGEM) {
    const v = p.get(k);
    if (v) nova[k] = v.slice(0, 300);
  }
  if (document.referrer && !document.referrer.startsWith(window.location.origin)) nova.referencia = document.referrer.slice(0, 300);
  const origem = Object.keys(nova).length ? nova : salva;
  try {
    sessionStorage.setItem("wp_origem", JSON.stringify(origem));
  } catch {
    // sem armazenamento: segue só com a URL atual
  }
  return origem;
}

function cookie(nome: string) {
  return document.cookie.split("; ").find((c) => c.startsWith(`${nome}=`))?.split("=")[1] ?? "";
}

// Identificadores do Meta para casar o evento do navegador com o do servidor
export function idsMeta(origem: Origem) {
  const fbc = cookie("_fbc") || (origem.fbclid ? `fb.1.${Date.now()}.${origem.fbclid}` : "");
  return { fbc, fbp: cookie("_fbp") };
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

// Carrega o pixel do Meta e o GA4 só quando há ID configurado, uma vez por página, com prioridade baixa.
// Na página de parceiros, só depois de "Aceitar" no aviso de cookies (17/12/2026).
export function iniciarMedicao(cfg: Pick<ConfigLanding, "pixel_meta_id" | "ga4_id">) {
  if (cfg.pixel_meta_id && !window.fbq) {
    const fbq: any = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    window.fbq = fbq;
    window._fbq = fbq;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://connect.facebook.net/en_US/fbevents.js";
    s.setAttribute("fetchpriority", "low");
    document.head.appendChild(s);
    window.fbq("init", cfg.pixel_meta_id);
    window.fbq("track", "PageView");
  }
  if (cfg.ga4_id && !window.gtag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function (...args: unknown[]) {
      window.dataLayer!.push(args);
    };
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${cfg.ga4_id}`;
    s.setAttribute("fetchpriority", "low");
    document.head.appendChild(s);
    window.gtag("js", new Date());
    window.gtag("config", cfg.ga4_id);
  }
}

export function registrarCadastro(eventId: string) {
  window.fbq?.("track", "CompleteRegistration", {}, { eventID: eventId });
  window.gtag?.("event", "sign_up", { method: "landing_parceiros" });
}

export function somenteDigitos(v: string) {
  return v.replace(/\D/g, "");
}

// CNPJ com os dígitos verificadores certos
export function cnpjValido(v: string) {
  const c = somenteDigitos(v);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dv = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = base.split("").reduce((t, d, i) => t + Number(d) * pesos[i], 0);
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(c.slice(0, 12));
  const d2 = dv(c.slice(0, 12) + d1);
  return c.endsWith(`${d1}${d2}`);
}

export function mascaraCnpj(v: string) {
  const d = somenteDigitos(v).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

export function mascaraTelefone(v: string) {
  const d = somenteDigitos(v).slice(0, 11);
  if (d.length <= 10) return d.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  return d.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}

// Vídeo do YouTube, do Vimeo ou arquivo direto
export function fonteVideo(url: string | null): { tipo: "iframe" | "arquivo"; src: string; vertical?: boolean; youtube?: string } | null {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return { tipo: "iframe", src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0`, vertical: /youtube\.com\/shorts\//.test(url), youtube: yt[1] };
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return { tipo: "iframe", src: `https://player.vimeo.com/video/${vm[1]}` };
  if (/^https:\/\//.test(url)) return { tipo: "arquivo", src: url };
  return null;
}

// ---------------------------------------------------------------------------
// Página do cliente do parceiro (/c/:codigo)
// ---------------------------------------------------------------------------
export const URL_CLIENTE = `${import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321"}/functions/v1/cliente-parceiro`;

export type PaginaCliente = {
  publicada: boolean;
  // O link só atribui o cadastro ao parceiro; a página não mostra nome nem logo dele
  link_valido?: boolean;
  /** Só a função anterior devolvia; a página não usa. */
  parceiro?: unknown;
  video_url: string | null;
  video_formato?: FormatoVideo;
  pixel_meta_id: string | null;
  ga4_id: string | null;
  privacidade_versao: string | null;
  /** Marca do parceiro que mandou o link (white label, desde 11/12/2026). */
  marca?: Marca | null;
  /** Link de agenda para quem está acima de R$ 300 mil (sem ele, a Wise chama no WhatsApp). */
  agenda_url?: string | null;
} & DadosPagina;

export type RespostaCadastroCliente = {
  id: string; chave: string; icp: boolean; caminho?: "lead" | "solo";
  /** E-mail que já tinha cadastro: o link de retomada foi para o e-mail e o WhatsApp mascarados abaixo. */
  existente?: boolean; email?: string | null; whatsapp?: string | null;
};

/** Sessão da visita (uma por aba), para contar visitas sem cookie e sem dado pessoal. */
export function sessaoVisita() {
  try {
    let s = sessionStorage.getItem("wise_sessao");
    if (!s) { s = crypto.randomUUID().replace(/-/g, ""); sessionStorage.setItem("wise_sessao", s); }
    return s;
  } catch { return ""; }
}

// Formulário guiado de quem está fora do perfil da reunião (/c/:codigo/plano)
export type FormularioCarregado = {
  empresa: string; nome: string; email: string; segmento: string;
  formulario: Formulario; passo: number; concluido: boolean; conta: boolean; marca: Marca | null;
};
export type ContaCriada = { ok: true; conta: "criada" | "confirmar" | "existente"; email: string };

export const carregarFormulario = (id: string, chave: string) =>
  enviarCliente<FormularioCarregado>({ acao: "formulario_carregar", id, chave });
export const salvarFormulario = (id: string, chave: string, passo: number, dados: Partial<Formulario>) =>
  enviarCliente<{ ok: true }>({ acao: "formulario_salvar", id, chave, passo, dados });
export const concluirFormulario = (id: string, chave: string, senha: string) =>
  enviarCliente<ContaCriada>({ acao: "concluir", id, chave, senha });
// O passo Acesso confere o e-mail (18/12/2026): "nova" cria a conta, "cliente" (cliente de parceiro com conta) entra com a
// senha e recebe o diagnóstico na conta, "outra" (qualquer outra conta do portal) precisa de outro e-mail
export type SituacaoEmail = { situacao: "nova" | "cliente" | "outra"; email: string };
export const verificarEmailFormulario = (id: string, chave: string) =>
  enviarCliente<SituacaoEmail>({ acao: "verificar_email", id, chave });
export const trocarEmailFormulario = (id: string, chave: string, email: string) =>
  enviarCliente<SituacaoEmail>({ acao: "trocar_email", id, chave, email });

export async function carregarPaginaCliente(codigo: string): Promise<PaginaCliente> {
  const r = await fetch(`${URL_CLIENTE}?codigo=${encodeURIComponent(codigo)}&sessao=${sessaoVisita()}`, { headers: CABECALHOS });
  if (!r.ok) throw new Error("Não foi possível carregar a página agora.");
  return r.json();
}

export async function enviarCliente<T>(corpo: Record<string, unknown>): Promise<T> {
  const r = await fetch(URL_CLIENTE, { method: "POST", headers: { ...CABECALHOS, "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.erro ?? "Não foi possível enviar agora. Tente de novo.");
  return d as T;
}

export function registrarLead(icp: boolean) {
  window.fbq?.("track", "Lead", { content_category: icp ? "icp" : "autodiagnostico" });
  window.gtag?.("event", "generate_lead", { method: "landing_cliente", icp });
}

export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
