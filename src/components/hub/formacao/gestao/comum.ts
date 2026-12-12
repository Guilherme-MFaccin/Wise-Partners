import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BUCKET_FORMACAO } from "../dados";

// Apoio da tela da Gestão (Conteúdos da formação): endereço amigável, links, envio para o bucket e validação da autoavaliação.

export function paraSlug(t: string) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export const SLUG_VALIDO = /^[a-z0-9-]{2,80}$/;

// Link opcional: vazio vira null; preenchido precisa começar com https:// (regra do banco)
export function linkOpcional(v: string, rotulo: string): string | null {
  const t = v.trim();
  if (!t) return null;
  if (!/^https:\/\/\S+$/.test(t)) throw new Error(`${rotulo}: use um endereço que comece com https://`);
  return t;
}

export function inteiroOpcional(v: string, rotulo: string, min: number, max: number): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${rotulo}: use um número inteiro de ${min} a ${max}.`);
  return n;
}

// Envia o arquivo para o bucket "formacao" (só a Gestão grava) e devolve o caminho
export async function enviarArquivo(pasta: "capas" | "arquivos", base: string, arquivo: File) {
  const ext = (arquivo.name.match(/\.([a-z0-9]{1,8})$/i)?.[1] ?? "bin").toLowerCase();
  const nome = paraSlug(arquivo.name.replace(/\.[^.]+$/, "")) || "arquivo";
  const caminho = pasta === "capas"
    ? `capas/${base || "conteudo"}-${Date.now()}.${ext}`
    : `arquivos/${base || "conteudo"}/${Date.now()}-${nome}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET_FORMACAO).upload(caminho, arquivo, { contentType: arquivo.type || undefined, upsert: false });
  if (error) throw error;
  return caminho;
}

export function useInvalidarFormacao() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["formacao"] });
}

// --------------------------------------------------------------------------------------------------
// Autoavaliação (diagnosticos_rapidos.config): o formato que responder_diagnostico_rapido lê
// { questions: [{ id, text, pillar?, options: [{ label, score }] }], levels: [{ min, label, summary? }], pillars?: [{ id, label }] }
// --------------------------------------------------------------------------------------------------
export type ResultadoConfig = { erros: string[]; perguntas: number; niveis: number; pilares: number; valor: unknown };

const ehObjeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const texto = (v: unknown) => typeof v === "string" && v.trim().length > 0;

export function validarConfig(bruto: string): ResultadoConfig {
  const r: ResultadoConfig = { erros: [], perguntas: 0, niveis: 0, pilares: 0, valor: null };
  let v: unknown;
  try {
    v = JSON.parse(bruto);
  } catch (e: any) {
    r.erros.push(`O JSON não está bem formado: ${String(e?.message ?? e).replace(/^JSON\.parse: /, "")}`);
    return r;
  }
  r.valor = v;
  if (!ehObjeto(v)) {
    r.erros.push("A configuração precisa ser um objeto, entre chaves.");
    return r;
  }
  const pilares = v.pillars;
  const idsPilar = new Set<string>();
  if (pilares !== undefined) {
    if (!Array.isArray(pilares)) r.erros.push("\"pillars\" precisa ser uma lista.");
    else pilares.forEach((p, i) => {
      if (!ehObjeto(p) || !texto(p.id) || !texto(p.label)) r.erros.push(`Pilar ${i + 1}: informe "id" e "label".`);
      else idsPilar.add(String(p.id));
    });
    r.pilares = idsPilar.size;
  }

  const qs = v.questions;
  if (!Array.isArray(qs) || qs.length === 0) r.erros.push("\"questions\" precisa ser uma lista com pelo menos uma pergunta.");
  else {
    const ids = new Set<string>();
    qs.forEach((q, i) => {
      const n = `Pergunta ${i + 1}`;
      if (!ehObjeto(q)) { r.erros.push(`${n}: precisa ser um objeto.`); return; }
      if (!texto(q.id)) r.erros.push(`${n}: falta o "id".`);
      else if (ids.has(String(q.id))) r.erros.push(`${n}: o id "${q.id}" se repete.`);
      else ids.add(String(q.id));
      if (!texto(q.text)) r.erros.push(`${n}: falta o "text".`);
      const pil = q.pillar ?? q.step;
      if (pil !== undefined && (typeof pil !== "string" || (idsPilar.size > 0 && !idsPilar.has(pil)))) {
        r.erros.push(`${n}: o pilar "${String(pil)}" não está em "pillars".`);
      }
      if (!Array.isArray(q.options) || q.options.length < 2) r.erros.push(`${n}: precisa de pelo menos duas opções em "options".`);
      else q.options.forEach((o, j) => {
        if (!ehObjeto(o) || !texto(o.label)) r.erros.push(`${n}, opção ${j + 1}: falta o "label".`);
        else if (typeof o.score !== "number" || !Number.isInteger(o.score)) r.erros.push(`${n}, opção ${j + 1}: "score" precisa ser um número inteiro.`);
      });
    });
    r.perguntas = qs.length;
  }

  const ls = v.levels;
  if (!Array.isArray(ls) || ls.length === 0) r.erros.push("\"levels\" precisa ser uma lista com pelo menos um nível.");
  else {
    ls.forEach((l, i) => {
      if (!ehObjeto(l) || typeof l.min !== "number" || !texto(l.label)) r.erros.push(`Nível ${i + 1}: informe "min" (número) e "label".`);
    });
    const mins = ls.filter(ehObjeto).map((l) => l.min).filter((m): m is number => typeof m === "number");
    if (mins.length && Math.min(...mins) > 0) r.erros.push("O primeiro nível precisa começar em 0, senão notas baixas ficam sem nível.");
    r.niveis = ls.length;
  }
  return r;
}
