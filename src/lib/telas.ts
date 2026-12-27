import { matchPath } from "react-router-dom";
import {
  Award, BadgeCheck, BarChart3, Bell, BookOpen, Building2, Calculator, CalendarCheck, Check, ClipboardCheck, ClipboardList, Coins, Copy, Eye, FileCheck2, FileText,
  FolderOpen, GraduationCap, Handshake, Image, KeyRound, Link2, ListChecks, Lock, Megaphone, MessageCircle, MousePointerClick, Palette, PenLine, PlayCircle, Receipt, Reply, Scale, Search,
  Send, Sparkles, Store, Target, TrendingUp, UserCircle, UserPlus, Users, type LucideIcon,
} from "lucide-react";

// O que cada tela do portal quer da pessoa (01/2027): o banner que abre a tela, o texto curto do "i" no menu e a explicação completa do "i"
// dentro da tela, com um esquema. Um lugar só, por público, porque a mesma tela fala de um jeito com o parceiro, de outro com a empresa que
// veio pelo link dele e de outro com o time da Wise. O layout desenha o banner (src/components/layout/TopoDaTela.tsx); a tela que tem um
// número ou uma situação para contar troca o texto com <BannerDaTela>. Valores em dinheiro nunca ficam aqui: vêm do banco, na própria tela.

export type Publico = "parceiro" | "empresa" | "wise";
export type Passo = { icone: LucideIcon; titulo: string; texto?: string };
export type Esquema = { titulo: string; tipo: "passos" | "partes"; itens: Passo[] };
export type AcaoBanner = { rotulo: string; to: string }; // "#tela" desce até o conteúdo
export type TextoBanner = { foto: string; titulo: string; texto: string; acao?: AcaoBanner };
export type Tela = {
  rotas: string[]; nome: string;
  /** null: a tela tem capa própria */
  banner: TextoBanner | null;
  paragrafos: string[]; esquema: Esquema;
};

const NA_TELA = "#tela";
const f = (nome: string) => `/banners/${nome}.webp`;

// O projeto de consultoria visto pela empresa (01/2027): iguais para a empresa do parceiro e para o cliente da Wise
const PROJETO: Tela[] = [
  {
    rotas: ["/parceiro/objetivos"], nome: "Objetivos",
    banner: { foto: f("conquista"), titulo: "Aonde a empresa quer chegar, com número", texto: "Cada objetivo do plano tem resultados para medir. É assim que dá para saber se está funcionando.", acao: { rotulo: "Ver os objetivos", to: NA_TELA } },
    paragrafos: [
      "Um objetivo diz aonde a empresa quer chegar. Os resultados embaixo dele são a prova: um número que sobe ou desce, ou uma entrega que fica pronta. Muita gente conhece esse jeito de trabalhar pela sigla OKR.",
      "Eles já vêm prontos do plano. Quando chegar a hora de medir, o portal avisa: abra, escreva o número de hoje e pronto.",
    ],
    esquema: { titulo: "Como um objetivo anda", tipo: "passos", itens: [
      { icone: Target, titulo: "O objetivo", texto: "Aonde a empresa quer chegar." },
      { icone: BarChart3, titulo: "Os resultados", texto: "O número de hoje e a meta." },
      { icone: PenLine, titulo: "A medição", texto: "Toda semana, quinzena ou mês." },
      { icone: TrendingUp, titulo: "O avanço", texto: "No ritmo, em atenção ou alcançado." },
    ] },
  },
  {
    rotas: ["/parceiro/cronograma"], nome: "Cronograma",
    banner: { foto: f("roteiro"), titulo: "O plano inteiro no calendário", texto: "Cada tarefa na semana dela, com o que depende de quê e o que já passou do prazo.", acao: { rotulo: "Ver o cronograma", to: NA_TELA } },
    paragrafos: [
      "São as mesmas tarefas da aba Tarefas, agora no tempo. A linha de hoje mostra onde a empresa deveria estar.",
      "Precisou mudar uma data? No computador, arraste a barra. No celular, toque nela e troque o prazo. O prazo combinado no plano continua marcado.",
    ],
    esquema: { titulo: "Como ler", tipo: "partes", itens: [
      { icone: CalendarCheck, titulo: "A barra", texto: "Do dia em que começa ao prazo." },
      { icone: Link2, titulo: "A linha entre barras", texto: "Uma tarefa que espera a outra." },
      { icone: Check, titulo: "As cores", texto: "Feita, fazendo, a fazer ou atrasada." },
    ] },
  },
  {
    rotas: ["/parceiro/resultados"], nome: "Resultados",
    banner: { foto: f("resultados"), titulo: "O antes e o depois das vendas", texto: "Quanto a empresa vendia, quanto vende agora e quanto cada vendedor traz.", acao: { rotulo: "Ver os números", to: NA_TELA } },
    paragrafos: [
      "Mande a planilha de vendas dos 12 meses antes do plano e, depois, a de cada mês que fechar. O portal faz as contas: faturamento, vendedores, valor médio da venda e propostas que viram pedido.",
      "Só a conta principal da empresa e a Wise veem os valores. O parceiro que indicou vocês só vê o percentual de crescimento, e só se a empresa deixar.",
    ],
    esquema: { titulo: "Do arquivo ao resultado", tipo: "passos", itens: [
      { icone: FolderOpen, titulo: "Mande as vendas", texto: "Planilha ou mês digitado." },
      { icone: Eye, titulo: "Confira", texto: "Os totais aparecem antes de salvar." },
      { icone: TrendingUp, titulo: "Compare", texto: "Antes do plano e com o plano." },
    ] },
  },
  {
    rotas: ["/parceiro/resultados/relatorio"], nome: "Relatório do projeto",
    banner: { foto: f("plano"), titulo: "O projeto em uma folha", texto: "As vendas, os objetivos e as tarefas, prontos para a reunião com os sócios.", acao: { rotulo: "Abrir o relatório", to: NA_TELA } },
    paragrafos: ["O relatório junta o que está em Resultados, Objetivos e Cronograma, sempre com os números de hoje.", "Baixe em PDF para mandar aos sócios ou imprimir."],
    esquema: { titulo: "O que entra", tipo: "partes", itens: [
      { icone: BarChart3, titulo: "As vendas", texto: "Antes e agora." },
      { icone: Target, titulo: "Os objetivos", texto: "O avanço de cada um." },
      { icone: ListChecks, titulo: "As tarefas", texto: "O que foi feito e o que vem." },
    ] },
  },
];

// ------------------------------------------------------------------ parceiro (e cliente da Wise, que usa o portal do parceiro)
const PARCEIRO: Tela[] = [
  ...PROJETO,
  {
    rotas: ["/parceiro/tornar-se-parceiro"], nome: "Tornar-se parceiro",
    banner: { foto: f("parceria"), titulo: "A sua empresa também pode indicar", texto: "Você já conhece o trabalho da Wise por dentro. Apresente outra empresa que precisa vender mais e ganhe quando ela fechar.", acao: { rotulo: "Ver os passos", to: NA_TELA } },
    paragrafos: [
      "Quem é atendido pela Wise Makers também pode ser parceiro. A sua empresa apresenta outra que precisa vender mais, a Wise conduz a venda e o trabalho, e a sua empresa recebe o que está combinado nos termos.",
      "São dois passos: ler e aceitar os termos, e passar na prova da Formação. Basta uma pessoa da empresa fazer a prova, e as aulas ajudam quem quiser se preparar.",
      "Nada muda na consultoria. As tarefas, o plano e o levantamento continuam no menu, e as abas de parceiro entram junto.",
    ],
    esquema: { titulo: "De cliente a parceiro", tipo: "passos", itens: [
      { icone: FileCheck2, titulo: "Aceite os termos", texto: "Leia, preencha os dados da empresa e aceite aqui mesmo." },
      { icone: GraduationCap, titulo: "Passe na prova", texto: "O certificado sai na hora." },
      { icone: Store, titulo: "Use as abas de parceiro", texto: "Indicar, Clientes indicados, Comunidade e Minha parceria." },
    ] },
  },
  {
    rotas: ["/parceiro/contrato"], nome: "Termos",
    banner: { foto: f("termos"), titulo: "O combinado da nossa parceria", texto: "Tudo o que a sua empresa e a Wise Makers acertaram, em um só lugar, para consultar quando quiser.", acao: { rotulo: "Indicar um cliente", to: "/parceiro/indicar" } },
    paragrafos: [
      "O Wise Partners é o programa de parceria da Wise Makers. A sua empresa apresenta clientes que precisam vender mais, a Wise conduz a venda e o trabalho, e a sua empresa recebe o que está combinado nos termos.",
      "Os termos vêm primeiro porque são eles que protegem você: dizem quanto a indicação rende, por quanto tempo o cliente fica registrado como seu e o que cada lado faz. A leitura é curta e o aceite é feito aqui mesmo, sem imprimir nada.",
      "Depois do aceite você já pode passar o contato de um cliente. Quem faz a prova da Formação recebe também o certificado e o link da própria página.",
    ],
    esquema: { titulo: "Do aceite ao primeiro cliente", tipo: "passos", itens: [
      { icone: FileCheck2, titulo: "Aceite os termos", texto: "É o que oficializa a parceria e libera a indicação." },
      { icone: GraduationCap, titulo: "Passe na prova", texto: "As aulas ajudam e são opcionais. O certificado sai na hora." },
      { icone: Link2, titulo: "Receba o seu link", texto: "Uma página pronta, com a marca da sua empresa." },
      { icone: Send, titulo: "Indique", texto: "Mande o link ou passe o contato. A Wise faz o resto." },
    ] },
  },
  {
    rotas: ["/parceiro/curso", "/parceiro/curso/:trilha"], nome: "Formação",
    banner: { foto: "/landing/aula-bant.webp", titulo: "Tire o seu certificado e libere o seu link", texto: "Uma prova rápida mostra que você sabe para quem indicar a Wise. As aulas são curtas e estão aqui embaixo para ajudar.", acao: { rotulo: "Começar agora", to: NA_TELA } },
    paragrafos: [
      "Aqui você aprende o que a Wise Makers faz, para que tipo de empresa ela serve e como apresentar isso em uma conversa comum, sem precisar vender.",
      "A prova vem primeiro. Se você já conhece a Wise, responda direto. Se não conhece, veja as aulas em vídeo na ordem que preferir e volte para a prova quando quiser. Dá para tentar de novo.",
      "Passando, o certificado é seu, com código de verificação, e a sua empresa recebe o link da página para mandar aos clientes.",
    ],
    esquema: { titulo: "Como funciona a Formação", tipo: "passos", itens: [
      { icone: PlayCircle, titulo: "Veja as aulas que quiser", texto: "Vídeos curtos, com resumo em texto." },
      { icone: ClipboardCheck, titulo: "Responda a prova", texto: "Uma pergunta por vez, com o resultado no fim." },
      { icone: Award, titulo: "Baixe o certificado", texto: "Em PDF, com o seu nome." },
      { icone: Link2, titulo: "Use o seu link", texto: "Ele aparece na aba Indicar." },
    ] },
  },
  {
    rotas: ["/parceiro/indicar"], nome: "Indicar",
    banner: { foto: "/landing/evento.webp", titulo: "Conhece uma empresa que precisa vender mais?", texto: "Apresente essa empresa à Wise Makers. Você abre a porta e a Wise conduz a conversa, a proposta e o trabalho.", acao: { rotulo: "Indicar agora", to: NA_TELA } },
    paragrafos: [
      "Esta é a aba mais importante do portal. É por aqui que você leva um cliente, um fornecedor ou um conhecido até a Wise Makers.",
      "Há dois caminhos e você escolhe o que for mais fácil. Um é mandar a sua página: a empresa se cadastra sozinha e fica registrada como sua. O outro é passar o contato: você escreve o nome e o telefone, e a Wise procura a empresa em seu nome.",
      "Depois disso, a empresa aparece na aba Clientes indicados, onde você acompanha cada passo sem precisar perguntar.",
    ],
    esquema: { titulo: "O caminho de uma indicação", tipo: "passos", itens: [
      { icone: Send, titulo: "Você indica", texto: "Pelo link da sua página ou passando o contato." },
      { icone: MessageCircle, titulo: "A Wise conversa", texto: "Primeiro contato, reunião e diagnóstico." },
      { icone: Handshake, titulo: "O cliente fecha", texto: "A Wise apresenta a proposta e começa o trabalho." },
      { icone: Coins, titulo: "Você recebe", texto: "Conforme os termos aceitos pela sua empresa." },
    ] },
  },
  {
    rotas: ["/parceiro/clientes"], nome: "Clientes indicados",
    banner: { foto: f("clientes"), titulo: "Quem você já levou para a Wise Makers", texto: "Cada empresa que você apresenta aparece aqui, do primeiro contato ao resultado. Quanto mais você indica, mais este quadro trabalha por você.", acao: { rotulo: "Indicar mais um cliente", to: "/parceiro/indicar" } },
    paragrafos: [
      "Estes não são os clientes da sua empresa. São as empresas que você apresentou à Wise Makers, para a Wise ajudar a vender mais. Quem chegou pelo link da sua página também entra aqui, e quem a Wise apresentou para você aparece junto.",
      "O quadro mostra em que pé está cada uma. Você não precisa mover nada: a Wise atualiza conforme avança. O aviso \"Responda\" no cartão quer dizer que falta uma informação sua.",
      "Toque no cartão para ver a história completa daquele cliente e uma mensagem pronta para dar um empurrão pelo WhatsApp. Quando houver comissão, ela aparece embaixo do quadro.",
    ],
    esquema: { titulo: "De quem é cada parte", tipo: "passos", itens: [
      { icone: UserPlus, titulo: "Você apresenta a empresa", texto: "Pela aba Indicar." },
      { icone: MessageCircle, titulo: "A Wise entra em contato", texto: "O cartão aparece na coluna Indicado." },
      { icone: ClipboardCheck, titulo: "A Wise faz o diagnóstico", texto: "Reunião, informações e apresentação dos resultados." },
      { icone: TrendingUp, titulo: "O cliente segue no programa", texto: "O cartão anda até a coluna Concluiu." },
    ] },
  },
  {
    rotas: ["/parceiro/clientes/:id"], nome: "Um cliente indicado",
    banner: { foto: "/landing/evento.webp", titulo: "Acompanhe este cliente de perto", texto: "Veja o que já aconteceu, o que a Wise está fazendo agora e o que vem depois.", acao: { rotulo: "Ver o andamento", to: NA_TELA } },
    paragrafos: [
      "Esta tela conta a história de uma empresa que você indicou: quando ela entrou, com quem a Wise falou e qual é o próximo passo.",
      "Se a empresa parou de responder, um recado seu costuma valer mais que três da Wise. Por isso a mensagem já vem pronta: é só tocar em Mandar e escolher o contato no WhatsApp.",
    ],
    esquema: { titulo: "O que você encontra aqui", tipo: "partes", itens: [
      { icone: MessageCircle, titulo: "Mensagem pronta", texto: "Para lembrar o cliente pelo WhatsApp." },
      { icone: ListChecks, titulo: "Linha do tempo", texto: "O que já foi feito e o que falta." },
      { icone: Coins, titulo: "O seu ganho", texto: "Aparece quando há uma venda em andamento." },
      { icone: Reply, titulo: "Conte o andamento", texto: "Quando a Wise precisa de uma informação sua." },
    ] },
  },
  {
    rotas: ["/parceiro/catalogo"], nome: "Comunidade",
    banner: { foto: f("comunidade"), titulo: "Um time de especialistas à sua disposição", texto: "Empresas de vendas, tecnologia, marketing e gestão que já fazem parte do Wise Partners. Encontre quem resolve e deixe a apresentação com a Wise.", acao: { rotulo: "Encontrar uma empresa", to: NA_TELA } },
    paragrafos: [
      "A Comunidade reúne todas as empresas do Wise Partners. Quando a sua empresa, ou um cliente seu, precisar de um sistema, de uma agência ou de uma consultoria, comece por aqui.",
      "Escreva o que você precisa na busca ou toque em uma dor, como \"organizar os leads\". Os filtros ajudam a afinar e podem ser recolhidos para você ver só as empresas.",
      "Gostou de uma? Abra a página dela e fale com a Wise pelo botão do WhatsApp. O seu gerente de parcerias entende o que você precisa, chama a empresa e conduz o pedido de proposta. Assim você compara com calma e não precisa negociar sozinho.",
    ],
    esquema: { titulo: "Da busca à proposta", tipo: "passos", itens: [
      { icone: Search, titulo: "Busque", texto: "Pelo nome, pela dor ou pela categoria." },
      { icone: Eye, titulo: "Conheça", texto: "O que a empresa faz, para quem e como trabalha." },
      { icone: MessageCircle, titulo: "Fale com a Wise", texto: "O seu gerente de parcerias recebe o interesse." },
      { icone: Handshake, titulo: "Compare e contrate", texto: "As propostas aparecem em Contratações." },
    ] },
  },
  {
    rotas: ["/parceiro/catalogo/:id"], nome: "A página de uma empresa",
    banner: null,
    paragrafos: [
      "Esta é a página de uma empresa da Comunidade: o que ela faz, para quem, como trabalha e o que já entregou.",
      "Para seguir com ela, use o botão do WhatsApp. A conversa é com a Wise, que conhece a sua conta, reúne o que você precisa e pede a proposta à empresa. Você acompanha tudo em Contratações.",
    ],
    esquema: { titulo: "Se você gostou desta empresa", tipo: "passos", itens: [
      { icone: MessageCircle, titulo: "Avise a Wise", texto: "O botão já leva a mensagem com o nome da empresa." },
      { icone: ClipboardList, titulo: "Conte o que precisa", texto: "A Wise transforma em um pedido de proposta." },
      { icone: Scale, titulo: "Compare", texto: "As propostas aparecem lado a lado em Contratações." },
    ] },
  },
  {
    rotas: ["/parceiro/tarefas"], nome: "Tarefas",
    banner: { foto: f("tarefas"), titulo: "Um passo por semana muda o seu resultado", texto: "O plano da sua empresa já está dividido em tarefas curtas, com responsável, prazo e o jeito de fazer.", acao: { rotulo: "Ver o que fazer agora", to: NA_TELA } },
    paragrafos: [
      "Aqui está o plano da sua empresa em partes pequenas. Cada tarefa diz o que fazer, quem cuida, até quando e como fazer, com a aula certa quando ela existe.",
      "Comece pelas que vencem primeiro. Ao terminar, marque como feita: é assim que a Wise vê o avanço e sabe onde ajudar.",
    ],
    esquema: { titulo: "O ciclo de uma tarefa", tipo: "passos", itens: [
      { icone: ListChecks, titulo: "Abra a tarefa", texto: "Veja o que é e até quando." },
      { icone: BookOpen, titulo: "Siga o como fazer", texto: "Passo a passo, com a aula quando houver." },
      { icone: Check, titulo: "Marque como feita", texto: "O plano avança e a próxima aparece." },
    ] },
  },
  {
    rotas: ["/parceiro/plano"], nome: "Meu plano",
    banner: { foto: f("plano"), titulo: "O caminho para vender mais", texto: "Onde a sua empresa está, aonde quer chegar e o que fazer em cada mês.", acao: { rotulo: "Abrir as tarefas", to: "/parceiro/tarefas" } },
    paragrafos: [
      "O plano nasce do diagnóstico que a Wise fez com a sua empresa. Ele explica o que encontramos, o que decidimos e a ordem do trabalho, mês a mês.",
      "Use esta tela para entender o porquê. Para o dia a dia, use Tarefas, onde o plano vira ação.",
    ],
    esquema: { titulo: "Como o plano se liga ao resto", tipo: "passos", itens: [
      { icone: ClipboardCheck, titulo: "Diagnóstico", texto: "A conversa e os números da empresa." },
      { icone: Target, titulo: "Plano", texto: "As decisões e a meta de cada mês." },
      { icone: ListChecks, titulo: "Tarefas", texto: "O que fazer em cada semana." },
      { icone: TrendingUp, titulo: "Resultado", texto: "O que mudou, medido com você." },
    ] },
  },
  {
    rotas: ["/parceiro/contratacoes"], nome: "Contratações",
    banner: { foto: f("contratacoes"), titulo: "O que mais a sua empresa precisa resolver?", texto: "A Comunidade tem empresas de vendas, tecnologia, marketing e gestão. A Wise ajuda você a comparar e a escolher.", acao: { rotulo: "Escolher na Comunidade", to: "/parceiro/catalogo" } },
    paragrafos: [
      "Esta aba é para quando a sua empresa é quem compra. Precisa de um CRM, de uma agência ou de um sistema de gestão? O pedido fica aqui, com as empresas que estão concorrendo e a proposta de cada uma.",
      "Você não precisa procurar fornecedor sozinho. Conte à Wise o que precisa resolver. Ela escolhe as empresas da Comunidade que atendem, organiza as conversas e coloca as propostas lado a lado para você decidir.",
      "Não confunda com a aba RFP: lá é quando a sua empresa é quem vende.",
    ],
    esquema: { titulo: "Como uma contratação acontece", tipo: "passos", itens: [
      { icone: MessageCircle, titulo: "Você conta o que precisa", texto: "Pela Comunidade ou direto com a Wise." },
      { icone: Users, titulo: "A Wise chama as empresas", texto: "Só as que atendem ao que você pediu." },
      { icone: Scale, titulo: "Você compara", texto: "Propostas, preços e próximos passos no mesmo lugar." },
      { icone: Handshake, titulo: "Você escolhe", texto: "E o serviço fica em Já contratados." },
    ] },
  },
  {
    rotas: ["/parceiro/contratacoes/:id"], nome: "Uma contratação",
    banner: { foto: f("contratacoes"), titulo: "Compare com calma e escolha bem", texto: "As empresas que concorrem estão lado a lado, com a proposta e o próximo passo de cada uma.", acao: { rotulo: "Ver quem está concorrendo", to: NA_TELA } },
    paragrafos: [
      "Aqui fica tudo sobre um serviço que a sua empresa está contratando: o que foi pedido, quem está concorrendo e em que ponto está cada conversa.",
      "Quando as propostas chegarem, a Wise ajuda você a comparar. A decisão é sempre sua.",
    ],
    esquema: { titulo: "O que olhar antes de decidir", tipo: "partes", itens: [
      { icone: ClipboardList, titulo: "O pedido", texto: "O que a sua empresa precisa resolver." },
      { icone: Users, titulo: "Quem concorre", texto: "Uma empresa por cartão." },
      { icone: FileText, titulo: "As propostas", texto: "O valor e o que está incluído." },
      { icone: MessageCircle, titulo: "A Wise", texto: "Para tirar dúvida antes de fechar." },
    ] },
  },
  {
    rotas: ["/parceiro/rfp"], nome: "RFP",
    banner: { foto: f("rfp"), titulo: "Clientes que podem contratar a sua empresa", texto: "A Wise chama a sua empresa quando um cliente precisa do que você vende. Uma página completa ajuda você a ser lembrado.", acao: { rotulo: "Melhorar a minha página", to: "/parceiro/ficha" } },
    paragrafos: [
      "RFP é a sigla em inglês para pedido de proposta. Esta aba é para quando a sua empresa é quem vende: um cliente da Wise procura uma solução e a sua empresa é convidada a apresentar a dela.",
      "Cada cartão é um cliente. O quadro mostra em que etapa está a sua conversa com ele, do convite até a escolha.",
      "O que mais ajuda a ser convidado é ter a página na Comunidade completa, com o que você faz e para quem. É ela que a Wise e os clientes consultam.",
    ],
    esquema: { titulo: "Do convite à escolha", tipo: "passos", itens: [
      { icone: Bell, titulo: "Você recebe o convite", texto: "Com o que o cliente precisa." },
      { icone: CalendarCheck, titulo: "Conversa e demonstração", texto: "Você mostra como resolve." },
      { icone: FileText, titulo: "Você manda a proposta", texto: "O cliente compara com as outras." },
      { icone: BadgeCheck, titulo: "O cliente escolhe", texto: "E você é avisado do resultado." },
    ] },
  },
  {
    rotas: ["/parceiro/rfp/:id"], nome: "Um pedido de proposta",
    banner: { foto: f("rfp"), titulo: "Mostre por que a sua empresa é a escolha certa", texto: "Entenda o que o cliente precisa e responda rápido. Quem responde primeiro conversa com mais calma.", acao: { rotulo: "Ver o que o cliente pediu", to: NA_TELA } },
    paragrafos: [
      "Aqui está um cliente que quer ouvir a sua proposta: o que ele precisa, quem fala por ele e em que etapa vocês estão.",
      "Mantenha a Wise informada do que combinou. É ela quem acompanha o cliente e ajuda a decisão a sair.",
    ],
    esquema: { titulo: "O que fazer aqui", tipo: "partes", itens: [
      { icone: ClipboardList, titulo: "Leia o pedido", texto: "O problema e o que não pode faltar." },
      { icone: MessageCircle, titulo: "Fale com a Wise", texto: "Para entender o momento do cliente." },
      { icone: FileText, titulo: "Prepare a proposta", texto: "Clara, com valor e prazo." },
      { icone: ListChecks, titulo: "Acompanhe a etapa", texto: "A linha do tempo mostra o que falta." },
    ] },
  },
  {
    rotas: ["/parceiro/parceria"], nome: "Empresa",
    banner: { foto: f("empresa"), titulo: "A sua empresa no Wise Partners", texto: "O seu nível, a sua marca e quem da equipe usa o portal.", acao: { rotulo: "Completar a minha página", to: "/parceiro/ficha" } },
    paragrafos: [
      "Aqui fica tudo o que é da sua empresa: o nível no programa, a identidade visual, a página que as outras empresas veem na Comunidade e as contas de quem usa o portal.",
      "Uma página completa, com logo e banner, passa confiança para quem pensa em contratar você. Vale começar por ela.",
    ],
    esquema: { titulo: "O que você cuida aqui", tipo: "partes", itens: [
      { icone: Award, titulo: "Nível", texto: "Onde a empresa está e o que falta para subir." },
      { icone: Palette, titulo: "Identidade visual", texto: "Logo, banner e cores." },
      { icone: Store, titulo: "Página na Comunidade", texto: "Como as outras empresas veem a sua." },
      { icone: Users, titulo: "Contas", texto: "Uma para cada pessoa." },
    ] },
  },
  {
    rotas: ["/parceiro/ficha"], nome: "Página na Comunidade",
    banner: { foto: f("empresa"), titulo: "A sua vitrine para a Comunidade", texto: "É por esta página que clientes e parceiros decidem chamar a sua empresa. Deixe claro o que você resolve.", acao: { rotulo: "Editar a minha página", to: NA_TELA } },
    paragrafos: [
      "Esta é a página da sua empresa na Comunidade, do jeito que as outras empresas veem.",
      "Para mudar, toque no texto ou na imagem e escreva por cima. Você também escolhe que partes aparecem. Conte o que faz, para quem e um resultado que possa provar.",
    ],
    esquema: { titulo: "Uma boa página em quatro passos", tipo: "passos", itens: [
      { icone: Image, titulo: "Logo e banner", texto: "A primeira coisa que as pessoas veem." },
      { icone: PenLine, titulo: "O que você resolve", texto: "Em uma frase que o cliente diria." },
      { icone: BadgeCheck, titulo: "Uma prova", texto: "Um caso, um número real ou um depoimento." },
      { icone: Eye, titulo: "Confira", texto: "Veja como os outros veem antes de salvar." },
    ] },
  },
  {
    rotas: ["/parceiro/marca"], nome: "Identidade visual",
    banner: { foto: f("ajustes"), titulo: "A sua marca em tudo o que o cliente vê", texto: "O logo, o banner e as cores daqui aparecem na sua página de indicação e na Comunidade.", acao: { rotulo: "Ajustar a minha marca", to: NA_TELA } },
    paragrafos: [
      "O logo, o banner e as cores que você define aqui vestem a página que você manda aos clientes e a página da sua empresa na Comunidade.",
      "Se uma cor deixar o texto difícil de ler, o portal ajusta o tom sozinho. Prefira o logo em fundo transparente.",
    ],
    esquema: { titulo: "Onde a sua marca aparece", tipo: "partes", itens: [
      { icone: Link2, titulo: "Página de indicação", texto: "A que você manda aos clientes." },
      { icone: Store, titulo: "Comunidade", texto: "O cartão e a página da empresa." },
      { icone: Building2, titulo: "Área do cliente", texto: "De quem chegou pelo seu link." },
    ] },
  },
  {
    rotas: ["/parceiro/contas"], nome: "Contas da empresa",
    banner: { foto: f("equipe"), titulo: "Mais gente indicando, mais resultado", texto: "Cada pessoa da equipe com a própria conta, a própria foto e as próprias indicações.", acao: { rotulo: "Ver as contas", to: NA_TELA } },
    paragrafos: [
      "Cada conta é de uma pessoa, com nome, e-mail e senha próprios. Assim dá para saber quem indicou cada cliente e ninguém precisa dividir senha.",
      "Quem administra a empresa vê todas as contas e quantas indicações cada pessoa fez.",
    ],
    esquema: { titulo: "Quem faz o quê", tipo: "partes", itens: [
      { icone: KeyRound, titulo: "Administrador", texto: "Vê as contas e os números de cada uma." },
      { icone: UserCircle, titulo: "Cada pessoa", texto: "Indica com o próprio nome." },
    ] },
  },
  {
    rotas: ["/parceiro/pedidos"], nome: "Pedidos recebidos",
    banner: { foto: f("pedidos"), titulo: "Tem gente querendo falar com você", texto: "Quem se interessou pela sua empresa na Comunidade aparece aqui.", acao: { rotulo: "Ver os pedidos", to: NA_TELA } },
    paragrafos: [
      "Aqui ficam os pedidos de contato que a sua empresa recebeu pela Comunidade.",
      "Os interesses novos passam primeiro pela Wise, que entende o que o cliente precisa e chama a sua empresa para o pedido de proposta. Eles aparecem na aba RFP.",
    ],
    esquema: { titulo: "Como um interesse chega até você", tipo: "passos", itens: [
      { icone: Eye, titulo: "Alguém vê a sua página", texto: "Na Comunidade." },
      { icone: MessageCircle, titulo: "Fala com a Wise", texto: "Que entende o que a pessoa precisa." },
      { icone: ClipboardList, titulo: "Você é convidado", texto: "O pedido aparece na aba RFP." },
    ] },
  },
  {
    rotas: ["/parceiro/regras"], nome: "Nível e regras",
    banner: { foto: f("conquista"), titulo: "Suba de nível e ganhe mais espaço", texto: "Cada cliente que você traz aproxima a sua empresa do próximo nível, com mais apoio e mais visibilidade.", acao: { rotulo: "Ver o que falta", to: NA_TELA } },
    paragrafos: [
      "O programa tem três níveis: Select, Premium e Elite. A empresa começa como Aspirante e vira Select ao aceitar os termos e passar na prova.",
      "Esta tela mostra em que nível a sua empresa está, o que ele dá e o que falta para o próximo. A subida é automática quando os requisitos se completam.",
    ],
    esquema: { titulo: "A escada do programa", tipo: "passos", itens: [
      { icone: FileCheck2, titulo: "Aspirante", texto: "Acabou de entrar." },
      { icone: GraduationCap, titulo: "Select", texto: "Aceitou os termos e passou na prova." },
      { icone: TrendingUp, titulo: "Premium", texto: "Um cliente indicado fez a primeira reunião com a Wise." },
      { icone: Award, titulo: "Elite", texto: "O nível mais alto, para quem já trouxe contratos." },
    ] },
  },
  {
    rotas: ["/parceiro/wise-makers"], nome: "O que a Wise faz",
    banner: { foto: "/landing/equipe.webp", titulo: "Entenda a Wise em poucos minutos", texto: "O que ela entrega, para quem é e como falar dela sem precisar vender.", acao: { rotulo: "Indicar um cliente", to: "/parceiro/indicar" } },
    paragrafos: ["Um resumo do que a Wise Makers faz: organiza a área comercial de empresas que precisam vender mais, com método, rotina e gente treinada.", "Use antes de uma conversa com um cliente, para lembrar os sinais de que ele precisa da Wise."],
    esquema: { titulo: "Antes de indicar", tipo: "partes", itens: [
      { icone: Target, titulo: "Para quem é", texto: "O perfil de empresa que a Wise atende." },
      { icone: Sparkles, titulo: "O que ela entrega", texto: "O que muda na empresa." },
      { icone: MessageCircle, titulo: "Como falar", texto: "Uma frase simples para abrir a conversa." },
    ] },
  },
  {
    rotas: ["/parceiro/conta"], nome: "Minha conta",
    banner: { foto: f("cadastros"), titulo: "Uma conta com a sua cara", texto: "Nome, foto e telefone certos ajudam a Wise e os clientes a saberem com quem estão falando.", acao: { rotulo: "Conferir os meus dados", to: NA_TELA } },
    paragrafos: ["Esta conta é sua, e não da empresa. O nome e a foto aparecem para a Wise e para quem trabalha com você.", "Confirme o e-mail e o telefone: é por eles que você recupera a senha e recebe os avisos. A aparência clara ou escura também se escolhe aqui."],
    esquema: { titulo: "O que você ajusta aqui", tipo: "partes", itens: [
      { icone: UserCircle, titulo: "Nome e foto", texto: "Como as pessoas reconhecem você." },
      { icone: MessageCircle, titulo: "E-mail e telefone", texto: "Confirmados por código." },
      { icone: Lock, titulo: "Senha", texto: "Troque quando quiser." },
      { icone: Palette, titulo: "Aparência", texto: "Clara, escura ou a do aparelho." },
    ] },
  },
  {
    rotas: ["/parceiro/notificacoes"], nome: "Avisos",
    banner: { foto: f("avisos"), titulo: "Fique por dentro sem precisar procurar", texto: "O que mudou nos seus clientes, nas suas propostas e na parceria aparece aqui primeiro.", acao: { rotulo: "Ver os avisos", to: NA_TELA } },
    paragrafos: ["Os avisos contam o que aconteceu desde a última vez que você entrou: um cliente que avançou, uma proposta que chegou, uma resposta que falta.", "Toque em um aviso para ir direto ao lugar certo. O sino, no alto da tela, mostra quantos são novos."],
    esquema: { titulo: "O que fazer com um aviso", tipo: "passos", itens: [
      { icone: Bell, titulo: "O sino avisa", texto: "Com o número de novidades." },
      { icone: MousePointerClick, titulo: "Você toca", texto: "E cai na tela do assunto." },
      { icone: Check, titulo: "Resolve", texto: "O aviso fica marcado como lido." },
    ] },
  },
  {
    rotas: ["/parceiro/comunicados"], nome: "Comunicados",
    banner: { foto: f("avisos"), titulo: "Recados da Wise para a sua empresa", texto: "Novidades do programa, eventos e materiais que ajudam você a indicar melhor.", acao: { rotulo: "Ler os comunicados", to: NA_TELA } },
    paragrafos: ["Aqui ficam os recados que a Wise manda para os parceiros: mudanças no programa, convites e materiais novos.", "Alguns pedem a sua confirmação de leitura, para a Wise saber que o recado chegou."],
    esquema: { titulo: "Os tipos de recado", tipo: "partes", itens: [
      { icone: Megaphone, titulo: "Novidades", texto: "O que mudou no programa." },
      { icone: CalendarCheck, titulo: "Eventos", texto: "Encontros e mentorias." },
      { icone: FolderOpen, titulo: "Materiais", texto: "Para usar com os clientes." },
    ] },
  },
  {
    rotas: ["/parceiro/formacao", "/parceiro/formacao/trilha/:slug", "/parceiro/formacao/:slug"], nome: "Aulas",
    banner: { foto: f("aulas"), titulo: "Aprenda hoje, use amanhã", texto: "Aulas curtas de vendas e gestão comercial, livres para toda a sua equipe.", acao: { rotulo: "Escolher uma aula", to: NA_TELA } },
    paragrafos: ["Estas aulas são para a sua empresa vender melhor. São diferentes da Formação, que ensina a indicar a Wise e dá o certificado.", "Escolha pelo assunto que mais aperta hoje. Cada aula termina com algo para aplicar na semana."],
    esquema: { titulo: "Como aproveitar", tipo: "passos", itens: [
      { icone: Search, titulo: "Escolha o assunto", texto: "O que mais aperta hoje." },
      { icone: PlayCircle, titulo: "Veja a aula", texto: "Em vídeo ou em texto." },
      { icone: Check, titulo: "Aplique", texto: "Na mesma semana, com a equipe." },
    ] },
  },
  {
    rotas: ["/parceiro/ferramentas", "/parceiro/ferramentas/:slug"], nome: "Ferramentas",
    banner: { foto: f("comissoes"), titulo: "Faça a conta antes de decidir", texto: "Calculadoras e autoavaliações simples para enxergar o comercial da sua empresa em números.", acao: { rotulo: "Escolher uma ferramenta", to: NA_TELA } },
    paragrafos: ["Cada ferramenta responde a uma pergunta, como quanto custa trazer um cliente ou quantos vendedores você precisa.", "Você preenche o que sabe e o resultado sai na hora. Nada é enviado para fora da sua empresa sem você pedir."],
    esquema: { titulo: "Como usar", tipo: "passos", itens: [
      { icone: Calculator, titulo: "Escolha a pergunta", texto: "Uma ferramenta para cada uma." },
      { icone: PenLine, titulo: "Preencha", texto: "Com os números que você tem." },
      { icone: BarChart3, titulo: "Leia o resultado", texto: "E o que ele quer dizer." },
    ] },
  },
];

// ------------------------------------------------------------------ empresa que veio pelo link de um parceiro
const EMPRESA: Tela[] = [
  ...PROJETO,
  {
    // O cliente do parceiro lê os termos antes de poder indicar: o botão leva para a formação, que existe antes e depois da prova
    rotas: ["/parceiro/contrato"], nome: "Termos",
    banner: { foto: f("termos"), titulo: "O combinado da nossa parceria", texto: "Tudo o que a sua empresa e a Wise Makers acertaram sobre indicações, em um só lugar. A consultoria tem o seu próprio contrato e não muda.", acao: { rotulo: "Ir para a formação", to: "/parceiro/curso" } },
    paragrafos: [
      "Estes termos são os do programa de parceria, para quando a sua empresa indica outras para a Wise Makers. Eles não alteram nada da consultoria que você já tem.",
      "Dizem quanto a indicação rende, por quanto tempo o cliente fica registrado como seu e o que cada lado faz. A leitura é curta e o aceite é feito aqui mesmo.",
      "Depois do aceite, a prova da Formação dá o certificado e abre as abas de parceiro no menu.",
    ],
    esquema: { titulo: "De cliente a parceiro", tipo: "passos", itens: [
      { icone: FileCheck2, titulo: "Aceite os termos", texto: "É o que oficializa a parceria." },
      { icone: GraduationCap, titulo: "Passe na prova", texto: "As aulas ajudam e são opcionais. O certificado sai na hora." },
      { icone: Send, titulo: "Indique", texto: "Com o seu link ou passando o contato. A Wise faz o resto." },
    ] },
  },
  {
    rotas: ["/parceiro"], nome: "Início",
    banner: { foto: f("inicio"), titulo: "Reestruture seu time de vendas", texto: "Cada pessoa com a sua função, uma rotina que se repete e metas com número. O caminho já está dividido em tarefas.", acao: { rotulo: "Ver as tarefas", to: "/parceiro/tarefas" } },
    paragrafos: [
      "Esta é a área da sua empresa no trabalho com a Wise Makers. O Início mostra o que importa esta semana: o que fazer, o que falta mandar e quanto do plano já andou.",
      "Se você tiver pouco tempo, olhe só aqui. Cada cartão leva direto ao lugar certo.",
    ],
    esquema: { titulo: "O caminho da sua empresa", tipo: "passos", itens: [
      { icone: ClipboardCheck, titulo: "Diagnóstico", texto: "A conversa com a Wise sobre como a empresa vende." },
      { icone: FolderOpen, titulo: "Levantamento", texto: "Os números e documentos que a Wise pediu." },
      { icone: Target, titulo: "Plano", texto: "O que mudar e em que ordem." },
      { icone: ListChecks, titulo: "Tarefas", texto: "O plano virando prática, semana a semana." },
    ] },
  },
  {
    rotas: ["/parceiro/tarefas"], nome: "Tarefas",
    banner: { foto: f("tarefas"), titulo: "Um passo por semana muda o resultado", texto: "O plano da sua empresa em tarefas curtas, com responsável, prazo e o jeito de fazer.", acao: { rotulo: "Ver o que fazer agora", to: NA_TELA } },
    paragrafos: [
      "É aqui que o trabalho acontece. Cada tarefa vem do plano da empresa e diz o que fazer, quem cuida, até quando e como fazer.",
      "Quando uma aula ajuda, ela já está dentro da tarefa. Ao terminar, marque como feita: a Wise acompanha por aqui e entra quando algo trava.",
    ],
    esquema: { titulo: "O ciclo de uma tarefa", tipo: "passos", itens: [
      { icone: ListChecks, titulo: "Abra a tarefa", texto: "Veja o que é e até quando." },
      { icone: BookOpen, titulo: "Siga o como fazer", texto: "Com a aula, quando houver." },
      { icone: Check, titulo: "Marque como feita", texto: "O plano avança." },
    ] },
  },
  {
    rotas: ["/parceiro/plano"], nome: "Meu plano",
    banner: { foto: f("plano"), titulo: "O caminho para vender mais", texto: "Onde a empresa está, aonde quer chegar e o que fazer em cada mês.", acao: { rotulo: "Abrir as tarefas", to: "/parceiro/tarefas" } },
    paragrafos: [
      "O plano foi montado pela Wise a partir do diagnóstico da sua empresa. Ele mostra o que encontramos, as decisões e o trabalho de cada mês.",
      "Leia uma vez inteiro, com os sócios. Depois, use Tarefas no dia a dia e volte aqui quando quiser lembrar o porquê.",
    ],
    esquema: { titulo: "Como o plano nasce e anda", tipo: "passos", itens: [
      { icone: ClipboardCheck, titulo: "Diagnóstico", texto: "A conversa e os números." },
      { icone: Target, titulo: "Plano", texto: "As decisões e a meta de cada mês." },
      { icone: ListChecks, titulo: "Tarefas", texto: "O que fazer em cada semana." },
      { icone: TrendingUp, titulo: "Resultado", texto: "O que mudou, medido com vocês." },
    ] },
  },
  {
    rotas: ["/parceiro/diagnostico"], nome: "Levantamento",
    banner: { foto: f("levantamento"), titulo: "Números reais, plano sob medida", texto: "Com as informações da empresa, a Wise monta um plano feito para ela, e não uma estimativa.", acao: { rotulo: "Ver o que falta mandar", to: NA_TELA } },
    paragrafos: [
      "O Levantamento é a lista do que a Wise pediu para entender a empresa: relatórios de venda, metas, equipe e o que mais foi combinado na conversa.",
      "Mande um item por vez, em arquivo ou escrevendo. Se a empresa não tem aquela informação, diga que não tem. Isso também ajuda.",
    ],
    esquema: { titulo: "O que acontece com o que você manda", tipo: "passos", itens: [
      { icone: FolderOpen, titulo: "Você manda", texto: "Arquivo ou resposta escrita." },
      { icone: Eye, titulo: "A Wise confere", texto: "E pede ajuste se faltar algo." },
      { icone: Target, titulo: "Entra no plano", texto: "As metas usam os seus números." },
    ] },
  },
  {
    rotas: ["/parceiro/equipe"], nome: "Equipe",
    banner: { foto: f("equipe"), titulo: "Uma conta para cada pessoa", texto: "Quem vai cuidar das tarefas entra com a própria conta. Aqui você acompanha todas.", acao: { rotulo: "Ver a equipe", to: NA_TELA } },
    paragrafos: ["Esta aba é só para a liderança. Ela mostra quem tem conta, o que cada pessoa já fez e o que está parado.", "Use na reunião da semana: em um minuto dá para ver quem precisa de ajuda."],
    esquema: { titulo: "O que você acompanha", tipo: "partes", itens: [
      { icone: Users, titulo: "Quem usa", texto: "As contas da empresa." },
      { icone: ListChecks, titulo: "As tarefas", texto: "A fazer, fazendo, feitas e atrasadas." },
      { icone: BookOpen, titulo: "O estudo", texto: "As aulas que cada um viu." },
    ] },
  },
  {
    rotas: ["/parceiro/empresa"], nome: "Minha empresa",
    banner: { foto: f("empresa"), titulo: "Quem está com a sua empresa nesta jornada", texto: "O seu consultor na Wise, quem trouxe vocês e o que a Wise já sabe da empresa.", acao: { rotulo: "Conferir os dados", to: NA_TELA } },
    paragrafos: ["Aqui estão os dados da empresa que a Wise usa no plano e o contato de quem acompanha vocês.", "Encontrou algo errado ou que mudou? Avise o consultor pelo botão do WhatsApp."],
    esquema: { titulo: "Quem é quem", tipo: "partes", itens: [
      { icone: Building2, titulo: "A sua empresa", texto: "Dados e momento atual." },
      { icone: UserCircle, titulo: "O consultor", texto: "Quem acompanha vocês na Wise." },
      { icone: Handshake, titulo: "O parceiro", texto: "Quem apresentou a Wise a vocês." },
    ] },
  },
  {
    rotas: ["/parceiro/contratacoes"], nome: "Contratações",
    banner: { foto: f("contratacoes"), titulo: "Escolha o fornecedor certo, com a Wise ao lado", texto: "As empresas que concorrem pelo seu pedido ficam lado a lado, com a proposta de cada uma.", acao: { rotulo: "Ver as propostas", to: NA_TELA } },
    paragrafos: ["Quando a sua empresa precisa contratar um sistema ou um serviço, a Wise chama fornecedores de confiança e organiza as propostas aqui.", "Você compara com calma, tira dúvidas com o consultor e decide. A escolha é sempre da sua empresa."],
    esquema: { titulo: "Como uma contratação acontece", tipo: "passos", itens: [
      { icone: MessageCircle, titulo: "Você conta o que precisa", texto: "Ao consultor da Wise." },
      { icone: Users, titulo: "A Wise chama as empresas", texto: "Só as que atendem." },
      { icone: Scale, titulo: "Você compara", texto: "Propostas no mesmo lugar." },
      { icone: Handshake, titulo: "Você escolhe", texto: "E acompanha a contratação." },
    ] },
  },
  {
    rotas: ["/parceiro/formacao", "/parceiro/formacao/trilha/:slug", "/parceiro/formacao/:slug"], nome: "Aulas",
    banner: { foto: f("aulas"), titulo: "Reveja uma aula quando precisar", texto: "As mesmas aulas que estão nas suas tarefas, reunidas para consultar com a equipe.", acao: { rotulo: "Escolher uma aula", to: NA_TELA } },
    paragrafos: ["Você não precisa fazer tudo daqui. As aulas que importam agora já estão dentro das tarefas, na ordem certa.", "Use esta aba para rever um assunto ou mostrar uma aula a alguém da equipe."],
    esquema: { titulo: "Quando usar cada uma", tipo: "partes", itens: [
      { icone: ListChecks, titulo: "Tarefas", texto: "A aula certa, na hora certa." },
      { icone: BookOpen, titulo: "Aulas", texto: "Para rever ou mostrar à equipe." },
      { icone: Calculator, titulo: "Ferramentas", texto: "Para fazer uma conta rápida." },
    ] },
  },
  {
    rotas: ["/parceiro/conta"], nome: "Minha conta",
    banner: { foto: f("cadastros"), titulo: "Uma conta com a sua cara", texto: "Nome, foto e telefone certos ajudam a Wise a saber com quem está falando.", acao: { rotulo: "Conferir os meus dados", to: NA_TELA } },
    paragrafos: ["Esta conta é sua. Quem mais cuidar das tarefas deve ter a própria.", "Aqui você troca a foto, a senha e escolhe a aparência clara ou escura."],
    esquema: { titulo: "O que você ajusta aqui", tipo: "partes", itens: [
      { icone: UserCircle, titulo: "Nome e foto", texto: "Como as pessoas reconhecem você." },
      { icone: Lock, titulo: "Senha", texto: "Troque quando quiser." },
      { icone: Palette, titulo: "Aparência", texto: "Clara, escura ou a do aparelho." },
    ] },
  },
];

// ------------------------------------------------------------------ time da Wise
const WISE: Tela[] = [
  {
    rotas: ["/app"], nome: "Tarefas",
    banner: { foto: f("tarefas"), titulo: "Comece o dia pelo que não pode esperar", texto: "O que está atrasado e o que vence hoje vem primeiro. Resolva, marque como feito e siga.", acao: { rotulo: "Ver as tarefas", to: NA_TELA } },
    paragrafos: ["A lista reúne o que cada pessoa da Wise tem para fazer. Parte dela o próprio portal cria, quando uma regra foge do combinado: um parceiro sem contato, um lead parado, uma proposta sem retorno.", "Essas tarefas se fecham sozinhas quando o caso se resolve. As outras você fecha com um toque."],
    esquema: { titulo: "De onde vem uma tarefa", tipo: "passos", itens: [
      { icone: Bell, titulo: "Uma regra dispara", texto: "Ou alguém cria à mão." },
      { icone: ListChecks, titulo: "A tarefa ganha dono e prazo", texto: "Com sugestão de como fazer." },
      { icone: Check, titulo: "O caso se resolve", texto: "E a tarefa sai da lista." },
    ] },
  },
  {
    rotas: ["/app/mensagens"], nome: "Mensagens",
    banner: { foto: f("conversas"), titulo: "Relacionamento é responder na hora certa", texto: "Os grupos e as conversas das empresas no WhatsApp, em um só lugar, com quem espera resposta no alto.", acao: { rotulo: "Abrir as conversas", to: NA_TELA } },
    paragrafos: ["Aqui estão as conversas da Wise com as empresas parceiras: os grupos e as conversas particulares com os contatos de cada uma.", "As mensagens chegam pelo WhatsApp da Wise, conectado por um programa no computador do escritório. Se ele estiver desligado, um aviso aparece no alto da tela."],
    esquema: { titulo: "O caminho de uma mensagem", tipo: "passos", itens: [
      { icone: MessageCircle, titulo: "A empresa escreve", texto: "No grupo ou no particular." },
      { icone: Eye, titulo: "Você lê e responde aqui", texto: "Com a ficha da empresa ao lado." },
      { icone: Sparkles, titulo: "A IA resume", texto: "O que importa vai para Para conferir." },
    ] },
  },
  {
    rotas: ["/app/conversas/clientes"], nome: "Possíveis clientes",
    banner: { foto: f("clientes"), titulo: "Cada conversa aqui pode virar um cliente", texto: "As empresas que os parceiros trouxeram e a Wise está atendendo. Responda rápido e mantenha o ritmo.", acao: { rotulo: "Abrir as conversas", to: NA_TELA } },
    paragrafos: ["São as conversas de venda com as empresas indicadas pelos parceiros. Cada uma está ligada à oportunidade dela, em Leads Wise.", "Mantenha o parceiro por dentro: quando a oportunidade muda de etapa, ele vê no portal dele."],
    esquema: { titulo: "Da indicação à venda", tipo: "passos", itens: [
      { icone: Send, titulo: "O parceiro indica", texto: "Pelo link ou pelo formulário." },
      { icone: MessageCircle, titulo: "A Wise conversa", texto: "Nesta aba." },
      { icone: TrendingUp, titulo: "A oportunidade anda", texto: "Em Leads Wise." },
    ] },
  },
  {
    rotas: ["/app/conversas"], nome: "Para conferir",
    banner: { foto: f("roteiro"), titulo: "A IA já leu. Falta o seu olhar", texto: "Reuniões e conversas viram próximos passos na ficha de cada empresa, depois que você confere.", acao: { rotulo: "Conferir agora", to: NA_TELA } },
    paragrafos: ["A IA lê as reuniões gravadas e as conversas marcadas e propõe o que registrar: resumo, próximos passos e mudança de etapa.", "Nada entra na ficha da empresa sem você confirmar. Corrija o que for preciso e aprove."],
    esquema: { titulo: "Como a leitura funciona", tipo: "passos", itens: [
      { icone: Sparkles, titulo: "A IA lê e propõe", texto: "Resumo, tarefas e etapa." },
      { icone: PenLine, titulo: "Você confere", texto: "Corrige o que for preciso." },
      { icone: FileCheck2, titulo: "Vai para a ficha", texto: "Com data e origem." },
    ] },
  },
  {
    rotas: ["/app/candidatos/funil"], nome: "Funil de cadastros",
    banner: { foto: f("cadastros"), titulo: "O próximo grande parceiro pode estar aqui", texto: "Quem acabou de se cadastrar está na primeira coluna. Chame ainda hoje, enquanto o interesse está quente.", acao: { rotulo: "Ver quem chegou", to: NA_TELA } },
    paragrafos: ["O funil mostra toda empresa que quer entrar no programa, do cadastro na página ao aceite dos termos.", "Arraste o cartão quando a empresa avançar. Quem ficar parado demais vira uma tarefa."],
    esquema: { titulo: "Do cadastro à parceria", tipo: "passos", itens: [
      { icone: UserPlus, titulo: "Cadastro", texto: "Pela página ou por uma campanha." },
      { icone: MessageCircle, titulo: "Conversa", texto: "A Gestão entende o perfil." },
      { icone: FileCheck2, titulo: "Termos", texto: "O aceite é feito no portal." },
      { icone: Handshake, titulo: "Parceira", texto: "Com prova, link e indicações." },
    ] },
  },
  {
    rotas: ["/app/base-ativa"], nome: "Base Ativa",
    banner: { foto: f("resultados"), titulo: "Doze semanas para acordar uma carteira", texto: "Acompanhe quem está em ciclo, quem espera começar e quem ainda decide a proposta.", acao: { rotulo: "Ver os ciclos", to: NA_TELA } },
    paragrafos: ["A Base Ativa é a entrega do nível Elite: a Wise ajuda o parceiro a voltar a vender para a carteira que ele já tem.", "São 12 semanas, com 6 encontros e um evento final. Aqui você vê em que semana está cada empresa e o que vem depois."],
    esquema: { titulo: "O ciclo", tipo: "passos", itens: [
      { icone: FileText, titulo: "Proposta", texto: "A empresa decide entrar." },
      { icone: CalendarCheck, titulo: "Seis encontros", texto: "Ao longo de 12 semanas." },
      { icone: Award, titulo: "Evento final", texto: "Com os clientes do parceiro." },
    ] },
  },
  {
    rotas: ["/app/contrato", "/app/contrato/minuta"], nome: "Termos de serviço",
    banner: { foto: f("termos"), titulo: "Parceria boa começa com o combinado claro", texto: "Veja quem já aceitou os termos e ajude quem ainda não aceitou a dar o primeiro passo.", acao: { rotulo: "Ver quem falta", to: NA_TELA } },
    paragrafos: ["Os termos dizem o que a Wise e o parceiro combinam: comissão, proteção da indicação e deveres de cada lado. O parceiro lê e aceita no portal dele.", "Aqui você vê quem aceitou, quando, e copia o link público para mandar a quem quiser ler antes."],
    esquema: { titulo: "O que o aceite libera", tipo: "passos", itens: [
      { icone: FileCheck2, titulo: "Aceite", texto: "Fica registrado com data e pessoa." },
      { icone: Send, titulo: "Indicação", texto: "O parceiro já passa contatos." },
      { icone: GraduationCap, titulo: "Prova", texto: "Que dá o certificado e o link." },
    ] },
  },
  {
    rotas: ["/app/candidatos/campanhas"], nome: "Campanhas",
    banner: { foto: f("resultados"), titulo: "Descubra o que traz parceiro de verdade", texto: "Compare as páginas, veja onde as pessoas desistem e invista no que converte.", acao: { rotulo: "Ver os números", to: NA_TELA } },
    paragrafos: ["Cada campanha tem uma página e um link próprios. Por isso dá para saber quantas pessoas entraram, quanto tempo ficaram e quantas se cadastraram.", "Use o link certo em cada anúncio. Sem isso, a visita conta como direta."],
    esquema: { titulo: "O que medir", tipo: "passos", itens: [
      { icone: Eye, titulo: "Acessos", texto: "Quem abriu a página." },
      { icone: MousePointerClick, titulo: "Cliques", texto: "Quem tocou no botão." },
      { icone: UserPlus, titulo: "Cadastros", texto: "Quem deixou os dados." },
    ] },
  },
  {
    rotas: ["/app/candidatos/formulario"], nome: "Formulário",
    banner: { foto: f("levantamento"), titulo: "Quem parou no meio ainda quer ajuda", texto: "Veja em que pergunta as empresas desistem e chame quem está esperando a Wise.", acao: { rotulo: "Ver quem espera", to: NA_TELA } },
    paragrafos: ["É o painel do formulário de diagnóstico que as empresas preenchem pelo link do parceiro.", "Ele mostra onde as pessoas param e quem terminou e espera contato. As perguntas também são editadas aqui."],
    esquema: { titulo: "O caminho da empresa", tipo: "passos", itens: [
      { icone: Link2, titulo: "Abre o link do parceiro", texto: "E deixa os dados básicos." },
      { icone: ClipboardList, titulo: "Responde o diagnóstico", texto: "Pode parar e voltar depois." },
      { icone: MessageCircle, titulo: "A Wise chama", texto: "Quem tem o perfil da consultoria." },
    ] },
  },
  {
    rotas: ["/app/comunidade"], nome: "Comunidade",
    banner: { foto: f("comunidade"), titulo: "A solução do seu cliente pode estar aqui", texto: "Encontre a empresa certa da Comunidade e leve um caminho pronto para a próxima reunião.", acao: { rotulo: "Encontrar uma empresa", to: NA_TELA } },
    paragrafos: ["É a mesma vitrine que as empresas veem, com todas as empresas do Wise Partners. Use para achar quem resolve um problema que não é da Wise.", "Filtre pela dor do cliente e copie o link: ele abre já com o mesmo filtro. Quando o cliente quiser seguir, abra um RFP."],
    esquema: { titulo: "Como usar com um cliente", tipo: "passos", itens: [
      { icone: Search, titulo: "Filtre pela dor", texto: "O que o cliente precisa resolver." },
      { icone: Copy, titulo: "Copie o link", texto: "E mande ao cliente." },
      { icone: ClipboardList, titulo: "Abra um RFP", texto: "Quando ele quiser propostas." },
    ] },
  },
  {
    rotas: ["/app/comunidade/:id"], nome: "A página de uma empresa",
    banner: null,
    paragrafos: ["É a página da empresa como os parceiros e clientes veem.", "Quem se interessa fala com a Wise, e não com a empresa. O botão leva ao WhatsApp do gerente de parcerias da conta e, se for cliente da Wise, também ao do consultor."],
    esquema: { titulo: "Para onde vai o interesse", tipo: "partes", itens: [
      { icone: Handshake, titulo: "Parceiro", texto: "Fala com o gerente de parcerias dele." },
      { icone: UserCircle, titulo: "Cliente da Wise", texto: "Fala com o consultor ou com o gerente." },
    ] },
  },
  {
    rotas: ["/app/parceiros"], nome: "Empresas",
    banner: { foto: f("empresas"), titulo: "Conheça bem quem cresce com a Wise", texto: "Todas as empresas da base, o tipo de cada uma, a etapa e quem cuida dela.", acao: { rotulo: "Procurar uma empresa", to: NA_TELA } },
    paragrafos: ["Aqui está a base completa: parceiras, institucionais, clientes da Wise e quem ainda está entrando.", "Abra a ficha para ver contatos, histórico, indicações e contas. Confira se toda empresa tem um responsável: é para o WhatsApp dele que vão os botões do portal."],
    esquema: { titulo: "O que a ficha guarda", tipo: "partes", itens: [
      { icone: Users, titulo: "Contatos e contas", texto: "Quem é quem na empresa." },
      { icone: MessageCircle, titulo: "Histórico", texto: "Conversas e reuniões." },
      { icone: Send, titulo: "Indicações", texto: "O que ela já trouxe." },
      { icone: UserCircle, titulo: "Responsável", texto: "Quem cuida dela na Wise." },
    ] },
  },
  {
    rotas: ["/app/parceiros/:id"], nome: "Ficha da empresa",
    banner: { foto: f("empresas"), titulo: "Tudo sobre esta empresa, antes da próxima conversa", texto: "Quem são as pessoas, o que foi combinado e o que ela já trouxe.", acao: { rotulo: "Ver a ficha", to: NA_TELA } },
    paragrafos: ["A ficha reúne a relação com uma empresa: dados, contatos, conversas, indicações, contas e página na Comunidade.", "Registre cada contato logo depois dele. É o que mantém a memória da parceria quando outra pessoa assume."],
    esquema: { titulo: "Antes de falar com a empresa", tipo: "passos", itens: [
      { icone: Eye, titulo: "Leia o último contato", texto: "O que ficou combinado." },
      { icone: MessageCircle, titulo: "Converse", texto: "Pelo WhatsApp ou em reunião." },
      { icone: PenLine, titulo: "Registre", texto: "Com o próximo passo e a data." },
    ] },
  },
  {
    rotas: ["/app/catalogo/membros"], nome: "Membros da Comunidade",
    banner: { foto: f("comunidade"), titulo: "Uma comunidade forte tem páginas completas", texto: "Veja quem já está na vitrine e quem precisa de ajuda para aparecer bem.", acao: { rotulo: "Ver as empresas", to: NA_TELA } },
    paragrafos: ["A lista das empresas que aparecem na Comunidade, com o que cada uma já preencheu.", "Página sem logo, sem descrição ou sem oferta é uma boa razão para ligar."],
    esquema: { titulo: "O que conferir", tipo: "partes", itens: [
      { icone: Image, titulo: "Logo e banner" }, { icone: PenLine, titulo: "Descrição clara" }, { icone: BadgeCheck, titulo: "Uma prova real" },
    ] },
  },
  {
    rotas: ["/app/catalogo/clientes"], nome: "Clientes do grupo",
    banner: { foto: f("clientes"), titulo: "Quem já confia na Wise também pode indicar", texto: "Todo cliente da Wise entra no portal como parceiro. Convide quem ainda não entrou.", acao: { rotulo: "Ver os clientes", to: NA_TELA } },
    paragrafos: ["São os clientes das empresas do grupo que já têm acesso ao portal.", "Cada um entra no nível Aspirante e usa o portal do parceiro, com o selo Cliente da Wise."],
    esquema: { titulo: "De cliente a parceiro", tipo: "passos", itens: [
      { icone: UserPlus, titulo: "Recebe o acesso", texto: "Como Aspirante." },
      { icone: FileCheck2, titulo: "Aceita os termos", texto: "E já pode indicar." },
      { icone: Award, titulo: "Passa na prova", texto: "Vira Select." },
    ] },
  },
  {
    rotas: ["/app/comunicados"], nome: "Comunicados",
    banner: { foto: f("avisos"), titulo: "Um recado bem dado vale por dez reuniões", texto: "Avise todos os parceiros, ou só um grupo, e veja quem leu.", acao: { rotulo: "Escrever um comunicado", to: NA_TELA } },
    paragrafos: ["Use para mudanças de regra, eventos e materiais. O parceiro recebe no sino do portal.", "Peça confirmação de leitura só no que é importante mesmo."],
    esquema: { titulo: "Do texto à leitura", tipo: "passos", itens: [
      { icone: PenLine, titulo: "Escreva" }, { icone: Users, titulo: "Escolha para quem" }, { icone: Eye, titulo: "Veja quem leu" },
    ] },
  },
  {
    rotas: ["/app/formacao"], nome: "Como vender",
    banner: { foto: "/landing/aula-bant.webp", titulo: "Apresente a Wise com segurança", texto: "As aulas de como vender a Wise Makers: o que ela faz, para quem é e como conduzir a conversa.", acao: { rotulo: "Ver as aulas", to: NA_TELA } },
    paragrafos: ["São as mesmas aulas que os parceiros fazem, para o time falar a mesma língua.", "Veja antes de uma reunião com um cliente novo. As aulas são curtas."],
    esquema: { titulo: "Como aproveitar", tipo: "passos", itens: [
      { icone: PlayCircle, titulo: "Veja a aula" }, { icone: MessageCircle, titulo: "Use na conversa" }, { icone: UserPlus, titulo: "Cadastre a empresa", texto: "Pelo botão do menu." },
    ] },
  },
  {
    rotas: ["/app/formacao/aulas", "/app/formacao/aulas/trilha/:slug", "/app/formacao/aulas/:slug"], nome: "Aulas",
    banner: { foto: f("aulas"), titulo: "O que as empresas estão aprendendo", texto: "As aulas de vendas e gestão que os clientes e parceiros veem no portal deles.", acao: { rotulo: "Escolher uma aula", to: NA_TELA } },
    paragrafos: ["Conhecer as aulas ajuda você a indicar a certa para cada empresa.", "As aulas entram sozinhas nas tarefas do plano quando combinam com o assunto."],
    esquema: { titulo: "Onde a aula aparece", tipo: "partes", itens: [
      { icone: BookOpen, titulo: "Formação", texto: "Aberta a todas as empresas." }, { icone: ListChecks, titulo: "Tarefas", texto: "Dentro do plano de cada uma." },
    ] },
  },
  {
    rotas: ["/app/formacao/metodo"], nome: "Método Wise",
    banner: { foto: f("roteiro"), titulo: "Um método, a mesma qualidade em toda empresa", texto: "As etapas que a Wise segue para organizar uma área comercial.", acao: { rotulo: "Ver o método", to: NA_TELA } },
    paragrafos: ["O Método Wise é a ordem em que organizamos o comercial de uma empresa.", "Use para explicar a um cliente por que uma etapa vem antes da outra."],
    esquema: { titulo: "Para que serve", tipo: "partes", itens: [
      { icone: Target, titulo: "Orientar o plano" }, { icone: MessageCircle, titulo: "Explicar ao cliente" }, { icone: Users, titulo: "Alinhar o time" },
    ] },
  },
  {
    rotas: ["/app/formacao/ferramentas", "/app/formacao/ferramentas/:slug"], nome: "Ferramentas",
    banner: { foto: f("comissoes"), titulo: "Faça a conta junto com o cliente", texto: "Calculadoras e autoavaliações para usar em uma reunião e sair com um número na mão.", acao: { rotulo: "Escolher uma ferramenta", to: NA_TELA } },
    paragrafos: ["São as mesmas ferramentas que as empresas têm no portal.", "Abra durante a reunião, preencha com o cliente e leia o resultado com ele."],
    esquema: { titulo: "Como usar em reunião", tipo: "passos", itens: [
      { icone: Calculator, titulo: "Escolha a pergunta" }, { icone: PenLine, titulo: "Preencha com o cliente" }, { icone: BarChart3, titulo: "Leiam o resultado juntos" },
    ] },
  },
  {
    rotas: ["/app/hub/empresas"], nome: "Empresas clientes",
    banner: { foto: f("empresas"), titulo: "Plano parado não dá resultado", texto: "Veja quem está avançando, quem parou e ligue para quem precisa de um empurrão.", acao: { rotulo: "Ver quem parou", to: NA_TELA } },
    paragrafos: ["São as empresas que têm um plano de ação no portal: as que fizeram o diagnóstico com a Wise e as que montaram o plano pelo formulário.", "O que importa aqui é o ritmo. Empresa sem movimento por muitos dias pede uma conversa."],
    esquema: { titulo: "O que acompanhar", tipo: "passos", itens: [
      { icone: Target, titulo: "Plano publicado", texto: "A empresa sabe o que fazer." }, { icone: ListChecks, titulo: "Tarefas andando", texto: "Toda semana." }, { icone: TrendingUp, titulo: "Reavaliação", texto: "Para medir o que mudou." },
    ] },
  },
  {
    rotas: ["/app/hub/conteudos", "/app/hub/conteudos/:id"], nome: "Conteúdos",
    banner: { foto: f("conteudos"), titulo: "Conteúdo bom responde a uma dúvida real", texto: "O que as empresas encontram para aprender e usar. Revise, publique e tire o que envelheceu.", acao: { rotulo: "Ver os conteúdos", to: NA_TELA } },
    paragrafos: ["Aqui você edita as aulas, os modelos e os textos que as empresas veem na Formação.", "O que você publica aqui aparece para todas as empresas na hora."],
    esquema: { titulo: "De rascunho a publicado", tipo: "passos", itens: [
      { icone: PenLine, titulo: "Escreva" }, { icone: Eye, titulo: "Confira" }, { icone: Check, titulo: "Publique" },
    ] },
  },
  {
    rotas: ["/app/hub/roteiro"], nome: "Roteiro e prompts",
    banner: { foto: f("roteiro"), titulo: "Perguntas certas, plano certo", texto: "O roteiro que guia o diagnóstico e as instruções que a IA recebe para montar o plano.", acao: { rotulo: "Ver o roteiro", to: NA_TELA } },
    paragrafos: ["O roteiro diz o que perguntar no diagnóstico. Os prompts, que são as instruções escritas para a IA, dizem como transformar as respostas em plano.", "Mudar aqui muda os próximos planos, e não os que já foram publicados."],
    esquema: { titulo: "Da conversa ao plano", tipo: "passos", itens: [
      { icone: ClipboardList, titulo: "Roteiro", texto: "As perguntas da reunião." }, { icone: Sparkles, titulo: "IA", texto: "Monta a primeira versão." }, { icone: Eye, titulo: "Você revisa", texto: "E publica para a empresa." },
    ] },
  },
  {
    rotas: ["/app/oportunidades/wise"], nome: "Leads Wise",
    banner: { foto: f("contratacoes"), titulo: "Cada cartão é um cliente esperando a Wise", texto: "As empresas que os parceiros trouxeram. Avance uma etapa hoje e avise quem indicou.", acao: { rotulo: "Ver as oportunidades", to: NA_TELA } },
    paragrafos: ["É o funil de vendas da Wise com as empresas indicadas pelos parceiros, do primeiro contato ao fechamento.", "Mover um cartão atualiza o que o parceiro vê no portal dele. Por isso mantenha a etapa certa: é ela que evita a pergunta \"e aquele cliente que indiquei?\"."],
    esquema: { titulo: "As etapas principais", tipo: "passos", itens: [
      { icone: MessageCircle, titulo: "Contato e reunião" }, { icone: FolderOpen, titulo: "Coleta de dados" }, { icone: Target, titulo: "Plano e apresentação" }, { icone: Handshake, titulo: "Proposta e fechamento" },
    ] },
  },
  {
    rotas: ["/app/oportunidades/o/:id"], nome: "Uma oportunidade",
    banner: { foto: f("contratacoes"), titulo: "Qual é o próximo passo com este cliente?", texto: "O histórico, os dados e as tarefas desta oportunidade, prontos para a próxima conversa.", acao: { rotulo: "Ver a oportunidade", to: NA_TELA } },
    paragrafos: ["Tudo sobre uma empresa que a Wise está atendendo: quem indicou, o que já foi conversado, os dados recebidos e o que falta.", "Termine sempre com um próximo passo e uma data. Oportunidade sem próximo passo esfria."],
    esquema: { titulo: "Antes de sair daqui", tipo: "partes", itens: [
      { icone: PenLine, titulo: "Registre a conversa" }, { icone: CalendarCheck, titulo: "Marque o próximo passo" }, { icone: TrendingUp, titulo: "Confira a etapa" },
    ] },
  },
  {
    rotas: ["/app/rfp"], nome: "RFP",
    banner: { foto: f("rfp"), titulo: "Ajude o cliente a escolher bem", texto: "Os pedidos de proposta em andamento, com as empresas da Comunidade que concorrem em cada um.", acao: { rotulo: "Ver os pedidos", to: NA_TELA } },
    paragrafos: ["RFP é a sigla em inglês para pedido de proposta. Quando um cliente precisa de um sistema ou serviço que a Wise não faz, o consultor abre um pedido e convida empresas da Comunidade.", "O cliente acompanha em Contratações. As empresas convidadas acompanham na aba RFP delas."],
    esquema: { titulo: "Quem vê o quê", tipo: "partes", itens: [
      { icone: ClipboardList, titulo: "Wise", texto: "O pedido inteiro, aqui." }, { icone: Scale, titulo: "Cliente", texto: "As propostas, em Contratações." }, { icone: Store, titulo: "Fornecedor", texto: "Só a própria conversa, em RFP." },
    ] },
  },
  {
    rotas: ["/app/rfp/:id"], nome: "Um pedido de proposta",
    banner: { foto: f("rfp"), titulo: "Leve este pedido até uma boa escolha", texto: "Quem concorre, em que etapa está cada um e o que ainda falta para o cliente decidir.", acao: { rotulo: "Ver o pedido", to: NA_TELA } },
    paragrafos: ["O pedido reúne o que o cliente precisa e a situação de cada fornecedor.", "Registre o que o cliente contou e o que cada empresa entregou. O que for marcado como visível aparece para o cliente."],
    esquema: { titulo: "O caminho do pedido", tipo: "passos", itens: [
      { icone: Users, titulo: "Convites" }, { icone: CalendarCheck, titulo: "Conversas" }, { icone: FileText, titulo: "Propostas" }, { icone: BadgeCheck, titulo: "Escolha" },
    ] },
  },
  {
    rotas: ["/app/comissoes"], nome: "Comissões",
    banner: { foto: f("comissoes"), titulo: "Parceiro pago em dia indica de novo", texto: "O que está liberado, o que espera a nota fiscal e o que já foi pago.", acao: { rotulo: "Ver o que pagar", to: NA_TELA } },
    paragrafos: ["Cada comissão nasce quando um cliente indicado fecha. Ela é liberada depois que o pagamento do cliente compensa.", "O parceiro manda a nota fiscal, o Financeiro confere e registra o pagamento. O parceiro vê cada mudança no portal dele."],
    esquema: { titulo: "O caminho do pagamento", tipo: "passos", itens: [
      { icone: Handshake, titulo: "Cliente fecha", texto: "A comissão é calculada." }, { icone: Check, titulo: "Pagamento compensa", texto: "A comissão é liberada." },
      { icone: Receipt, titulo: "Nota fiscal chega", texto: "O Financeiro confere." }, { icone: Coins, titulo: "Paga", texto: "E registrada aqui." },
    ] },
  },
  {
    rotas: ["/app/resultados"], nome: "Resultados",
    banner: { foto: f("resultados"), titulo: "O programa está dando resultado?", texto: "Empresas, indicações, clientes e receita no período. Veja o que mudou e decida o próximo movimento.", acao: { rotulo: "Ver os números", to: NA_TELA } },
    paragrafos: ["Um retrato do programa: quantas empresas entraram, quantas indicações fizeram, quantas viraram clientes e quanto isso rendeu.", "Contas de demonstração ficam fora de todos os números. Troque o período para comparar."],
    esquema: { titulo: "Como ler", tipo: "passos", itens: [
      { icone: Handshake, titulo: "Parceiros ativos" }, { icone: Send, titulo: "Indicações" }, { icone: UserPlus, titulo: "Clientes" }, { icone: Coins, titulo: "Receita" },
    ] },
  },
  {
    rotas: ["/app/usuarios"], nome: "Usuários",
    banner: { foto: f("ajustes"), titulo: "Cada conta é de uma pessoa", texto: "Nome, empresa e foto certos em todas as contas. Assim todo mundo sabe com quem está falando.", acao: { rotulo: "Ver as contas", to: NA_TELA } },
    paragrafos: ["Aqui estão todos os acessos ao portal: o time da Wise e as pessoas das empresas.", "Cada conta deve ter o nome de uma pessoa e estar ligada a uma empresa. Se alguém saiu, desative a conta em vez de passar a senha a outra pessoa."],
    esquema: { titulo: "Uma conta bem feita", tipo: "partes", itens: [
      { icone: UserCircle, titulo: "Uma pessoa", texto: "Com nome e foto." }, { icone: Building2, titulo: "Uma empresa", texto: "A que ela representa." }, { icone: KeyRound, titulo: "Um papel", texto: "O que ela pode ver." },
    ] },
  },
  {
    rotas: ["/app/capacitacao"], nome: "Capacitação",
    banner: { foto: f("formacao"), titulo: "Parceiro bem treinado indica melhor", texto: "As trilhas, as provas e os certificados que os parceiros fazem no portal.", acao: { rotulo: "Ver as trilhas", to: NA_TELA } },
    paragrafos: ["Aqui a Gestão edita as aulas e as perguntas da prova que o parceiro faz na aba Formação.", "Mudanças valem para quem ainda vai fazer. Quem já tem o certificado continua com ele."],
    esquema: { titulo: "O que você edita", tipo: "partes", itens: [
      { icone: PlayCircle, titulo: "Aulas" }, { icone: ClipboardCheck, titulo: "Prova" }, { icone: Award, titulo: "Certificados" },
    ] },
  },
  {
    rotas: ["/app/programa/ver-como"], nome: "Ver como",
    banner: { foto: f("cadastros"), titulo: "Veja o portal com os olhos de quem usa", texto: "Entre como cada tipo de pessoa e confira se tudo faz sentido antes de apresentar.", acao: { rotulo: "Escolher um acesso", to: NA_TELA } },
    paragrafos: ["São contas de demonstração, uma para cada tipo de acesso: parceiro, cliente e time da Wise.", "O que você faz nelas não entra nos números nem gera avisos para o time."],
    esquema: { titulo: "Como usar", tipo: "passos", itens: [
      { icone: Users, titulo: "Escolha o acesso" }, { icone: Eye, titulo: "Navegue como a pessoa" }, { icone: Reply, titulo: "Volte para a sua conta" },
    ] },
  },
  {
    rotas: ["/app/conta"], nome: "Minha conta",
    banner: { foto: f("cadastros"), titulo: "É com você que o parceiro fala", texto: "O seu nome, a sua foto e o seu WhatsApp aparecem para as empresas que você atende.", acao: { rotulo: "Conferir os meus dados", to: NA_TELA } },
    paragrafos: ["O telefone desta conta é o que abre no WhatsApp quando uma empresa toca em falar com o gerente ou com o consultor. Confira se está certo.", "A foto e o nome aparecem ao lado do botão."],
    esquema: { titulo: "Onde os seus dados aparecem", tipo: "partes", itens: [
      { icone: MessageCircle, titulo: "Botões do WhatsApp", texto: "No portal das empresas que você atende." }, { icone: UserCircle, titulo: "Nome e foto", texto: "Ao lado de cada botão." }, { icone: Lock, titulo: "Senha", texto: "Troque quando quiser." },
    ] },
  },
  {
    rotas: ["/app/notificacoes"], nome: "Avisos",
    banner: { foto: f("avisos"), titulo: "O que aconteceu enquanto você trabalhava", texto: "Cadastros, aceites, interesses e respostas dos parceiros, do mais novo ao mais antigo.", acao: { rotulo: "Ver os avisos", to: NA_TELA } },
    paragrafos: ["Os avisos contam o que mudou e pede atenção. Toque em um deles para ir ao lugar certo.", "O que precisa de uma ação com prazo aparece também em Tarefas."],
    esquema: { titulo: "Aviso ou tarefa?", tipo: "partes", itens: [
      { icone: Bell, titulo: "Aviso", texto: "Para você saber." }, { icone: ListChecks, titulo: "Tarefa", texto: "Para você resolver, com prazo." },
    ] },
  },
  {
    rotas: ["/app/vitrine", "/app/modelo-e-processos"], nome: "Bastidores do portal",
    banner: { foto: f("conteudos"), titulo: "Como o portal é feito", texto: "As peças de tela e os processos por trás do Wise Partners.", acao: { rotulo: "Ver", to: NA_TELA } },
    paragrafos: ["Estas telas são para quem constrói e mantém o portal.", "Antes de criar algo novo, veja se a peça já existe."],
    esquema: { titulo: "O que há aqui", tipo: "partes", itens: [{ icone: Sparkles, titulo: "Peças de tela" }, { icone: ClipboardList, titulo: "Processos" }] },
  },
];

const TELAS: Record<Publico, Tela[]> = { parceiro: PARCEIRO, empresa: EMPRESA, wise: WISE };
const casa = (telas: Tela[], caminho: string) =>
  // O endereço exato ganha do que tem um código no meio (/conteudos/:id)
  telas.find((t) => t.rotas.includes(caminho)) ?? telas.find((t) => t.rotas.some((r) => matchPath({ path: r, end: true }, caminho)));

/** A tela aberta, para este público. A empresa do link usa o texto do parceiro quando não tem um próprio */
export function telaDe(publico: Publico, caminho: string): Tela | undefined {
  const limpo = caminho.replace(/\/+$/, "") || "/";
  return casa(TELAS[publico], limpo) ?? (publico === "empresa" ? casa(PARCEIRO, limpo) : publico === "parceiro" ? casa(EMPRESA, limpo) : undefined);
}
export const TODAS_AS_TELAS = TELAS;

// ------------------------------------------------------------------ o "i" do menu: uma ou duas frases por seção
const NO_MENU: Record<Publico, Record<string, string>> = {
  parceiro: {
    termos: "O combinado entre a sua empresa e a Wise Makers. Leia e aceite primeiro: é o que libera a sua indicação e protege o que você ganha.",
    curso: "Uma prova rápida e aulas curtas sobre o que a Wise faz e quem indicar. Passando, você ganha o certificado e o link da sua página.",
    indicar: "É por aqui que você leva um cliente até a Wise Makers. Mande o link da sua página ou passe o contato, e a Wise faz o resto.",
    clientes: "As empresas que você indicou para a Wise Makers, e em que pé está cada uma. Não são os clientes da sua empresa: são os que você trouxe para a Wise atender.",
    comunidade: "Todas as empresas do Wise Partners que a sua empresa pode contratar. Encontre quem resolve e a Wise pede a proposta por você.",
    contratacoes: "Para quando a sua empresa quer contratar uma solução da Comunidade. Aqui você acompanha o pedido, compara as propostas e escolhe.",
    rfp: "Para quando a sua empresa é quem vende. São os clientes que pediram uma proposta sua. RFP é a sigla em inglês para pedido de proposta.",
    tarefas: "O que a sua empresa tem para fazer no plano que montamos com você, semana a semana.",
    plano: "O plano de ação da sua empresa: onde está, aonde quer chegar e o que fazer em cada mês.",
    resultados: "As vendas da empresa antes e depois do plano: faturamento, ticket e quanto cada vendedor traz. Só a conta principal vê.",
    empresa: "O seu nível no programa, a sua marca, a página da empresa na Comunidade e as contas da equipe.",
  },
  empresa: {
    inicio: "O resumo da semana: o que fazer, o que falta mandar e quanto do plano já andou.",
    tarefas: "O que a sua empresa tem para fazer, com responsável, prazo e o jeito de fazer. Comece por aqui no dia a dia.",
    plano: "O plano que a Wise montou para a sua empresa: o que encontramos, o que decidimos e o trabalho de cada mês.",
    resultados: "As vendas da empresa antes e depois do plano: faturamento, ticket e quanto cada vendedor traz. Só a conta principal vê.",
    diagnostico: "A lista de informações que a Wise pediu para montar o plano com os números reais da sua empresa. Mande o que falta.",
    formacao: "As aulas e as ferramentas, para rever quando precisar. As que importam agora já estão dentro das tarefas.",
    equipe: "Só para a liderança: quem da empresa tem conta, o que cada pessoa fez e o que está atrasado.",
    empresa: "Os dados da sua empresa e o contato do consultor que acompanha vocês.",
    contratacoes: "Os sistemas e serviços que a sua empresa está contratando com a ajuda da Wise, com a proposta de cada fornecedor.",
    rfp: "Os clientes que pediram uma proposta à sua empresa. RFP é a sigla em inglês para pedido de proposta.",
    catalogo: "Todas as empresas do Wise Partners que a sua empresa pode contratar, com a ajuda da Wise.",
    oportunidades: "Conhece outra empresa que precisa vender mais? Apresente à Wise por aqui e acompanhe o andamento.",
    parceria: "Os termos e as regras do programa.",
    "ser-parceiro": "A sua empresa também pode indicar clientes para a Wise e ganhar com isso. São dois passos: os termos e a prova.",
    indicar: "É por aqui que você apresenta outra empresa à Wise Makers. Mande o link da sua página ou passe o contato, e a Wise faz o resto.",
    clientes: "As empresas que você indicou para a Wise Makers, e em que pé está cada uma. Não são os clientes da sua empresa.",
    comunidade: "Todas as empresas do Wise Partners que a sua empresa pode contratar. Encontre quem resolve e a Wise pede a proposta por você.",
    "minha-parceria": "O seu nível no programa, a sua marca, a página da empresa na Comunidade, o certificado e os termos.",
  },
  wise: {
    conversas: "As conversas da Wise com as empresas no WhatsApp e o que a IA leu delas, para você responder e conferir.",
    tarefas: "O que cada pessoa da Wise tem para fazer hoje e o que atrasou. Comece o dia por aqui.",
    candidatos: "Quem quer entrar no programa: o funil de cadastros, os termos aceitos, a Base Ativa e as campanhas que trazem gente.",
    catalogo: "A vitrine de todas as empresas do Wise Partners e a ficha de cada uma. Use para achar quem resolve o problema de um cliente.",
    formacao: "Como apresentar a Wise e o que as empresas estudam no portal delas.",
    hub: "As empresas com plano de ação no portal: quem está avançando, quem parou e o conteúdo que elas usam.",
    oportunidades: "Os clientes que os parceiros trouxeram, os pedidos de proposta em andamento e as comissões a pagar.",
    resultados: "Os números do programa: empresas, indicações, clientes e receita no período.",
    ajustes: "As contas de acesso, as aulas e a prova dos parceiros, e o Ver como, que mostra o portal de cada tipo de pessoa.",
  },
};
/** Quem é só do Financeiro vê em Oportunidades apenas as comissões */
export const noMenu = (publico: Publico, secao: string, abas: { to: string }[] = []) =>
  publico === "wise" && secao === "oportunidades" && abas.length === 1 && abas[0].to === "/app/comissoes"
    ? "As comissões dos parceiros: o que está liberado, o que espera a nota fiscal e o que já foi pago."
    : NO_MENU[publico][secao];
