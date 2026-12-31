import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Contato } from "@/components/app-parceiro/dados";
import { processoDe, type ChaveEtapa } from "./processos";
import type { MarcosFornecedor } from "./trilha";

// RFP em funil (09/12/2026, migração 65): o pedido de RFP de um cliente anda por etapas e tem fornecedores participantes.
// A Wise lê as tabelas; cliente e parceiro leem só pela função rfp_do_portal (o parceiro vê apenas a própria participação).

export type EtapaRfp = "levantamento" | "convites" | "demonstracoes" | "avaliacao" | "decisao" | "contratado" | "cancelado";
export const ETAPAS_RFP_ABERTAS: EtapaRfp[] = ["levantamento", "convites", "demonstracoes", "avaliacao", "decisao"];
export const ETAPAS_RFP: EtapaRfp[] = [...ETAPAS_RFP_ABERTAS, "contratado", "cancelado"];
export const NOME_ETAPA_RFP: Record<EtapaRfp, string> = {
  levantamento: "Levantamento", convites: "Convites", demonstracoes: "Demonstrações", avaliacao: "Avaliação",
  decisao: "Decisão", contratado: "Contratado", cancelado: "Cancelado",
};
// O que acontece em cada etapa, para o cliente e para o fornecedor entenderem onde o pedido está
export const AJUDA_ETAPA_RFP: Record<EtapaRfp, string> = {
  levantamento: "A Wise está levantando com o cliente o que o sistema precisa resolver.",
  convites: "Os fornecedores foram convidados e preparam a proposta.",
  demonstracoes: "Cada fornecedor apresenta a solução ao cliente.",
  avaliacao: "O cliente e a Wise comparam propostas e demonstrações com os requisitos.",
  decisao: "O cliente está decidindo qual fornecedor contratar.",
  contratado: "O cliente escolheu o fornecedor.",
  cancelado: "O pedido foi cancelado.",
};

export type SituacaoParticipante = "convidado" | "proposta" | "demonstracao" | "finalista" | "escolhido" | "nao_escolhido" | "desistiu";
export const SITUACOES: SituacaoParticipante[] = ["convidado", "proposta", "demonstracao", "finalista", "escolhido", "nao_escolhido", "desistiu"];
export const NOME_SITUACAO: Record<SituacaoParticipante, string> = {
  convidado: "Convidado", proposta: "Proposta enviada", demonstracao: "Demonstração", finalista: "Finalista",
  escolhido: "Escolhido", nao_escolhido: "Não escolhido", desistiu: "Desistiu",
};
export const TOM_SITUACAO: Record<SituacaoParticipante, "neutro" | "menta" | "alerta" | "perigo" | "info"> = {
  convidado: "neutro", proposta: "info", demonstracao: "info", finalista: "alerta", escolhido: "menta", nao_escolhido: "neutro", desistiu: "neutro",
};

export type Requisito = { titulo: string; texto?: string | null };

export type ParticipanteRfp = {
  id: string; pedido_id: string; parceiro_id: string | null; empresa_grupo_id: string | null; nome: string; solucao: string | null;
  situacao: SituacaoParticipante; situacao_desde: string; proposta_valor: string | null; proposta_resumo: string | null;
  demonstracao_em: string | null; nota_interna: string | null; ordem: number;
  convite_em: string; reuniao_em: string | null; proposta_em: string | null; resultado_em: string | null; noticia_em: string;
  instalado_em?: string | null; pago_em?: string | null; marcos: MarcosFornecedor["marcos"];
  /** O processo de venda da empresa (processos.ts), que diz as etapas */
  processo: string;
  parceiro: { nome_fantasia: string; logo_caminho: string | null } | null;
  empresa_grupo: { nome: string; logo_caminho: string | null } | null;
};

/** A logo da empresa que concorre: a da ficha dela ou, sem ficha, a da empresa do grupo */
export const logoParticipante = (x: ParticipanteRfp) => x.parceiro?.logo_caminho ?? x.empresa_grupo?.logo_caminho ?? null;

export type PedidoRfp = {
  id: string; titulo: string | null; cliente_nome: string; cliente_parceiro_id: string | null; consultor_id: string; empresa_grupo_id: string;
  necessidade: string; etapa: EtapaRfp; etapa_desde: string; prazo_decisao: string | null; requisitos: Requisito[]; investimento: string | null;
  origem_detalhe: string | null; motivo_cancelamento: string | null; created_at: string;
  cliente: { id: string; nome_fantasia: string; logo_caminho: string | null; banner_caminho: string | null } | null;
  consultor: { id: string; nome: string } | null;
  participantes: ParticipanteRfp[];
  tarefas: { id: string; titulo: string; prazo: string | null; status: string }[];
};

export type HistoricoRfp = {
  id: string; pedido_id: string; tipo: "etapa" | "participante" | "reuniao" | "nota" | "proposta" | "demonstracao" | "noticia";
  titulo: string; texto: string | null; visivel_cliente: boolean; data: string; autor_id: string | null; autor: { nome: string } | null;
  participante_id: string | null;
};

const SELECT_PEDIDO = `id, titulo, cliente_nome, cliente_parceiro_id, consultor_id, empresa_grupo_id, necessidade, etapa, etapa_desde, prazo_decisao,
  requisitos, investimento, origem_detalhe, motivo_cancelamento, created_at,
  cliente:parceiros!pedidos_rfp_cliente_parceiro_id_fkey(id, nome_fantasia, logo_caminho, banner_caminho),
  consultor:perfis!pedidos_rfp_consultor_id_fkey(id, nome),
  participantes:rfp_participantes(id, pedido_id, parceiro_id, empresa_grupo_id, nome, solucao, situacao, situacao_desde, proposta_valor,
    proposta_resumo, demonstracao_em, nota_interna, ordem, convite_em, reuniao_em, proposta_em, resultado_em, instalado_em, pago_em, marcos, noticia_em, parceiro:parceiros(nome_fantasia, logo_caminho, processo_rfp),
    empresa_grupo:empresas_grupo(nome, logo_caminho, processo_venda)),
  tarefas(id, titulo, prazo, status)`;

const PAPEIS_RFP = ["admin", "parcerias", "consultor", "comercial"];
// Gestão e Time do grupo veem todos os pedidos
export function useVeRfp() {
  const { perfil } = useAuth();
  return !!perfil && PAPEIS_RFP.includes(perfil.papel);
}

// Quem gere (o mesmo que o banco aceita): a Gestão em qualquer pedido e o consultor nos pedidos dele.
// Sem pedido, responde se a pessoa pode abrir um RFP novo. O comercial e os outros consultores só acompanham.
export function usePodeGerirRfp() {
  const { perfil } = useAuth();
  return (p?: Pick<PedidoRfp, "consultor_id"> | null) =>
    !!perfil && (perfil.papel === "admin" || perfil.papel === "parcerias" || (perfil.papel === "consultor" && (!p || p.consultor_id === perfil.id)));
}

export const tituloPedido = (p: Pick<PedidoRfp, "titulo" | "cliente_nome" | "cliente">) =>
  p.titulo || `RFP de ${p.cliente?.nome_fantasia ?? p.cliente_nome}`;
export const nomeCliente = (p: Pick<PedidoRfp, "cliente_nome" | "cliente">) => p.cliente?.nome_fantasia ?? p.cliente_nome;
const comProcesso = (x: any): ParticipanteRfp => ({ ...x, processo: x.parceiro?.processo_rfp ?? x.empresa_grupo?.processo_venda ?? "geral" });
export const ordenarParticipantes = (l: ParticipanteRfp[]) => [...l].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
export const tarefasAbertasRfp = (p: PedidoRfp) =>
  (p.tarefas ?? []).filter((t) => t.status !== "feito" && t.status !== "cancelada").sort((a, b) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"));
export function diasNaEtapaRfp(p: Pick<PedidoRfp, "etapa_desde">) {
  return Math.max(0, Math.floor((Date.now() - new Date(p.etapa_desde).getTime()) / 86_400_000));
}

export function useQuadroRfp() {
  const ve = useVeRfp();
  return useQuery({
    queryKey: ["rfp", "quadro"],
    enabled: ve,
    queryFn: async () => {
      const { data, error } = await (supabase.from("pedidos_rfp" as any) as any).select(SELECT_PEDIDO).order("etapa_desde", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((p: any) => ({ ...p, participantes: ordenarParticipantes((p.participantes ?? []).map(comProcesso)) })) as PedidoRfp[];
    },
  });
}

export function usePedidoRfp(id: string | undefined) {
  const ve = useVeRfp();
  return useQuery({
    queryKey: ["rfp", "pedido", id],
    enabled: ve && !!id,
    queryFn: async () => {
      const { data, error } = await (supabase.from("pedidos_rfp" as any) as any).select(SELECT_PEDIDO).eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? ({ ...data, participantes: ordenarParticipantes((data.participantes ?? []).map(comProcesso)) } as PedidoRfp) : null;
    },
  });
}

export function useHistoricoRfp(id: string | undefined) {
  const ve = useVeRfp();
  return useQuery({
    queryKey: ["rfp", "historico", id],
    enabled: ve && !!id,
    queryFn: async () => {
      const { data, error } = await (supabase.from("rfp_historico" as any) as any)
        .select("id, pedido_id, tipo, titulo, texto, visivel_cliente, data, autor_id, participante_id, autor:perfis!rfp_historico_autor_id_fkey(nome)")
        .eq("pedido_id", id).order("data", { ascending: false });
      if (error) throw error;
      return (data ?? []) as HistoricoRfp[];
    },
  });
}

function useInvalidarRfp() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["rfp"] });
    qc.invalidateQueries({ queryKey: ["tarefas"] });
  };
}

export function useSalvarPedido() {
  const invalidar = useInvalidarRfp();
  return useMutation({
    mutationFn: async ({ id, ...campos }: { id: string } & Partial<Omit<PedidoRfp, "id" | "cliente" | "consultor" | "participantes" | "tarefas">>) => {
      const { error } = await (supabase.from("pedidos_rfp" as any) as any).update(campos).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });
}

export type NovoPedido = {
  titulo: string; cliente_parceiro_id: string | null; cliente_nome: string; necessidade: string; consultor_id: string;
  empresa_grupo_id: string; prazo_decisao: string | null; investimento: string | null; origem_detalhe: string | null;
};
export function useNovoPedido() {
  const invalidar = useInvalidarRfp();
  return useMutation({
    mutationFn: async (p: NovoPedido) => {
      const { data, error } = await (supabase.from("pedidos_rfp" as any) as any).insert(p).select("id").single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: invalidar,
  });
}

export type DadosParticipante = Partial<Pick<ParticipanteRfp, "nome" | "solucao" | "situacao" | "proposta_valor" | "proposta_resumo" | "demonstracao_em" | "nota_interna" | "ordem" | "convite_em">>;
export function useSalvarParticipante() {
  const invalidar = useInvalidarRfp();
  return useMutation({
    mutationFn: async (p: { id?: string; pedido_id?: string; parceiro_id?: string | null; empresa_grupo_id?: string | null } & DadosParticipante) => {
      const { id, ...campos } = p;
      const consulta = supabase.from("rfp_participantes" as any) as any;
      const { error } = id ? await consulta.update(campos).eq("id", id) : await consulta.insert(campos);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });
}

export function useRemoverParticipante() {
  const invalidar = useInvalidarRfp();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.from("rfp_participantes" as any) as any).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });
}

// Andamento de um fornecedor (o que o cliente contou), com a data em que aconteceu
export type MarcoAndamento = Exclude<ChaveEtapa, "convite" | "contratado"> | "demonstracao_agendada" | "visita_agendada" | "finalista" | "escolhido"
  | "nao_escolhido" | "desistiu" | "noticia" | "pago";
export const ehAgendamento = (m: string) => m.endsWith("_agendada");
const RESULTADOS: { valor: MarcoAndamento; nome: string }[] = [
  { valor: "finalista", nome: "Ficou entre os finalistas" }, { valor: "escolhido", nome: "Foi escolhido" }, { valor: "pago", nome: "Contratado e pago" },
  { valor: "nao_escolhido", nome: "Não foi escolhido" }, { valor: "desistiu", nome: "Desistiu" }, { valor: "noticia", nome: "Outra notícia" },
];
/** O que pode ter acontecido com um fornecedor: as etapas do processo de venda dele e os resultados. Demonstração e visita também podem ser marcadas */
export function opcoesAndamento(processo: string): { valor: MarcoAndamento; nome: string }[] {
  const etapas = processoDe(processo).etapas.filter((e) => e.chave !== "convite" && e.chave !== "contratado").flatMap((e) => {
    const feita = { valor: e.chave as MarcoAndamento, nome: e.titulo };
    return e.chave === "demonstracao" || e.chave === "visita" ? [{ valor: `${e.chave}_agendada` as MarcoAndamento, nome: `${e.curto} marcada` }, feita] : [feita];
  });
  return [...etapas, ...RESULTADOS];
}
export type Andamento = { participante: string; marco: MarcoAndamento; data: string; texto: string | null; visivel: boolean; valor: string | null };
export function useRegistrarAndamento() {
  const invalidar = useInvalidarRfp();
  return useMutation({
    mutationFn: async (lista: Andamento[]) => {
      for (const a of lista) {
        const { error } = await supabase.rpc("rfp_registrar_andamento" as any, {
          p_participante: a.participante, p_marco: a.marco, p_data: a.data, p_texto: a.texto, p_visivel_cliente: a.visivel, p_valor: a.valor,
        });
        if (error) throw error;
      }
    },
    onSettled: invalidar,
  });
}

// Quem atende a empresa cliente (contato principal primeiro), o número de WhatsApp e o grupo do portal, para perguntar como anda o RFP
export type ContatoCliente = { nome: string | null; numero: string | null; grupoJid: string | null };
export function useContatoCliente(parceiroId: string | null) {
  const ve = useVeRfp();
  return useQuery({
    queryKey: ["rfp", "contato", parceiroId],
    enabled: ve && !!parceiroId,
    staleTime: 300_000,
    queryFn: async (): Promise<ContatoCliente> => {
      const [contatos, grupo] = await Promise.all([
        (supabase.from("parceiro_contatos" as any) as any).select("principal, contatos(nome, whatsapp, telefone)").eq("parceiro_id", parceiroId)
          .order("principal", { ascending: false }),
        (supabase.from("whatsapp_grupos" as any) as any).select("jid").eq("parceiro_id", parceiroId).eq("ativo", true).limit(1),
      ]);
      const c = ((contatos.data ?? []) as any[]).map((l) => l.contatos).find(Boolean) ?? null;
      const digitos = String(c?.whatsapp || c?.telefone || "").replace(/\D/g, "");
      return {
        nome: c?.nome ?? null,
        numero: digitos.length >= 10 ? (digitos.length <= 11 ? `55${digitos}` : digitos) : null,
        grupoJid: ((grupo.data ?? []) as any[])[0]?.jid ?? null,
      };
    },
  });
}

export function useNovoRegistroRfp() {
  const invalidar = useInvalidarRfp();
  return useMutation({
    mutationFn: async (r: { pedido_id: string; tipo: HistoricoRfp["tipo"]; titulo: string; texto: string | null; visivel_cliente: boolean; data?: string }) => {
      const { error } = await (supabase.from("rfp_historico" as any) as any).insert(r);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });
}

// Empresas que podem ser cliente do pedido (qualquer empresa do portal, clientes primeiro) e fornecedores possíveis
export type EmpresaOpcao = { id: string; nome_fantasia: string; tipo_parceria: string; cliente_grupo: boolean; logo_caminho: string | null; nivel: string | null };
/** Só parceiro Premium ou Elite recebe pedido de RFP (migração 113; o banco confere na gravação) */
export const recebeRfp = (e: Pick<EmpresaOpcao, "nivel">) => e.nivel === "B" || e.nivel === "A";
export function useEmpresasParaRfp() {
  const ve = useVeRfp();
  return useQuery({
    queryKey: ["rfp", "empresas"],
    enabled: ve,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase.from("parceiros" as any) as any)
        .select("id, nome_fantasia, tipo_parceria, cliente_grupo, logo_caminho, nivel").eq("demonstracao", false).order("nome_fantasia");
      if (error) throw error;
      return (data ?? []) as EmpresaOpcao[];
    },
  });
}

export function useEmpresasGrupo() {
  return useQuery({
    queryKey: ["empresas-grupo"],
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("empresas_grupo").select("id, nome, codigo").order("nome");
      if (error) throw error;
      return (data ?? []) as { id: string; nome: string; codigo: string }[];
    },
  });
}

export function useTimeRfp() {
  const ve = useVeRfp();
  return useQuery({
    queryKey: ["rfp", "time"],
    enabled: ve,
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await (supabase.from("perfis" as any) as any)
        .select("id, nome, papel").in("papel", PAPEIS_RFP).eq("ativo", true).order("nome");
      if (error) throw error;
      return (data ?? []) as { id: string; nome: string; papel: string }[];
    },
  });
}

// Área da empresa logada: como cliente (o pedido inteiro) e como fornecedora (só a própria participação)
export type ParticipanteDoCliente = MarcosFornecedor & {
  id: string; nome: string; solucao: string | null; proposta_valor: string | null; proposta_resumo: string | null;
  empresa: string | null; logo_caminho: string | null; site: string | null;
  /** A página da empresa na Comunidade, quando ela tem uma */
  pagina?: string | null;
};
export type PedidoDoCliente = {
  id: string; titulo: string; necessidade: string; etapa: EtapaRfp; etapa_desde: string; prazo_decisao: string | null;
  requisitos: Requisito[]; investimento: string | null; consultor: { nome: string; email: string | null } | null;
  participantes: ParticipanteDoCliente[];
  historico: { titulo: string; texto: string | null; tipo: string; data: string; participante_id: string | null }[];
};
export type PedidoDoFornecedor = {
  id: string; participante_id: string; cliente: string; cliente_logo: string | null; titulo: string; necessidade: string; requisitos: Requisito[];
  cliente_banner?: string | null; cliente_site?: string | null; cliente_cidade?: string | null; cliente_uf?: string | null;
  etapa: EtapaRfp; prazo_decisao: string | null; consultor: { nome: string; email: string | null } | null;
  minha: MarcosFornecedor & { nome: string; solucao: string | null; proposta_valor: string | null; proposta_resumo: string | null };
};
export function useRfpPortal() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: ["rfp", "portal", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("rfp_do_portal" as any);
      if (error) throw error;
      const r = (data ?? {}) as any;
      return { contato: (r.contato ?? null) as Contato, como_cliente: (r.como_cliente ?? []) as PedidoDoCliente[], como_fornecedor: (r.como_fornecedor ?? []) as PedidoDoFornecedor[],
        processo: (r.processo ?? "geral") as string };
    },
  });
}

export type RfpDaEmpresa = { id: string; titulo: string; etapa: EtapaRfp; etapa_desde: string; papel: "cliente" | "fornecedor"; situacao: SituacaoParticipante | null };
export function useRfpDaEmpresa(parceiroId: string | undefined) {
  const ve = useVeRfp();
  return useQuery({
    queryKey: ["rfp", "empresa", parceiroId],
    enabled: ve && !!parceiroId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("rfp_da_empresa" as any, { p_parceiro: parceiroId });
      if (error) throw error;
      return (data ?? []) as RfpDaEmpresa[];
    },
  });
}
