import { useMemo } from "react";
import { Link, Navigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { useAcessoHub } from "@/components/catalogo/dados";
import { BotaoContato } from "@/components/app-parceiro/FalarComWise";
import { useClientes, useGanhos, type DadosGanhos, type ItemGanho, type TabelaComissao } from "@/components/app-parceiro/dados";
import { COMISSAO } from "@/components/app-parceiro/jornada";
import { Aviso } from "@/components/kit/Aviso";
import { BotaoEsconderValores, Dinheiro } from "@/components/kit/Dinheiro";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { useMeuParceiro } from "@/components/portal/dados";
import { diaCurto, moedaInteira } from "@/lib/formato";

// Comissões (01/2027): saiu de Clientes indicados e virou aba de todo parceiro. Em cima, quanto falta cair e em que ponto está; depois o
// extrato, cliente por cliente, e como o pagamento acontece. Antes da primeira comissão a tela explica, sem número inventado: os valores de
// "Quanto rende" vêm da tabela do banco, a mesma de Indicar. Todos os totais chegam prontos de parceiro_ganhos.
const caixa = "rounded-[22px] border border-border bg-card p-5 sm:p-7";
const PARCELA: Record<string, string> = { pontual: "Projeto", continuo: "Primeira mensalidade" };

export default function Comissoes() {
  const q = useGanhos();
  const parceiro = useMeuParceiro();
  const acesso = useAcessoHub();
  const p = parceiro.data;
  // O cliente de um parceiro ganha a aba quando os termos e a prova estão feitos; antes disso, o caminho é esse
  if (acesso.data?.pode_ser_parceiro && !acesso.data.parceiro_aberto) return <Navigate to="/parceiro/tornar-se-parceiro" replace />;
  const erro = q.error ?? parceiro.error;
  return (
    <div>
      <Cabecalho titulo="Comissões" descricao="Quanto você tem a receber pelos clientes que indicou, e o que falta para o dinheiro cair?" />
      {q.isLoading || parceiro.isLoading ? <EsqueletoTela blocos={["h-56", "h-72"]} rotulo="Carregando as comissões" />
        : erro || !q.data || !p ? <ErroCarga erro={erro ?? "Empresa não encontrada."} aoTentar={() => { q.refetch(); parceiro.refetch(); }} />
        : <Conteudo d={q.data} empresa={p.nome_fantasia} institucional={p.tipo_parceria === "institucional"} />}
    </div>
  );
}

function Conteudo({ d, empresa, institucional }: { d: DadosGanhos; empresa: string; institucional: boolean }) {
  // A parceria institucional não tem comissão nos termos; se houver uma registrada, ela aparece como a de qualquer parceiro
  if (d.itens.length === 0 && (institucional || !d.resumo.recebe_comissao)) {
    return (
      <div className="max-w-3xl">
        <Aviso titulo="A sua parceria não tem comissão" botao="Ver os meus termos" para="/parceiro/contrato">
          A parceria da {empresa} com a Wise é institucional: você apresenta empresas, elas recebem o trabalho da Wise, e não há pagamento por indicação. Se um dia isso mudar nos termos, os valores aparecem aqui.
        </Aviso>
      </div>
    );
  }
  return (
    <div className="space-y-8">
      {d.itens.length > 0 ? <><Resumo d={d} empresa={empresa} /><Extrato itens={d.itens} /></> : (
        <Aviso titulo="A sua primeira comissão aparece aqui" botao={d.resumo.abertos ? "Ver os meus clientes" : "Indicar um cliente"} para={d.resumo.abertos ? "/parceiro/clientes" : "/parceiro/indicar"}>
          {d.resumo.abertos
            ? <>Você tem {d.resumo.abertos === 1 ? "1 cliente em conversa" : `${d.resumo.abertos} clientes em conversa`} com a Wise. Quando um deles fechar, o valor entra nesta tela.</>
            : "Você apresenta uma empresa que precisa vender mais e a Wise conduz a venda. Quando ela fechar, o valor entra nesta tela."}
        </Aviso>
      )}
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
        <ComoFunciona />
        {!institucional && d.tabela && <QuantoRende t={d.tabela} />}
      </div>
    </div>
  );
}

function Resumo({ d, empresa }: { d: DadosGanhos; empresa: string }) {
  const r = d.resumo;
  const partes: [string, number, string][] = [
    ["A caminho", r.aguardando, r.aguardando > 0 ? "O cliente fechou. Falta o pagamento dele compensar." : "Nenhum fechamento esperando compensar."],
    ["Liberado", r.liberado, r.falta_nota > 0 ? "Falta a sua nota fiscal." : r.liberado > 0 ? "A Wise já tem a sua nota." : "Nada esperando nota ou pagamento."],
    ["Já recebido", r.recebido, r.recebido > 0 ? "Pago na conta da sua empresa." : "Nenhum pagamento ainda."],
  ];
  return (
    <section aria-labelledby="t-receber" className={caixa}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="t-receber" className="text-[0.9375rem] font-medium text-muted-foreground">A receber</h2>
          <p className="mt-1.5 font-display text-[clamp(2rem,10vw,3rem)] font-bold leading-none tracking-[-0.03em]"><Dinheiro valor={r.a_receber} /></p>
        </div>
        <BotaoEsconderValores className="-mr-2 -mt-2" />
      </div>
      {r.falta_nota > 0 && (
        <div className="mt-6 flex flex-col gap-4 rounded-[18px] bg-muted/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="text-[0.9375rem] leading-relaxed"><strong className="font-semibold"><Dinheiro valor={r.falta_nota} /> esperam a sua nota.</strong> Mande a nota fiscal, ou a fatura se a empresa for de fora do Brasil.</p>
          <BotaoContato size="lg" className="shrink-0" contato={d.contato} rotulo="Mandar a nota fiscal" texto={`Olá! Aqui é da ${empresa}. Segue a nota fiscal da minha comissão.`} />
        </div>
      )}
      <dl className="mt-6 grid border-t border-border max-sm:divide-y max-sm:divide-border sm:grid-cols-3 sm:gap-6 sm:pt-6">
        {partes.map(([rotulo, valor, texto]) => (
          <div key={rotulo} className="max-sm:py-4 max-sm:last:pb-0">
            <dt className="text-sm text-muted-foreground">{rotulo}</dt>
            <dd className="mt-1 text-xl font-semibold tracking-[-0.015em]"><Dinheiro valor={valor} /></dd>
            <dd className="mt-1 text-[0.8125rem] leading-snug text-muted-foreground">{texto}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Extrato({ itens }: { itens: ItemGanho[] }) {
  // Os logos já estão na lista de clientes; sem ela, ficam as iniciais
  const clientes = useClientes().data?.clientes;
  const grupos = useMemo(() => {
    const m = new Map<string, ItemGanho[]>();
    for (const i of itens) m.set(i.cliente_id, [...(m.get(i.cliente_id) ?? []), i]);
    return [...m.values()];
  }, [itens]);
  return (
    <section aria-labelledby="t-extrato">
      <h2 id="t-extrato" className="mb-3 px-1 text-xl font-semibold tracking-[-0.015em]">Extrato por cliente</h2>
      <ul className="overflow-hidden rounded-[22px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">
        {grupos.map((g) => (
          <li key={g[0].cliente_id}>
            <Link to={`/parceiro/clientes/${g[0].cliente_id}`} className="flex min-h-[3.75rem] items-center gap-3 px-4 pt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6 [@media(hover:hover)]:hover:underline">
              <AvatarEmpresa nome={g[0].cliente} caminho={clientes?.find((c) => c.id === g[0].cliente_id)?.logo_caminho ?? null} className="rounded-[12px]" />
              <span className="min-w-0 flex-1 break-words font-semibold leading-snug">{g[0].cliente}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
            <ul className="px-4 pb-4 pt-1 sm:px-6">{g.map((i) => <Item key={i.id} i={i} />)}</ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Item({ i }: { i: ItemGanho }) {
  const parte = i.parcela ? PARCELA[i.parcela] : undefined;
  const conta = i.percentual ? `${Number(i.percentual).toLocaleString("pt-BR")}%${i.base ? ` sobre: ${i.base.toLowerCase()}` : ""}` : null;
  return (
    <li className="flex items-start justify-between gap-4 py-2.5 text-[0.9375rem]">
      <span className="min-w-0">
        <span className="block break-words">{parte ? `${parte}, ${i.destino}` : i.destino}</span>
        {conta && <span className="block text-[0.8125rem] leading-snug text-muted-foreground">{conta}</span>}
      </span>
      <span className="shrink-0 text-right">
        <Dinheiro valor={i.valor} className="block font-semibold" />
        <span className="text-[0.8125rem] text-muted-foreground">{i.estado === "paga" && i.em ? `Paga em ${diaCurto(i.em)}` : COMISSAO[i.estado].curto}</span>
      </span>
    </li>
  );
}

const PASSOS: [string, string][] = [
  ["O cliente fecha com a Wise", "A comissão é calculada e aparece aqui como A caminho."],
  ["O pagamento dele compensa", "A comissão passa para Liberada e a Wise avisa você."],
  ["Você manda a nota fiscal", "Pelo WhatsApp, para quem atende você na Wise. Fora do Brasil, vale a fatura."],
  ["O dinheiro cai", "Na conta da sua empresa, e o extrato mostra a data."],
];

function ComoFunciona() {
  return (
    <section aria-labelledby="t-como" className={caixa}>
      <h2 id="t-como" className="text-xl font-semibold tracking-[-0.015em]">Como o dinheiro chega</h2>
      <ol className="mt-5 space-y-5">{PASSOS.map(([titulo, texto], n) => (
        <li key={titulo} className="flex gap-3.5">
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold tabular-nums">{n + 1}</span>
          <div className="min-w-0"><p className="text-[0.9375rem] font-medium leading-7">{titulo}</p><p className="text-sm leading-relaxed text-muted-foreground">{texto}</p></div>
        </li>
      ))}</ol>
    </section>
  );
}

function QuantoRende({ t }: { t: TabelaComissao }) {
  const linhas: [string, number][] = [["Projeto de 1 mês", t.projeto_1_mes], ["Projeto de 2 meses", t.projeto_2_meses], ["Projeto contínuo", t.continuo], ["Contínuo com acompanhamento semanal", t.continuo_semanal]];
  const pct = (n: number) => `${Number(n).toLocaleString("pt-BR")}%`;
  return (
    <section aria-labelledby="t-rende" className={caixa}>
      <h2 id="t-rende" className="text-xl font-semibold tracking-[-0.015em]">Quanto rende cada cliente</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">Na Wise Makers: {pct(t.pct_projeto)} do projeto de escopo fechado e {pct(t.pct_continuo)} da primeira mensalidade do contínuo.</p>
      <dl className="mt-4 divide-y divide-border">{linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className="flex items-baseline justify-between gap-4 py-3 text-[0.9375rem]"><dt className="min-w-0">{rotulo}</dt><dd className="shrink-0 font-semibold tabular-nums">{moedaInteira(valor)}</dd></div>
      ))}</dl>
      <Link to="/parceiro/regras" className="mt-2 inline-flex min-h-11 items-center text-[0.9375rem] font-medium text-menta-400 underline-offset-4 hover:underline">Ver todas as regras</Link>
    </section>
  );
}
