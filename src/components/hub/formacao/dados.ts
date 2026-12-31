import { useCallback, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok, toastErro } from "@/lib/erros";
import type { rotasHub } from "@/lib/hub/rotas";

// Formação (antigo Wise Hub, 11/12/2026): conteúdos, trilhas, Método Wise, progresso e certificado.
// Tabelas da migração 20261211000068_hub_integrado.sql, seção 4. A leitura é livre para quem tem acesso ao portal;
// a Gestão (is_parcerias) vê também os rascunhos, por isso as telas da empresa pedem só os publicados.

export const BUCKET_FORMACAO = "formacao";

export const TIPOS_CONTEUDO = {
  aula: "Aula",
  case: "Case",
  playbook: "Playbook",
  planilha: "Planilha",
  template: "Modelo",
  insight: "Insight",
  material: "Material",
} as const;
export type TipoConteudo = keyof typeof TIPOS_CONTEUDO;

export const NIVEIS = { introdutorio: "Introdutório", intermediario: "Intermediário", avancado: "Avançado" } as const;
export type Nivel = keyof typeof NIVEIS;

export const FASES = ["Diagnosticar", "Planejar", "Estruturar", "Escalar"] as const;
export type Fase = (typeof FASES)[number];

export type Conteudo = {
  id: string;
  slug: string;
  codigo: string | null;
  tipo: TipoConteudo;
  titulo: string;
  subtitulo: string | null;
  descricao: string | null;
  corpo: string | null;
  tema: string | null;
  nivel: Nivel | null;
  minutos: number | null;
  capa_caminho: string | null;
  capa_url: string | null;
  video_url: string | null;
  arquivo_url: string | null;
  link_url: string | null;
  formato_video: "paisagem" | "retrato";
  publicado: boolean;
  destaque: boolean;
  ordem: number;
  updated_at: string;
};

export type ItemTrilha = { trilha_id: string; conteudo_id: string; posicao: number; modulo: string | null };
export type Trilha = {
  id: string;
  slug: string;
  titulo: string;
  descricao: string | null;
  capa_caminho: string | null;
  certificado: boolean;
  publicado: boolean;
  ordem: number;
  itens: ItemTrilha[];
};

export type Etapa = {
  id: string;
  fase: Fase;
  posicao: number;
  titulo: string;
  descricao: string | null;
  conteudo_id: string | null;
  trilha_id: string | null;
  rota: string | null;
  minutos: number | null;
};

export type Progresso = { conteudo_id: string; concluido_em: string | null; favorito: boolean; ultimo_acesso: string; segundos?: number | null; duracao_seg?: number | null; assistido_em?: string | null };
export type CertificadoFormacao = { codigo: string; trilha_id: string; nome: string; emitido_em: string };

const CHAVE = "formacao";

// --------------------------------------------------------------------------------------------------
// Endereços: capa e arquivo no bucket público "formacao" (ou link externo), vídeo embutido
// --------------------------------------------------------------------------------------------------
export function urlPublica(caminho: string, baixar?: boolean | string) {
  return supabase.storage.from(BUCKET_FORMACAO).getPublicUrl(caminho, baixar ? { download: baixar } : undefined).data.publicUrl;
}

export function urlCapa(c: { capa_caminho: string | null; capa_url?: string | null }) {
  if (c.capa_caminho) return urlPublica(c.capa_caminho);
  return c.capa_url ?? null;
}

// Caminho do arquivo dentro do bucket "formacao", quando o link aponta para ele (envio pela Gestão)
export function caminhoNoBucket(url: string | null | undefined) {
  if (!url) return null;
  const m = url.match(/\/storage\/v1\/object\/(?:public|sign)\/formacao\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

// O bucket é público: o arquivo enviado pela Gestão baixa direto, com o nome original; link de fora abre em nova aba
export function urlArquivo(url: string | null | undefined) {
  if (!url) return null;
  const caminho = caminhoNoBucket(url);
  return caminho ? urlPublica(caminho, caminho.split("/").pop() || true) : url;
}

// YouTube, Vimeo e Loom viram player embutido; outros links abrem em nova aba
export function embedVideo(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const u = new URL(link);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}`;
      const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/);
      if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}`;
    }
    if (host === "youtu.be") {
      const id = u.pathname.slice(1).split("/")[0];
      if (/^[\w-]+$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (host === "vimeo.com") {
      const m = u.pathname.match(/^\/(?:video\/)?(\d+)(?:\/(\w+))?/);
      if (m) return `https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ""}`;
    }
    if (host === "player.vimeo.com" && /^\/video\/\d+/.test(u.pathname)) return link;
    if (host === "loom.com") {
      const m = u.pathname.match(/^\/(?:share|embed)\/([\w-]+)/);
      if (m) return `https://www.loom.com/embed/${m[1]}`;
    }
    // Aulas gravadas no Google Drive (arquivo compartilhado por link) e insights curtos do Instagram
    if (host === "drive.google.com") {
      const m = u.pathname.match(/^\/file\/d\/([\w-]+)/);
      const id = m?.[1] ?? (u.pathname === "/open" ? u.searchParams.get("id") : null);
      if (id && /^[\w-]+$/.test(id)) return `https://drive.google.com/file/d/${id}/preview`;
    }
    if (host === "instagram.com") {
      const m = u.pathname.match(/^\/(p|reel|tv)\/([\w-]+)/);
      if (m) return `https://www.instagram.com/${m[1]}/${m[2]}/embed/`;
    }
  } catch {
    return null;
  }
  return null;
}

export function duracao(min: number | null | undefined) {
  if (min == null || min <= 0) return null;
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function rotuloTipo(t: string) {
  return TIPOS_CONTEUDO[t as TipoConteudo] ?? t;
}

// As etapas do Método guardam rotas da área da empresa (/parceiro/...); no /app elas viram as rotas equivalentes
export function rotaDaEtapa(rota: string, r: ReturnType<typeof rotasHub>) {
  const m = rota.match(/^\/parceiro\/(ferramentas|formacao)(?:\/(.*))?$/);
  if (!m) return rota;
  const resto = m[2] ?? "";
  if (m[1] === "ferramentas") return resto ? r.ferramenta(resto) : r.ferramentas;
  if (!resto) return r.aulas;
  if (resto === "metodo") return r.metodo;
  if (resto.startsWith("trilha/")) return r.trilha(resto.slice(7));
  return r.conteudo(resto);
}

export function ehSemPermissao(e: any) {
  return e?.code === "42501" || /row-level security|permission denied/i.test(e?.message ?? "");
}

// --------------------------------------------------------------------------------------------------
// Leitura
// --------------------------------------------------------------------------------------------------
const COLUNAS_CONTEUDO =
  "id, slug, codigo, tipo, titulo, subtitulo, descricao, corpo, tema, nivel, minutos, capa_caminho, capa_url, video_url, arquivo_url, link_url, formato_video, publicado, destaque, ordem, updated_at";

// `todos`: inclui rascunhos (só a Gestão recebe, pela RLS)
export function useConteudos(todos = false) {
  return useQuery({
    queryKey: [CHAVE, "conteudos", todos],
    staleTime: 60_000,
    queryFn: async () => {
      let q = supabase.from("formacao_conteudos" as any).select(COLUNAS_CONTEUDO).order("ordem").order("titulo");
      if (!todos) q = q.eq("publicado", true);
      return ok(await q) as unknown as Conteudo[];
    },
  });
}

export function useTrilhas(todas = false) {
  return useQuery({
    queryKey: [CHAVE, "trilhas", todas],
    staleTime: 60_000,
    queryFn: async () => {
      let q = supabase.from("formacao_trilhas" as any)
        .select("id, slug, titulo, descricao, capa_caminho, certificado, publicado, ordem, itens:formacao_trilha_itens(trilha_id, conteudo_id, posicao, modulo)")
        .order("ordem").order("titulo");
      if (!todas) q = q.eq("publicado", true);
      const lista = ok(await q) as unknown as Trilha[];
      return lista.map((t) => ({ ...t, itens: [...(t.itens ?? [])].sort((a, b) => a.posicao - b.posicao) }));
    },
  });
}

export function useMetodo() {
  return useQuery({
    queryKey: [CHAVE, "metodo"],
    staleTime: 60_000,
    queryFn: async () =>
      ok(await supabase.from("formacao_metodo" as any)
        .select("id, fase, posicao, titulo, descricao, conteudo_id, trilha_id, rota, minutos").order("posicao")) as unknown as Etapa[],
  });
}

// Progresso só da pessoa logada (o time interno lê o de todos pela RLS, então o filtro é obrigatório)
export function useProgresso() {
  const uid = useAuth().perfil?.id;
  return useQuery({
    queryKey: [CHAVE, "progresso", uid],
    enabled: !!uid,
    queryFn: async () =>
      ok(await supabase.from("formacao_progresso" as any)
        .select("conteudo_id, concluido_em, favorito, ultimo_acesso, segundos, duracao_seg, assistido_em").eq("perfil_id", uid!)) as unknown as Progresso[],
  });
}

export function useMetodoFeito() {
  const uid = useAuth().perfil?.id;
  return useQuery({
    queryKey: [CHAVE, "metodo-feito", uid],
    enabled: !!uid,
    queryFn: async () => {
      const linhas = ok(await supabase.from("formacao_metodo_feito" as any).select("etapa_id, feito_em").eq("perfil_id", uid!)) as unknown as { etapa_id: string; feito_em: string }[];
      return new Map(linhas.map((l) => [l.etapa_id, l.feito_em]));
    },
  });
}

export function useMeusCertificados() {
  const uid = useAuth().perfil?.id;
  return useQuery({
    queryKey: [CHAVE, "certificados", uid],
    enabled: !!uid,
    queryFn: async () =>
      ok(await supabase.from("formacao_certificados" as any)
        .select("codigo, trilha_id, nome, emitido_em").eq("perfil_id", uid!)) as unknown as CertificadoFormacao[],
  });
}

export function mapaProgresso(lista: Progresso[] | undefined) {
  return new Map((lista ?? []).map((p) => [p.conteudo_id, p]));
}

// --------------------------------------------------------------------------------------------------
// Ações da pessoa
// --------------------------------------------------------------------------------------------------
type Marcacao = { conteudo: string; concluido?: boolean; favorito?: boolean };

// Concluir, favoritar ou só registrar o acesso (sem os dois). A tela muda na hora e volta se o banco recusar.
export function useMarcar() {
  const qc = useQueryClient();
  const uid = useAuth().perfil?.id;
  const chave = [CHAVE, "progresso", uid];
  return useMutation({
    mutationFn: async ({ conteudo, concluido, favorito }: Marcacao) => {
      const { error } = await supabase.rpc("formacao_marcar" as any, {
        p_conteudo: conteudo, p_concluido: concluido ?? null, p_favorito: favorito ?? null,
      });
      if (error) throw error;
    },
    onMutate: async ({ conteudo, concluido, favorito }) => {
      await qc.cancelQueries({ queryKey: chave });
      const antes = qc.getQueryData<Progresso[]>(chave);
      const agora = new Date().toISOString();
      qc.setQueryData<Progresso[]>(chave, (l = []) => {
        const atual = l.find((p) => p.conteudo_id === conteudo);
        const novo: Progresso = {
          ...atual,
          conteudo_id: conteudo,
          concluido_em: concluido === undefined ? atual?.concluido_em ?? null : concluido ? atual?.concluido_em ?? agora : null,
          favorito: favorito ?? atual?.favorito ?? false,
          ultimo_acesso: agora,
        };
        return atual ? l.map((p) => (p.conteudo_id === conteudo ? novo : p)) : [...l, novo];
      });
      return { antes };
    },
    onError: (e, v, ctx) => {
      if (ctx?.antes) qc.setQueryData(chave, ctx.antes);
      // O registro de acesso é silencioso; concluir e favoritar avisam
      if (v.concluido !== undefined || v.favorito !== undefined) toastErro(e);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: chave }),
  });
}

// Em que segundo do vídeo a pessoa está (migração 112). Guarda a cada 10 segundos, na pausa, no fim e quando ela sai da tela ou da página.
// Silencioso: se a rede falhar, a próxima leitura tenta de novo, e o vídeo segue tocando. No fim do vídeo, a aula fica concluída.
export function useGuardarPosicao(conteudo: string | null | undefined) {
  const qc = useQueryClient();
  const uid = useAuth().perfil?.id;
  const marcar = useMarcar().mutate;
  const agora = useRef<{ s: number; d: number | null; guardado: number } | null>(null);

  const guardar = useCallback(async (id: string, s: number, d: number | null) => {
    qc.setQueryData<Progresso[]>([CHAVE, "progresso", uid], (l) => {
      if (!l) return l;
      const em = new Date().toISOString();
      const atual = l.find((p) => p.conteudo_id === id);
      const novo: Progresso = { concluido_em: null, favorito: false, ...atual, conteudo_id: id, ultimo_acesso: em, assistido_em: em, segundos: s, duracao_seg: d ?? atual?.duracao_seg ?? null };
      return atual ? l.map((p) => (p.conteudo_id === id ? novo : p)) : [...l, novo];
    });
    const { error } = await supabase.rpc("formacao_posicao" as any, { p_conteudo: id, p_segundos: s, p_duracao: d });
    return !error;
  }, [qc, uid]);

  const descarregar = useCallback(() => {
    const a = agora.current;
    if (!conteudo || !a || a.s === a.guardado) return;
    a.guardado = a.s;
    void guardar(conteudo, a.s, a.d);
  }, [conteudo, guardar]);

  useEffect(() => {
    agora.current = null;
    const escondeu = () => { if (document.visibilityState === "hidden") descarregar(); };
    document.addEventListener("visibilitychange", escondeu);
    window.addEventListener("pagehide", descarregar);
    return () => { document.removeEventListener("visibilitychange", escondeu); window.removeEventListener("pagehide", descarregar); descarregar(); };
  }, [descarregar]);

  return {
    aoAvancar: useCallback((segundos: number, duracao: number | null, ja?: boolean) => {
      const s = Math.floor(segundos);
      const d = duracao ? Math.round(duracao) : agora.current?.d ?? null;
      if (!agora.current) agora.current = { s, d, guardado: s };
      agora.current.s = s;
      agora.current.d = d;
      if (ja || Math.abs(s - agora.current.guardado) >= 10) descarregar();
    }, [descarregar]),
    aoTerminar: useCallback(() => { descarregar(); if (conteudo) marcar({ conteudo, concluido: true }); }, [conteudo, descarregar, marcar]),
    /** O minuto anotado pela pessoa, para o vídeo que não conta onde parou */
    anotar: useCallback((segundos: number) => (conteudo ? guardar(conteudo, segundos, null) : Promise.resolve(false)), [conteudo, guardar]),
  };
}

export function useMarcarEtapa() {
  const qc = useQueryClient();
  const uid = useAuth().perfil?.id;
  const chave = [CHAVE, "metodo-feito", uid];
  return useMutation({
    mutationFn: async ({ etapa, feita }: { etapa: string; feita: boolean }) => {
      const t = supabase.from("formacao_metodo_feito" as any);
      const r = feita
        ? await t.insert({ perfil_id: uid, etapa_id: etapa })
        : await t.delete().eq("perfil_id", uid!).eq("etapa_id", etapa);
      if (r.error && !(feita && r.error.code === "23505")) throw r.error;
    },
    onMutate: async ({ etapa, feita }) => {
      await qc.cancelQueries({ queryKey: chave });
      const antes = qc.getQueryData<Map<string, string>>(chave);
      const novo = new Map(antes ?? []);
      if (feita) novo.set(etapa, new Date().toISOString());
      else novo.delete(etapa);
      qc.setQueryData(chave, novo);
      return { antes };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.antes) qc.setQueryData(chave, ctx.antes);
      toastErro(e);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: chave }),
  });
}

export function useEmitirCertificado() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (trilha: string) => {
      const { data, error } = await supabase.rpc("formacao_emitir_certificado" as any, { p_trilha: trilha });
      if (error) throw error;
      return data as unknown as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [CHAVE, "certificados"] }),
    onError: toastErro,
  });
}

export function linkCertificado(codigo: string) {
  return `${window.location.origin}/certificado/${codigo}`;
}
