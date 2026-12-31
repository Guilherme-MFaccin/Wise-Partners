import { MODELOS_FUNIL, ORDEM_MODELOS, type ColunaFunil, type ModeloFunil } from "@/lib/funil";
import type { EtapaGuia, ProcessoGuia } from "./tipos";

// Novos parceiros. As taxas de "regra" saem da tabela de chances do funil (docs/metas.md): 5% de chance na primeira coluna, 10% depois do
// primeiro contato, 25% com reunião marcada, 35% com a reunião feita, 60% com a proposta na mesa de quem decide e 85% no fechamento.
// Quem passa de uma etapa para a outra é a chance de uma dividida pela da seguinte.
type Detalhe = Omit<EtapaGuia, "id" | "titulo" | "chegou" | "falta" | "passa">;
const G = "Gerente de parcerias";
const DUAS_PERGUNTAS = "Olá, [nome]! Aqui é [seu nome], da Wise Makers. Recebi o cadastro da [empresa] no Wise Partners. Para eu chegar à nossa conversa com o desenho certo, duas perguntas rápidas: quantas empresas vocês atendem hoje, e qual é a principal solução de vocês? Com isso, mando dois horários para uma conversa de 45 minutos.";
const REUNIAO = ["Confirmar na véspera o horário e quem participa. Quem decide precisa estar na sala.", "Começar por ela: o que faz, quem atende, por onde fala com os clientes e qual a dor que mais escuta.",
  "Mostrar os dois lados: a Wise leva clientes a ela e ela leva clientes à Wise.", "Explicar os níveis, a comissão e o Base Ativa.", "Sair com o próximo passo e a data dele."];

const COMUM: Partial<Record<ColunaFunil, Detalhe>> = {
  chegou: {
    quem: G, segue: { pct: 50, base: "regra" }, tempo: { texto: "Até 1 dia útil", base: "inicial", alerta: 3 },
    precisa: ["Ler o cadastro: o que a empresa vende e quem ela atende.", "Ver se alguém da Wise já conhece a pessoa. Se conhece, a apresentação começa por quem conhece.", "Mandar uma mensagem só, entre 9h e 11h, com um pedido pequeno."],
    sequencia: [
      { dia: 0, quando: "No mesmo dia", canal: "whatsapp", faz: "Primeira mensagem, com as duas perguntas." },
      { dia: 4, quando: "4 dias úteis depois", canal: "ligacao", faz: "Sem resposta, ligue. O segundo contato é sempre por outro canal." },
    ],
    mensagem: DUAS_PERGUNTAS,
    sozinho: "O cadastro feito na página entra aqui sozinho. Quando você toca em Chamar no WhatsApp, o cartão vai para Já chamamos.",
    evite: "Várias mensagens seguidas antes da primeira resposta, e material mandado antes da conversa.",
  },
  chamado: {
    quem: G, segue: { pct: 40, base: "regra" }, tempo: { texto: "Até 4 dias úteis", base: "regra", alerta: 6 },
    precisa: ["Receber a resposta e entender se há interesse.", "Oferecer dois horários, em vez de perguntar quando ela pode.", "Descobrir quem decide e pedir que essa pessoa participe."],
    sequencia: [
      { dia: 4, quando: "4 dias úteis", canal: "ligacao", faz: "Ligue. Em dois minutos explica melhor do que por texto." },
      { dia: 6, quando: "2 dias úteis depois", canal: "whatsapp", faz: "Dois horários para escolher, sem repetir a primeira mensagem." },
      { dia: 10, quando: "4 dias úteis depois", canal: "whatsapp", faz: "Última mensagem: deixe a porta aberta e diga quando volta a falar." },
    ],
    semResposta: "No menu do cartão, escolha Deixar para depois e marque a data de voltar. A conversa é retomada depois de 30 dias.",
    mensagem: "[nome], aqui é [seu nome], da Wise Makers. Mandei uma mensagem na semana passada sobre o Wise Partners. Liguei porque em dois minutos explico melhor do que por texto. Tem um momento agora?",
    sozinho: "Passados 4 dias úteis sem andar, a negociação aparece como parada em Tarefas.",
    evite: "Repetir a mesma mensagem no mesmo canal.",
  },
  reuniao: {
    quem: G, segue: { pct: 70, base: "regra" }, tempo: { texto: "Até 10 dias úteis", base: "regra", alerta: 14 },
    precisa: REUNIAO,
    sequencia: [
      { dia: 0, quando: "Ao marcar", canal: "whatsapp", faz: "Confirme dia, hora, link e quem participa." },
      { dia: 9, quando: "Na véspera", canal: "whatsapp", faz: "Lembrete curto, com o link da reunião." },
      { dia: 10, quando: "Se ela faltar", canal: "ligacao", faz: "Ligue no mesmo dia e remarque para a mesma semana." },
    ],
    semResposta: "Faltou duas vezes: volte para Já chamamos e recomece pela ligação.",
    mensagem: "Olá, [nome]! Nossa conversa sobre o Wise Partners está marcada para [dia], às [hora]. São 45 minutos: quero ouvir como vocês trabalham e mostrar como um leva cliente para o outro. Quem mais decide sobre parcerias aí pode participar?",
    evite: "Mandar apresentação antes. Mostre ao vivo e desenhe junto com ela.",
  },
  conversou: {
    quem: G, segue: { pct: 60, base: "regra" }, tempo: { texto: "Até 5 dias úteis", base: "regra", alerta: 7 },
    precisa: ["Registrar a reunião: quem ela atende, o que vende, quem decide e o que ficou combinado.", "Mandar um resumo de uma página, com o nome dela.", "Se quem decide não estava, oferecer uma segunda conversa com essa pessoa."],
    sequencia: [
      { dia: 0, quando: "No mesmo dia", canal: "whatsapp", faz: "Agradeça e escreva em três linhas o que ficou combinado." },
      { dia: 1, quando: "No dia seguinte", canal: "whatsapp", faz: "Mande o resumo de uma página para ela mostrar a quem decide." },
      { dia: 3, quando: "3 dias úteis", canal: "ligacao", faz: "Pergunte se quem decide já viu e se ofereça para participar da conversa." },
    ],
    mensagem: "Olá, [nome]! Obrigado pela conversa de hoje. Resumindo: [o que ela faz e para quem], [como a Wise leva clientes a ela] e [como ela indica e quanto ganha]. Vou mandar uma página com isso para você mostrar a [quem decide]. Se ajudar, participo dessa conversa.",
    evite: "Terminar a reunião sem data para o próximo passo.",
  },
  decisao: {
    quem: G, segue: { pct: 70, base: "regra" }, tempo: { texto: "Até 5 dias úteis", base: "regra", alerta: 7 },
    precisa: ["Quem decide conhecer as regras, os níveis e a comissão.", "Tirar as dúvidas do contrato antes de mandar o acesso.", "Combinar a data da resposta."],
    sequencia: [
      { dia: 2, quando: "2 dias úteis", canal: "whatsapp", faz: "Pergunte qual dúvida apareceu quando ela mostrou para os sócios." },
      { dia: 5, quando: "5 dias úteis", canal: "ligacao", faz: "Ligue no dia combinado para a resposta." },
      { dia: 8, quando: "3 dias úteis depois", canal: "whatsapp", faz: "Pergunte o que precisaria mudar para fazer sentido." },
    ],
    semResposta: "Se não for a hora, escolha Deixar para depois. Se ela disser não, Sem interesse, com o motivo.",
    mensagem: "Olá, [nome]! Quando vocês conversaram sobre a parceria, que dúvida apareceu? Consigo responder por aqui ou em dez minutos por telefone.",
    sozinho: "Com 7 dias parado nesta etapa, o aviso de negociação parada aparece em Tarefas.",
  },
  acesso: {
    quem: "A empresa, com o gerente por perto", segue: { pct: 85, base: "regra" }, tempo: { texto: "Até 10 dias úteis", base: "regra", alerta: 14 },
    precisa: ["Mandar a mensagem com o login na hora em que ele é criado. A senha não fica guardada.", "Ela entrar e criar a própria senha.", "A pessoa que responde pela empresa ler e aceitar os termos no portal."],
    sequencia: [
      { dia: 0, quando: "No mesmo dia", canal: "whatsapp", faz: "Mande o acesso com a mensagem pronta do portal." },
      { dia: 2, quando: "2 dias úteis", canal: "whatsapp", faz: "Pergunte se conseguiu entrar e ofereça ajuda." },
      { dia: 5, quando: "5 dias úteis", canal: "ligacao", faz: "Entre junto com ela pelo telefone e vá até os termos." },
    ],
    mensagem: "Olá, [nome]! Conseguiu entrar no portal? O primeiro passo é ler e aceitar os termos, na primeira tela. Se quiser, faço isso com você por telefone. Leva uns dez minutos.",
    sozinho: "O aceite move o cartão para Aceitou os termos e começa a contar a data da parceria.",
  },
  termos: {
    quem: "A empresa faz a prova. A Wise monta a página", segue: { pct: 70, base: "inicial" }, tempo: { texto: "Até 14 dias", base: "regra", alerta: 14 },
    precisa: ["Criar o grupo de WhatsApp da parceria.", "A Wise pesquisar o site e as redes e montar a página da empresa na Comunidade. Ela ajusta depois, no perfil.", "Uma pessoa da empresa passar na prova, com 70% de acerto. As seis aulas ajudam e não são obrigatórias."],
    sequencia: [
      { dia: 0, quando: "No mesmo dia", canal: "grupo", faz: "Crie o grupo, dê as boas-vindas e peça logo, imagens e cores." },
      { dia: 2, quando: "2 dias úteis", canal: "grupo", faz: "Mostre a página pronta na Comunidade. É a primeira entrega da Wise." },
      { dia: 5, quando: "5 dias úteis", canal: "whatsapp", faz: "Convide para a prova: é rápida e libera o link para indicar." },
      { dia: 10, quando: "10 dias úteis", canal: "ligacao", faz: "Pergunte o que travou e combine um dia para ela fazer." },
    ],
    mensagem: "Olá, [nome]! A página da [empresa] já está na Comunidade Wise Partners. Veja se mudaria alguma coisa: você mesmo edita no seu perfil. Agora falta só a prova, que libera o seu link para indicar. Quem vai fazer aí na empresa?",
    sozinho: "Quando alguém passa na prova, o certificado e o link saem na hora e o cartão anda.",
  },
  prova: {
    quem: "O parceiro, com o gerente por perto", segue: { pct: 50, base: "inicial" }, tempo: { texto: "Até 90 dias", base: "regra", alerta: 90 },
    precisa: ["Escolher junto com ela três clientes que têm o perfil: pelo menos R$ 300 mil por mês e 2 vendedores.", "Combinar como ela vai apresentar a Wise: pelo link ou em um grupo.", "Contar o que acontece depois da indicação e quando a comissão é paga."],
    sequencia: [
      { dia: 1, quando: "No dia seguinte", canal: "grupo", faz: "Dê os parabéns e peça para ela pensar em três clientes com o perfil." },
      { dia: 5, quando: "5 dias úteis", canal: "reuniao", faz: "Quinze minutos para escolher o primeiro nome e escrever a mensagem." },
      { dia: 20, quando: "Uma vez por mês", canal: "grupo", faz: "Mande um caso parecido com o cliente dela e pergunte de quem ela lembrou." },
    ],
    mensagem: "Olá, [nome]! Parabéns pela prova. O seu link para indicar já está no portal. Pense em três clientes que vendem pelo menos R$ 300 mil por mês e têm dois vendedores ou mais. Podemos escolher o primeiro juntos, em quinze minutos?",
    sozinho: "A primeira indicação, pelo link ou registrada, leva o cartão para Já indicou.",
    evite: "Cobrar quantidade. Uma indicação boa vale mais que uma lista.",
  },
  indicou: {
    quem: G, tempo: { texto: "Sai do quadro depois de 45 dias", base: "regra" },
    precisa: ["Contar ao parceiro cada passo do cliente que ele trouxe.", "Combinar a próxima conversa: a cada 90 dias no Select e a cada 30 no Premium e no Elite.", "Olhar a Base de parceiros: ela diz com quem falar primeiro e o que dizer."],
    sequencia: [
      { dia: 0, quando: "No mesmo dia", canal: "grupo", faz: "Agradeça e diga quando a Wise vai chamar o cliente." },
      { dia: 5, quando: "A cada passo", canal: "grupo", faz: "Conte quando o cliente responde, faz a reunião e recebe o plano." },
    ],
    sozinho: "O parceiro vira Premium quando o primeiro cliente faz a reunião com a Wise.",
  },
};

const DO_MODELO: Record<ModeloFunil, Partial<Record<ColunaFunil, Partial<Detalhe>>>> = {
  parceiro: {},
  instituicao: {
    chegou: {
      segue: { pct: 50, base: "inicial" }, tempo: { texto: "Até 2 dias úteis", base: "inicial", alerta: 4 },
      precisa: ["Descobrir quem cuida de parcerias ou de associados lá dentro.", "Ver se alguém da Wise já conhece a diretoria.", "Pensar em uma ação concreta: palestra, mentoria ou evento para os associados."],
      mensagem: "Olá, [nome]! Aqui é [seu nome], da Wise Makers. Ajudamos indústrias a organizar a área comercial e queremos levar isso aos associados da [instituição], sem custo, em uma palestra ou mentoria. Quem cuida dessa agenda aí?",
    },
    chamado: { segue: { pct: 40, base: "inicial" } },
    reuniao: { segue: { pct: 70, base: "inicial" }, precisa: ["Confirmar na véspera o horário e quem participa.", "Perguntar o que os associados mais pedem e o que a instituição já oferece.", "Mostrar o que a Wise entrega: conteúdo, mentoria e atendimento a quem se interessar.", "Sair com o próximo passo e a data da diretoria."],
      mensagem: "Olá, [nome]! Nossa conversa está marcada para [dia], às [hora]. Quero entender o que os associados mais pedem e desenhar com vocês uma primeira ação. Quem mais participa dessa decisão?" },
    conversou: { segue: { pct: 60, base: "inicial" }, precisa: ["Escrever em uma página o que cada lado entrega.", "Propor uma primeira ação com data.", "Saber quando a diretoria se reúne."],
      mensagem: "Olá, [nome]! Obrigado pela conversa. Escrevi em uma página o que cada lado entrega e a ideia da primeira ação. Quando a diretoria se reúne para aprovar?" },
    decisao: { segue: { pct: 50, base: "inicial" }, tempo: { texto: "Até a reunião da diretoria, em geral 30 dias", base: "inicial", alerta: 30 },
      precisa: ["Saber o dia da reunião da diretoria.", "Oferecer participar para responder às dúvidas.", "Ter uma pessoa lá dentro que defenda a ideia."],
      sequencia: [
        { dia: 1, quando: "No dia seguinte", canal: "whatsapp", faz: "Confirme que a proposta entrou na pauta e em que dia." },
        { dia: 10, quando: "Uma semana antes", canal: "whatsapp", faz: "Pergunte se falta alguma informação para a diretoria." },
        { dia: 20, quando: "No dia seguinte à reunião", canal: "ligacao", faz: "Pergunte o que foi decidido." },
      ] },
    acesso: { segue: { pct: 85, base: "inicial" } },
    termos: {
      quem: G, segue: { pct: 80, base: "inicial" }, tempo: { texto: "Até 30 dias", base: "inicial", alerta: 30 },
      precisa: ["Criar o grupo de WhatsApp da parceria.", "Montar a página da instituição na Comunidade.", "Marcar a primeira ação em conjunto, com data, tema e quem convida."],
      sequencia: [
        { dia: 0, quando: "No mesmo dia", canal: "grupo", faz: "Crie o grupo e agradeça à diretoria." },
        { dia: 5, quando: "5 dias úteis", canal: "reuniao", faz: "Escolha a data e o tema da primeira ação." },
        { dia: 15, quando: "Duas semanas antes", canal: "grupo", faz: "Mande o convite pronto para a instituição divulgar." },
      ],
      mensagem: "Olá, [nome]! Parceria fechada. Vamos marcar a primeira ação com os associados? Tenho duas datas: [data 1] e [data 2]. Mando o convite pronto para vocês divulgarem.",
      sozinho: undefined, evite: undefined,
    },
  },
  cliente: {
    chegou: {
      segue: { pct: 90, base: "inicial" },
      precisa: ["Conferir de qual empresa do grupo ele é cliente e se o contrato está ativo.", "Avisar o consultor que atende esse cliente.", "Chamar no WhatsApp para dizer que o acesso está a caminho."],
      sequencia: [
        { dia: 0, quando: "No mesmo dia", canal: "whatsapp", faz: "Diga que recebeu o cadastro e que vai conferir." },
        { dia: 2, quando: "2 dias úteis", canal: "whatsapp", faz: "Mande o acesso, ou diga o que falta para liberar." },
      ],
      sozinho: "O cadastro feito na página entra aqui sozinho. Quando você toca em Chamar no WhatsApp, o cartão vai para Conferindo.",
      mensagem: "Olá, [nome]! Aqui é [seu nome], da Wise Makers. Recebi o cadastro da [empresa] no Wise Partners. Vou conferir e já mando o acesso.",
      evite: undefined,
    },
    chamado: {
      segue: { pct: 95, base: "inicial" }, tempo: { texto: "Até 2 dias úteis", base: "regra", alerta: 4 },
      precisa: ["Confirmar o contrato com a empresa do grupo.", "Criar o acesso como Cliente da Wise.", "Mandar o login com a mensagem pronta."],
      sequencia: [{ dia: 1, quando: "1 dia útil", canal: "portal", faz: "Confirme o contrato com o consultor do cliente." }, { dia: 2, quando: "2 dias úteis", canal: "whatsapp", faz: "Mande o acesso." }],
      semResposta: "Se o contrato não existir, crie o acesso como Parceiro.", mensagem: undefined, sozinho: undefined, evite: undefined,
    },
    acesso: {
      sequencia: [{ dia: 0, quando: "No mesmo dia", canal: "whatsapp", faz: "Mande o acesso com a mensagem pronta do portal." }, { dia: 2, quando: "2 dias úteis", canal: "whatsapp", faz: "Pergunte se conseguiu entrar e ofereça ajuda." }, { dia: 5, quando: "5 dias úteis", canal: "ligacao", faz: "Entre junto com ele pelo telefone e mostre a Comunidade." }],
      quem: "O cliente, com o consultor por perto", segue: { pct: 80, base: "inicial" }, tempo: { texto: "Até 7 dias", base: "inicial", alerta: 7 },
      precisa: ["Ele entrar e criar a própria senha.", "Conhecer a Comunidade e o que já pode contratar."],
      mensagem: "Olá, [nome]! Conseguiu entrar no portal? Na Comunidade você encontra empresas que a Wise conhece. Se precisar de alguma solução, a gente pede a proposta por você.",
      sozinho: "O primeiro acesso leva o cartão para Já entrou.",
    },
    entrou: {
      quem: "Gerente de parcerias e consultor", segue: { pct: 50, base: "inicial" }, tempo: { texto: "Até 30 dias", base: "inicial", alerta: 30 },
      precisa: ["Perguntar que solução ele está procurando hoje.", "Mostrar quanto ele ganha se indicar um cliente.", "Convidar para aceitar os termos, que também abrem a página dele na Comunidade."],
      sequencia: [
        { dia: 3, quando: "3 dias úteis", canal: "whatsapp", faz: "Pergunte se encontrou o que procurava." },
        { dia: 10, quando: "10 dias úteis", canal: "reuniao", faz: "Na reunião da consultoria, mostre como funciona a indicação." },
        { dia: 20, quando: "20 dias úteis", canal: "whatsapp", faz: "Lembre dos termos e da página na Comunidade." },
      ],
      semResposta: "Tudo bem ele não indicar. O acesso à Comunidade continua.",
      mensagem: "Olá, [nome]! Além de contratar pela Comunidade, você pode ter a página da [empresa] nela e ganhar comissão se indicar um cliente para a Wise. O primeiro passo é aceitar os termos, no portal. Quer que eu mostre?",
      sozinho: "O aceite move o cartão.",
    },
    termos: { segue: { pct: 50, base: "inicial" } },
  },
};

export const etapasDoFunil = (m: ModeloFunil): EtapaGuia[] => MODELOS_FUNIL[m].etapas.map((e) => ({
  id: e.id, titulo: e.titulo, chegou: e.chegou, falta: e.falta, passa: e.passa,
  ...({ quem: G, tempo: { texto: "Uma ação por trimestre", base: "inicial" }, precisa: ["Manter uma ação marcada no calendário.", "Contar à diretoria quantos associados participaram e o que veio depois."],
    sequencia: [{ dia: 0, quando: "Depois de cada ação", canal: "grupo", faz: "Agradeça, conte quem participou e proponha a próxima data." }] } as Detalhe),
  ...COMUM[e.id], ...DO_MODELO[m][e.id],
}));

export const NOVOS_PARCEIROS: ProcessoGuia = {
  id: "novos-parceiros", nome: "Novos parceiros", grupo: "Funis", foto: "candidatos",
  pergunta: "Como uma empresa sai do cadastro e chega à primeira indicação?",
  resumo: "Até o acesso, quem empurra o cartão é a Wise: mensagem, reunião e decisão. Depois do acesso, o cartão anda sozinho com o que a empresa faz no portal.",
  comeca: "A empresa se cadastra na página, vem de uma campanha ou você inclui", termina: "Ela indica o primeiro cliente",
  onde: { rotulo: "Abrir Novos parceiros", to: "/app/candidatos/funil" },
  regras: [
    "Os termos aceitos abrem a página da empresa na Comunidade. A Wise monta e a empresa ajusta depois.",
    "Para indicar, uma pessoa da empresa precisa passar na prova e ter o certificado.",
    "Uma mensagem só por vez, entre 9h e 11h. Follow-up, o contato de retomada, só depois de 4 dias úteis e por outro canal.",
    "Se o parceiro tem o próprio programa de parcerias, peça para entrar no dele em vez de apresentar o nosso.",
  ],
  modelos: ORDEM_MODELOS.map((m) => ({ id: m, nome: MODELOS_FUNIL[m].nome, explica: MODELOS_FUNIL[m].explica, etapas: etapasDoFunil(m) })),
};
