import { lazy, Suspense, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas } from "@/components/kit/Lista";
import { ListaDoNumero } from "@/components/resultados/ListaDoNumero";
import { Barras, Legenda, LinhaNumero, Poucos, Secao, Variacao, cartao } from "@/components/resultados/Partes";
import { AbrirLista, CAMINHO, Comparar, PERIODOS, dinheiro, mesAno, plural, useAbrirLista, useResultados, type DadosClientes, type DadosDinheiro, type DadosGeral, type DadosParceiros, type Dias, type Par } from "@/components/resultados/dados";
import { Skeleton } from "@/components/ui/skeleton";
import { data, diaCurto, numeroBr } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Resultados da Gestão (31/12/2026), em uma página só, sem abas. Pergunta: "O programa está dando resultado?".
// De cima para baixo: a resposta em uma frase com quatro números do período, o caminho até o contrato desde o começo, quem indicou e a
// consultoria. O período (?dias=) e a lista aberta (?lista= e ?item=) ficam na URL. As contas vêm prontas do banco (migração 108).
const Colunas = lazy(() => import("@/components/resultados/Graficos"));
const SERIES = [{ chave: "indicados", nome: "Clientes indicados", cor: "--chart-muted" }, { chave: "contratos", nome: "Contratos", cor: "--chart-1" }];
const NOMES_DO_PERIODO: Record<Dias, string> = { "30": "nos últimos 30 dias", "90": "nos últimos 3 meses", "180": "nos últimos 6 meses", "365": "nos últimos 12 meses" };

export default function Resultados() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const dias = (PERIODOS.find((p) => p.id === params.get("dias"))?.id ?? "90") as Dias;
  const geral = useResultados("geral", dias, isParcerias);
  const parceiros = useResultados("parceiros", dias, isParcerias);
  const clientes = useResultados("clientes", dias, isParcerias);
  const pagas = useResultados("dinheiro", dias, isParcerias);
  const todas = [geral, parceiros, clientes, pagas];
  const erro = todas.find((q) => q.error)?.error;

  const com = (muda: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    ["lista", "item", "ver"].forEach((k) => p.delete(k));
    Object.entries(muda).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    return p;
  };
  const cab = <Cabecalho titulo="Resultados" descricao="O programa está dando resultado?" />;
  if (!isParcerias) return <div>{cab}<Vazio titulo="Sem permissão">Só a Gestão vê os resultados.</Vazio></div>;

  const g = geral.data?.dados as DadosGeral | undefined, pa = parceiros.data?.dados as DadosParceiros | undefined;
  const cl = clientes.data?.dados as DadosClientes | undefined, di = pagas.data?.dados as DadosDinheiro | undefined;
  return (
    <div>
      {cab}
      {erro ? <ErroCarga erro={erro} aoTentar={() => todas.forEach((q) => q.error && q.refetch())} />
        : !g || !pa || !cl || !di ? <EsqueletoTela blocos={["h-56", "h-80", "h-64"]} rotulo="Carregando os resultados" />
        : (
          <AbrirLista.Provider value={(chave, item) => setParams(com({ lista: chave, item: item ?? null }))}>
            <Comparar.Provider value={{ comparacao: geral.data!.periodo.comparacao, antes: `os ${PERIODOS.find((p) => p.id === dias)!.rotulo} anteriores` }}>
              <div className="space-y-5">
                <Resposta g={g} pa={pa} di={di} dias={dias} desde={geral.data!.periodo.programa_desde}
                  periodo={<Segmentado<Dias> rotulo="Período" className="w-full shrink-0 [&>button]:min-h-10 [&>button]:whitespace-nowrap max-sm:[&>button]:px-1 lg:w-auto lg:[&>button]:min-w-[5.5rem]" opcoes={[...PERIODOS]} valor={dias} onChange={(v) => setParams(com({ dias: v }), { replace: true })} />} />
                <CaminhoAteOContrato g={g} />
                <MesAMes g={g} />
                <div className="grid items-start gap-5 lg:grid-cols-2">
                  <QuemIndicou pa={pa} dias={dias} />
                  <NaConsultoria cl={cl} />
                </div>
              </div>
            </Comparar.Provider>
          </AbrirLista.Provider>
        )}
      <ListaDoNumero chave={params.get("lista")} item={params.get("item")} dias={dias} aoFechar={() => setParams(com({}), { replace: true })} />
    </div>
  );
}

function Resposta({ g, pa, di, dias, desde, periodo }: { g: DadosGeral; pa: DadosParceiros; di: DadosDinheiro; dias: Dias; desde: string | null; periodo: ReactNode }) {
  const abrir = useAbrirLista();
  const c = g.contratos;
  const indicados = g.caminho.passos.find((p) => p.chave === "indicado")?.novos ?? 0;
  const frase = c.atual ? `${plural(c.atual, "cliente indicado fechou", "clientes indicados fecharam")} contrato` : indicados ? `${plural(indicados, "cliente indicado", "clientes indicados")}, nenhum contrato ainda` : "Nenhum cliente indicado";
  const itens: { rotulo: string; valor: string; texto: string; par?: Par; lista: string; formato?: (v: number) => string }[] = [
    { rotulo: "Empresas novas", valor: String(pa.entraram.atual), texto: "entraram no programa", par: pa.entraram, lista: "parceiros_entraram" },
    { rotulo: "Clientes indicados", valor: String(indicados), texto: pa.indicaram.atual ? `por ${plural(pa.indicaram.atual, "parceiro", "parceiros")}` : "ninguém indicou", lista: "clientes_indicados" },
    { rotulo: "Contratos fechados", valor: String(c.atual), texto: c.atual ? (c.valor > 0 ? `${dinheiro(c.valor)} em vendas` : "falta informar o valor") : "por clientes indicados", par: c, lista: "contratos" },
    { rotulo: "Comissões pagas", valor: dinheiro(di.paga.atual), texto: di.a_pagar.n ? `${dinheiro(di.a_pagar.valor)} a pagar hoje` : "nada a pagar hoje", par: di.paga, lista: "comissoes_pagas", formato: dinheiro },
  ];
  return (
    <section aria-labelledby="t-resposta" className={cn(cartao, "overflow-hidden")}>
      <div className="flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h2 id="t-resposta" className="text-balance text-2xl font-semibold leading-tight tracking-[-0.022em] sm:text-[1.75rem]">{frase}</h2>
          <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            {NOMES_DO_PERIODO[dias].replace(/^n/, "N")}.{c.na_mesa > 0 && ` Hoje, ${plural(c.na_mesa, "cliente está", "clientes estão")} com a proposta na mão.`}{desde && ` O programa começou em ${data(desde)}.`}
          </p>
        </div>
        {periodo}
      </div>
      <ul className="grid grid-cols-2 gap-px border-t border-border bg-border lg:grid-cols-4">
        {itens.map((i) => (
          <li key={i.rotulo} className="min-w-0 bg-card">
            <button type="button" onClick={() => abrir(i.lista)} className="flex h-full w-full flex-col p-4 text-left transition-colors duration-100 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:p-6 [@media(hover:hover)]:hover:bg-muted/50">
              <span className="flex w-full items-start justify-between gap-1 text-[0.875rem] leading-snug">{i.rotulo}<ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /></span>
              <span className={cn("mt-2 whitespace-nowrap font-bold leading-none tracking-[-0.03em] tabular-nums", i.valor.length > 6 ? "text-[1.5rem] sm:text-[1.75rem]" : "text-[2.25rem] sm:text-[2.75rem]")}>{i.valor}</span>
              <span className="mt-2 block text-[0.8125rem] leading-snug text-muted-foreground">{i.texto}</span>
              {i.par && <Variacao par={i.par} formato={i.formato} />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Só as etapas que dizem alguma coisa a quem lê de fora. "Já indicaram" fica em Quem indicou, com o nome de cada um
function CaminhoAteOContrato({ g }: { g: DadosGeral }) {
  const barras = (chaves: string[]) => g.caminho.passos.filter((p) => chaves.includes(p.chave))
    .map((p) => ({ chave: p.chave, nome: CAMINHO[p.chave].nome, n: p.total, lista: CAMINHO[p.chave].lista, item: p.chave }));
  return (
    <Secao titulo="Até onde cada um chegou" texto="Desde o começo do programa. Toque em uma linha para ver os nomes.">
      <div className="grid gap-x-14 gap-y-7 lg:grid-cols-2">
        <div className="min-w-0"><h3 className="mb-1 text-[0.9375rem] font-semibold">As empresas do programa</h3><Barras itens={barras(["entrou", "termos", "apto"])} /></div>
        <div className="min-w-0"><h3 className="mb-1 text-[0.9375rem] font-semibold">Os clientes que elas indicaram</h3><Barras itens={barras(["indicado", "reuniao", "proposta", "contrato"])} /></div>
      </div>
    </Secao>
  );
}

// Com um mês só não existe tendência para mostrar: o gráfico entra a partir do segundo mês com movimento
function MesAMes({ g }: { g: DadosGeral }) {
  if (g.serie.filter((m) => m.indicados + m.contratos > 0).length < 2) return null;
  return (
    <Secao titulo="Mês a mês" texto="Clientes indicados e contratos fechados nos últimos 12 meses." tabela={{ cabecalho: ["Mês", "Indicados", "Contratos"], linhas: g.serie.map((m) => [mesAno(m.mes), m.indicados, m.contratos]) }}>
      <Legenda itens={SERIES} />
      <Suspense fallback={<Skeleton className="h-[220px] w-full sm:h-[260px]" />}>
        <Colunas dados={g.serie} series={SERIES} formato={(v) => v.toLocaleString("pt-BR")} resumo={`Clientes indicados e contratos por mês: ${g.serie.map((m) => `${mesAno(m.mes)}, ${m.indicados} e ${m.contratos}`).join("; ")}`} />
      </Suspense>
    </Secao>
  );
}

function QuemIndicou({ pa, dias }: { pa: DadosParceiros; dias: Dias }) {
  return (
    <Secao titulo="Quem indicou" texto={`Parceiros que trouxeram clientes ${NOMES_DO_PERIODO[dias]}.`}>
      {!pa.ranking.length ? <Poucos>Ninguém indicou neste período.</Poucos> : (
        <GrupoLinhas>
          {pa.ranking.map((p) => (
            <LinhaNumero key={p.id} to={`/app/parceiros/${p.id}`} titulo={p.nome} detalhe={p.nivel} frente={<AvatarEmpresa nome={p.nome} caminho={p.logo} tamanho="sm" />}
              forte={plural(p.indicou, "cliente", "clientes")} fraco={p.fechou ? plural(p.fechou, "contrato", "contratos") : "nenhum contrato"} />
          ))}
        </GrupoLinhas>
      )}
    </Secao>
  );
}

function NaConsultoria({ cl }: { cl: DadosClientes }) {
  const v = cl.vendas;
  const vendas = v.empresas && v.variacao !== null
    ? `As vendas ${v.variacao >= 0 ? "subiram" : "caíram"} ${numeroBr(Math.abs(v.variacao))}% em ${plural(v.empresas, "empresa", "empresas")}, comparando antes e depois do plano.`
    : "Quando as empresas informarem as vendas de antes e de depois do plano, a comparação aparece aqui.";
  return (
    <Secao titulo="Na consultoria" texto="Quanto cada cliente já fez do plano." rodape={cl.lista.length ? vendas : undefined}>
      {!cl.lista.length ? <Poucos>Nenhum cliente está na consultoria agora.</Poucos> : (
        <GrupoLinhas>
          {cl.lista.map((e) => (
            <LinhaNumero key={e.id} to={`/app/hub/empresas/${e.id}`} titulo={e.nome} detalhe={e.ultimo_uso ? `Usou o portal em ${diaCurto(e.ultimo_uso)}` : "Ainda não usou o portal"} frente={<AvatarEmpresa nome={e.nome} caminho={e.logo} tamanho="sm" />}
              forte={`${e.feitas} de ${e.tarefas} tarefas`} fraco={e.vencidas ? plural(e.vencidas, "atrasada", "atrasadas") : "em dia"} />
          ))}
        </GrupoLinhas>
      )}
    </Secao>
  );
}
