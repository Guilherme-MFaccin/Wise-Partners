import { useMemo, useState } from "react";
import { Coins, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Dinheiro } from "@/components/kit/Dinheiro";
import { Aviso } from "@/components/kit/Aviso";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { CartaoKanban, Kanban } from "@/components/kit/Kanban";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { SeloVenda } from "@/components/kit/SeloVenda";
import { useClientes, useGanhos } from "@/components/app-parceiro/dados";
import { PASSOS_CLIENTE, fraseDoCliente, lugarDoCliente, passoDoCliente, vendaDoCliente } from "@/components/app-parceiro/jornada";

// Clientes indicados (nome desde 01/2027: "Clientes" parecia ser a lista de clientes da própria empresa)
// Clientes (27/12/2026): um quadro simples, com o logo de cada cliente na coluna em que ele está. Quem indicou, quem a Wise apresentou e
// quem chegou pelo link ficam juntos; a origem aparece no detalhe. Quem espera uma resposta fica no topo da coluna, com o aviso.
// As nove colunas são as etapas do programa da Wise (28/12/2026); a venda que não segue o programa fica na lista de baixo.
// O selo diz a venda: amarelo com proposta, verde quando fechou (29/12/2026). Quem pediu pausa ou não avançou sai do quadro e fica numa lista embaixo. A comissão mudou para a aba Comissões (01/2027); aqui fica uma linha com o caminho.

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Clientes() {
  const q = useClientes();
  const [busca, setBusca] = useState("");
  const todos = useMemo(() => q.data?.clientes ?? [], [q.data]);
  const lista = useMemo(() => {
    const t = semAcento(busca.trim());
    return t ? todos.filter((c) => semAcento(c.cliente).includes(t)) : todos;
  }, [todos, busca]);
  const noQuadro = lista.filter((c) => lugarDoCliente(c) === "quadro");
  const outras = lista.filter((c) => lugarDoCliente(c) === "outras");
  const parados = lista.filter((c) => lugarDoCliente(c) === "parado");

  return (
    <div>
      <Cabecalho titulo="Clientes que você indicou" descricao="Em que pé está cada empresa que você apresentou à Wise Makers?" acoes={todos.length > 8 && (
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" enterKeyHint="search" aria-label="Buscar cliente" placeholder="Buscar cliente" value={busca} onChange={(e) => setBusca(e.target.value)} className="h-11 rounded-full bg-card pl-10" />
        </div>
      )} />
      {q.isLoading ? <EsqueletoTela blocos={["h-96"]} rotulo="Carregando os clientes" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : todos.length === 0 ? (
          <div className="space-y-6">
            <Aviso titulo="A primeira empresa que você indicar aparece aqui" botao="Indicar um cliente" para="/parceiro/indicar">Ela entra na primeira coluna do quadro e anda conforme a Wise avança. Você vê a conversa, a reunião, a proposta e a sua comissão.</Aviso>
            <Kanban rotulo="Etapas de um cliente" chave={() => ""} cartao={() => null} vazio="Ninguém aqui" colunas={PASSOS_CLIENTE.map((col) => ({ ...col, itens: [] }))} />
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
              <LinhaComissao />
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

// O dinheiro tem a própria aba; aqui fica só o caminho até ela, quando há valor
function LinhaComissao() {
  const r = useGanhos().data?.resumo;
  if (!r || r.a_receber + r.recebido <= 0) return null;
  return (
    <GrupoLinhas>
      <Linha to="/parceiro/comissoes" icone={Coins} titulo="Comissões" detalhe={r.falta_nota > 0 ? "Tem valor esperando a sua nota fiscal" : r.a_receber > 0 ? "A receber" : "Já recebido"} direita={<Dinheiro valor={r.a_receber > 0 ? r.a_receber : r.recebido} className="font-semibold" />} />
    </GrupoLinhas>
  );
}
