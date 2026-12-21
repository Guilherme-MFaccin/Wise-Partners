import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok, toastErro } from "@/lib/erros";
import { convidarUsuario } from "@/lib/convite";
import { nomeArquivoSeguro } from "@/components/parceiros/dados";

// Cliente do parceiro (13/12/2026): a empresa indicada por um parceiro, no diagnóstico gratuito, com conta no portal.
// O banco entrega a jornada pronta (minha_jornada) e a lista de dados pedidos (dados_pedidos, RLS: a empresa lê só a do
// próprio lead). A empresa responde só pelas funções dado_enviar e dado_nao_tenho; a Wise confere com dado_conferir.
// Arquivos no bucket privado dados-clientes, na pasta do lead: <lead>/<item>/<hora>-<nome>.

export const BUCKET_DADOS = "dados-clientes";
export const LIMITE_ARQUIVO = 50 * 1024 * 1024; // 50 MB por arquivo

export type StatusPedido = "pendente" | "enviado" | "recebido" | "ajustar" | "nao_tem";
export type ArquivoPedido = { caminho: string; nome: string; tamanho: number | null; mime: string | null };
export type DadoPedido = {
  id: string; indicacao_id: string; ordem: number; grupo: string | null; chave: string | null; titulo: string; ajuda: string | null;
  essencial: boolean; status: StatusPedido; resposta: string | null; arquivos: ArquivoPedido[]; comentario_wise: string | null;
  enviado_em: string | null; conferido_em: string | null; updated_at: string;
};

export type Jornada = {
  indicacao_id: string;
  passo: 1 | 2 | 3 | 4 | null;
  situacao: "agendar" | "andamento" | "pausa" | "encerrado" | "cliente";
  data_reuniao: string | null; dados_ate: string | null; devolutiva_em: string | null;
  consultor: { nome: string; email: string | null; telefone?: string | null; foto_caminho?: string | null } | null;
  parceiro: { nome: string; logo_caminho: string | null } | null;
  grupo: { nome: string | null; convite: string | null } | null;
  dados: { total: number; pendentes: number; ajustar: number; enviados: number; recebidos: number };
  plano_publicado: boolean;
};

export const PASSOS_JORNADA = [
  { n: 1, titulo: "Diagnóstico", texto: "Conversa com a Wise sobre como a empresa vende hoje" },
  { n: 2, titulo: "Envio dos dados", texto: "Relatórios e informações que a Wise pediu na conversa" },
  { n: 3, titulo: "Plano de ação", texto: "A Wise estuda os dados e monta o plano" },
  { n: 4, titulo: "Apresentação", texto: "O plano apresentado aos sócios e os próximos passos" },
] as const;

export const ROTULO_STATUS: Record<StatusPedido, string> = {
  pendente: "Falta mandar", enviado: "Enviado", recebido: "Conferido", ajustar: "Ajustar", nao_tem: "Não tem",
};

const CHAVE = "jornada";

export function useMinhaJornada(ativo = true) {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: [CHAVE, "minha", perfil?.parceiro_id],
    enabled: ativo && !!perfil?.parceiro_id,
    queryFn: async () => (ok<unknown>(await supabase.rpc("minha_jornada" as any)) ?? null) as Jornada | null,
  });
}

/** Lista de dados pedidos de um lead (a empresa lê só a do próprio lead; a Wise lê todas) */
export function useDadosPedidos(indicacaoId: string | null | undefined) {
  return useQuery({
    queryKey: [CHAVE, "pedidos", indicacaoId],
    enabled: !!indicacaoId,
    queryFn: async () => ok(await supabase.from("dados_pedidos" as any).select("*").eq("indicacao_id", indicacaoId!)
      .order("ordem").order("created_at")) as unknown as DadoPedido[],
  });
}

function useInvalidar() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: [CHAVE] });
}

/** Sobe os arquivos para a pasta do item e devolve a lista para gravar. Se algum falhar, apaga os que subiram. */
export async function subirArquivos(item: Pick<DadoPedido, "id" | "indicacao_id">, arquivos: File[]): Promise<ArquivoPedido[]> {
  const feitos: ArquivoPedido[] = [];
  try {
    for (const a of arquivos) {
      if (a.size > LIMITE_ARQUIVO) throw new Error(`${a.name} passa de 50 MB. Mande pelo grupo ou divida o arquivo.`);
      const caminho = `${item.indicacao_id}/${item.id}/${Date.now()}-${nomeArquivoSeguro(a.name)}`;
      const up = await supabase.storage.from(BUCKET_DADOS).upload(caminho, a, { contentType: a.type || undefined, upsert: false });
      if (up.error) throw up.error;
      feitos.push({ caminho, nome: a.name.slice(0, 200), tamanho: a.size, mime: a.type || null });
    }
  } catch (e) {
    if (feitos.length) await supabase.storage.from(BUCKET_DADOS).remove(feitos.map((f) => f.caminho));
    throw e;
  }
  return feitos;
}

export function useEnviarDado() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (v: { item: DadoPedido; resposta: string; novos: File[]; manter: ArquivoPedido[] }) => {
      const subidos = v.novos.length ? await subirArquivos(v.item, v.novos) : [];
      ok(await supabase.rpc("dado_enviar" as any, { p_id: v.item.id, p_resposta: v.resposta, p_arquivos: [...v.manter, ...subidos] } as any));
    },
    onSuccess: invalidar,
    onError: toastErro,
  });
}

export function useNaoTenho() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (v: { id: string; motivo: string }) => {
      ok(await supabase.rpc("dado_nao_tenho" as any, { p_id: v.id, p_motivo: v.motivo } as any));
    },
    onSuccess: invalidar,
    onError: toastErro,
  });
}

// ------------------------------------------------------------------ lado da Wise
export function useConferirDado() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (v: { id: string; status: "recebido" | "ajustar" | "pendente"; comentario?: string }) => {
      ok(await supabase.rpc("dado_conferir" as any, { p_id: v.id, p_status: v.status, p_comentario: v.comentario ?? null } as any));
    },
    onSuccess: invalidar,
    onError: toastErro,
  });
}

export function useListaPadrao() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (indicacaoId: string) => ok(await supabase.rpc("dados_pedidos_padrao" as any, { p_indicacao: indicacaoId } as any)) as unknown as number,
    onSuccess: invalidar,
    onError: toastErro,
  });
}

export type NovoItem = { grupo: string | null; titulo: string; ajuda: string | null; essencial: boolean };
export function useSalvarItem() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (v: { indicacaoId: string; id?: string; item: NovoItem; ordem?: number }) => {
      if (v.id) ok(await supabase.from("dados_pedidos" as any).update(v.item).eq("id", v.id));
      else ok(await supabase.from("dados_pedidos" as any).insert({ ...v.item, indicacao_id: v.indicacaoId, ordem: v.ordem ?? 999 }));
    },
    onSuccess: invalidar,
    onError: toastErro,
  });
}

export function useRemoverItem() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (item: DadoPedido) => {
      ok(await supabase.from("dados_pedidos" as any).delete().eq("id", item.id));
      if (item.arquivos.length) await supabase.storage.from(BUCKET_DADOS).remove(item.arquivos.map((a) => a.caminho));
    },
    onSuccess: invalidar,
    onError: toastErro,
  });
}

export type AcessoClienteLead = {
  empresa_id: string | null; empresa: string | null;
  // Migração 90 (22/12/2026): logo da empresa, conta principal e validade de cada conta
  logo_caminho?: string | null;
  contas: {
    id: string; nome: string; email: string; ativo: boolean; ultimo_acesso: string | null; senha_provisoria: boolean;
    principal?: boolean; acesso_ate?: string | null;
  }[];
  convites: { email: string; criado_em: string }[];
};
export function useAcessoClienteDoLead(indicacaoId: string | undefined) {
  return useQuery({
    queryKey: [CHAVE, "acesso", indicacaoId],
    enabled: !!indicacaoId,
    queryFn: async () => (ok<unknown>(await supabase.rpc("acesso_cliente_do_lead" as any, { p_indicacao: indicacaoId } as any)) ?? null) as AcessoClienteLead | null,
  });
}

/** Cria a empresa do lead (se ainda não existe) e a conta com senha provisória.
 * 22/12/2026 (migração 90): a primeira conta é a principal (vê a Equipe); as seguintes são contas de unidade, com o nome que
 * as diferencia (a cidade). Cada conta tem validade, e a empresa ganha a logo do site dela quando ainda não tem. */
export function useCriarAcessoCliente() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (v: { indicacaoId: string; nome: string; email: string; senha: string; principal: boolean; ate: string | null }) => {
      const empresa = ok(await supabase.rpc("empresa_do_lead" as any, { p_indicacao: v.indicacaoId } as any)) as unknown as string;
      const r = await convidarUsuario({ email: v.email, nome: v.nome, papel: "parceiro", parceiro_id: empresa, is_responsavel_parceiro: v.principal, senha: v.senha });
      if (v.ate) {
        const conta = ok(await supabase.from("perfis").select("id").eq("email", v.email).eq("parceiro_id", empresa).maybeSingle()) as { id: string } | null;
        if (conta) ok(await supabase.rpc("definir_validade_acesso" as any, { p_perfil: conta.id, p_ate: v.ate } as any));
      }
      // Logo automática: não segura a criação do acesso se o site não responder
      void supabase.functions.invoke("buscar-logo", { body: { parceiro_id: empresa } }).then(() => invalidar()).catch(() => undefined);
      return r;
    },
    onSuccess: invalidar,
    onError: toastErro,
  });
}

/** Procura de novo a logo no site da empresa (o site do cadastro ou o domínio do e-mail das contas). */
export function useBuscarLogo() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (parceiroId: string) => {
      const { data, error } = await supabase.functions.invoke("buscar-logo", { body: { parceiro_id: parceiroId } });
      if (error) throw new Error("A busca da logo não respondeu agora.");
      return data as { situacao: "achou" | "ja_tinha" | "nao_achou" | "sem_site" | "site_fora"; site?: string };
    },
    onSuccess: invalidar,
    onError: toastErro,
  });
}

export async function linkArquivo(caminho: string) {
  const { data, error } = await supabase.storage.from(BUCKET_DADOS).createSignedUrl(caminho, 300);
  if (error || !data?.signedUrl) throw error ?? new Error("Não foi possível gerar o link do arquivo.");
  return data.signedUrl;
}

export function tamanhoArquivo(b: number | null | undefined) {
  if (!b) return "";
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  return `${(b / (1024 * 1024)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

/** Agrupa mantendo a ordem: itens sem grupo ficam num bloco só */
export function agrupar(itens: DadoPedido[]) {
  const grupos: { nome: string | null; itens: DadoPedido[] }[] = [];
  for (const i of itens) {
    const g = grupos.find((x) => x.nome === i.grupo);
    if (g) g.itens.push(i); else grupos.push({ nome: i.grupo, itens: [i] });
  }
  return grupos;
}
