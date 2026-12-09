import {
  Award, BarChart3, ClipboardList, GraduationCap, Store, Handshake, Home, ListChecks, MessageCircle, Send, Settings2, UserPlus, type LucideIcon,
} from "lucide-react";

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
    id: "formacao", rotulo: "Formação", icone: GraduationCap, descricao: "Como apresentar e indicar a Wise Makers",
    abas: [{ to: "/app/formacao", rotulo: "Formação", papeis: TIME }],
  },
  {
    // 05/12/2026: a ordem segue a finalidade do programa. Primeiro o que os parceiros trazem para a Wise (cadastros pelo link e
    // indicações registradas), depois os diagnósticos, o que a Wise devolve aos parceiros e o que se paga.
    id: "oportunidades", rotulo: "Oportunidades", icone: Handshake, descricao: "O que os parceiros trazem para a Wise fechar, o que a Wise leva aos parceiros e o que se paga",
    abas: [
      // 07/12/2026: dois funis de venda. O que os parceiros trazem para a Wise fechar (o gerente de parcerias é o closer)
      // e o que a Wise leva aos parceiros (a venda é do parceiro e a Wise acompanha no grupo).
      { to: "/app/oportunidades/wise", rotulo: "Para a Wise fechar", papeis: GESTAO_E_TIME, prefixos: ["/app/oportunidades/o/"] },
      { to: "/app/oportunidades/parceiros", rotulo: "Para os parceiros", papeis: GESTAO_E_TIME },
      { to: "/app/diagnosticos", rotulo: "Diagnósticos", papeis: GESTAO_E_TIME },
      { to: "/app/comissoes", rotulo: "Comissões", papeis: [...GESTAO, ...FINANCEIRO] },
    ],
  },
  {
    // RFP (09/12/2026): pedidos de RFP dos clientes num quadro por etapa. Os consultores acompanham cada pedido e os
    // fornecedores que concorrem; o cliente acompanha o próprio pedido e cada fornecedor só a própria participação.
    id: "rfp", rotulo: "RFP", icone: ClipboardList, descricao: "Clientes escolhendo um sistema com a Wise: etapa de cada pedido e fornecedores",
    abas: [{ to: "/app/rfp", rotulo: "RFP", papeis: GESTAO_E_TIME, prefixos: ["/app/rfp/"] }],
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
export type AbaParceiro = Aba & {
  responsavel?: boolean; onboarding?: boolean; comercial?: boolean; contador?: "comunicados" | "notificacoes" | "pedidos"; hub?: "ver" | "ofertar" | "pedidos"; membro?: boolean; indicar?: boolean; rfp?: boolean;
};
export type SecaoParceiro = Omit<SecaoNav, "abas"> & { abas: AbaParceiro[]; rotuloMembro?: string };

export const SECOES_PARCEIRO: SecaoParceiro[] = [
  {
    id: "inicio", rotulo: "Início", icone: Home, descricao: "O que fazer agora",
    abas: [{ to: "/parceiro", rotulo: "Início", exato: true }],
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
      { to: "/parceiro/indicacoes", rotulo: "Minhas indicações", membro: true, indicar: true },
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
    id: "parceria", rotulo: "Minha parceria", icone: Award, descricao: "Termos de serviço, capacitação e as regras do programa",
    abas: [
      { to: "/parceiro/contrato", rotulo: "Termos de serviço" },
      { to: "/parceiro/capacitacao", rotulo: "Capacitação", prefixos: ["/parceiro/capacitacao/"] },
      { to: "/parceiro/regras", rotulo: "Regras" },
    ],
  },
];

// Ordem para a empresa da comunidade (com ou sem o selo de cliente do grupo): o RFP (quando tem), a Comunidade, depois Indicar.
// Notificações e comunicados ficam no sino do topo.
export const ORDEM_MEMBRO = ["rfp", "catalogo", "oportunidades"];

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

