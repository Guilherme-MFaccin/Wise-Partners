import { supabase } from "@/integrations/supabase/client";
import type { TipoContrato } from "@/lib/contrato";

// Modelo de contrato vigente: o cadastrado em modelos_contrato (balde "modelos") ou, sem cadastro, o modelo oficial que
// acompanha o portal (public/modelos). `planoB`: se o cadastrado não abrir, usa o que acompanha o portal e avisa (só para ler;
// a geração do contrato de uma empresa nunca troca de modelo sem avisar).
export type ModeloCarregado = {
  modelo: ArrayBuffer; modeloId: string | null; versao: number | null; desde: string | null;
  origem: "cadastrado" | "portal"; aviso: string | null;
};

async function doPortal(tipo: TipoContrato) {
  const r = await fetch(`/modelos/${tipo}.docx`);
  if (!r.ok) throw new Error("Modelo de contrato não encontrado.");
  return r.arrayBuffer();
}

export async function carregarModelo(tipo: TipoContrato, { planoB = false } = {}): Promise<ModeloCarregado> {
  const { data, error } = await supabase.from("modelos_contrato").select("id, versao, caminho, created_at")
    .eq("tipo", tipo).eq("vigente", true).order("versao", { ascending: false }).limit(1);
  if (error && !planoB) throw error;
  const m = data?.[0];
  if (m) {
    const { data: arq, error: e } = await supabase.storage.from("modelos").download(m.caminho);
    if (!e && arq) return { modelo: await arq.arrayBuffer(), modeloId: m.id, versao: m.versao, desde: m.created_at, origem: "cadastrado", aviso: null };
    if (!planoB) throw e ?? new Error("Modelo de contrato não encontrado.");
    return { modelo: await doPortal(tipo), modeloId: null, versao: null, desde: null, origem: "portal",
      aviso: `O modelo cadastrado (versão ${m.versao}) não abriu agora. Abaixo está o modelo oficial que acompanha o portal.` };
  }
  return { modelo: await doPortal(tipo), modeloId: null, versao: null, desde: null, origem: "portal",
    aviso: error ? "Não deu para conferir se há modelo cadastrado. Abaixo está o modelo oficial que acompanha o portal." : null };
}
