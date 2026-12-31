import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CircleAlert, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { normalizarBusca } from "@/components/comum/NavegacaoSecoes";
import { PASSOS_CLIENTE, lugarDoCliente, vendaDoCliente } from "@/components/app-parceiro/jornada";
import { NovaIndicacaoDialog } from "@/components/indicacoes/NovaIndicacaoDialog";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { AjudaDaEtapa } from "@/components/kit/EtapaDoGuia";
import { CartaoKanban, Kanban } from "@/components/kit/Kanban";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { SeloVenda } from "@/components/kit/SeloVenda";
import { fraseDaWise, useClientesDaWise, type ClienteDaWise } from "@/components/oportunidades/clientes";
import { useLevarAoFunil } from "@/components/oportunidades/dados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { diaCurto } from "@/lib/formato";
import { etapaDoGuia, linkDoGuia } from "@/lib/guia";

// Clientes indicados (01/2027): o quadro que o parceiro usa, com os clientes de todos os parceiros. A coluna sai dos registros e do uso do
// portal, então ninguém arrasta: o "i" de cada coluna diz o que registrar e onde. Etapa da venda, datas, tarefas e grupo do WhatsApp ficam na
// página do cliente. Embaixo, como no parceiro, as outras vendas e, recolhidos, os que pararam. Busca e parceiro ficam no endereço.
const PODEM_REGISTRAR = ["admin", "parcerias", "consultor", "comercial"];
const TODOS = "todos";
const MOSTRA = 8;
// A empresa que ainda não tem indicação abre a ficha, que só a Gestão abre: para o Time o cartão fica sem link
const daPagina = (c: ClienteDaWise, gestao: boolean) => (c.tipo === "indicacao" ? `/app/oportunidades/o/${c.id}` : c.empresa_id && gestao ? `/app/parceiros/${c.empresa_id}` : undefined);
const quemTrouxe = (c: ClienteDaWise) => (c.sentido === "grupo_para_parceiro" ? `A Wise apresentou a ${c.parceiro.nome}` : c.tipo === "cadastro" || c.pelo_link ? `Pelo link de ${c.parceiro.nome}` : `Indicado por ${c.parceiro.nome}`);

export default function ClientesIndicados() {
  const { perfil, isParcerias, isInterno } = useAuth();
  const navigate = useNavigate();
  const pode = isInterno && perfil?.papel !== "financeiro";
  const q = useClientesDaWise(pode);
  const [params, setParams] = useSearchParams();
  const busca = params.get("busca") ?? "";
  const parceiro = params.get("parceiro") ?? TODOS;
  const [nova, setNova] = useState(false);
  const [todasOutras, setTodasOutras] = useState(false);
  const mudar = (chave: string, valor: string) => setParams((p) => { const n = new URLSearchParams(p); if (valor) n.set(chave, valor); else n.delete(chave); return n; }, { replace: true });

  const todos = useMemo(() => q.data ?? [], [q.data]);
  const parceiros = useMemo(() => [...new Map(todos.map((c) => [c.parceiro.id, c.parceiro.nome])).entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")), [todos]);
  const lista = useMemo(() => {
    const t = normalizarBusca(busca);
    return todos.filter((c) => (parceiro === TODOS || c.parceiro.id === parceiro) && (!t || normalizarBusca(`${c.cliente} ${c.parceiro.nome} ${c.contato_nome ?? ""}`).includes(t)));
  }, [todos, busca, parceiro]);
  const noQuadro = lista.filter((c) => lugarDoCliente(c) === "quadro");
  const outras = lista.filter((c) => lugarDoCliente(c) === "outras");
  const parados = lista.filter((c) => lugarDoCliente(c) === "parado");
  const filtrando = !!busca.trim() || parceiro !== TODOS;

  if (!pode) return <div><Cabecalho titulo="Clientes indicados" /><Vazio titulo="Sem permissão">Só a Gestão e o time do grupo veem os clientes indicados.</Vazio></div>;
  const podeRegistrar = !!perfil && PODEM_REGISTRAR.includes(perfil.papel);

  return (
    <div>
      <Cabecalho titulo="Clientes indicados" descricao="Em que pé está cada empresa que os parceiros trouxeram, e quem precisa de você hoje?"
        acoes={podeRegistrar && <Button className="h-11 rounded-full px-5" onClick={() => setNova(true)}><Plus /> Registrar cliente</Button>} />

      {q.isLoading ? <EsqueletoTela blocos={["h-11", "h-96"]} rotulo="Carregando os clientes" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : (
          <div className="space-y-6">
            {todos.length === 0 ? (
              <div className="rounded-[22px] border border-border bg-card p-6 sm:p-8">
                <h2 className="text-balance text-2xl font-semibold tracking-[-0.02em]">O primeiro cliente aparece aqui</h2>
                <p className="mt-2 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Quem se cadastra pelo link de um parceiro entra sozinho. Quando a indicação chegar por conversa, registre você. Toque no "i" de cada coluna para saber o que faz o cartão andar.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative sm:w-80">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input type="search" enterKeyHint="search" aria-label="Buscar cliente, parceiro ou contato" placeholder="Cliente, parceiro ou contato" value={busca} onChange={(e) => mudar("busca", e.target.value)} className="h-11 rounded-full bg-card pl-10" />
                </div>
                <Select value={parceiro} onValueChange={(v) => mudar("parceiro", v === TODOS ? "" : v)}>
                  <SelectTrigger aria-label="Parceiro que indicou" className="h-11 rounded-full bg-card px-4 sm:w-64"><SelectValue placeholder="Todos os parceiros" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS}>Todos os parceiros</SelectItem>
                    {parceiros.map(([id, nome]) => <SelectItem key={id} value={id}>{nome}</SelectItem>)}
                    {parceiro !== TODOS && !parceiros.some(([id]) => id === parceiro) && <SelectItem value={parceiro}>Parceiro sem clientes</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
            )}
            {filtrando && todos.length > 0 && (
              <p role="status" className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                {lista.length === 0 ? "Nenhum cliente com esse filtro" : lista.length === 1 ? "1 cliente" : `${lista.length} clientes`}
                <button type="button" onClick={() => setParams({}, { replace: true })} className="min-h-11 font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Ver todos</button>
              </p>
            )}
            {(noQuadro.length > 0 || !filtrando) && (
              <Kanban rotulo="Clientes por etapa" chave={(c) => c.id} vazio="Ninguém aqui" limite={6}
                colunas={PASSOS_CLIENTE.map((p, i) => ({ id: p.id, titulo: p.titulo, ajuda: <AjudaDaEtapa e={etapaDoGuia("clientes-indicados", p.id)!} seguinte={PASSOS_CLIENTE[i + 1]?.titulo} para={linkDoGuia("clientes-indicados", p.id)} />, itens: noQuadro.filter((c) => c.passo === p.id) }))}
                cartao={(c) => <Cartao c={c} podeLevar={isParcerias} />} />
            )}
            {todos.length > 0 && !(filtrando && lista.length === 0) && <p className="text-[0.9375rem] text-muted-foreground">O cartão anda pelo que está registrado na página do cliente. O "i" de cada coluna diz o que falta.</p>}
            <div className="max-w-2xl space-y-6">
              {outras.length > 0 && (
                <div>
                  <GrupoLinhas titulo="Outras vendas">{(todasOutras || busca.trim() ? outras : outras.slice(0, MOSTRA)).map((c) => <LinhaCliente key={c.id} c={c} />)}</GrupoLinhas>
                  {outras.length > MOSTRA && !busca.trim() && (
                    <Button variant="ghost" className="mt-2 h-11 w-full" aria-expanded={todasOutras} onClick={() => setTodasOutras((v) => !v)}>{todasOutras ? "Mostrar menos" : `Ver mais ${outras.length - MOSTRA}`}</Button>
                  )}
                </div>
              )}
              {parados.length > 0 && (
                <Dobras><Dobra titulo={parados.length === 1 ? "1 cliente em pausa ou encerrado" : `${parados.length} clientes em pausa ou encerrados`} aberta={!!busca.trim()}>
                  <ul className="-mx-4 -mb-4 divide-y divide-border border-t border-border">{parados.map((c) => <LinhaCliente key={c.id} c={c} />)}</ul>
                </Dobra></Dobras>
              )}
            </div>
          </div>
        )}

      {podeRegistrar && (
        <NovaIndicacaoDialog aberto={nova} onOpenChange={setNova} sentidoFixo="parceiro_para_grupo" empresaInicial={perfil?.empresa_grupo_id ?? null}
          onCriada={(id) => { q.refetch(); navigate(`/app/oportunidades/o/${id}`); }} />
      )}
    </div>
  );
}

function Cartao({ c, podeLevar }: { c: ClienteDaWise; podeLevar: boolean }) {
  const { isParcerias } = useAuth();
  const venda = vendaDoCliente(c);
  return (
    <CartaoKanban to={daPagina(c, isParcerias)} nome={c.cliente} logo={c.logo_caminho ?? null} titulo={<span className="mt-1 flex items-center gap-1.5"><AvatarEmpresa nome={c.parceiro.nome} caminho={c.parceiro.logo} tamanho="xs" /><span className="min-w-0">{quemTrouxe(c)}</span></span>} frase={fraseDaWise(c)}
      aviso={c.esperando ? "Responder" : undefined} etiqueta={venda && <SeloVenda estado={venda} />} feito={venda === "fechou"}
      rodape={c.tarefa ? <ProximaTarefa t={c.tarefa} /> : c.tipo === "cadastro" ? `Cadastro de ${diaCurto(c.indicado_em)}` : undefined}
      acao={c.tipo === "cadastro" && podeLevar ? <ComecarAtendimento c={c} /> : undefined} />
  );
}

function ProximaTarefa({ t }: { t: NonNullable<ClienteDaWise["tarefa"]> }) {
  return (
    <span className="line-clamp-3 leading-snug">
      {t.vencida && <CircleAlert className="mr-1 inline size-3.5 -translate-y-px text-destructive" aria-hidden />}
      {t.prazo && <span className={t.vencida ? "font-semibold text-destructive" : "font-semibold text-foreground"}>{t.vencida ? `Venceu ${diaCurto(t.prazo)}` : diaCurto(t.prazo).replace(/^./, (l) => l.toUpperCase())}. </span>}{t.titulo}
    </span>
  );
}

// Quem veio pelo link ainda não tem página de venda: um toque cria a oportunidade, com as tarefas, e abre a página
function ComecarAtendimento({ c }: { c: ClienteDaWise }) {
  const levar = useLevarAoFunil();
  const navigate = useNavigate();
  return (
    <Button variant="outline" className="h-11 w-full" disabled={levar.isPending}
      onClick={() => levar.mutate(c.id, { onSuccess: (id) => { toast.success(`${c.cliente} já tem página e tarefas.`); navigate(`/app/oportunidades/o/${id}`); } })}>
      {levar.isPending && <Loader2 className="animate-spin" />} Atender cliente
    </Button>
  );
}

function LinhaCliente({ c }: { c: ClienteDaWise }) {
  const { isParcerias } = useAuth();
  const venda = vendaDoCliente(c);
  return (
    <Linha to={daPagina(c, isParcerias)} frente={<AvatarEmpresa nome={c.cliente} caminho={c.logo_caminho ?? null} className="rounded-[12px]" />} titulo={c.cliente}
      detalhe={`${quemTrouxe(c)}. ${fraseDaWise(c)}`} direita={venda && <SeloVenda estado={venda} />} />
  );
}
