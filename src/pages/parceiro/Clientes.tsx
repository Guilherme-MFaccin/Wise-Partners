import { useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { BotaoContato } from "@/components/app-parceiro/FalarComWise";
import { useMeuParceiro } from "@/components/portal/dados";
import { BotaoEsconderValores, Dinheiro } from "@/components/kit/Dinheiro";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { useClientes, useGanhos, type Cliente, type ItemGanho } from "@/components/app-parceiro/dados";
import { COMISSAO, fraseDoCliente } from "@/components/app-parceiro/jornada";
import { diaCurto } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Clientes: uma lista só. Quem a empresa indicou, quem a Wise apresentou e quem chegou pelo link, juntos; a origem aparece no
// detalhe. Quem espera uma resposta do parceiro fica no topo. A comissão mora aqui e só aparece quando existe (26/12/2026).

const SITUACOES = [
  { id: "andamento", rotulo: "Abertos", vazio: "Nenhum cliente em andamento" },
  { id: "fechado", rotulo: "Fechados", vazio: "Nenhum cliente fechado ainda" },
  { id: "encerrado", rotulo: "Encerrados", vazio: "Nenhuma conversa encerrada" },
] as const;

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Clientes() {
  const q = useClientes();
  const { data: p } = useMeuParceiro();
  const [situacao, setSituacao] = useState<Cliente["situacao"]>("andamento");
  const [busca, setBusca] = useState("");
  const todos = useMemo(() => q.data?.clientes ?? [], [q.data]);
  const lista = useMemo(() => {
    const t = semAcento(busca.trim());
    return todos.filter((c) => (t ? semAcento(c.cliente).includes(t) : c.situacao === situacao));
  }, [todos, situacao, busca]);
  const precisam = lista.filter((c) => c.precisa);
  const demais = lista.filter((c) => !c.precisa);
  const n = (s: string) => todos.filter((c) => c.situacao === s).length;

  // O parceiro do programa sem cliente nenhum não vê uma tela vazia: vai para onde o primeiro cliente nasce
  if (q.data && todos.length === 0 && p && p.tipo_parceria !== "cliente") return <Navigate to="/parceiro/indicar" replace />;

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <Cabecalho titulo="Clientes" descricao="Em que pé está cada cliente?" />
      {q.isLoading ? <EsqueletoTela blocos={["h-11", "h-96"]} rotulo="Carregando os clientes" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : todos.length === 0 ? (
          <div className="rounded-[22px] border border-border bg-card px-6 py-10 text-center">
            <h2 className="text-lg font-semibold">O seu primeiro cliente aparece aqui</h2>
            <p className="mx-auto mt-1.5 max-w-[38ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Você acompanha cada passo: a conversa com a Wise, a reunião, a proposta e a sua comissão.</p>
            <Button asChild size="lg" className="mt-6"><Link to="/parceiro/indicar">Indicar um cliente</Link></Button>
          </div>
        ) : (
          <div className="space-y-5">
            <Comissoes />
            {todos.length > 8 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input type="search" enterKeyHint="search" aria-label="Buscar cliente" placeholder="Buscar cliente" value={busca} onChange={(e) => setBusca(e.target.value)}
                  className="h-11 rounded-full bg-card pl-10" />
              </div>
            )}
            {!busca.trim() && (
              <div role="group" aria-label="Situação" className="flex rounded-full bg-muted p-1">
                {SITUACOES.map((s) => (
                  <button key={s.id} type="button" aria-pressed={situacao === s.id} onClick={() => setSituacao(s.id)}
                    className={cn("min-h-11 min-w-0 flex-1 rounded-full px-1.5 text-sm max-[359px]:px-0 max-[359px]:text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      situacao === s.id ? "bg-card font-semibold text-foreground sombra-cartao" : "text-muted-foreground")}>
                    {s.rotulo}{n(s.id) > 0 && <span className="ml-1 tabular-nums">{n(s.id)}</span>}
                  </button>
                ))}
              </div>
            )}
            <p role="status" className="sr-only">{lista.length === 1 ? "1 cliente" : `${lista.length} clientes`}</p>
            {lista.length === 0 && (
              <p className="rounded-[18px] border border-border bg-card px-5 py-8 text-center text-[0.9375rem] text-muted-foreground">
                {busca.trim() ? `Nenhum cliente com "${busca.trim()}"` : SITUACOES.find((s) => s.id === situacao)!.vazio}
              </p>
            )}
            {precisam.length > 0 && <GrupoLinhas titulo="Precisam de você">{precisam.map((c) => <ItemCliente key={c.id} c={c} />)}</GrupoLinhas>}
            {demais.length > 0 && <GrupoLinhas titulo={precisam.length > 0 ? "Em andamento" : undefined}>{demais.map((c) => <ItemCliente key={c.id} c={c} />)}</GrupoLinhas>}
          </div>
        )}
    </div>
  );
}

function ItemCliente({ c }: { c: Cliente }) {
  return (
    <Linha to={`/parceiro/clientes/${c.id}`} frente={<AvatarEmpresa nome={c.cliente} caminho={null} className="rounded-full" />}
      titulo={c.cliente} detalhe={fraseDoCliente(c)}
      direita={c.comissao_valor != null && c.comissao_estado ? (
        <><span className="block font-semibold"><Dinheiro valor={c.comissao_valor} /></span>
          <span className="text-[0.8125rem] text-muted-foreground">{COMISSAO[c.comissao_estado].curto}</span></>
      ) : undefined} />
  );
}

const PARCELA: Record<string, string> = { pontual: "projeto", continuo: "primeira mensalidade" };

// O dinheiro, quando há: quanto falta cair, quanto já caiu e o extrato para quem quiser abrir
function Comissoes() {
  const q = useGanhos();
  const { data: p } = useMeuParceiro();
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const d = q.data;
  if (!d?.resumo.recebe_comissao || d.itens.length === 0) return null;
  return (
    <section id="comissoes" aria-labelledby="t-comissoes" className="scroll-mt-24 space-y-3">
      <div className="rounded-[22px] border border-border bg-card p-5">
        <div className="-mr-2 -mt-2 flex items-center justify-between gap-2">
          <h2 id="t-comissoes" className="text-[0.9375rem] font-medium text-muted-foreground">Comissão a receber</h2>
          <BotaoEsconderValores />
        </div>
        <p className="font-display text-[clamp(1.75rem,10vw,2.5rem)] font-bold leading-none tracking-[-0.03em]"><Dinheiro valor={d.resumo.a_receber} /></p>
        {d.resumo.recebido > 0 && <p className="mt-2 text-sm text-muted-foreground"><Dinheiro valor={d.resumo.recebido} /> já caíram</p>}
        {d.itens.some((i) => i.estado === "a_pagar") && (
          <BotaoContato size="lg" className="mt-5 w-full" contato={d.contato} rotulo="Mandar a nota fiscal" texto={`Olá! Aqui é da ${p?.nome_fantasia ?? "empresa"}. Segue a nota fiscal da minha comissão.`} />
        )}
      </div>
      <Dobras>
        <Dobra titulo="Extrato">
          <ul className="divide-y divide-border">{d.itens.map((i) => <ItemExtrato key={i.id} i={i} />)}</ul>
          <p className="mt-3 border-t border-border pt-3">A comissão cai depois que o pagamento do cliente compensar e a sua nota fiscal chegar.</p>
        </Dobra>
      </Dobras>
    </section>
  );
}

function ItemExtrato({ i }: { i: ItemGanho }) {
  const parte = i.parcela ? PARCELA[i.parcela] : undefined;
  return (
    <li className="flex items-start justify-between gap-4 py-3 text-[0.9375rem]">
      <span className="min-w-0"><span className="block break-words font-medium text-foreground">{i.cliente}</span><span className="text-[0.8125rem]">{parte ? `${i.destino}, ${parte}` : i.destino}</span></span>
      <span className="shrink-0 text-right"><Dinheiro valor={i.valor} className="block font-semibold text-foreground" /><span className="text-[0.8125rem]">{i.estado === "paga" ? diaCurto(i.em) : COMISSAO[i.estado].curto}</span></span>
    </li>
  );
}
