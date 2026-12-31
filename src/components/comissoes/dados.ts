import { moeda } from "@/lib/formato";

// Tipos e regras de exibição das comissões.

export type Comissao = {
  id: string;
  indicacao_id: string;
  parceiro_id: string;
  beneficiario: "parceiro" | "responsavel" | "grupo";
  // Wise: venda pontual (6% e 1,5%) ou contrato contínuo (40% e 10%); demais empresas: única
  parcela?: "unica" | "pontual" | "continuo";
  percentual: number | null;
  base_descricao: string | null;
  base_valor: number | null;
  valor: number | null;
  estado: string;
  a_pagar_em: string | null;
  nf_recebida_em: string | null;
  paga_em: string | null;
  observacao: string | null;
  created_at: string;
  parceiro: { id: string; nome_fantasia: string; razao_social: string | null; cnpj: string | null; endereco: string | null; cidade: string | null; uf: string | null } | null;
  responsavel: { nome: string } | null;
  indicacao: {
    id: string; data: string; sentido: string; data_fechamento: string | null; data_compensacao: string | null;
    empresa: { id: string; nome: string } | null;
    cliente: { razao_social: string } | null;
  } | null;
};

export const SELECT_COMISSAO = `
  id, indicacao_id, parceiro_id, beneficiario, parcela, percentual, base_descricao, base_valor, valor, estado,
  a_pagar_em, nf_recebida_em, paga_em, observacao, created_at,
  parceiro:parceiros(id, nome_fantasia, razao_social, cnpj, endereco, cidade, uf),
  responsavel:perfis!comissoes_responsavel_perfil_id_fkey(nome),
  indicacao:indicacoes(id, data, sentido, data_fechamento, data_compensacao, empresa:empresas_grupo(id, nome), cliente:clientes(razao_social))
`;

// Estados que cada papel pode registrar (o banco confere de novo em atualizar_estado_comissao).
export const ESTADOS_TODOS = ["aguardando_fechamento", "aguardando_compensacao", "a_pagar", "nf_recebida", "paga", "cancelada"];

export function estadosPermitidosFinanceiro(c: Pick<Comissao, "estado" | "beneficiario">): string[] {
  if (c.estado === "a_pagar") return ["nf_recebida", "paga"];
  if (c.estado === "nf_recebida") return ["paga"];
  return [];
}

/** O que falta para o dinheiro andar, e de quem é a vez */
export function deQuemEAVez(c: Pick<Comissao, "estado" | "beneficiario">): string | null {
  const recebe = c.beneficiario === "grupo";
  if (c.estado === "aguardando_fechamento") return "O cliente ainda não fechou.";
  if (c.estado === "aguardando_compensacao") return "O cliente fechou. Falta o pagamento dele compensar.";
  if (c.estado === "a_pagar") return recebe ? "Emita a nota e cobre o parceiro." : c.beneficiario === "parceiro" ? "Peça a nota fiscal ao parceiro." : "Pode pagar.";
  if (c.estado === "nf_recebida") return recebe ? "Nota emitida. Confira se o pagamento entrou." : "A nota chegou. Pode pagar.";
  return null;
}

/** Mensagem pronta para pedir a nota (a Wise paga) ou cobrar a comissão (a Wise recebe) */
export function mensagemDaComissao(c: Comissao): string | null {
  if (c.valor == null || c.beneficiario === "responsavel" || !["a_pagar", "nf_recebida"].includes(c.estado)) return null;
  const nome = c.parceiro?.nome_fantasia ?? "tudo bem";
  const cliente = c.indicacao?.cliente?.razao_social ?? "o cliente";
  if (c.beneficiario === "grupo") {
    return `Olá, ${nome}! Aqui é do financeiro da Wise Makers. A comissão da Wise pela indicação de ${cliente} está liberada, no valor de ${moeda(c.valor)}. ${c.estado === "nf_recebida" ? "A nota fiscal já foi emitida. Pode me confirmar a data do pagamento?" : "Vou emitir a nota fiscal. Pode me confirmar os dados para o faturamento e a data do pagamento?"}`;
  }
  return c.estado === "a_pagar"
    ? `Olá, ${nome}! Aqui é do financeiro da Wise Makers. A sua comissão pela indicação de ${cliente} está liberada, no valor de ${moeda(c.valor)}. Pode me enviar a nota fiscal, com os dados para o pagamento?`
    : null;
}

export function somar(lista: Comissao[], filtro: (c: Comissao) => boolean) {
  return lista.filter(filtro).reduce((s, c) => s + Number(c.valor ?? 0), 0);
}

export const ROTULO_PARCELA: Record<string, string> = { pontual: "Venda pontual", continuo: "Contrato contínuo", unica: "" };
