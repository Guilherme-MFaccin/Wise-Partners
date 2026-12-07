import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarClock, ChevronLeft, CircleAlert, ClipboardList, Loader2, MessageCircle, Plus, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { DetalheIndicacao } from "@/components/indicacoes/DetalheIndicacao";
import { FichaCliente } from "@/components/oportunidades/FichaCliente";
import { HistoricoOportunidade } from "@/components/oportunidades/Historico";
import { SeletorEtapaOportunidade, useTrocaDeEtapa } from "@/components/oportunidades/MudarEtapa";
import {
  diasNaEtapa, FUNIL_DO_SENTIDO, NOME_ETAPA, tarefasAbertas, useConcluirTarefa, useConversasDaOportunidade, useNovaTarefa, useOportunidade,
  type Oportunidade as TipoOportunidade,
} from "@/components/oportunidades/dados";
import { data as dataCurta, hojeISO, moeda, semTravessao } from "@/lib/formato";
import { ORIGENS_INDICACAO, rotulo } from "@/lib/rotulos";
import { cn } from "@/lib/utils";

// Uma oportunidade de venda (07/12/2026): o cartão do possível cliente, a etapa, as tarefas do closer, o histórico com
// os anexos e as conversas de WhatsApp ligadas. No funil dos parceiros, também o grupo onde a Wise acompanha a venda.
export default function Oportunidade() {
  const { id } = useParams();
  const { isInterno, isParcerias } = useAuth();
  const consulta = useOportunidade(id);
  const [dados, setDados] = useState(false);
  const troca = useTrocaDeEtapa();

  if (!isInterno) return <div><Cabecalho titulo="Oportunidade" /><Vazio titulo="Sem permissão">Só a equipe da Wise vê as oportunidades.</Vazio></div>;
  if (consulta.isLoading) return <Carregando texto="Carregando a oportunidade" />;
  if (consulta.error) return <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />;
  const o = consulta.data;
  if (!o) return <div><Cabecalho titulo="Oportunidade" /><Vazio titulo="Oportunidade não encontrada">Ela pode ter sido apagada. Volte ao funil para ver as outras.</Vazio></div>;

  const funil = FUNIL_DO_SENTIDO[o.sentido];
  const nomes = NOME_ETAPA[funil];
  const cliente = o.cliente?.razao_social ?? "Cliente";
  const dias = diasNaEtapa(o);
  const valor = Number(o.valor_total ?? o.valor_base) || 0;

  return (
    <div>
      <Link to={`/app/oportunidades/${funil}`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> {funil === "wise" ? "Para a Wise fechar" : "Para os parceiros"}
      </Link>
      <Cabecalho titulo={cliente}
        descricao={funil === "wise"
          ? `Em que pé está a venda da Wise para ${cliente}, e qual o próximo passo?`
          : `Como está a venda de ${o.parceiro?.nome_fantasia ?? "parceiro"} para ${cliente}, e o que a Wise precisa acompanhar?`}
        acoes={<Button variant="outline" onClick={() => setDados(true)}><ClipboardList /> Dados da indicação</Button>} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="order-2 min-w-0 space-y-5 lg:order-1">
          <FichaCliente id={o.id} podeEditar={isParcerias} />
          <HistoricoOportunidade id={o.id} podeEditar={isParcerias} />
        </div>

        <aside className="order-1 min-w-0 space-y-5 lg:order-2">
          <section className={cn(CLASSE_CARD, "space-y-4 p-4")} aria-label="Etapa da venda">
            <div className="flex flex-wrap gap-1.5">
              {funil === "wise" && <Pilula tom="menta" className="gap-1"><Sparkles className="size-3" aria-hidden />Possível cliente da Wise</Pilula>}
              <Pilula tom="neutro">{dias === 0 ? "Entrou na etapa hoje" : `${dias} ${dias === 1 ? "dia" : "dias"} na etapa`}</Pilula>
            </div>
            {isParcerias ? (
              <div className="space-y-1.5">
                <Label>Etapa</Label>
                <SeletorEtapaOportunidade o={o} aoEscolher={(e) => troca.escolher(o, e)} className="w-full" rotulo={`Etapa de ${cliente}`} />
              </div>
            ) : <p className="text-lg font-semibold">{nomes[o.etapa]}</p>}
            <dl className="space-y-2 text-sm">
              <Linha rotulo={funil === "wise" ? "Indicação de" : "Parceiro"}>
                <Link to={`/app/parceiros/${o.parceiro_id}`} className="font-medium hover:underline">{o.parceiro?.nome_fantasia ?? "Parceiro"}</Link>
              </Linha>
              <Linha rotulo={funil === "wise" ? "Closer" : "Acompanha"}>{o.responsavel?.nome ?? "Sem responsável"}</Linha>
              {o.cliente?.contato_nome && <Linha rotulo="Contato">{o.cliente.contato_nome}</Linha>}
              {o.data_reuniao && <Linha rotulo={funil === "wise" ? "Diagnóstico" : "Reunião"}>{dataCurta(o.data_reuniao)}</Linha>}
              {o.etapa === "nutricao" && o.nutricao_ate && <Linha rotulo="Retomar em">{dataCurta(o.nutricao_ate)}</Linha>}
              {valor > 0 && <Linha rotulo="Valor">{moeda(valor)}{o.prazo_meses ? ` em ${o.prazo_meses} meses` : ""}</Linha>}
              <Linha rotulo="Origem">{rotulo(ORIGENS_INDICACAO, o.origem)} · {dataCurta(o.data)}</Linha>
              {o.etapa === "perdida" && o.motivo_perda && <Linha rotulo="Motivo">{o.motivo_perda}</Linha>}
            </dl>
            {o.necessidade && <p className="rounded-[10px] bg-muted/60 p-3 text-sm">{o.necessidade}</p>}
          </section>

          <TarefasOportunidade o={o} podeEditar={isParcerias} />
          <ConversasOportunidade o={o} />
        </aside>
      </div>

      {troca.dialogo}
      <DetalheIndicacao id={dados ? o.id : null} onOpenChange={(a) => { if (!a) { setDados(false); consulta.refetch(); } }} />
    </div>
  );
}

function Linha({ rotulo: r, children }: { rotulo: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[7rem_1fr] gap-2"><dt className="text-muted-foreground">{r}</dt><dd className="min-w-0 break-words">{children}</dd></div>;
}

function TarefasOportunidade({ o, podeEditar }: { o: TipoOportunidade; podeEditar: boolean }) {
  const concluir = useConcluirTarefa();
  const nova = useNovaTarefa(o);
  const [criando, setCriando] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [prazo, setPrazo] = useState(hojeISO());
  const abertas = tarefasAbertas(o);
  const hoje = hojeISO();
  const encerrada = o.etapa === "fechada" || o.etapa === "perdida";
  return (
    <section className={cn(CLASSE_CARD, "p-4")} aria-labelledby="tarefas-titulo">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 id="tarefas-titulo" className="font-semibold">Próximos passos</h2>
        {podeEditar && !criando && <Button variant="ghost" size="sm" onClick={() => setCriando(true)}><Plus /> Tarefa</Button>}
      </header>
      {abertas.length ? (
        <ul className="space-y-2.5">
          {abertas.map((t) => {
            const vencida = !!t.prazo && t.prazo < hoje;
            return (
              <li key={t.id} className="flex items-start gap-2.5">
                {podeEditar && (
                  <Checkbox id={`t-${t.id}`} className="mt-0.5" disabled={concluir.isPending}
                    onCheckedChange={() => concluir.mutate(t.id, { onSuccess: () => toast.success("Tarefa concluída. O próximo passo já está na lista.") })}
                    aria-label={`Concluir: ${t.titulo}`} />
                )}
                <label htmlFor={`t-${t.id}`} className="min-w-0 flex-1 text-sm">
                  <span className="block leading-snug">{t.titulo}</span>
                  {t.prazo && (
                    <span className={cn("mt-0.5 flex items-center gap-1 text-xs", vencida ? "text-destructive" : "text-muted-foreground")}>
                      {vencida ? <CircleAlert className="size-3.5" aria-hidden /> : <CalendarClock className="size-3.5" aria-hidden />}
                      {t.prazo === hoje ? "Hoje" : dataCurta(t.prazo)}{vencida ? " (venceu)" : ""}
                    </span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{encerrada ? "Venda encerrada. Sem tarefas abertas." : "Nenhuma tarefa aberta. Crie uma ou mude a etapa."}</p>
      )}
      {criando && (
        <form className="mt-4 space-y-2 border-t pt-4" onSubmit={(e) => {
          e.preventDefault();
          nova.mutate({ titulo: semTravessao(titulo), prazo, responsavel_id: null }, { onSuccess: () => { setTitulo(""); setCriando(false); toast.success("Tarefa criada."); } });
        }}>
          <Label htmlFor="nova-tarefa">Nova tarefa</Label>
          <Input id="nova-tarefa" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={200} placeholder="Ex.: Mandar o estudo de caso de clínicas" autoFocus />
          <div className="flex gap-2">
            <Input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} aria-label="Prazo" className="flex-1" />
            <Button type="button" variant="outline" onClick={() => setCriando(false)}>Cancelar</Button>
            <Button type="submit" disabled={!titulo.trim() || nova.isPending}>{nova.isPending && <Loader2 className="animate-spin" />} Criar</Button>
          </div>
        </form>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Cada etapa cria a tarefa dela. Concluir a última tarefa sem mudar de etapa cria o follow-up em 2 dias úteis.
        <Link to="/app/tarefas" className="ml-1 font-medium text-foreground underline underline-offset-2">Ver todas as tarefas</Link>
      </p>
    </section>
  );
}

function ConversasOportunidade({ o }: { o: TipoOportunidade }) {
  const consulta = useConversasDaOportunidade(o);
  const lista = consulta.data ?? [];
  const doCliente = lista.filter((c) => c.indicacao_id === o.id);
  const doParceiro = lista.filter((c) => c.indicacao_id !== o.id);
  return (
    <section className={cn(CLASSE_CARD, "p-4")} aria-labelledby="conversas-titulo">
      <h2 id="conversas-titulo" className="mb-3 font-semibold">Conversas</h2>
      {consulta.isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p>
        : consulta.error ? <p role="alert" className="text-sm text-destructive">As conversas não carregaram agora.</p>
        : (
          <ul className="space-y-2">
            {doCliente.map((c) => (
              <li key={c.jid}>
                <Link to={`/app/conversas/clientes?g=${encodeURIComponent(c.jid)}`} className="pressionavel flex items-center gap-2 rounded-[10px] border p-2.5 text-sm hover:bg-muted/50">
                  {c.tipo === "grupo" ? <Users className="size-4 shrink-0 text-primary" aria-hidden /> : <MessageCircle className="size-4 shrink-0 text-primary" aria-hidden />}
                  <span className="min-w-0 flex-1 truncate">{c.nome ?? c.numero ?? "Conversa"}</span>
                  <span className="text-xs text-muted-foreground">Com o cliente</span>
                </Link>
              </li>
            ))}
            {doParceiro.map((c) => (
              <li key={c.jid}>
                <Link to={`/app/mensagens?g=${encodeURIComponent(c.jid)}`} className="pressionavel flex items-center gap-2 rounded-[10px] border p-2.5 text-sm hover:bg-muted/50">
                  <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{c.nome ?? "Grupo do parceiro"}</span>
                  <span className="text-xs text-muted-foreground">Grupo do parceiro</span>
                </Link>
              </li>
            ))}
            {!lista.length && (
              <li className="text-sm text-muted-foreground">
                Nenhuma conversa ligada. Em <Link to="/app/mensagens" className="font-medium text-foreground underline underline-offset-2">Mensagens</Link>,
                abra a conversa com o cliente e escolha <span className="font-medium text-foreground">Possível cliente da Wise</span>.
              </li>
            )}
          </ul>
        )}
    </section>
  );
}
