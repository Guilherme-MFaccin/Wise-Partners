import type { EstadoVenda } from "@/components/kit/SeloVenda";
import { diaCurto, hojeISO } from "@/lib/formato";
import type { PassoTempo } from "@/components/kit/LinhaDoTempo";
import type { Cliente, EstadoComissao, Movimento } from "./dados";

// A etapa do funil da Wise em palavras de parceiro: uma frase para a lista, a linha do tempo do cliente e a mensagem pronta.

const CADASTRO: Record<string, string> = {
  cadastrado: "Fez o cadastro e ainda não começou o diagnóstico",
  em_andamento: "Está respondendo o diagnóstico",
  concluido: "Terminou o diagnóstico",
  plano_gerado: "Já recebeu o plano de ação",
};

// No funil da Wise, todo cliente nasce em "em contato" (agendar o diagnóstico). Só a data do primeiro contato prova que a conversa começou
const semContato = (c: Cliente) => c.sentido === "parceiro_para_grupo" && (c.etapa === "nova" || c.etapa === "em_contato") && !c.contato_em;
const dias = (de: string, ate: string) => Math.round((Date.parse(ate.slice(0, 10)) - Date.parse(de.slice(0, 10))) / 86400000);

export function fraseDoCliente(c: Cliente, hoje = hojeISO()): string {
  if (!c.visivel) return "Entrou pelo seu link";
  if (c.aguarda_wise) return "A Wise está conferindo o que você contou";
  if (c.precisa) return "Conte como está a venda";
  if (c.tipo === "cadastro") return CADASTRO[c.cadastro_situacao ?? "cadastrado"];
  if (semContato(c)) return "Esperando o primeiro contato";
  switch (c.etapa) {
    case "em_contato": return c.sentido === "grupo_para_parceiro" ? "Em conversa com você" : `Em conversa com a ${c.destino}`;
    case "reuniao": return !c.reuniao_em ? "Marcando a reunião" : c.reuniao_em >= hoje ? `Reunião ${diaCurto(c.reuniao_em, hoje)}` : `Reunião feita ${diaCurto(c.reuniao_em, hoje)}`;
    case "dados": return "Reunindo os dados do diagnóstico";
    case "plano": return "Plano de ação em preparação";
    case "proposta": return "Avaliando a proposta";
    case "negociacao": return "Acertando os detalhes para fechar";
    case "nutricao": return c.retomar_em ? `Em pausa, retoma ${diaCurto(c.retomar_em, hoje)}` : "Em pausa";
    case "fechada": return c.fechado_em ? `Fechou ${diaCurto(c.fechado_em, hoje)}` : "Fechou negócio";
    case "perdida": return comPlano(c) ? "Não contratou o projeto e segue com o plano" : "Não avançou desta vez";
    default: return "Esperando o primeiro contato";
  }
}

// As nove etapas do programa (28/12/2026), da indicação até o cliente terminar tudo. Quem diz em qual o cliente está é o banco
// (_passo_do_cliente), pelos registros da Wise e pelo uso do portal do cliente.
export type PassoCliente = "indicado" | "sem_resposta" | "reuniao" | "dados" | "diagnostico" | "apresentar" | "primeiro_uso" | "em_uso" | "concluiu";
// marco: o nome curto da etapa na barra, que serve para a feita, a de agora e a que falta
export const PASSOS_CLIENTE: { id: PassoCliente; titulo: string; marco: string; frase: string }[] = [
  { id: "indicado", titulo: "Indicado", marco: "Indicação", frase: "A Wise ainda vai fazer o primeiro contato" },
  { id: "sem_resposta", titulo: "Sem resposta", marco: "Resposta", frase: "A Wise chamou e o cliente ainda não respondeu" },
  { id: "reuniao", titulo: "Reunião a fazer", marco: "Reunião", frase: "O cliente respondeu. Falta fazer a reunião" },
  { id: "dados", titulo: "Faltam informações", marco: "Informações", frase: "Reunião feita. Faltam as informações no grupo" },
  { id: "diagnostico", titulo: "Em diagnóstico", marco: "Diagnóstico", frase: "Informações enviadas. O diagnóstico está em andamento" },
  { id: "apresentar", titulo: "Apresentação a fazer", marco: "Apresentação", frase: "Diagnóstico pronto. Falta a reunião de resultados e treinamento" },
  { id: "primeiro_uso", titulo: "Primeiro uso", marco: "Primeiro uso", frase: "Já viu os resultados. Falta usar a ferramenta pela primeira vez" },
  { id: "em_uso", titulo: "Em uso", marco: "Programa", frase: "Já usa a ferramenta e ainda não terminou" },
  { id: "concluiu", titulo: "Concluiu", marco: "Concluído", frase: "Terminou toda a formação e as tarefas" },
];
export const passoDoCliente = (c: Pick<Cliente, "passo">) => PASSOS_CLIENTE.find((p) => p.id === c.passo);
// Quem não comprou o projeto pago continua com o plano e o portal até o fim dos 6 meses (01/2027): o cliente segue no quadro
const comPlano = (c: Cliente) => !!c.passo && ["apresentar", "primeiro_uso", "em_uso", "concluiu"].includes(c.passo);
const parou = (c: Cliente) => !comPlano(c) && (c.situacao === "encerrado" || c.etapa === "nutricao" || c.etapa === "perdida");
/** Onde o cliente aparece: no quadro, nas outras vendas (as que não seguem o programa da Wise) ou entre os que pararam */
export const lugarDoCliente = (c: Cliente): "quadro" | "outras" | "parado" => (parou(c) ? "parado" : c.passo ? "quadro" : "outras");
/** A venda, quando já há uma: proposta na mesa ou fechada. Não é etapa do programa, então vira etiqueta */
export function vendaDoCliente(c: Cliente): EstadoVenda | null {
  if (!c.visivel) return null;
  if (c.situacao === "fechado") return "fechou";
  return c.etapa === "proposta" || c.etapa === "negociacao" ? "proposta" : null;
}
export const COMISSAO: Record<EstadoComissao, { curto: string; longo: string }> = {
  aguardando_fechamento: { curto: "Se fechar", longo: "O valor é calculado quando o cliente fechar." },
  aguardando_compensacao: { curto: "A caminho", longo: "O cliente fechou. A comissão é liberada quando o pagamento dele compensar." },
  a_pagar: { curto: "Liberada", longo: "Está liberada. Mande a nota fiscal (ou a fatura, fora do Brasil) para receber." },
  nf_recebida: { curto: "Nota recebida", longo: "A Wise recebeu a sua nota. O pagamento está a caminho." },
  paga: { curto: "Paga", longo: "Já foi paga na conta da sua empresa." },
  cancelada: { curto: "Cancelada", longo: "Este negócio não gera comissão." },
};

const ORDEM: Record<string, number> = { nova: 1, em_contato: 2, reuniao: 2, dados: 3, plano: 3, proposta: 4, negociacao: 4, fechada: 6 };

/** O que já aconteceu, o que acontece agora e o que vem depois */
export function linhaDoCliente(c: Cliente, hoje = hojeISO()): PassoTempo[] {
  const q = (d: string | null) => (d ? diaCurto(d, hoje) : undefined);
  if (c.tipo === "cadastro") {
    const s = c.cadastro_situacao ?? "cadastrado";
    const pronto = s === "concluido" || s === "plano_gerado";
    return [
      { chave: "entrada", titulo: "Entrou pelo seu link", quando: q(c.indicado_em), estado: "feito" },
      { chave: "diagnostico", titulo: "Diagnóstico", quando: q(c.diagnostico_em), estado: pronto ? "feito" : "atual",
        detalhe: pronto ? undefined : s === "cadastrado" ? "Ainda não começou a responder." : "Está respondendo as perguntas." },
      { chave: "plano", titulo: "Plano de ação", estado: s === "plano_gerado" ? "feito" : pronto ? "atual" : "depois",
        detalhe: s === "plano_gerado" ? "O cliente já vê o plano no portal dele." : pronto ? "O diagnóstico terminou e o plano vem a seguir." : undefined },
    ];
  }

  const recebido = c.sentido === "grupo_para_parceiro";
  const quem = recebido ? "Você" : `A ${c.destino}`;
  const passos = [
    { chave: "entrada", titulo: recebido ? "A Wise apresentou" : c.pelo_link ? "Entrou pelo seu link" : "Você indicou", em: c.indicado_em },
    { chave: "contato", titulo: "Primeiro contato", em: c.contato_em },
    { chave: "reuniao", titulo: "Reunião", em: c.reuniao_em },
    ...(recebido || c.destino_codigo !== "wise" ? [] : [{ chave: "diagnostico", titulo: "Diagnóstico e plano", em: c.diagnostico_em }]),
    { chave: "proposta", titulo: "Proposta", em: c.proposta_em },
    { chave: "fechado", titulo: "Fechamento", em: c.fechado_em },
  ];
  const pesos: Record<string, number> = { entrada: 0, contato: 1, reuniao: 2, diagnostico: 3, proposta: 4, fechado: 5 };

  // Pausa e perda guardam até onde o cliente chegou, pelas datas
  const parou = c.etapa === "nutricao" || c.etapa === "perdida";
  const etapa = semContato(c) ? "nova" : c.etapa ?? "nova";
  let atual = ORDEM[etapa] ?? 1;
  if (c.etapa === "reuniao" && c.reuniao_em && c.reuniao_em < hoje) atual = 3;
  if (parou) atual = Math.max(...passos.filter((p) => p.em && p.em <= hoje).map((p) => pesos[p.chave])) + 1;

  const agora: Record<string, string> = {
    nova: recebido ? "Fale com o cliente e conte aqui como foi." : dias(c.indicado_em, hoje) <= 4 ? `${quem} fala com o cliente em até 2 dias úteis.` : "Ainda não há contato registrado. Na dúvida, fale com a Wise.",
    em_contato: recebido ? "Vocês já conversaram. O próximo passo é a reunião." : "A conversa começou. O próximo passo é a reunião.",
    reuniao: atual === 3 ? "A reunião aconteceu e a conversa segue." : c.reuniao_em ? `Marcada para ${diaCurto(c.reuniao_em, hoje)}.` : "A data está sendo combinada.",
    dados: "O cliente está reunindo os dados da empresa.",
    plano: `${quem} está montando o plano de ação.`,
    proposta: "O cliente está avaliando a proposta.",
    negociacao: "Faltam os últimos detalhes para fechar.",
  };

  // Uma etapa registrada depois do que veio a seguir (lançamento atrasado) fica sem data, para a linha nunca andar para trás
  let limite = "9999";
  for (const p of [...passos].reverse()) {
    if (!p.em || pesos[p.chave] >= atual) continue;
    if (p.em.slice(0, 10) > limite) p.em = null;
    else limite = p.em.slice(0, 10);
  }

  const saida: PassoTempo[] = [];
  let marcou = false;
  for (const p of passos) {
    const peso = pesos[p.chave];
    if (peso < atual) { saida.push({ chave: p.chave, titulo: p.titulo, quando: q(p.em), estado: "feito" }); continue; }
    if (parou) break;
    saida.push({ chave: p.chave, titulo: p.titulo, estado: marcou ? "depois" : "atual", detalhe: marcou ? undefined : agora[etapa] });
    marcou = true;
  }
  if (c.etapa === "nutricao") saida.push({ chave: "pausa", titulo: "Em pausa", estado: "atual",
    detalhe: c.retomar_em ? `O cliente pediu para retomar mais para a frente. Retomada: ${diaCurto(c.retomar_em, hoje)}.` : "O cliente pediu para retomar mais para a frente." });
  if (c.etapa === "perdida") saida.push({ chave: "fim", titulo: "Não avançou desta vez", estado: "encerrado" });
  return saida;
}

/** O que o parceiro pode mandar ao cliente para ajudar a venda a andar. Nulo quando não há o que mandar */
export function mensagemPronta(c: Cliente, hoje = hojeISO()): string | null {
  if (c.sentido === "grupo_para_parceiro" || c.situacao !== "andamento") return null;
  if (!c.visivel) return null;
  if (c.passo === "concluiu") return `Olá! Vi que você terminou o programa da ${c.destino}. Parabéns! Quais resultados já apareceram?`;
  // Com a proposta na mesa, a conversa é sobre ela; sem proposta, é sobre usar o plano
  if (!vendaDoCliente(c)) {
    if (c.passo === "em_uso") return `Olá! Como está o plano de ação da ${c.destino}? Se alguma tarefa travou, me conte e eu ajudo.`;
    if (c.passo === "primeiro_uso") return `Olá! O seu plano de ação da ${c.destino} já está no portal. Quando entrar, comece pela primeira tarefa. Se travar em alguma parte, me chame.`;
  }
  if (c.tipo === "cadastro") {
    if (c.cadastro_situacao === "cadastrado") return "Olá! Vi que você fez o cadastro no diagnóstico comercial gratuito da Wise Makers. Falta só responder as perguntas. No fim, você recebe um plano de ação para o seu comercial. Se travar em alguma parte, me chame.";
    if (c.cadastro_situacao === "em_andamento") return "Olá! O seu diagnóstico comercial com a Wise Makers está quase lá. É só entrar de novo que ele continua de onde você parou. Se travar em alguma parte, me chame.";
    return "Olá! Vi que você terminou o diagnóstico com a Wise Makers. O que achou do resultado? Se quiser conversar sobre os próximos passos, estou por aqui.";
  }
  if (c.passo === "sem_resposta") return `Olá! O time da ${c.destino} chamou você para conversar sobre o comercial da sua empresa. Conseguiu ver a mensagem? A primeira reunião é um diagnóstico. Se preferir, me diga um bom horário e eu aviso o time.`;
  if (c.passo === "apresentar") return `Olá! O diagnóstico da ${c.destino} está pronto. O próximo passo é a reunião em que eles mostram os resultados. Qual é o melhor dia para você?`;
  switch (c.etapa) {
    case "nova": case "em_contato":
      if (c.contato_em) return `Olá! Como foi a conversa com a ${c.destino}? Se ficou alguma dúvida, me conte e eu ajudo.`;
      if (c.pelo_link) return `Olá! Vi que você se cadastrou na ${c.destino}. O time deles vai falar com você para entender o que vocês precisam. Pode atender com tranquilidade.`;
      return `Olá! Indiquei a sua empresa para a ${c.destino}, que é nossa parceira. O time deles vai falar com você para entender o que vocês precisam. Pode atender com tranquilidade.`;
    case "reuniao":
      return c.reuniao_em && c.reuniao_em >= hoje
        ? `Olá! A sua reunião com a ${c.destino} está marcada para ${diaCurto(c.reuniao_em, hoje)}. Se precisar de alguma coisa antes, me chame.`
        : `Olá! Como foi a conversa com a ${c.destino}? Se ficou alguma dúvida, me conte e eu ajudo.`;
    case "dados": return `Olá! A ${c.destino} precisa dos dados da sua empresa para terminar o diagnóstico. Quanto antes você mandar, antes o plano de ação fica pronto. Precisa de ajuda com algum deles?`;
    case "plano": return `Olá! A ${c.destino} está montando o plano de ação da sua empresa. Assim que ficar pronto, eles marcam a apresentação com você.`;
    case "proposta": case "negociacao": return `Olá! Como está a avaliação da proposta da ${c.destino}? Se ficou alguma dúvida, me conte e eu ajudo a resolver.`;
    default: return null;
  }
}

export const MOVIMENTO: Record<Movimento["chave"], string> = {
  cadastro: "Entrou pelo seu link", indicado: "Você indicou", recebido: "A Wise apresentou a você", contato: "Primeiro contato feito", reuniao: "Reunião feita",
  diagnostico: "Diagnóstico em andamento", proposta: "Recebeu a proposta", fechado: "Fechou negócio", liberado: "Comissão liberada", pago: "Comissão paga",
};
