import { format, parseISO } from "date-fns";
import type { PassoTempo } from "@/components/kit/LinhaDoTempo";
import { diaCurto } from "@/lib/formato";
import { NOME_SITUACAO, type EtapaRfp, type SituacaoParticipante } from "./funil";

// Trilha de cada fornecedor no RFP (09/12/2026, migração 66). Cada fornecedor anda no próprio ritmo, então a trilha não
// segue a etapa do pedido: cada marco tem a própria data (ou fica pendente), e a última notícia diz sobre quem perguntar ao cliente.

export type MarcosFornecedor = {
  situacao: SituacaoParticipante; situacao_desde: string; convite_em: string; reuniao_em: string | null;
  demonstracao_em: string | null; proposta_em: string | null; resultado_em: string | null;
  instalado_em?: string | null; pago_em?: string | null;
};
export type ChaveMarco = "convite" | "reuniao" | "demonstracao" | "proposta" | "decisao";
// feito: aconteceu; marcado: tem data futura ou está em curso (finalista); positivo e negativo: o resultado da decisão
export type EstadoMarco = "feito" | "marcado" | "pendente" | "positivo" | "negativo";
export type Marco = { chave: ChaveMarco; nome: string; estado: EstadoMarco; data: string | null; detalhe: string };

export const NOME_MARCO: Record<ChaveMarco, string> = {
  convite: "Convite", reuniao: "Conversa", demonstracao: "Demonstração", proposta: "Proposta", decisao: "Decisão",
};
export const ENCERRADAS: SituacaoParticipante[] = ["escolhido", "nao_escolhido", "desistiu"];
export const SEM_NOTICIA_DIAS = 7;

const paraData = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? parseISO(d + "T12:00:00") : parseISO(d));
export const diaMes = (d: string | null | undefined) => (d ? format(paraData(d), "dd/MM") : "");
const diaMesHora = (d: string) => format(paraData(d), "dd/MM 'às' HH:mm");
export const noFuturo = (d: string | null, agora: number) => !!d && paraData(d).getTime() > agora;

// A mesma regra do banco: em andamento, a situação é o marco mais recente que já aconteceu (a demonstração marcada
// vira feita quando a data passa, mesmo que ninguém tenha mexido no fornecedor desde então)
export function situacaoAtual(p: MarcosFornecedor, agora = Date.now()): SituacaoParticipante {
  if (!["convidado", "proposta", "demonstracao"].includes(p.situacao)) return p.situacao;
  const demoFeita = !!p.demonstracao_em && !noFuturo(p.demonstracao_em, agora);
  if (p.proposta_em && (!demoFeita || p.proposta_em >= format(paraData(p.demonstracao_em!), "yyyy-MM-dd"))) return "proposta";
  if (demoFeita) return "demonstracao";
  return "convidado";
}

export function trilhaDe(p: MarcosFornecedor, agora = Date.now()): Marco[] {
  const demoMarcada = noFuturo(p.demonstracao_em, agora);
  const s = p.situacao;
  const decisao: Marco = s === "escolhido" ? { chave: "decisao", nome: NOME_MARCO.decisao, estado: "positivo", data: p.resultado_em, detalhe: `Escolhido em ${diaMes(p.resultado_em)}` }
    : s === "nao_escolhido" ? { chave: "decisao", nome: NOME_MARCO.decisao, estado: "negativo", data: p.resultado_em, detalhe: `Não escolhido em ${diaMes(p.resultado_em)}` }
    : s === "desistiu" ? { chave: "decisao", nome: NOME_MARCO.decisao, estado: "negativo", data: p.resultado_em, detalhe: `Desistiu em ${diaMes(p.resultado_em)}` }
    : s === "finalista" ? { chave: "decisao", nome: NOME_MARCO.decisao, estado: "marcado", data: p.situacao_desde, detalhe: `Finalista desde ${diaMes(p.situacao_desde)}` }
    : { chave: "decisao", nome: NOME_MARCO.decisao, estado: "pendente", data: null, detalhe: "Ainda sem decisão" };
  return [
    { chave: "convite", nome: NOME_MARCO.convite, estado: "feito", data: p.convite_em, detalhe: `Convidado em ${diaMes(p.convite_em)}` },
    p.reuniao_em
      ? { chave: "reuniao", nome: NOME_MARCO.reuniao, estado: "feito", data: p.reuniao_em, detalhe: `Conversou com o cliente em ${diaMes(p.reuniao_em)}` }
      : { chave: "reuniao", nome: NOME_MARCO.reuniao, estado: "pendente", data: null, detalhe: "Ainda não conversou com o cliente" },
    !p.demonstracao_em ? { chave: "demonstracao", nome: NOME_MARCO.demonstracao, estado: "pendente", data: null, detalhe: "Sem demonstração" }
      : demoMarcada ? { chave: "demonstracao", nome: NOME_MARCO.demonstracao, estado: "marcado", data: p.demonstracao_em, detalhe: `Marcada para ${diaMesHora(p.demonstracao_em)}` }
      : { chave: "demonstracao", nome: NOME_MARCO.demonstracao, estado: "feito", data: p.demonstracao_em, detalhe: `Feita em ${diaMes(p.demonstracao_em)}` },
    p.proposta_em
      ? { chave: "proposta", nome: NOME_MARCO.proposta, estado: "feito", data: p.proposta_em, detalhe: `Enviada em ${diaMes(p.proposta_em)}` }
      : { chave: "proposta", nome: NOME_MARCO.proposta, estado: "pendente", data: null, detalhe: "Proposta ainda não chegou" },
    decisao,
  ];
}

// O nome da situação na tela, com a nuance da trilha: quem só foi convidado mas já conversou ou tem demonstração marcada
export function rotuloSituacao(p: MarcosFornecedor, agora = Date.now()) {
  if (p.pago_em) return "Contratado e pago";
  if (p.instalado_em && !encerrado(p)) return "Instalado, falta o pagamento";
  const sit = situacaoAtual(p, agora);
  if (sit === "convidado" && noFuturo(p.demonstracao_em, agora)) return "Demonstração marcada";
  if (sit === "convidado" && p.reuniao_em) return "Conversou com o cliente";
  return NOME_SITUACAO[sit];
}
export const encerrado = (p: Pick<MarcosFornecedor, "situacao">) => ENCERRADAS.includes(p.situacao);
export function diasSemNoticia(noticia_em: string, agora = Date.now()) {
  return Math.max(0, Math.floor((agora - new Date(noticia_em).getTime()) / 86_400_000));
}
export const precisaPerguntar = (p: Pick<MarcosFornecedor, "situacao"> & { noticia_em: string }, agora = Date.now()) =>
  !encerrado(p) && diasSemNoticia(p.noticia_em, agora) >= SEM_NOTICIA_DIAS;
export const textoSemNoticia = (dias: number) => (dias === 0 ? "Notícia de hoje" : dias === 1 ? "Última notícia ontem" : `Sem notícia há ${dias} dias`);

// A pergunta ao cliente sobre um fornecedor segue o próximo marco que falta
export function perguntaSobre(p: MarcosFornecedor & { nome: string; proposta_valor: string | null }, agora = Date.now()) {
  const demoMarcada = noFuturo(p.demonstracao_em, agora);
  const demoFeita = !!p.demonstracao_em && !demoMarcada;
  if (p.situacao === "finalista") return `${p.nome}: como está a conversa final? Falta alguma coisa para decidir?`;
  if (demoMarcada) return `${p.nome}: a demonstração de ${diaMesHora(p.demonstracao_em!)} está mantida?`;
  if (p.proposta_em) return `${p.nome}: a proposta${p.proposta_valor ? ` (${p.proposta_valor})` : ""} já foi avaliada? Ficou alguma dúvida?`;
  if (demoFeita) return `${p.nome}: o que acharam da demonstração? A proposta já chegou?`;
  if (p.reuniao_em) return `${p.nome}: depois da primeira conversa, já marcaram a demonstração?`;
  return `${p.nome}: já conversaram com eles? Tem alguma data marcada?`;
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

// O lado do fornecedor (27/12/2026, migração 96): a coluna do quadro, a frase do cartão e os seis passos até o pagamento
export type ColunaFornecedor = "convite" | "conversa" | "proposta" | "instalacao" | "fechado" | "encerrado";
export const COLUNAS_FORNECEDOR: { id: Exclude<ColunaFornecedor, "encerrado">; titulo: string }[] = [
  { id: "convite", titulo: "Convite" }, { id: "conversa", titulo: "Conversa e demo" }, { id: "proposta", titulo: "Proposta" },
  { id: "instalacao", titulo: "Instalação" }, { id: "fechado", titulo: "Fechado" },
];
export function colunaFornecedor(p: MarcosFornecedor, etapa: EtapaRfp): ColunaFornecedor {
  if (p.pago_em) return "fechado";
  if (p.situacao === "nao_escolhido" || p.situacao === "desistiu" || etapa === "cancelado") return "encerrado";
  if (p.instalado_em || p.situacao === "escolhido") return "instalacao";
  if (p.proposta_em || p.situacao === "finalista") return "proposta";
  return p.reuniao_em || p.demonstracao_em ? "conversa" : "convite";
}

/** O que acontece agora, em uma frase para o cartão e, na página do pedido, com a explicação do próximo passo */
export function agoraDoFornecedor(p: MarcosFornecedor, etapa: EtapaRfp, cliente: string, agora = Date.now()): { frase: string; proximo: string } {
  const marcada = noFuturo(p.demonstracao_em, agora);
  if (p.pago_em) return { frase: "Contratado e pago", proximo: `A ${cliente} contratou a sua solução e o pagamento já entrou.` };
  if (p.situacao === "nao_escolhido") return { frase: "O cliente escolheu outra solução", proximo: "Obrigado por participar. Quando surgir outro pedido no seu perfil, a Wise chama você." };
  if (p.situacao === "desistiu") return { frase: "A sua empresa saiu deste pedido", proximo: "Se mudou de ideia, fale com a Wise." };
  if (etapa === "cancelado") return { frase: "O pedido foi cancelado", proximo: "O cliente decidiu não seguir com a contratação agora." };
  if (p.instalado_em && p.proposta_em) return { frase: "Falta só o pagamento", proximo: `A solução já está em uso na ${cliente}. Falta fechar a assinatura e receber.` };
  if (p.instalado_em) return { frase: "Instalado, falta a proposta", proximo: `A solução já está em uso na ${cliente}. Mande a proposta para fechar a assinatura.` };
  if (p.situacao === "escolhido") return { frase: "Você foi escolhido", proximo: `Combine com a ${cliente} a data da instalação e conte para a Wise quando estiver em uso.` };
  if (p.situacao === "finalista") return { frase: "Você está entre os finalistas", proximo: `A ${cliente} está decidindo. Fique por perto para tirar as últimas dúvidas.` };
  if (marcada) return { frase: `Demonstração ${diaMesHora(p.demonstracao_em!)}`, proximo: `Prepare a demonstração com o que a ${cliente} precisa resolver, na lista logo abaixo.` };
  if (p.proposta_em) return { frase: "Avaliando a sua proposta", proximo: `A ${cliente} está avaliando a sua proposta. Pergunte se ficou alguma dúvida.` };
  if (p.demonstracao_em) return { frase: "Demonstração feita, falta a proposta", proximo: `A ${cliente} já viu a solução. O próximo passo é mandar a proposta.` };
  if (p.reuniao_em) return { frase: "Conversa feita, falta a demonstração", proximo: `Vocês já conversaram. O próximo passo é mostrar a solução para a ${cliente}.` };
  return { frase: "Esperando a primeira conversa", proximo: `Fale com a ${cliente} e entenda o que precisa ser resolvido.` };
}

/** Do convite ao pagamento. Passo pulado (o seguinte já aconteceu) não aparece; a instalação vem antes da proposta quando foi assim */
export function passosDoFornecedor(p: MarcosFornecedor, agora = Date.now()): PassoTempo[] {
  const marcada = noFuturo(p.demonstracao_em, agora);
  const proposta = { chave: "proposta", titulo: "Proposta", em: p.proposta_em };
  const instalacao = { chave: "instalacao", titulo: "Instalação", em: p.instalado_em ?? null };
  const antes = !!p.instalado_em && (!p.proposta_em || p.instalado_em < p.proposta_em);
  const passos = [
    { chave: "convite", titulo: "Convite", em: p.convite_em }, { chave: "conversa", titulo: "Conversa", em: p.reuniao_em },
    { chave: "demonstracao", titulo: "Demonstração", em: marcada ? null : p.demonstracao_em },
    ...(antes ? [instalacao, proposta] : [proposta, instalacao]),
    { chave: "pagamento", titulo: "Pagamento", em: p.pago_em ?? null },
  ];
  const ultimo = passos.reduce((n, x, i) => (x.em ? i : n), 0);
  const acabou = p.situacao === "nao_escolhido" || p.situacao === "desistiu";
  const saida: PassoTempo[] = [];
  passos.forEach((x, i) => {
    if (x.em) saida.push({ chave: x.chave, titulo: x.titulo, quando: diaCurto(x.em), estado: "feito" });
    else if (i > ultimo && !acabou) saida.push({ chave: x.chave, titulo: x.titulo, estado: i === ultimo + 1 ? "atual" : "depois", quando: x.chave === "demonstracao" && marcada ? diaCurto(p.demonstracao_em)
      // Com a proposta na mesa, quem decide é o cliente: a instalação é o passo seguinte, não o de agora
      : x.chave === "instalacao" && i === ultimo + 1 ? "A seguir" : undefined });
  });
  if (acabou) saida.push({ chave: "fim", titulo: p.situacao === "desistiu" ? "Saiu do pedido" : "Não escolhido", quando: p.resultado_em ? diaCurto(p.resultado_em) : undefined, estado: "encerrado" });
  return saida;
}
