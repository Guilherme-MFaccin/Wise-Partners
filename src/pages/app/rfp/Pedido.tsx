import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarClock, ChevronDown, ChevronLeft, Eye, EyeOff, Loader2, MessageCircleQuestion, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Folha } from "@/components/kit/Folha";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { gruposDoPedido, SeletorEtapaRfp, useTrocaEtapaRfp } from "@/components/rfp/QuadroRfp";
import { BotaoGrupo, useGruposDasEmpresas } from "@/components/mensagens/BotaoGrupo";
import {
  AJUDA_ETAPA_RFP, diasNaEtapaRfp, NOME_ETAPA_RFP, nomeCliente, tarefasAbertasRfp, tituloPedido,
  useEmpresasGrupo, useEmpresasParaRfp, useHistoricoRfp, useNovoRegistroRfp, usePedidoRfp, useRemoverParticipante, useSalvarParticipante,
  recebeRfp, usePodeGerirRfp, useSalvarPedido, useTimeRfp, useVeRfp, type HistoricoRfp, type ParticipanteRfp, type PedidoRfp, type Requisito, logoParticipante,
} from "@/components/rfp/funil";
import { PerguntarAoCliente, RegistrarAndamento, situacaoDoFornecedor, TrilhaMarcos, UltimaNoticia } from "@/components/rfp/Trilha";
import { encerrado, precisaPerguntar, tomSituacao } from "@/components/rfp/trilha";
import { data as dataCurta, dataHora, hojeISO, semTravessao } from "@/lib/formato";
import { toastErro } from "@/lib/erros";
import { cn } from "@/lib/utils";

// Um pedido de RFP (09/12/2026): a trilha de cada fornecedor (cada um no próprio ritmo), o que o cliente precisa, a etapa,
// as tarefas do consultor e o histórico. O consultor sabe do andamento perguntando ao cliente: Perguntar ao cliente monta a
// mensagem e Registrar o que o cliente contou grava o marco de cada fornecedor com a data em que aconteceu.
// O que tem o olho aberto o cliente também vê no portal; a nota interna fica só com a Wise. Abre também em outra aba, pelo quadro.
export default function PedidoRfpPagina() {
  const { id } = useParams();
  const { isParcerias, cuidaDaRotina } = useAuth();
  const ve = useVeRfp();
  const podeGerirRfp = usePodeGerirRfp();
  const consulta = usePedidoRfp(id);
  const troca = useTrocaEtapaRfp();
  const [editar, setEditar] = useState(false);
  const [participante, setParticipante] = useState<ParticipanteRfp | "novo" | null>(null);
  const [andamento, setAndamento] = useState<ParticipanteRfp[] | null>(null);
  const [perguntar, setPerguntar] = useState(false);
  const pedido = consulta.data;
  const gruposEmpresas = useGruposDasEmpresas(pedido ? [pedido.cliente_parceiro_id, ...pedido.participantes.map((x) => x.parceiro_id)] : [], cuidaDaRotina);

  if (!ve) return <div><Cabecalho titulo="RFP" /><Vazio titulo="Sem permissão">Só a Gestão e os consultores da Wise veem os pedidos de RFP.</Vazio></div>;
  if (consulta.isLoading) return <Carregando texto="Carregando o RFP" />;
  if (consulta.error) return <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />;
  const p = consulta.data;
  if (!p) return <div><Cabecalho titulo="RFP" /><Vazio titulo="RFP não encontrado">Ele pode ter sido apagado. Volte ao quadro para ver os outros.</Vazio></div>;

  const cliente = nomeCliente(p);
  const dias = diasNaEtapaRfp(p);
  const tarefas = tarefasAbertasRfp(p);
  const hoje = hojeISO();
  // A Gestão e o consultor do pedido mudam etapa, fornecedores e histórico; o restante do time acompanha
  const pode = podeGerirRfp(p);
  const ativos = p.participantes.filter((x) => !encerrado(x));
  const semNoticia = ativos.filter((x) => precisaPerguntar(x));

  return (
    <div>
      <Link to="/app/rfp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> RFP
      </Link>
      <Cabecalho titulo={cliente}
        descricao={`Em que etapa está o RFP de ${cliente}, como está cada fornecedor e qual o próximo passo?`}
        acoes={pode ? (
          <div className="flex flex-wrap gap-2">
            {ativos.length > 0 && <Button onClick={() => setPerguntar(true)}><MessageCircleQuestion /> Perguntar ao cliente</Button>}
            {ativos.length > 0 && <Button variant="outline" onClick={() => setAndamento(ativos)}><NotebookPen /> Registrar o que o cliente contou</Button>}
            <Button variant="ghost" onClick={() => setEditar(true)}><Pencil /> Editar o pedido</Button>
          </div>
        ) : <Pilula tom="neutro">Só acompanhar</Pilula>} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <section className={cn(CLASSE_CARD, "p-4 sm:p-5")} aria-labelledby="rfp-fornecedores">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="rfp-fornecedores" className="text-base font-semibold">Trilha de cada fornecedor</h2>
                <p className="text-xs text-muted-foreground">Cada um anda no próprio ritmo. O cliente vê todos; cada fornecedor vê só a própria trilha.</p>
              </div>
              {pode && <Button size="sm" variant="outline" onClick={() => setParticipante("novo")}><Plus /> Incluir fornecedor</Button>}
            </div>
            {semNoticia.length > 0 && (
              <p className="mt-3 rounded-[10px] bg-warning/10 px-3 py-2 text-sm text-warning">
                {semNoticia.length === 1 ? `Sem notícia de ${semNoticia[0].nome} há mais de uma semana.` : `Sem notícia de ${semNoticia.length} fornecedores há mais de uma semana.`}
                {pode ? " Vale perguntar ao cliente." : ""}
              </p>
            )}
            {p.participantes.length ? (
              <ul className="mt-4 space-y-3">
                {p.participantes.map((x) => (
                  <CartaoFornecedor key={x.id} x={x} pode={pode} verFicha={!!x.parceiro_id && isParcerias}
                    aoRegistrar={() => setAndamento([x])} aoEditar={() => setParticipante(x)} />
                ))}
              </ul>
            ) : <p className="mt-4 text-sm text-muted-foreground">Nenhum fornecedor no pedido. Inclua os parceiros Premium ou Elite e os produtos do grupo que vão concorrer.</p>}
          </section>

          <section className={cn(CLASSE_CARD, "p-4 sm:p-5")} aria-labelledby="rfp-necessidade">
            <h2 id="rfp-necessidade" className="text-base font-semibold">{tituloPedido(p)}</h2>
            <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{p.necessidade}</p>
            <h3 className="mt-5 text-sm font-semibold">O que o sistema precisa resolver</h3>
            {p.requisitos.length ? (
              <ol className="mt-2 space-y-2.5">
                {p.requisitos.map((r, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">{i + 1}</span>
                    <span className="min-w-0"><span className="font-medium">{r.titulo}</span>{r.texto && <span className="block text-muted-foreground">{r.texto}</span>}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-2 text-sm text-muted-foreground">Nenhum requisito ainda. Em Editar o pedido, anote o que o cliente precisa que o sistema resolva.</p>}
          </section>

          <HistoricoPedido p={p} pode={pode} />
        </div>

        <aside className="min-w-0 space-y-5">
          <section className={cn(CLASSE_CARD, "space-y-4 p-4")} aria-label="Etapa do RFP">
            <Pilula tom="neutro">{dias === 0 ? "Entrou na etapa hoje" : `${dias} ${dias === 1 ? "dia" : "dias"} na etapa`}</Pilula>
            <div className="space-y-1.5">
              {pode ? <Label>Etapa</Label> : <p className="text-sm font-medium">Etapa</p>}
              {pode ? <SeletorEtapaRfp p={p} aoEscolher={(e) => troca.escolher(p, e)} className="w-full" />
                : <p className="text-base font-semibold">{NOME_ETAPA_RFP[p.etapa]}</p>}
              <p className="text-xs text-muted-foreground">{AJUDA_ETAPA_RFP[p.etapa]}</p>
            </div>
            {p.etapa === "cancelado" && p.motivo_cancelamento && <p className="text-sm text-muted-foreground">{p.motivo_cancelamento}</p>}
            <dl className="space-y-2 text-sm">
              <Linha rotulo="Cliente">
                {p.cliente_parceiro_id && isParcerias
                  ? <Link to={`/app/parceiros/${p.cliente_parceiro_id}`} className="font-medium hover:underline">{cliente}</Link>
                  : <span className="font-medium">{cliente}</span>}
              </Linha>
              <Linha rotulo="Acesso do cliente">{p.cliente_parceiro_id ? "Acompanha no portal" : "Sem cadastro no portal"}</Linha>
              <Linha rotulo="Consultor">{p.consultor?.nome ?? "Sem consultor"}</Linha>
              <Linha rotulo="Decisão até">{p.prazo_decisao ? dataCurta(p.prazo_decisao) : "Sem data"}</Linha>
              {p.investimento && <Linha rotulo="Investimento">{p.investimento}</Linha>}
              {p.origem_detalhe && <Linha rotulo="Como chegou">{p.origem_detalhe}</Linha>}
            </dl>
          </section>
          {cuidaDaRotina && (
            <section className={cn(CLASSE_CARD, "p-4")} aria-labelledby="rfp-grupos">
              <h2 id="rfp-grupos" className="text-sm font-semibold">Grupos de WhatsApp</h2>
              {gruposEmpresas.isLoading ? <p className="mt-2 text-sm text-muted-foreground">Carregando...</p>
                : gruposEmpresas.error ? <p role="alert" className="mt-2 text-sm text-destructive">Os grupos não carregaram agora.</p>
                : gruposDoPedido(p, gruposEmpresas.data).length ? (
                  <ul className="mt-2 space-y-2">
                    {gruposDoPedido(p, gruposEmpresas.data).map((g) => <li key={g.jid}><BotaoGrupo grupos={[g]} rotulo={g.rotulo ?? g.nome ?? "Grupo"} /></li>)}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Nem o cliente nem os fornecedores têm grupo ligado à ficha. Em <Link to="/app/mensagens" className="font-medium text-foreground underline underline-offset-2">Mensagens</Link>, ligue o grupo à empresa.
                  </p>
                )}
            </section>
          )}
          <section className={cn(CLASSE_CARD, "p-4")} aria-labelledby="rfp-tarefas">
            <h2 id="rfp-tarefas" className="text-sm font-semibold">Próximo passo</h2>
            {tarefas.length ? (
              <ul className="mt-2 space-y-2">
                {tarefas.map((t) => {
                  const vencida = !!t.prazo && t.prazo < hoje;
                  return (
                    <li key={t.id} className="text-sm">
                      <Link to={`/app/tarefas?tarefa=${t.id}`} className="font-medium hover:underline">{t.titulo}</Link>
                      {t.prazo && (
                        <span className={cn("mt-0.5 flex items-center gap-1 text-xs", vencida ? "text-destructive" : "text-muted-foreground")}>
                          <CalendarClock className="size-3.5" aria-hidden />{t.prazo === hoje ? "Hoje" : dataCurta(t.prazo)}{vencida ? " (venceu)" : ""}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-2 text-sm text-muted-foreground">Sem tarefa aberta. Mudar a etapa cria a próxima.</p>}
          </section>
        </aside>
      </div>

      {troca.dialogo}
      <EditarPedido p={p} aberto={editar} onOpenChange={setEditar} />
      <DialogoParticipante p={p} alvo={participante} onClose={() => setParticipante(null)} />
      <RegistrarAndamento p={p} alvo={andamento} onClose={() => setAndamento(null)} />
      <PerguntarAoCliente p={p} aberto={perguntar} onOpenChange={setPerguntar} aoRegistrar={() => setAndamento(ativos)} />
    </div>
  );
}

// Um fornecedor: a trilha com a data de cada marco, a proposta, a nota interna e a linha do tempo só dele
function CartaoFornecedor({ x, pode, verFicha, aoRegistrar, aoEditar }: {
  x: ParticipanteRfp; pode: boolean; verFicha: boolean; aoRegistrar: () => void; aoEditar: () => void;
}) {
  const [linha, setLinha] = useState(false);
  const historico = useHistoricoRfp(x.pedido_id);
  const meus = (historico.data ?? []).filter((h) => h.participante_id === x.id);
  return (
    <li className="rounded-[12px] border p-3 sm:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <AvatarEmpresa nome={x.nome} caminho={logoParticipante(x)} tamanho="sm" />
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{x.nome}</p>
            <p className="truncate text-xs text-muted-foreground">
              {x.empresa_grupo ? `Produto do ${x.empresa_grupo.nome}`
                : x.parceiro?.nome_fantasia && x.parceiro.nome_fantasia !== x.nome ? x.parceiro.nome_fantasia : "Empresa da Comunidade"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 sm:flex-col sm:items-end">
          <Pilula tom={tomSituacao(x)}>{situacaoDoFornecedor(x)}</Pilula>
          <UltimaNoticia p={x} />
        </div>
      </div>
      <TrilhaMarcos p={x} nome={x.nome} className="mt-4" />
      {x.solucao && <p className="mt-4 text-sm text-muted-foreground">{x.solucao}</p>}
      {x.proposta_valor && <p className="mt-2 text-sm"><span className="text-muted-foreground">Proposta: </span><span className="font-medium">{x.proposta_valor}</span></p>}
      {x.proposta_resumo && <p className="mt-1 whitespace-pre-line text-sm">{x.proposta_resumo}</p>}
      {x.demonstracao_em && <p className="mt-1 text-sm"><span className="text-muted-foreground">Demonstração: </span>{dataHora(x.demonstracao_em)}</p>}
      {x.nota_interna && (
        <p className="mt-2 flex items-start gap-1.5 rounded-[8px] bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">
          <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-label="Só a Wise vê" />{x.nota_interna}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {pode && <Button size="sm" onClick={aoRegistrar}><NotebookPen /> Registrar andamento</Button>}
        {pode && <Button size="sm" variant="outline" onClick={aoEditar}><Pencil /> Dados</Button>}
        {verFicha && <Button size="sm" variant="ghost" asChild><Link to={`/app/parceiros/${x.parceiro_id}`}>Ver a ficha</Link></Button>}
        <Button size="sm" variant="ghost" aria-expanded={linha} aria-controls={`linha-${x.id}`} onClick={() => setLinha((v) => !v)}>
          <ChevronDown className={cn("transition-transform motion-reduce:transition-none", linha && "rotate-180")} />
          Linha do tempo{meus.length ? ` (${meus.length})` : ""}
        </Button>
      </div>
      {linha && (
        <div id={`linha-${x.id}`} className="mt-3">
          {historico.isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p>
            : historico.error ? <p role="alert" className="text-sm text-destructive">A linha do tempo não carregou. <button type="button" className="underline" onClick={() => historico.refetch()}>Tentar de novo</button></p>
            : !meus.length ? <p className="text-sm text-muted-foreground">Nada registrado sobre {x.nome} ainda.</p>
            : <LinhaDoTempo lista={meus} />}
        </div>
      )}
    </li>
  );
}

function LinhaDoTempo({ lista }: { lista: HistoricoRfp[] }) {
  return (
    <ol className="space-y-3 border-l pl-4">
      {lista.map((h) => (
        <li key={h.id} className="relative">
          <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-background bg-muted-foreground/60" aria-hidden />
          <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
            {h.titulo}
            {h.visivel_cliente
              ? <Eye className="size-3.5 text-muted-foreground" aria-label="O cliente vê" />
              : <EyeOff className="size-3.5 text-muted-foreground" aria-label="Só a Wise vê" />}
          </p>
          {h.texto && <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{h.texto}</p>}
          <p className="mt-0.5 text-xs text-muted-foreground">{dataCurta(h.data)}{h.autor?.nome ? ` · ${h.autor.nome}` : ""}</p>
        </li>
      ))}
    </ol>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{rotulo}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  );
}

// Dados do pedido: título, necessidade, requisitos em ordem, consultor, prazo, investimento e origem
function EditarPedido({ p, aberto, onOpenChange }: { p: PedidoRfp; aberto: boolean; onOpenChange: (v: boolean) => void }) {
  const salvar = useSalvarPedido();
  const time = useTimeRfp();
  // Só a Gestão passa o pedido para outro consultor
  const { isParcerias } = useAuth();
  const [f, setF] = useState({ titulo: "", necessidade: "", consultor_id: "", prazo_decisao: "", investimento: "", origem_detalhe: "" });
  const [reqs, setReqs] = useState<Requisito[]>([]);
  useEffect(() => {
    if (!aberto) return;
    setF({ titulo: p.titulo ?? "", necessidade: p.necessidade, consultor_id: p.consultor_id, prazo_decisao: p.prazo_decisao ?? "",
           investimento: p.investimento ?? "", origem_detalhe: p.origem_detalhe ?? "" });
    setReqs(p.requisitos.length ? p.requisitos : [{ titulo: "", texto: "" }]);
  }, [aberto, p]);
  const muda = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const mudaReq = (i: number, k: keyof Requisito, v: string) => setReqs((l) => l.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const valido = f.necessidade.trim().length >= 5 && !!f.consultor_id;

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar o pedido</DialogTitle>
          <DialogDescription>O cliente vê o título, a necessidade, os requisitos, o investimento e a data da decisão.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="ep-titulo">Título</Label><Input id="ep-titulo" value={f.titulo} onChange={muda("titulo")} maxLength={160} /></div>
          <div className="space-y-1.5"><Label htmlFor="ep-nec">O que o cliente precisa</Label><Textarea id="ep-nec" value={f.necessidade} onChange={muda("necessidade")} rows={3} maxLength={4000} /></div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">O que o sistema precisa resolver</legend>
            {reqs.map((r, i) => (
              <div key={i} className="flex gap-2 rounded-[10px] border p-2">
                <span className="mt-2 w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Input aria-label={`Requisito ${i + 1}`} value={r.titulo} onChange={(e) => mudaReq(i, "titulo", e.target.value)} placeholder="Ex.: Um lugar só" maxLength={160} />
                  <Textarea aria-label={`Detalhe do requisito ${i + 1}`} value={r.texto ?? ""} onChange={(e) => mudaReq(i, "texto", e.target.value)} rows={2} maxLength={1000}
                    placeholder="Ex.: contatos, orçamentos, vendas e motivos de perda das duas vendedoras no mesmo sistema" />
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label={`Tirar o requisito ${i + 1}`} onClick={() => setReqs((l) => l.filter((_, j) => j !== i))}><Trash2 /></Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={() => setReqs((l) => [...l, { titulo: "", texto: "" }])}><Plus /> Requisito</Button>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ep-consultor">Consultor</Label>
              <Select value={f.consultor_id} disabled={!isParcerias} onValueChange={(v) => setF((x) => ({ ...x, consultor_id: v }))}>
                <SelectTrigger id="ep-consultor"><SelectValue placeholder="Quem acompanha" /></SelectTrigger>
                <SelectContent>{(time.data ?? []).filter((t) => t.papel !== "comercial").map((t) => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="ep-prazo">Decisão até</Label><Input id="ep-prazo" type="date" value={f.prazo_decisao} onChange={muda("prazo_decisao")} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="ep-inv">Investimento previsto</Label><Input id="ep-inv" value={f.investimento} onChange={muda("investimento")} maxLength={500} /></div>
          <div className="space-y-1.5"><Label htmlFor="ep-origem">Como o pedido chegou</Label><Input id="ep-origem" value={f.origem_detalhe} onChange={muda("origem_detalhe")} maxLength={500} /></div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!valido || salvar.isPending} onClick={() => salvar.mutate({
            id: p.id, titulo: semTravessao(f.titulo.trim()) || null, necessidade: semTravessao(f.necessidade.trim()), consultor_id: f.consultor_id,
            prazo_decisao: f.prazo_decisao || null, investimento: semTravessao(f.investimento.trim()) || null, origem_detalhe: semTravessao(f.origem_detalhe.trim()) || null,
            requisitos: reqs.filter((r) => r.titulo.trim()).map((r) => ({ titulo: semTravessao(r.titulo.trim()), texto: semTravessao((r.texto ?? "").trim()) || null })),
          }, { onSuccess: () => { toast.success("Pedido salvo."); onOpenChange(false); }, onError: toastErro })}>
            {salvar.isPending && <Loader2 className="animate-spin" />} Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Incluir um fornecedor (parceiro da comunidade ou produto de uma empresa do grupo) ou atualizar a situação de um
function DialogoParticipante({ p, alvo, onClose }: { p: PedidoRfp; alvo: ParticipanteRfp | "novo" | null; onClose: () => void }) {
  const salvar = useSalvarParticipante();
  const remover = useRemoverParticipante();
  const empresas = useEmpresasParaRfp();
  const grupo = useEmpresasGrupo();
  const novo = alvo === "novo";
  const [origem, setOrigem] = useState<"parceiro" | "grupo">("parceiro");
  const [f, setF] = useState({ ref: "", nome: "", solucao: "", proposta_valor: "", proposta_resumo: "", nota_interna: "", convite_em: hojeISO() });
  useEffect(() => {
    if (!alvo) return;
    setOrigem("parceiro");
    if (alvo === "novo") setF({ ref: "", nome: "", solucao: "", proposta_valor: "", proposta_resumo: "", nota_interna: "", convite_em: hojeISO() });
    else setF({ ref: "", nome: alvo.nome, solucao: alvo.solucao ?? "", proposta_valor: alvo.proposta_valor ?? "",
                proposta_resumo: alvo.proposta_resumo ?? "", nota_interna: alvo.nota_interna ?? "", convite_em: alvo.convite_em });
  }, [alvo]);
  if (!alvo) return null;
  const ja = new Set(p.participantes.map((x) => x.parceiro_id ?? x.empresa_grupo_id));
  const opcoes = origem === "parceiro"
    ? (empresas.data ?? []).filter((e) => e.tipo_parceria !== "cliente" && e.id !== p.cliente_parceiro_id && !ja.has(e.id)).map((e) => ({ id: e.id, nome: e.nome_fantasia, pode: recebeRfp(e) }))
      // Quem pode vem primeiro; o resto fica à vista, apagado, para ninguém procurar à toa
      .sort((a, b) => Number(b.pode) - Number(a.pode))
    : (grupo.data ?? []).filter((g) => !ja.has(g.id)).map((g) => ({ id: g.id, nome: g.nome, pode: true }));
  const carregando = origem === "parceiro" ? empresas.isLoading : grupo.isLoading, erroLista = origem === "parceiro" ? empresas.error : grupo.error;
  const muda = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const valido = (novo ? !!f.ref && !!f.nome.trim() && (!f.convite_em || f.convite_em <= hojeISO()) : !!f.nome.trim());
  const limpo = (t: string) => semTravessao(t.trim()) || null;

  function gravar() {
    const comum = {
      nome: semTravessao(f.nome.trim()), solucao: limpo(f.solucao), proposta_valor: limpo(f.proposta_valor),
      proposta_resumo: limpo(f.proposta_resumo), nota_interna: limpo(f.nota_interna),
    };
    const dados = novo
      ? { ...comum, pedido_id: p.id, ordem: p.participantes.length + 1, convite_em: f.convite_em || hojeISO(), parceiro_id: origem === "parceiro" ? f.ref : null, empresa_grupo_id: origem === "grupo" ? f.ref : null }
      : { ...comum, id: (alvo as ParticipanteRfp).id };
    salvar.mutate(dados, {
      onSuccess: () => { toast.success(novo ? `${comum.nome} entrou no RFP.` : `${comum.nome} atualizado.`); onClose(); },
      onError: toastErro,
    });
  }

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <Folha className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{novo ? "Incluir fornecedor" : `Dados de ${(alvo as ParticipanteRfp).nome}`}</DialogTitle>
          <DialogDescription>
            {novo ? "O parceiro incluído recebe o aviso e vê só a própria participação, nunca os concorrentes."
              : "O andamento (conversa, demonstração, proposta, decisão) entra por Registrar andamento. A nota interna fica só com a Wise."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {novo && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="pt-origem">Quem é</Label>
                <Select value={origem} onValueChange={(v) => { setOrigem(v as "parceiro" | "grupo"); setF((x) => ({ ...x, ref: "", nome: "" })); }}>
                  <SelectTrigger id="pt-origem"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="parceiro">Empresa da comunidade</SelectItem>
                    <SelectItem value="grupo">Produto de uma empresa do grupo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pt-ref">{origem === "parceiro" ? "Empresa" : "Empresa do grupo"}</Label>
                <Select value={f.ref} onValueChange={(v) => setF((x) => ({ ...x, ref: v, nome: x.nome || (opcoes.find((o) => o.id === v)?.nome ?? "") }))}>
                  <SelectTrigger id="pt-ref" aria-describedby={origem === "parceiro" ? "pt-regra" : undefined}><SelectValue placeholder={carregando ? "Carregando" : "Escolha"} /></SelectTrigger>
                  <SelectContent className="w-[var(--radix-select-trigger-width)]">
                    {opcoes.map((o) => (
                      <SelectItem key={o.id} value={o.id} disabled={!o.pode}>{o.nome}{!o.pode && <span className="ml-2 text-xs">Só a partir do Premium</span>}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {erroLista ? <p role="alert" className="text-xs text-destructive">A lista não carregou. Feche e abra de novo.</p>
                  : !carregando && !opcoes.some((o) => o.pode) ? <p className="text-xs text-muted-foreground">{origem === "parceiro" ? "Nenhum parceiro Premium ou Elite livre para entrar neste pedido." : "Todas as empresas do grupo já estão no pedido."}</p>
                    : origem === "parceiro" && <p id="pt-regra" className="text-xs text-muted-foreground">Só parceiros Premium e Elite recebem pedido de RFP.</p>}
              </div>
            </>
          )}
          {novo && (
            <div className="space-y-1.5">
              <Label htmlFor="pt-convite">Convidado em</Label>
              <Input id="pt-convite" type="date" value={f.convite_em} max={hojeISO()} onChange={muda("convite_em")} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="pt-nome">Nome da solução</Label>
            <Input id="pt-nome" value={f.nome} onChange={muda("nome")} placeholder="Ex.: Tríade OS" maxLength={120} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pt-solucao">Resumo da solução</Label>
            <Textarea id="pt-solucao" value={f.solucao} onChange={muda("solucao")} rows={2} maxLength={1000} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pt-valor">Valor da proposta</Label>
            <Input id="pt-valor" value={f.proposta_valor} onChange={muda("proposta_valor")} placeholder="Ex.: R$ 497 por mês, até 5 usuários" maxLength={300} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pt-resumo">Resumo da proposta</Label>
            <Textarea id="pt-resumo" value={f.proposta_resumo} onChange={muda("proposta_resumo")} rows={3} maxLength={4000} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pt-nota" className="flex items-center gap-1.5"><EyeOff className="size-3.5" aria-hidden /> Nota interna (só a Wise vê)</Label>
            <Textarea id="pt-nota" value={f.nota_interna} onChange={muda("nota_interna")} rows={2} maxLength={4000} />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between sm:gap-0">
          {!novo ? (
            <Button variant="ghost" className="text-destructive" disabled={remover.isPending}
              onClick={() => remover.mutate((alvo as ParticipanteRfp).id, { onSuccess: () => { toast.success("Fornecedor tirado do RFP."); onClose(); }, onError: toastErro })}>
              <Trash2 /> Tirar do RFP
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button disabled={!valido || salvar.isPending} onClick={gravar}>{salvar.isPending && <Loader2 className="animate-spin" />} {novo ? "Incluir" : "Salvar"}</Button>
          </div>
        </DialogFooter>
      </Folha>
    </Dialog>
  );
}

// Histórico: mudanças de etapa e de situação (automáticas), reuniões e notas. O olho aberto diz que o cliente vê.
const TIPOS_REGISTRO: { id: HistoricoRfp["tipo"]; rotulo: string }[] = [
  { id: "reuniao", rotulo: "Reunião" }, { id: "nota", rotulo: "Nota" }, { id: "proposta", rotulo: "Proposta" }, { id: "demonstracao", rotulo: "Demonstração" },
];
function HistoricoPedido({ p, pode }: { p: PedidoRfp; pode: boolean }) {
  const consulta = useHistoricoRfp(p.id);
  const novo = useNovoRegistroRfp();
  const [aberto, setAberto] = useState(false);
  const [f, setF] = useState({ tipo: "reuniao" as HistoricoRfp["tipo"], titulo: "", texto: "", visivel: true, data: hojeISO() });
  const lista = consulta.data ?? [];
  return (
    <section className={cn(CLASSE_CARD, "p-4 sm:p-5")} aria-labelledby="rfp-historico">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="rfp-historico" className="text-base font-semibold">Histórico</h2>
        {pode && <Button size="sm" variant="outline" onClick={() => { setF({ tipo: "reuniao", titulo: "", texto: "", visivel: true, data: hojeISO() }); setAberto(true); }}><Plus /> Registrar</Button>}
      </div>
      {consulta.isLoading ? <p className="mt-3 text-sm text-muted-foreground">Carregando o histórico...</p>
        : consulta.error ? <p role="alert" className="mt-3 text-sm text-destructive">O histórico não carregou. O resto do pedido está completo. <button type="button" className="underline" onClick={() => consulta.refetch()}>Tentar de novo</button></p>
        : !lista.length ? <p className="mt-3 text-sm text-muted-foreground">Nada registrado ainda.</p>
        : (
          <div className="mt-4"><LinhaDoTempo lista={lista} /></div>
        )}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar no histórico</DialogTitle>
            <DialogDescription>Reunião, conversa ou decisão do RFP de {nomeCliente(p)}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="h-tipo">Tipo</Label>
                <Select value={f.tipo} onValueChange={(v) => setF((x) => ({ ...x, tipo: v as HistoricoRfp["tipo"] }))}>
                  <SelectTrigger id="h-tipo"><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS_REGISTRO.map((t) => <SelectItem key={t.id} value={t.id}>{t.rotulo}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label htmlFor="h-data">Data</Label><Input id="h-data" type="date" value={f.data} onChange={(e) => setF((x) => ({ ...x, data: e.target.value }))} /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="h-titulo">Título</Label><Input id="h-titulo" value={f.titulo} onChange={(e) => setF((x) => ({ ...x, titulo: e.target.value }))} maxLength={200} placeholder="Ex.: Reunião de RFP com a diretora" /></div>
            <div className="space-y-1.5"><Label htmlFor="h-texto">O que aconteceu</Label><Textarea id="h-texto" value={f.texto} onChange={(e) => setF((x) => ({ ...x, texto: e.target.value }))} rows={4} maxLength={8000} /></div>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={f.visivel} onCheckedChange={(v) => setF((x) => ({ ...x, visivel: !!v }))} /> O cliente vê este registro no portal</label>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button disabled={!f.titulo.trim() || novo.isPending} onClick={() => novo.mutate({
              pedido_id: p.id, tipo: f.tipo, titulo: semTravessao(f.titulo.trim()), texto: semTravessao(f.texto.trim()) || null, visivel_cliente: f.visivel,
              data: f.data ? new Date(`${f.data}T12:00:00`).toISOString() : undefined,
            }, { onSuccess: () => { toast.success("Registrado no histórico."); setAberto(false); }, onError: toastErro })}>
              {novo.isPending && <Loader2 className="animate-spin" />} Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
