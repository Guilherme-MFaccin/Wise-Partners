import { BASE_ATIVA } from "./baseAtiva";
import { CLIENTES_INDICADOS } from "./clientes";
import { CAMPANHAS, COMISSOES, CONSULTORIA, CONSULTORIA_INTEGRAL, CONTAS, NIVEIS, PAGINA_COMUNIDADE, REUNIAO, ROTINA } from "./outros";
import { NOVOS_PARCEIROS } from "./parceiros";
import { RFP_QUEM_PEDE, RFP_QUEM_RESOLVE } from "./rfp";
import type { EtapaGuia, ProcessoGuia } from "./tipos";

export type * from "./tipos";
export const PROCESSOS_GUIA: ProcessoGuia[] = [
  CONSULTORIA_INTEGRAL, CONSULTORIA, NOVOS_PARCEIROS, CLIENTES_INDICADOS, RFP_QUEM_PEDE, RFP_QUEM_RESOLVE, CAMPANHAS, BASE_ATIVA, COMISSOES, PAGINA_COMUNIDADE, NIVEIS, REUNIAO, ROTINA, CONTAS,
];
export const GRUPOS_GUIA: { id: ProcessoGuia["grupo"]; texto: string }[] = [
  { id: "Consultoria", texto: "O trabalho com o cliente, do diagnóstico à última reunião." },
  { id: "Funis", texto: "O caminho de cada empresa e de cada cliente, coluna por coluna." },
  { id: "Entrega e dinheiro", texto: "O que acontece depois do sim." },
  { id: "Rotina", texto: "O que se repete toda semana." },
];

/** O endereço de uma etapa: o Guia abre com ela na tela */
export function linkDoGuia(processo: string, etapa?: string, modelo?: string) {
  const p = PROCESSOS_GUIA.find((x) => x.id === processo);
  const comModelo = modelo && p && p.modelos[0].id !== modelo;
  return `/app/guia/${processo}${comModelo ? `?modelo=${modelo}` : ""}${etapa ? `#${etapa}` : ""}`;
}
export function etapaDoGuia(processo: string, etapa: string, modelo?: string): EtapaGuia | undefined {
  const p = PROCESSOS_GUIA.find((x) => x.id === processo);
  return (p?.modelos.find((m) => m.id === modelo) ?? p?.modelos[0])?.etapas.find((e) => e.id === etapa);
}
/** De cada 100 que entram, quantos devem chegar a cada etapa. Só para o caminho que tem meta em todas as passagens */
export function chegamDeCem(etapas: EtapaGuia[]): number[] | null {
  if (etapas.length < 3 || etapas.slice(0, -1).some((e) => !e.segue)) return null;
  let n = 100;
  return etapas.map((_, i) => { if (i) n = (n * etapas[i - 1].segue!.pct) / 100; return Math.max(1, Math.round(n)); });
}
/** O cartão passou do tempo esperado da etapa? */
export const passouDoTempo = (e: EtapaGuia | undefined, desde: string | null, agora = Date.now()) =>
  !!e?.tempo.alerta && !!desde && (agora - Date.parse(desde)) / 86_400_000 > e.tempo.alerta;
