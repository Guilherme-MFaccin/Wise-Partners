import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toastErro } from "@/lib/erros";

// Mensagens (04/12/2026): a mensageria do WhatsApp dentro do portal. Nada sai direto daqui para o WhatsApp: cada pedido entra
// na fila whatsapp_envios (funções whatsapp_*) e o robô, no computador da Wise, executa e conta o resultado.

export type GrupoMensagens = {
  jid: string; nome: string; participantes: number | null; parceiro_id: string | null; empresa: string | null;
  foto_caminho: string | null; foto_em: string | null; convite: string | null; criado_no_portal: boolean;
  ultima_texto: string | null; ultima_autor: string | null; ultima_de_mim: boolean | null; ultima_em: string | null; mensagens_hoje: number;
};
// 05/12/2026: a lista mostra grupos e conversas particulares (pessoa). Situação da particular: triagem, possível parceiro ou nenhuma.
export type Conversa = GrupoMensagens & {
  tipo: "grupo" | "pessoa"; numero: string | null; situacao: "triagem" | "prospeccao" | "cliente" | null; nota: string | null;
  contato_id: string | null; contato_nome: string | null; ultima_tipo: string | null; aguardando: boolean;
  // 07/12/2026: conversa com possível cliente, ligada a uma oportunidade de venda
  indicacao_id?: string | null; oportunidade_cliente?: string | null; oportunidade_etapa?: string | null; oportunidade_sentido?: string | null;
};
export type Mensagem = {
  id: string; grupo_jid: string; autor: string | null; autor_numero: string | null; de_mim: boolean; tipo: string; texto: string;
  enviada_em: string; enviada_por: string | null;
  midia_caminho: string | null; midia_mime: string | null; midia_nome: string | null; midia_tamanho: number | null; midia_duracao: number | null;
  midia_estado: "baixando" | "ok" | "grande" | "falhou" | null;
};
export type Envio = {
  id: string; tipo: "mensagem" | "criar_grupo" | "convite" | "foto_grupo" | "historico" | "reconectar" | "procurar"; grupo_jid: string | null; texto: string | null;
  dados: Record<string, any>; estado: "pendente" | "enviando" | "feito" | "erro"; erro: string | null;
  resultado: Record<string, any> | null; mensagem_id: string | null; criado_por: string | null; created_at: string; feito_em: string | null;
};
export type RoboMensagens = { ultimo_sinal: string | null; conexao: string | null; versao: string | null; numero: string | null };

// Versão do robô que sabe enviar (1.2.0 em diante)
export const VERSAO_ENVIO = "1.2.0";
export function versaoAoMenos(v: string | null | undefined, minima = VERSAO_ENVIO) {
  const a = (v ?? "0").split(".").map(Number);
  const b = minima.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return true;
}
export const recente = (quando: string | null | undefined, ms: number) => !!quando && Date.now() - new Date(quando).getTime() < ms;

// Situação do robô para enviar: pronto, parado, desconectado ou versão antiga
export type SituacaoRobo = "pronto" | "sem_robo" | "parado" | "desconectado" | "antigo";
export function situacaoRobo(r: RoboMensagens | null | undefined): SituacaoRobo {
  if (!r?.ultimo_sinal) return "sem_robo";
  if (!recente(r.ultimo_sinal, 5 * 60_000)) return "parado"; // o robô fala com o portal a cada 30 s (3 s com Mensagens aberta)
  if (r.conexao !== "conectado") return "desconectado";
  if (!versaoAoMenos(r.versao)) return "antigo";
  return "pronto";
}

export function useRoboMensagens() {
  return useQuery({
    queryKey: ["mensagens", "robo"],
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_robo" as any).select("ultimo_sinal, conexao, versao, numero").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data as unknown as RoboMensagens | null;
    },
  });
}

// Enquanto a tela está aberta (e visível), avisa o portal a cada 30 s: o robô passa a vir a cada 3 s
export function useModoRapido(ligado: boolean) {
  useEffect(() => {
    if (!ligado) return;
    const avisar = () => { if (document.visibilityState === "visible") void supabase.rpc("whatsapp_portal_aberto" as any); };
    avisar();
    const t = window.setInterval(avisar, 30_000);
    document.addEventListener("visibilitychange", avisar);
    return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", avisar); };
  }, [ligado]);
}

export function useGruposMensagens() {
  return useQuery({
    queryKey: ["mensagens", "grupos"],
    refetchInterval: 5_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("mensageria_grupos" as any);
      if (error) throw error;
      return (data ?? []) as GrupoMensagens[];
    },
  });
}

export function useConversas() {
  return useQuery({
    queryKey: ["mensagens", "grupos"],
    refetchInterval: 5_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("mensageria_conversas" as any);
      if (error) throw error;
      return (data ?? []) as Conversa[];
    },
  });
}

export function useMensagensDoGrupo(jid: string | null) {
  return useQuery({
    queryKey: ["mensagens", "conversa", jid],
    enabled: !!jid,
    refetchInterval: 3_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_mensagens" as any)
        .select("id, grupo_jid, autor, autor_numero, de_mim, tipo, texto, enviada_em, enviada_por, midia_caminho, midia_mime, midia_nome, midia_tamanho, midia_duracao, midia_estado")
        .eq("grupo_jid", jid!).order("enviada_em", { ascending: false }).limit(300);
      if (error) throw error;
      return ((data ?? []) as unknown as Mensagem[]).reverse();
    },
  });
}

// Pedidos recentes: as mensagens que ainda vão sair (ou não saíram) e os grupos sendo criados
export function useEnviosRecentes() {
  return useQuery({
    queryKey: ["mensagens", "envios"],
    refetchInterval: 3_000,
    queryFn: async () => {
      const desde = new Date(Date.now() - 2 * 86_400_000).toISOString();
      const { data, error } = await supabase.from("whatsapp_envios" as any)
        .select("id, tipo, grupo_jid, texto, dados, estado, erro, resultado, mensagem_id, criado_por, created_at, feito_em")
        .gte("created_at", desde).order("created_at", { ascending: true }).limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as Envio[];
    },
  });
}

// Nome de quem é do time (para "enviada pelo portal por Fulano")
export function useNomesDoTime() {
  return useQuery({
    queryKey: ["mensagens", "time"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("perfis").select("id, nome").neq("papel", "parceiro");
      if (error) throw error;
      return new Map((data ?? []).map((p: { id: string; nome: string | null }) => [p.id, p.nome ?? "alguém do time"]));
    },
  });
}

// Fotos guardadas no portal (o balde é privado): links assinados por uma hora, refeitos quando a foto muda
export function useFotos(grupos: Pick<GrupoMensagens, "jid" | "foto_caminho" | "foto_em">[]) {
  const comFoto = grupos.filter((g) => g.foto_caminho);
  const chave = comFoto.map((g) => `${g.foto_caminho}@${g.foto_em ?? ""}`).sort().join("|");
  return useQuery({
    queryKey: ["mensagens", "fotos", chave],
    enabled: comFoto.length > 0,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const caminhos = [...new Set(comFoto.map((g) => g.foto_caminho!))];
      const { data, error } = await supabase.storage.from("whatsapp").createSignedUrls(caminhos, 3600);
      if (error) throw error;
      const porCaminho = new Map((data ?? []).filter((d) => d.path).map((d) => [d.path as string, linkAssinado(d.path as string, d.signedUrl)]));
      return new Map(comFoto.map((g) => [g.jid, porCaminho.get(g.foto_caminho!) ?? null]));
    },
  });
}

function useAposPedido() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["mensagens", "envios"] });
}

export function useEnviarMensagem() {
  const apos = useAposPedido();
  return useMutation({
    mutationFn: async (v: { jid: string; texto: string }) => {
      const { data, error } = await supabase.rpc("whatsapp_enviar" as any, { p_jid: v.jid, p_texto: v.texto });
      if (error) throw error;
      return data as string;
    },
    onSuccess: apos,
    onError: toastErro,
  });
}

export function usePedirConvite() {
  const apos = useAposPedido();
  return useMutation({
    mutationFn: async (jid: string) => {
      const { data, error } = await supabase.rpc("whatsapp_pedir_convite" as any, { p_jid: jid });
      if (error) throw error;
      return data as string;
    },
    onSuccess: apos,
    onError: toastErro,
  });
}

// Guarda a imagem gerada no portal (pasta geradas/, a única em que a Gestão pode gravar)
export async function guardarFotoGerada(imagem: Blob) {
  const caminho = `geradas/${crypto.randomUUID()}.png`;
  const { error } = await supabase.storage.from("whatsapp").upload(caminho, imagem, { contentType: "image/png" });
  if (error) throw error;
  return caminho;
}

export function useTrocarFoto() {
  const apos = useAposPedido();
  return useMutation({
    mutationFn: async (v: { jid: string; imagem: Blob }) => {
      const caminho = await guardarFotoGerada(v.imagem);
      const { data, error } = await supabase.rpc("whatsapp_trocar_foto" as any, { p_jid: v.jid, p_foto_caminho: caminho });
      if (error) throw error;
      return data as string;
    },
    onSuccess: apos,
    onError: toastErro,
  });
}

export function useCriarGrupo() {
  const apos = useAposPedido();
  return useMutation({
    mutationFn: async (v: { nome: string; parceiro: string | null; descricao: string; imagem: Blob | null; participantes: string[] }) => {
      const caminho = v.imagem ? await guardarFotoGerada(v.imagem) : null;
      const { data, error } = await supabase.rpc("whatsapp_criar_grupo" as any, {
        p_nome: v.nome, p_parceiro: v.parceiro, p_descricao: v.descricao, p_foto_caminho: caminho, p_participantes: v.participantes,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: apos,
    onError: toastErro,
  });
}

// Contatos da empresa com WhatsApp, para mandar o convite a cada um pelo próprio WhatsApp de quem está no portal
export type ContatoConvite = { id: string; nome: string; numero: string };
export function useContatosDaEmpresa(parceiroId: string | null) {
  return useQuery({
    queryKey: ["mensagens", "contatos", parceiroId],
    enabled: !!parceiroId,
    queryFn: async () => {
      const { data, error } = await supabase.from("parceiro_contatos").select("contatos(id, nome, whatsapp, telefone)").eq("parceiro_id", parceiroId!);
      if (error) throw error;
      const lista: ContatoConvite[] = [];
      for (const linha of (data ?? []) as any[]) {
        const c = linha.contatos;
        const digitos = String(c?.whatsapp || c?.telefone || "").replace(/\D/g, "");
        if (!c || digitos.length < 10) continue;
        lista.push({ id: c.id, nome: c.nome, numero: digitos.length <= 11 ? `55${digitos}` : digitos });
      }
      return lista;
    },
  });
}

export const textoConvite = (nome: string, empresa: string | null, link: string) =>
  `Olá, ${nome.split(" ")[0]}! Criamos o grupo ${empresa ? `da ${empresa} ` : ""}no Wise Partners para falarmos por lá. Para entrar, é só tocar no link: ${link}`;
export const linkWhatsApp = (numero: string, texto: string) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;

// Mensagens anteriores (robô 1.3): buscar no celular as 50 anteriores de um grupo, ou reconectar para trazer o histórico recente
export const VERSAO_HISTORICO = "1.3.0";
export function usePedirHistorico() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (jid: string) => {
      const { data, error } = await supabase.rpc("whatsapp_pedir_historico" as any, { p_jid: jid });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mensagens", "envios"] }),
    onError: toastErro,
  });
}
// Arquivo que o robô não trouxe: pede ao celular as mensagens em volta dele, e o robô baixa o arquivo de novo (migração 58)
export function useTrazerArquivo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc("whatsapp_trazer_arquivo" as any, { p_id: id });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mensagens", "envios"] }),
    onError: toastErro,
  });
}
export function useReconectar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("whatsapp_reconectar" as any);
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mensagens"] }),
    onError: toastErro,
  });
}

// Arquivos das mensagens (imagem, vídeo, áudio, documento, figurinha): links assinados por uma hora, pedidos de uma vez
export function useArquivos(mensagens: Pick<Mensagem, "midia_caminho" | "midia_estado">[] | undefined) {
  const caminhos = [...new Set((mensagens ?? []).filter((m) => m.midia_caminho && m.midia_estado === "ok").map((m) => m.midia_caminho!))].sort();
  return useQuery({
    queryKey: ["mensagens", "arquivos", caminhos.join("|")],
    enabled: caminhos.length > 0,
    staleTime: 50 * 60_000,
    placeholderData: (anterior) => anterior,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("whatsapp").createSignedUrls(caminhos, 3600);
      if (error) throw error;
      const porCaminho = new Map((data ?? []).filter((d) => d.path).map((d) => [d.path as string, d.signedUrl]));
      // null: sem link assinado; a bolha baixa o arquivo direto com a sessão de quem está vendo
      return new Map<string, string | null>(caminhos.map((c) => [c, linkAssinado(c, porCaminho.get(c))]));
    },
  });
}

// Link assinado montado aqui, com cada parte do caminho codificada uma vez só. O caminho tem o código da conversa
// (5544...@s.whatsapp.net) e a biblioteca codificava de novo o que o servidor já tinha codificado: o "@" virava %2540 e a
// imagem não abria. Do link que veio, só o código de acesso (token) e o endereço do servidor são aproveitados.
export function linkAssinado(caminho: string, assinado: string | null | undefined, balde = "whatsapp") {
  if (!assinado) return null;
  try {
    const u = new URL(assinado);
    const token = u.searchParams.get("token");
    const i = u.pathname.indexOf("/object/sign/");
    if (!token || i < 0) return assinado;
    const partes = caminho.split("/").map(encodeURIComponent).join("/");
    return `${u.origin}${u.pathname.slice(0, i)}/object/sign/${balde}/${partes}?token=${encodeURIComponent(token)}`;
  } catch {
    return assinado;
  }
}

// Plano B: baixa o arquivo com a sessão de quem está vendo e devolve um endereço local (blob)
export async function baixarArquivo(caminho: string) {
  const { data, error } = await supabase.storage.from("whatsapp").download(caminho);
  if (error || !data) throw error ?? new Error("Arquivo não encontrado.");
  return URL.createObjectURL(data);
}

// Enviar arquivo ou áudio: grava em envios/ e pede o envio (o robô baixa e manda pelo WhatsApp)
export type TipoArquivo = "imagem" | "video" | "audio" | "documento";
export const tipoDoArquivo = (mime: string): TipoArquivo =>
  mime.startsWith("image/") && mime !== "image/svg+xml" ? "imagem" : mime.startsWith("video/") ? "video" : mime.startsWith("audio/") ? "audio" : "documento";
export const LIMITE_ARQUIVO = 30 * 1024 * 1024;
export function useEnviarArquivo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { jid: string; arquivo: Blob; nome: string; tipo: TipoArquivo; legenda?: string; duracao?: number | null }) => {
      if (v.arquivo.size > LIMITE_ARQUIVO) throw new Error("O arquivo passa de 30 MB. Mande pelo celular.");
      const ext = (v.nome.match(/\.([0-9a-z]{1,8})$/i)?.[1] ?? "bin").toLowerCase();
      const caminho = `envios/${crypto.randomUUID()}.${ext}`;
      const mime = v.arquivo.type || "application/octet-stream";
      const up = await supabase.storage.from("whatsapp").upload(caminho, v.arquivo, { contentType: mime });
      if (up.error) throw up.error;
      const { data, error } = await supabase.rpc("whatsapp_enviar_midia" as any, {
        p_jid: v.jid, p_caminho: caminho, p_tipo: v.tipo, p_mime: mime, p_nome: v.nome, p_legenda: v.legenda ?? null, p_duracao: v.duracao ?? null,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mensagens", "envios"] }),
    onError: toastErro,
  });
}

// Organizar as conversas: ligar a uma empresa (e a um contato), marcar possível parceiro ou tirar do portal
function useAposOrganizar() {
  const qc = useQueryClient();
  return () => { qc.invalidateQueries({ queryKey: ["mensagens"] }); qc.invalidateQueries({ queryKey: ["whatsapp-parceiro"] }); };
}
export function useVincular() {
  const apos = useAposOrganizar();
  return useMutation({
    mutationFn: async (v: { jid: string; parceiro: string | null; contato?: string | null; novoContato?: string | null; cargo?: string | null }) => {
      const { error } = await supabase.rpc("whatsapp_vincular" as any, {
        p_jid: v.jid, p_parceiro: v.parceiro, p_contato: v.contato ?? null, p_novo_contato: v.novoContato ?? null, p_cargo: v.cargo ?? null,
      });
      if (error) throw error;
    },
    onSuccess: apos,
    onError: toastErro,
  });
}
export function useMarcar() {
  const apos = useAposOrganizar();
  return useMutation({
    mutationFn: async (v: { jid: string; situacao: "triagem" | "prospeccao" | "pessoal"; nota?: string | null }) => {
      const { error } = await supabase.rpc("whatsapp_marcar" as any, { p_jid: v.jid, p_situacao: v.situacao, p_nota: v.nota ?? null });
      if (error) throw error;
    },
    onSuccess: apos,
    onError: toastErro,
  });
}

// Conversa com possível cliente: ligar a uma oportunidade (o robô libera as mensagens retidas) ou desligar
export function useLigarOportunidade() {
  const apos = useAposOrganizar();
  return useMutation({
    mutationFn: async (v: { jid: string; indicacao: string | null }) => {
      const { error } = v.indicacao
        ? await supabase.rpc("whatsapp_ligar_oportunidade" as any, { p_jid: v.jid, p_indicacao: v.indicacao })
        : await supabase.rpc("whatsapp_desligar_oportunidade" as any, { p_jid: v.jid });
      if (error) throw error;
    },
    onSuccess: apos,
    onError: toastErro,
  });
}

export type Participante = {
  participante: string; numero: string | null; nome: string | null; admin: boolean; contato_id: string | null; empresa: string | null;
  parceiro_id: string | null; do_time: boolean;
};
export function useParticipantes(jid: string | null) {
  return useQuery({
    queryKey: ["mensagens", "participantes", jid],
    enabled: !!jid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("whatsapp_participantes_do_grupo" as any, { p_jid: jid });
      if (error) throw error;
      return (data ?? []) as Participante[];
    },
  });
}

// Ficha da empresa: conversas ligadas e sugestões
export type ConversaDaEmpresa = {
  jid: string; tipo: "grupo" | "pessoa"; nome: string; ligada: boolean; motivo: string | null; ativo: boolean; participantes: number | null;
  ultima_em: string | null; ultima_texto: string | null;
};
export function useConversasDaEmpresa(parceiroId: string | null) {
  return useQuery({
    queryKey: ["whatsapp-parceiro", parceiroId],
    enabled: !!parceiroId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("whatsapp_do_parceiro" as any, { p_parceiro: parceiroId });
      if (error) throw error;
      return (data ?? []) as ConversaDaEmpresa[];
    },
  });
}

// Todas as conversas que o robô viu (para escolher na ficha da empresa), sem as tiradas do portal
export function useTodasConversas(ligado: boolean) {
  return useQuery({
    queryKey: ["mensagens", "todas"],
    enabled: ligado,
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_grupos" as any)
        .select("jid, tipo, nome, numero, parceiro_id, ativo, situacao").or("situacao.is.null,situacao.neq.pessoal").order("nome").limit(2000);
      if (error) throw error;
      return (data ?? []) as unknown as { jid: string; tipo: "grupo" | "pessoa"; nome: string; numero: string | null; parceiro_id: string | null; ativo: boolean; situacao: string | null }[];
    },
  });
}

// 5544999990000 vira +55 44 99999-0000; outro formato fica como veio
export function telefone(n: string | null | undefined) {
  if (!n) return "";
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(n);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : `+${n}`;
}

// Procurar no celular (robô 1.5): conversa que o portal ainda não tem, pelo nome salvo no celular ou pelo número. O robô
// devolve nome, número, data da última mensagem e quantas mensagens guarda no computador; ao ligar, ele manda as mensagens.
export const VERSAO_PROCURAR = "1.5.0";
export type Encontrada = { jid: string; nome: string | null; numero: string | null; ultima: string | null; mensagens: number };
export function useProcurarNoCelular() {
  const qc = useQueryClient();
  const pedir = useMutation({
    mutationFn: async (termo: string) => {
      const { data, error } = await supabase.rpc("whatsapp_procurar" as any, { p_termo: termo });
      if (error) throw error;
      return data as unknown as string;
    },
    onError: toastErro,
  });
  const id = pedir.data ?? null;
  const pedido = useQuery({
    queryKey: ["mensagens", "procurar", id],
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && (q.state.data.estado === "feito" || q.state.data.estado === "erro") ? false : 1_500),
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_envios" as any).select("id, estado, erro, resultado, created_at").eq("id", id!).maybeSingle();
      if (error) throw error;
      return data as unknown as { id: string; estado: Envio["estado"]; erro: string | null; resultado: { termo?: string; encontradas?: Encontrada[] } | null; created_at: string } | null;
    },
  });
  const estado = pedido.data?.estado;
  return {
    procurar: (termo: string) => { qc.removeQueries({ queryKey: ["mensagens", "procurar"] }); pedir.mutate(termo); },
    limpar: () => pedir.reset(),
    esperando: pedir.isPending || (!!id && (!estado || estado === "pendente" || estado === "enviando")),
    erro: estado === "erro" ? pedido.data?.erro ?? "O robô não conseguiu procurar." : null,
    encontradas: estado === "feito" ? pedido.data?.resultado?.encontradas ?? [] : null,
  };
}

// Ligar a uma empresa uma conversa encontrada no celular (o portal cria a conversa e o robô manda o que guardava)
export function useLigarEncontrada() {
  const apos = useAposOrganizar();
  return useMutation({
    mutationFn: async (v: { jid: string; nome: string | null; numero: string | null; parceiro: string; contato?: string | null; novoContato?: string | null; cargo?: string | null }) => {
      const { error } = await supabase.rpc("whatsapp_ligar_encontrada" as any, {
        p_jid: v.jid, p_nome: v.nome, p_numero: v.numero, p_parceiro: v.parceiro, p_contato: v.contato ?? null,
        p_novo_contato: v.novoContato ?? null, p_cargo: v.cargo ?? null,
      });
      if (error) throw error;
    },
    onSuccess: apos,
    onError: toastErro,
  });
}

// Mensagens por empresa: as empresas com os contatos (o número e a conversa particular de cada um, quando há)
export type ContatoDaEmpresa = { id: string; nome: string; cargo: string | null; principal: boolean; papeis: string[]; numero: string | null; jid: string | null };
export type EmpresaMensagens = { parceiro_id: string; nome: string; etapa: string; contatos: ContatoDaEmpresa[] };
export function useEmpresasMensagens(ligado: boolean) {
  return useQuery({
    queryKey: ["mensagens", "empresas"],
    enabled: ligado,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("mensageria_empresas" as any);
      if (error) throw error;
      return (data ?? []) as EmpresaMensagens[];
    },
  });
}
