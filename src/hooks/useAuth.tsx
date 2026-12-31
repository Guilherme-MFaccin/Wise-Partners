import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { veRotina } from "@/lib/navegacao";
import { CHAVE_LEMBRAR, MODO_VER_COMO, supabase } from "@/integrations/supabase/client";

export type Perfil = {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  papel: "admin" | "parcerias" | "consultor" | "comercial" | "financeiro" | "parceiro";
  empresa_grupo_id: string | null;
  parceiro_id: string | null;
  is_diretor: boolean;
  is_financeiro?: boolean; // marcação Financeiro (28/11/2026): vê e paga comissões
  atende_consultoria?: boolean; // consultor da Wise com carteira na consultoria integral (31/12/2026, migração 115)
  is_responsavel_parceiro: boolean;
  ativo: boolean;
  alertas_desativados: string[];
  foto_caminho?: string | null; // 16/12/2026 (migração 74): foto no bucket logos, pasta perfis/<id>/
  telefone_validado_em?: string | null; // 27/12/2026 (migração 95): telefone confirmado pelo código do WhatsApp
  email_validado_em?: string | null; // confirmado pelo link enviado ao e-mail
  acesso_ate?: string | null; // 21/12/2026 (migração 89): último dia de acesso; vazio = sem prazo
};

type AuthCtx = {
  session: Session | null;
  perfil: Perfil | null;
  carregando: boolean;
  recarregarPerfil: () => Promise<void>;
  sair: () => Promise<void>;
  // Atalhos de papel (a interface só esconde; a proteção real é a RLS)
  isAdmin: boolean;
  isParcerias: boolean; // admin ou time de parcerias
  cuidaDaRotina: boolean; // Gestão que atende no dia a dia: conversas do WhatsApp, tarefas e Preparar para o Claude (a Diretoria não vê, 30/12/2026)
  veComissao: boolean;
  isFinanceiro: boolean;
  isInterno: boolean;
  isParceiro: boolean;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [carregando, setCarregando] = useState(true);

  async function carregarPerfil(s: Session | null) {
    if (!s) {
      setPerfil(null);
      return;
    }
    const { data } = await supabase.from("perfis").select("*").eq("id", s.user.id).maybeSingle();
    setPerfil(data && data.ativo ? (data as Perfil) : null);
  }

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, s) => {
      setSession(s);
      // Evita chamar o Supabase dentro do callback de autenticação
      setTimeout(() => carregarPerfil(s).finally(() => setCarregando(false)), 0);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      carregarPerfil(data.session).finally(() => setCarregando(false));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const papel = perfil?.papel;
  const value: AuthCtx = {
    session,
    perfil,
    carregando,
    recarregarPerfil: () => carregarPerfil(session),
    sair: async () => {
      await supabase.auth.signOut(MODO_VER_COMO ? { scope: "local" } : undefined);
      // Saiu: o próximo login escolhe de novo se mantém conectado
      if (!MODO_VER_COMO) { try { localStorage.removeItem(CHAVE_LEMBRAR); } catch { /* sem armazenamento */ } }
      if (MODO_VER_COMO) {
        try { sessionStorage.removeItem("wp_ver_como"); } catch { /* sem armazenamento */ }
      }
      setPerfil(null);
    },
    isAdmin: papel === "admin",
    isParcerias: papel === "admin" || papel === "parcerias",
    cuidaDaRotina: veRotina(perfil),
    veComissao: papel === "admin" || papel === "parcerias" || papel === "financeiro" || !!perfil?.is_financeiro,
    isFinanceiro: papel === "financeiro" || !!perfil?.is_financeiro,
    isInterno: !!papel && papel !== "parceiro",
    isParceiro: papel === "parceiro",
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth fora do AuthProvider");
  return c;
}
