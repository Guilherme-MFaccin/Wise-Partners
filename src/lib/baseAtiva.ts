import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { data } from "@/lib/formato";

// Base Ativa (01/2027): o que acontece em cada passo do programa, em texto pronto para usar. A fonte é a seção 10 do playbook, resumida em
// docs/base-ativa/CONCEITO.md. O texto para o Claude sai só de regra: nenhuma IA é chamada pelo portal.
// O nome dos clientes do parceiro nunca entra aqui, só números somados.

export type IdPasso = "proposta" | "fila" | "e1" | "e2" | "e3" | "e4" | "e5" | "e6" | "evento" | "concluido";
export type Entrega = { chave: string; titulo: string };
export type Passo = {
  id: IdPasso; titulo: string; marco: string; frase: string; objetivo: string; pauta: string[]; entregas: Entrega[];
  // o que a mensagem diz que vamos fazer e o que o parceiro prepara antes
  recado: string; preparar?: string; pedido: string;
};

export const PASSOS: Record<IdPasso, Passo> = {
  proposta: {
    id: "proposta", titulo: "Proposta", marco: "Proposta", frase: "A empresa conheceu o programa e ainda não confirmou",
    objetivo: "Confirmar se a empresa entra no programa.",
    pauta: ["O que o Base Ativa entrega: base separada, canal próprio, conteúdo com calendário e um evento.", "Quanto tempo pede: um encontro de uma hora a cada duas semanas, por 12 semanas, e de 2 a 4 horas por semana de uma pessoa.", "O que a Wise não pede: a lista de clientes. Só números somados."],
    entregas: [{ chave: "resposta", titulo: "Resposta da empresa sobre a proposta" }],
    recado: "passando para saber como ficou a nossa conversa sobre o Base Ativa. São 12 semanas, com um encontro de uma hora a cada duas semanas, para separar a sua base de clientes, criar um canal próprio com ela e fechar com um evento.",
    pedido: "Escreva a mensagem de retomada da proposta e as respostas para as três dúvidas mais prováveis.",
  },
  fila: {
    id: "fila", titulo: "Fila", marco: "Fila", frase: "Confirmada, espera o primeiro encontro",
    objetivo: "Combinar quem conduz do lado do parceiro e o dia do primeiro encontro.",
    pauta: ["Quem do parceiro vai conduzir, com nome e WhatsApp.", "As horas dessa pessoa: de 2 a 4 por semana.", "O dia e o horário fixos dos encontros, a cada duas semanas."],
    entregas: [{ chave: "responsavel", titulo: "Responsável do parceiro escolhido" }, { chave: "horas", titulo: "De 2 a 4 horas por semana combinadas" }, { chave: "primeiro_dia", titulo: "Dia do primeiro encontro combinado" }],
    recado: "a sua empresa está confirmada no Base Ativa. Para começar, preciso de duas coisas: quem da sua equipe vai conduzir com a gente, com 2 a 4 horas por semana, e o melhor dia e horário para um encontro de uma hora a cada duas semanas.",
    pedido: "Escreva o roteiro de uma conversa de 15 minutos para combinar o responsável, as horas e o dia fixo dos encontros.",
  },
  e1: {
    id: "e1", titulo: "Diagnóstico da base", marco: "Diagnóstico", frase: "Entender a base e definir os critérios A, B e C",
    objetivo: "Entender a base que o parceiro tem hoje e definir com ele o que é cliente A, B e C.",
    pauta: ["Tamanho da base: clientes ativos, parados e antigos.", "Por onde ele fala com essa base hoje e com que frequência.", "O que já tentou e o que aconteceu.", "Os critérios de A, B e C: quem decide é o parceiro."],
    entregas: [{ chave: "mapa", titulo: "Mapa da base: tamanho, canais e o que já foi tentado" }, { chave: "criterios", titulo: "Critérios de A, B e C definidos" }],
    recado: "no nosso primeiro encontro do Base Ativa vamos olhar o tamanho da sua base, por onde vocês falam com ela hoje e definir o que é um cliente A, B e C para vocês.",
    preparar: "o número de clientes ativos e parados. Não preciso da lista de nomes, só dos totais",
    pedido: "Monte o roteiro do encontro com perguntas para mapear a base e três opções de critério de A, B e C para este tipo de negócio.",
  },
  e2: {
    id: "e2", titulo: "Categorização", marco: "Categorias", frase: "O parceiro separa a base e a Wise recebe só os totais",
    objetivo: "Conferir a base separada em A, B e C e decidir por qual grupo começar.",
    pauta: ["Os totais de A, B e C.", "As dúvidas de classificação, sem citar nomes.", "O que cada grupo precisa receber.", "Por qual grupo o canal começa."],
    entregas: [{ chave: "base_abc", titulo: "Base inteira separada em A, B e C" }, { chave: "totais", titulo: "Totais de cada grupo registrados aqui" }],
    recado: "no nosso próximo encontro do Base Ativa vamos conferir a sua base separada em A, B e C e escolher por qual grupo começar.",
    preparar: "quantos clientes ficaram em cada grupo. A lista fica com vocês",
    pedido: "Com os totais de A, B e C, sugira por qual grupo começar, o que cada grupo deve receber e o roteiro do encontro.",
  },
  e3: {
    id: "e3", titulo: "Canal e convite", marco: "Canal", frase: "Criar o canal com a base e deixar o convite pronto",
    objetivo: "Criar o canal próprio do parceiro com a base e deixar o convite pronto para enviar.",
    pauta: ["Onde vai ser: comunidade, grupo ou canal do WhatsApp, ou e-mail.", "O nome do canal e a promessa em uma frase.", "Quem escreve, quem responde e as regras.", "O texto do convite e a ordem de envio: primeiro o grupo A."],
    entregas: [{ chave: "canal", titulo: "Canal criado, com nome e regras" }, { chave: "convite", titulo: "Convite pronto para enviar" }],
    recado: "no nosso próximo encontro do Base Ativa vamos criar o canal de vocês com os clientes e deixar o convite pronto.",
    preparar: "duas ou três ideias de nome para o canal e quem da equipe vai cuidar dele",
    pedido: "Sugira cinco nomes para o canal, a frase que explica por que participar, as regras em cinco linhas e o convite para os clientes, em versão curta e longa.",
  },
  e4: {
    id: "e4", titulo: "Oferta e conteúdo", marco: "Conteúdo", frase: "Decidir o que a base recebe e com que frequência",
    objetivo: "Decidir o que a base recebe, com que frequência, e começar a enviar.",
    pauta: ["Quantas pessoas aceitaram o convite e o que responderam.", "Os temas que a base mais pergunta.", "O calendário das próximas quatro semanas, com quem escreve cada um.", "A formação da Wise que entra no calendário: a Wise ensina, o parceiro oferece."],
    entregas: [{ chave: "calendario", titulo: "Calendário de quatro semanas" }, { chave: "primeiro_conteudo", titulo: "Primeiro conteúdo enviado" }, { chave: "formacao", titulo: "Formação da Wise marcada no calendário" }],
    recado: "no nosso próximo encontro do Base Ativa vamos montar o calendário do que os seus clientes vão receber nas próximas quatro semanas, com uma formação dada pela Wise em nome de vocês.",
    preparar: "as perguntas que os clientes mais fazem e quantas pessoas já entraram no canal",
    pedido: "Monte o calendário de quatro semanas com tema, formato, dia e responsável, e escreva os dois primeiros conteúdos.",
  },
  e5: {
    id: "e5", titulo: "Evento marcado", marco: "Evento marcado", frase: "Escolher data, formato e pauta do evento",
    objetivo: "Marcar o evento com a base, com data, formato, pauta e meta de inscritos.",
    pauta: ["Data, lugar e formato. Presencial é o melhor caminho.", "O tema, a fala do parceiro e a fala da Wise.", "Quem convidar. Se há concorrentes diretos na base, o parceiro decide como separar.", "Os custos do evento, que são do parceiro, e a meta: pelo menos 10 pessoas presentes."],
    entregas: [{ chave: "evento_marcado", titulo: "Evento com data, formato e lugar" }, { chave: "evento_pauta", titulo: "Pauta com a fala do parceiro e a da Wise" }],
    recado: "no nosso próximo encontro do Base Ativa vamos marcar o evento com os seus clientes: data, lugar, tema e quem fala.",
    preparar: "duas opções de data e de lugar",
    pedido: "Sugira três temas de evento para esta base, a pauta com horários, com a fala do parceiro e a da Wise, e o convite do evento.",
  },
  e6: {
    id: "e6", titulo: "Preparação final", marco: "Preparação", frase: "Fechar roteiro, divulgação e logística",
    objetivo: "Deixar o evento pronto: roteiro, divulgação e logística.",
    pauta: ["Inscritos até agora e o que falta para passar de 10 presentes.", "O roteiro minuto a minuto.", "Os lembretes: uma semana antes, um dia antes e no dia.", "Lugar, som, tela, café e quem recebe as pessoas."],
    entregas: [{ chave: "roteiro", titulo: "Roteiro do evento fechado" }, { chave: "divulgacao", titulo: "Lembretes escritos e agendados" }, { chave: "logistica", titulo: "Lugar e equipamentos confirmados" }],
    recado: "no nosso próximo encontro do Base Ativa vamos fechar o roteiro, os lembretes e a parte prática do evento.",
    preparar: "quantas pessoas já se inscreveram",
    pedido: "Escreva o roteiro minuto a minuto, os três lembretes para os inscritos e a lista de conferência do dia.",
  },
  evento: {
    id: "evento", titulo: "Evento", marco: "Evento", frase: "O parceiro reúne a base, com a Wise junto",
    objetivo: "Fazer o evento com pelo menos 10 pessoas e combinar o que vem depois.",
    pauta: ["Abertura do parceiro.", "A fala da Wise e a fala do parceiro.", "Conversa com as pessoas: o que mais ajudaria agora.", "O próximo passo de quem participou."],
    entregas: [{ chave: "presenca", titulo: "Número de presentes contado" }, { chave: "retorno", titulo: "Mensagem de agradecimento enviada no canal" }],
    recado: "está chegando o dia do evento com os seus clientes. Vou estar com vocês.",
    preparar: "a confirmação dos inscritos e quem recebe as pessoas na chegada",
    pedido: "Escreva a mensagem de agradecimento para quem foi, a mensagem para quem não foi e a lista do que combinar com o parceiro na semana seguinte.",
  },
  concluido: {
    id: "concluido", titulo: "Concluído", marco: "Concluído", frase: "O canal segue vivo, com um encontro por mês",
    objetivo: "Manter o canal vivo, com um encontro de 45 minutos por mês e uma revisão a cada 6 meses.",
    pauta: ["O que foi enviado no mês e o que a base respondeu.", "Quantas pessoas entraram e saíram do canal.", "Vendas e conversas que nasceram dali.", "O calendário do próximo mês e a próxima formação."],
    entregas: [],
    recado: "vamos marcar o nosso encontro do mês, de 45 minutos, para ver como está o canal com os seus clientes e montar o próximo mês.",
    preparar: "quantas pessoas estão no canal e o que foi enviado neste mês",
    pedido: "Monte a pauta de 45 minutos do encontro do mês e o calendário de conteúdo das próximas quatro semanas.",
  },
};

/** As colunas do quadro, na ordem do programa */
export const COLUNAS_BASE_ATIVA: IdPasso[] = ["proposta", "fila", "e1", "e2", "e3", "e4", "e5", "e6", "evento", "concluido"];
/** As etapas da página do ciclo, depois que ele começa */
export const ETAPAS_CICLO = COLUNAS_BASE_ATIVA.slice(2).map((id) => PASSOS[id]);

export const TIPOS_CANAL: Record<string, string> = {
  comunidade_whatsapp: "Comunidade no WhatsApp", grupo_whatsapp: "Grupo no WhatsApp", canal_whatsapp: "Canal no WhatsApp", email: "E-mail", outro: "Outro",
};
export const MOTIVOS_FALTA: Record<string, string> = {
  indisponibilidade_parceiro: "O parceiro não pôde", indisponibilidade_wise: "A Wise não pôde", outro: "Outro motivo",
};

/** O mínimo de pessoas para o evento valer como prova do canal (playbook, 10.7) */
export const MINIMO_EVENTO = 10;

export const ehEncontro = (id: string) => /^e[1-6]$/.test(id);
export const prontos = (id: IdPasso, entregas: Record<string, unknown>) => PASSOS[id].entregas.filter((e) => entregas[e.chave]).length;

/** "09:30" vira "9h30" */
export function horaCurta(h: string | null | undefined) {
  if (!h) return "";
  const [a, b] = h.split(":");
  return `${Number(a)}h${b === "00" ? "" : b}`;
}

/** "terça-feira, 5 de janeiro, às 9h" */
export function diaDoEncontro(d: string | null | undefined, h?: string | null) {
  if (!d) return "";
  return format(parseISO(`${d}T12:00:00`), "EEEE, d 'de' MMMM", { locale: ptBR }) + (h ? `, às ${horaCurta(h)}` : "");
}

/** "ter, 5 jan, 9h" */
export function diaNoCartao(d: string | null | undefined, h?: string | null) {
  if (!d) return "";
  return format(parseISO(`${d}T12:00:00`), "EEEEEE, d MMM", { locale: ptBR }) + (h ? `, ${horaCurta(h)}` : "");
}

export type Contexto = {
  empresa: string; responsavel: string | null; passo: IdPasso; dia: string | null; hora: string | null;
  base_total: number | null; grupo_a: number | null; grupo_b: number | null; grupo_c: number | null;
  canal_tipo: string | null; canal_nome: string | null; canal_pessoas: number | null;
  evento_data: string | null; evento_formato: string | null; evento_local: string | null; evento_inscritos: number | null; evento_presentes: number | null;
  entregas: Record<string, unknown>; notas: { titulo: string; texto: string }[]; observacao: string | null;
};

/** Mensagem de WhatsApp para o parceiro, no passo de agora */
export function mensagemParceiro(c: Contexto) {
  const p = PASSOS[c.passo];
  const nome = c.responsavel?.trim().split(/\s+/)[0];
  const abre = `Olá${nome ? `, ${nome}` : ""}! Tudo bem?`;
  const quando = c.dia ? (c.passo === "evento" ? `O dia do evento é ${diaDoEncontro(c.dia, c.hora)}.` : `Ficou marcado para ${diaDoEncontro(c.dia, c.hora)}.`) : "";
  const linhas = [abre, "", maiuscula(p.recado)];
  if (quando) linhas.push("", quando);
  if (p.preparar) linhas.push("", `Para aproveitar bem, traga ${p.preparar}.`);
  linhas.push("", c.passo === "proposta" ? "Podemos seguir?" : c.dia ? "Está confirmado para você?" : "Qual dia e horário fica melhor para você?");
  return linhas.join("\n");
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const n = (v: number | null) => (v === null ? null : v.toLocaleString("pt-BR"));

/** Texto pronto para colar no Claude: contexto, números, anotações e o que ele deve devolver */
export function textoParaClaude(c: Contexto) {
  const p = PASSOS[c.passo];
  const numeros = [
    c.base_total !== null && `Base de clientes: ${n(c.base_total)} no total`,
    (c.grupo_a !== null || c.grupo_b !== null || c.grupo_c !== null) && `Classificação: A ${n(c.grupo_a) ?? "sem número"}, B ${n(c.grupo_b) ?? "sem número"}, C ${n(c.grupo_c) ?? "sem número"}`,
    (c.canal_tipo || c.canal_nome) && `Canal: ${[c.canal_nome, c.canal_tipo && TIPOS_CANAL[c.canal_tipo], c.canal_pessoas !== null && `${n(c.canal_pessoas)} pessoas`].filter(Boolean).join(", ")}`,
    c.evento_data && `Evento: ${[data(c.evento_data), c.evento_formato, c.evento_local].filter(Boolean).join(", ")}`,
    c.evento_inscritos !== null && `Inscritos no evento: ${n(c.evento_inscritos)}`,
    c.evento_presentes !== null && `Presentes no evento: ${n(c.evento_presentes)}`,
  ].filter(Boolean) as string[];
  const falta = p.entregas.filter((e) => !c.entregas[e.chave]);
  const blocos = [
    "Você me ajuda a conduzir o Base Ativa, programa em que a Wise Makers acompanha um parceiro por 12 semanas para transformar a carteira dele em uma base ativa: clientes separados em A, B e C, canal próprio, conteúdo com calendário e um evento no fim. São seis encontros de uma hora, um a cada duas semanas. A Wise conduz o método e o parceiro executa entre um encontro e outro.",
    `Empresa: ${c.empresa}${c.responsavel ? `\nResponsável no parceiro: ${c.responsavel}` : ""}`,
    `Passo de agora: ${p.titulo}${c.dia ? `, ${diaDoEncontro(c.dia, c.hora)}` : ""}\nObjetivo: ${p.objetivo}`,
    `Pauta:\n${p.pauta.map((x, i) => `${i + 1}. ${x}`).join("\n")}`,
    falta.length ? `O que ainda precisa sair pronto:\n${falta.map((e) => `* ${e.titulo}`).join("\n")}` : "",
    numeros.length ? `Números do programa:\n${numeros.map((x) => `* ${x}`).join("\n")}` : "Números do programa: ainda não registrados.",
    c.observacao ? `Observação: ${c.observacao}` : "",
    c.notas.length ? `O que já foi anotado:\n${c.notas.map((x) => `* ${x.titulo}: ${x.texto}`).join("\n")}` : "",
    `O que eu preciso:\n${p.pedido} No fim, escreva uma mensagem de WhatsApp para o parceiro com o que ficou combinado e quem faz o quê.`,
    "Regras: português simples, frases curtas, sem travessão e sem emoji. Mensagens começam com \"Olá\". Não invente números, nomes nem resultados: se faltar um dado, me pergunte. Nunca peça a lista de clientes do parceiro, só números somados.",
  ];
  return blocos.filter(Boolean).join("\n\n");
}
