import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { normalizarBusca } from "@/components/comum/NavegacaoSecoes";
import { Segmentado } from "@/components/comum/Visoes";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { AjudaDaColuna, CartaoKanban, Kanban } from "@/components/kit/Kanban";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { QuadroRfp } from "@/components/rfp/QuadroRfp";
import {
  ETAPAS_RFP_ABERTAS, logoParticipante, nomeCliente, tarefasAbertasRfp, useEmpresasGrupo, useEmpresasParaRfp, useNovoPedido, usePodeGerirRfp, useQuadroRfp, useTimeRfp, useVeRfp,
  type ParticipanteRfp, type PedidoRfp,
} from "@/components/rfp/funil";
import { LISTA_PROCESSOS, processoDe, type EtapaVenda } from "@/components/rfp/processos";
import { colunaFornecedor, diasSemNoticia, encerrado, fraseParaWise, precisaPerguntar, textoSemNoticia } from "@/components/rfp/trilha";
import { hojeISO, semTravessao } from "@/lib/formato";
import { toastErro } from "@/lib/erros";

// RFP (01/2027): o mesmo quadro que o fornecedor vê, com todas as empresas que concorrem. Cada modelo de venda tem as próprias colunas, então o
// quadro mostra um modelo por vez. Em "Por pedido" fica o quadro das etapas do cliente, com o que cada consultor acompanha (09/12/2026).
// Tudo no endereço: ver, modelo, filtro e busca.
type Filtro = "abertos" | "comigo" | "vencidas" | "perguntar";
type Visao = "empresa" | "pedido";
const FILTROS: Filtro[] = ["abertos", "comigo", "vencidas", "perguntar"];

export default function QuadroRfpPagina() {
  const ve = useVeRfp();
  const podeGerir = usePodeGerirRfp();
  const navigate = useNavigate();
  const consulta = useQuadroRfp();
  const [params, setParams] = useSearchParams();
  const visao: Visao = params.get("ver") === "pedido" ? "pedido" : "empresa";
  const busca = params.get("busca") ?? "";
  const mudar = (novos: Record<string, string>) => setParams((p) => {
    const n = new URLSearchParams(p);
    for (const [k, v] of Object.entries(novos)) { if (v) n.set(k, v); else n.delete(k); }
    return n;
  }, { replace: true });
  const [novo, setNovo] = useState(false);
  const todos = useMemo(() => consulta.data ?? [], [consulta.data]);

  if (!ve) return <div><Cabecalho titulo="RFP" /><Vazio titulo="Sem permissão">O quadro de RFP é da Gestão e dos consultores da Wise.</Vazio></div>;

  return (
    <div>
      <Cabecalho titulo="RFP" descricao={visao === "empresa" ? "Em que etapa da venda está cada empresa que concorre, e sobre quem falta notícia?" : "Que clientes estão escolhendo com a Wise, e qual é o próximo passo de cada pedido?"}
        acoes={podeGerir() ? <Button className="h-11 rounded-full px-5" onClick={() => setNovo(true)}><Plus /> Novo RFP</Button> : undefined} />

      {consulta.isLoading ? <EsqueletoTela blocos={["h-11", "h-96"]} rotulo="Carregando os pedidos de RFP" />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : !todos.length ? (
          <Vazio titulo="Nenhum RFP ainda">
            Quando um cliente pedir ajuda para escolher um sistema ou serviço, abra o RFP aqui. A tarefa de levantar os requisitos nasce sozinha.
          </Vazio>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Segmentado<Visao> rotulo="Como ver" opcoes={[{ id: "empresa", rotulo: "Por empresa" }, { id: "pedido", rotulo: "Por pedido" }]} valor={visao}
                onChange={(v) => mudar({ ver: v === "pedido" ? v : "" })} className="sm:w-72 [&>button]:min-h-9" />
              <div className="relative sm:w-72">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input type="search" enterKeyHint="search" aria-label="Buscar cliente ou fornecedor" placeholder="Cliente ou fornecedor" value={busca} onChange={(e) => mudar({ busca: e.target.value })} className="h-11 rounded-full bg-card pl-10" />
              </div>
            </div>
            {visao === "empresa"
              ? <PorEmpresa pedidos={todos} busca={busca} modelo={params.get("modelo")} aoModelo={(m) => mudar({ modelo: m })} />
              : <PorPedido pedidos={todos} busca={busca} filtro={FILTROS.find((f) => f === params.get("filtro")) ?? "abertos"} aoFiltro={(f) => mudar({ filtro: f === "abertos" ? "" : f })} podeGerir={podeGerir} />}
          </div>
        )}

      <NovoRfp aberto={novo} onOpenChange={setNovo} onCriado={(id) => navigate(`/app/rfp/${id}`)} />
    </div>
  );
}

// Um cartão por empresa que concorre em cada pedido
type Concorrente = { p: PedidoRfp; x: ParticipanteRfp; coluna: ReturnType<typeof colunaFornecedor> };

function PorEmpresa({ pedidos, busca, modelo, aoModelo }: { pedidos: PedidoRfp[]; busca: string; modelo: string | null; aoModelo: (m: string) => void }) {
  const todos = useMemo<Concorrente[]>(() => pedidos.flatMap((p) => p.participantes.map((x) => ({ p, x, coluna: colunaFornecedor(x, p.etapa) }))), [pedidos]);
  const modelos = LISTA_PROCESSOS.map((m) => ({ id: m.id, rotulo: m.nome, n: todos.filter((c) => processoDe(c.x.processo).id === m.id).length })).filter((m) => m.n > 0);
  if (!modelos.length) return <Vazio titulo="Nenhuma empresa concorrendo">Os pedidos ainda não têm fornecedor. Abra um pedido em Por pedido e inclua quem vai concorrer.</Vazio>;
  const atual = processoDe(modelos.some((m) => m.id === modelo) ? modelo : modelos[0].id);
  const termo = normalizarBusca(busca);
  const lista = todos.filter((c) => processoDe(c.x.processo).id === atual.id && (!termo || normalizarBusca(`${c.x.nome} ${nomeCliente(c.p)} ${c.p.titulo ?? ""}`).includes(termo)));
  const encerrados = lista.filter((c) => c.coluna === "encerrado");
  // Quem ainda não tem fornecedor não vira cartão aqui: a linha evita que o pedido suma
  const semNinguem = pedidos.filter((p) => !p.participantes.length && (ETAPAS_RFP_ABERTAS as string[]).includes(p.etapa));
  return (
    <section aria-label={`Empresas que vendem ${atual.nome.toLowerCase()}`} className="space-y-6">
      <Chips rotulo="Modelo de venda" valor={atual.id} onChange={aoModelo} opcoes={modelos} />
      {semNinguem.length > 0 && (
        <GrupoLinhas titulo="Pedidos ainda sem fornecedor" className="max-w-2xl">{semNinguem.map((p) => (
          <Linha key={p.id} to={`/app/rfp/${p.id}`} titulo={nomeCliente(p)} detalhe={p.titulo ?? "Escolha quem vai concorrer"} />
        ))}</GrupoLinhas>
      )}
      {!lista.length ? <Vazio titulo={`Nada com "${busca.trim()}"`}>Nenhuma empresa ou cliente com esse nome em {atual.nome}.</Vazio> : (
        <>
          <Kanban rotulo={`${atual.nome}, por etapa`} chave={(c) => c.x.id} vazio="Ninguém aqui" limite={6}
            colunas={atual.etapas.map((e, i) => ({ id: e.chave, titulo: e.titulo, ajuda: <AjudaDaEtapa e={e} seguinte={atual.etapas[i + 1]} />, itens: lista.filter((c) => c.coluna === e.chave) }))}
            cartao={({ p, x }) => {
              const dias = diasSemNoticia(x.noticia_em);
              const perguntar = precisaPerguntar(x) && p.etapa !== "contratado";
              return <CartaoKanban to={`/app/rfp/${p.id}`} nome={x.nome} logo={logoParticipante(x)} titulo={`Para ${nomeCliente(p)}`} frase={fraseParaWise(x, p.etapa)}
                aviso={perguntar ? "Perguntar" : undefined} feito={x.situacao === "escolhido"}
                rodape={encerrado(x) ? x.proposta_valor ?? undefined : <>{x.proposta_valor && <span className="block text-foreground">{x.proposta_valor}</span>}<span className={perguntar ? "font-semibold text-warning" : undefined}>{textoSemNoticia(dias)}</span></>} />;
            }} />
          <p className="text-[0.9375rem] text-muted-foreground">Teve novidade? Abra o pedido e toque em Registrar andamento. O cartão muda de coluna aqui e no portal do fornecedor.</p>
          {encerrados.length > 0 && (
            <Dobras className="max-w-2xl"><Dobra titulo={encerrados.length === 1 ? "1 participação encerrada" : `${encerrados.length} participações encerradas`} aberta={!!termo}>
              <ul className="-mx-4 -mb-4 divide-y divide-border border-t border-border">{encerrados.map(({ p, x }) => (
                <Linha key={x.id} to={`/app/rfp/${p.id}`} frente={<AvatarEmpresa nome={x.nome} caminho={logoParticipante(x)} className="rounded-[12px]" />} titulo={x.nome} detalhe={`Para ${nomeCliente(p)}. ${fraseParaWise(x, p.etapa)}`} />
              ))}</ul>
            </Dobra></Dobras>
          )}
        </>
      )}
    </section>
  );
}

// As etapas são as do portal do fornecedor, escritas para ele. O último item diz à Wise o que registrar
function AjudaDaEtapa({ e, seguinte }: { e: EtapaVenda; seguinte?: EtapaVenda }) {
  return (
    <>
      <p className="mb-3.5 text-[0.8125rem] leading-snug text-muted-foreground">O fornecedor lê assim, no portal dele:</p>
      <AjudaDaColuna linhas={[["Já aconteceu", e.chegou], [seguinte ? "Falta" : "E agora", e.falta], ...(seguinte ? [[`Vai para ${seguinte.titulo}`, `Quando ${e.passa} e você registrar no pedido.`] as [string, string]] : [])]} />
    </>
  );
}

function PorPedido({ pedidos: todos, busca, filtro, aoFiltro, podeGerir }: { pedidos: PedidoRfp[]; busca: string; filtro: Filtro; aoFiltro: (f: Filtro) => void; podeGerir: ReturnType<typeof usePodeGerirRfp> }) {
  const { perfil } = useAuth();
  const hoje = hojeISO();
  const aberto = (p: PedidoRfp) => (ETAPAS_RFP_ABERTAS as string[]).includes(p.etapa);
  const passa: Record<Filtro, (p: PedidoRfp) => boolean> = {
    abertos: () => true, comigo: (p) => p.consultor_id === perfil?.id,
    vencidas: (p) => tarefasAbertasRfp(p).some((t) => !!t.prazo && t.prazo < hoje),
    // Pedido aberto com fornecedor sem notícia há uma semana ou mais
    perguntar: (p) => aberto(p) && p.participantes.some((x) => precisaPerguntar(x)),
  };
  const termo = normalizarBusca(busca);
  const lista = todos.filter((p) => passa[filtro](p) && (!termo || normalizarBusca([nomeCliente(p), p.titulo, ...p.participantes.map((x) => x.nome)].join(" ")).includes(termo)));
  const n = (f: Filtro) => todos.filter(passa[f]).length;
  return (
    <section aria-label="Pedidos por etapa" className="space-y-6">
      <Chips<Filtro> rotulo="Mostrar" valor={filtro} onChange={aoFiltro} opcoes={[
        { id: "abertos", rotulo: "Todos", n: todos.length }, { id: "comigo", rotulo: "Comigo", n: n("comigo") },
        { id: "perguntar", rotulo: "Perguntar ao cliente", n: n("perguntar") }, { id: "vencidas", rotulo: "Tarefa vencida", n: n("vencidas") },
      ]} />
      {!lista.length ? <Vazio titulo={termo ? `Nada com "${busca.trim()}"` : "Nada neste filtro"}>Troque o filtro para ver os outros pedidos.</Vazio>
        : <QuadroRfp pedidos={lista} podeGerir={podeGerir} />}
    </section>
  );
}

const VAZIO_FORM = { cliente: "", outroCliente: "", titulo: "", necessidade: "", consultor: "", prazo: "", investimento: "", origem: "" };

// Abrir um RFP: o cliente (empresa do portal ou só o nome), o que ele precisa e quem acompanha. Os fornecedores entram no pedido.
function NovoRfp({ aberto, onOpenChange, onCriado }: { aberto: boolean; onOpenChange: (v: boolean) => void; onCriado: (id: string) => void }) {
  const { perfil } = useAuth();
  const empresas = useEmpresasParaRfp();
  const grupo = useEmpresasGrupo();
  const time = useTimeRfp();
  const criar = useNovoPedido();
  // A Gestão escolhe quem acompanha; o consultor abre o pedido no próprio nome
  const escolheConsultor = perfil?.papel === "admin" || perfil?.papel === "parcerias";
  const [f, setF] = useState(VAZIO_FORM);
  useEffect(() => { if (aberto) setF({ ...VAZIO_FORM, consultor: perfil?.id ?? "" }); }, [aberto, perfil?.id]);
  const lista = empresas.data ?? [];
  const clientes = lista.filter((e) => e.tipo_parceria === "cliente" || e.cliente_grupo);
  const outras = lista.filter((e) => e.tipo_parceria !== "cliente" && !e.cliente_grupo);
  const escolhida = lista.find((e) => e.id === f.cliente);
  const nomeCli = escolhida?.nome_fantasia ?? f.outroCliente.trim();
  const wise = (grupo.data ?? []).find((g) => g.codigo === "wise")?.id ?? perfil?.empresa_grupo_id ?? null;
  const valido = !!nomeCli && f.necessidade.trim().length >= 5 && !!f.consultor && !!wise;
  const muda = (k: keyof typeof VAZIO_FORM) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  function salvar() {
    if (!wise) return;
    criar.mutate({
      titulo: semTravessao(f.titulo.trim()) || `${nomeCli}: escolha de sistema`,
      cliente_parceiro_id: escolhida?.id ?? null, cliente_nome: nomeCli, necessidade: semTravessao(f.necessidade.trim()),
      consultor_id: f.consultor, empresa_grupo_id: wise, prazo_decisao: f.prazo || null,
      investimento: semTravessao(f.investimento.trim()) || null, origem_detalhe: semTravessao(f.origem.trim()) || null,
    }, {
      onSuccess: (id) => { toast.success(`RFP de ${nomeCli} aberto. A tarefa de levantar os requisitos já foi criada.`); onOpenChange(false); onCriado(id); },
      onError: toastErro,
    });
  }

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo RFP</DialogTitle>
          <DialogDescription>Para quem é o pedido e o que o cliente precisa. Depois você inclui os fornecedores no pedido.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rfp-cliente">Cliente</Label>
            <Select value={f.cliente || "_outro"} onValueChange={(v) => setF((x) => ({ ...x, cliente: v === "_outro" ? "" : v }))}>
              <SelectTrigger id="rfp-cliente"><SelectValue placeholder={empresas.isLoading ? "Carregando as empresas" : "Escolha a empresa"} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_outro">Empresa fora do portal</SelectItem>
                {clientes.length > 0 && <SelectGroup><SelectLabel>Clientes</SelectLabel>{clientes.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome_fantasia}</SelectItem>)}</SelectGroup>}
                {outras.length > 0 && <SelectGroup><SelectLabel>Outras empresas</SelectLabel>{outras.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome_fantasia}</SelectItem>)}</SelectGroup>}
              </SelectContent>
            </Select>
            {empresas.error && <p role="alert" className="text-xs text-destructive">A lista de empresas não carregou. Escreva o nome do cliente abaixo.</p>}
            {!f.cliente && (
              <Input aria-label="Nome do cliente" value={f.outroCliente} onChange={muda("outroCliente")} placeholder="Nome da empresa cliente" maxLength={120} />
            )}
            <p className="text-xs text-muted-foreground">Cliente cadastrado no portal acompanha o pedido com o próprio acesso.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rfp-titulo">Título</Label>
            <Input id="rfp-titulo" value={f.titulo} onChange={muda("titulo")} placeholder={`Ex.: CRM para ${nomeCli || "o cliente"}`} maxLength={160} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rfp-necessidade">O que o cliente precisa</Label>
            <Textarea id="rfp-necessidade" value={f.necessidade} onChange={muda("necessidade")} rows={3} maxLength={4000}
              placeholder="Ex.: um CRM para as duas vendedoras, com orçamentos, motivos de perda e visão da gestão" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rfp-consultor">Consultor</Label>
              <Select value={f.consultor} disabled={!escolheConsultor} onValueChange={(v) => setF((x) => ({ ...x, consultor: v }))}>
                <SelectTrigger id="rfp-consultor"><SelectValue placeholder="Quem acompanha" /></SelectTrigger>
                <SelectContent>{(time.data ?? []).filter((t) => t.papel !== "comercial").map((t) => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rfp-prazo">Decisão até</Label>
              <Input id="rfp-prazo" type="date" value={f.prazo} onChange={muda("prazo")} min={hojeISO()} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rfp-investimento">Investimento previsto</Label>
            <Input id="rfp-investimento" value={f.investimento} onChange={muda("investimento")} placeholder="Ex.: até R$ 600 por mês" maxLength={500} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rfp-origem">Como o pedido chegou</Label>
            <Input id="rfp-origem" value={f.origem} onChange={muda("origem")} placeholder="Ex.: cliente da consultoria; indicação de um parceiro" maxLength={500} />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!valido || criar.isPending} onClick={salvar}>{criar.isPending && <Loader2 className="animate-spin" />} Abrir o RFP</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
