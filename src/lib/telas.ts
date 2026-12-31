import { matchPath } from "react-router-dom";

// O que cada tela do portal quer da pessoa (01/2027): o banner que abre a tela, o texto curto do "i" no menu e o nome da explicação do "i"
// dentro da tela (src/components/entenda). Um lugar só, por público, porque a mesma tela fala de um jeito com o parceiro, de outro com a empresa que
// veio pelo link dele e de outro com o time da Wise. O layout desenha o banner (src/components/layout/TopoDaTela.tsx); a tela que tem um
// número ou uma situação para contar troca o texto com <BannerDaTela>. Valores em dinheiro nunca ficam aqui: vêm do banco, na própria tela.

export type Publico = "parceiro" | "empresa" | "wise";
export type AcaoBanner = { rotulo: string; to: string }; // "#tela" desce até o conteúdo
export type TextoBanner = { foto: string; titulo: string; texto: string; acao?: AcaoBanner };
export type Tela = {
  rotas: string[]; nome: string;
  /** null: a tela tem capa própria */
  banner: TextoBanner | null;
  /** O nome da explicação do "i", em src/components/entenda: cada tela tem a sua, com cena, texto e forma próprios */
  explica: string;
};

const NA_TELA = "#tela";
const f = (nome: string) => `/banners/${nome}.webp`;

// O projeto de consultoria visto pela empresa (01/2027): iguais para a empresa do parceiro e para o cliente da Wise
const PROJETO: Tela[] = [
  {
    rotas: ["/parceiro/objetivos"], nome: "Objetivos", explica: "objetivos",
    banner: { foto: f("conquista"), titulo: "Aonde a empresa quer chegar, com número", texto: "Cada objetivo do plano tem resultados para medir. É assim que dá para saber se está funcionando.", acao: { rotulo: "Ver os objetivos", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/cronograma"], nome: "Cronograma", explica: "cronograma",
    banner: { foto: f("roteiro"), titulo: "O plano inteiro no calendário", texto: "Cada tarefa na semana dela, com o que depende de quê e o que já passou do prazo.", acao: { rotulo: "Ver o cronograma", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/resultados"], nome: "Resultados", explica: "resultados-empresa",
    banner: { foto: f("resultados"), titulo: "O antes e o depois das vendas", texto: "Quanto a empresa vendia, quanto vende agora e quanto cada vendedor traz.", acao: { rotulo: "Ver os números", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/resultados/relatorio"], nome: "Relatório do projeto", explica: "relatorio",
    banner: { foto: f("plano"), titulo: "O projeto em uma folha", texto: "As vendas, os objetivos e as tarefas, prontos para a reunião com os sócios.", acao: { rotulo: "Abrir o relatório", to: NA_TELA } },
  },
];

// ------------------------------------------------------------------ parceiro (e cliente da Wise, que usa o portal do parceiro)
const PARCEIRO: Tela[] = [
  ...PROJETO,
  {
    rotas: ["/parceiro/consultoria"], nome: "Minha consultoria", explica: "minha-consultoria",
    banner: { foto: f("conversas"), titulo: "A sua consultoria, passo a passo", texto: "Em que etapa estamos, o assunto da próxima reunião e uma aula para você já chegar sabendo.", acao: { rotulo: "Ver a próxima reunião", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/tornar-se-parceiro"], nome: "Tornar-se parceiro", explica: "tornar-se-parceiro",
    banner: { foto: f("parceria"), titulo: "A sua empresa também pode indicar", texto: "Você já conhece o trabalho da Wise por dentro. Apresente outra empresa que precisa vender mais e ganhe quando ela fechar.", acao: { rotulo: "Ver os passos", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/contrato"], nome: "Termos", explica: "termos",
    banner: { foto: f("termos"), titulo: "O combinado da nossa parceria", texto: "Tudo o que a sua empresa e a Wise Makers acertaram, em um só lugar, para consultar quando quiser.", acao: { rotulo: "Indicar um cliente", to: "/parceiro/indicar" } },
  },
  {
    rotas: ["/parceiro/curso", "/parceiro/curso/:trilha"], nome: "Formação", explica: "formacao",
    banner: { foto: "/landing/aula-bant.webp", titulo: "Tire o seu certificado e libere o seu link", texto: "Uma prova rápida mostra que você sabe para quem indicar a Wise. As aulas são curtas e estão aqui embaixo para ajudar.", acao: { rotulo: "Começar agora", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/indicar"], nome: "Indicar", explica: "indicar",
    banner: { foto: "/landing/evento.webp", titulo: "Conhece uma empresa que precisa vender mais?", texto: "Apresente essa empresa à Wise Makers. Você abre a porta e a Wise conduz a conversa, a proposta e o trabalho.", acao: { rotulo: "Indicar agora", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/clientes"], nome: "Clientes indicados", explica: "clientes",
    banner: { foto: f("clientes"), titulo: "Quem você já levou para a Wise Makers", texto: "Cada empresa que você apresenta aparece aqui, do primeiro contato ao resultado. Quanto mais você indica, mais este quadro trabalha por você.", acao: { rotulo: "Indicar mais um cliente", to: "/parceiro/indicar" } },
  },
  {
    rotas: ["/parceiro/clientes/:id"], nome: "Um cliente indicado", explica: "um-cliente",
    banner: { foto: "/landing/evento.webp", titulo: "Acompanhe este cliente de perto", texto: "Veja o que já aconteceu, o que a Wise está fazendo agora e o que vem depois.", acao: { rotulo: "Ver o andamento", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/clientes/:id/plano"], nome: "O plano do cliente", explica: "plano-do-cliente",
    banner: { foto: "/banners/plano.webp", titulo: "O plano que a sua indicação abriu", texto: "O diagnóstico e o caminho de cada mês, como a empresa vê. Use para conversar com ela sobre o que já andou.", acao: { rotulo: "Ver o plano", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/comissoes"], nome: "Comissões", explica: "comissoes",
    banner: { foto: f("comissoes"), titulo: "O que você ganha por cliente que indicou", texto: "Quanto está a caminho, quanto já foi liberado e quanto já caiu na conta.", acao: { rotulo: "Ver os meus valores", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/catalogo"], nome: "Comunidade", explica: "comunidade",
    banner: { foto: f("comunidade"), titulo: "Um time de especialistas à sua disposição", texto: "Empresas de vendas, tecnologia, marketing e gestão que já fazem parte do Wise Partners. Encontre quem resolve e deixe a apresentação com a Wise.", acao: { rotulo: "Encontrar uma empresa", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/catalogo/:id"], nome: "A página de uma empresa", explica: "pagina-de-empresa",
    banner: null,
  },
  {
    rotas: ["/parceiro/tarefas"], nome: "Tarefas", explica: "tarefas",
    banner: { foto: f("tarefas"), titulo: "Um passo por semana muda o seu resultado", texto: "O plano da sua empresa já está dividido em tarefas curtas, com responsável, prazo e o jeito de fazer.", acao: { rotulo: "Ver o que fazer agora", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/plano"], nome: "Meu plano", explica: "plano",
    banner: { foto: f("plano"), titulo: "O caminho para vender mais", texto: "Onde a sua empresa está, aonde quer chegar e o que fazer em cada mês.", acao: { rotulo: "Abrir as tarefas", to: "/parceiro/tarefas" } },
  },
  {
    rotas: ["/parceiro/contratacoes"], nome: "Contratações", explica: "contratacoes",
    banner: { foto: f("contratacoes"), titulo: "O que mais a sua empresa precisa resolver?", texto: "A Comunidade tem empresas de vendas, tecnologia, marketing e gestão. A Wise ajuda você a comparar e a escolher.", acao: { rotulo: "Escolher na Comunidade", to: "/parceiro/catalogo" } },
  },
  {
    rotas: ["/parceiro/contratacoes/:id"], nome: "Uma contratação", explica: "uma-contratacao",
    banner: { foto: f("contratacoes"), titulo: "Compare com calma e escolha bem", texto: "As empresas que concorrem estão lado a lado, com a proposta e o próximo passo de cada uma.", acao: { rotulo: "Ver quem está concorrendo", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/rfp"], nome: "RFP", explica: "rfp",
    banner: { foto: f("rfp"), titulo: "Clientes que podem contratar a sua empresa", texto: "A Wise chama a sua empresa quando um cliente precisa do que você vende. Uma página completa ajuda você a ser lembrado.", acao: { rotulo: "Melhorar a minha página", to: "/parceiro/ficha" } },
  },
  {
    rotas: ["/parceiro/rfp/:id"], nome: "Um pedido de proposta", explica: "um-pedido",
    banner: { foto: f("rfp"), titulo: "Mostre por que a sua empresa é a escolha certa", texto: "Entenda o que o cliente precisa e responda rápido. Quem responde primeiro conversa com mais calma.", acao: { rotulo: "Ver o que o cliente pediu", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/parceria"], nome: "Empresa", explica: "empresa",
    banner: { foto: f("empresa"), titulo: "A sua empresa no Wise Partners", texto: "O seu nível, a sua marca e quem da equipe usa o portal.", acao: { rotulo: "Completar a minha página", to: "/parceiro/ficha" } },
  },
  {
    rotas: ["/parceiro/ficha"], nome: "Página na Comunidade", explica: "ficha",
    banner: { foto: f("empresa"), titulo: "A sua vitrine para a Comunidade", texto: "É por esta página que clientes e parceiros decidem chamar a sua empresa. Deixe claro o que você resolve.", acao: { rotulo: "Editar a minha página", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/marca"], nome: "Identidade visual", explica: "marca",
    banner: { foto: f("ajustes"), titulo: "A sua marca em tudo o que o cliente vê", texto: "O logo, o banner e as cores daqui aparecem na sua página de indicação e na Comunidade.", acao: { rotulo: "Ajustar a minha marca", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/contas"], nome: "Contas da empresa", explica: "contas",
    banner: { foto: f("equipe"), titulo: "Mais gente indicando, mais resultado", texto: "Cada pessoa da equipe com a própria conta, a própria foto e as próprias indicações.", acao: { rotulo: "Ver as contas", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/pedidos"], nome: "Pedidos recebidos", explica: "pedidos",
    banner: { foto: f("pedidos"), titulo: "Tem gente querendo falar com você", texto: "Quem se interessou pela sua empresa na Comunidade aparece aqui.", acao: { rotulo: "Ver os pedidos", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/regras"], nome: "Nível e regras", explica: "regras",
    banner: { foto: f("conquista"), titulo: "Suba de nível e ganhe mais espaço", texto: "Cada cliente que você traz aproxima a sua empresa do próximo nível, com mais apoio e mais visibilidade.", acao: { rotulo: "Ver o que falta", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/wise-makers"], nome: "O que a Wise faz", explica: "wise-makers",
    banner: { foto: "/landing/equipe.webp", titulo: "Entenda a Wise em poucos minutos", texto: "O que ela entrega, para quem é e como falar dela sem precisar vender.", acao: { rotulo: "Indicar um cliente", to: "/parceiro/indicar" } },
  },
  {
    rotas: ["/parceiro/conta"], nome: "Minha conta", explica: "conta",
    banner: { foto: f("cadastros"), titulo: "Uma conta com a sua cara", texto: "Nome, foto e telefone certos ajudam a Wise e os clientes a saberem com quem estão falando.", acao: { rotulo: "Conferir os meus dados", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/notificacoes"], nome: "Avisos", explica: "avisos",
    banner: { foto: f("avisos"), titulo: "Fique por dentro sem precisar procurar", texto: "O que mudou nos seus clientes, nas suas propostas e na parceria aparece aqui primeiro.", acao: { rotulo: "Ver os avisos", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/comunicados"], nome: "Comunicados", explica: "comunicados",
    banner: { foto: f("avisos"), titulo: "Recados da Wise para a sua empresa", texto: "Novidades do programa, eventos e materiais que ajudam você a indicar melhor.", acao: { rotulo: "Ler os comunicados", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/formacao", "/parceiro/formacao/trilha/:slug", "/parceiro/formacao/:slug"], nome: "Aulas", explica: "aulas",
    banner: { foto: f("aulas"), titulo: "Aprenda hoje, use amanhã", texto: "Aulas curtas de vendas e gestão comercial, livres para toda a sua equipe.", acao: { rotulo: "Escolher uma aula", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/ferramentas", "/parceiro/ferramentas/:slug"], nome: "Ferramentas", explica: "ferramentas",
    banner: { foto: f("comissoes"), titulo: "Faça a conta antes de decidir", texto: "Calculadoras e autoavaliações simples para enxergar o comercial da sua empresa em números.", acao: { rotulo: "Escolher uma ferramenta", to: NA_TELA } },
  },
];

// ------------------------------------------------------------------ empresa que veio pelo link de um parceiro
const EMPRESA: Tela[] = [
  ...PROJETO,
  {
    // O cliente do parceiro lê os termos antes de poder indicar: o botão leva para a formação, que existe antes e depois da prova
    rotas: ["/parceiro/contrato"], nome: "Termos", explica: "termos",
    banner: { foto: f("termos"), titulo: "O combinado da nossa parceria", texto: "Tudo o que a sua empresa e a Wise Makers acertaram sobre indicações, em um só lugar. A consultoria tem o seu próprio contrato e não muda.", acao: { rotulo: "Ir para a formação", to: "/parceiro/curso" } },
  },
  {
    rotas: ["/parceiro"], nome: "Início", explica: "inicio",
    banner: { foto: f("inicio"), titulo: "Reestruture seu time de vendas", texto: "Cada pessoa com a sua função, uma rotina que se repete e metas com número. O caminho já está dividido em tarefas.", acao: { rotulo: "Ver as tarefas", to: "/parceiro/tarefas" } },
  },
  {
    rotas: ["/parceiro/tarefas"], nome: "Tarefas", explica: "tarefas",
    banner: { foto: f("tarefas"), titulo: "Um passo por semana muda o resultado", texto: "O plano da sua empresa em tarefas curtas, com responsável, prazo e o jeito de fazer.", acao: { rotulo: "Ver o que fazer agora", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/plano"], nome: "Meu plano", explica: "plano",
    banner: { foto: f("plano"), titulo: "O caminho para vender mais", texto: "Onde a empresa está, aonde quer chegar e o que fazer em cada mês.", acao: { rotulo: "Abrir as tarefas", to: "/parceiro/tarefas" } },
  },
  {
    rotas: ["/parceiro/diagnostico"], nome: "Levantamento", explica: "levantamento",
    banner: { foto: f("levantamento"), titulo: "Números reais, plano sob medida", texto: "Com as informações da empresa, a Wise monta um plano feito para ela, e não uma estimativa.", acao: { rotulo: "Ver o que falta mandar", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/equipe"], nome: "Equipe", explica: "equipe",
    banner: { foto: f("equipe"), titulo: "Uma conta para cada pessoa", texto: "Quem vai cuidar das tarefas entra com a própria conta. Aqui você acompanha todas.", acao: { rotulo: "Ver a equipe", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/empresa"], nome: "Minha empresa", explica: "minha-empresa",
    banner: { foto: f("empresa"), titulo: "Quem está com a sua empresa nesta jornada", texto: "O seu consultor na Wise, quem trouxe vocês e o que a Wise já sabe da empresa.", acao: { rotulo: "Conferir os dados", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/contratacoes"], nome: "Contratações", explica: "contratacoes",
    banner: { foto: f("contratacoes"), titulo: "Escolha o fornecedor certo, com a Wise ao lado", texto: "As empresas que concorrem pelo seu pedido ficam lado a lado, com a proposta de cada uma.", acao: { rotulo: "Ver as propostas", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/formacao", "/parceiro/formacao/trilha/:slug", "/parceiro/formacao/:slug"], nome: "Aulas", explica: "aulas-da-empresa",
    banner: { foto: f("aulas"), titulo: "Reveja uma aula quando precisar", texto: "As mesmas aulas que estão nas suas tarefas, reunidas para consultar com a equipe.", acao: { rotulo: "Escolher uma aula", to: NA_TELA } },
  },
  {
    rotas: ["/parceiro/conta"], nome: "Minha conta", explica: "conta",
    banner: { foto: f("cadastros"), titulo: "Uma conta com a sua cara", texto: "Nome, foto e telefone certos ajudam a Wise a saber com quem está falando.", acao: { rotulo: "Conferir os meus dados", to: NA_TELA } },
  },
];

// ------------------------------------------------------------------ time da Wise
const WISE: Tela[] = [
  // A consultoria integral (31/12/2026, migração 115)
  {
    rotas: ["/app/consultoria"], nome: "Hoje na consultoria", explica: "wise-integral-hoje",
    banner: { foto: f("roteiro"), titulo: "Chegue à reunião sabendo o próximo passo", texto: "O que preparar, o que registrar e quem cobrar, na ordem de fazer. Os clientes da sua carteira em uma lista só.", acao: { rotulo: "Ver o que fazer", to: NA_TELA } },
  },
  {
    rotas: ["/app/consultoria/clientes"], nome: "Clientes da consultoria", explica: "wise-integral-clientes",
    banner: { foto: f("empresas"), titulo: "Nenhum cliente fica sem a próxima data", texto: "Cada empresa com o sinal, o motivo e a etapa em que o trabalho está.", acao: { rotulo: "Ver a carteira", to: NA_TELA } },
  },
  {
    rotas: ["/app/consultoria/clientes/:id"], nome: "Um cliente da carteira", explica: "wise-integral-cliente",
    banner: { foto: f("empresa"), titulo: "Tudo deste cliente em um lugar", texto: "O plano, as tarefas dos dois lados, as reuniões, o diagnóstico e os números. O Resumo diz por onde começar.", acao: { rotulo: "Ver como está", to: NA_TELA } },
  },
  {
    rotas: ["/app/consultoria/clientes/:id/reuniao/:reuniao"], nome: "Uma reunião da consultoria", explica: "wise-integral-reuniao",
    banner: { foto: f("conversas"), titulo: "Prepare, conduza e feche no mesmo dia", texto: "O preparo antes, a pauta durante e o resumo para o cliente logo depois.", acao: { rotulo: "Abrir a reunião", to: NA_TELA } },
  },
  {
    rotas: ["/app/consultoria/metodo"], nome: "Método", explica: "wise-metodo",
    banner: { foto: f("aulas"), titulo: "O jeito Wise de fazer, etapa por etapa", texto: "As aulas, as perguntas e os modelos para conduzir cada parte do trabalho. Só para os consultores da Wise.", acao: { rotulo: "Ver as etapas", to: NA_TELA } },
  },
  {
    rotas: ["/app/consultoria/metodo/:passo"], nome: "Uma etapa do método", explica: "wise-metodo-etapa",
    banner: { foto: f("plano"), titulo: "Do preparo ao que fica pronto", texto: "O que fazer antes, durante e depois da reunião, com a aula de cada parte.", acao: { rotulo: "Ver a etapa", to: NA_TELA } },
  },
  {
    rotas: ["/app/consultoria/metodo/aula/:codigo"], nome: "Uma aula do método", explica: "wise-metodo-aula",
    banner: { foto: f("formacao"), titulo: "Veja a aula pensando em um cliente", texto: "O vídeo continua de onde você parou. Anote o que vai usar na próxima reunião.", acao: { rotulo: "Assistir", to: NA_TELA } },
  },
  {
    rotas: ["/app/consultoria/consultores"], nome: "Carteiras", explica: "wise-consultores",
    banner: { foto: f("equipe"), titulo: "Todas as carteiras na mesma mesa", texto: "Como estão os clientes de cada consultor, quem pediu ajuda e quem está estudando o método.", acao: { rotulo: "Ver as carteiras", to: NA_TELA } },
  },
  {
    rotas: ["/app/tarefas"], nome: "Tarefas", explica: "wise-tarefas",
    banner: { foto: f("tarefas"), titulo: "Comece o dia pelo que não pode esperar", texto: "O que está atrasado e o que vence hoje vem primeiro. Resolva, marque como feito e siga.", acao: { rotulo: "Ver as tarefas", to: NA_TELA } },
  },
  {
    rotas: ["/app/base"], nome: "Base de parceiros", explica: "wise-base-parceiros",
    banner: { foto: f("parceria"), titulo: "Parceria que não conversa, esfria", texto: "Cada parceiro está no grupo certo, com o que fazer e o que dizer. Marque as conversas e siga a ordem.", acao: { rotulo: "Ver com quem falar", to: NA_TELA } },
  },
  {
    rotas: ["/app/mensagens"], nome: "Mensagens", explica: "wise-mensagens",
    banner: { foto: f("conversas"), titulo: "Relacionamento é responder na hora certa", texto: "Todas as conversas da Wise no WhatsApp em um só lugar: parceiros, clientes e grupos.", acao: { rotulo: "Abrir as conversas", to: NA_TELA } },
  },
  {
    rotas: ["/app/conversas"], nome: "Conferir reuniões", explica: "wise-reunioes",
    banner: { foto: f("roteiro"), titulo: "Reunião boa termina com o próximo passo", texto: "As reuniões gravadas pelo Read AI chegam aqui. Leve ao Claude, confira e guarde na ficha.", acao: { rotulo: "Conferir agora", to: NA_TELA } },
  },
  {
    rotas: ["/app/preparar"], nome: "Preparar para o Claude", explica: "wise-preparar",
    banner: { foto: f("levantamento"), titulo: "Conte uma vez. O texto sai pronto", texto: "Preencha o que aconteceu e o portal monta o pedido completo, com o contexto da empresa, para colar no Claude.", acao: { rotulo: "Começar", to: NA_TELA } },
  },
  {
    rotas: ["/app/candidatos/funil"], nome: "Novos parceiros", explica: "wise-funil",
    banner: { foto: f("cadastros"), titulo: "O próximo grande parceiro pode estar aqui", texto: "Quem acabou de se cadastrar está na primeira coluna. Chame ainda hoje, enquanto o interesse está quente.", acao: { rotulo: "Ver quem chegou", to: NA_TELA } },
  },
  {
    rotas: ["/app/base-ativa", "/app/base-ativa/:id"], nome: "Base Ativa", explica: "wise-base-ativa",
    banner: { foto: f("roteiro"), titulo: "Doze semanas para acordar uma carteira", texto: "Em que encontro está cada parceiro, o que falta entregar e quem é o próximo da fila.", acao: { rotulo: "Ver o quadro", to: NA_TELA } },
  },
  {
    rotas: ["/app/candidatos/campanhas"], nome: "Campanhas", explica: "wise-campanhas",
    banner: { foto: f("resultados"), titulo: "Descubra o que traz parceiro de verdade", texto: "Compare as páginas, veja onde as pessoas desistem e invista no que converte.", acao: { rotulo: "Ver os números", to: NA_TELA } },
  },
  {
    rotas: ["/app/comunidade"], nome: "Comunidade", explica: "wise-vitrine",
    banner: { foto: f("comunidade"), titulo: "A solução do seu cliente pode estar aqui", texto: "Encontre a empresa certa da Comunidade e leve um caminho pronto para a próxima reunião.", acao: { rotulo: "Encontrar uma empresa", to: NA_TELA } },
  },
  {
    rotas: ["/app/comunidade/:id"], nome: "A página de uma empresa", explica: "wise-pagina-empresa",
    banner: null,
  },
  {
    rotas: ["/app/parceiros"], nome: "Lista de empresas", explica: "wise-lista",
    banner: { foto: f("empresas"), titulo: "Conheça bem quem cresce com a Wise", texto: "As mesmas empresas da vitrine, em lista: tipo, nível, responsável e o que falta em cada uma.", acao: { rotulo: "Procurar uma empresa", to: NA_TELA } },
  },
  {
    rotas: ["/app/parceiros/:id"], nome: "Ficha da empresa", explica: "wise-ficha",
    banner: { foto: f("empresas"), titulo: "Tudo sobre esta empresa, antes da próxima conversa", texto: "Quem são as pessoas, o que foi combinado e o que ela já trouxe.", acao: { rotulo: "Ver a ficha", to: NA_TELA } },
  },
  {
    rotas: ["/app/catalogo/membros"], nome: "Membros da Comunidade", explica: "wise-membros",
    banner: { foto: f("comunidade"), titulo: "Uma comunidade forte tem páginas completas", texto: "Veja quem já está na vitrine e quem precisa de ajuda para aparecer bem.", acao: { rotulo: "Ver as empresas", to: NA_TELA } },
  },
  {
    rotas: ["/app/catalogo/clientes"], nome: "Clientes do grupo", explica: "wise-clientes-grupo",
    banner: { foto: f("clientes"), titulo: "Quem já confia na Wise também pode indicar", texto: "Todo cliente da Wise entra no portal como parceiro. Convide quem ainda não entrou.", acao: { rotulo: "Ver os clientes", to: NA_TELA } },
  },
  {
    rotas: ["/app/comunicados"], nome: "Comunicados", explica: "wise-comunicados",
    banner: { foto: f("avisos"), titulo: "Um recado bem dado vale por dez reuniões", texto: "Avise todos os parceiros, ou só um grupo, e veja quem leu.", acao: { rotulo: "Escrever um comunicado", to: NA_TELA } },
  },
  {
    rotas: ["/app/formacao/aulas", "/app/formacao/aulas/trilha/:slug", "/app/formacao/aulas/:slug"], nome: "Aulas", explica: "wise-aulas",
    banner: { foto: f("aulas"), titulo: "O que as empresas estão aprendendo", texto: "As aulas de vendas e gestão que os clientes e parceiros veem no portal deles.", acao: { rotulo: "Escolher uma aula", to: NA_TELA } },
  },
  {
    rotas: ["/app/formacao/ferramentas", "/app/formacao/ferramentas/:slug"], nome: "Ferramentas", explica: "wise-ferramentas",
    banner: { foto: f("comissoes"), titulo: "Faça a conta junto com o cliente", texto: "Calculadoras e autoavaliações para usar em uma reunião e sair com um número na mão.", acao: { rotulo: "Escolher uma ferramenta", to: NA_TELA } },
  },
  {
    rotas: ["/app/hub/empresas"], nome: "Consultoria de parceiros", explica: "wise-consultoria",
    banner: { foto: f("empresas"), titulo: "Plano parado não dá resultado", texto: "Veja quem avança, quem parou e quantas vagas de consultoria ainda restam.", acao: { rotulo: "Ver quem parou", to: NA_TELA } },
  },
  {
    rotas: ["/app/hub/empresas/:id"], nome: "Um cliente da consultoria", explica: "wise-cliente-consultoria",
    banner: { foto: f("plano"), titulo: "O plano só vale quando vira tarefa feita", texto: "Quanto este cliente já fez, o que vem agora e se ele está chegando aonde combinou.", acao: { rotulo: "Ver o andamento", to: NA_TELA } },
  },
  {
    rotas: ["/app/hub/conteudos", "/app/hub/conteudos/:id"], nome: "Conteúdos", explica: "wise-conteudos",
    banner: { foto: f("conteudos"), titulo: "Conteúdo bom responde a uma dúvida real", texto: "O que as empresas encontram para aprender e usar. Revise, publique e tire o que envelheceu.", acao: { rotulo: "Ver os conteúdos", to: NA_TELA } },
  },
  {
    rotas: ["/app/hub/roteiro"], nome: "Roteiro e prompts", explica: "wise-roteiro",
    banner: { foto: f("roteiro"), titulo: "Perguntas certas, plano certo", texto: "O roteiro que guia o diagnóstico e as instruções que vão no texto para o Claude.", acao: { rotulo: "Ver o roteiro", to: NA_TELA } },
  },
  {
    rotas: ["/app/oportunidades/wise"], nome: "Clientes indicados", explica: "wise-clientes",
    banner: { foto: f("contratacoes"), titulo: "Cada cartão é um cliente esperando a Wise", texto: "O mesmo quadro que o parceiro vê, com os clientes de todos os parceiros. Avance um hoje e avise quem indicou.", acao: { rotulo: "Ver os clientes", to: NA_TELA } },
  },
  {
    rotas: ["/app/oportunidades/o/:id"], nome: "Uma oportunidade", explica: "wise-cliente",
    banner: { foto: f("contratacoes"), titulo: "Qual é o próximo passo com este cliente?", texto: "Em que etapa ele está, o que falta para avançar e o que já foi combinado.", acao: { rotulo: "Ver a oportunidade", to: NA_TELA } },
  },
  {
    rotas: ["/app/rfp"], nome: "RFP", explica: "wise-rfp",
    banner: { foto: f("rfp"), titulo: "De um lado quem precisa, do outro quem resolve", texto: "Veja os clientes que estão procurando uma solução e as empresas que podem entregar. A Wise junta os dois.", acao: { rotulo: "Ver os pedidos", to: NA_TELA } },
  },
  {
    rotas: ["/app/rfp/:id"], nome: "Um pedido de proposta", explica: "wise-pedido",
    banner: { foto: f("rfp"), titulo: "Leve este pedido até uma boa escolha", texto: "Quem concorre, em que etapa está cada um e o que ainda falta para o cliente decidir.", acao: { rotulo: "Ver o pedido", to: NA_TELA } },
  },
  {
    rotas: ["/app/comissoes"], nome: "Comissões", explica: "wise-comissoes",
    banner: { foto: f("comissoes"), titulo: "Parceiro pago em dia indica de novo", texto: "O que pagar, o que cobrar dos parceiros e o que ainda está a caminho.", acao: { rotulo: "Ver o que pagar", to: NA_TELA } },
  },
  {
    rotas: ["/app/resultados"], nome: "Resultados", explica: "wise-resultados",
    banner: { foto: f("resultados"), titulo: "Todo número aqui tem um nome por trás", texto: "Toque em qualquer um para ver quais empresas, clientes ou contratos entraram na conta.", acao: { rotulo: "Ver os números", to: NA_TELA } },
  },
  {
    rotas: ["/app/contrato/minuta"], nome: "Minuta do contrato", explica: "wise-minuta",
    banner: { foto: f("termos"), titulo: "Parceria boa começa com o combinado claro", texto: "O texto padrão que a empresa lê antes de aceitar.", acao: { rotulo: "Ler o texto", to: NA_TELA } },
  },
  {
    rotas: ["/app/guia", "/app/guia/:processo"], nome: "Guia", explica: "wise-guia",
    banner: { foto: f("formacao"), titulo: "Na dúvida, o passo a passo está aqui", texto: "Cada processo explicado etapa por etapa: o que fazer, em quanto tempo e o que dizer.", acao: { rotulo: "Escolher um processo", to: NA_TELA } },
  },
  {
    rotas: ["/app/usuarios"], nome: "Usuários", explica: "wise-usuarios",
    banner: { foto: f("ajustes"), titulo: "Cada conta é de uma pessoa", texto: "Todos os acessos em uma lista. Abra o portal como qualquer pessoa para conferir o que ela vê.", acao: { rotulo: "Ver as contas", to: NA_TELA } },
  },
  {
    rotas: ["/app/conta"], nome: "Minha conta", explica: "wise-conta",
    banner: { foto: f("cadastros"), titulo: "É com você que o parceiro fala", texto: "O seu nome, a sua foto e o seu WhatsApp aparecem para as empresas que você atende.", acao: { rotulo: "Conferir os meus dados", to: NA_TELA } },
  },
  {
    rotas: ["/app/notificacoes"], nome: "Avisos", explica: "wise-avisos",
    banner: { foto: f("avisos"), titulo: "O que aconteceu enquanto você trabalhava", texto: "Cadastros, aceites, interesses e respostas dos parceiros, do mais novo ao mais antigo.", acao: { rotulo: "Ver os avisos", to: NA_TELA } },
  },
  {
    rotas: ["/app/vitrine", "/app/modelo-e-processos"], nome: "Bastidores do portal", explica: "wise-bastidores",
    banner: { foto: f("conteudos"), titulo: "Como o portal é feito", texto: "As peças de tela e os processos por trás do Wise Partners.", acao: { rotulo: "Ver", to: NA_TELA } },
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
    consultoria: "A consultoria que a Wise Makers faz com a sua empresa: em que etapa estamos, o assunto da próxima reunião e o que fazer até lá.",
    termos: "O combinado entre a sua empresa e a Wise Makers. Leia e aceite primeiro: é o que libera a sua indicação e protege o que você ganha.",
    curso: "Uma prova rápida e aulas curtas sobre o que a Wise faz e quem indicar. Passando, você ganha o certificado e o link da sua página.",
    indicar: "É por aqui que você leva um cliente até a Wise Makers. Mande o link da sua página ou passe o contato, e a Wise faz o resto.",
    clientes: "As empresas que você indicou para a Wise Makers, e em que pé está cada uma. Não são os clientes da sua empresa: são os que você trouxe para a Wise atender.",
    comissoes: "Quanto você ganha pelos clientes que indicou: o que está a caminho, o que foi liberado e o que já caiu na conta.",
    comunidade: "Todas as empresas do Wise Partners que a sua empresa pode contratar. Encontre quem resolve e a Wise pede a proposta por você.",
    contratacoes: "Para quando a sua empresa quer contratar uma solução da Comunidade. Aqui você acompanha o pedido, compara as propostas e escolhe.",
    rfp: "Para quando a sua empresa é quem vende. São os clientes que pediram uma proposta sua. RFP é a sigla em inglês para pedido de proposta.",
    tarefas: "O que a sua empresa tem para fazer no plano que montamos com você, semana a semana.",
    plano: "O plano de ação da sua empresa: onde está, aonde quer chegar e o que fazer em cada mês.",
    resultados: "As vendas da empresa antes e depois do plano: faturamento, ticket e quanto cada vendedor traz. Só a conta principal vê.",
    empresa: "O seu nível no programa, a sua marca, a página da empresa na Comunidade e as contas da equipe.",
  },
  empresa: {
    consultoria: "A consultoria que a Wise Makers faz com a sua empresa: em que etapa estamos, o assunto da próxima reunião e o que fazer até lá.",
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
    comissoes: "Quanto você ganha pelos clientes que indicou: o que está a caminho, o que foi liberado e o que já caiu na conta.",
    comunidade: "Todas as empresas do Wise Partners que a sua empresa pode contratar. Encontre quem resolve e a Wise pede a proposta por você.",
    "minha-parceria": "O seu nível no programa, a sua marca, a página da empresa na Comunidade, o certificado e os termos.",
  },
  wise: {
    conversas: "As conversas da Wise no WhatsApp e as reuniões gravadas que esperam você conferir.",
    tarefas: "O que cada pessoa da Wise tem para fazer com os parceiros hoje, e o que atrasou.",
    "base-parceiros": "Todos os parceiros separados por quando foi a última conversa, quanto indicam e quanto venderam. Cada grupo tem um plano.",
    candidatos: "Tudo o que anda por etapas: os novos parceiros, os clientes que eles indicaram, os pedidos de RFP e as campanhas.",
    "base-ativa": "O programa de 12 semanas que a Wise conduz com o parceiro para ele voltar a falar com os clientes que já tem.",
    catalogo: "Todas as empresas do Wise Partners, na vitrine ou em lista. Use para achar quem resolve o problema de um cliente.",
    consultoria: "Os clientes que o consultor da Wise conduz, reunião a reunião: o que preparar, o plano, as tarefas e os números de cada um.",
    hub: "Os clientes que vieram pelos parceiros e seguem um plano pronto: o que já foi feito, o que vem agora e quem parou.",
    comissoes: "As comissões dos dois lados: o que a Wise paga aos parceiros, o que ela recebe deles e o que ainda está a caminho.",
    resultados: "Os números do programa: de onde vêm os clientes e a receita, e onde o caminho trava.",
    guia: "O passo a passo de cada processo: o que fazer em cada etapa, em quanto tempo, quantos devem seguir e o que dizer.",
    ajustes: "Todas as contas de acesso em uma lista. Dá para abrir o portal como qualquer pessoa e ver o histórico.",
  },
};
export const noMenu = (publico: Publico, secao: string) => NO_MENU[publico][secao];
