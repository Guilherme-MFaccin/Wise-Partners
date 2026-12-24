import {
  Award, BarChart3, Building2, ClipboardCheck, ClipboardList, FileText, GraduationCap, Store, Handshake, Home, ListChecks, MessageCircle, Send, Settings2, Target, UserPlus, Users, type LucideIcon } from "lucide-react";

// Arquitetura do portal (v4, 28/11/2026, formulário de simplificação): menos seções, poucas abas, só o que se usa toda semana.
// O menu lateral mostra as seções; a barra de abas no topo da página mostra as abas da seção atual.
// `papeis`: quem vê a aba (sem papeis = todos do público da área). Uma seção aparece se ao menos uma aba aparecer.
// Papéis internos: Gestão (admin; parcerias é o nome antigo) e Time do grupo (consultor; comercial é o nome antigo).
// A marcação Financeiro conta como o papel "financeiro" para o menu.

export type Aba = { to: string; rotulo: string; papeis?: string[]; exato?: boolean; prefixos?: string[] };
export type SecaoNav = { id: string; rotulo: string; icone: LucideIcon; descricao: string; abas: Aba[] };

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
    id: "hub", rotulo: "Empresas clientes", icone: Building2, descricao: "Empresas com plano de ação no portal, conteúdo e método do diagnóstico",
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
// também vê: cliente do grupo ou empresa cadastrada na comunidade), `indicar` (só com o link liberado: parceiro ou cliente confirmado), `rfp` (só quando a empresa tem um RFP, como cliente ou fornecedora).
// Para quem não é parceiro, o Catálogo vem primeiro e as seções usam `rotuloMembro`.
// `plano`: só para empresa com plano de ação (cliente_hub ou plano publicado); `empresaHub`: só para a empresa que veio pelo link de um
// parceiro (cliente_hub); `livre`: todo mundo da área logada vê (Formação e Ferramentas, sem custo para ninguém).
export type AbaParceiro = Aba & {
  responsavel?: boolean; onboarding?: boolean; comercial?: boolean; contador?: "comunicados" | "notificacoes" | "pedidos"; hub?: "ver" | "ofertar" | "pedidos"; membro?: boolean; indicar?: boolean; rfp?: boolean;
  plano?: boolean; empresaHub?: boolean; livre?: boolean;
  // 13/12/2026: cliente do parceiro com diagnóstico (lead da Wise ligado à empresa)
  jornada?: boolean;
  // 21/12/2026: só a liderança da empresa do link (o acesso responsável)
  lideranca?: boolean;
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
    abas: [{ to: "/parceiro/plano", rotulo: "Meu plano", membro: true, plano: true }],
  },
  {
    // 13/12/2026: cliente do parceiro no diagnóstico gratuito (passos e dados pedidos). 16/12/2026: vira Levantamento,
    // para não repetir o nome da visão Diagnóstico dentro de Meu plano
    id: "diagnostico", rotulo: "Levantamento", icone: ClipboardCheck, descricao: "Os dados que a Wise pediu e em que passo está o trabalho",
    abas: [{ to: "/parceiro/diagnostico", rotulo: "Levantamento", jornada: true }],
  },
  {
    // 11/12/2026: aulas, Método Wise e ferramentas do antigo Wise Hub, livres para todas as empresas da área logada
    id: "formacao", rotulo: "Formação", icone: GraduationCap, descricao: "Aulas, o Método Wise e as ferramentas de cálculo",
    abas: [
      { to: "/parceiro/formacao", rotulo: "Aulas", livre: true, prefixos: ["/parceiro/formacao/"] },
      { to: "/parceiro/formacao/metodo", rotulo: "Método Wise", livre: true },
      { to: "/parceiro/ferramentas", rotulo: "Ferramentas", livre: true, prefixos: ["/parceiro/ferramentas/"] },
    ],
  },
  {
    // 21/12/2026 (migração 89): a liderança acompanha o estudo e as tarefas de cada acesso da empresa
    id: "equipe", rotulo: "Equipe", icone: Users, descricao: "O que cada pessoa da empresa estudou e fez no plano",
    abas: [{ to: "/parceiro/equipe", rotulo: "Equipe", lideranca: true }],
  },
  {
    id: "empresa", rotulo: "Minha empresa", icone: Building2, descricao: "Dados da empresa, quem acompanha e quem trouxe você",
    abas: [{ to: "/parceiro/empresa", rotulo: "Minha empresa", membro: true, empresaHub: true }],
  },
  {
    // 09/12/2026: o pedido de RFP do cliente e a participação do fornecedor (só aparece para quem tem um)
    id: "rfp", rotulo: "RFP", icone: ClipboardList, descricao: "O seu pedido de RFP ou a sua participação como fornecedora",
    abas: [{ to: "/parceiro/rfp", rotulo: "RFP", membro: true, rfp: true }],
  },
  {
    id: "oportunidades", rotulo: "Indicar", icone: Send, descricao: "Indicar a Wise Makers e acompanhar quem você indicou",
    abas: [
      { to: "/parceiro/indicar", rotulo: "Indicar", membro: true, indicar: true },
      { to: "/parceiro/clientes", rotulo: "Meus clientes", membro: true, indicar: true },
      { to: "/parceiro/wise-makers", rotulo: "O que a Wise faz", membro: true },
    ],
  },
  {
    // Toda empresa tem a sua página na Comunidade (28/11/2026); Minhas ofertas virou parte dela
    id: "catalogo", rotulo: "Comunidade", icone: Store, descricao: "Comunidade Wise Partners: empresas, a sua página e os pedidos",
    abas: [
      { to: "/parceiro/catalogo", rotulo: "Comunidade", hub: "ver", membro: true },
      { to: "/parceiro/ficha", rotulo: "Minha página", membro: true },
      { to: "/parceiro/pedidos", rotulo: "Pedidos", hub: "pedidos", membro: true, contador: "pedidos" },
    ],
  },
  {
    id: "parceria", rotulo: "Minha parceria", icone: Award, descricao: "Termos de serviço e as regras do programa",
    abas: [
      { to: "/parceiro/contrato", rotulo: "Termos de serviço" },
      { to: "/parceiro/regras", rotulo: "Regras" },
    ],
  },
];

// Ordem para a empresa da comunidade (com ou sem o selo de cliente do grupo): o RFP (quando tem), a Comunidade, depois Indicar.
// Notificações e comunicados ficam no sino do topo.
export const ORDEM_MEMBRO = ["tarefas", "plano", "rfp", "catalogo", "oportunidades", "formacao", "empresa"];
// Empresa que veio pelo link de um parceiro (antigo Wise Hub), na ordem pedida em 16/12/2026: Início, Tarefas, Formação, Meu plano,
// Levantamento e Minha empresa; sem Comunidade nem Indicar. Equipe (21/12/2026) só para a liderança
export const SECOES_EMPRESA_HUB = ["inicio", "tarefas", "formacao", "plano", "diagnostico", "equipe", "empresa", "rfp"];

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


// Área do parceiro do programa (26/12/2026): o menu acompanha o momento da empresa. A maior parte dos parceiros passa semanas sem
// cliente e sem comissão, então nenhuma tela existe só para mostrar zero.
// Formação (28/12/2026): vem primeiro, com outra cara, até a pessoa passar na prova. Depois continua no menu, como último item, para rever
// as aulas, ver as novas e baixar o certificado. A tela em que o parceiro entra segue sendo Indicar.
// Clientes só entra com o primeiro cliente e traz a comissão junto. A empresa cliente e a empresa do link
// seguem com SECOES_PARCEIRO. A primeira aba de cada seção é a tela do menu; as outras são telas de dentro, com o botão Voltar.
export type SecaoApp = SecaoNav & { passageira?: boolean };
type ChaveApp = "termos" | "curso" | "indicar" | "clientes" | "comunidade" | "rfp" | "empresa";
const AULAS: Aba[] = [
  { to: "/parceiro/curso", rotulo: "Formação", prefixos: ["/parceiro/curso/"] },
  { to: "/parceiro/formacao", rotulo: "Aulas e ferramentas" },
  { to: "/parceiro/ferramentas", rotulo: "Ferramentas" },
];
const APP: Record<ChaveApp, SecaoApp> = {
  termos: { id: "termos", rotulo: "Termos", icone: FileText, descricao: "Ler e aceitar os termos de serviço", abas: [{ to: "/parceiro", rotulo: "Termos", exato: true }] },
  curso: {
    id: "curso", rotulo: "Formação", icone: GraduationCap, descricao: "A prova, as aulas em vídeo e o certificado", abas: AULAS,
  },
  indicar: { id: "indicar", rotulo: "Indicar", icone: Send, descricao: "O link, a página da empresa e o formulário", abas: [{ to: "/parceiro/indicar", rotulo: "Indicar" }] },
  clientes: { id: "clientes", rotulo: "Clientes", icone: Users, descricao: "Em que pé está cada cliente e a comissão", abas: [{ to: "/parceiro/clientes", rotulo: "Clientes" }] },
  comunidade: {
    id: "comunidade", rotulo: "Comunidade", icone: Store, descricao: "As empresas parceiras e as ofertas delas",
    abas: [{ to: "/parceiro/catalogo", rotulo: "Comunidade" }, { to: "/parceiro/pedidos", rotulo: "Pedidos" }],
  },
  rfp: { id: "rfp", rotulo: "RFP", icone: ClipboardList, descricao: "Pedidos de proposta de clientes da Wise", abas: [{ to: "/parceiro/rfp", rotulo: "RFP" }] },
  empresa: {
    id: "empresa", rotulo: "Empresa", icone: Building2, descricao: "Nível, identidade, página e contas",
    abas: [
      { to: "/parceiro/parceria", rotulo: "Empresa" },
      { to: "/parceiro/ficha", rotulo: "Página na Comunidade" },
      { to: "/parceiro/marca", rotulo: "Identidade visual" },
      { to: "/parceiro/contas", rotulo: "Contas da empresa" },
      { to: "/parceiro/regras", rotulo: "Nível e regras" },
      { to: "/parceiro/contrato", rotulo: "Termos de serviço" },
      { to: "/parceiro/conta", rotulo: "Minha conta" },
    ],
  },
};
// Abertas pelo sino, de qualquer lugar: voltam para a tela em que o parceiro entra
const DO_SINO: Aba[] = [{ to: "/parceiro/notificacoes", rotulo: "Avisos" }, { to: "/parceiro/comunicados", rotulo: "Comunicados" }];

export type MomentoParceiro = { faltaAceite: boolean; formado: boolean; temClientes: boolean };
export function secoesDoApp({ faltaAceite, formado, temClientes }: MomentoParceiro): SecaoApp[] {
  const clientes: ChaveApp[] = temClientes ? ["clientes"] : [];
  const chaves: ChaveApp[] = faltaAceite ? ["termos", ...clientes, "comunidade", "empresa"] : ["indicar", ...clientes, "comunidade", "rfp", "empresa"];
  // Antes do aceite a prova ainda não abre, então os termos vêm na frente
  if (formado) chaves.push("curso"); else chaves.splice(faltaAceite ? 1 : 0, 0, "curso");
  return chaves.map((c) => {
    const abas = [...APP[c].abas, ...(c === (faltaAceite ? "termos" : "indicar") ? DO_SINO : [])];
    return { ...APP[c], abas, passageira: c === "curso" && !formado };
  });
}
