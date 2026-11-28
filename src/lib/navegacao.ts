import {
  Award, BarChart3, Building2, Store, Handshake, Home, ListChecks, Send, Settings2, UserPlus, type LucideIcon,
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
    id: "tarefas", rotulo: "Tarefas", icone: ListChecks, descricao: "O que fugiu da regra e precisa de alguém da Wise",
    abas: [{ to: "/app", rotulo: "Tarefas", exato: true, papeis: GESTAO }],
  },
  {
    id: "candidatos", rotulo: "Cadastros", icone: UserPlus, descricao: "Quem chegou pelas páginas e de qual campanha",
    abas: [
      { to: "/app/candidatos", rotulo: "Fila", papeis: GESTAO, exato: true },
      { to: "/app/candidatos/campanhas", rotulo: "Campanhas", papeis: GESTAO },
    ],
  },
  {
    id: "parceiros", rotulo: "Parceiros", icone: Building2, descricao: "Carteira de parceiros e Base Ativa",
    abas: [
      { to: "/app/parceiros", rotulo: "Carteira", papeis: GESTAO_E_TIME, prefixos: ["/app/parceiros/"] },
      { to: "/app/base-ativa", rotulo: "Base Ativa", papeis: GESTAO },
    ],
  },
  {
    id: "catalogo", rotulo: "Comunidade", icone: Store, descricao: "Empresas da comunidade, ofertas e pedidos",
    abas: [
      { to: "/app/catalogo/membros", rotulo: "Empresas", papeis: GESTAO, prefixos: ["/app/catalogo/clientes"] },
      { to: "/app/catalogo", rotulo: "Ofertas e pedidos", papeis: GESTAO, exato: true, prefixos: ["/app/catalogo/pedidos"] },
    ],
  },
  {
    id: "oportunidades", rotulo: "Oportunidades", icone: Handshake, descricao: "Indicações, diagnósticos e comissões",
    abas: [
      { to: "/app/indicacoes", rotulo: "Indicações", papeis: GESTAO_E_TIME },
      { to: "/app/diagnosticos", rotulo: "Diagnósticos", papeis: GESTAO_E_TIME },
      { to: "/app/comissoes", rotulo: "Comissões", papeis: [...GESTAO, ...FINANCEIRO] },
    ],
  },
  {
    id: "resultados", rotulo: "Resultados", icone: BarChart3, descricao: "Estamos no ritmo? O canal se paga?",
    abas: [
      { to: "/app/painel", rotulo: "Painel", papeis: GESTAO },
      { to: "/app/resultado", rotulo: "Canal e custo", papeis: ["admin"], prefixos: ["/app/custos"] },
    ],
  },
  {
    id: "ajustes", rotulo: "Ajustes", icone: Settings2, descricao: "Regras, usuários, capacitação e Ver como",
    abas: [
      { to: "/app/configuracoes", rotulo: "Regras", papeis: GESTAO },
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
// também vê: cliente do grupo ou empresa cadastrada na comunidade), `indicar` (só com o link liberado: parceiro ou cliente confirmado).
// Para quem não é parceiro, o Catálogo vem primeiro e as seções usam `rotuloMembro`.
export type AbaParceiro = Aba & {
  responsavel?: boolean; onboarding?: boolean; comercial?: boolean; contador?: "comunicados" | "notificacoes" | "pedidos"; hub?: "ver" | "ofertar" | "pedidos"; membro?: boolean; indicar?: boolean;
};
export type SecaoParceiro = Omit<SecaoNav, "abas"> & { abas: AbaParceiro[]; rotuloMembro?: string };

export const SECOES_PARCEIRO: SecaoParceiro[] = [
  {
    id: "inicio", rotulo: "Início", icone: Home, descricao: "O que fazer agora",
    abas: [{ to: "/parceiro", rotulo: "Início", exato: true }],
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
    id: "catalogo", rotulo: "Comunidade", icone: Store, descricao: "Comunidade Wise Partners: parceiros, ofertas e pedidos",
    abas: [
      { to: "/parceiro/catalogo", rotulo: "Parceiros e ofertas", hub: "ver", membro: true },
      { to: "/parceiro/ofertas", rotulo: "Minhas ofertas", hub: "ofertar", membro: true },
      { to: "/parceiro/pedidos", rotulo: "Pedidos", hub: "pedidos", membro: true, contador: "pedidos" },
    ],
  },
  {
    id: "parceria", rotulo: "Minha parceria", icone: Award, descricao: "Nível, combinados, capacitação e a sua página",
    abas: [
      { to: "/parceiro/nivel", rotulo: "Meu nível" },
      { to: "/parceiro/parceria", rotulo: "O que combinamos" },
      { to: "/parceiro/acoes", rotulo: "Ações conjuntas" },
      { to: "/parceiro/ficha", rotulo: "Minha página" },
      { to: "/parceiro/capacitacao", rotulo: "Capacitação", prefixos: ["/parceiro/capacitacao/"] },
      { to: "/parceiro/materiais", rotulo: "Kit e materiais" },
      { to: "/parceiro/regras", rotulo: "Regras" },
      { to: "/parceiro/usuarios", rotulo: "Usuários", responsavel: true },
    ],
  },
];

// Ordem para a empresa da comunidade (com ou sem o selo de cliente do grupo): Comunidade primeiro, depois Indicar.
// Notificações e comunicados ficam no sino do topo.
export const ORDEM_MEMBRO = ["catalogo", "oportunidades"];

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

