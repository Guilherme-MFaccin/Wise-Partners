import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Dinheiro } from "@/components/kit/Dinheiro";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { useClientes, type Cliente } from "@/components/app-parceiro/dados";
import { COMISSAO, fraseDoCliente } from "@/components/app-parceiro/jornada";
import { cn } from "@/lib/utils";

// Clientes (25/12/2026): uma lista só. Quem a empresa indicou, quem a Wise apresentou e quem chegou pelo link, juntos;
// a origem aparece no detalhe. Quem espera uma resposta do parceiro fica no topo.

const SITUACOES = [
  { id: "andamento", rotulo: "Abertos", vazio: "Nenhum cliente em andamento" },
  { id: "fechado", rotulo: "Fechados", vazio: "Nenhum cliente fechado ainda" },
  { id: "encerrado", rotulo: "Encerrados", vazio: "Nenhuma conversa encerrada" },
] as const;

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Clientes() {
  const q = useClientes();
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
