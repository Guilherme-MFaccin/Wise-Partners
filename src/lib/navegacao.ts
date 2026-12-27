import {
  Award, BarChart3, Building2, ClipboardCheck, ClipboardList, FileText, GraduationCap, Store, Handshake, Home, ListChecks, MessageCircle, Send, Settings2, Target, UserPlus, Users, type LucideIcon } from "lucide-react";

// Arquitetura do portal (v4, 28/11/2026, formulário de simplificação): menos seções, poucas abas, só o que se usa toda semana.
// O menu lateral mostra as seções; a barra de abas no topo da página mostra as abas da seção atual.
// `papeis`: quem vê a aba (sem papeis = todos do público da área). Uma seção aparece se ao menos uma aba aparecer.
// Papéis internos: Gestão (admin; parcerias é o nome antigo) e Time do grupo (consultor; comercial é o nome antigo).
// A marcação Financeiro conta como o papel "financeiro" para o menu.

export type Aba = { to: string; rotulo: string; papeis?: string[]; exato?: boolean; prefixos?: string[] };
export type SecaoNav = { id: string; rotulo: string; curto?: string; icone: LucideIcon; descricao: string; abas: Aba[] };

const GESTAO = ["admin", "parcerias"];
const TIME = ["consultor", "comercial"];
const GESTAO_E_TIME = [...GESTAO, ...TIME];
const FINANCEIRO = ["financeiro"];

export const SECOES_INTERNAS: SecaoNav[] = [
  {
    // Conversas (05/12/2026): o portal gira em torno do contato com as empresas. Primeiro a conversa (grupos e conversas
    // particulares com os contatos, no WhatsApp), depois o que a IA já leu das conversas e das reuniões para ir à ficha.
    id: "conversas", rotulo: "Conversas", icone: MessageCircle, descricao: "Com quem das empresas a Wise está falando",
    abas: [
      { to: "/app/mensagens", rotulo: "Mensagens", papeis: GESTAO },
      // 07/12/2026: conversas de venda com os clientes que os parceiros trazem, cada uma ligada à oportunidade
      { to: "/app/conversas/clientes", rotulo: "Possíveis clientes", papeis: GESTAO },
      { to: "/app/conversas", rotulo: "Para conferir", papeis: GESTAO },
    ],
  },
  {
    id: "tarefas", rotulo: "Tarefas", icone: ListChecks, descricao: "O que fugiu da regra e precisa de alguém da Wise",
    abas: [{ to: "/app", rotulo: "Tarefas", exato: true, papeis: GESTAO }],
  },
  {
    // Cadastros (30/11/2026): toda a entrada de empresas num lugar só. O funil (com a fila de quem se cadastrou pela página como
    // primeira coluna), a Base Ativa e as campanhas.
    id: "candidatos", rotulo: "Cadastros", icone: UserPlus, descricao: "Quem chegou, em que etapa está a entrada, quem aceitou os termos e de qual campanha veio",
    abas: [
      { to: "/app/candidatos/funil", rotulo: "Funil", papeis: GESTAO, prefixos: ["/app/candidatos"] },
      { to: "/app/base-ativa", rotulo: "Base Ativa", papeis: GESTAO },
      // 07/12/2026: os termos de serviço no lugar da minuta do contrato; quem aceitou e o link público
      { to: "/app/contrato", rotulo: "Termos de serviço", papeis: GESTAO },
      { to: "/app/candidatos/campanhas", rotulo: "Campanhas", papeis: GESTAO },
      { to: "/app/candidatos/formulario", rotulo: "Formulário", papeis: GESTAO },
    ],
  },
  {
    // Comunidade (30/11/2026): a vitrine em cartões e todas as empresas em lista (com a ficha de cada uma). Ofertas e pedidos e
    // Links importantes saíram: a empresa publica a oferta na própria página; os links ficam em Cadastros, Campanhas.
    id: "catalogo", rotulo: "Comunidade", icone: Store, descricao: "Vitrine e todas as empresas",
    abas: [
      { to: "/app/comunidade", rotulo: "Vitrine", papeis: GESTAO_E_TIME, prefixos: ["/app/comunidade/"] },
      { to: "/app/parceiros", rotulo: "Empresas", papeis: GESTAO, prefixos: ["/app/parceiros/", "/app/catalogo/membros", "/app/catalogo/clientes", "/app/comunicados"] },
    ],
  },
  {
    // Time do grupo (30/11/2026): as aulas Como vender a Wise Makers. A Gestão edita as aulas em Ajustes, Capacitação.
    id: "formacao", rotulo: "Formação", icone: GraduationCap, descricao: "Como apresentar a Wise Makers e o conteúdo que as empresas estudam",
    abas: [
      { to: "/app/formacao", rotulo: "Como vender", papeis: TIME, exato: true },
      // 11/12/2026: as aulas, o Método Wise e as ferramentas do antigo Wise Hub, as mesmas que as empresas veem
      { to: "/app/formacao/aulas", rotulo: "Aulas", papeis: GESTAO_E_TIME, prefixos: ["/app/formacao/aulas/"] },
      { to: "/app/formacao/metodo", rotulo: "Método Wise", papeis: GESTAO_E_TIME },
      { to: "/app/formacao/ferramentas", rotulo: "Ferramentas", papeis: GESTAO_E_TIME, prefixos: ["/app/formacao/ferramentas/"] },
    ],
  },
  {
    // 11/12/2026: as empresas da área do cliente (Wise Hub integrado): quem fez o diagnóstico com a Wise e quem montou o plano
    // sozinho pelo formulário guiado, o conteúdo que elas estudam e o roteiro e os prompts do diagnóstico.
    id: "hub", rotulo: "Empresas clientes", curto: "Clientes", icone: Building2, descricao: "Empresas com plano de ação no portal, conteúdo e método do diagnóstico",
    abas: [
      { to: "/app/hub/empresas", rotulo: "Empresas", papeis: GESTAO_E_TIME },
      { to: "/app/hub/conteudos", rotulo: "Conteúdos", papeis: GESTAO, prefixos: ["/app/hub/conteudos/"] },
      { to: "/app/hub/roteiro", rotulo: "Roteiro e prompts", papeis: GESTAO },
    ],
  },
  {
    // 09/12/2026: Leads Wise (o que os parceiros trazem para a Wise fechar, pelo caminho do Diagnóstico Comercial 360),
    // RFP (clientes escolhendo um sistema com os fornecedores da rede; substitui o antigo "Para os parceiros") e Comissões.
    // Diagnósticos saiu: o diagnóstico é uma etapa dos Leads Wise.
    id: "oportunidades", rotulo: "Oportunidades", icone: Handshake, descricao: "Leads que a Wise fecha, pedidos de RFP com os fornecedores e o que se paga",
    abas: [
      { to: "/app/oportunidades/wise", rotulo: "Leads Wise", papeis: GESTAO_E_TIME, prefixos: ["/app/oportunidades/o/"] },
      { to: "/app/rfp", rotulo: "RFP", papeis: GESTAO_E_TIME, prefixos: ["/app/rfp/"] },
      { to: "/app/comissoes", rotulo: "Comissões", papeis: [...GESTAO, ...FINANCEIRO] },
    ],
  },
  {
    id: "resultados", rotulo: "Resultados", icone: BarChart3, descricao: "O programa está trazendo empresas, indicações e clientes?",
    abas: [{ to: "/app/resultados", rotulo: "Resultados", papeis: GESTAO }],
  },
  {
    id: "ajustes", rotulo: "Ajustes", icone: Settings2, descricao: "Usuários, capacitação e Ver como",
    abas: [
      { to: "/app/usuarios", rotulo: "Usuários", papeis: GESTAO },
      { to: "/app/capacitacao", rotulo: "Capacitação", papeis: GESTAO },
      { to: "/app/programa/ver-como", rotulo: "Ver como", papeis: GESTAO },
    ],
  },
];

// Primeira tela de cada pessoa do time: a primeira aba que ela vê
export function inicioInterno(papeis: string[]) {
  for (const s of SECOES_INTERNAS) for (const a of s.abas) if (!a.papeis || a.papeis.some((x) => papeis.includes(x))) return a.to;
  return "/app/conta";
}

// Área logada das empresas (Comunidade Wise Partners). Filtros: `responsavel` (só o responsável nomeado), `onboarding` (só com plano),
// `comercial` (só parceria comercial), `hub` (abas do Catálogo, pelo acesso do banco), `membro` (aba que a empresa sem parceria
// também vê: cliente do grupo ou empresa cadastrada na comunidade), `indicar` (só com o link liberado: parceiro ou cliente confirmado), `rfp` (só quando a empresa concorre num RFP como fornecedora), `compra` (Contratações; na empresa do link, só com uma em aberto).
// Para quem não é parceiro, o Catálogo vem primeiro e as seções usam `rotuloMembro`.
// `plano`: só para empresa com plano de ação (cliente_hub ou plano publicado); `empresaHub`: só para a empresa que veio pelo link de um
// parceiro (cliente_hub); `livre`: todo mundo da área logada vê (Formação e Ferramentas, sem custo para ninguém).
export type AbaParceiro = Aba & {
  responsavel?: boolean; onboarding?: boolean; comercial?: boolean; contador?: "comunicados" | "notificacoes"; hub?: "ver" | "ofertar"; membro?: boolean; indicar?: boolean; rfp?: boolean; compra?: boolean;
  plano?: boolean; empresaHub?: boolean; livre?: boolean;
  // 13/12/2026: cliente do parceiro com diagnóstico (lead da Wise ligado à empresa)
  jornada?: boolean;
  // 21/12/2026: só a liderança da empresa do link (o acesso responsável)
  lideranca?: boolean;
  // 27/12/2026: tela de dentro da seção. Não entra na barra de abas e tem o botão Voltar
  dentro?: boolean;
};
export type SecaoParceiro = Omit<SecaoNav, "abas"> & { abas: AbaParceiro[]; rotuloMembro?: string };

export const SECOES_PARCEIRO: SecaoParceiro[] = [
  {
    id: "inicio", rotulo: "Início", icone: Home, descricao: "O que fazer agora",
    abas: [{ to: "/parceiro", rotulo: "Início", exato: true }],
  },
  {
    // 16/12/2026: Tarefas virou item do menu principal, logo depois do Início
    id: "tarefas", rotulo: "Tarefas", icone: ListChecks, descricao: "O que fazer em cada semana do plano",
    abas: [{ to: "/parceiro/tarefas", rotulo: "Tarefas", membro: true, plano: true }],
  },
  {
    // 11/12/2026: o plano de ação de 3 meses (antigo Wise Hub); dentro dele, Plano, Diagnóstico e Riscos
    id: "plano", rotulo: "Meu plano", icone: Target, descricao: "O plano de ação, o porquê de cada decisão e os riscos",
    // 01/2027 (migração 105): os objetivos medidos e o cronograma do mesmo plano
    abas: [
      { to: "/parceiro/plano", rotulo: "O plano", membro: true, plano: true },
      { to: "/parceiro/objetivos", rotulo: "Objetivos", membro: true, plano: true },
      { to: "/parceiro/cronograma", rotulo: "Cronograma", membro: true, plano: true },
    ],
  },
  {
    // 01/2027: as vendas antes e depois do plano, por mês e por vendedor. Só a conta principal vê o faturamento
    id: "resultados", rotulo: "Resultados", icone: BarChart3, descricao: "As vendas da empresa antes e depois do plano",
    abas: [
      { to: "/parceiro/resultados", rotulo: "Resultados", lideranca: true, exato: true },
      { to: "/parceiro/resultados/relatorio", rotulo: "Relatório do projeto", lideranca: true, dentro: true },
    ],
  },
  {
    // 13/12/2026: cliente do parceiro no diagnóstico gratuito (passos e dados pedidos). 16/12/2026: vira Levantamento,
    // para não repetir o nome da visão Diagnóstico dentro de Meu plano
    id: "diagnostico", rotulo: "Levantamento", icone: ClipboardCheck, descricao: "Os dados que a Wise pediu e em que passo está o trabalho",
    abas: [{ to: "/parceiro/diagnostico", rotulo: "Levantamento", jornada: true }],
  },
  {
    // 11/12/2026: aulas e ferramentas do antigo Wise Hub, livres para todas as empresas da área logada. O Método Wise saiu em 26/12/2026
    id: "formacao", rotulo: "Formação", icone: GraduationCap, descricao: "As aulas e as ferramentas de cálculo",
    abas: [
      { to: "/parceiro/formacao", rotulo: "Aulas", livre: true, prefixos: ["/parceiro/formacao/"] },
      { to: "/parceiro/ferramentas", rotulo: "Ferramentas", livre: true, prefixos: ["/parceiro/ferramentas/"] },
    ],
  },
  {
    // 21/12/2026 (migração 89): a liderança acompanha o estudo e as tarefas de cada acesso da empresa
    id: "equipe", rotulo: "Equipe", icone: Users, descricao: "O que cada pessoa da empresa estudou e fez no plano",
    abas: [{ to: "/parceiro/equipe", rotulo: "Equipe", lideranca: true }],
  },
  {
    id: "empresa", rotulo: "Minha empresa", curto: "Empresa", icone: Building2, descricao: "Dados da empresa, quem acompanha e quem trouxe você",
    abas: [{ to: "/parceiro/empresa", rotulo: "Minha empresa", membro: true, empresaHub: true }],
  },
  {
    // 26/12/2026: quem compra. Os serviços que a empresa está escolhendo e quem concorre em cada um
    id: "contratacoes", rotulo: "Contratações", icone: Handshake, descricao: "Os serviços que a sua empresa está contratando e quem concorre em cada um",
    abas: [{ to: "/parceiro/contratacoes", rotulo: "Contratações", membro: true, compra: true }],
  },
  {
    // 09/12/2026: quem vende. A participação da empresa como fornecedora (só aparece para quem tem uma)
    id: "rfp", rotulo: "RFP", icone: ClipboardList, descricao: "Os clientes que pediram proposta para a sua empresa",
    abas: [{ to: "/parceiro/rfp", rotulo: "RFP", membro: true, rfp: true }],
  },
  {
    id: "oportunidades", rotulo: "Indicar", icone: Send, descricao: "Indicar a Wise Makers e acompanhar quem você indicou",
    abas: [
      { to: "/parceiro/indicar", rotulo: "Indicar", membro: true, indicar: true },
      { to: "/parceiro/clientes", rotulo: "Clientes indicados", membro: true, indicar: true },
      { to: "/parceiro/wise-makers", rotulo: "O que a Wise faz", membro: true },
    ],
  },
  {
    // Toda empresa tem a sua página na Comunidade (28/11/2026); Minhas ofertas virou parte dela
    id: "catalogo", rotulo: "Comunidade", icone: Store, descricao: "Comunidade Wise Partners: as empresas e a sua página",
    abas: [
      { to: "/parceiro/catalogo", rotulo: "Comunidade", hub: "ver", membro: true },
      { to: "/parceiro/ficha", rotulo: "Minha página", membro: true },
    ],
  },
  {
    id: "parceria", rotulo: "Minha parceria", curto: "Parceria", icone: Award, descricao: "Termos de serviço e as regras do programa",
    abas: [
      { to: "/parceiro/contrato", rotulo: "Termos de serviço" },
      { to: "/parceiro/regras", rotulo: "Regras" },
    ],
  },
];

// Ordem para a empresa da comunidade (com ou sem o selo de cliente do grupo): o RFP (quando tem), a Comunidade, depois Indicar.
// Notificações e comunicados ficam no sino do topo.
export const ORDEM_MEMBRO = ["tarefas", "plano", "contratacoes", "rfp", "catalogo", "oportunidades", "formacao", "empresa"];
// Empresa que veio pelo link de um parceiro (antigo Wise Hub). 26/12/2026: Formação foi para o fim, porque a empresa segue as tarefas e as
// aulas já estão dentro delas; sem Comunidade nem Indicar. Equipe (21/12/2026) só para a liderança
export const SECOES_EMPRESA_HUB = ["inicio", "tarefas", "plano", "resultados", "diagnostico", "equipe", "empresa", "contratacoes", "rfp", "formacao"];


// A aba ativa é a de caminho mais específico que casa com a URL
export function casaAba(aba: Aba, caminho: string) {
  if (caminho === aba.to) return aba.to.length;
  if (!aba.exato && caminho.startsWith(aba.to + "/")) return aba.to.length;
  for (const p of aba.prefixos ?? []) if (caminho.startsWith(p)) return p.length;
  return 0;
}

export function localizar<T extends Aba>(secoes: { abas: T[] }[], caminho: string) {
  let melhor: { secao: number; aba: T; peso: number } | null = null;
  secoes.forEach((s, i) => s.abas.forEach((a) => {
    const peso = casaAba(a, caminho);
    if (peso > 0 && (!melhor || peso > melhor.peso)) melhor = { secao: i, aba: a, peso };
  }));
  return melhor as { secao: number; aba: T; peso: number } | null;
}


// Área do parceiro do programa (24/12/2026): o menu é completo e igual para todos os parceiros, desde o primeiro acesso. O que muda com o
// momento da empresa é só a ordem e o recado "Comece por aqui": fica em Termos até o aceite e em Formação até a pessoa passar na prova. O que
// já foi feito vai para o fim do menu, para consultar. A tela em que o parceiro entra são os termos, até o aceite, e depois Indicar.
// Aba sem nada ainda explica o que vai aparecer nela. A empresa cliente e a empresa do link seguem com SECOES_PARCEIRO.
// A primeira aba de cada seção é a tela do menu; as outras são telas de dentro, com o botão Voltar.
export type SecaoApp = SecaoNav & { passageira?: boolean };
type ChaveApp = "termos" | "curso" | "indicar" | "clientes" | "tarefas" | "plano" | "resultados" | "comunidade" | "contratacoes" | "rfp" | "empresa";
const AULAS: Aba[] = [
  { to: "/parceiro/curso", rotulo: "Formação", prefixos: ["/parceiro/curso/"] },
  { to: "/parceiro/formacao", rotulo: "Aulas e ferramentas" },
  { to: "/parceiro/ferramentas", rotulo: "Ferramentas" },
];
const APP: Record<ChaveApp, SecaoApp> = {
  termos: { id: "termos", rotulo: "Termos", icone: FileText, descricao: "O combinado da parceria: ler, aceitar e consultar", abas: [{ to: "/parceiro/contrato", rotulo: "Termos" }] },
  curso: {
    id: "curso", rotulo: "Formação", icone: GraduationCap, descricao: "A prova, as aulas em vídeo e o certificado", abas: AULAS,
  },
  indicar: { id: "indicar", rotulo: "Indicar", icone: Send, descricao: "O link, a página da empresa e o formulário", abas: [{ to: "/parceiro/indicar", rotulo: "Indicar" }] },
  clientes: { id: "clientes", rotulo: "Clientes indicados", curto: "Indicados", icone: Users, descricao: "As empresas que você apresentou à Wise Makers e em que pé está cada uma", abas: [{ to: "/parceiro/clientes", rotulo: "Clientes indicados" }] },
  comunidade: {
    id: "comunidade", rotulo: "Comunidade", icone: Store, descricao: "As empresas parceiras e as ofertas delas",
    abas: [{ to: "/parceiro/catalogo", rotulo: "Comunidade" }],
  },
  // Quem já é cliente da Wise e tem um plano publicado acompanha o plano aqui
  tarefas: { id: "tarefas", rotulo: "Tarefas", icone: ListChecks, descricao: "O que fazer em cada semana do plano", abas: [{ to: "/parceiro/tarefas", rotulo: "Tarefas" }] },
  plano: { id: "plano", rotulo: "Meu plano", icone: Target, descricao: "O plano de ação da sua empresa", abas: [{ to: "/parceiro/plano", rotulo: "O plano" }, { to: "/parceiro/objetivos", rotulo: "Objetivos" }, { to: "/parceiro/cronograma", rotulo: "Cronograma" }] },
  resultados: { id: "resultados", rotulo: "Resultados", icone: BarChart3, descricao: "As vendas da empresa antes e depois do plano", abas: [{ to: "/parceiro/resultados", rotulo: "Resultados" }, { to: "/parceiro/resultados/relatorio", rotulo: "Relatório do projeto" }] },
  // Quem compra (Contratações) e quem vende (RFP) são telas separadas (26/12/2026)
  contratacoes: { id: "contratacoes", rotulo: "Contratações", icone: Handshake, descricao: "Os serviços que a sua empresa está contratando", abas: [{ to: "/parceiro/contratacoes", rotulo: "Contratações" }] },
  rfp: { id: "rfp", rotulo: "RFP", icone: ClipboardList, descricao: "Pedidos de proposta de clientes da Wise", abas: [{ to: "/parceiro/rfp", rotulo: "RFP" }] },
  empresa: {
    id: "empresa", rotulo: "Empresa", icone: Building2, descricao: "Nível, identidade, página e contas",
    abas: [
      { to: "/parceiro/parceria", rotulo: "Empresa" },
      { to: "/parceiro/ficha", rotulo: "Página na Comunidade" },
      { to: "/parceiro/marca", rotulo: "Identidade visual" },
      { to: "/parceiro/contas", rotulo: "Contas da empresa" },
      { to: "/parceiro/pedidos", rotulo: "Pedidos recebidos" },
      { to: "/parceiro/regras", rotulo: "Nível e regras" },
      { to: "/parceiro/conta", rotulo: "Minha conta" },
    ],
  },
};
// Abertas pelo sino, de qualquer lugar: voltam para a tela em que o parceiro entra
const DO_SINO: Aba[] = [{ to: "/parceiro/notificacoes", rotulo: "Avisos" }, { to: "/parceiro/comunicados", rotulo: "Comunicados" }];

export type MomentoParceiro = { faltaAceite: boolean; formado: boolean; temPlano?: boolean; lidera?: boolean };
export function secoesDoApp({ faltaAceite, formado, temPlano, lidera }: MomentoParceiro): SecaoApp[] {
  const comece: ChaveApp | null = faltaAceite ? "termos" : formado ? null : "curso";
  const chaves: ChaveApp[] = [
    ...(faltaAceite ? ["termos" as const] : []), ...(formado ? [] : ["curso" as const]),
    "indicar", "clientes", ...(temPlano ? ["tarefas" as const, "plano" as const, ...(lidera ? ["resultados" as const] : [])] : []), "comunidade", "contratacoes", "rfp", "empresa",
    ...(formado ? ["curso" as const] : []), ...(faltaAceite ? [] : ["termos" as const]),
  ];
  return chaves.map((c) => ({ ...APP[c], abas: [...APP[c].abas, ...(c === (faltaAceite ? "termos" : "indicar") ? DO_SINO : [])], passageira: c === comece }));
}

// O cliente do parceiro também pode ser parceiro (27/12/2026, migração 104). A consultoria fica como está. Até passar na prova, uma aba só,
// "Tornar-se parceiro", com os termos e a formação; depois, ela dá lugar às abas de parceiro. As aulas de gestão ficam como "Aulas", para
// não se confundir com a Formação que dá o certificado.
const SER_PARCEIRO: SecaoParceiro = {
  id: "ser-parceiro", rotulo: "Tornar-se parceiro", curto: "Parceria", icone: Award, descricao: "Aceite os termos, passe na prova e comece a indicar",
  abas: [
    { to: "/parceiro/tornar-se-parceiro", rotulo: "Como funciona" },
    { to: "/parceiro/contrato", rotulo: "Termos" },
    { to: "/parceiro/curso", rotulo: "Formação e prova", prefixos: ["/parceiro/curso/"] },
    { to: "/parceiro/regras", rotulo: "Níveis e regras", dentro: true },
  ],
};
const MINHA_PARCERIA: SecaoParceiro = {
  id: "minha-parceria", rotulo: "Minha parceria", curto: "Parceria", icone: Award, descricao: "Nível, página, identidade, certificado e termos",
  abas: [
    { to: "/parceiro/parceria", rotulo: "Resumo" },
    { to: "/parceiro/ficha", rotulo: "Página na Comunidade" },
    { to: "/parceiro/curso", rotulo: "Formação", prefixos: ["/parceiro/curso/"] },
    { to: "/parceiro/contrato", rotulo: "Termos" },
    ...["marca:Identidade visual", "contas:Contas da empresa", "pedidos:Pedidos recebidos", "regras:Nível e regras"]
      .map((x) => ({ to: `/parceiro/${x.split(":")[0]}`, rotulo: x.split(":")[1], dentro: true })),
  ],
};
const DEPOIS_DA_EMPRESA = (secoes: SecaoParceiro[]) => secoes.findIndex((s) => s.id === "empresa") + 1;
export function comParceria(secoes: SecaoParceiro[], { pode, aberto }: { pode: boolean; aberto: boolean }): SecaoParceiro[] {
  const base = secoes.filter((s) => !aberto || (s.id !== "contratacoes" && s.id !== "rfp"))
    .map((s) => (s.id === "formacao" ? { ...s, rotulo: "Aulas" } : s));
  const novas = aberto ? [APP.indicar, APP.clientes, APP.comunidade, APP.contratacoes, APP.rfp, MINHA_PARCERIA] : pode ? [SER_PARCEIRO] : [];
  const i = DEPOIS_DA_EMPRESA(base);
  return [...base.slice(0, i), ...novas, ...base.slice(i)];
}
