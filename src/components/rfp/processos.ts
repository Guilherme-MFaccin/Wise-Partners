// Processos de venda do RFP (24/12/2026, migração 99). Cada etiqueta de empresa aponta para um processo no banco (categorias.processo_venda)
// e o processo diz as colunas do quadro. A chave de cada etapa é a mesma do banco (rfp_etapas_do_processo): o teste rfp_processos confere.
//
// Lógica das colunas (SIPOC): a coluna diz o que já foi entregue e existe só para esperar a ação que leva à seguinte. A saída de uma é a
// entrada da outra. Por isso cada etapa tem: chegou (o que trouxe o cliente até aqui), falta (quem faz o quê agora) e passa (o que muda de coluna).
export type ProcessoVenda = "sistema" | "projeto" | "instalacao" | "caso" | "consultoria" | "criacao" | "vaga" | "geral";
export type ChaveEtapa = "convite" | "reuniao" | "demonstracao" | "instalado" | "levantamento" | "escopo" | "visita" | "projeto" | "documentos"
  | "analise" | "diagnostico" | "ideia" | "proposta" | "contratado";
export type EtapaVenda = {
  chave: ChaveEtapa; titulo: string;
  /** Nome curto, para a trilha e a linha de etapas */
  curto: string;
  chegou: string; falta: string; passa?: string;
  /** Uma frase para o cartão */
  frase: string;
  /** O que a Wise pergunta ao cliente quando o fornecedor está nesta etapa */
  pergunta: string;
};
export type Processo = { id: ProcessoVenda; nome: string; etapas: EtapaVenda[] };

const convite = (falta: string, passa: string): EtapaVenda => ({
  chave: "convite", titulo: "Convite recebido", curto: "Convite", chegou: "A Wise indicou a sua empresa para este cliente.", falta, passa,
  frase: "Falta a primeira conversa", pergunta: "já conversaram com eles? Tem alguma data marcada?",
});
const proposta = (titulo = "Proposta enviada", curto = "Proposta"): EtapaVenda => ({
  chave: "proposta", titulo, curto, chegou: "O cliente recebeu o preço, o prazo e as condições.",
  falta: "O cliente decide. Pergunte se ficou alguma dúvida e combine uma data para a resposta.", passa: "o cliente disser sim",
  frase: "O cliente está decidindo", pergunta: "a proposta já foi avaliada? Ficou alguma dúvida?",
});
const contratado = (falta: string): EtapaVenda => ({
  chave: "contratado", titulo: "Contratado", curto: "Contrato", chegou: "O cliente escolheu a sua empresa. A venda termina aqui.", falta,
  frase: "O cliente escolheu você", pergunta: "",
});
const PROPOSTA_CHEGOU = "A proposta já chegou?";

export const PROCESSOS: Record<ProcessoVenda, Processo> = {
  sistema: {
    id: "sistema", nome: "Sistema pronto",
    etapas: [
      convite("Você conversa com o cliente e entende o que ele precisa resolver.", "a conversa acontecer"),
      { chave: "reuniao", titulo: "Conversa feita", curto: "Conversa", chegou: "Você já sabe o que o cliente precisa resolver.",
        falta: "Você mostra o sistema funcionando, com exemplos do negócio dele.", passa: "o cliente assistir à demonstração",
        frase: "Falta mostrar o sistema", pergunta: "depois da primeira conversa, já marcaram a demonstração?" },
      { chave: "demonstracao", titulo: "Demonstração feita", curto: "Demonstração", chegou: "O cliente viu o sistema funcionando.",
        falta: "Você libera o sistema para o cliente testar. Se ele não precisar de teste, mande a proposta direto.", passa: "o cliente começar a usar",
        frase: "Falta liberar o teste", pergunta: "o que acharam da demonstração? Já começaram a testar?" },
      { chave: "instalado", titulo: "Em teste", curto: "Teste", chegou: "O cliente está usando o sistema.",
        falta: "Você acompanha o uso, tira as dúvidas e manda a proposta.", passa: "a proposta chegar ao cliente",
        frase: "Em uso, falta a proposta", pergunta: `como está sendo usar o sistema? ${PROPOSTA_CHEGOU}` },
      proposta(), contratado("Combine a data da instalação e o treinamento da equipe."),
    ],
  },
  projeto: {
    id: "projeto", nome: "Projeto de tecnologia sob medida",
    etapas: [
      convite("Você conversa com o cliente e entende qual é o problema.", "a conversa acontecer"),
      { chave: "reuniao", titulo: "Conversa feita", curto: "Conversa", chegou: "Você entendeu qual é o problema.",
        falta: "O cliente mostra como trabalha hoje: sistemas, planilhas e passo a passo.", passa: "você terminar esse levantamento",
        frase: "Falta o levantamento", pergunta: "já mostraram a eles como vocês trabalham hoje e quais sistemas usam?" },
      { chave: "levantamento", titulo: "Levantamento feito", curto: "Levantamento", chegou: "Você conhece o processo e os sistemas do cliente.",
        falta: "Você escreve o que será feito, o que fica de fora e em quanto tempo. O cliente lê e aprova.", passa: "o cliente aprovar o escopo",
        frase: "Falta aprovar o escopo", pergunta: "já receberam o escopo, com o que será feito? Estão de acordo?" },
      { chave: "escopo", titulo: "Escopo aprovado", curto: "Escopo", chegou: "O cliente concordou com o que será feito.",
        falta: "Você calcula o preço do que foi aprovado e manda a proposta.", passa: "a proposta chegar ao cliente",
        frase: "Falta a proposta", pergunta: PROPOSTA_CHEGOU.toLowerCase() },
      proposta(), contratado("Combine a data de início e quem do cliente acompanha o projeto."),
    ],
  },
  instalacao: {
    id: "instalacao", nome: "Equipamento com visita técnica",
    etapas: [
      convite("Você conversa com o cliente e entende o que ele quer instalar ou melhorar.", "a conversa acontecer"),
      { chave: "reuniao", titulo: "Conversa feita", curto: "Conversa", chegou: "Você sabe o que o cliente quer instalar ou melhorar.",
        falta: "Vocês marcam a visita e você conhece o local.", passa: "a visita técnica acontecer",
        frase: "Falta a visita técnica", pergunta: "já marcaram a visita técnica?" },
      { chave: "visita", titulo: "Visita técnica feita", curto: "Visita técnica", chegou: "Você viu o local, mediu e anotou o que já existe.",
        falta: "Você prepara o projeto, com equipamentos e prazo. O cliente vê e aprova.", passa: "o cliente aprovar o projeto",
        frase: "Falta aprovar o projeto", pergunta: "como foi a visita técnica? Já receberam o projeto?" },
      { chave: "projeto", titulo: "Projeto aprovado", curto: "Projeto", chegou: "O cliente concordou com o que será instalado.",
        falta: "Você fecha o preço de equipamentos e serviço e manda o orçamento.", passa: "o orçamento chegar ao cliente",
        frase: "Falta o orçamento", pergunta: "o orçamento já chegou?" },
      proposta("Orçamento enviado", "Orçamento"), contratado("Combine a data da instalação e o que o local precisa ter pronto."),
    ],
  },
  caso: {
    id: "caso", nome: "Análise de caso",
    etapas: [
      convite("Você conversa com o cliente e entende a situação.", "a conversa acontecer"),
      { chave: "reuniao", titulo: "Conversa feita", curto: "Conversa", chegou: "Você entendeu a situação do cliente.",
        falta: "O cliente manda os documentos e os dados que você pediu.", passa: "você receber tudo o que precisa",
        frase: "Faltam os documentos do cliente", pergunta: "já mandaram os documentos que eles pediram?" },
      { chave: "documentos", titulo: "Documentos recebidos", curto: "Documentos", chegou: "Você tem o que precisa para analisar.",
        falta: "Você analisa o caso e explica ao cliente os caminhos possíveis.", passa: "você apresentar a análise",
        frase: "Falta apresentar a análise", pergunta: "já apresentaram a análise do caso?" },
      { chave: "analise", titulo: "Análise apresentada", curto: "Análise", chegou: "O cliente conhece os caminhos e os riscos de cada um.",
        falta: "Você manda a proposta para o caminho que ele escolheu.", passa: "a proposta chegar ao cliente",
        frase: "Falta a proposta", pergunta: `o que acharam da análise? ${PROPOSTA_CHEGOU}` },
      proposta(), contratado("Combine a assinatura do contrato e a data de início."),
    ],
  },
  consultoria: {
    id: "consultoria", nome: "Consultoria e treinamento",
    etapas: [
      convite("Você conversa com quem decide e entende o que ele quer mudar.", "a conversa acontecer"),
      { chave: "reuniao", titulo: "Conversa feita", curto: "Conversa", chegou: "Você sabe o que o cliente quer mudar.",
        falta: "Você ouve a equipe, olha os números e apresenta o que encontrou.", passa: "o cliente receber o diagnóstico",
        frase: "Falta o diagnóstico", pergunta: "já apresentaram o diagnóstico?" },
      { chave: "diagnostico", titulo: "Diagnóstico apresentado", curto: "Diagnóstico", chegou: "O cliente viu o que precisa mudar e em que ordem.",
        falta: "Você manda a proposta com o plano de trabalho, o prazo e o preço.", passa: "a proposta chegar ao cliente",
        frase: "Falta a proposta", pergunta: `o que acharam do diagnóstico? ${PROPOSTA_CHEGOU}` },
      proposta(), contratado("Combine a data de início e quem da equipe participa."),
    ],
  },
  criacao: {
    id: "criacao", nome: "Marketing e criação",
    etapas: [
      { ...convite("Você conversa com o cliente e escreve o briefing, o resumo do pedido: objetivo, público, prazo e verba.", "o cliente confirmar o briefing"),
        pergunta: "já conversaram com eles sobre o que vocês querem?" },
      { chave: "reuniao", titulo: "Briefing fechado", curto: "Briefing", chegou: "O cliente confirmou o resumo do que ele quer.",
        falta: "Você apresenta a ideia, com referências e o que será entregue.", passa: "o cliente aprovar a ideia",
        frase: "Falta apresentar a ideia", pergunta: "já apresentaram a ideia? O que acharam?" },
      { chave: "ideia", titulo: "Ideia aprovada", curto: "Ideia", chegou: "O cliente gostou do caminho.",
        falta: "Você manda o orçamento com as entregas, o prazo e o preço.", passa: "o orçamento chegar ao cliente",
        frase: "Falta o orçamento", pergunta: "o orçamento já chegou?" },
      proposta("Orçamento enviado", "Orçamento"), contratado("Combine a data de início e quem aprova cada entrega."),
    ],
  },
  vaga: {
    id: "vaga", nome: "Recrutamento",
    etapas: [
      convite("Você conversa com o cliente e define a vaga: função, salário e o que o candidato precisa ter.", "o cliente confirmar o perfil da vaga"),
      { chave: "reuniao", titulo: "Perfil da vaga fechado", curto: "Perfil da vaga", chegou: "O cliente confirmou quem ele procura.",
        falta: "Você manda a proposta com o preço, o prazo e as condições da busca.", passa: "a proposta chegar ao cliente",
        frase: "Falta a proposta", pergunta: PROPOSTA_CHEGOU.toLowerCase() },
      proposta(), contratado("Combine a data dos primeiros candidatos."),
    ],
  },
  geral: {
    id: "geral", nome: "Venda simples",
    etapas: [
      convite("Você conversa com o cliente e entende o que ele precisa.", "a conversa acontecer"),
      { chave: "reuniao", titulo: "Conversa feita", curto: "Conversa", chegou: "Você sabe o que o cliente precisa.",
        falta: "Você manda a proposta com o preço, o prazo e as condições.", passa: "a proposta chegar ao cliente",
        frase: "Falta a proposta", pergunta: PROPOSTA_CHEGOU.toLowerCase() },
      proposta(), contratado("Combine a data de início."),
    ],
  },
};
/** Playbook, 8.5: três opções por pedido, para o cliente comparar */
export const PROPOSTAS_POR_PEDIDO = "três";
export const LISTA_PROCESSOS = Object.values(PROCESSOS);
export const processoDe = (id: string | null | undefined): Processo => PROCESSOS[id as ProcessoVenda] ?? PROCESSOS.geral;
