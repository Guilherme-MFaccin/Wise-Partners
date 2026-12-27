import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Coins, Handshake, ShoppingBag, TriangleAlert, Users, UsersRound, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { moedaInteira } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { dinheiro, CAMINHO, mesAno, plural, useAbrirLista, type DadosGeral, type PassoCaminho, type Visao } from "./dados";
import { Heroi, Legenda, Secao, Variacao, cartao } from "./Partes";

// Visão geral: o número que resume o programa, o caminho inteiro com o ponto onde trava e os cinco lados do negócio.
const Colunas = lazy(() => import("./Graficos"));
const SERIES = [{ chave: "indicados", nome: "Clientes indicados", cor: "--chart-muted" }, { chave: "contratos", nome: "Contratos", cor: "--chart-1" }];

export function VisaoGeral({ d, dias, irPara }: { d: DadosGeral; dias: string; irPara: (v: Visao) => string }) {
  const c = d.contratos;
  const indicados = d.caminho.passos.find((p) => p.chave === "indicado")?.novos ?? 0;
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Heroi className="lg:col-span-4" rotulo={`Contratos de clientes indicados, ${dias}`} valor={c.atual.toLocaleString("pt-BR")} lista="contratos">
        <Variacao par={c} />
        <p className="text-[0.9375rem] leading-relaxed">
          {c.atual === 0 ? "Nenhum cliente indicado fechou neste período." : c.valor > 0 ? `${moedaInteira(c.valor)} em vendas fechadas.` : "Falta informar o valor desses contratos."}
          {c.valor > 0 && c.sem_valor > 0 && ` ${plural(c.sem_valor, "contrato está", "contratos estão")} sem valor.`}
        </p>
        <ul className="mt-auto divide-y divide-border pt-3">
          <Atalho lista="caminho_clientes" item="contrato" rotulo="Fecharam desde o começo" valor={!c.indicados ? "Nenhum indicado" : c.conversao !== null ? `${c.conversao}% dos indicados` : `${c.fecharam} de ${c.indicados} indicados`} />
          <Atalho lista="clientes_na_mesa" rotulo="Com proposta na mesa" valor={plural(c.na_mesa, "cliente", "clientes")} />
        </ul>
      </Heroi>

      <Secao className="lg:col-span-8" titulo={`${plural(indicados, "cliente indicado", "clientes indicados")} e ${c.atual ? plural(c.atual, "contrato", "contratos") : "nenhum contrato"} em ${dias}`} texto="Mês a mês, nos últimos 12 meses."
        tabela={{ cabecalho: ["Mês", "Indicados", "Contratos"], linhas: d.serie.map((m) => [mesAno(m.mes), m.indicados, m.contratos]) }}>
        <Legenda itens={SERIES} />
        <Suspense fallback={<Skeleton className="h-[220px] w-full sm:h-[260px]" />}>
          <Colunas dados={d.serie} series={SERIES} formato={(v) => v.toLocaleString("pt-BR")} resumo={`Clientes indicados e contratos por mês: ${d.serie.map((m) => `${mesAno(m.mes)}, ${m.indicados} e ${m.contratos}`).join("; ")}`} />
        </Suspense>
      </Secao>

      <Caminho d={d} dias={dias} />
      <Lados d={d} irPara={irPara} />
    </div>
  );
}

function Atalho({ lista, item, rotulo, valor }: { lista: string; item?: string; rotulo: string; valor: string }) {
  const abrir = useAbrirLista();
  return (
    <li>
      <button type="button" onClick={() => abrir(lista, item)} className="group flex min-h-12 w-full items-center gap-2 rounded-[10px] py-2 text-left text-[0.9375rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 flex-1 text-muted-foreground">{rotulo}</span>
        <span className="shrink-0 font-semibold tabular-nums">{valor}</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </li>
  );
}

function Caminho({ d, dias }: { d: DadosGeral; dias: string }) {
  const { passos, trava, frase, saidas } = d.caminho;
  const notas = [
    saidas.empresas && plural(saidas.empresas, "empresa saiu do programa", "empresas saíram do programa"),
    saidas.clientes_perdidos && plural(saidas.clientes_perdidos, "cliente não seguiu", "clientes não seguiram"),
    saidas.clientes_pausa && plural(saidas.clientes_pausa, "cliente está em pausa", "clientes estão em pausa"),
    saidas.indicou_antes && plural(saidas.indicou_antes, "empresa indicou antes de ficar apta e não conta em Já indicaram", "empresas indicaram antes de ficarem aptas e não contam em Já indicaram"),
  ].filter(Boolean);
  return (
    <Secao className="lg:col-span-12" titulo={frase} texto={`O caminho do dinheiro desde o começo do programa. O número menor mostra o que aconteceu em ${dias}. Toque em uma etapa para ver quem está nela.`}
      tabela={{ cabecalho: ["Etapa", "Total", "Da etapa anterior", `Em ${dias}`], linhas: passos.map((p) => [CAMINHO[p.chave].nome, p.total, passagem(p) || "Começo", p.novos]) }}
>
      <div className="grid gap-x-12 gap-y-7 lg:grid-cols-2">
        <Metade titulo="O parceiro" passos={passos.filter((p) => p.lado === "parceiro")} trava={trava} />
        <Metade titulo="O cliente que ele indica" passos={passos.filter((p) => p.lado === "cliente")} trava={trava} className="lg:row-span-2" />
        <div className="self-end rounded-[14px] bg-muted/50 p-4 text-[0.875rem] leading-relaxed text-muted-foreground">
          <h3 className="font-semibold text-foreground">Como contamos</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {notas.map((t) => <li key={String(t)}>{t}.</li>)}
            <li>Quem fez o diagnóstico sozinho pelo link conta como reunião feita.</li>
          </ul>
        </div>
      </div>
    </Secao>
  );
}

const passagem = (p: PassoCaminho) => (p.base === null || p.base === 0 ? "" : p.taxa !== null ? `${p.taxa}%` : `${p.total} de ${p.base}`);

function Metade({ titulo, passos, trava, className }: { titulo: string; passos: PassoCaminho[]; trava: string | null; className?: string }) {
  const abrir = useAbrirLista();
  const max = Math.max(1, ...passos.map((p) => p.total));
  return (
    <div className={cn("min-w-0", className)}>
      <h3 className="mb-1 text-[0.9375rem] font-semibold">{titulo}</h3>
      <ol className="-mx-2">
        {passos.map((p, i) => {
          const aqui = p.chave === trava;
          return (
            <li key={p.chave}>
              <button type="button" onClick={() => abrir(CAMINHO[p.chave].lista, p.chave)}
                className={cn("block w-full rounded-[14px] px-2 py-2.5 text-left transition-colors duration-100 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:bg-muted/60", aqui && "bg-[hsl(var(--warning)/0.1)]")}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-[0.9375rem] font-medium leading-snug">{CAMINHO[p.chave].nome}</span>
                  <span className="shrink-0 text-[1.125rem] font-semibold tabular-nums">{p.total.toLocaleString("pt-BR")}</span>
                </span>
                <span aria-hidden className="mt-1.5 block h-2.5 rounded-[4px] bg-muted">
                  <span className={cn("block h-full rounded-[4px]", aqui ? "bg-[hsl(var(--chart-3))]" : "bg-[hsl(var(--chart-1))]")} style={{ width: `${Math.max(p.total ? 1.5 : 0, (100 * p.total) / max)}%` }} />
                </span>
                <span className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 text-[0.8125rem] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    {aqui && <TriangleAlert className="size-3.5 text-[hsl(var(--warning))]" aria-hidden />}
                    {aqui ? <span className="font-medium text-foreground">Trava aqui: {passagem(p)} {p.taxa !== null ? "passam" : ""}</span> : passagem(p) ? `${passagem(p)} da etapa anterior` : i ? "Ninguém na etapa anterior" : "Começo do caminho"}
                  </span>
                  {p.novos > 0 && <span className="tabular-nums">+{p.novos.toLocaleString("pt-BR")} no período</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Lados({ d, irPara }: { d: DadosGeral; irPara: (v: Visao) => string }) {
  const l = d.lados;
  const itens: { id: Visao; icone: LucideIcon; nome: string; valor: string; texto: string; alerta?: string }[] = [
    { id: "parceiros", icone: Handshake, nome: "Parceiros", valor: `${l.indicando} de ${l.aptos}`, texto: "aptos indicaram nos últimos 90 dias" },
    { id: "clientes", icone: Users, nome: "Clientes dos parceiros", valor: l.clientes_abertos.toLocaleString("pt-BR"), texto: "em andamento", alerta: l.clientes_parados ? `${plural(l.clientes_parados, "parado", "parados")} há mais de 14 dias` : undefined },
    { id: "rfp", icone: ShoppingBag, nome: "Clientes da Wise", valor: l.pedidos_abertos.toLocaleString("pt-BR"), texto: l.pedidos_abertos === 1 ? "pedido de compra aberto" : "pedidos de compra abertos", alerta: l.fornecedores_esperando ? plural(l.fornecedores_esperando, "fornecedor sem responder", "fornecedores sem responder") : undefined },
    { id: "dinheiro", icone: Coins, nome: "Dinheiro", valor: dinheiro(l.a_pagar), texto: l.a_pagar_n ? `em ${plural(l.a_pagar_n, "comissão a pagar", "comissões a pagar")}` : "nenhuma comissão a pagar" },
    { id: "time", icone: UsersRound, nome: "Time", valor: l.vencidas.toLocaleString("pt-BR"), texto: l.vencidas === 1 ? "tarefa vencida" : "tarefas vencidas", alerta: l.esperando ? plural(l.esperando, "conversa sem resposta", "conversas sem resposta") : undefined },
  ];
  return (
    <section aria-labelledby="t-lados" className="lg:col-span-12">
      <h2 id="t-lados" className="mb-3 mt-2 px-1 text-[1.1875rem] font-semibold tracking-[-0.017em]">Hoje, por cada lado do programa</h2>
      <ul className={cn(cartao, "grid gap-px overflow-hidden bg-border lg:grid-cols-5")}>
        {itens.map((i) => (
          <li key={i.id} className="min-w-0 bg-card">
            <Link to={irPara(i.id)} className="flex h-full items-center gap-4 p-4 transition-colors duration-100 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:flex-col lg:items-start lg:gap-0 lg:p-5 [@media(hover:hover)]:hover:bg-muted/50">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted"><i.icone className="size-[1.125rem]" aria-hidden /></span>
              <span className="min-w-0 flex-1 lg:mt-4">
                <span className="block text-[0.8125rem] text-muted-foreground">{i.nome}</span>
                <span className="mt-0.5 block text-[1.375rem] font-bold leading-tight tracking-[-0.022em]">{i.valor}</span>
                <span className="block text-[0.8125rem] leading-snug text-muted-foreground">{i.texto}</span>
                {i.alerta && <span className="mt-1.5 flex items-start gap-1.5 text-[0.8125rem] font-medium leading-snug"><span aria-hidden className="mt-[0.35rem] size-1.5 shrink-0 rounded-full bg-[hsl(var(--warning))]" />{i.alerta}</span>}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground lg:hidden" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
