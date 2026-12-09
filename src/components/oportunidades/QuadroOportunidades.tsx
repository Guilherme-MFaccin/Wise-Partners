import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type Announcements, type DragEndEvent,
} from "@dnd-kit/core";
import { CalendarClock, CheckCircle2, ChevronDown, CircleAlert, MessageCircle, MessageCirclePlus } from "lucide-react";
import { Pilula } from "@/components/comum/Selos";
import { BotaoGrupo, GrupoDoLeadDialog, useGruposDasEmpresas, type GrupoAtalho } from "@/components/mensagens/BotaoGrupo";
import { Button } from "@/components/ui/button";
import { data as dataCurta, hojeISO, moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";
import {
  clienteEsperando, diasNaEtapa, ETAPAS_ABERTAS_DO_FUNIL, FUNIL_DO_SENTIDO, gruposDoLead, NOME_ETAPA, resumoFicha, tarefasAbertas,
  type Etapa, type Funil, type Oportunidade,
} from "./dados";
import { SeletorEtapaOportunidade, useTrocaDeEtapa } from "./MudarEtapa";

// Quadro de um funil de oportunidades: colunas das etapas em aberto (rolagem horizontal dentro do quadro), a nutrição
// em faixa própria e, recolhidas, as fechadas e perdidas. Cada cartão mostra o cliente, quem trouxe ou quem vai vender,
// há quantos dias está na etapa, a data que importa na etapa, a próxima tarefa (em vermelho quando venceu) e o atalho para
// o grupo de WhatsApp do cliente e do parceiro. Arrastar muda a etapa; quem usa teclado usa o seletor do cartão. O banco
// cria as tarefas da etapa nova.
export function QuadroOportunidades({ funil, oportunidades, podeEditar, antes }: {
  funil: Funil; oportunidades: Oportunidade[]; podeEditar: boolean;
  /** Coluna antes das etapas (no funil da Wise: cadastros pelo link que ainda não entraram) */
  antes?: ReactNode;
}) {
  const nomes = NOME_ETAPA[funil];
  const troca = useTrocaDeEtapa();
  const [movidos, setMovidos] = useState<Record<string, Etapa>>({});
  useEffect(() => setMovidos({}), [oportunidades]);
  const lista = useMemo(() => oportunidades.map((o) => (movidos[o.id] ? { ...o, etapa: movidos[o.id] } : o)), [oportunidades, movidos]);
  const [arrastado, setArrastado] = useState<Oportunidade | null>(null);
  const [verEncerradas, setVerEncerradas] = useState(false);
  const [grupoDe, setGrupoDe] = useState<Oportunidade | null>(null);
  const gruposEmpresas = useGruposDasEmpresas(useMemo(() => oportunidades.map((o) => o.parceiro_id), [oportunidades]), podeEditar);

  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  const nomeCliente = (id: string | number) => lista.find((o) => o.id === id)?.cliente?.razao_social ?? "Oportunidade";
  const nomeZona = (id: string) => nomes[id as Etapa] ?? id;

  function escolher(o: Oportunidade, etapa: Etapa) {
    troca.escolher(o, etapa);
  }
  function aoSoltar(ev: DragEndEvent) {
    setArrastado(null);
    const o = lista.find((x) => x.id === ev.active.id);
    if (!o || !ev.over) return;
    escolher(o, String(ev.over.id) as Etapa);
  }
  const avisos: Announcements = {
    onDragStart: ({ active }) => `${nomeCliente(active.id)} selecionada para mudar de etapa.`,
    onDragOver: ({ active, over }) => (over ? `${nomeCliente(active.id)} sobre ${nomeZona(String(over.id))}.` : `${nomeCliente(active.id)} fora das colunas.`),
    onDragEnd: ({ active, over }) => (over ? `${nomeCliente(active.id)} solta em ${nomeZona(String(over.id))}.` : `${nomeCliente(active.id)} não mudou de etapa.`),
    onDragCancel: ({ active }) => `${nomeCliente(active.id)} não mudou de etapa.`,
  };

  const nutricao = lista.filter((o) => o.etapa === "nutricao").sort((a, b) => (a.nutricao_ate ?? "9999").localeCompare(b.nutricao_ate ?? "9999"));
  const fechadas = lista.filter((o) => o.etapa === "fechada");
  const perdidas = lista.filter((o) => o.etapa === "perdida");
  const cartao = (o: Oportunidade) => (
    <Arrastavel key={o.id} id={o.id} ativo={podeEditar}>
      <CartaoOportunidade o={o} funil={funil} podeEditar={podeEditar} aoEscolher={(e) => escolher(o, e)}
        gruposParceiro={gruposEmpresas.data?.get(o.parceiro_id) ?? []} aoLigarGrupo={() => setGrupoDe(o)} />
    </Arrastavel>
  );

  return (
    <DndContext sensors={sensores} autoScroll={{ threshold: { x: 0.06, y: 0.12 }, acceleration: 5 }}
      onDragStart={(ev) => setArrastado(lista.find((o) => o.id === ev.active.id) ?? null)} onDragEnd={aoSoltar} onDragCancel={() => setArrastado(null)}
      accessibility={{ announcements: avisos, screenReaderInstructions: { draggable: "Use o seletor de etapa do cartão para mudar a oportunidade de etapa pelo teclado." } }}>
      <div className="space-y-6">
        <div className="-mx-1 flex snap-x snap-mandatory items-start gap-4 overflow-x-auto px-1 pb-3 sm:snap-none md:h-[calc(100dvh-17rem)] md:min-h-[420px]"
          tabIndex={0} role="region" aria-label="Quadro do funil de oportunidades, role para o lado para ver todas as etapas">
          {antes}
          {ETAPAS_ABERTAS_DO_FUNIL[funil].map((e) => {
            const daEtapa = lista.filter((o) => o.etapa === e);
            const soma = daEtapa.reduce((s, o) => s + (Number(o.valor_total ?? o.valor_base) || 0), 0);
            return (
              <Zona key={e} id={e} ativo={podeEditar} className="flex w-[280px] shrink-0 snap-start flex-col rounded-[14px] border bg-muted/40 p-3 md:max-h-full">
                <header className="mb-3 px-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{nomes[e]}</h3>
                    <Pilula tom={daEtapa.length ? "menta" : "neutro"}>{daEtapa.length}</Pilula>
                  </div>
                  {soma > 0 && <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{moeda(soma)}</p>}
                </header>
                <div className="min-h-[48px] space-y-2 md:-mr-1 md:min-h-0 md:overflow-y-auto md:pr-1">
                  {daEtapa.length ? daEtapa.map(cartao) : <p className="px-1 pb-1 text-xs text-muted-foreground">Nenhuma oportunidade.</p>}
                </div>
              </Zona>
            );
          })}
        </div>

        <Zona id="nutricao" ativo={podeEditar} className="rounded-[14px] border bg-muted/40 p-3">
          <header className="mb-3 flex items-center justify-between gap-2 px-1">
            <div>
              <h3 className="text-sm font-semibold">{nomes.nutricao}</h3>
              <p className="text-xs text-muted-foreground">Não é o momento. Cada uma tem a data do próximo contato e a tarefa nasce nesse dia.</p>
            </div>
            <Pilula tom={nutricao.length ? "info" : "neutro"}>{nutricao.length}</Pilula>
          </header>
          {nutricao.length ? <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">{nutricao.map(cartao)}</div>
            : <p className="px-1 pb-1 text-xs text-muted-foreground">Nenhuma oportunidade em nutrição.</p>}
        </Zona>

        <section className="rounded-[14px] border bg-muted/40 p-3">
          <button type="button" onClick={() => setVerEncerradas((v) => !v)} aria-expanded={verEncerradas}
            className="flex w-full items-center justify-between gap-2 rounded-[8px] px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span>
              <span className="block text-sm font-semibold">Encerradas</span>
              <span className="block text-xs text-muted-foreground">{fechadas.length} {fechadas.length === 1 ? "fechada" : "fechadas"} · {perdidas.length} {perdidas.length === 1 ? "perdida" : "perdidas"}</span>
            </span>
            <ChevronDown className={cn("size-4 text-muted-foreground transition-transform motion-reduce:transition-none", verEncerradas && "rotate-180")} aria-hidden />
          </button>
          <div className={cn("mt-3 grid grid-cols-1 gap-3 md:grid-cols-2", !verEncerradas && "hidden")}>
            {(["fechada", "perdida"] as const).map((e) => (
              <Zona key={e} id={e} ativo={podeEditar} className="rounded-[12px] border bg-card/60 p-2">
                <h4 className="mb-2 px-1 text-xs font-semibold text-muted-foreground">{nomes[e]}</h4>
                <div className="space-y-2">
                  {(e === "fechada" ? fechadas : perdidas).map(cartao)}
                  {!(e === "fechada" ? fechadas : perdidas).length && <p className="px-1 pb-1 text-xs text-muted-foreground">Nenhuma.</p>}
                </div>
              </Zona>
            ))}
          </div>
        </section>
      </div>

      <DragOverlay dropAnimation={null}>
        {arrastado ? (
          <div className="w-[256px] rotate-2 cursor-grabbing shadow-2xl">
            <CartaoOportunidade o={arrastado} funil={funil} podeEditar={false} aoEscolher={() => undefined} />
          </div>
        ) : null}
      </DragOverlay>
      {troca.dialogo}
      {grupoDe && (
        <GrupoDoLeadDialog aberto onOpenChange={(v) => { if (!v) setGrupoDe(null); }}
          lead={{ id: grupoDe.id, cliente: grupoDe.cliente, grupos: gruposDoLead(grupoDe) }} />
      )}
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

export function CartaoOportunidade({ o, funil, podeEditar, aoEscolher, gruposParceiro = [], aoLigarGrupo }: {
  o: Oportunidade; funil: Funil; podeEditar: boolean; aoEscolher: (e: Etapa) => void;
  gruposParceiro?: GrupoAtalho[]; aoLigarGrupo?: () => void;
}) {
  const proxima = tarefasAbertas(o)[0];
  const hoje = hojeISO();
  const vencida = !!proxima?.prazo && proxima.prazo < hoje;
  const paraHoje = proxima?.prazo === hoje;
  const dias = diasNaEtapa(o);
  const temFicha = !!resumoFicha(o);
  const valor = Number(o.valor_total ?? o.valor_base) || 0;
  const doCliente = gruposDoLead(o).map((g) => ({ ...g, rotulo: `Cliente: ${g.nome ?? "conversa"}` }));
  const doParceiro = gruposParceiro.map((g) => ({ ...g, rotulo: `Parceiro: ${g.nome ?? "grupo"}` }));
  const esperando = clienteEsperando(o);
  // O grupo com o cliente nasce depois do diagnóstico (casos Odonto e Império): antes disso o cartão não pede o grupo
  const aberta = !["em_contato", "nova", "fechada", "perdida"].includes(o.etapa);
  const dataEtapa = etapaComData(o);
  return (
    <article className="min-w-0 rounded-[12px] border bg-card p-3 shadow-[var(--sombra-cartao)]">
      <Link to={`/app/oportunidades/o/${o.id}`} draggable={false}
        className="block font-semibold leading-snug hover:underline focus-visible:underline focus-visible:outline-none">
        {o.cliente?.razao_social ?? "Cliente sem nome"}
      </Link>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">
        {funil === "wise" ? `Indicação de ${o.parceiro?.nome_fantasia ?? "parceiro"}` : `Com ${o.parceiro?.nome_fantasia ?? "parceiro"}`}
        {o.responsavel?.nome ? ` · ${o.responsavel.nome.split(" ")[0]}` : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {esperando && <Pilula tom="alerta" className="gap-1"><MessageCircle className="size-3" aria-hidden />Cliente esperando resposta</Pilula>}
        {temFicha && <Pilula tom="info">Ficha preenchida</Pilula>}
        {!!o.atualizacao_pendente && <Pilula tom="alerta">Parceiro atualizou</Pilula>}
        {valor > 0 && <Pilula tom="neutro">{moeda(valor)}</Pilula>}
      </div>
      {dataEtapa && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium"><CalendarClock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />{dataEtapa}</p>
      )}
      {o.etapa === "perdida" && o.motivo_perda && <p className="mt-2 text-xs text-muted-foreground">{o.motivo_perda}</p>}
      {proxima ? (
        <p className={cn("mt-2 flex items-start gap-1.5 text-xs", vencida ? "text-destructive" : paraHoje ? "text-foreground" : "text-muted-foreground")}>
          {vencida ? <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> : <CalendarClock className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
          <span className="min-w-0 break-words">
            {proxima.prazo ? `${paraHoje ? "Hoje" : dataCurta(proxima.prazo)}${vencida ? " (venceu)" : ""}: ` : ""}{proxima.titulo}
          </span>
        </p>
      ) : o.etapa !== "fechada" && o.etapa !== "perdida" ? (
        <p className="mt-2 text-xs text-muted-foreground">Sem tarefa aberta.</p>
      ) : o.etapa === "fechada" ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><CheckCircle2 className="size-3.5" aria-hidden />Fechada</p>
      ) : null}
      <p className="mt-2 text-[0.6875rem] text-muted-foreground">{dias === 0 ? "Entrou na etapa hoje" : `${dias} ${dias === 1 ? "dia" : "dias"} na etapa`}</p>
      {podeEditar && (doCliente.length > 0 || doParceiro.length > 0 || (funil === "wise" && aberta && aoLigarGrupo)) && (
        <div className="mt-3 space-y-1.5">
          {doCliente.length > 0 ? (
            <BotaoGrupo grupos={[...doCliente, ...doParceiro]} rotulo="Grupo do cliente"
              extras={funil === "wise" && aoLigarGrupo ? [{ rotulo: "Ligar ou trocar o grupo do cliente", aoEscolher: aoLigarGrupo }] : undefined} />
          ) : (
            <>
              {funil === "wise" && aberta && aoLigarGrupo && (
                <Button type="button" size="sm" variant="outline" onPointerDown={(e) => e.stopPropagation()} onClick={aoLigarGrupo}
                  className="h-8 w-full justify-start gap-1.5 border-dashed px-2.5 text-xs text-muted-foreground">
                  <MessageCirclePlus className="size-3.5" aria-hidden /> Ligar o grupo do cliente
                </Button>
              )}
              {doParceiro.length > 0 && <BotaoGrupo grupos={doParceiro} rotulo="Grupo do parceiro" />}
            </>
          )}
        </div>
      )}
      {podeEditar && (
        <div className="mt-2" onPointerDown={(e) => e.stopPropagation()}>
          <SeletorEtapaOportunidade o={o} aoEscolher={aoEscolher} className="h-8 w-full text-xs" />
        </div>
      )}
    </article>
  );
}

export const nomeFunil = (o: Oportunidade) => FUNIL_DO_SENTIDO[o.sentido];

// A data que importa em cada etapa, para o cartão
function etapaComData(o: Oportunidade): string | null {
  const hoje = hojeISO();
  const quando = (d: string) => (d === hoje ? "hoje" : dataCurta(d));
  switch (o.etapa) {
    case "reuniao": return o.data_reuniao ? `${o.data_reuniao < hoje ? "Diagnóstico foi" : "Diagnóstico"} ${quando(o.data_reuniao)}` : null;
    case "dados": return o.dados_ate ? `Dados até ${quando(o.dados_ate)}` : null;
    case "plano": return o.devolutiva_em ? `Apresentação ${quando(o.devolutiva_em)}` : "Apresentação a combinar";
    case "nutricao": return o.nutricao_ate ? `Retomar em ${quando(o.nutricao_ate)}` : null;
    default: return null;
  }
}
