import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Contato } from "@/components/app-parceiro/dados";
import { toastErro } from "@/lib/erros";
import { type InfoCategoria } from "@/lib/areasCategoria";

// Catálogo de parceiros (FO-19). Quem oferece: Elite e clientes do grupo. Quem vê e usa: Premium, Elite e clientes do grupo.
export type OfertaCatalogo = {
  oferta_id: string; titulo: string; descricao: string; para_quem: string | null; condicao: string | null; como_usar: string | null; validade: string | null;
  parceiro_id: string; empresa: string; site: string | null; cliente_grupo: boolean; categoria: string | null; categorias: string[]; propria: boolean;
  liberada: boolean; logo_caminho: string | null; cidade: string | null; uf: string | null;
};
export type Oferta = {
  id: string; parceiro_id: string; titulo: string; descricao: string; para_quem: string | null; condicao: string; como_usar: string | null;
  validade: string | null; categoria_id: string | null; estado: "rascunho" | "em_validacao" | "publicada" | "pausada" | "recusada";
  preco_de?: number | null; preco_por?: number | null;
  motivo_recusa: string | null; validada_em: string | null; created_at: string; updated_at: string; parceiro?: { nome_fantasia: string } | null;
};
export type Pedido = {
  id: string; protocolo: string; oferta_id: string | null; ofertante_id: string; solicitante_id: string; titulo_oferta: string; condicao: string;
  ofertante_nome: string; solicitante_nome: string;
  mensagem: string | null; resultado: "enviado" | "fechado" | "nao_avancou"; resultado_em: string | null; created_at: string;
  ofertante?: { nome_fantasia: string } | null; solicitante?: { nome_fantasia: string } | null;
};

export const ESTADOS_OFERTA: Record<Oferta["estado"], { rotulo: string; tom: "neutro" | "menta" | "alerta" | "perigo" | "info" }> = {
  rascunho: { rotulo: "Rascunho", tom: "neutro" }, em_validacao: { rotulo: "Publicada", tom: "menta" }, publicada: { rotulo: "Publicada", tom: "menta" },
  pausada: { rotulo: "Pausada", tom: "neutro" }, recusada: { rotulo: "Tirada do ar pela Wise", tom: "perigo" },
};
export const RESULTADOS: Record<Pedido["resultado"], string> = { enviado: "Enviado", fechado: "Fechou negócio", nao_avancou: "Não avançou" };

// O banco decide o que cada conta acessa (acesso_comunidade): condições, ofertas, indicação e o vínculo declarado
export type AcessoComunidade = {
  empresa: boolean; parceiro_programa?: boolean; cliente_grupo?: boolean; nivel?: "select" | "premium" | "elite" | null;
  ver_condicoes?: boolean; ofertar?: boolean; indicar?: boolean;
  vinculo_cliente?: "nao_declarado" | "a_confirmar" | "confirmado" | "nao_confirmado" | null; vinculo_motivo?: string | null;
  empresas_grupo?: string[]; pedido_parceria?: string | null;
  // 11/12/2026: empresa que veio pelo link de um parceiro (antigo Wise Hub) e se já tem plano de ação publicado
  cliente_hub?: boolean; tem_plano?: boolean;
  // 13/12/2026: cliente do parceiro com diagnóstico em andamento (aba Diagnóstico)
  jornada?: boolean;
  // 27/12/2026 (migração 104): o cliente do parceiro pode virar parceiro; com os termos e a prova, as outras abas abrem
  pode_ser_parceiro?: boolean; parceiro_aberto?: boolean;
};
export function useAcessoHub() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: ["acesso-hub", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("acesso_comunidade" as any);
      if (error) throw error;
      const a = (data ?? { empresa: false }) as AcessoComunidade;
      return { ...a, ver: !!a.ver_condicoes, ofertar: !!a.ofertar, indicar: !!a.indicar, parceiroPrograma: !!a.parceiro_programa };
    },
  });
}

export function usePedirParceria() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dados: { categoria_id: string; clientes_ativos: string; aceite_termo_parceiro: boolean }) => {
      const { error } = await supabase.rpc("pedir_parceria_comunidade" as any, { p: dados });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["acesso-hub"] }),
    onError: toastErro,
  });
}

export function useCatalogo(ativo = true) {
  return useQuery({
    queryKey: ["catalogo-hub"],
    enabled: ativo,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("catalogo_hub" as any);
      if (error) throw error;
      return (data ?? []) as OfertaCatalogo[];
    },
  });
}

export function useOfertas(filtro: { parceiroId?: string | null; estados?: Oferta["estado"][] } = {}) {
  return useQuery({
    queryKey: ["ofertas-hub", filtro.parceiroId ?? "todas", (filtro.estados ?? []).join(",")],
    queryFn: async () => {
      let q = supabase.from("ofertas_hub" as any).select("*, parceiro:parceiros(nome_fantasia)").order("updated_at", { ascending: false });
      if (filtro.parceiroId) q = q.eq("parceiro_id", filtro.parceiroId);
      if (filtro.estados?.length) q = q.in("estado", filtro.estados);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as Oferta[];
    },
  });
}

export function useSalvarOferta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, dados }: { id?: string; dados: Partial<Oferta> }) => {
      const { parceiro: _p, ...limpo } = dados as any;
      const r = id ? await supabase.from("ofertas_hub" as any).update(limpo).eq("id", id) : await supabase.from("ofertas_hub" as any).insert(limpo);
      if (r.error) throw r.error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["ofertas-hub"] }); qc.invalidateQueries({ queryKey: ["catalogo-hub"] }); qc.invalidateQueries({ queryKey: ["tarefas-lista"] }); },
    onError: toastErro,
  });
}

export function useApagarOferta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ofertas_hub" as any).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["ofertas-hub"] }); qc.invalidateQueries({ queryKey: ["catalogo-hub"] }); },
    onError: toastErro,
  });
}

export function usePedidos(filtro: { ofertanteId?: string | null; solicitanteId?: string | null } = {}) {
  return useQuery({
    queryKey: ["pedidos-hub", filtro.ofertanteId ?? "-", filtro.solicitanteId ?? "-"],
    queryFn: async () => {
      let q = supabase.from("pedidos_hub" as any)
        .select("*, ofertante:parceiros!pedidos_hub_ofertante_id_fkey(nome_fantasia), solicitante:parceiros!pedidos_hub_solicitante_id_fkey(nome_fantasia)")
        .order("created_at", { ascending: false }).limit(500);
      if (filtro.ofertanteId) q = q.eq("ofertante_id", filtro.ofertanteId);
      if (filtro.solicitanteId) q = q.eq("solicitante_id", filtro.solicitanteId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as Pedido[];
    },
  });
}

// Pedidos recebidos que a empresa ainda não marcou (contador da aba Pedidos)
export function usePedidosAbertos() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: ["pedidos-hub", "abertos", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    staleTime: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase.from("pedidos_hub" as any).select("id", { count: "exact", head: true })
        .eq("ofertante_id", perfil!.parceiro_id!).eq("resultado", "enviado");
      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** Quem atende a empresa na Wise: o gerente de parcerias, sempre, e o consultor, quando ela é cliente da Wise */
export type ContatosWise = { gerente: Contato | null; consultor: Contato | null };
export function useMeusContatosWise(ativo = true) {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: ["contatos-wise", perfil?.parceiro_id], enabled: ativo && !!perfil?.parceiro_id, staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("meus_contatos_wise" as any);
      if (error) throw error;
      return data as unknown as ContatosWise;
    },
  });
}

// O interesse em uma empresa ou em uma oferta dela fica registrado enquanto a conversa abre no WhatsApp. Não trava a conversa: se o registro
// falhar, a pessoa já está falando com a Wise.
export function useRegistrarInteresse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ parceiroId, ofertaId, com }: { parceiroId: string; ofertaId?: string; com: "gerente" | "consultor" }) => {
      const { error } = ofertaId
        ? await supabase.rpc("pedir_condicao" as any, { p_oferta: ofertaId, p_com: com })
        : await supabase.rpc("pedir_contato_comunidade" as any, { p_parceiro: parceiroId, p_com: com });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pedidos-hub"] }),
  });
}

export function useMarcarPedido() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, resultado }: { id: string; resultado: Pedido["resultado"] }) => {
      const { error } = await supabase.rpc("marcar_pedido" as any, { p_pedido: id, p_resultado: resultado });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pedidos-hub"] }),
    onError: toastErro,
  });
}

export async function contatoDoPedido(id: string) {
  const { data, error } = await supabase.rpc("contato_do_pedido" as any, { p_pedido: id });
  if (error) throw error;
  return ((data ?? []) as { nome: string | null; email: string | null; telefone: string | null; empresa: string }[])[0] ?? null;
}

export function useCategoriasLista() {
  return useQuery({
    queryKey: ["categorias", "todas"],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("categorias").select("id, nome, tipo").eq("ativa", true).order("nome");
      if (error) throw error;
      return (data ?? []) as { id: string; nome: string; tipo: string }[];
    },
  });
}

// Nome curto e área de cada categoria (migração 61), para o filtro e o cartão da Comunidade
export function useMapaCategorias() {
  return useQuery({
    queryKey: ["categorias", "areas"],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("categorias").select("nome, nome_curto, area");
      if (error) throw error;
      const mapa = new Map<string, InfoCategoria>();
      for (const c of (data ?? []) as { nome: string; nome_curto: string | null; area: string | null }[]) {
        mapa.set(c.nome, { curto: c.nome_curto?.trim() || c.nome, area: c.area || "outros" });
      }
      return mapa;
    },
  });
}

// Comunidade no modelo de vitrine de parceiros (28/11/2026): cartões, página do parceiro e contato registrado pelo portal
export type NivelComunidade = "elite" | "premium" | "select";
export type TipoEmpresa = "comercial" | "institucional" | "cliente";
export type ParceiroComunidade = {
  parceiro_id: string; nome: string; logo_caminho: string | null; banner_caminho: string | null; tipo: TipoEmpresa; categoria: string | null; categorias: string[];
  chamada: string | null; o_que_faz: string | null;
  para_quem: string | null; nivel: NivelComunidade | null; cliente_grupo: boolean; ofertas: number; condicoes: number;
  ano_fundacao: number | null; clientes_ativos: number | null; cidade: string | null; uf: string | null; propria: boolean;
  /** Tudo o que a página diz, para a busca achar. */ busca?: string | null;
};
export type OfertaPerfil = {
  oferta_id: string; titulo: string; descricao: string; para_quem: string | null; validade: string | null; condicao: string | null; como_usar: string | null;
  preco_de?: number | null; preco_por?: number | null;
};
type T = string | null;
export type Solucao = { titulo: string; descricao: T; imagem?: T; video?: T; link?: T };
// Partes da página, na ordem em que aparecem. É a mesma para todas as empresas (29/12/2026): cada uma só mostra ou esconde as opcionais
export const PARTES = ["video", "para_quem", "solucoes", "beneficios", "atuacao", "numeros", "passos", "casos", "depoimentos", "clientes", "planos", "oferta", "livres", "equipe", "fotos",
  "materiais", "perguntas"] as const;
export type Parte = (typeof PARTES)[number];
export type ParteOpcional = Exclude<Parte, "para_quem" | "solucoes" | "beneficios">;
export type ItemTexto = { titulo: T; texto: T };
export type ListasPagina = {
  solucoes: Solucao[]; beneficios: ItemTexto[]; passos: ItemTexto[];
  planos: { nome: T; preco: T; detalhe: T; itens: T; link?: T }[];
  casos: { cliente: T; numero?: T; resultado: T; detalhe?: T; imagem: T; video?: T; link?: T }[];
  depoimentos: { texto: T; autor: T; cargo: T; imagem?: T; video?: T }[];
  clientes: { nome: T; imagem: T; link?: T }[];
  /** Canais, sistemas, marcas, países ou áreas com que a empresa trabalha */ atuacao: { nome: T; imagem: T; link?: T }[];
  fotos: { imagem: T; video?: T; legenda: T; link?: T }[];
  indicadores: { valor: T; rotulo: T }[];
  equipe: { nome: T; cargo: T; imagem: T; link?: T }[];
  materiais: { titulo: T; descricao: T; link: T }[];
  livres: { titulo: T; texto: T; imagem: T; video?: T; link?: T; botao?: T }[];
  perguntas: { pergunta: T; resposta: T }[];
};
export type ConteudoPagina = ListasPagina & {
  chamada: T; o_que_faz: T; para_quem: T; regioes: T; video: T;
  ano_fundacao: number | null; clientes_ativos: number | null; secoes: Partial<Record<ParteOpcional, boolean>>;
};
export type PerfilComunidade = Omit<ParceiroComunidade, "categoria" | "ofertas" | "condicoes" | keyof ConteudoPagina> & ConteudoPagina & {
  cor_principal?: string | null; cor_destaque?: string | null; cor_fundo?: string | null;
  site: string | null; desde: string; diferenciais: string | null; segmentos: string | null; porte_cliente: string | null;
  cases: string | null; certificacoes: string | null; modelo_cobranca: string | null; ofertas: OfertaPerfil[];
  condicoes_liberadas: boolean; pode_contatar: boolean;
};

export function useComunidadeParceiros(ativo = true) {
  return useQuery({
    queryKey: ["comunidade", "parceiros"], enabled: ativo, staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("comunidade_parceiros" as any);
      if (error) throw error;
      return (data ?? []) as ParceiroComunidade[];
    },
  });
}

export function useComunidadeParceiro(id: string | undefined) {
  return useQuery({
    queryKey: ["comunidade", "parceiro", id], enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("comunidade_parceiro" as any, { p_parceiro: id });
      if (error) throw error;
      return (data ?? null) as PerfilComunidade | null;
    },
  });
}

export function useMinhaPagina(parceiroId: string | null | undefined) {
  return useComunidadeParceiro(parceiroId ?? undefined);
}

// Cada texto ou imagem trocado na página salva sozinho: vai só a parte que mudou (migração 95). A tela já mostra o texto novo,
// então a lista da Comunidade só é marcada para buscar de novo quando alguém abrir.
export function useSalvarPagina() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (parte: Partial<ConteudoPagina> & { etiquetas?: string[] }) => {
      const { error } = await supabase.rpc("salvar_pagina_comunidade" as any, { p: parte });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comunidade"], refetchType: "none" }),
    onError: toastErro,
  });
}
