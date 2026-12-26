import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { QuadroRfp } from "@/components/rfp/QuadroRfp";
import {
  ETAPAS_RFP_ABERTAS, nomeCliente, tarefasAbertasRfp, useEmpresasGrupo, useEmpresasParaRfp, useNovoPedido, usePodeGerirRfp, useQuadroRfp, useTimeRfp, useVeRfp,
  type PedidoRfp,
} from "@/components/rfp/funil";
import { encerrado, precisaPerguntar } from "@/components/rfp/trilha";
import { hojeISO, semTravessao } from "@/lib/formato";
import { toastErro } from "@/lib/erros";

// RFP (09/12/2026): cada cartão é um pedido de RFP de um cliente. O consultor acompanha as etapas, os fornecedores que
// concorrem e a próxima tarefa. O cliente acompanha o próprio pedido no portal; cada fornecedor vê só a própria participação.
type Filtro = "abertos" | "comigo" | "vencidas" | "perguntar" | "todos";

export default function QuadroRfpPagina() {
  const { perfil } = useAuth();
  const ve = useVeRfp();
  const podeGerir = usePodeGerirRfp();
  const navigate = useNavigate();
  const consulta = useQuadroRfp();
  const [filtro, setFiltro] = useState<Filtro>("abertos");
  const [busca, setBusca] = useState("");
  const [novo, setNovo] = useState(false);
  const hoje = hojeISO();
  const todos = useMemo(() => consulta.data ?? [], [consulta.data]);

  if (!ve) return <div><Cabecalho titulo="RFP" /><Vazio titulo="Sem permissão">O quadro de RFP é da Gestão e dos consultores da Wise.</Vazio></div>;

  const aberto = (p: PedidoRfp) => (ETAPAS_RFP_ABERTAS as string[]).includes(p.etapa);
  const vencida = (p: PedidoRfp) => tarefasAbertasRfp(p).some((t) => !!t.prazo && t.prazo < hoje);
  // Perguntar ao cliente: pedido aberto com fornecedor sem notícia há uma semana ou mais
  const perguntar = (p: PedidoRfp) => aberto(p) && p.participantes.some((x) => precisaPerguntar(x));
  const passa: Record<Filtro, (p: PedidoRfp) => boolean> = {
    abertos: () => true, todos: () => true, comigo: (p) => p.consultor_id === perfil?.id, vencidas: vencida, perguntar,
  };
  const termo = busca.trim().toLowerCase();
  const lista = todos.filter((p) => passa[filtro](p)
    && (!termo || [nomeCliente(p), p.titulo, ...p.participantes.map((x) => x.nome)].some((x) => (x ?? "").toLowerCase().includes(termo))));
  const abertos = todos.filter(aberto);
  const fornecedores = abertos.reduce((s, p) => s + p.participantes.filter((x) => !encerrado(x)).length, 0);
  const vencidas = todos.filter(vencida).length;
  const semNoticia = abertos.reduce((s, p) => s + p.participantes.filter((x) => precisaPerguntar(x)).length, 0);

  return (
    <div>
      <Cabecalho titulo="RFP"
        descricao="Que clientes estão escolhendo um sistema com a Wise, em que etapa está cada pedido e qual o próximo passo do consultor?"
        acoes={podeGerir() ? <Button onClick={() => setNovo(true)}><Plus /> Novo RFP</Button> : undefined} />

      {consulta.isLoading ? <Carregando texto="Carregando os pedidos de RFP" />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : !todos.length ? (
          <Vazio titulo="Nenhum RFP ainda">
            Quando um cliente pedir ajuda para escolher um sistema, abra o RFP aqui. A tarefa de levantar os requisitos nasce sozinha.
          </Vazio>
        ) : (
          <>
            <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Numero rotulo="Pedidos em aberto" valor={abertos.length} />
              <Numero rotulo="Fornecedores concorrendo" valor={fornecedores} />
              <Numero rotulo="Fornecedores sem notícia há 7 dias" valor={semNoticia} aviso={semNoticia > 0} />
              <Numero rotulo="Tarefas vencidas" valor={vencidas} alerta={vencidas > 0} />
            </dl>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Chips<Filtro> rotulo="Mostrar" valor={filtro} onChange={setFiltro} opcoes={[
                { id: "abertos", rotulo: "Todos", n: todos.length },
                { id: "comigo", rotulo: "Comigo", n: todos.filter(passa.comigo).length },
                { id: "perguntar", rotulo: "Perguntar ao cliente", n: todos.filter(perguntar).length },
                { id: "vencidas", rotulo: "Tarefa vencida", n: vencidas },
              ]} />
              <label className="relative block sm:w-72">
                <span className="sr-only">Buscar cliente ou fornecedor</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Cliente ou fornecedor" className="pl-9" />
              </label>
            </div>
            {!lista.length ? (
              <Vazio titulo={termo ? `Nada com "${busca.trim()}"` : "Nada neste filtro"}>Troque o filtro para ver os outros pedidos.</Vazio>
            ) : <QuadroRfp pedidos={lista} podeGerir={podeGerir} />}
          </>
        )}

      <NovoRfp aberto={novo} onOpenChange={setNovo} onCriado={(id) => navigate(`/app/rfp/${id}`)} />
    </div>
  );
}

function Numero({ rotulo, valor, alerta, aviso }: { rotulo: string; valor: React.ReactNode; alerta?: boolean; aviso?: boolean }) {
  const cor = alerta ? " text-destructive" : aviso ? " text-warning" : "";
  return (
    <div className="rounded-[12px] border bg-card px-3 py-2.5">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={`mt-1 text-xl font-semibold tabular-nums${cor}`}>{valor}</dd>
    </div>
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
