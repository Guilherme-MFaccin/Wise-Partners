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
import { CartaoKanban, Kanban } from "@/components/kit/Kanban";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { SeloVenda } from "@/components/kit/SeloVenda";
import { useClientes, useGanhos, type ItemGanho } from "@/components/app-parceiro/dados";
import { COMISSAO, PASSOS_CLIENTE, fraseDoCliente, lugarDoCliente, passoDoCliente, vendaDoCliente } from "@/components/app-parceiro/jornada";
import { diaCurto } from "@/lib/formato";

// Clientes (27/12/2026): um quadro simples, com o logo de cada cliente na coluna em que ele está. Quem indicou, quem a Wise apresentou e
// quem chegou pelo link ficam juntos; a origem aparece no detalhe. Quem espera uma resposta fica no topo da coluna, com o aviso.
// As nove colunas são as etapas do programa da Wise (28/12/2026); a venda que não segue o programa fica na lista de baixo.
// O selo diz a venda: amarelo com proposta, verde quando fechou (29/12/2026). Quem pediu pausa ou não avançou sai do quadro e fica numa lista embaixo. A comissão mora aqui e só aparece quando existe.

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Clientes() {
  const q = useClientes();
  const { data: p } = useMeuParceiro();
  const [busca, setBusca] = useState("");
  const todos = useMemo(() => q.data?.clientes ?? [], [q.data]);
  const lista = useMemo(() => {
    const t = semAcento(busca.trim());
    return t ? todos.filter((c) => semAcento(c.cliente).includes(t)) : todos;
  }, [todos, busca]);
  const noQuadro = lista.filter((c) => lugarDoCliente(c) === "quadro");
  const outras = lista.filter((c) => lugarDoCliente(c) === "outras");
  const parados = lista.filter((c) => lugarDoCliente(c) === "parado");

  // O parceiro do programa sem cliente nenhum não vê uma tela vazia: vai para onde o primeiro cliente nasce
  if (q.data && todos.length === 0 && p && p.tipo_parceria !== "cliente") return <Navigate to="/parceiro/indicar" replace />;

  return (
    <div>
      <Cabecalho titulo="Clientes" descricao="Em que pé está cada cliente?" acoes={todos.length > 8 && (
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" enterKeyHint="search" aria-label="Buscar cliente" placeholder="Buscar cliente" value={busca} onChange={(e) => setBusca(e.target.value)} className="h-11 rounded-full bg-card pl-10" />
        </div>
      )} />
      {q.isLoading ? <EsqueletoTela blocos={["h-96"]} rotulo="Carregando os clientes" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : todos.length === 0 ? (
          <div className="rounded-[22px] border border-border bg-card px-6 py-10 text-center">
            <h2 className="text-lg font-semibold">O seu primeiro cliente aparece aqui</h2>
            <p className="mx-auto mt-1.5 max-w-[38ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Você acompanha cada passo: a conversa com a Wise, a reunião, a proposta e a sua comissão.</p>
            <Button asChild size="lg" className="mt-6"><Link to="/parceiro/indicar">Indicar um cliente</Link></Button>
          </div>
        ) : (
          <div className="space-y-6">
            {busca.trim() && <p role="status" className="text-sm text-muted-foreground">{lista.length === 0 ? `Nenhum cliente com "${busca.trim()}"` : lista.length === 1 ? "1 cliente" : `${lista.length} clientes`}</p>}
            {(noQuadro.length > 0 || outras.length === 0) && <Kanban rotulo="Clientes por etapa" chave={(c) => c.id} vazio="Ninguém aqui"
              colunas={PASSOS_CLIENTE.map((col) => ({ ...col, itens: noQuadro.filter((c) => c.passo === col.id) }))}
              cartao={(c) => {
                const venda = vendaDoCliente(c);
                return <CartaoKanban to={`/parceiro/clientes/${c.id}`} nome={c.cliente} logo={c.logo_caminho ?? null} frase={c.visivel ? passoDoCliente(c)!.frase : fraseDoCliente(c)}
                  aviso={c.precisa ? "Responda" : undefined} etiqueta={venda && <SeloVenda estado={venda} />} feito={venda === "fechou"} />;
              }} />}
            <div className="max-w-2xl space-y-6">
              {outras.length > 0 && (
                <GrupoLinhas titulo="Outras vendas">{outras.map((c) => (
                  <Linha key={c.id} to={`/parceiro/clientes/${c.id}`} frente={<AvatarEmpresa nome={c.cliente} caminho={c.logo_caminho ?? null} className="rounded-[12px]" />} titulo={c.cliente} detalhe={fraseDoCliente(c)}
                    direita={vendaDoCliente(c) && <SeloVenda estado={vendaDoCliente(c)!} />} />
                ))}</GrupoLinhas>
              )}
              <Comissoes />
              {parados.length > 0 && (
                <Dobras><Dobra titulo={parados.length === 1 ? "1 cliente em pausa ou encerrado" : `${parados.length} clientes em pausa ou encerrados`} aberta={!!busca.trim()}>
                  <ul className="-mx-4 -mb-4 divide-y divide-border border-t border-border">{parados.map((c) => (
                    <Linha key={c.id} to={`/parceiro/clientes/${c.id}`} frente={<AvatarEmpresa nome={c.cliente} caminho={c.logo_caminho ?? null} className="rounded-[12px]" />} titulo={c.cliente} detalhe={fraseDoCliente(c)} />
                  ))}</ul>
                </Dobra></Dobras>
              )}
            </div>
          </div>
        )}
    </div>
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
