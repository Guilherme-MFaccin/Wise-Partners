import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toastErro } from "@/lib/erros";
import { dataHora, haQuanto } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { recente, situacaoRobo, telefone, useReconectar, versaoAoMenos, VERSAO_HISTORICO } from "./dados";

// Conexão do robô com o WhatsApp (05/12/2026): saiu de Conversas e mora em Mensagens, onde a conversa acontece. Código QR para
// ler com o celular, número conectado, reconectar para trazer o histórico e ler as conversas novas com a IA agora.

type Robo = {
  ultimo_sinal: string | null; grupos_vistos: number | null; conexao: "aguardando_qr" | "conectado" | "desconectado" | null;
  conexao_em: string | null; qr: string | null; qr_em: string | null; numero: string | null; versao: string | null;
};

export function useConexaoRobo(aberto: boolean) {
  return useQuery({
    queryKey: ["mensagens", "conexao"],
    enabled: aberto,
    // Esperando a leitura do código: confere a cada 3 segundos, para o código novo e o "conectado" aparecerem logo
    refetchInterval: (q) => (q.state.data?.conexao === "conectado" ? 30_000 : 3_000),
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_robo" as any)
        .select("ultimo_sinal, grupos_vistos, conexao, conexao_em, qr, qr_em, numero, versao").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data as unknown as Robo | null;
    },
  });
}

// Código QR desenhado no navegador a partir do texto que o robô mandou (a biblioteca só carrega quando precisa)
function CodigoQr({ valor }: { valor: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    import("qrcode").then((m) => m.toDataURL(valor, { margin: 1, width: 480, errorCorrectionLevel: "L" }))
      .then((u) => { if (vivo) setSrc(u); }).catch(() => { if (vivo) setSrc(null); });
    return () => { vivo = false; };
  }, [valor]);
  return (
    <div className={cn("grid size-56 shrink-0 place-items-center rounded-[14px] p-2", src ? "bg-puro" : "bg-muted/60")}>
      {src ? <img src={src} alt="Código QR para conectar o WhatsApp ao robô" className="size-full" /> : <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />}
    </div>
  );
}

export function SeloRobo({ robo }: { robo: { ultimo_sinal: string | null; conexao: string | null; versao: string | null } | null | undefined }) {
  const s = situacaoRobo(robo ? { ...robo, numero: null } : null);
  if (s === "sem_robo") return <Pilula>Robô não instalado</Pilula>;
  if (s === "parado") return <Pilula tom="alerta">{`Robô parado ${robo?.ultimo_sinal ? haQuanto(robo.ultimo_sinal) : ""}`.trim()}</Pilula>;
  if (s === "desconectado") return <Pilula tom="alerta">Esperando conectar</Pilula>;
  return <Pilula tom="menta">Conectado</Pilula>;
}

function Estado({ robo }: { robo: Robo | null }) {
  if (!robo?.ultimo_sinal) {
    return <p className="rounded-[14px] bg-muted/50 p-4 text-sm">Para começar, rode o instalador do robô no computador da Wise. Logo depois, o código para conectar o WhatsApp aparece aqui.</p>;
  }
  if (!recente(robo.ultimo_sinal, 5 * 60_000)) {
    return <p className="rounded-[14px] bg-muted/50 p-4 text-sm">O robô parou no computador da Wise. Confira se o computador está ligado e com internet: o robô volta sozinho.</p>;
  }
  if (robo.conexao === "conectado") {
    return (
      <p className="text-sm text-muted-foreground">
        Conectado{robo.numero ? <> ao número <span className="font-medium text-foreground">{telefone(robo.numero)}</span></> : null}
        {robo.conexao_em ? ` desde ${dataHora(robo.conexao_em)}` : ""}{robo.versao ? `, robô ${robo.versao}` : ""}. Para trocar de número, desconecte o aparelho
        "Wise Partners" no celular e um código novo aparece aqui.
      </p>
    );
  }
  const valido = !!robo.qr && recente(robo.qr_em, 70_000);
  return (
    <div className="flex flex-col items-center gap-5 rounded-[14px] border bg-muted/30 p-4 sm:flex-row sm:items-start sm:p-5">
      {valido ? <CodigoQr valor={robo.qr!} /> : (
        <div className="grid size-56 shrink-0 place-items-center rounded-[14px] bg-muted/60 p-4 text-center text-sm text-muted-foreground">
          <span><Loader2 className="mx-auto mb-2 size-5 animate-spin" aria-hidden />Gerando um código novo</span>
        </div>
      )}
      <div className="min-w-0 text-sm">
        <p className="text-base font-semibold">Conecte o WhatsApp</p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>No celular, abra o WhatsApp.</li>
          <li>Toque em Configurações (iPhone) ou nos três pontos (Android) e em Aparelhos conectados.</li>
          <li>Toque em Conectar um aparelho e aponte a câmera para o código.</li>
        </ol>
        <p className="mt-3 text-muted-foreground">O código muda a cada poucos segundos e esta tela acompanha sozinha.</p>
      </div>
    </div>
  );
}

export function ConexaoDialog({ aberto, onOpenChange }: { aberto: boolean; onOpenChange: (v: boolean) => void }) {
  const robo = useConexaoRobo(aberto);
  const reconectar = useReconectar();
  const qc = useQueryClient();
  const ler = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("whatsapp-ler", { body: {} });
      if (error) throw error;
      return data as { lidos: { grupo: string; mensagens: number }[] };
    },
    onSuccess: (r) => {
      toast.success(r.lidos.length ? `${r.lidos.length} conversa(s) lidas. Confira em Para conferir.` : "Nenhuma mensagem nova para a IA ler.");
      qc.invalidateQueries({ queryKey: ["conversas"] });
    },
    onError: toastErro,
  });
  const situacao = situacaoRobo(robo.data ? { ...robo.data } : null);
  const podeReconectar = situacao === "pronto" && versaoAoMenos(robo.data?.versao, VERSAO_HISTORICO);
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[100dvh] max-w-2xl overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <DialogTitle>Conexão com o WhatsApp</DialogTitle>
            {robo.data !== undefined && <SeloRobo robo={robo.data} />}
          </div>
          <DialogDescription>
            O robô roda no computador da Wise e só envia o que a Gestão pede aqui. Entram no portal os grupos com "| Wise Partners" no nome (ou ligados a
            uma empresa), as conversas com os contatos das empresas e, para triagem, as conversas com quem falou com a Wise desde 10/11/2026. O resto nunca
            sai do computador.
          </DialogDescription>
        </DialogHeader>
        {robo.isLoading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden /> Conferindo o robô</p>
          : robo.error ? <p role="alert" className="text-sm text-destructive">Não deu para conferir o robô agora.</p>
          : <Estado robo={robo.data ?? null} />}
        <p className="text-sm text-muted-foreground">
          Quando uma conversa ligada a uma empresa para por 15 minutos, a IA lê e ela aparece em Para conferir, para salvar na ficha.
        </p>
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" disabled={!podeReconectar || reconectar.isPending}><RefreshCw /> Reconectar e trazer o histórico</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reconectar o WhatsApp?</AlertDialogTitle>
                <AlertDialogDescription>
                  O robô desconecta o aparelho "Wise Partners" e um código QR novo aparece aqui. Leia com o celular, como na primeira vez. Ao conectar, o
                  celular manda as conversas recentes e o portal guarda as que interessam, até 120 dias. Enquanto isso, nada é enviado nem recebido.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Agora não</AlertDialogCancel>
                <AlertDialogAction onClick={() => reconectar.mutate(undefined, { onSuccess: () => toast.success("Pedido feito. Em alguns segundos o código QR aparece aqui.") })}>
                  Reconectar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button variant="outline" disabled={ler.isPending} onClick={() => ler.mutate()}>
            {ler.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />} Ler conversas novas com a IA
          </Button>
          <Button onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
