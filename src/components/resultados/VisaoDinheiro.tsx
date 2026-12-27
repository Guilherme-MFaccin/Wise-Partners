import { lazy, Suspense } from "react";
import { GrupoLinhas } from "@/components/kit/Lista";
import { Skeleton } from "@/components/ui/skeleton";
import { diaCurto, moeda, moedaInteira, numeroBr } from "@/lib/formato";
import { dinheiro, ESTADOS, mesAno, plural, type DadosDinheiro } from "./dados";
import { Barras, Heroi, Indicadores, Legenda, LinhaNumero, Poucos, Secao, Variacao } from "./Partes";

// Dinheiro: o que os clientes indicados contrataram, o que o programa já pagou e o que falta pagar.
const Colunas = lazy(() => import("./Graficos"));
const reais = (v: number) => moedaInteira(Math.round(v));
const CONTRATOS = [{ chave: "contratos", nome: "Contratos", cor: "--chart-1" }];
const PAGAS = [{ chave: "parceiro", nome: "Ao parceiro", cor: "--chart-1" }, { chave: "time", nome: "Ao gerente da conta", cor: "--chart-2" }];

export function VisaoDinheiro({ d, dias }: { d: DadosDinheiro; dias: string }) {
  const r = d.sobre_receita;
  const vendeu = d.serie.some((m) => m.contratos > 0);
  const pagou = d.serie.some((m) => m.parceiro + m.time > 0);
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Heroi className="lg:col-span-5" rotulo={`Vendas a clientes indicados, ${dias}`} valor={dinheiro(d.contratos.atual)} lista="contratos">
        <Variacao par={d.contratos} formato={dinheiro} />
        <p className="text-[0.9375rem] leading-relaxed">{d.contratos.n ? `${plural(d.contratos.n, "contrato fechado", "contratos fechados")}.` : "Nenhum contrato fechado no período."}{d.contratos.sem_valor > 0 && ` ${plural(d.contratos.sem_valor, "está sem o valor", "estão sem o valor")} e não entra na soma.`}</p>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">Vale o que foi informado no fechamento: a venda pontual mais a primeira mensalidade. Os meses seguintes não entram.</p>
      </Heroi>
      <Indicadores className="lg:col-span-7" itens={[
        { rotulo: "Comissões a pagar hoje", valor: dinheiro(d.a_pagar.valor), detalhe: d.a_pagar.n ? plural(d.a_pagar.n, "comissão liberada", "comissões liberadas") : "nada liberado", lista: "comissoes_a_pagar", alerta: d.a_pagar.valor > 0 },
        { rotulo: "Comissões pagas no período", valor: dinheiro(d.paga.atual), detalhe: <Variacao par={d.paga} formato={dinheiro} />, lista: "comissoes_pagas" },
        { rotulo: "Comissão sobre as vendas", valor: r.taxa === null ? "Sem contrato" : `${numeroBr(r.taxa)}%`, detalhe: r.taxa === null ? "falta um contrato com valor no período" : `${reais(r.comissao)} em ${plural(r.contratos, "contrato", "contratos")} do período`, lista: r.taxa === null ? undefined : "contratos" },
        { rotulo: "A receber de parceiros", valor: dinheiro(d.receber.valor), detalhe: d.receber.n ? `${plural(d.receber.n, "comissão", "comissões")} de quem a Wise indicou` : "nada a receber", lista: "comissoes_receber" },
      ]} />

      <Secao className="lg:col-span-6" titulo="Vendas por mês" texto="Pela data do contrato, nos últimos 12 meses." tabela={vendeu ? { cabecalho: ["Mês", "Contratos", "Valor"], linhas: d.serie.map((m) => [mesAno(m.mes), m.n, moeda(m.contratos)]) } : undefined}>
        {!vendeu ? <Poucos>Nenhum contrato com valor nos últimos 12 meses. O gráfico aparece com o primeiro.</Poucos> : (
          <Suspense fallback={<Skeleton className="h-[220px] w-full sm:h-[260px]" />}>
            <Colunas dados={d.serie} series={CONTRATOS} dinheiro formato={reais} resumo={`Vendas a clientes indicados por mês: ${d.serie.map((m) => `${mesAno(m.mes)}, ${reais(m.contratos)}`).join("; ")}`} />
          </Suspense>
        )}
      </Secao>
      <Secao className="lg:col-span-6" titulo="Comissões pagas por mês" texto="Pela data do pagamento, nos últimos 12 meses." tabela={pagou ? { cabecalho: ["Mês", "Parceiro", "Gerente"], linhas: d.serie.map((m) => [mesAno(m.mes), moeda(m.parceiro), moeda(m.time)]) } : undefined}>
        {!pagou ? <Poucos>Nenhuma comissão foi paga nos últimos 12 meses. O gráfico aparece com o primeiro pagamento.</Poucos> : (
          <>
            <Legenda itens={PAGAS} />
            <Suspense fallback={<Skeleton className="h-[220px] w-full sm:h-[260px]" />}>
              <Colunas dados={d.serie} series={PAGAS} empilhar dinheiro formato={reais} resumo={`Comissões pagas por mês: ${d.serie.map((m) => `${mesAno(m.mes)}, ${reais(m.parceiro)} ao parceiro e ${reais(m.time)} ao gerente`).join("; ")}`} />
            </Suspense>
          </>
        )}
      </Secao>

      <Secao className="lg:col-span-7" titulo="Em que ponto cada comissão está" texto="Todas as comissões do programa, do cliente em andamento ao pagamento. Soma a parte do parceiro e a do gerente."
        tabela={{ cabecalho: ["Situação", "Comissões", "Parceiro", "Gerente"], linhas: d.estados.map((e) => [ESTADOS[e.chave].nome, e.n, moeda(e.parceiro), moeda(e.time)]) }}>
        <Barras maximo={Math.max(1, ...d.estados.map((e) => e.parceiro + e.time))} itens={d.estados.map((e) => ({ chave: e.chave, nome: ESTADOS[e.chave].nome, n: e.parceiro + e.time, valor: e.chave === "aguardando_fechamento" ? `${e.n.toLocaleString("pt-BR")} sem valor` : reais(e.parceiro + e.time),
          detalhe: `${ESTADOS[e.chave].detalhe}${e.n && e.chave !== "aguardando_fechamento" ? ` ${plural(e.n, "comissão", "comissões")}.` : ""}`, lista: "comissoes_estado", item: e.chave, cor: e.chave === "a_pagar" || e.chave === "nf_recebida" ? "alerta" : e.chave === "paga" ? "principal" : "neutra" }))} />
      </Secao>
      <Secao className="lg:col-span-5" titulo="Últimos contratos">
        {!d.ultimos.length ? <Poucos>Nenhum cliente indicado fechou contrato ainda.</Poucos> : (
          <GrupoLinhas>
            {d.ultimos.map((c) => <LinhaNumero key={c.id} to={`/app/oportunidades/o/${c.id}`} titulo={c.cliente} detalhe={`Indicado por ${c.parceiro}`}
              forte={c.valor === null ? "Sem valor" : moedaInteira(c.valor)} fraco={diaCurto(c.data)} />)}
          </GrupoLinhas>
        )}
      </Secao>
    </div>
  );
}
