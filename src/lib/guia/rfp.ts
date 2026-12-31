import { LISTA_PROCESSOS, PROPOSTAS_POR_PEDIDO, type ChaveEtapa, type EtapaVenda } from "@/components/rfp/processos";
import type { EtapaRfp } from "@/components/rfp/funil";
import type { EtapaGuia, ProcessoGuia } from "./tipos";

// RFP, os dois lados do mesmo pedido. Quem pede: as etapas do cliente. Quem resolve: as etapas de venda de cada empresa que concorre, que
// mudam com o modelo de venda. Prazos de "regra": os das tarefas que o portal cria (migração 65) e os 7 dias sem notícia (trilha.ts).
const C = "Consultor do pedido";
export const ETAPAS_QUEM_PEDE: Record<Exclude<EtapaRfp, "cancelado">, EtapaGuia> = {
  levantamento: {
    id: "levantamento", titulo: "Levantamento", chegou: "Um cliente pediu ajuda para escolher um sistema ou serviço.", falta: "Entender o que ele precisa, quem decide e até quando.", passa: "o pedido estiver escrito e o cliente confirmar",
    quem: C, segue: { pct: 90, base: "inicial" }, tempo: { texto: "Até 2 dias úteis", base: "regra" },
    precisa: ["Perguntar que problema ele quer resolver e como faz hoje.", "Saber quem decide, quanto pretende investir e a data da decisão.", "Escrever o pedido e pedir o de acordo do cliente."],
    sequencia: [{ dia: 0, quando: "No mesmo dia", canal: "ligacao", faz: "Conversa de vinte minutos para entender o pedido." }, { dia: 2, quando: "2 dias úteis", canal: "whatsapp", faz: "Mande o pedido escrito e peça a confirmação." }],
    mensagem: "Olá, [nome]! Para buscar as empresas certas, preciso de quatro respostas: o que vocês querem resolver, como fazem hoje, quanto pretendem investir e até quando querem decidir.",
    sozinho: "Ao abrir o pedido, o portal cria a tarefa de levantar os requisitos.", evite: "Convidar empresa antes de o cliente confirmar o pedido.",
  },
  convites: {
    id: "convites", titulo: "Convites", chegou: "O pedido está claro e tem data para decidir.", falta: "Convidar os parceiros Premium e Elite que resolvem isso.", passa: "as empresas aceitarem participar",
    quem: C, segue: { pct: 90, base: "inicial" }, tempo: { texto: "Até 2 dias úteis", base: "regra" },
    precisa: [`Escolher ${PROPOSTAS_POR_PEDIDO} empresas, para o cliente comparar. Só parceiro Premium ou Elite concorre.`, "Mandar a cada uma o pedido e a data da proposta.", "Nunca contar a uma empresa quem são as outras."],
    sequencia: [{ dia: 0, quando: "No mesmo dia", canal: "whatsapp", faz: "Convide as empresas, uma por uma." }, { dia: 2, quando: "2 dias úteis", canal: "ligacao", faz: "Ligue para quem não respondeu. Sem resposta, chame outra." }],
    mensagem: "Olá, [nome]! Temos um cliente procurando [solução] e lembramos de vocês. Ele precisa de [resumo] e decide até [data]. Querem participar? Se sim, apresento vocês no grupo ainda hoje.",
  },
  demonstracoes: {
    id: "demonstracoes", titulo: "Demonstrações", chegou: "As empresas aceitaram participar.", falta: "Cada uma apresentar a solução ao cliente.", passa: "o cliente ver todas",
    quem: C, segue: { pct: 85, base: "inicial" }, tempo: { texto: "Marcar em 3 dias úteis", base: "regra" },
    precisa: ["Marcar uma apresentação por empresa, de preferência na mesma semana.", "Pedir que mostrem o caso do cliente, e não uma apresentação pronta.", "Anotar o que o cliente gostou e o que ficou em dúvida."],
    sequencia: [{ dia: 1, quando: "1 dia útil", canal: "grupo", faz: "Ofereça as datas ao cliente e às empresas." }, { dia: 3, quando: "Depois de cada uma", canal: "whatsapp", faz: "Pergunte ao cliente o que achou, no mesmo dia." }, { dia: 5, quando: "7 dias sem notícia", canal: "whatsapp", faz: "Use Perguntar ao cliente, no pedido." }],
    mensagem: "Olá, [nome]! Como foi a apresentação de hoje? O que mais ajudaria vocês e o que ficou em dúvida?",
    sozinho: "Empresa há 7 dias sem notícia ganha o aviso Perguntar.",
  },
  avaliacao: {
    id: "avaliacao", titulo: "Avaliação", chegou: "O cliente viu as soluções e recebeu as propostas.", falta: "Comparar as propostas com o que ele pediu.", passa: "o cliente receber a comparação",
    quem: C, segue: { pct: 85, base: "inicial" }, tempo: { texto: "Até 3 dias úteis", base: "regra" },
    precisa: ["Colocar as propostas lado a lado: o que entrega, preço, prazo e risco.", "Marcar o que cada uma atende do pedido original.", "Levar a comparação ao cliente, sem escolher por ele."],
    sequencia: [{ dia: 0, quando: "No mesmo dia", canal: "whatsapp", faz: "Cobre a proposta que ainda não chegou." }, { dia: 3, quando: "3 dias úteis", canal: "reuniao", faz: "Mostre a comparação ao cliente, em vinte minutos." }],
    mensagem: "Olá, [nome]! Juntei as propostas em uma comparação simples: o que cada uma entrega, o preço, o prazo e o que ficou de fora. Vemos juntos em vinte minutos?",
  },
  decisao: {
    id: "decisao", titulo: "Decisão", chegou: "O cliente tem a comparação na mão.", falta: "Ele escolher uma empresa.", passa: "ele dizer qual contratou",
    quem: "O cliente decide, o consultor apoia", segue: { pct: 60, base: "inicial" }, tempo: { texto: "Até a data que o cliente deu, ou 3 dias úteis", base: "regra" },
    precisa: ["Confirmar a data da decisão e quem participa.", "Tirar as últimas dúvidas com as empresas.", "Avisar todas as empresas do resultado, também as que não foram escolhidas."],
    sequencia: [{ dia: 1, quando: "1 dia útil", canal: "whatsapp", faz: "Confirme a data da decisão." }, { dia: 3, quando: "Na data combinada", canal: "ligacao", faz: "Pergunte qual foi a escolha e o motivo." }],
    semResposta: "Se ele adiou, mude a data da decisão no pedido. Se desistiu, cancele com o motivo.",
    mensagem: "Olá, [nome]! Vocês tinham combinado decidir até [data]. Falta alguma informação para escolher?",
  },
  contratado: {
    id: "contratado", titulo: "Contratado", chegou: "O cliente escolheu.", falta: "Começar bem e registrar as datas.", quem: C, tempo: { texto: "Início combinado em 2 dias úteis", base: "regra" },
    precisa: ["Apresentar as duas partes no grupo e combinar o início.", "Registrar a instalação e o pagamento no pedido.", "Agradecer as outras empresas e dizer por que não foram escolhidas."],
    sequencia: [{ dia: 2, quando: "2 dias úteis", canal: "grupo", faz: "Combine o início com os dois lados." }, { dia: 20, quando: "Depois de um mês", canal: "whatsapp", faz: "Pergunte ao cliente como está sendo." }],
    mensagem: "Olá, [nome]! Obrigado por participar. Desta vez o cliente seguiu com outra empresa, por [motivo]. Vamos lembrar de vocês no próximo pedido.",
  },
};

type Det = Pick<EtapaGuia, "segue" | "tempo" | "precisa" | "sequencia"> & Partial<Pick<EtapaGuia, "evite" | "mensagem">>;
const perguntar = (dia: number, faz: string) => ({ dia, quando: "7 dias sem notícia", canal: "whatsapp" as const, faz });
const meio = (tempo: string, precisa: string[], pct = 85): Det => ({
  segue: { pct, base: "inicial" }, tempo: { texto: tempo, base: "inicial" }, precisa,
  sequencia: [{ dia: 2, quando: "2 dias úteis", canal: "whatsapp", faz: "Pergunte à empresa se já tem data marcada." }, perguntar(5, "Pergunte ao cliente e registre o que ele contou.")],
});
const DA_VENDA: Record<ChaveEtapa, Det> = {
  convite: { segue: { pct: 90, base: "inicial" }, tempo: { texto: "Até 2 dias úteis", base: "regra" },
    precisa: ["A empresa aceitar participar e ler o pedido.", "A Wise apresentar os dois no grupo.", "A primeira conversa ficar marcada."],
    sequencia: [{ dia: 0, quando: "No mesmo dia", canal: "grupo", faz: "Apresente a empresa ao cliente, com o pedido resumido." }, { dia: 2, quando: "2 dias úteis", canal: "ligacao", faz: "Sem conversa marcada, ligue para a empresa." }, perguntar(5, "Pergunte ao cliente se já conversaram.")],
    mensagem: "Olá, [cliente] e [empresa]! Fiz este grupo para vocês se conhecerem. A [empresa] trabalha com [solução] e já conhece o pedido. [nome da empresa], pode propor dois horários para a primeira conversa?" },
  reuniao: meio("Até 5 dias úteis", ["A empresa ouvir antes de oferecer.", "Sair com o próximo passo marcado."]),
  demonstracao: meio("Até 5 dias úteis", ["Mostrar o sistema com exemplos do negócio do cliente.", "Quem vai usar precisa estar na demonstração."]),
  instalado: meio("De 7 a 15 dias de teste", ["Combinar o que o teste precisa provar.", "Acompanhar o uso e tirar as dúvidas na hora."], 75),
  levantamento: meio("Até 10 dias úteis", ["O cliente mostrar como trabalha hoje.", "A empresa anotar sistemas, planilhas e passos."]),
  escopo: meio("Até 5 dias úteis", ["Escrever o que será feito, o que fica de fora e o prazo.", "O cliente ler e aprovar por escrito."]),
  visita: meio("Até 10 dias úteis", ["Conhecer o local, medir e anotar o que já existe.", "Quem cuida do local precisa acompanhar."]),
  projeto: meio("Até 10 dias úteis", ["Mostrar o projeto, com equipamentos e prazo.", "O cliente aprovar antes do orçamento."]),
  documentos: meio("Até 5 dias úteis", ["O cliente mandar os documentos pedidos.", "A empresa dizer logo o que faltou."], 80),
  analise: meio("Até 10 dias úteis", ["Explicar os caminhos e o risco de cada um.", "O cliente escolher um deles."]),
  diagnostico: meio("Até 10 dias úteis", ["Ouvir a equipe e olhar os números.", "Mostrar o que precisa mudar e em que ordem."]),
  ideia: meio("Até 7 dias úteis", ["Apresentar a ideia com referências.", "O cliente aprovar o caminho antes do preço."]),
  proposta: { segue: { pct: 33, base: "regra" }, tempo: { texto: "Até a data da decisão do cliente", base: "regra" },
    precisa: ["A proposta trazer preço, prazo, o que entrega e o que fica de fora.", "O cliente dizer quando decide.", `Com ${PROPOSTAS_POR_PEDIDO} empresas no pedido, uma é escolhida: por isso a meta é uma em cada três.`],
    sequencia: [{ dia: 1, quando: "1 dia útil", canal: "whatsapp", faz: "Confirme com o cliente que a proposta chegou." }, { dia: 3, quando: "3 dias úteis", canal: "whatsapp", faz: "Pergunte se ficou alguma dúvida e leve à empresa." }, perguntar(5, "Pergunte quando sai a decisão.")],
    evite: "Contar a uma empresa o preço da outra." },
  contratado: { tempo: { texto: "Início combinado em 2 dias úteis", base: "regra" }, precisa: ["Registrar a escolha, a data de início e o pagamento.", "Avisar as outras empresas, com o motivo."],
    sequencia: [{ dia: 0, quando: "No mesmo dia", canal: "grupo", faz: "Parabéns aos dois e data de início." }, { dia: 20, quando: "Depois de um mês", canal: "whatsapp", faz: "Pergunte ao cliente como está sendo." }] },
};
const daVenda = (e: EtapaVenda): EtapaGuia => ({
  id: e.chave, titulo: e.titulo, chegou: paraWise(e.chegou), falta: paraWise(e.falta), passa: e.passa && paraWise(e.passa), quem: "A empresa vende, o consultor acompanha",
  mensagem: e.pergunta ? `Olá, [nome]! Sobre a [empresa]: ${e.pergunta}` : undefined, sozinho: "O cartão anda quando você registra a novidade em Registrar andamento, dentro do pedido. A empresa vê a mesma mudança no portal dela.", ...DA_VENDA[e.chave],
});
// As etapas foram escritas para o fornecedor ler ("Você manda a proposta"). No Guia quem lê é a Wise
function paraWise(t: string) {
  const trocas: [string, string][] = [
    ["Vocês marcam a visita e você conhece o local.", "A empresa e o cliente marcam a visita, e ela conhece o local."],
    ["Se ele não precisar de teste, mande a proposta direto.", "Se ele não precisar de teste, a proposta vai direto."],
    ["Pergunte se ficou alguma dúvida e combine uma data para a resposta.", "A empresa pergunta se ficou alguma dúvida e combina uma data para a resposta."],
    ["Combine ", "Peça à empresa para combinar "], ["a sua empresa", "a empresa"],
  ];
  // Sem \b: ele não reconhece letra com acento
  return trocas.reduce((x, [de, para]) => x.replace(de, para), t).replace(/Você(?!s)/g, "A empresa").replace(/você(?!s)/g, "a empresa");
}

export const RFP_QUEM_PEDE: ProcessoGuia = {
  id: "rfp-quem-pede", nome: "RFP, quem pede", grupo: "Funis", foto: "contratacoes",
  pergunta: "Como a Wise ajuda um cliente a escolher a solução certa?",
  resumo: "RFP é a sigla em inglês para pedido de proposta. Aqui está o lado de quem compra: do pedido até a escolha, com a Wise conduzindo.",
  comeca: "Um cliente ou parceiro pede ajuda para contratar algo", termina: "Ele escolhe uma empresa e o trabalho começa",
  onde: { rotulo: "Abrir o quadro de quem pede", to: "/app/rfp" },
  regras: ["Três opções por pedido: o cliente compara e decide com segurança.", "A Wise apresenta e compara. Quem escolhe é o cliente.", "Ninguém fala direto com a empresa pela Comunidade: o pedido passa pela Wise."],
  modelos: [{ id: "pedido", nome: "O pedido", etapas: Object.values(ETAPAS_QUEM_PEDE) }],
};
export const RFP_QUEM_RESOLVE: ProcessoGuia = {
  id: "rfp-quem-resolve", nome: "RFP, quem resolve", grupo: "Funis", foto: "rfp",
  pergunta: "Em que ponto da venda está cada empresa que concorre?",
  resumo: "O lado de quem vende. Cada tipo de solução tem as próprias etapas: um sistema precisa de demonstração, uma instalação precisa de visita.",
  comeca: "A Wise convida a empresa para o pedido", termina: "O cliente escolhe, ou não, a empresa",
  onde: { rotulo: "Abrir o quadro de quem resolve", to: "/app/rfp?ver=resolve" },
  regras: ["A Wise acompanha pelo cliente: 7 dias sem notícia, pergunte.", "Cada empresa vê só a própria participação.", "Quem não foi escolhido recebe o motivo. É o que faz a empresa voltar no próximo pedido."],
  modelos: LISTA_PROCESSOS.map((p) => ({ id: p.id, nome: p.nome, etapas: p.etapas.map(daVenda) })),
};
