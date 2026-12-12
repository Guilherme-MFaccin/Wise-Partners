import { useState } from "react";
import { Check, Loader2, MessageCirclePlus, Send, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { data as dataCurta, dataHora, hojeISO, semTravessao } from "@/lib/formato";
import type { Acompanhamento } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import { useAcompanhamentos, useEnviarAcompanhamento, usePularAcompanhamento, useSalvarTextoAcompanhamento } from "./dados";

// Mensagens de acompanhamento do plano publicado (11/12/2026): cada uma tem a data, o texto pronto (editável) e sai pelo robô
// no grupo de WhatsApp do lead. Enviar ou pular fecha a tarefa do consultor daquela data.
export function Acompanhamentos({ planoId, grupo, aoLigarGrupo }: {
  planoId: string;
  // null: o lead não tem grupo; undefined: quem está vendo não lê os grupos (o banco confere no envio)
  grupo: { nome: string | null } | null | undefined;
  aoLigarGrupo?: () => void;
}) {
  const consulta = useAcompanhamentos(planoId);
  const enviar = useEnviarAcompanhamento(planoId);
  const pular = usePularAcompanhamento(planoId);
  const salvar = useSalvarTextoAcompanhamento(planoId);
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [confirmar, setConfirmar] = useState<{ tipo: "enviar" | "pular"; a: Acompanhamento } | null>(null);
  const hoje = hojeISO();

  const lista = consulta.data ?? [];
  const enviadas = lista.filter((a) => a.situacao === "enviada").length;
  const proxima = lista.find((a) => a.situacao === "pendente");
  const texto = (a: Acompanhamento) => textos[a.id] ?? a.mensagem;

  return (
    <section className={cn(CLASSE_CARD, "p-4")} aria-labelledby="acomp-titulo">
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="acomp-titulo" className="font-semibold">Mensagens de acompanhamento</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Check-in curto no grupo, no máximo uma por semana. Revise o texto e envie no dia.</p>
        </div>
        {lista.length > 0 && <span className="text-sm tabular-nums text-muted-foreground">{enviadas} de {lista.length} enviadas</span>}
      </header>

      {grupo === null && (
        <div className="mb-4 rounded-[10px] bg-warning/10 p-3 text-sm">
          <p className="font-medium">O lead não tem grupo de WhatsApp ligado no portal.</p>
          <p className="mt-0.5 text-muted-foreground">As mensagens saem pelo robô no grupo do cliente. Crie ou ligue o grupo para enviar daqui.</p>
          {aoLigarGrupo && <Button size="sm" className="mt-3" onClick={aoLigarGrupo}><MessageCirclePlus /> Ligar ou criar o grupo</Button>}
        </div>
      )}

      {consulta.isLoading ? <Carregando texto="Carregando as mensagens" />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : !lista.length ? (
          <p className="rounded-[10px] border border-dashed border-white/15 p-4 text-sm text-muted-foreground">
            O plano foi publicado sem mensagens agendadas. Elas vêm da seção Mensagens de acompanhamento do rascunho.
          </p>
        ) : (
          <ol className="space-y-3">
            {lista.map((a) => {
              const pendente = a.situacao === "pendente";
              const atrasada = pendente && a.quando < hoje;
              const ehHoje = pendente && a.quando === hoje;
              const ehProxima = proxima?.id === a.id;
              const mudou = texto(a) !== a.mensagem;
              return (
                <li key={a.id} className={cn("rounded-[12px] border p-3", ehProxima ? "border-menta-500/40" : "border-white/10", !pendente && "bg-muted/30")}>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums">{dataCurta(a.quando)}</span>
                    {a.situacao === "enviada" && <Pilula tom="menta" className="gap-1"><Check className="size-3" aria-hidden />Enviada</Pilula>}
                    {a.situacao === "pulada" && <Pilula>Pulada</Pilula>}
                    {atrasada && <Pilula tom="alerta">Atrasada</Pilula>}
                    {ehHoje && <Pilula tom="info">Hoje</Pilula>}
                    {a.gatilho && <span className="text-xs text-muted-foreground">{a.gatilho}</span>}
                  </div>
                  {pendente ? (
                    <>
                      <Textarea aria-label={`Mensagem de ${dataCurta(a.quando)}`} rows={2} maxLength={1000} className="min-h-[2.75rem] [field-sizing:content]"
                        value={texto(a)} onChange={(e) => setTextos((x) => ({ ...x, [a.id]: semTravessao(e.target.value) }))}
                        onBlur={() => { if (mudou && texto(a).trim()) salvar.mutate({ id: a.id, texto: texto(a).trim() }); }} />
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs tabular-nums text-muted-foreground">{texto(a).length} de 1000</span>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setConfirmar({ tipo: "pular", a })} disabled={pular.isPending}>
                            <SkipForward /> Pular
                          </Button>
                          <Button size="sm" variant={ehProxima ? "default" : "outline"} disabled={grupo === null || !texto(a).trim() || enviar.isPending}
                            onClick={() => setConfirmar({ tipo: "enviar", a })} title={grupo === null ? "Ligue o grupo de WhatsApp do cliente para enviar" : undefined}>
                            <Send /> Enviar pelo grupo
                          </Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className={cn("whitespace-pre-line text-sm", a.situacao === "pulada" && "text-muted-foreground line-through decoration-muted-foreground/50")}>{a.mensagem}</p>
                      {a.enviada_em && <p className="mt-1 text-xs text-muted-foreground">Enviada em {dataHora(a.enviada_em)}</p>}
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        )}

      <AlertDialog open={!!confirmar} onOpenChange={(v) => !v && !enviar.isPending && !pular.isPending && setConfirmar(null)}>
        <AlertDialogContent className="w-[calc(100vw-1rem)] rounded-[14px]">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmar?.tipo === "enviar" ? "Enviar a mensagem no grupo?" : "Pular esta mensagem?"}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                {confirmar?.tipo === "enviar" ? (
                  <>
                    <p>O robô manda este texto agora no grupo {grupo?.nome ? <strong className="font-medium text-foreground">{grupo.nome}</strong> : "do cliente"}. Depois de enviada, não dá para apagar pelo portal.</p>
                    <p className="whitespace-pre-line rounded-[10px] bg-muted/60 p-3 text-foreground">{confirmar ? texto(confirmar.a) : ""}</p>
                  </>
                ) : <p>A mensagem de {confirmar ? dataCurta(confirmar.a.quando) : ""} não será enviada e a sua tarefa dessa data é cancelada.</p>}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel disabled={enviar.isPending || pular.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={enviar.isPending || pular.isPending} onClick={(e) => {
              e.preventDefault();
              if (!confirmar) return;
              const { a } = confirmar;
              if (confirmar.tipo === "enviar") {
                enviar.mutate({ id: a.id, texto: texto(a).trim() }, { onSuccess: () => { toast.success("Mensagem enviada no grupo. A tarefa do dia foi concluída."); setConfirmar(null); } });
              } else {
                pular.mutate(a.id, { onSuccess: () => { toast.success("Mensagem pulada."); setConfirmar(null); } });
              }
            }}>
              {(enviar.isPending || pular.isPending) ? <Loader2 className="animate-spin" /> : confirmar?.tipo === "enviar" ? <Send /> : <SkipForward />}
              {confirmar?.tipo === "enviar" ? "Enviar agora" : "Pular"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
