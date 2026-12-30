import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type Announcements, type DragEndEvent,
} from "@dnd-kit/core";
import { CalendarClock, ChevronDown, CircleAlert, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Pilula } from "@/components/comum/Selos";
import { BotaoGrupo, useGruposDasEmpresas, type GrupoAtalho } from "@/components/mensagens/BotaoGrupo";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { BotaoI } from "@/components/kit/BotaoI";
import { AjudaDaEtapa } from "@/components/kit/EtapaDoGuia";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { data as dataCurta, hojeISO } from "@/lib/formato";
import { etapaDoGuia, linkDoGuia } from "@/lib/guia";
import { toastErro } from "@/lib/erros";
import { cn } from "@/lib/utils";
import {
  diasNaEtapaRfp, ETAPAS_RFP, ETAPAS_RFP_ABERTAS, NOME_ETAPA_RFP, nomeCliente, tarefasAbertasRfp, tituloPedido,
  useSalvarPedido, type EtapaRfp, type PedidoRfp, logoParticipante,
} from "./funil";
import { situacaoDoFornecedor, TrilhaMini } from "./Trilha";
import { diasSemNoticia, encerrado, precisaPerguntar } from "./trilha";

// O RFP abre em outra aba do navegador, para o quadro continuar aberto onde estava
export const linkRfp = (id: string) => `/app/rfp/${id}`;
export function abrirRfpEmOutraAba(id: string) {
  window.open(linkRfp(id), "_blank", "noopener");
}

// Troca de etapa do pedido. Cancelado pede o motivo; as outras etapas mudam direto. O banco registra no histórico,
// fecha a tarefa anterior, cria a da etapa nova e avisa o cliente.
export function useTrocaEtapaRfp() {
  const salvar = useSalvarPedido();
  const [cancelar, setCancelar] = useState<PedidoRfp | null>(null);
  function escolher(p: PedidoRfp, etapa: EtapaRfp) {
    if (etapa === p.etapa) return;
    if (etapa === "cancelado") { setCancelar(p); return; }
    salvar.mutate({ id: p.id, etapa }, {
      onSuccess: () => toast.success(`${nomeCliente(p)}: ${NOME_ETAPA_RFP[etapa]}. A próxima tarefa já foi criada.`),
      onError: toastErro,
    });
  }
  const dialogo = <MotivoCancelamento pedido={cancelar} onClose={() => setCancelar(null)} />;
  return { escolher, dialogo, pendente: salvar.isPending };
}

function MotivoCancelamento({ pedido, onClose }: { pedido: PedidoRfp | null; onClose: () => void }) {
  const salvar = useSalvarPedido();
  const [motivo, setMotivo] = useState("");
  useEffect(() => setMotivo(""), [pedido]);
  if (!pedido) return null;
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar o RFP</DialogTitle>
          <DialogDescription>Por que o RFP de {nomeCliente(pedido)} não vai seguir? O motivo fica no histórico e o cliente vê.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="rfp-motivo">Motivo</Label>
          <Textarea id="rfp-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={1000} rows={3}
            placeholder="Ex.: o cliente adiou a compra do CRM para o segundo semestre" />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>Voltar</Button>
          <Button variant="destructive" disabled={motivo.trim().length < 3 || salvar.isPending}
            onClick={() => salvar.mutate({ id: pedido.id, etapa: "cancelado", motivo_cancelamento: motivo.trim() }, {
              onSuccess: () => { toast.success(`RFP de ${nomeCliente(pedido)} cancelado.`); onClose(); },
              onError: toastErro,
            })}>
            {salvar.isPending && <Loader2 className="animate-spin" />} Cancelar o RFP
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SeletorEtapaRfp({ p, aoEscolher, className, rotulo }: { p: PedidoRfp; aoEscolher: (e: EtapaRfp) => void; className?: string; rotulo?: string }) {
  return (
    <Select value={p.etapa} onValueChange={(v) => aoEscolher(v as EtapaRfp)}>
      <SelectTrigger className={className} aria-label={rotulo ?? `Etapa do RFP de ${nomeCliente(p)}`}><SelectValue /></SelectTrigger>
      <SelectContent>{ETAPAS_RFP.map((e) => <SelectItem key={e} value={e}>{NOME_ETAPA_RFP[e]}</SelectItem>)}</SelectContent>
    </Select>
  );
}

// Quadro dos pedidos: uma coluna por etapa em aberto (rolagem horizontal dentro do quadro) e, recolhidos, os contratados
// e os cancelados. Arrastar muda a etapa; quem usa teclado usa o seletor do cartão.
export function QuadroRfp({ pedidos, podeGerir }: { pedidos: PedidoRfp[]; podeGerir: (p: PedidoRfp) => boolean }) {
  const troca = useTrocaEtapaRfp();
  const [movidos, setMovidos] = useState<Record<string, EtapaRfp>>({});
  useEffect(() => setMovidos({}), [pedidos]);
  const lista = useMemo(() => pedidos.map((p) => (movidos[p.id] ? { ...p, etapa: movidos[p.id] } : p)), [pedidos, movidos]);
  const [arrastado, setArrastado] = useState<PedidoRfp | null>(null);
  // Um clique logo depois de soltar o cartão não abre o pedido
  const soltouEm = useRef(0);
  const [verEncerrados, setVerEncerrados] = useState(false);
  const { cuidaDaRotina } = useAuth();
  const ids = useMemo(() => pedidos.flatMap((p) => [p.cliente_parceiro_id, ...p.participantes.map((x) => x.parceiro_id)]), [pedidos]);
  const grupos = useGruposDasEmpresas(ids, cuidaDaRotina);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  const nome = (id: string | number) => { const p = lista.find((x) => x.id === id); return p ? nomeCliente(p) : "Pedido"; };
  const zona = (id: string) => NOME_ETAPA_RFP[id as EtapaRfp] ?? id;
  function aoSoltar(ev: DragEndEvent) {
    setArrastado(null);
    soltouEm.current = Date.now();
    const p = lista.find((x) => x.id === ev.active.id);
    if (!p || !ev.over) return;
    const etapa = String(ev.over.id) as EtapaRfp;
    if (etapa !== "cancelado" && etapa !== p.etapa) setMovidos((m) => ({ ...m, [p.id]: etapa }));
    troca.escolher(p, etapa);
  }
  const avisos: Announcements = {
    onDragStart: ({ active }) => `RFP de ${nome(active.id)} selecionado para mudar de etapa.`,
    onDragOver: ({ active, over }) => (over ? `RFP de ${nome(active.id)} sobre ${zona(String(over.id))}.` : `RFP de ${nome(active.id)} fora das colunas.`),
    onDragEnd: ({ active, over }) => (over ? `RFP de ${nome(active.id)} solto em ${zona(String(over.id))}.` : `RFP de ${nome(active.id)} não mudou de etapa.`),
    onDragCancel: ({ active }) => `RFP de ${nome(active.id)} não mudou de etapa.`,
  };
  const contratados = lista.filter((p) => p.etapa === "contratado");
  const cancelados = lista.filter((p) => p.etapa === "cancelado");
  const cartao = (p: PedidoRfp) => (
    <Arrastavel key={p.id} id={p.id} ativo={podeGerir(p)}>
      <CartaoRfp p={p} podeEditar={podeGerir(p)} aoEscolher={(e) => troca.escolher(p, e)} grupos={gruposDoPedido(p, grupos.data)}
        aoAbrir={() => { if (Date.now() - soltouEm.current > 400) abrirRfpEmOutraAba(p.id); }} />
    </Arrastavel>
  );

  return (
    <DndContext sensors={sensores} autoScroll={{ threshold: { x: 0.06, y: 0.12 }, acceleration: 5 }}
      onDragStart={(ev) => setArrastado(lista.find((p) => p.id === ev.active.id) ?? null)} onDragEnd={aoSoltar} onDragCancel={() => { setArrastado(null); soltouEm.current = Date.now(); }}
      accessibility={{ announcements: avisos, screenReaderInstructions: { draggable: "Use o seletor de etapa do cartão para mudar o RFP de etapa pelo teclado." } }}>
      <div className="space-y-6">
        <div className="-mx-1 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-1 pb-3 sm:snap-none md:h-[calc(100dvh-17rem)] md:min-h-[420px]"
          tabIndex={0} role="region" aria-label="Quadro dos pedidos de RFP, role para o lado para ver todas as etapas">
          {ETAPAS_RFP_ABERTAS.map((e, i) => {
            const daEtapa = lista.filter((p) => p.etapa === e);
            return (
              <Zona key={e} id={e} ativo className="flex w-[280px] shrink-0 snap-start flex-col rounded-[22px] border border-transparent bg-foreground/[0.035] p-3 dark:bg-foreground/[0.05] md:max-h-full">
                <header className="mb-3 flex items-center justify-between gap-2 px-1">
                  <div className="flex min-w-0 items-center gap-1"><h3 className="text-sm font-semibold">{NOME_ETAPA_RFP[e]}</h3>
                    <BotaoI sobre={NOME_ETAPA_RFP[e]}><AjudaDaEtapa e={etapaDoGuia("rfp-quem-pede", e)!} seguinte={NOME_ETAPA_RFP[ETAPAS_RFP_ABERTAS[i + 1] ?? "contratado"]} para={linkDoGuia("rfp-quem-pede", e)} /></BotaoI></div>
                  <Pilula tom={daEtapa.length ? "menta" : "neutro"}>{daEtapa.length}</Pilula>
                </header>
                <div className="min-h-[48px] space-y-2 md:-mr-1 md:min-h-0 md:overflow-y-auto md:pr-1">
                  {daEtapa.length ? daEtapa.map(cartao) : <p className="px-1 pb-1 text-xs text-muted-foreground">Nenhum pedido.</p>}
                </div>
              </Zona>
            );
          })}
        </div>

        <section className="rounded-[14px] border bg-muted/40 p-3">
          <button type="button" onClick={() => setVerEncerrados((v) => !v)} aria-expanded={verEncerrados}
            className="flex w-full items-center justify-between gap-2 rounded-[8px] px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span>
              <span className="block text-sm font-semibold">Encerrados</span>
              <span className="block text-xs text-muted-foreground">
                {contratados.length} {contratados.length === 1 ? "contratado" : "contratados"} · {cancelados.length} {cancelados.length === 1 ? "cancelado" : "cancelados"}
              </span>
            </span>
            <ChevronDown className={cn("size-4 text-muted-foreground transition-transform motion-reduce:transition-none", verEncerrados && "rotate-180")} aria-hidden />
          </button>
          <div className={cn("mt-3 grid grid-cols-1 gap-3 md:grid-cols-2", !verEncerrados && "hidden")}>
            {(["contratado", "cancelado"] as const).map((e) => {
              const l = e === "contratado" ? contratados : cancelados;
              return (
                <Zona key={e} id={e} ativo className="rounded-[12px] border bg-card/60 p-2">
                  <h4 className="mb-2 px-1 text-xs font-semibold text-muted-foreground">{NOME_ETAPA_RFP[e]}</h4>
                  <div className="space-y-2">{l.length ? l.map(cartao) : <p className="px-1 pb-1 text-xs text-muted-foreground">Nenhum.</p>}</div>
                </Zona>
              );
            })}
          </div>
        </section>
      </div>
      <DragOverlay dropAnimation={null}>
        {arrastado ? <div className="w-[256px] rotate-2 cursor-grabbing shadow-2xl"><CartaoRfp p={arrastado} podeEditar={false} aoEscolher={() => undefined} /></div> : null}
      </DragOverlay>
      {troca.dialogo}
    </DndContext>
  );
}

function Zona({ id, ativo, className, children }: { id: string; ativo: boolean; className: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: !ativo });
  return <section ref={setNodeRef} className={cn(className, "transition-colors motion-reduce:transition-none", isOver && "border-primary/70 bg-primary/5")}>{children}</section>;
}

function Arrastavel({ id, ativo, children }: { id: string; ativo: boolean; children: ReactNode }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id, disabled: !ativo });
  return <div ref={setNodeRef} {...listeners} className={cn(ativo && "cursor-grab select-none", isDragging && "opacity-40")}>{children}</div>;
}

// Cartão do pedido: o cliente, o que ele pediu, quem acompanha, os fornecedores com a situação de cada um,
// os dias na etapa e a próxima tarefa (vermelha quando venceu)
// Grupos de WhatsApp do pedido: o do cliente primeiro, depois o de cada fornecedor
export function gruposDoPedido(p: PedidoRfp, mapa: Map<string, GrupoAtalho[]> | undefined): GrupoAtalho[] {
  if (!mapa) return [];
  const doCliente = (p.cliente_parceiro_id ? mapa.get(p.cliente_parceiro_id) ?? [] : []).map((g) => ({ ...g, rotulo: `Cliente: ${g.nome ?? "grupo"}` }));
  const dosFornecedores = p.participantes.flatMap((x) => (x.parceiro_id ? mapa.get(x.parceiro_id) ?? [] : [])
    .map((g) => ({ ...g, rotulo: `${x.nome}: ${g.nome ?? "grupo"}` })));
  const vistos = new Set<string>();
  return [...doCliente, ...dosFornecedores].filter((g) => (vistos.has(g.jid) ? false : (vistos.add(g.jid), true)));
}

export function CartaoRfp({ p, podeEditar, aoEscolher, aoAbrir, grupos = [] }: {
  p: PedidoRfp; podeEditar: boolean; aoEscolher: (e: EtapaRfp) => void; aoAbrir?: () => void; grupos?: GrupoAtalho[];
}) {
  const proxima = tarefasAbertasRfp(p)[0];
  const hoje = hojeISO();
  const vencida = !!proxima?.prazo && proxima.prazo < hoje;
  const dias = diasNaEtapaRfp(p);
  const cliente = nomeCliente(p);
  return (
    <article onClick={(e: MouseEvent) => { if (aoAbrir && !(e.target as HTMLElement).closest("a, button, [role='combobox'], [role='option'], [role='menu']")) aoAbrir(); }}
      className={cn("min-w-0 rounded-[12px] border bg-card p-3 shadow-[var(--sombra-cartao)] transition-colors motion-reduce:transition-none",
        aoAbrir && "cursor-pointer hover:border-primary/50")}>
      <div className="flex items-start gap-2.5">
        <AvatarEmpresa nome={cliente} caminho={p.cliente?.logo_caminho ?? null} tamanho="sm" />
        <div className="min-w-0">
          <Link to={linkRfp(p.id)} target="_blank" rel="noopener" draggable={false} aria-label={`${cliente}: abrir o RFP em outra aba`}
            className="flex items-center gap-1 font-semibold leading-snug hover:underline focus-visible:underline focus-visible:outline-none">
            <span className="min-w-0 truncate">{cliente}</span><ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
          <p className="truncate text-xs text-muted-foreground">{tituloPedido(p)}{p.consultor?.nome ? ` · ${p.consultor.nome.split(" ")[0]}` : ""}</p>
        </div>
      </div>
      {p.participantes.length > 0 ? (
        <ul className="mt-2.5 space-y-1" aria-label="Fornecedores">
          {p.participantes.map((x) => {
            const alerta = precisaPerguntar(x);
            return (
              <li key={x.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5">
                  <AvatarEmpresa nome={x.nome} caminho={logoParticipante(x)} tamanho="xs" />
                  <span className="min-w-0">
                    <span className="block truncate">{x.nome}</span>
                    <span className="block truncate text-[0.6875rem] text-muted-foreground">{situacaoDoFornecedor(x)}</span>
                    {alerta && <span className="block text-[0.6875rem] font-medium text-warning">Sem notícia há {diasSemNoticia(x.noticia_em)} dias</span>}
                  </span>
                </span>
                {!encerrado(x) || x.situacao === "escolhido" ? <TrilhaMini p={x} nome={x.nome} /> : null}
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-2 text-xs text-muted-foreground">Nenhum fornecedor ainda.</p>}
      {p.prazo_decisao && p.etapa !== "contratado" && p.etapa !== "cancelado" && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarClock className="size-3.5 shrink-0" aria-hidden />Decisão até {dataCurta(p.prazo_decisao)}</p>
      )}
      {p.etapa === "cancelado" && p.motivo_cancelamento && <p className="mt-2 text-xs text-muted-foreground">{p.motivo_cancelamento}</p>}
      {proxima && (
        <p className={cn("mt-2 flex items-start gap-1.5 text-xs", vencida ? "text-destructive" : "text-muted-foreground")}>
          {vencida ? <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> : <CalendarClock className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
          <span className="min-w-0 break-words">{proxima.prazo ? `${proxima.prazo === hoje ? "Hoje" : dataCurta(proxima.prazo)}${vencida ? " (venceu)" : ""}: ` : ""}{proxima.titulo}</span>
        </p>
      )}
      <p className="mt-2 text-[0.6875rem] text-muted-foreground">{dias === 0 ? "Entrou na etapa hoje" : `${dias} ${dias === 1 ? "dia" : "dias"} na etapa`}</p>
      {grupos.length > 0 && (
        <BotaoGrupo className="mt-3" grupos={grupos}
          rotulo={grupos[0].rotulo?.startsWith("Cliente:") ? "Grupo do cliente" : `Grupo de ${grupos[0].rotulo?.split(":")[0] ?? "fornecedor"}`} />
      )}
      {podeEditar && (
        <div className="mt-2" onPointerDown={(e) => e.stopPropagation()}>
          <SeletorEtapaRfp p={p} aoEscolher={aoEscolher} className="h-8 w-full text-xs" />
        </div>
      )}
    </article>
  );
}
