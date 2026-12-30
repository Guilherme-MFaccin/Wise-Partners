import { ETAPAS_PERDA } from "@/lib/rotulos";

// Lista da Comunidade (01/2027): a outra forma de ver a Vitrine, para arrumar a casa. Cada empresa mostra o que falta nela.
export type EmpresaLista = {
  id: string; nome_fantasia: string; cidade: string | null; uf: string | null; tipo_parceria: string | null; cliente_grupo: boolean | null; nivel: string | null;
  select_desde: string | null; data_assinatura: string | null; etapa: string; responsavel_id: string | null; ultimo_contato: string | null; logo_caminho: string | null; parceiro_origem_id: string | null; pagina: boolean;
};
export type Falta = "responsavel" | "logo" | "pagina" | "contato";
export const FALTAS: Record<Falta, { filtro: string; curto: string }> = {
  responsavel: { filtro: "Sem responsável", curto: "responsável" },
  logo: { filtro: "Sem logo", curto: "logo" },
  pagina: { filtro: "Sem página", curto: "página" },
  contato: { filtro: "Sem contato há 30 dias", curto: "contato recente" },
};
export const DIAS_SEM_CONTATO = 30;

/** Quem saiu do programa não tem pendência, e a página só é cobrada de quem aceitou os termos ou veio por um parceiro */
export function faltasDe(e: EmpresaLista, hoje: string): Falta[] {
  if (ETAPAS_PERDA.includes(e.etapa)) return [];
  const dentro = !!e.data_assinatura || !!e.parceiro_origem_id;
  const dias = e.ultimo_contato ? (Date.parse(hoje) - Date.parse(e.ultimo_contato.slice(0, 10))) / 86_400_000 : Infinity;
  return ([["responsavel", !e.responsavel_id], ["logo", !e.logo_caminho], ["pagina", dentro && !e.pagina], ["contato", dias > DIAS_SEM_CONTATO]] as [Falta, boolean][])
    .filter(([, falta]) => falta).map(([f]) => f);
}

export type TipoLista = "parceiro" | "cliente" | "instituicao" | "consultoria" | "conversa";
export const TIPOS_LISTA: Record<TipoLista, string> = {
  parceiro: "Parceiros", cliente: "Clientes da Wise", instituicao: "Instituições", consultoria: "Na consultoria", conversa: "Ainda em conversa",
};
export const TIPO_NO_SINGULAR: Record<TipoLista, string> = {
  parceiro: "Parceiro", cliente: "Cliente da Wise", instituicao: "Instituição", consultoria: "Na consultoria", conversa: "Ainda em conversa",
};
export function tipoNaLista(e: EmpresaLista): TipoLista {
  if (e.cliente_grupo && !e.data_assinatura) return "cliente";
  if (e.tipo_parceria === "cliente") return "consultoria";
  if (!e.data_assinatura) return "conversa";
  return e.tipo_parceria === "institucional" ? "instituicao" : "parceiro";
}

/** Colunas separadas por tabulação: cola em planilha e também serve para o Claude */
export function listaEmTexto(linhas: string[][]) {
  return linhas.map((l) => l.map((c) => c.replace(/\s+/g, " ").trim()).join("\t")).join("\n");
}
