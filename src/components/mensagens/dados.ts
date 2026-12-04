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
export type Mensagem = {
  id: string; grupo_jid: string; autor: string | null; autor_numero: string | null; de_mim: boolean; tipo: string; texto: string;
  enviada_em: string; enviada_por: string | null;
};
export type Envio = {
  id: string; tipo: "mensagem" | "criar_grupo" | "convite" | "foto_grupo" | "historico" | "reconectar"; grupo_jid: string | null; texto: string | null;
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
  if (!recente(r.ultimo_sinal, 5 * 60_000)) return "parado"; // o robô 1.2 fala com o portal a cada 30 s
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

export function useMensagensDoGrupo(jid: string | null) {
  return useQuery({
    queryKey: ["mensagens", "conversa", jid],
    enabled: !!jid,
    refetchInterval: 3_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_mensagens" as any)
        .select("id, grupo_jid, autor, autor_numero, de_mim, tipo, texto, enviada_em, enviada_por")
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
      const porCaminho = new Map((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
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
