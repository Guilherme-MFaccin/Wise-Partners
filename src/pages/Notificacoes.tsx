import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { toastErro } from "@/lib/erros";
import { haQuanto } from "@/lib/formato";

type Notificacao = { id: string; tipo: string; titulo: string; mensagem: string | null; link: string | null; lida: boolean; created_at: string };

// Notificações do usuário (área interna e portal do parceiro usam a mesma lista). Desde 28/11/2026 ela abre no painel do sino;
// a página continua para os links antigos.
export default function Notificacoes() {
  return <div className="mx-auto max-w-2xl lg:mx-0"><ListaNotificacoes /></div>;
}

export function ListaNotificacoes({ embutido = false, aoAbrir }: { embutido?: boolean; aoAbrir?: () => void }) {
  const { perfil } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const consulta = useQuery({
    queryKey: ["notificacoes", perfil?.id],
    enabled: !!perfil,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notificacoes")
        .select("id, tipo, titulo, mensagem, link, lida, created_at")
        .eq("usuario_id", perfil!.id)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Notificacao[];
    },
  });

  const atualizarListas = () => {
    qc.invalidateQueries({ queryKey: ["notificacoes"] });
    qc.invalidateQueries({ queryKey: ["notificacoes-nao-lidas"] });
  };

  const marcar = useMutation({
    mutationFn: async (ids: string[] | "todas") => {
      let q = supabase.from("notificacoes").update({ lida: true }).eq("usuario_id", perfil!.id).eq("lida", false);
      if (ids !== "todas") q = q.in("id", ids);
      const { error } = await q;
      if (error) throw error;
      return ids;
    },
    onSuccess: (ids) => {
      if (ids === "todas") toast.success("Todas as notificações foram marcadas como lidas.");
      atualizarListas();
    },
    onError: toastErro,
  });

  function abrir(n: Notificacao) {
    if (!n.lida) marcar.mutate([n.id]);
    if (!n.link) return;
    aoAbrir?.();
    if (/^https?:\/\//.test(n.link)) window.open(n.link, "_blank", "noopener");
    else navigate(n.link);
  }

  const todas = consulta.data ?? [];
  const novas = todas.filter((n) => !n.lida);
  const lidas = todas.filter((n) => n.lida);
  const naoLidas = novas.length;
  // O texto longo aparece inteiro quando o aviso não leva a lugar nenhum; quando leva, bastam duas linhas
  const linha = (n: Notificacao) => (
    <Linha key={n.id} onClick={n.link || !n.lida ? () => abrir(n) : undefined} seta={!!n.link} className="items-start"
      frente={<span className={n.lida ? "mt-1.5 size-2 shrink-0" : "mt-1.5 size-2 shrink-0 rounded-full bg-menta-500"} aria-hidden />}
      titulo={<>{!n.lida && <span className="sr-only">Novo: </span>}{n.titulo}</>}
      detalhe={<>{n.mensagem && <span className={n.link ? "line-clamp-2 break-words" : "block break-words"}>{n.mensagem}</span>}<span className="mt-1 block text-xs">{haQuanto(n.created_at)}</span></>} />
  );

  return (
    <div>
      {embutido ? (
        naoLidas > 0 && (
          <Button variant="outline" size="sm" className="mb-3" disabled={marcar.isPending} onClick={() => marcar.mutate("todas")}>
            <CheckCheck /> Marcar todas como lidas
          </Button>
        )
      ) : (
        <Cabecalho
          titulo="Avisos" descricao="O que mudou e o que pede uma ação sua?"
          acoes={naoLidas > 0 && (
            <Button variant="outline" disabled={marcar.isPending} onClick={() => marcar.mutate("todas")}>
              <CheckCheck /> Marcar todas como lidas
            </Button>
          )}
        />
      )}

      {consulta.isLoading && <Carregando />}
      {consulta.error && <ErroCarga erro={consulta.error} />}
      {consulta.isSuccess && todas.length === 0 && <Vazio titulo="Nenhum aviso por aqui">Quando algo mudar, você fica sabendo neste lugar.</Vazio>}
      <div className="space-y-6">
        {novas.length > 0 && <GrupoLinhas titulo={lidas.length ? "Novos" : undefined}>{novas.map(linha)}</GrupoLinhas>}
        {lidas.length > 0 && <GrupoLinhas titulo={novas.length ? "Anteriores" : undefined}>{lidas.map(linha)}</GrupoLinhas>}
      </div>
    </div>
  );
}
