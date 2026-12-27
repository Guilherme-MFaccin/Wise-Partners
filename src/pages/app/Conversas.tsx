import { useEffect } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Video, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { toastErro } from "@/lib/erros";
import { dataHora } from "@/lib/formato";

// Conferir reuniões (01/2027). Pergunta da tela: que reuniões do Read AI ainda não foram para a ficha de ninguém?
// Só reunião e só conferir. Nenhuma inteligência artificial roda aqui: "Conferir" abre o texto pronto para o Claude já com a transcrição.
type Reuniao = { id: string; titulo: string | null; ocorrida_em: string | null; created_at: string; empresa: string | null; texto: string | null };
// Linha "Participantes: ..." que a função da Read AI escreve no começo do texto
const participantesDe = (texto: string | null) => /^Participantes: (.+)$/m.exec(texto ?? "")?.[1] ?? null;

function useReunioes(ligado: boolean) {
  return useQuery({
    queryKey: ["conversas", "pendentes"],
    enabled: ligado,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("conversas_pendentes" as any);
      if (error) throw error;
      return (data ?? []) as unknown as Reuniao[];
    },
  });
}

function Descartar({ r }: { r: Reuniao }) {
  const qc = useQueryClient();
  const descartar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("leituras_ia").update({ estado: "descartada" }).eq("id", r.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Reunião descartada."); for (const k of ["conversas", "tarefas-lista"]) qc.invalidateQueries({ queryKey: [k] }); },
    onError: toastErro,
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="ghost" className="min-h-11" disabled={descartar.isPending}><X aria-hidden /> Descartar</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Descartar esta reunião?</AlertDialogTitle>
          <AlertDialogDescription>A transcrição de "{r.titulo ?? "Reunião"}" é apagada do portal e não volta. No Read AI ela continua.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction onClick={() => descartar.mutate()}>Descartar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function Conversas() {
  const { isParcerias } = useAuth();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const q = useReunioes(isParcerias);
  // Instalador antigo do robô abre /app/conversas#whatsapp: a conexão mora em Mensagens
  useEffect(() => { if (window.location.hash === "#whatsapp") navegar("/app/mensagens?conexao=1", { replace: true }); }, [navegar]);
  // O link da tarefa (?id=) abre a reunião direto
  if (params.get("id") && isParcerias) return <Navigate to={`/app/preparar?reuniao=${params.get("id")}`} replace />;

  return (
    <div>
      <Cabecalho titulo="Conferir reuniões do Read AI" descricao={isParcerias ? "Que reuniões ainda não foram para a ficha de uma empresa?" : undefined} />
      {!isParcerias ? <Vazio titulo="Sem permissão">Só a Gestão confere as reuniões.</Vazio>
        : q.isLoading ? <Carregando texto="Carregando as reuniões" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : !q.data?.length ? <Vazio titulo="Tudo conferido">Nenhuma reunião esperando por você.</Vazio>
        : (
          <ul className="space-y-3">
            {q.data.map((r) => (
              <li key={r.id} className="sombra-cartao flex flex-col gap-4 rounded-[18px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:p-5">
                <span className="hidden size-11 shrink-0 place-items-center rounded-full bg-muted sm:grid" aria-hidden><Video className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="break-words text-base font-semibold leading-snug tracking-[-0.012em]">{r.titulo ?? "Reunião"}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{dataHora(r.ocorrida_em ?? r.created_at)}{r.empresa ? `, com ${r.empresa}` : ""}</p>
                  {participantesDe(r.texto) && <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{participantesDe(r.texto)}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button asChild className="min-h-11 flex-1 sm:flex-none"><Link to={`/app/preparar?reuniao=${r.id}`}>Conferir <ArrowRight aria-hidden /></Link></Button>
                  <Descartar r={r} />
                </div>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
