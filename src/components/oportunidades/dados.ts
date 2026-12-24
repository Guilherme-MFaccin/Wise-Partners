import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toastErro } from "@/lib/erros";

// Oportunidades (07/12/2026): dois funis de venda sobre a tabela indicacoes.
// "wise" (Leads Wise, 09/12/2026): o parceiro traz o cliente e a Wise fecha (sentido parceiro_para_grupo). O caminho segue o
// Diagnóstico Comercial 360: agendar, diagnóstico, coleta de dados no grupo de WhatsApp, plano de ação, proposta e negociação.
// "parceiros": a Wise leva o cliente ao parceiro e acompanha a venda dele no grupo (sentido grupo_para_parceiro).
// O banco cria a tarefa de cada etapa, o follow-up quando a tarefa é concluída e o próximo contato da nutrição.

export type Sentido = "parceiro_para_grupo" | "grupo_para_parceiro";
export type Funil = "wise" | "parceiros";
export const SENTIDO_DO_FUNIL: Record<Funil, Sentido> = { wise: "parceiro_para_grupo", parceiros: "grupo_para_parceiro" };
export const FUNIL_DO_SENTIDO: Record<Sentido, Funil> = { parceiro_para_grupo: "wise", grupo_para_parceiro: "parceiros" };

export const ETAPAS_TODAS = ["nova", "em_contato", "reuniao", "dados", "plano", "proposta", "negociacao", "nutricao", "fechada", "perdida"] as const;
export type Etapa = (typeof ETAPAS_TODAS)[number];
// Colunas do quadro de cada funil. Nos Leads Wise não existe "Nova": o lead já nasce em "Agendar diagnóstico".
export const ETAPAS_ABERTAS_DO_FUNIL: Record<Funil, readonly Etapa[]> = {
  wise: ["em_contato", "reuniao", "dados", "plano", "proposta", "negociacao"],
  parceiros: ["nova", "em_contato", "reuniao", "proposta", "negociacao"],
};
export const ETAPAS_DO_FUNIL: Record<Funil, readonly Etapa[]> = {
  wise: [...ETAPAS_ABERTAS_DO_FUNIL.wise, "nutricao", "fechada", "perdida"],
  parceiros: [...ETAPAS_ABERTAS_DO_FUNIL.parceiros, "nutricao", "fechada", "perdida"],
};

// O nome de cada etapa muda com quem conduz a venda
export const NOME_ETAPA: Record<Funil, Record<Etapa, string>> = {
  wise: {
    nova: "Agendar diagnóstico", em_contato: "Agendar diagnóstico", reuniao: "Diagnóstico", dados: "Coleta de dados",
    plano: "Plano de ação", proposta: "Proposta", negociacao: "Negociação", nutricao: "Nutrição", fechada: "Fechada", perdida: "Perdida",
  },
  parceiros: {
    nova: "Apresentar", em_contato: "Parceiro em contato", reuniao: "Reunião do parceiro", dados: "Coleta de dados",
    plano: "Plano de ação", proposta: "Proposta do parceiro", negociacao: "Negociação", nutricao: "Nutrição", fechada: "Fechada", perdida: "Perdida",
  },
};

export type TarefaResumo = { id: string; titulo: string; prazo: string | null; status: string; tipo: string; responsavel_id: string | null; link: string | null };
export type GrupoLigado = { jid: string; nome: string | null; convite: string | null; tipo: "grupo" | "pessoa"; ativo: boolean };

export type Oportunidade = {
  id: string; sentido: Sentido; etapa: Etapa; etapa_desde: string; nutricao_ate: string | null; motivo_perda: string | null;
  dados_ate: string | null; devolutiva_em: string | null;
  primeiro_contato_em: string | null; cliente_respondeu_em: string | null; dados_recebidos_em: string | null; diagnostico_enviado_em: string | null;
  data: string; data_reuniao: string | null; valor_base: number | null; valor_total: number | null; prazo_meses: number | null;
  origem: string; necessidade: string | null; observacoes: string | null; responsavel_id: string | null; parceiro_id: string;
  cadastro_id: string | null; created_at: string; atualizacao_pendente: Record<string, unknown> | null;
  parceiro: { id: string; nome_fantasia: string } | null;
  cliente: { id: string; razao_social: string; contato_nome: string | null; email: string | null; telefone: string | null; cnpj: string | null } | null;
  responsavel: { id: string; nome: string } | null;
  ficha: { resumo: string | null } | { resumo: string | null }[] | null;
  tarefas: TarefaResumo[];
  grupos: GrupoLigado[] | null;
};

const SELECT = `id, sentido, etapa, etapa_desde, nutricao_ate, motivo_perda, dados_ate, devolutiva_em, primeiro_contato_em, cliente_respondeu_em, dados_recebidos_em, diagnostico_enviado_em, data, data_reuniao, valor_base, valor_total, prazo_meses, origem,
  necessidade, observacoes, responsavel_id, parceiro_id, cadastro_id, created_at, atualizacao_pendente,
  parceiro:parceiros!indicacoes_parceiro_id_fkey(id, nome_fantasia),
  cliente:clientes(id, razao_social, contato_nome, email, telefone, cnpj),
  responsavel:perfis!indicacoes_responsavel_id_fkey(id, nome),
  ficha:oportunidades_ficha(resumo),
  tarefas(id, titulo, prazo, status, tipo, responsavel_id, link),
  grupos:whatsapp_grupos(jid, nome, convite, tipo, ativo)`;

export const resumoFicha = (o: Oportunidade) => (Array.isArray(o.ficha) ? o.ficha[0]?.resumo : o.ficha?.resumo) ?? null;
export const tarefasAbertas = (o: Pick<Oportunidade, "tarefas">) =>
  (o.tarefas ?? []).filter((t) => t.status !== "feito" && t.status !== "cancelada")
    .sort((a, b) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"));
// Grupos de WhatsApp ativos ligados ao lead (o primeiro é o grupo do cliente)
export const gruposDoLead = (o: Pick<Oportunidade, "grupos">) =>
  (o.grupos ?? []).filter((g) => g.ativo).sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === "grupo" ? -1 : 1));
// O cliente escreveu no grupo e a Wise ainda não respondeu (tarefa aberta que leva às Mensagens)
export const clienteEsperando = (o: Pick<Oportunidade, "tarefas">) => tarefasAbertas(o).some((t) => t.link?.startsWith("/app/mensagens"));
export const diasNaEtapa = (o: Pick<Oportunidade, "etapa_desde">) =>
  Math.max(0, Math.floor((Date.now() - new Date(o.etapa_desde).getTime()) / 86_400_000));

export function useFunil(funil: Funil) {
  return useQuery({
    queryKey: ["oportunidades", funil],
    queryFn: async () => {
      const { data, error } = await supabase.from("indicacoes").select(SELECT as "*")
        .eq("sentido", SENTIDO_DO_FUNIL[funil]).order("etapa_desde", { ascending: false }).limit(1000);
      if (error) throw error;
      return (data ?? []) as unknown as Oportunidade[];
    },
  });
}

// Cadastros pelo link do parceiro que ainda não entraram no funil da Wise
export type CadastroLink = { id: string; parceiro_id: string; parceiro: string; empresa: string; contato: string | null; data: string; etapa: string };
export function useCadastrosForaDoFunil(ativo: boolean) {
  return useQuery({
    queryKey: ["oportunidades", "cadastros-link"],
    enabled: ativo,
    queryFn: async () => {
      const [cad, ligados] = await Promise.all([
        supabase.from("oportunidades_recebidas" as any).select("id, parceiro_id, parceiro, empresa, contato, data, etapa, aberta")
          .eq("tipo", "link").eq("aberta", true).order("data", { ascending: false }).limit(200),
        supabase.from("indicacoes").select("cadastro_id" as "*").not("cadastro_id" as any, "is", null).limit(1000),
      ]);
      if (cad.error) throw cad.error;
      if (ligados.error) throw ligados.error;
      const ja = new Set(((ligados.data ?? []) as any[]).map((r) => r.cadastro_id));
      return ((cad.data ?? []) as unknown as CadastroLink[]).filter((c) => !ja.has(c.id));
    },
  });
}

export function useLevarAoFunil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (cadastroId: string) => {
      const { data, error } = await supabase.rpc("oportunidade_do_cadastro" as any, { p_cadastro: cadastroId });
      if (error) throw error;
      return data as unknown as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["oportunidades"] }),
    onError: toastErro,
  });
}

export type MudancaEtapa = {
  id: string; etapa: Etapa; data_reuniao?: string | null; nutricao_ate?: string | null; motivo_perda?: string | null;
  dados_ate?: string | null; devolutiva_em?: string | null;
};
export function useMudarEtapa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...m }: MudancaEtapa) => {
      const campos: Record<string, unknown> = { etapa: m.etapa };
      if (m.etapa === "reuniao" && m.data_reuniao) campos.data_reuniao = m.data_reuniao;
      if (m.etapa === "nutricao") campos.nutricao_ate = m.nutricao_ate ?? null;
      if (m.etapa === "perdida") campos.motivo_perda = m.motivo_perda?.trim() || null;
      if (m.etapa === "dados" && m.dados_ate) campos.dados_ate = m.dados_ate;
      if (m.etapa === "plano" && m.devolutiva_em) campos.devolutiva_em = m.devolutiva_em;
      const { error } = await supabase.from("indicacoes").update(campos as any).eq("id", id);
      if (error) throw error;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["oportunidades"] });
      qc.invalidateQueries({ queryKey: ["oportunidade"] });
      qc.invalidateQueries({ queryKey: ["tarefas-lista"] });
    },
    onError: toastErro,
  });
}

// Datas do lead (diagnóstico, dados combinados, apresentação do plano). O banco refaz as tarefas quando elas mudam.
export type DatasLead = Partial<Pick<Oportunidade, "data_reuniao" | "dados_ate" | "devolutiva_em" | "nutricao_ate" | "primeiro_contato_em" | "cliente_respondeu_em" | "dados_recebidos_em" | "diagnostico_enviado_em">>;
export function useSalvarDatas(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (d: DatasLead) => {
      const { error } = await supabase.from("indicacoes").update(d as any).eq("id", id);
      if (error) throw error;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["oportunidades"] });
      qc.invalidateQueries({ queryKey: ["oportunidade"] });
      qc.invalidateQueries({ queryKey: ["tarefas-lista"] });
    },
    onError: toastErro,
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Uma oportunidade: ficha (cartão do possível cliente), histórico, tarefas e conversas
// ---------------------------------------------------------------------------------------------------------------
export type Pessoa = { nome: string; cargo?: string; papel?: string };
export type Numero = { rotulo: string; valor: string };
export type OpcaoProposta = { nome: string; valor: string };
export type Ficha = {
  segmento?: string; empresa?: string; local?: string; unidades?: string[]; sistemas?: string[];
  decisores?: Pessoa[]; numeros?: Numero[]; dores?: string[]; recomendacoes?: string[];
  proposta?: { data?: string; resumo?: string; opcoes?: OpcaoProposta[] };
  dados_pedidos?: string[]; proximos_passos?: string[]; fonte?: string;
};
export type FichaRegistro = { indicacao_id: string; resumo: string | null; ficha: Ficha; atualizada_em: string; autor: { nome: string } | null };

export type Anexo = { caminho: string; nome: string; mime?: string; tamanho?: number };
export const TIPOS_HISTORICO: Record<string, string> = {
  reuniao_presencial: "Reunião presencial", reuniao_online: "Reunião online", ligacao: "Ligação", whatsapp: "WhatsApp",
  email: "E-mail", nota: "Nota", documento: "Documento", tarefa: "Tarefa", etapa: "Etapa",
};
export const TIPOS_REGISTRAVEIS = ["reuniao_presencial", "reuniao_online", "ligacao", "whatsapp", "email", "nota", "documento"] as const;
export type RegistroHistorico = {
  id: string; tipo: string; data: string; titulo: string; resumo: string | null; participantes: string[]; anexos: Anexo[];
  autor: { nome: string } | null;
};
export type ConversaLigada = { jid: string; nome: string | null; tipo: "grupo" | "pessoa"; numero: string | null; convite: string | null; situacao: string | null; indicacao_id: string | null; parceiro_id: string | null };

export function useOportunidade(id: string | undefined) {
  return useQuery({
    queryKey: ["oportunidade", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("indicacoes").select(SELECT as "*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as Oportunidade | null;
    },
  });
}

export function useFicha(id: string | undefined) {
  return useQuery({
    queryKey: ["oportunidade", id, "ficha"],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("oportunidades_ficha" as any)
        .select("indicacao_id, resumo, ficha, atualizada_em, autor:perfis!oportunidades_ficha_atualizada_por_fkey(nome)")
        .eq("indicacao_id", id!).maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as FichaRegistro | null;
    },
  });
}

export function useSalvarFicha(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ resumo, ficha }: { resumo: string | null; ficha: Ficha }) => {
      const { error } = await supabase.from("oportunidades_ficha" as any)
        .upsert({ indicacao_id: id, resumo: resumo?.trim() || null, ficha }, { onConflict: "indicacao_id" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["oportunidade", id] });
      qc.invalidateQueries({ queryKey: ["oportunidades"] });
    },
    onError: toastErro,
  });
}

export function useHistorico(id: string | undefined) {
  return useQuery({
    queryKey: ["oportunidade", id, "historico"],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("oportunidade_historico" as any)
        .select("id, tipo, data, titulo, resumo, participantes, anexos, autor:perfis!oportunidade_historico_autor_id_fkey(nome)")
        .eq("indicacao_id", id!).order("data", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as RegistroHistorico[];
    },
  });
}

export function useRegistrarHistorico(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (r: { tipo: string; data: string; titulo: string; resumo: string | null; participantes: string[]; arquivos: File[] }) => {
      const anexos: Anexo[] = [];
      for (const f of r.arquivos) {
        const caminho = `oportunidades/${id}/${crypto.randomUUID()}-${nomeSeguro(f.name)}`;
        const up = await supabase.storage.from("documentos").upload(caminho, f, { contentType: f.type || undefined });
        if (up.error) throw up.error;
        anexos.push({ caminho, nome: f.name, mime: f.type || undefined, tamanho: f.size });
      }
      const { error } = await supabase.from("oportunidade_historico" as any).insert({
        indicacao_id: id, tipo: r.tipo, data: r.data, titulo: r.titulo.trim(), resumo: r.resumo?.trim() || null,
        participantes: r.participantes, anexos,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["oportunidade", id, "historico"] }),
    onError: toastErro,
  });
}

export function useConversasDaOportunidade(o: Oportunidade | null | undefined) {
  return useQuery({
    queryKey: ["oportunidade", o?.id, "conversas", o?.parceiro_id],
    enabled: !!o,
    queryFn: async () => {
      // As conversas com o cliente e o grupo com o parceiro que indicou (ou que vai vender)
      const filtro = `indicacao_id.eq.${o!.id},and(parceiro_id.eq.${o!.parceiro_id},tipo.eq.grupo)`;
      const { data, error } = await supabase.from("whatsapp_grupos" as any)
        .select("jid, nome, tipo, numero, convite, situacao, indicacao_id, parceiro_id").eq("ativo", true).or(filtro).limit(20);
      if (error) throw error;
      return (data ?? []) as unknown as ConversaLigada[];
    },
  });
}

export function useConcluirTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tarefaId: string) => {
      const { error } = await supabase.from("tarefas" as any).update({ status: "feito" }).eq("id", tarefaId);
      if (error) throw error;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["oportunidades"] });
      qc.invalidateQueries({ queryKey: ["oportunidade"] });
      qc.invalidateQueries({ queryKey: ["tarefas-lista"] });
    },
    onError: toastErro,
  });
}

export function useNovaTarefa(o: Pick<Oportunidade, "id" | "parceiro_id" | "responsavel_id">) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: { titulo: string; prazo: string | null; responsavel_id: string | null }) => {
      const { error } = await supabase.from("tarefas" as any).insert({
        titulo: t.titulo.trim(), prazo: t.prazo, inicio: t.prazo, responsavel_id: t.responsavel_id ?? o.responsavel_id,
        parceiro_id: o.parceiro_id, indicacao_id: o.id, origem: "manual", tipo: "oportunidade_manual",
        link: `/app/oportunidades/o/${o.id}`,
      });
      if (error) throw error;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["oportunidade"] });
      qc.invalidateQueries({ queryKey: ["oportunidades"] });
      qc.invalidateQueries({ queryKey: ["tarefas-lista"] });
    },
    onError: toastErro,
  });
}

function nomeSeguro(nome: string) {
  const limpo = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  return limpo || "arquivo";
}

// Texto de uma linha por item, com campos separados por barra vertical (sem travessão)
export const linhas = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean);
export const partes = (l: string) => l.split("|").map((p) => p.trim());
