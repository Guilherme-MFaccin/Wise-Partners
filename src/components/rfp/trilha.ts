import { format, parseISO } from "date-fns";
import type { PassoTempo } from "@/components/kit/LinhaDoTempo";
import { diaCurto } from "@/lib/formato";
import { NOME_SITUACAO, TOM_SITUACAO, type EtapaRfp, type SituacaoParticipante } from "./funil";
import { processoDe, type ChaveEtapa, type EtapaVenda } from "./processos";

// Trilha de cada fornecedor no RFP (09/12/2026, migração 66). Cada fornecedor anda no próprio ritmo, então a trilha não
// segue a etapa do pedido: cada marco tem a própria data (ou fica pendente), e a última notícia diz sobre quem perguntar ao cliente.
// Desde a migração 99, os marcos são as etapas do processo de venda da empresa (processos.ts).

export type MarcosFornecedor = {
  situacao: SituacaoParticipante; situacao_desde: string; convite_em: string; reuniao_em: string | null;
  demonstracao_em: string | null; proposta_em: string | null; resultado_em: string | null;
  instalado_em?: string | null; pago_em?: string | null;
  marcos?: Partial<Record<ChaveEtapa, string>> | null; processo?: string | null;
};
// feito: aconteceu; marcado: tem data futura ou está em curso (finalista); positivo e negativo: o resultado da decisão
export type EstadoMarco = "feito" | "marcado" | "pendente" | "positivo" | "negativo";
export type Marco = { chave: ChaveEtapa; nome: string; estado: EstadoMarco; data: string | null; detalhe: string };

export const ENCERRADAS: SituacaoParticipante[] = ["escolhido", "nao_escolhido", "desistiu"];
export const SEM_NOTICIA_DIAS = 7;

const paraData = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? parseISO(d + "T12:00:00") : parseISO(d));
export const diaMes = (d: string | null | undefined) => (d ? format(paraData(d), "dd/MM") : "");
const diaMesHora = (d: string) => format(paraData(d), "dd/MM 'às' HH:mm");
export const noFuturo = (d: string | null | undefined, agora: number) => !!d && paraData(d).getTime() > agora;

function dataDaEtapa(p: MarcosFornecedor, chave: ChaveEtapa): string | null {
  switch (chave) {
    case "convite": return p.convite_em;
    case "reuniao": return p.reuniao_em;
    case "demonstracao": return p.demonstracao_em;
    case "instalado": return p.instalado_em ?? null;
    case "proposta": return p.proposta_em;
    case "contratado": return p.pago_em ?? (p.situacao === "escolhido" ? p.resultado_em : null);
    default: return p.marcos?.[chave] ?? null;
  }
}
const aconteceu = (p: MarcosFornecedor, chave: ChaveEtapa, agora: number) => { const d = dataDaEtapa(p, chave); return !!d && !noFuturo(d, agora); };

/** A etapa em que o fornecedor está: a mais adiantada do processo que já aconteceu. O que tem data futura ainda não conta */
export function etapaAtual(p: MarcosFornecedor, agora = Date.now()): EtapaVenda {
  const etapas = processoDe(p.processo).etapas;
  const ganhou = !!p.pago_em || p.situacao === "escolhido";
  if (ganhou) return etapas[etapas.length - 1];
  const vista = etapas.reduce((n, e, i) => (aconteceu(p, e.chave, agora) ? i : n), 0);
  return etapas[p.situacao === "finalista" ? Math.max(vista, etapas.findIndex((e) => e.chave === "proposta")) : vista];
}
/** Demonstração ou visita com data marcada para a frente */
export function compromisso(p: MarcosFornecedor, agora = Date.now()): { nome: string; em: string } | null {
  const e = processoDe(p.processo).etapas.find((x) => noFuturo(dataDaEtapa(p, x.chave), agora));
  return e ? { nome: e.curto, em: dataDaEtapa(p, e.chave)! } : null;
}

export function trilhaDe(p: MarcosFornecedor, agora = Date.now()): Marco[] {
  const s = p.situacao;
  const decisao = (estado: EstadoMarco, data: string | null, detalhe: string): Marco => ({ chave: "contratado", nome: "Decisão", estado, data, detalhe });
  return processoDe(p.processo).etapas.map((e): Marco => {
    if (e.chave === "contratado") {
      return s === "escolhido" ? decisao("positivo", p.resultado_em, `Escolhido em ${diaMes(p.resultado_em)}`)
        : s === "nao_escolhido" ? decisao("negativo", p.resultado_em, `Não escolhido em ${diaMes(p.resultado_em)}`)
        : s === "desistiu" ? decisao("negativo", p.resultado_em, `Desistiu em ${diaMes(p.resultado_em)}`)
        : s === "finalista" ? decisao("marcado", p.situacao_desde, `Finalista desde ${diaMes(p.situacao_desde)}`)
        : decisao("pendente", null, "Ainda sem decisão");
    }
    const data = dataDaEtapa(p, e.chave);
    if (!data) return { chave: e.chave, nome: e.curto, estado: "pendente", data: null, detalhe: "ainda não" };
    return noFuturo(data, agora) ? { chave: e.chave, nome: e.curto, estado: "marcado", data, detalhe: `Marcada para ${diaMesHora(data)}` }
      : { chave: e.chave, nome: e.curto, estado: "feito", data, detalhe: `${e.titulo} em ${diaMes(data)}` };
  });
}

// O nome da situação na tela: a etapa do processo de venda da empresa, ou o resultado
export function rotuloSituacao(p: MarcosFornecedor, agora = Date.now()) {
  if (p.pago_em) return "Contratado e pago";
  if (encerrado(p) || p.situacao === "finalista") return NOME_SITUACAO[p.situacao];
  const marcada = compromisso(p, agora);
  const etapa = etapaAtual(p, agora);
  if (marcada && etapa.chave !== "proposta") return `${marcada.nome} marcada`;
  return etapa.chave === "convite" ? NOME_SITUACAO.convidado : etapa.titulo;
}
export const tomSituacao = (p: MarcosFornecedor, agora = Date.now()) =>
  encerrado(p) || p.situacao === "finalista" ? TOM_SITUACAO[p.situacao] : etapaAtual(p, agora).chave === "convite" ? "neutro" : "info";
export const encerrado = (p: Pick<MarcosFornecedor, "situacao">) => ENCERRADAS.includes(p.situacao);
export function diasSemNoticia(noticia_em: string, agora = Date.now()) {
  return Math.max(0, Math.floor((agora - new Date(noticia_em).getTime()) / 86_400_000));
}
export const precisaPerguntar = (p: Pick<MarcosFornecedor, "situacao"> & { noticia_em: string }, agora = Date.now()) =>
  !encerrado(p) && diasSemNoticia(p.noticia_em, agora) >= SEM_NOTICIA_DIAS;
export const textoSemNoticia = (dias: number) => (dias === 0 ? "Notícia de hoje" : dias === 1 ? "Última notícia ontem" : `Sem notícia há ${dias} dias`);

// A pergunta ao cliente sobre um fornecedor segue o próximo marco que falta
export function perguntaSobre(p: MarcosFornecedor & { nome: string; proposta_valor: string | null }, agora = Date.now()) {
  const marcada = compromisso(p, agora);
  const etapa = etapaAtual(p, agora);
  if (p.situacao === "finalista") return `${p.nome}: como está a conversa final? Falta alguma coisa para decidir?`;
  if (marcada) return `${p.nome}: a ${marcada.nome.toLowerCase()} de ${diaMesHora(marcada.em)} está mantida?`;
  if (etapa.chave === "proposta" && p.proposta_valor) return `${p.nome}: a proposta (${p.proposta_valor}) já foi avaliada? Ficou alguma dúvida?`;
  return `${p.nome}: ${etapa.pergunta}`;
}

// Mensagem pronta para perguntar ao cliente como está cada fornecedor que ainda não teve decisão
export function mensagemParaCliente(titulo: string, contato: string | null, fornecedores: (MarcosFornecedor & { nome: string; proposta_valor: string | null })[], agora = Date.now()) {
  const nome = contato?.trim().split(/\s+/)[0];
  const ativos = fornecedores.filter((f) => !encerrado(f));
  const linhas = [
    nome ? `Olá, ${nome}! Tudo bem?` : "Olá! Tudo bem?",
    `Passando para saber como andam as conversas com os fornecedores (${titulo}).`,
    "",
    ...ativos.map((f) => `• ${perguntaSobre(f, agora)}`),
    "",
    "Se tiver alguma novidade, me conta por aqui que eu atualizo no portal.",
  ];
  return linhas.join("\n");
}

// O lado do fornecedor (27/12/2026, migração 96; por processo de venda desde a 99): a coluna do quadro, a frase do cartão e os passos do pedido
export function colunaFornecedor(p: MarcosFornecedor, etapa: EtapaRfp): ChaveEtapa | "encerrado" {
  if (!p.pago_em && (p.situacao === "nao_escolhido" || p.situacao === "desistiu" || etapa === "cancelado")) return "encerrado";
  return etapaAtual(p).chave;
}

/** O que acontece agora, em uma frase para o cartão e, na página do pedido, com a explicação do próximo passo */
export function agoraDoFornecedor(p: MarcosFornecedor, etapa: EtapaRfp, cliente: string, agora = Date.now()): { frase: string; proximo: string } {
  const atual = etapaAtual(p, agora);
  const marcada = compromisso(p, agora);
  if (p.pago_em) return { frase: "Contratado e pago", proximo: `A ${cliente} contratou a sua empresa e o pagamento já entrou.` };
  if (p.situacao === "nao_escolhido") return { frase: "O cliente escolheu outra empresa", proximo: "Obrigado por participar. Quando surgir outro pedido no seu perfil, a Wise chama você." };
  if (p.situacao === "desistiu") return { frase: "A sua empresa saiu deste pedido", proximo: "Se mudou de ideia, fale com a Wise." };
  if (etapa === "cancelado") return { frase: "O pedido foi cancelado", proximo: "O cliente decidiu não seguir com a contratação agora." };
  if (p.situacao === "escolhido") return { frase: atual.frase, proximo: atual.falta };
  if (p.situacao === "finalista") return { frase: "Você está entre os finalistas", proximo: `A ${cliente} está decidindo. Fique por perto para tirar as últimas dúvidas.` };
  if (marcada) return { frase: `${marcada.nome} ${diaMesHora(marcada.em)}`, proximo: `Prepare-se com o que a ${cliente} precisa resolver, na lista logo abaixo.` };
  if (atual.chave === "proposta" && p.processo === "sistema" && p.instalado_em) return { frase: "Falta só o pagamento", proximo: `O sistema já está em uso na ${cliente}. Falta fechar a assinatura e receber.` };
  return { frase: atual.frase, proximo: atual.falta };
}

/** A mesma frase, na voz de quem é da Wise: fala da empresa que concorre, não com ela */
export function fraseParaWise(p: MarcosFornecedor, etapa: EtapaRfp): string {
  if (p.situacao === "desistiu") return "Saiu do pedido";
  if (p.situacao === "nao_escolhido") return "O cliente escolheu outra empresa";
  if (p.situacao === "escolhido" && !p.pago_em) return "O cliente escolheu esta empresa";
  if (p.situacao === "finalista") return "Entre os finalistas";
  return agoraDoFornecedor(p, etapa, "").frase;
}

/** Do convite ao contrato, na ordem em que aconteceu. Etapa pulada (outra mais adiantada já aconteceu) não aparece */
export function passosDoFornecedor(p: MarcosFornecedor, agora = Date.now()): PassoTempo[] {
  const etapas = processoDe(p.processo).etapas;
  const ultima = etapas.indexOf(etapaAtual(p, agora));
  const feitas = etapas.filter((e) => aconteceu(p, e.chave, agora))
    .sort((a, b) => paraData(dataDaEtapa(p, a.chave)!).getTime() - paraData(dataDaEtapa(p, b.chave)!).getTime() || etapas.indexOf(a) - etapas.indexOf(b));
  const saida: PassoTempo[] = feitas.map((e) => ({ chave: e.chave, titulo: e.curto, quando: diaCurto(dataDaEtapa(p, e.chave)!), estado: "feito" }));
  if (p.situacao === "nao_escolhido" || p.situacao === "desistiu") {
    saida.push({ chave: "fim", titulo: p.situacao === "desistiu" ? "Saiu do pedido" : "Não escolhido", quando: p.resultado_em ? diaCurto(p.resultado_em) : undefined, estado: "encerrado" });
    return saida;
  }
  etapas.slice(ultima + 1).forEach((e, i) => {
    const data = dataDaEtapa(p, e.chave);
    saida.push({ chave: e.chave, titulo: e.curto, estado: i === 0 ? "atual" : "depois", quando: data ? diaCurto(data) : undefined });
  });
  return saida;
}
