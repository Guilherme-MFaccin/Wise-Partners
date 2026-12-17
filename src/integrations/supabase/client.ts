import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_PUBLISHABLE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string;

// Ver como (26/11/2026): a aba aberta pelo administrador ou pelo gerente guarda a sessão da conta visualizada só nela
// (sessionStorage, com chave própria), sem tocar na sessão de quem abriu, que fica no localStorage.
function lerModoVerComo() {
  try {
    return window.location.pathname.startsWith("/ver-como") || sessionStorage.getItem("wp_ver_como") !== null;
  } catch {
    return false;
  }
}
export const MODO_VER_COMO = typeof window !== "undefined" && lerModoVerComo();

// Manter conectado (17/12/2026): por padrão o portal não reabre sozinho. A sessão fica no localStorage (as abas abertas
// compartilham o acesso), mas só vale enquanto houver uma aba do portal aberta. Quando uma aba nova abre sem outra viva
// (navegador fechado e aberto de novo, link vindo do WhatsApp), a sessão guardada é apagada e a pessoa vê o login, com
// o e-mail e a senha preenchidos pelo navegador se ela salvou. Só reabre direto quem marcou "Manter conectado".
export const CHAVE_LEMBRAR = "wp_lembrar";
const MARCA_ABA = "wp_aba_viva";
const CANAL = "wp-sessao";

export function definirManterConectado(manter: boolean) {
  try {
    if (manter) localStorage.setItem(CHAVE_LEMBRAR, "1");
    else localStorage.removeItem(CHAVE_LEMBRAR);
    sessionStorage.setItem(MARCA_ABA, "1");
  } catch { /* navegador sem armazenamento: segue sem lembrar */ }
}

function outraAbaViva(): Promise<boolean> {
  if (typeof BroadcastChannel === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    const canal = new BroadcastChannel(CANAL);
    const fim = (viva: boolean) => { clearTimeout(t); canal.close(); resolve(viva); };
    const t = setTimeout(() => fim(false), 350);
    canal.onmessage = (e) => { if (e.data === "viva") fim(true); };
    canal.postMessage("quem-esta-aberta");
  });
}

async function prepararSessaoDaAba() {
  try {
    if (localStorage.getItem(CHAVE_LEMBRAR) === "1" || sessionStorage.getItem(MARCA_ABA)) return;
    if (!(await outraAbaViva())) {
      // Só o token da sessão; o verificador do link de nova senha fica, para o link do e-mail funcionar
      Object.keys(localStorage).filter((k) => /^sb-.*-auth-token(-user)?$/.test(k)).forEach((k) => localStorage.removeItem(k));
    }
  } catch { /* sem armazenamento */ } finally {
    try { sessionStorage.setItem(MARCA_ABA, "1"); } catch { /* idem */ }
  }
}

// A própria aba só responde depois de decidir a sua sessão; antes disso ela é quem pergunta
let abaDecidida = false;
const sessaoPronta = typeof window === "undefined" || MODO_VER_COMO
  ? Promise.resolve()
  : prepararSessaoDaAba().then(() => { abaDecidida = true; });
if (typeof window !== "undefined" && !MODO_VER_COMO && typeof BroadcastChannel !== "undefined") {
  const resposta = new BroadcastChannel(CANAL);
  resposta.onmessage = (e) => { if (e.data === "quem-esta-aberta" && abaDecidida) resposta.postMessage("viva"); };
}

const armazenamento = {
  getItem: async (k: string) => { await sessaoPronta; return localStorage.getItem(k); },
  setItem: (k: string, v: string) => localStorage.setItem(k, v),
  removeItem: (k: string) => localStorage.removeItem(k),
};

// Cliente sem tipos gerados: as regras de acesso estão na RLS do banco, não na interface.
export const supabase = createClient<any>(SUPABASE_URL ?? "http://localhost:54321", SUPABASE_PUBLISHABLE_KEY ?? "anon", {
  auth: {
    storage: MODO_VER_COMO ? sessionStorage : armazenamento, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce",
    ...(MODO_VER_COMO ? { storageKey: "wp-ver-como-auth" } : {}),
  },
});
