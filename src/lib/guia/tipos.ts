// O Guia (30/12/2026): o passo a passo de cada processo do Wise Partners, em um lugar só. O "i" de cada coluna mostra o resumo daqui e o
// "Saiba mais" abre a página do Guia na parte daquela etapa. Mudou a regra, muda aqui, e o quadro e o Guia mudam juntos.
//
// Todo número aqui é uma meta, nunca um resultado medido. `regra`: já está escrito no playbook, na tabela do funil ou nas rotinas do portal.
// `inicial`: ponto de partida proposto pela Wise enquanto não há histórico, para trocar quando houver.
export type Base = "regra" | "inicial";
export type Canal = "whatsapp" | "ligacao" | "reuniao" | "grupo" | "portal" | "parceiro";
/** Um contato da sequência. dia: em que dia útil da etapa ele acontece, contado do dia em que o cartão entrou (0) */
export type Toque = { dia: number; quando: string; canal: Canal; faz: string };
export type EtapaGuia = {
  id: string; titulo: string;
  /** O que já aconteceu para o cartão estar aqui */
  chegou: string;
  /** O que falta agora, em uma frase */
  falta: string;
  /** O que faz o cartão sair daqui */
  passa?: string;
  quem: string;
  /** Quantos de cada 100 devem seguir para a etapa seguinte */
  segue?: { pct: number; base: Base };
  /** alerta: dias corridos até o cartão ganhar destaque no quadro */
  tempo: { texto: string; base: Base; alerta?: number };
  precisa: string[];
  sequencia: Toque[];
  /** O que fazer quando a sequência termina sem resposta */
  semResposta?: string;
  mensagem?: string;
  sozinho?: string;
  evite?: string;
};
/** Um caminho do processo. Processo com um caminho só tem um modelo, sem escolha na tela */
export type ModeloGuia = { id: string; nome: string; explica?: string; etapas: EtapaGuia[] };
export type ProcessoGuia = {
  id: string; nome: string; grupo: "Consultoria" | "Funis" | "Entrega e dinheiro" | "Rotina";
  /** A pergunta que o capítulo responde */
  pergunta: string;
  resumo: string;
  comeca: string; termina: string;
  onde: { rotulo: string; to: string };
  /** Foto do menu (public/menu) */
  foto: string;
  /** Regras que valem para o processo inteiro */
  regras: string[];
  modelos: ModeloGuia[];
  /** Só o gerente de parcerias trabalha aqui: a Diretoria não vê a tela (Tarefas, Mensagens) */
  rotina?: boolean;
  /** Só quem tem carteira na consultoria integral e a Diretoria */
  carteira?: boolean;
};
