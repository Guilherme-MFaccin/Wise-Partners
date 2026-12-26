import type { PassoTempo } from "@/components/kit/LinhaDoTempo";
import { data, dataHora } from "@/lib/formato";
import type { EtapaRfp, ParticipanteDoCliente, PedidoDoCliente } from "./funil";
import { compromisso, encerrado, etapaAtual } from "./trilha";

// O lado de quem compra (26/12/2026): o mesmo pedido de RFP, contado para a empresa que vai contratar. Quem vende usa trilha.ts.

type EtapaCompra = { chave: EtapaRfp; nome: string; frase: string; agora: string };
export const ETAPAS_COMPRA: EtapaCompra[] = [
  { chave: "levantamento", nome: "Levantamento", frase: "Entendendo o que você precisa", agora: "A Wise levanta com você o que o serviço precisa resolver e procura quem pode atender." },
  { chave: "convites", nome: "Empresas", frase: "Conhecendo as empresas", agora: "As empresas já foram chamadas. Cada uma fala com você e prepara a proposta." },
  { chave: "demonstracoes", nome: "Apresentações", frase: "Vendo cada solução", agora: "Cada empresa mostra como resolveria o seu caso. Anote o que gostou e o que faltou em cada uma." },
  { chave: "avaliacao", nome: "Comparação", frase: "Comparando as propostas", agora: "Você e a Wise colocam as propostas lado a lado com o que a sua empresa pediu." },
  { chave: "decisao", nome: "Escolha", frase: "Falta a sua escolha", agora: "As propostas estão na mesa. Escolha com quem fechar e avise a Wise." },
  { chave: "contratado", nome: "Contratado", frase: "Serviço contratado", agora: "A escolha foi feita. Se precisar de ajuda na implantação, fale com a Wise." },
];

/** "CRM para a Pinheiro Papéis" vira "CRM": quem lê já é a empresa */
export function nomeDoServico(titulo: string) {
  const curto = titulo.replace(/^RFP de\s+/i, "").replace(/\s+para\s+(a|o|as|os)\s+.+$/i, "").trim();
  return curto || titulo;
}

export function andamentoDaCompra(etapa: EtapaRfp): Pick<EtapaCompra, "frase" | "agora"> {
  return ETAPAS_COMPRA.find((e) => e.chave === etapa) ?? { frase: "Contratação cancelada", agora: "A sua empresa decidiu não seguir com esta contratação agora." };
}

export function passosDaCompra(p: Pick<PedidoDoCliente, "etapa" | "etapa_desde">): PassoTempo[] {
  if (p.etapa === "cancelado") return [];
  const atual = ETAPAS_COMPRA.findIndex((e) => e.chave === p.etapa);
  const fim = p.etapa === "contratado";
  return ETAPAS_COMPRA.map((e, i) => ({
    chave: e.chave, titulo: e.nome, estado: i < atual || (fim && i === atual) ? "feito" : i === atual ? "atual" : "depois",
    quando: fim && i === atual ? data(p.etapa_desde) : undefined,
  }));
}

/** Em que pé está uma empresa que concorre, em uma frase para quem compra */
export function fraseDaEmpresa(x: ParticipanteDoCliente, agora = Date.now()): string {
  if (x.situacao === "escolhido" || x.pago_em) return "Você escolheu esta empresa";
  if (x.situacao === "nao_escolhido") return "Não foi escolhida";
  if (x.situacao === "desistiu") return "Saiu da disputa";
  const marcada = compromisso(x, agora);
  if (marcada) return `${marcada.nome} em ${dataHora(marcada.em)}`;
  if (x.situacao === "finalista") return "Entre as finalistas";
  if (x.proposta_em || x.proposta_valor) return "Proposta recebida";
  const e = etapaAtual(x, agora);
  return e.chave === "convite" ? "Foi chamada, falta a primeira conversa" : e.titulo;
}

/** Quem ainda está na disputa vem primeiro; a escolhida fica na frente de todas */
export function ordenarConcorrentes(lista: ParticipanteDoCliente[]) {
  const peso = (x: ParticipanteDoCliente) => (x.situacao === "escolhido" ? 0 : encerrado(x) ? 2 : 1);
  return [...lista].sort((a, b) => peso(a) - peso(b));
}
