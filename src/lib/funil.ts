// Funil de cadastros (01/2027, migração 106). A mesma lógica do RFP: cada tipo de empresa entra por um processo próprio, e a coluna diz o que
// já aconteceu e existe só para esperar a ação que leva à seguinte. chegou: o que trouxe a empresa até aqui; falta: quem faz o quê agora;
// passa: o que muda de coluna. A coluna de cada empresa vem pronta do banco (funil_entrada).
export type ModeloFunil = "parceiro" | "instituicao" | "cliente" | "comunidade";
export type ColunaFunil = "chegou" | "chamado" | "reuniao" | "conversou" | "decisao" | "acesso" | "entrou" | "termos" | "prova" | "indicou" | "ativa" | "pagina";
export type EtapaEntrada = {
  id: ColunaFunil; titulo: string; chegou: string; falta: string; passa?: string;
  /** Anda sozinha, por um fato do portal: ninguém arrasta para cá */
  fixa?: boolean;
  /** Última coluna: a entrada terminou */
  fim?: boolean;
};
export type EntradaFunil = {
  tipo: "cadastro" | "empresa"; id: string; nome: string; logo_caminho: string | null; modelo: ModeloFunil; coluna: ColunaFunil; etapa: string;
  situacao: "andando" | "pausa" | "saiu"; desde: string | null; contato: string | null; email: string | null; whatsapp: string | null; campanha: string | null;
  responsavel: string | null; passo: string | null; passo_data: string | null; nutricao_ate: string | null; motivo_perda: string | null;
  conta_criada: boolean; pode_apagar: boolean;
};

const chegou = (falta: string): EtapaEntrada => ({
  id: "chegou", titulo: "Chegou agora", chegou: "Se cadastrou pela página, veio de uma campanha ou foi você que incluiu.", falta, passa: "a primeira mensagem sair",
});
const reuniao: EtapaEntrada = {
  id: "reuniao", titulo: "Reunião marcada", chegou: "A empresa respondeu e aceitou conversar.", falta: "Fazer a reunião e entender os clientes que ela atende.", passa: "a reunião acontecer",
};
const prova: EtapaEntrada = {
  id: "prova", titulo: "Passou na prova", fixa: true, chegou: "Tem o certificado e o link para indicar.", falta: "Ajudar a escolher o primeiro cliente para indicar.", passa: "ela indicar alguém",
};
const indicou: EtapaEntrada = {
  id: "indicou", titulo: "Já indicou", fixa: true, fim: true, chegou: "Trouxe o primeiro cliente. A entrada termina aqui.", falta: "Daqui em diante, acompanhe em Clientes.",
};

export const MODELOS_FUNIL: Record<ModeloFunil, { nome: string; explica: string; etapas: EtapaEntrada[] }> = {
  parceiro: {
    nome: "Parceiros", explica: "Vai indicar clientes para a Wise",
    etapas: [
      chegou("Chamar no WhatsApp, de preferência no mesmo dia."),
      { id: "chamado", titulo: "Já chamamos", chegou: "A Wise mandou a primeira mensagem.", falta: "A empresa responder e escolher um horário.", passa: "a reunião ficar marcada" },
      reuniao,
      { id: "conversou", titulo: "Conversa feita", chegou: "A Wise já sabe quem ela atende e o que ela vende.", falta: "Levar a proposta de parceria a quem decide.", passa: "a proposta chegar a quem decide" },
      { id: "decisao", titulo: "Decidindo", chegou: "Quem decide conhece as regras e os ganhos.", falta: "Tirar as dúvidas e combinar uma data para a resposta.", passa: "ela dizer sim e receber o acesso" },
      { id: "acesso", titulo: "Recebeu o acesso", fixa: true, chegou: "O login já existe.", falta: "Ela entrar e aceitar os termos, ali mesmo no portal.", passa: "ela aceitar os termos" },
      { id: "termos", titulo: "Aceitou os termos", fixa: true, chegou: "É parceira, no nível Aspirante.", falta: "Ela fazer a prova. São seis aulas curtas para quem quiser estudar antes.", passa: "ela passar na prova" },
      prova, indicou,
    ],
  },
  instituicao: {
    nome: "Instituições", explica: "Associação, sindicato, parque ou escola que abre portas",
    etapas: [
      chegou("Descobrir quem cuida de parcerias lá dentro."),
      { id: "chamado", titulo: "Já chamamos", chegou: "A Wise falou com alguém da instituição.", falta: "Chegar a quem decide e marcar a conversa.", passa: "a reunião ficar marcada" },
      reuniao,
      { id: "conversou", titulo: "Conversa feita", chegou: "A Wise sabe o que a instituição quer para os associados.", falta: "Escrever o que cada lado entrega.", passa: "a proposta chegar a quem decide" },
      { id: "decisao", titulo: "Em aprovação", chegou: "A proposta está com a diretoria dela.", falta: "Acompanhar a data da reunião que aprova.", passa: "ela aprovar e receber o acesso" },
      { id: "acesso", titulo: "Recebeu o acesso", fixa: true, chegou: "O login já existe.", falta: "Ela entrar e aceitar os termos.", passa: "ela aceitar os termos" },
      { id: "termos", titulo: "Aceitou os termos", fixa: true, chegou: "A parceria está formalizada.", falta: "Marcar a primeira ação em conjunto.", passa: "a parceria começar" },
      { id: "ativa", titulo: "Parceria ativa", fixa: true, fim: true, chegou: "Já aconteceu a primeira ação. A entrada termina aqui.", falta: "Manter uma ação no calendário." },
    ],
  },
  cliente: {
    nome: "Clientes da Wise", explica: "Já comprou de uma empresa do grupo e entra como Aspirante",
    etapas: [
      chegou("Conferir o contrato ativo com a empresa do grupo."),
      { id: "chamado", titulo: "Conferindo", chegou: "A Wise já falou com o cliente.", falta: "Confirmar de qual empresa do grupo ele é cliente e criar o acesso.", passa: "o acesso ser criado" },
      { id: "acesso", titulo: "Recebeu o acesso", fixa: true, chegou: "O login já existe.", falta: "Ele entrar pela primeira vez.", passa: "ele entrar no portal" },
      { id: "entrou", titulo: "Já entrou", fixa: true, chegou: "Conhece a Comunidade e já pode contratar.", falta: "Mostrar quanto ele ganha se indicar um cliente.", passa: "ele aceitar os termos" },
      { id: "termos", titulo: "Aceitou os termos", fixa: true, chegou: "Agora também é parceiro.", falta: "Ele fazer a prova.", passa: "ele passar na prova" },
      prova, indicou,
    ],
  },
  comunidade: {
    nome: "Comunidade", explica: "Só quer aparecer na vitrine, sem indicar",
    etapas: [
      chegou("Ver o que ela vende e se combina com a Comunidade."),
      { id: "chamado", titulo: "Conferindo", chegou: "A Wise já falou com a empresa.", falta: "Reunir site, logo e fotos, e criar o acesso.", passa: "o acesso ser criado" },
      { id: "acesso", titulo: "Recebeu o acesso", fixa: true, chegou: "O login já existe.", falta: "Ela entrar pela primeira vez.", passa: "ela entrar no portal" },
      { id: "entrou", titulo: "Já entrou", fixa: true, chegou: "Conhece o portal.", falta: "Publicar a página dela.", passa: "a página ir para a vitrine" },
      { id: "pagina", titulo: "Página no ar", fixa: true, fim: true, chegou: "Quem visita a Comunidade já encontra a empresa. A entrada termina aqui.", falta: "Convidar para indicar clientes também." },
    ],
  },
};
export const ORDEM_MODELOS: ModeloFunil[] = ["parceiro", "cliente", "comunidade", "instituicao"];
const ORDEM: ColunaFunil[] = ["chegou", "chamado", "reuniao", "conversou", "decisao", "acesso", "entrou", "termos", "prova", "indicou", "ativa", "pagina"];

/** A coluna do quadro daquele modelo. Um fato que o modelo não usa (reunião com um cliente, por exemplo) fica na coluna anterior mais próxima. */
export function colunaNoModelo(modelo: ModeloFunil, coluna: ColunaFunil): ColunaFunil {
  const ids = MODELOS_FUNIL[modelo].etapas.map((e) => e.id);
  for (let i = ORDEM.indexOf(coluna); i >= 0; i--) if (ids.includes(ORDEM[i])) return ORDEM[i];
  return ids[0];
}

// Para onde o cartão vai no banco quando alguém o arrasta. Do acesso em diante ninguém arrasta: é o fato que move.
const NA_EMPRESA: Partial<Record<ColunaFunil, string>> = { chegou: "sem_contato", chamado: "contato_feito", reuniao: "reuniao_agendada", conversou: "reuniao_realizada", decisao: "proposta_decisor" };
const NO_CADASTRO: Partial<Record<ColunaFunil, string>> = { chegou: "fila", chamado: "contatado", reuniao: "reuniao_marcada" };
export type Movimento = { faz: "etapa"; etapa: string } | { faz: "situacao"; situacao: string } | { faz: "aprovar" } | { faz: "nada"; motivo: string };
export function mover(x: Pick<EntradaFunil, "tipo" | "modelo" | "coluna">, destino: ColunaFunil): Movimento {
  const alvo = MODELOS_FUNIL[x.modelo].etapas.find((e) => e.id === destino);
  if (!alvo) return { faz: "nada", motivo: "Esta coluna não faz parte do caminho desta empresa." };
  const atual = MODELOS_FUNIL[x.modelo].etapas.find((e) => e.id === colunaNoModelo(x.modelo, x.coluna));
  if (atual?.fixa) return { faz: "nada", motivo: "Depois do acesso, o cartão anda sozinho com o que a empresa faz no portal." };
  if (alvo.fixa) return destino === "acesso" ? { faz: "aprovar" } : { faz: "nada", motivo: `Ninguém move para "${alvo.titulo}": acontece sozinho quando a empresa chega lá.` };
  if (x.tipo === "cadastro") return NO_CADASTRO[destino] ? { faz: "situacao", situacao: NO_CADASTRO[destino]! } : { faz: "aprovar" };
  return { faz: "etapa", etapa: NA_EMPRESA[destino]! };
}
