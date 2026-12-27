import { FileText, Store } from "lucide-react";
import { GrupoLinhas } from "@/components/kit/Lista";
import { diasTexto, plural, useAbrirLista, type DadosRfp } from "./dados";
import { Barras, Heroi, Indicadores, LinhaNumero, Poucos, Secao, Variacao } from "./Partes";

// RFP e Comunidade: o cliente da Wise que está comprando, a resposta dos fornecedores e o que falta na Comunidade.
export function VisaoRfp({ d }: { d: DadosRfp }) {
  const faltam = d.categorias.filter((c) => c.empresas === 0);
  const poucas = d.categorias.filter((c) => c.empresas > 0 && c.empresas < 3);
  const total = d.etapas.reduce((a, e) => a + e.n, 0);
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Heroi className="lg:col-span-5" rotulo="Pedidos de compra abertos hoje" valor={d.abertos.toLocaleString("pt-BR")} lista="pedidos_abertos">
        <p className="text-[0.9375rem] leading-relaxed">{d.abertos ? `${plural(d.compradores, "cliente da Wise está comprando", "clientes da Wise estão comprando")} pela Comunidade.` : "Nenhum cliente da Wise está comprando agora."}</p>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">Na Comunidade: {plural(d.comunidade.empresas, "empresa", "empresas")} em {plural(d.comunidade.categorias, "categoria", "categorias")}.</p>
      </Heroi>
      <Indicadores className="lg:col-span-7" itens={[
        { rotulo: "Pedidos novos no período", valor: String(d.novos.atual), detalhe: <Variacao par={d.novos} />, lista: "pedidos_novos" },
        { rotulo: "Contratados no período", valor: String(d.contratados.atual), detalhe: <Variacao par={d.contratados} />, lista: "pedidos_contratados" },
        { rotulo: "Resposta do fornecedor", valor: d.resposta.dias === null ? "Poucos casos" : diasTexto(d.resposta.dias), lista: "fornecedores_resposta",
          detalhe: d.resposta.dias === null ? `${plural(d.resposta.casos, "caso", "casos")} no período. A conta começa com 3.` : `do convite à reunião ou proposta, em ${d.resposta.casos} casos` },
        { rotulo: "Fornecedores sem responder", valor: String(d.esperando), detalhe: "convidados, sem reunião nem proposta", lista: "fornecedores_esperando", alerta: d.esperando > 0 },
      ]} />

      <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
      <Secao titulo={d.pedidos.length ? "Os pedidos abertos, do mais parado ao mais recente" : "Pedidos abertos"}>
        {!d.pedidos.length ? <Poucos>Nenhum pedido aberto.</Poucos> : (
          <GrupoLinhas>
            {d.pedidos.map((p) => (
              <LinhaNumero key={p.id} to={`/app/rfp/${p.id}`} icone={FileText} titulo={p.titulo} detalhe={`${p.comprador}, ${p.fornecedores ? plural(p.fornecedores, "fornecedor", "fornecedores") : "sem fornecedor"}`}
                forte={p.etapa} fraco={p.dias === 0 ? "desde hoje" : `há ${diasTexto(p.dias)}`} />
            ))}
          </GrupoLinhas>
        )}
      </Secao>
      <Secao titulo={!d.categorias.length ? "O que os clientes pedem" : faltam.length ? `${plural(faltam.length, "categoria pedida não tem", "categorias pedidas não têm")} fornecedor` : poucas.length ? `${plural(poucas.length, "categoria pedida tem", "categorias pedidas têm")} menos de 3 fornecedores` : "Toda categoria pedida tem 3 fornecedores ou mais"}
        texto="Quantas empresas da Comunidade atendem cada categoria já pedida. Com menos de três, o cliente tem pouco para comparar."
        rodape={d.categorias.length > 0 && d.sem_categoria > 0 ? <SemCategoria n={d.sem_categoria} /> : undefined}>
        {!d.categorias.length ? <Poucos>{d.sem_categoria ? <><SemCategoria n={d.sem_categoria} /> A lista começa com o primeiro pedido que tiver.</> : "Ainda não existe nenhum pedido de compra."}</Poucos> : (
          <Barras maximo={Math.max(3, ...d.categorias.map((c) => c.empresas))} itens={d.categorias.map((c) => ({ chave: c.categoria_id ?? c.nome, nome: c.nome, n: c.empresas, valor: c.empresas ? plural(c.empresas, "empresa", "empresas") : "Nenhuma",
            cor: c.empresas < 3 ? "alerta" : "principal", detalhe: plural(c.pedidos, "pedido", "pedidos"), lista: "pedidos_categoria", item: c.categoria_id ?? c.nome }))} />
        )}
      </Secao>
      </div>
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
      <Secao titulo="Em que etapa os pedidos estão" texto="Todos os pedidos que não foram cancelados, desde o começo." tabela={{ cabecalho: ["Etapa", "Pedidos"], linhas: d.etapas.map((e) => [e.rotulo, e.n]) }}>
        {!total ? <Poucos>Ainda não existe nenhum pedido de compra.</Poucos>
          : <Barras itens={d.etapas.map((e) => ({ chave: e.chave, nome: e.rotulo, n: e.n, lista: "pedidos_etapa", item: e.chave, cor: e.chave === "contratado" ? "principal" : "neutra" }))} />}
      </Secao>
      <Secao titulo={d.esperando ? "Quem falta responder" : "Todos os convidados responderam"}>
        {!d.fornecedores.length ? <Poucos>Nenhum fornecedor está devendo resposta a um cliente.</Poucos> : (
          <GrupoLinhas>
            {d.fornecedores.map((f, i) => <LinhaNumero key={`${f.id}-${i}`} to={`/app/rfp/${f.id}`} icone={Store} titulo={f.nome} detalhe={f.titulo} forte={f.dias === 0 ? "Convite hoje" : `Convite há ${diasTexto(f.dias)}`} />)}
          </GrupoLinhas>
        )}
      </Secao>
      </div>
    </div>
  );
}

// Sem a categoria gravada no pedido, a tela não adivinha pela área de quem foi convidado
function SemCategoria({ n }: { n: number }) {
  const abrir = useAbrirLista();
  return <button type="button" onClick={() => abrir("pedidos_categoria", "sem")} className="rounded text-left underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{n === 1 ? "1 pedido está sem categoria e fica fora desta conta." : `${n} pedidos estão sem categoria e ficam fora desta conta.`}</button>;
}
