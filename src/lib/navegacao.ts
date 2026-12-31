import {
  Award, BarChart3, BookOpen, BriefcaseBusiness, Building2, ClipboardCheck, ClipboardList, Coins, FileText, GraduationCap, Store, Handshake, Home, ListChecks, MessageCircle, Repeat2, Send, Settings2, SquareKanban, Target, Users, type LucideIcon } from "lucide-react";

// Arquitetura do portal (v4, 28/11/2026, formulário de simplificação): menos seções, poucas abas, só o que se usa toda semana.
// O menu lateral mostra as seções; a barra de abas no topo da página mostra as abas da seção atual.
// `papeis`: quem vê a aba (sem papeis = todos do público da área). Uma seção aparece se ao menos uma aba aparecer.
// Papéis internos: Gestão (admin; parcerias é o nome antigo) e Time do grupo (consultor; comercial é o nome antigo).
// A marcação Financeiro conta como o papel "financeiro" para o menu.

export type Aba = { to: string; rotulo: string; papeis?: string[]; exato?: boolean; prefixos?: string[] };
export type SecaoNav = { id: string; rotulo: string; curto?: string; icone: LucideIcon; descricao: string; abas: Aba[]; rotina?: boolean; carteira?: boolean; grupo?: string };

const GESTAO = ["admin", "parcerias"];
const TIME = ["consultor", "comercial"];
const GESTAO_E_TIME = [...GESTAO, ...TIME];
const FINANCEIRO = ["financeiro"];

// Portal do gestor (01/2027): a inteligência artificial fica no Claude, onde o gestor já trabalha, e não dentro do portal. Aqui ficam o que
// está acontecendo e o que falta fazer. Saíram do menu: Possíveis clientes (virou parte de Mensagens), Termos de serviço (o quadro Novos parceiros e
// a ficha já dizem quem aceitou), Formulário, Formação, Capacitação e Ver como (virou um botão na lista de Usuários).
// 30/12/2026: tudo o que anda por etapas fica em Funis; Base Ativa, Consultoria e Comissões têm cada uma o próprio lugar.
// 31/12/2026: a prioridade do portal é a gestão da consultoria. Ela abre o menu de todo mundo, e o programa de parcerias inteiro virou uma parte do
// portal, o grupo "Wise Partners", que abre e fecha no menu (`grupo`, separado por comGrupos).
// `rotina`: as conversas e as tarefas são de quem cuida das parcerias no dia a dia. A Diretoria não vê (veRotina)
export const SECOES_INTERNAS: SecaoNav[] = [
  {
    // 31/12/2026 (migração 115): a carteira de cada consultor, com o método por trás. É outra coisa da consultoria do cliente do parceiro, que segue um
    // plano pronto. `carteira`: só o consultor (atende_consultoria) e a Diretoria, que vê todas
    id: "consultoria", rotulo: "Consultoria", icone: BriefcaseBusiness, descricao: "Os clientes que o consultor da Wise conduz, reunião a reunião", carteira: true,
    abas: [
      // A Diretoria começa pelas carteiras de todos; o consultor, pelo dia dele
      { to: "/app/consultoria/consultores", rotulo: "Carteiras", papeis: ["diretor"] },
      { to: "/app/consultoria", rotulo: "Hoje", exato: true },
      { to: "/app/consultoria/clientes", rotulo: "Clientes", prefixos: ["/app/consultoria/clientes/"] },
      { to: "/app/consultoria/metodo", rotulo: "Método", prefixos: ["/app/consultoria/metodo/"] },
    ],
  },
  {
    // 31/12/2026: cada uma na sua aba do menu, a pedido da Diretoria. O nome mudou com a chegada da consultoria integral
    id: "hub", rotulo: "Consultoria de parceiros", curto: "De parceiros", icone: Target, descricao: "Os clientes que os parceiros indicaram e seguem um plano da Wise",
    abas: [{ to: "/app/hub/empresas", rotulo: "Consultoria de parceiros", papeis: GESTAO_E_TIME, prefixos: ["/app/hub/", "/app/formacao/"] }],
  },
  {
    id: "tarefas", rotulo: "Tarefas", icone: ListChecks, descricao: "O que precisa de alguém da Wise", rotina: true,
    abas: [{ to: "/app/tarefas", rotulo: "Tarefas", papeis: GESTAO }],
  },
  {
    id: "conversas", rotulo: "Conversas", icone: MessageCircle, descricao: "Com quem das empresas a Wise está falando", rotina: true,
    abas: [
      { to: "/app/mensagens", rotulo: "Mensagens", papeis: GESTAO },
      { to: "/app/conversas", rotulo: "Conferir reuniões", papeis: GESTAO },
    ],
  },
  {
    // 01/2027 (migração 113): a carteira do gerente por recência, frequência e valor, com um plano de contato por segmento
    id: "base-parceiros", rotulo: "Base de parceiros", curto: "Base", icone: Users, descricao: "Com quem falar agora e o que dizer a cada grupo de parceiros", rotina: true,
    abas: [{ to: "/app/base", rotulo: "Base de parceiros", papeis: GESTAO }],
  },
  {
    // Um lugar só para tudo o que anda por etapas: quem entra no programa, quem os parceiros indicaram e quem está comprando pela Comunidade
    id: "candidatos", rotulo: "Funis", icone: SquareKanban, descricao: "Novos parceiros, clientes indicados e pedidos de RFP, etapa por etapa",
    abas: [
      { to: "/app/candidatos/funil", rotulo: "Novos parceiros", papeis: GESTAO, prefixos: ["/app/candidatos"] },
      { to: "/app/oportunidades/wise", rotulo: "Clientes indicados", papeis: GESTAO_E_TIME, prefixos: ["/app/oportunidades/o/"] },
      { to: "/app/rfp", rotulo: "RFP", papeis: GESTAO_E_TIME, prefixos: ["/app/rfp/"] },
      { to: "/app/candidatos/campanhas", rotulo: "Campanhas", papeis: GESTAO },
    ],
  },
  {
    id: "base-ativa", rotulo: "Base Ativa", icone: Repeat2, descricao: "A consultoria de 12 semanas que a Wise oferece ao parceiro",
    abas: [{ to: "/app/base-ativa", rotulo: "Base Ativa", papeis: GESTAO, prefixos: ["/app/base-ativa/"] }],
  },
  {
    // As mesmas empresas de dois jeitos: como o cliente vê (Vitrine) e em lista, para conferir e agir (Lista)
    id: "catalogo", rotulo: "Comunidade", icone: Store, descricao: "Todas as empresas, na vitrine e em lista",
    abas: [
      { to: "/app/comunidade", rotulo: "Vitrine", papeis: GESTAO_E_TIME, prefixos: ["/app/comunidade/"] },
      { to: "/app/parceiros", rotulo: "Lista", papeis: GESTAO, prefixos: ["/app/parceiros/", "/app/catalogo/membros", "/app/catalogo/clientes", "/app/comunicados"] },
    ],
  },
  {
    id: "comissoes", rotulo: "Comissões", icone: Coins, descricao: "O que há para pagar aos parceiros e o que há para receber",
    abas: [{ to: "/app/comissoes", rotulo: "Comissões", papeis: [...GESTAO, ...FINANCEIRO] }],
  },
  {
    id: "resultados", rotulo: "Resultados", icone: BarChart3, descricao: "O programa está trazendo clientes e receita? Onde ele trava?",
    abas: [{ to: "/app/resultados", rotulo: "Resultados", papeis: GESTAO }],
  },
  {
    // O passo a passo de tudo. O "Saiba mais" de cada etapa dos funis abre aqui, na parte dela
    id: "guia", rotulo: "Guia", icone: BookOpen, descricao: "O passo a passo de cada processo, etapa por etapa",
    abas: [{ to: "/app/guia", rotulo: "Guia", papeis: GESTAO_E_TIME, prefixos: ["/app/guia/"] }],
  },
  {
    id: "ajustes", rotulo: "Usuários", icone: Settings2, descricao: "Todas as contas, o Ver como e o histórico de acesso",
    abas: [{ to: "/app/usuarios", rotulo: "Usuários", papeis: GESTAO }],
  },
];

/** O que cada pessoa do time vê. Diretoria (30/12/2026): sem as conversas do WhatsApp, que são do gerente de parcerias, e sem as tarefas */
export type PessoaInterna = { papel: string; is_financeiro?: boolean | null; is_diretor?: boolean | null; atende_consultoria?: boolean | null };
export const temCarteira = (p: PessoaInterna | null | undefined) => !!p && p.papel !== "parceiro" && (!!p.atende_consultoria || !!p.is_diretor);
export const veRotina = (p: PessoaInterna | null | undefined) => !!p && GESTAO.includes(p.papel) && !p.is_diretor;
export function secoesInternas(p: PessoaInterna | null | undefined): SecaoNav[] {
  if (!p) return [];
  // Financeiro (28/11/2026): quem é do Time do grupo com a marcação Financeiro vê só as comissões
  const soFinanceiro = p.papel === "financeiro" || (!!p.is_financeiro && TIME.includes(p.papel));
  const meus = [...(soFinanceiro ? ["financeiro"] : [p.papel, ...(p.is_financeiro ? ["financeiro"] : [])]), ...(p.is_diretor ? ["diretor"] : [])];
  return comGrupos(SECOES_INTERNAS.filter((s) => (!s.rotina || veRotina(p)) && (!s.carteira || temCarteira(p)))
    .map((s) => ({ ...s, abas: s.abas.filter((a) => !a.papeis || a.papeis.some((x) => meus.includes(x))) })).filter((s) => s.abas.length > 0));
}

/** O programa de parcerias é uma parte do portal. O grupo só existe para quem também tem uma consultoria no menu: o parceiro que só indica vê tudo solto */
export const WISE_PARTNERS = "Wise Partners";
const DA_CONSULTORIA = ["consultoria", "hub", "plano"];
const DO_PROGRAMA = ["tarefas-programa", "conversas", "base-parceiros", "candidatos", "base-ativa", "catalogo", "comissoes", "resultados-programa", "termos", "curso", "indicar", "clientes", "comunidade", "contratacoes", "rfp", "ser-parceiro", "minha-parceria"];
export function comGrupos<S extends { id: string; abas: { to: string }[]; grupo?: string }>(secoes: S[]): S[] {
  if (!secoes.some((s) => DA_CONSULTORIA.includes(s.id))) return secoes;
  // Tarefas e Resultados existem dos dois lados: na área da Wise são do programa; na da empresa, do plano dela
  const chave = (s: S) => (s.abas[0].to.startsWith("/app/") && ["tarefas", "resultados"].includes(s.id) ? `${s.id}-programa` : s.id);
  const g = secoes.map((s) => (DO_PROGRAMA.includes(chave(s)) ? { ...s, grupo: WISE_PARTNERS } : s));
  // O grupo fica junto, no lugar da primeira seção dele
  const i = g.findIndex((s) => s.grupo);
  return i < 0 ? g : [...g.slice(0, i), ...g.slice(i).filter((s) => s.grupo), ...g.slice(i).filter((s) => !s.grupo)];
}

/** As seções em blocos seguidos: as soltas e as de cada grupo. Grupo de uma seção só não vira grupo */
export function emBlocos<S extends { grupo?: string }>(secoes: S[]): { grupo?: string; secoes: S[] }[] {
  const b: { grupo?: string; secoes: S[] }[] = [];
  for (const s of secoes) { const u = b[b.length - 1]; if (u && u.grupo === s.grupo) u.secoes.push(s); else b.push({ grupo: s.grupo, secoes: [s] }); }
  return b.map((x) => (x.grupo && x.secoes.length < 2 ? { secoes: x.secoes } : x));
}

// Primeira tela de cada pessoa do time: a primeira aba que ela vê
export const inicioInterno = (p: PessoaInterna) => secoesInternas(p)[0]?.abas[0].to ?? "/app/conta";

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
    // 11/12/2026: o plano de ação (antigo Wise Hub); dentro dele, Plano, Diagnóstico e Riscos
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
    // 13/12/2026: cliente do parceiro no diagnóstico (passos e dados pedidos). 16/12/2026: vira Levantamento,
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

// O que abre pelo endereço (31/12/2026, migração 114): a Gestão abre tudo; Time do grupo e Financeiro, só as telas do próprio menu, a conta e os
// avisos. Os endereços antigos só redirecionam, e a tela de destino passa pela mesma regra. O banco segue a mesma divisão.
const DE_TODOS = ["/app", "/app/conta", "/app/notificacoes", "/app/links", "/app/hub", "/app/formacao", "/app/oportunidades", "/app/recebidas", "/app/diagnosticos", "/app/indicacoes"];
export function podeAbrir(p: PessoaInterna | null | undefined, endereco: string) {
  if (!p) return false;
  if (/^\/app\/consultoria(\/|$|\?|#)/.test(endereco) && !temCarteira(p)) return false;
  if (GESTAO.includes(p.papel)) return true;
  const caminho = endereco.split(/[?#]/)[0].replace(/\/+$/, "") || "/app";
  return DE_TODOS.includes(caminho) || /^\/app\/indicacoes\/[^/]+$/.test(caminho) || !!localizar(secoesInternas(p), caminho);
}


// Área do parceiro do programa (24/12/2026): o menu é completo e igual para todos os parceiros, desde o primeiro acesso. O que muda com o
// momento da empresa é só a ordem e o recado "Comece por aqui": fica em Termos até o aceite e em Formação até a pessoa passar na prova. O que
// já foi feito vai para o fim do menu, para consultar. A tela em que o parceiro entra são os termos, até o aceite, e depois Indicar.
// Aba sem nada ainda explica o que vai aparecer nela. A empresa cliente e a empresa do link seguem com SECOES_PARCEIRO.
// A primeira aba de cada seção é a tela do menu; as outras são telas de dentro, com o botão Voltar.
export type SecaoApp = SecaoNav & { passageira?: boolean };
type ChaveApp = "consultoria" | "termos" | "curso" | "indicar" | "clientes" | "comissoes" | "tarefas" | "plano" | "resultados" | "comunidade" | "contratacoes" | "rfp" | "empresa";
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
  // 01/2027: todo mundo que indica tem a sua aba de comissões, mesmo antes da primeira
  comissoes: { id: "comissoes", rotulo: "Comissões", icone: Coins, descricao: "O que você ganha pelos clientes que indicou", abas: [{ to: "/parceiro/comissoes", rotulo: "Comissões" }] },
  comunidade: {
    id: "comunidade", rotulo: "Comunidade", icone: Store, descricao: "As empresas parceiras e as ofertas delas",
    abas: [{ to: "/parceiro/catalogo", rotulo: "Comunidade" }],
  },
  // Quem já é cliente da Wise e tem um plano publicado acompanha o plano aqui
  // 31/12/2026 (migração 115): a consultoria integral, conduzida pelo consultor da Wise
  consultoria: { id: "consultoria", rotulo: "Minha consultoria", curto: "Consultoria", icone: BriefcaseBusiness, descricao: "O que fazer, o plano e as reuniões com o seu consultor", abas: [{ to: "/parceiro/consultoria", rotulo: "Minha consultoria" }] },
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

const PLANO: ChaveApp[] = ["tarefas", "plano", "resultados"];
export type MomentoParceiro = { faltaAceite: boolean; formado: boolean; temPlano?: boolean; lidera?: boolean; integral?: boolean };
export function secoesDoApp({ faltaAceite, formado, temPlano, lidera, integral }: MomentoParceiro): SecaoApp[] {
  const comece: ChaveApp | null = faltaAceite ? "termos" : formado ? null : "curso";
  const chaves: ChaveApp[] = [
    ...(integral ? ["consultoria" as const] : []),
    ...(faltaAceite ? ["termos" as const] : []), ...(formado ? [] : ["curso" as const]),
    "indicar", "clientes", "comissoes", ...(temPlano ? ["tarefas" as const, "plano" as const, ...(lidera ? ["resultados" as const] : [])] : []), "comunidade", "contratacoes", "rfp", "empresa",
    ...(formado ? ["curso" as const] : []), ...(faltaAceite ? [] : ["termos" as const]),
  ];
  // Quem está em consultoria vê primeiro o trabalho dela; a parceria vem depois, em um grupo só
  if (temPlano) chaves.sort((a, b) => Number(PLANO.includes(b)) - Number(PLANO.includes(a)));
  if (integral) chaves.sort((a, b) => Number(b === "consultoria") - Number(a === "consultoria"));
  return comGrupos(chaves.map((c) => ({ ...APP[c], abas: [...APP[c].abas, ...(c === (faltaAceite ? "termos" : "indicar") ? DO_SINO : [])], passageira: c === comece })));
}

// O cliente do parceiro também pode ser parceiro (27/12/2026, migração 104). A consultoria fica como está. Até passar na prova, uma aba só,
// "Tornar-se parceiro", com os termos e a formação; depois, ela dá lugar às abas de parceiro. As aulas de gestão ficam como "Aulas", para
// não se confundir com a Formação que dá o certificado.
const SER_PARCEIRO: SecaoParceiro = {
  id: "ser-parceiro", rotulo: "Tornar-se parceiro", curto: "Ser parceiro", icone: Award, descricao: "Aceite os termos, passe na prova e comece a indicar",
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
export function comParceria(secoes: SecaoParceiro[], { pode, aberto, integral }: { pode: boolean; aberto: boolean; integral?: boolean }): SecaoParceiro[] {
  const base = secoes.filter((s) => !aberto || (s.id !== "contratacoes" && s.id !== "rfp"))
    .map((s) => (s.id === "formacao" ? { ...s, rotulo: "Aulas" } : s));
  const novas = aberto ? [APP.indicar, APP.clientes, APP.comissoes, APP.comunidade, APP.contratacoes, APP.rfp, MINHA_PARCERIA] : pode ? [SER_PARCEIRO] : [];
  // 31/12/2026: a consultoria vem inteira primeiro, e a parceria logo depois de Minha empresa, no grupo Wise Partners (ou só "Tornar-se parceiro")
  const i = DEPOIS_DA_EMPRESA(base) || base.length;
  const menu = [...base.slice(0, i), ...novas, ...base.slice(i)];
  // O cliente do parceiro que passou para a consultoria integral: ela vem logo abaixo do Início
  const j = menu.findIndex((s) => s.id === "inicio") + 1;
  return comGrupos(integral ? [...menu.slice(0, j), APP.consultoria, ...menu.slice(j)] : menu);
}
