import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CalendarClock, ChevronLeft, CircleAlert, ClipboardList, ExternalLink, Loader2, MessageCircle, MessageCirclePlus, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Segmentado } from "@/components/comum/Visoes";
import { AbaDiagnostico } from "@/components/hub/consultoria/AbaDiagnostico";
import { AbaPlano } from "@/components/hub/consultoria/AbaPlano";
import { AbaCliente } from "@/components/hub/jornada/AbaCliente";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { DetalheIndicacao } from "@/components/indicacoes/DetalheIndicacao";
import { FichaCliente } from "@/components/oportunidades/FichaCliente";
import { HistoricoOportunidade } from "@/components/oportunidades/Historico";
import { SeletorEtapaOportunidade, useTrocaDeEtapa } from "@/components/oportunidades/MudarEtapa";
import { GrupoDoLeadDialog, linkConversa } from "@/components/mensagens/BotaoGrupo";
import {
  clienteEsperando, diasNaEtapa, FUNIL_DO_SENTIDO, gruposDoLead, NOME_ETAPA, tarefasAbertas, useConcluirTarefa, useConversasDaOportunidade,
  useNovaTarefa, useOportunidade, useSalvarDatas, type DatasLead, type Oportunidade as TipoOportunidade,
} from "@/components/oportunidades/dados";
import { data as dataCurta, hojeISO, moeda, semTravessao } from "@/lib/formato";
import { ORIGENS_INDICACAO, rotulo } from "@/lib/rotulos";
import { cn } from "@/lib/utils";

// Um lead (07/12/2026, Leads Wise desde 09/12/2026): o cartão do possível cliente, a etapa e as datas que movem as tarefas
// (diagnóstico, dados combinados, apresentação do plano), os próximos passos, o histórico com os anexos e o grupo de
// WhatsApp do cliente e do parceiro, para entrar e seguir a conversa.
// 11/12/2026 (Hub no portal): nos Leads Wise, as abas Diagnóstico (roteiro, Matriz 5x5, dados recebidos e transcrição) e
// Plano (geração pela IA, revisão, publicação e mensagens de acompanhamento). O endereço guarda a aba (?aba=plano).
// 13/12/2026: aba Cliente com a conta do cliente no portal e os dados pedidos
type AbaLead = "resumo" | "diagnostico" | "plano" | "cliente";
const ABAS_LEAD: { id: AbaLead; rotulo: string }[] = [
  { id: "resumo", rotulo: "Resumo" }, { id: "diagnostico", rotulo: "Diagnóstico" }, { id: "cliente", rotulo: "Cliente" }, { id: "plano", rotulo: "Plano" },
];

export default function Oportunidade() {
  const { id } = useParams();
  const { isInterno, isParcerias } = useAuth();
  const consulta = useOportunidade(id);
  const [dados, setDados] = useState(false);
  const troca = useTrocaDeEtapa();
  const [params, setParams] = useSearchParams();
  const [ligandoGrupo, setLigandoGrupo] = useState(false);
  // O time não lê a tabela de grupos (RLS só da Gestão): o banco diz se o lead tem grupo ligado
  const grupoTimeQ = useQuery({
    enabled: !!id && isInterno && !isParcerias,
    queryKey: ["grupo-do-lead", id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("grupo_do_lead" as any, { p_indicacao: id } as any);
      if (error) throw error;
      return (data ?? null) as { nome: string | null; convite: string | null } | null;
    },
  });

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
  const wise = funil === "wise";
  const pedida = params.get("aba") as AbaLead | null;
  const aba: AbaLead = wise && pedida && ABAS_LEAD.some((a) => a.id === pedida) ? pedida : "resumo";
  const irPara = (a: AbaLead) => setParams(a === "resumo" ? {} : { aba: a }, { replace: true });
  // A Gestão lê os grupos ligados direto; o resto do time pergunta ao banco. Se a consulta falhar, o grupo fica
  // "não sabido" (undefined) e o envio confere no banco.
  const grupoCliente = isParcerias ? gruposDoLead(o).find((g) => g.tipo === "grupo") ?? null
    : grupoTimeQ.isSuccess ? grupoTimeQ.data : undefined;

  return (
    <div>
      <Link to={`/app/oportunidades/${funil}`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> {funil === "wise" ? "Leads Wise" : "Oportunidades"}
      </Link>
      <Cabecalho titulo={cliente}
        descricao={funil === "wise"
          ? `Em que passo do diagnóstico está ${cliente}, e o que falta para virar cliente?`
          : `Como está a venda de ${o.parceiro?.nome_fantasia ?? "parceiro"} para ${cliente}, e o que a Wise precisa acompanhar?`}
        acoes={<Button variant="outline" onClick={() => setDados(true)}><ClipboardList /> Dados da indicação</Button>} />

      {wise && (
        <Segmentado<AbaLead> rotulo="Partes do lead" opcoes={ABAS_LEAD} valor={aba} onChange={irPara}
          className="-mt-3 mb-5 w-full sm:inline-flex sm:w-auto sm:[&>button]:min-w-[7.5rem]" />
      )}

      {aba === "diagnostico" && <AbaDiagnostico indicacaoId={o.id} dataReuniao={o.data_reuniao} grupo={grupoCliente} />}
      {aba === "cliente" && <AbaCliente indicacaoId={o.id} cliente={cliente} podeEditar={isInterno} />}
      {aba === "plano" && (
        <AbaPlano indicacaoId={o.id} cliente={cliente} grupo={grupoCliente} irParaDiagnostico={() => irPara("diagnostico")}
          aoLigarGrupo={isParcerias ? () => setLigandoGrupo(true) : undefined} />
      )}
      {isParcerias && ligandoGrupo && (
        <GrupoDoLeadDialog aberto onOpenChange={(v) => { if (!v) { setLigandoGrupo(false); consulta.refetch(); } }}
          lead={{ id: o.id, cliente: o.cliente, grupos: gruposDoLead(o) }} />
      )}

      {aba === "resumo" && (
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="order-2 min-w-0 space-y-5 lg:order-1">
          <FichaCliente id={o.id} podeEditar={isParcerias} />
          <HistoricoOportunidade id={o.id} podeEditar={isParcerias} />
        </div>

        <aside className="order-1 min-w-0 space-y-5 lg:order-2">
          <section className={cn(CLASSE_CARD, "space-y-4 p-4")} aria-label="Etapa da venda">
            <div className="flex flex-wrap gap-1.5">
              {clienteEsperando(o) && <Pilula tom="alerta" className="gap-1"><MessageCircle className="size-3" aria-hidden />Cliente esperando resposta</Pilula>}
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
              {!isParcerias && o.data_reuniao && <Linha rotulo={funil === "wise" ? "Diagnóstico" : "Reunião"}>{dataCurta(o.data_reuniao)}</Linha>}
              {!isParcerias && o.dados_ate && <Linha rotulo="Dados até">{dataCurta(o.dados_ate)}</Linha>}
              {!isParcerias && o.devolutiva_em && <Linha rotulo="Apresentação">{dataCurta(o.devolutiva_em)}</Linha>}
              {!isParcerias && o.etapa === "nutricao" && o.nutricao_ate && <Linha rotulo="Retomar em">{dataCurta(o.nutricao_ate)}</Linha>}
              {valor > 0 && <Linha rotulo="Valor">{moeda(valor)}{o.prazo_meses ? ` em ${o.prazo_meses} meses` : ""}</Linha>}
              <Linha rotulo="Origem">{rotulo(ORIGENS_INDICACAO, o.origem)} · {dataCurta(o.data)}</Linha>
              {o.etapa === "perdida" && o.motivo_perda && <Linha rotulo="Motivo">{o.motivo_perda}</Linha>}
            </dl>
            {o.necessidade && <p className="rounded-[10px] bg-muted/60 p-3 text-sm">{o.necessidade}</p>}
            {isParcerias && <DatasDoLead o={o} wise={funil === "wise"} />}
          </section>

          <ConversasOportunidade o={o} podeEditar={isParcerias && funil === "wise"} />
          <TarefasOportunidade o={o} podeEditar={isParcerias} />
        </aside>
      </div>
      )}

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
        Cada etapa cria as tarefas dela. Concluir a última sem mudar de etapa cria o follow-up, e mensagem nova do cliente no grupo cria a tarefa de responder.
        <Link to="/app/tarefas" className="ml-1 font-medium text-foreground underline underline-offset-2">Ver todas as tarefas</Link>
      </p>
    </section>
  );
}

// Datas que mudam as tarefas: o banco refaz as da etapa quando uma delas muda
function DatasDoLead({ o, wise }: { o: TipoOportunidade; wise: boolean }) {
  const salvar = useSalvarDatas(o.id);
  const campos: { chave: keyof DatasLead; rotulo: string; mostrar: boolean }[] = [
    { chave: "data_reuniao", rotulo: wise ? "Diagnóstico" : "Reunião", mostrar: o.etapa === "reuniao" || !!o.data_reuniao },
    { chave: "dados_ate", rotulo: "Dados até", mostrar: wise && (o.etapa === "dados" || !!o.dados_ate) },
    { chave: "devolutiva_em", rotulo: "Apresentação do plano", mostrar: wise && (o.etapa === "plano" || !!o.devolutiva_em) },
    { chave: "nutricao_ate", rotulo: "Retomar em", mostrar: o.etapa === "nutricao" },
  ];
  const visiveis = campos.filter((c) => c.mostrar);
  return (
    <>
    {wise && <MarcosDoCliente o={o} />}
    {visiveis.length > 0 && (
    <div className="grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-1">
      {visiveis.map((c) => {
        const atual = (o[c.chave] ?? "").slice(0, 10);
        return (
        <div key={c.chave} className="space-y-1.5">
          <Label htmlFor={`data-${c.chave}`}>{c.rotulo}</Label>
          <Input id={`data-${c.chave}`} type="date" key={`${c.chave}-${atual}`} defaultValue={atual} disabled={salvar.isPending}
            onBlur={(e) => {
              const v = e.target.value || null;
              if ((v ?? "") === atual) return;
              if (!v && c.chave !== "devolutiva_em") { e.target.value = atual; return; }
              salvar.mutate({ [c.chave]: v }, { onSuccess: () => toast.success(`${c.rotulo}: ${v ? dataCurta(v) : "a combinar"}. As tarefas foram refeitas.`) });
            }} />
        </div>
        );
      })}
    </div>
    )}
    </>
  );
}

// O que move o cliente entre as etapas que o parceiro vê. O resto o portal descobre sozinho: a reunião, o plano publicado e o uso
const MARCOS: { chave: "primeiro_contato_em" | "cliente_respondeu_em" | "dados_recebidos_em" | "diagnostico_enviado_em"; rotulo: string }[] = [
  { chave: "primeiro_contato_em", rotulo: "A Wise chamou o cliente" },
  { chave: "cliente_respondeu_em", rotulo: "O cliente respondeu" },
  { chave: "dados_recebidos_em", rotulo: "Informações chegaram no grupo" },
  { chave: "diagnostico_enviado_em", rotulo: "Diagnóstico enviado no grupo" },
];
function MarcosDoCliente({ o }: { o: TipoOportunidade }) {
  const salvar = useSalvarDatas(o.id);
  const gravar = (chave: (typeof MARCOS)[number]["chave"], dia: string | null) => salvar.mutate({ [chave]: dia && chave === "primeiro_contato_em" ? `${dia}T12:00:00-03:00` : dia });
  return (
    <fieldset className="border-t pt-4" disabled={salvar.isPending}>
      <legend className="sr-only">Etapa que o parceiro vê</legend>
      <p className="text-sm font-medium" aria-hidden>Etapa que o parceiro vê</p>
      <ul className="mt-1.5">
        {MARCOS.map((m) => {
          const dia = o[m.chave];
          return (
            <li key={m.chave}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <Checkbox checked={!!dia} onCheckedChange={(v) => gravar(m.chave, v ? hojeISO() : null)} />
                <span className="min-w-0 flex-1">{m.rotulo}</span>
                {dia && <span className="tabular-nums text-muted-foreground">{dataCurta(dia)}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

function ConversasOportunidade({ o, podeEditar }: { o: TipoOportunidade; podeEditar: boolean }) {
  const consulta = useConversasDaOportunidade(o);
  const [ligando, setLigando] = useState(false);
  const lista = consulta.data ?? [];
  const doCliente = lista.filter((c) => c.indicacao_id === o.id);
  const doParceiro = lista.filter((c) => c.indicacao_id !== o.id);
  const encerrada = o.etapa === "fechada" || o.etapa === "perdida";
  const item = (c: (typeof lista)[number], de: string, destaque: boolean) => (
    <li key={c.jid} className="flex items-stretch gap-1.5">
      <a href={linkConversa(c.jid)} target="_blank" rel="noreferrer"
        className="pressionavel flex min-w-0 flex-1 items-center gap-2 rounded-[10px] border p-2.5 text-sm hover:bg-muted/50">
        {c.tipo === "grupo" ? <Users className={cn("size-4 shrink-0", destaque ? "text-primary" : "text-muted-foreground")} aria-hidden />
          : <MessageCircle className={cn("size-4 shrink-0", destaque ? "text-primary" : "text-muted-foreground")} aria-hidden />}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{c.nome ?? c.numero ?? "Conversa"}</span>
          <span className="block text-xs text-muted-foreground">{de}. Abre em outra aba</span>
        </span>
      </a>
      {c.convite && (
        <Button asChild variant="outline" size="icon" className="h-auto w-11 shrink-0 rounded-[10px]">
          <a href={c.convite} target="_blank" rel="noreferrer" aria-label={`Abrir ${c.nome ?? "o grupo"} no WhatsApp`} title="Abrir no WhatsApp"><ExternalLink /></a>
        </Button>
      )}
    </li>
  );
  return (
    <section className={cn(CLASSE_CARD, "p-4")} aria-labelledby="conversas-titulo">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 id="conversas-titulo" className="font-semibold">Grupo de WhatsApp</h2>
        {podeEditar && doCliente.length > 0 && <Button variant="ghost" size="sm" onClick={() => setLigando(true)}>Trocar</Button>}
      </header>
      {consulta.isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p>
        : consulta.error ? <p role="alert" className="text-sm text-destructive">As conversas não carregaram agora.</p>
        : (
          <ul className="space-y-2">
            {doCliente.map((c) => item(c, c.tipo === "grupo" ? "Grupo com o cliente" : "Conversa com o cliente", true))}
            {!doCliente.length && (
              <li className="rounded-[10px] border border-dashed p-3 text-sm">
                <p className="text-muted-foreground">
                  {encerrada ? "Nenhuma conversa com o cliente ficou ligada." : "O cliente ainda não tem grupo ligado. Sem o grupo, a coleta de dados e as mensagens dele não viram tarefa."}
                </p>
                {podeEditar && !encerrada && (
                  <Button size="sm" className="mt-3 w-full" onClick={() => setLigando(true)}><MessageCirclePlus /> Ligar ou criar o grupo</Button>
                )}
              </li>
            )}
            {doParceiro.map((c) => item(c, `Grupo com ${o.parceiro?.nome_fantasia ?? "o parceiro"}`, false))}
          </ul>
        )}
      {podeEditar && ligando && (
        <GrupoDoLeadDialog aberto onOpenChange={(v) => { if (!v) setLigando(false); }}
          lead={{ id: o.id, cliente: o.cliente, grupos: gruposDoLead(o) }} />
      )}
    </section>
  );
}
