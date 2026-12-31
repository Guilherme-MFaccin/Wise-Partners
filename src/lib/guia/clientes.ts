import { PASSOS_CLIENTE, type PassoCliente } from "@/components/app-parceiro/jornada";
import { COMO_ANDA } from "@/components/oportunidades/clientes";
import type { EtapaGuia, ProcessoGuia } from "./tipos";

// Clientes indicados. Os prazos de "regra" são os que o portal já usa ao criar as tarefas de cada cliente (migração 67).
const D: Record<PassoCliente, Omit<EtapaGuia, "id" | "titulo" | "chegou" | "falta" | "passa">> = {
  indicado: {
    quem: "Quem vende pela Wise", segue: { pct: 95, base: "inicial" }, tempo: { texto: "Até 1 dia útil", base: "regra" },
    precisa: ["Conferir se está no perfil: pelo menos R$ 300 mil por mês e 2 vendedores.", "Perguntar a quem indicou o que o cliente contou e quem decide.", "Chamar o cliente citando quem indicou."],
    sequencia: [{ dia: 0, quando: "No mesmo dia", canal: "parceiro", faz: "Agradeça a indicação e peça o contexto." }, { dia: 1, quando: "1 dia útil", canal: "whatsapp", faz: "Primeira mensagem ao cliente, com o nome do parceiro logo na primeira linha." }],
    mensagem: "Olá, [nome]! Aqui é [seu nome], da Wise Makers. O [quem indicou], da [parceiro], me passou o seu contato e contou que vocês querem vender mais. Começamos com um diagnóstico comercial de 2 horas, sem custo para quem entra nas 50 vagas de consultoria. Qual dia desta semana ou da próxima fica bom?",
    sozinho: "Quem se cadastra pelo link do parceiro entra aqui sozinho. Toque em Atender cliente para criar a página e as tarefas.",
    evite: "Chamar sem dizer quem indicou. O nome do parceiro é o que abre a conversa.",
  },
  sem_resposta: {
    quem: "Quem vende pela Wise", segue: { pct: 70, base: "inicial" }, tempo: { texto: "Até 8 dias úteis, em 4 tentativas", base: "regra" },
    precisa: ["Tentar de novo a cada 2 dias úteis, trocando de canal.", "Na terceira tentativa, pedir ajuda a quem indicou.", "Depois da quarta, decidir: insistir mais tarde ou encerrar."],
    sequencia: [
      { dia: 2, quando: "2 dias úteis", canal: "ligacao", faz: "Segunda tentativa: ligue." },
      { dia: 4, quando: "4 dias úteis", canal: "parceiro", faz: "Terceira: peça ao parceiro para avisar o cliente." },
      { dia: 6, quando: "6 dias úteis", canal: "whatsapp", faz: "Quarta: mensagem curta com dois horários." },
      { dia: 8, quando: "8 dias úteis", canal: "portal", faz: "Sem resposta, leve para Nutrição, com data para voltar." },
    ],
    semResposta: "Em Nutrição, o portal lembra de retomar na data marcada. Conte ao parceiro o que aconteceu.",
    mensagem: "Olá, [nome]! Sei que a semana é corrida. Consigo na [dia 1], às [hora], ou na [dia 2], às [hora]. Qual fica melhor para o diagnóstico?",
    sozinho: "O cartão anda quando o cliente escreve na conversa ligada a ele.",
  },
  reuniao: {
    quem: "Quem vende pela Wise", segue: { pct: 75, base: "inicial" }, tempo: { texto: "Fazer em até 10 dias úteis", base: "regra" },
    precisa: ["Marcar com quem decide e convidar o parceiro que indicou.", "Reler o que o parceiro contou e pesquisar a empresa antes.", "Antes de começar, abrir o acordo da consultoria. Se o cliente ainda não aceitou no portal, ler em voz alta com a gravação ligada e registrar o que ele respondeu.", "Fazer a reunião de 2 horas e dar as 25 notas da matriz 5x5.", "Combinar o grupo, os dados que a empresa vai mandar e o dia da apresentação."],
    sequencia: [
      { dia: 0, quando: "Ao responder", canal: "whatsapp", faz: "Ofereça dois horários e pergunte quem mais participa." },
      { dia: 4, quando: "Na véspera", canal: "whatsapp", faz: "Confirme horário, link e participantes." },
      { dia: 5, quando: "Se faltar", canal: "ligacao", faz: "Ligue no mesmo dia e remarque na mesma semana." },
    ],
    mensagem: "Olá, [nome]! Nosso diagnóstico está marcado para [dia], às [hora]. Vamos passar por como vocês vendem hoje, do primeiro contato ao fechamento. Se os sócios puderem participar, o plano sai muito mais certeiro.",
    sozinho: "Concluir o diagnóstico, com o acordo aceito e as 25 notas, usa uma das 50 vagas e leva o cartão para Faltam informações. Se o cliente faltar, a vaga continua livre.",
  },
  dados: {
    quem: "O cliente manda, a Wise cobra", segue: { pct: 70, base: "inicial" }, tempo: { texto: "Até 5 dias úteis", base: "regra" },
    precisa: ["Criar o grupo com o cliente, o parceiro e a Wise no mesmo dia da reunião.", "Mandar a lista do que falta: vendas, faturamento, motivos de perda e conversas com clientes.", "Oferecer o termo de confidencialidade e combinar a data de entrega."],
    sequencia: [
      { dia: 1, quando: "1 dia útil", canal: "grupo", faz: "Mande a lista de dados e a data combinada." },
      { dia: 3, quando: "3 dias úteis", canal: "grupo", faz: "Diga o que já chegou e o que ainda falta." },
      { dia: 5, quando: "5 dias úteis", canal: "grupo", faz: "Segundo lembrete, com o motivo de cada dado." },
      { dia: 7, quando: "7 dias úteis", canal: "ligacao", faz: "Ligue e pegue as informações junto com ele." },
    ],
    semResposta: "Se faltar pouco, comece o diagnóstico com o que chegou e marque o que ficou em aberto.",
    mensagem: "Olá, pessoal! Para o plano sair com os números de vocês, preciso de quatro coisas: vendas por mês, faturamento, principais motivos de perda e algumas conversas com clientes. O que já chegou: [lista]. O que falta: [lista]. Conseguem até [data]?",
    sozinho: "Pedindo pelo portal, o cartão anda quando os dados essenciais chegam.",
  },
  diagnostico: {
    quem: "Consultor da Wise", segue: { pct: 95, base: "inicial" }, tempo: { texto: "Até 5 dias úteis", base: "regra" },
    precisa: ["Cruzar o que o cliente disse com o que os números mostram.", "Copiar o texto pronto, montar o plano no Claude e colar de volta no portal.", "Conferir o plano: 6 meses, com as tarefas nos 3 primeiros, e as 25 notas da matriz.", "Combinar o dia da apresentação com os sócios."],
    sequencia: [
      { dia: 0, quando: "No mesmo dia", canal: "grupo", faz: "Avise que os dados chegaram e quando o plano fica pronto." },
      { dia: 2, quando: "2 dias úteis", canal: "grupo", faz: "Marque o dia da apresentação com os sócios." },
    ],
    mensagem: "Olá, pessoal! Recebemos tudo. O plano fica pronto até [data]. Vamos marcar a apresentação? Tenho [dia 1] às [hora] e [dia 2] às [hora]. É importante que os sócios participem.",
    sozinho: "Publicar o plano leva o cartão para a etapa seguinte. Quem fez o diagnóstico sozinho já entra aqui, com as respostas prontas no texto para o Claude.",
  },
  apresentar: {
    quem: "Consultor e quem vende pela Wise", segue: { pct: 85, base: "inicial" }, tempo: { texto: "Até 5 dias úteis", base: "inicial" },
    precisa: ["Mostrar os resultados e o que muda nos próximos meses.", "Ensinar a usar o portal: tarefas, aulas e plano.", "Oferecer a consultoria e combinar quando a proposta chega."],
    sequencia: [
      { dia: 4, quando: "Na véspera", canal: "grupo", faz: "Confirme horário e quem participa." },
      { dia: 5, quando: "No dia", canal: "reuniao", faz: "Apresente, abra a conta com o cliente e faça a primeira tarefa junto." },
      { dia: 6, quando: "1 dia útil depois", canal: "grupo", faz: "Mande a proposta por escrito, com as opções." },
    ],
    mensagem: "Olá, pessoal! Amanhã, às [hora], apresentamos o plano de vocês. Vou mostrar o que encontramos, o que fazer primeiro e como acompanhar tudo no portal.",
    evite: "Mandar o plano antes da reunião. Sem a conversa, ele vira um documento parado.",
  },
  primeiro_uso: {
    quem: "O cliente, com o consultor por perto", segue: { pct: 70, base: "inicial" }, tempo: { texto: "Até 7 dias", base: "inicial" },
    precisa: ["O cliente entrar na conta.", "Abrir a primeira aula ou marcar a primeira tarefa."],
    sequencia: [
      { dia: 1, quando: "1 dia útil", canal: "grupo", faz: "Mande o link da primeira tarefa." },
      { dia: 3, quando: "3 dias úteis", canal: "whatsapp", faz: "Pergunte a quem cuida do comercial se conseguiu entrar." },
      { dia: 5, quando: "5 dias úteis", canal: "ligacao", faz: "Entre junto e faça a primeira tarefa pelo telefone." },
    ],
    mensagem: "Olá, [nome]! A primeira tarefa do plano leva poucos minutos e já ajuda na semana. Conseguiu entrar no portal? Se travar em alguma coisa, me chame aqui.",
    sozinho: "A primeira aula aberta ou tarefa mexida move o cartão.",
  },
  em_uso: {
    quem: "O cliente, com o consultor", segue: { pct: 60, base: "inicial" }, tempo: { texto: "6 meses de plano, com as tarefas nos 3 primeiros", base: "regra" },
    precisa: ["Fazer as tarefas de cada semana.", "Conferir os resultados todo mês e ajustar o plano.", "Contar ao parceiro como o cliente dele está indo."],
    sequencia: [
      { dia: 5, quando: "Toda semana", canal: "grupo", faz: "Comente o que foi feito e o que vem agora." },
      { dia: 15, quando: "Parado há 15 dias", canal: "ligacao", faz: "Ligue para quem decide e pergunte o que mudou." },
      { dia: 20, quando: "Uma vez por mês", canal: "parceiro", faz: "Conte ao parceiro um avanço do cliente." },
    ],
    mensagem: "Olá, [nome]! Vi que a tarefa [tarefa] ainda está aberta. O que travou? Podemos resolver em dez minutos.",
    sozinho: "Com aulas e tarefas feitas, o cartão vai para Concluiu. Se a venda do projeto não acontecer, o cliente continua aqui até o fim dos 6 meses.",
  },
  concluiu: {
    quem: "Consultor e gerente de parcerias", tempo: { texto: "Conversa em até 5 dias úteis", base: "inicial" },
    precisa: ["Mostrar o antes e o depois, com os números da empresa.", "Conversar sobre como continuar. O portal avisa 30 dias antes do fim e, no último dia, mostra ao cliente o resumo e o convite.", "Pedir um depoimento e perguntar quem mais ele conhece com o mesmo problema."],
    sequencia: [{ dia: 1, quando: "1 dia útil", canal: "grupo", faz: "Dê os parabéns e marque a conversa de resultados." }, { dia: 5, quando: "5 dias úteis", canal: "reuniao", faz: "Mostre o resultado e combine o próximo ciclo." }, { dia: 6, quando: "No dia seguinte", canal: "parceiro", faz: "Conte ao parceiro como terminou." }],
    mensagem: "Olá, [nome]! Vocês terminaram o plano. Quero mostrar como estavam no começo e como estão agora. Tem meia hora nesta semana?",
  },
};

const VENDA: EtapaGuia[] = [
  { id: "venda-proposta", titulo: "Proposta", chegou: "O cliente viu o plano e pediu a proposta.", falta: "Mandar por escrito e acompanhar até a resposta.", passa: "ele responder", quem: "Quem vende pela Wise",
    segue: { pct: 50, base: "inicial" }, tempo: { texto: "Mandar em 1 dia útil", base: "regra" },
    precisa: ["Mandar a proposta com as opções, o prazo e a data de início.", "Registrar o valor na página do cliente.", "Perguntar quem mais participa da decisão."],
    sequencia: [
      { dia: 1, quando: "1 dia útil", canal: "grupo", faz: "Mande a proposta por escrito." },
      { dia: 3, quando: "3 dias úteis", canal: "whatsapp", faz: "Mostre de novo um resultado do diagnóstico ou um caso parecido." },
      { dia: 8, quando: "5 dias úteis depois", canal: "ligacao", faz: "Proponha uma conversa rápida com os sócios." },
      { dia: 13, quando: "5 dias úteis depois", canal: "whatsapp", faz: "Pergunte se a prioridade mudou." },
      { dia: 20, quando: "7 dias úteis depois", canal: "whatsapp", faz: "Pergunte o que precisaria mudar na proposta." },
    ],
    semResposta: "Mande uma mensagem de encerramento, sem cobrança, e leve para Nutrição com data de volta.",
    mensagem: "Olá, [nome]! O que falta para vocês decidirem sobre a proposta? Se ajudar, faço uma conversa de vinte minutos com os sócios e respondo tudo de uma vez.",
    evite: "Perguntar só se ele já viu. Leve sempre uma informação nova." },
  { id: "venda-negociacao", titulo: "Negociação", chegou: "Ele quer fechar e está acertando os detalhes.", falta: "Resolver condições e data de início.", passa: "ele assinar", quem: "Quem vende pela Wise",
    segue: { pct: 80, base: "inicial" }, tempo: { texto: "Uma conversa a cada 2 dias úteis", base: "regra" },
    precisa: ["Anotar cada objeção e a resposta dada.", "Fechar valor, prazo e dia de começar."],
    sequencia: [{ dia: 2, quando: "A cada 2 dias úteis", canal: "ligacao", faz: "Resolva um ponto por vez, por voz." }] },
  { id: "venda-fechada", titulo: "Fechada", chegou: "O cliente contratou.", falta: "Registrar a venda e começar.", quem: "Quem vende pela Wise",
    tempo: { texto: "Começo marcado em 2 dias úteis", base: "regra" },
    precisa: ["Registrar valor mensal, prazo e início. A comissão do parceiro sai desses números.", "Marcar a primeira visita.", "Contar ao parceiro que fechou."],
    sequencia: [{ dia: 1, quando: "1 dia útil", canal: "parceiro", faz: "Agradeça e conte o que foi contratado." }, { dia: 2, quando: "2 dias úteis", canal: "grupo", faz: "Marque o início com o cliente." }],
    sozinho: "O portal cria as tarefas e calcula a comissão." },
];

export const etapaDoCliente = (id: PassoCliente): EtapaGuia => {
  const a = COMO_ANDA[id];
  return { id, titulo: PASSOS_CLIENTE.find((p) => p.id === id)!.titulo, chegou: a.ja, falta: a.falta, passa: a.passa || undefined, ...D[id] };
};
export const CLIENTES_INDICADOS: ProcessoGuia = {
  id: "clientes-indicados", nome: "Clientes indicados", grupo: "Funis", foto: "clientes",
  pergunta: "Como a Wise cuida de cada cliente que um parceiro trouxe?",
  resumo: "Nove etapas, da indicação até o cliente terminar o plano. O parceiro vê o mesmo quadro no portal dele, então cada atraso aparece para ele também.",
  comeca: "O parceiro indica, ou o cliente se cadastra pelo link", termina: "O cliente termina as aulas e as tarefas do plano",
  onde: { rotulo: "Abrir Clientes indicados", to: "/app/oportunidades/wise" },
  regras: [
    "O cliente está no perfil com pelo menos R$ 300 mil por mês e 2 vendedores.",
    "Conte ao parceiro cada passo. É o que faz ele indicar de novo.",
    "Ninguém arrasta o cartão: registre o que aconteceu na página do cliente e ele anda.",
    "A indicação fica protegida por 180 dias desde a última interação.",
  ],
  modelos: [
    { id: "programa", nome: "O programa", explica: "As nove colunas do quadro", etapas: PASSOS_CLIENTE.map((p) => etapaDoCliente(p.id)) },
    { id: "venda", nome: "A venda", explica: "Corre ao mesmo tempo, na página do cliente", etapas: VENDA },
  ],
};
