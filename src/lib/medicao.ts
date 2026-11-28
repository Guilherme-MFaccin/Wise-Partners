// Medição própria das páginas públicas (28/11/2026): acessos, tempo na página e cliques no botão de cadastro.
// Um registro por sessão e página (o banco reaproveita a visita por 30 minutos). Sem cookie: a sessão vive no sessionStorage.
// O tempo conta só com a aba visível; o envio final usa fetch com keepalive para sobreviver ao fechamento da aba.

import { useCallback, useEffect, useRef } from "react";
import { CABECALHOS, capturarOrigem } from "@/lib/landing";

const BASE = `${import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321"}/rest/v1/rpc`;
const INTERVALO_MS = 15_000;

function sessao(): string {
  try {
    const salva = sessionStorage.getItem("wp_sessao");
    if (salva && /^[A-Za-z0-9_-]{8,64}$/.test(salva)) return salva;
    const nova = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
    sessionStorage.setItem("wp_sessao", nova);
    return nova;
  } catch {
    return `s${Date.now()}`;
  }
}

async function rpc(nome: string, corpo: unknown, keepalive = false) {
  const r = await fetch(`${BASE}/${nome}`, {
    method: "POST",
    headers: { ...CABECALHOS, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
    keepalive,
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json().catch(() => null);
}

// Registra a visita ao abrir a página e devolve a função que conta um clique no botão de cadastro.
// Falhas são silenciosas: a página nunca deixa de funcionar por causa da medição.
export function useMedicaoPagina(pagina: string | null) {
  const estado = useRef({ id: null as string | null, sessao: "", segundos: 0, cliques: 0, desde: 0, enviado: "" });

  const enviar = useCallback((final = false) => {
    const e = estado.current;
    if (!e.id) return;
    if (e.desde) {
      e.segundos += (Date.now() - e.desde) / 1000;
      e.desde = document.visibilityState === "visible" && !final ? Date.now() : 0;
    }
    const segundos = Math.min(3600, Math.round(e.segundos));
    const chave = `${segundos}:${e.cliques}`;
    if (chave === e.enviado) return;
    e.enviado = chave;
    rpc("atualizar_visita", { p_id: e.id, p_sessao: e.sessao, p_segundos: segundos, p_cliques: e.cliques }, final).catch(() => {});
  }, []);

  useEffect(() => {
    if (!pagina) return;
    const e = estado.current;
    e.sessao = sessao();
    e.desde = document.visibilityState === "visible" ? Date.now() : 0;
    let vivo = true;
    rpc("registrar_visita", { p_pagina: pagina, p_sessao: e.sessao, p_origem: capturarOrigem() })
      .then((id) => { if (vivo && typeof id === "string") e.id = id; })
      .catch(() => {});

    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "visible") { if (!e.desde) e.desde = Date.now(); }
      else enviar(true);
    };
    const aoSair = () => enviar(true);
    const relogio = window.setInterval(() => enviar(false), INTERVALO_MS);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("pagehide", aoSair);
    return () => {
      vivo = false;
      window.clearInterval(relogio);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("pagehide", aoSair);
      enviar(true);
    };
  }, [pagina, enviar]);

  return useCallback(() => {
    estado.current.cliques = Math.min(50, estado.current.cliques + 1);
    enviar(false);
  }, [enviar]);
}
