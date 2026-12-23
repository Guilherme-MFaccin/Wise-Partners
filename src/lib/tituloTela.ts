import { useSyncExternalStore } from "react";

// Título da tela aberta, dito pelo Cabecalho. O layout usa para a aba do navegador e para anunciar a troca de tela: assim a ficha
// de um cliente leva o nome do cliente, e não o nome do menu.
let atual = "";
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

export function definirTituloTela(titulo: string) {
  atual = titulo;
  avisar();
  return () => { if (atual === titulo) { atual = ""; avisar(); } };
}

export const useTituloTela = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => atual, () => "");
