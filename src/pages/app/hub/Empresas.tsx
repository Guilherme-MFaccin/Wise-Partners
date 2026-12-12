import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Search } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { normalizarBusca } from "@/components/comum/NavegacaoSecoes";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Input } from "@/components/ui/input";
import { useEmpresasArea, type EmpresaArea } from "@/components/hub/consultoria/dados";
import { data as dataCurta, haQuanto } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Empresas clientes (11/12/2026): as empresas com área no portal, da consultoria e do formulário guiado.
// Pergunta: "Quais empresas estão usando o plano e quais pararam?". Usando = alguma atividade nos últimos 14 dias.

const DIAS_PARADA = 14;
type Origem = "todas" | "consultoria" | "solo";
type Uso = "usando" | "parou" | "sem_plano" | "preparo";

const origemDe = (e: EmpresaArea): "consultoria" | "solo" => (e.plano_origem ?? (e.caminho === "solo" ? "solo" : "consultoria"));
const atividadeDe = (e: EmpresaArea) => e.ultima_atividade ?? e.ultimo_acesso ?? null;

function usoDe(e: EmpresaArea): Uso {
  if (e.plano_situacao === "gerando" || e.plano_situacao === "rascunho") return "preparo";
  if (e.plano_situacao !== "publicado") return "sem_plano";
  const ult = atividadeDe(e);
  if (!ult) return "parou";
  return Date.now() - new Date(ult).getTime() <= DIAS_PARADA * 86_400_000 ? "usando" : "parou";
}

const USO: Record<Uso, { rotulo: string; tom: "menta" | "alerta" | "neutro" | "info" }> = {
  usando: { rotulo: "Usando", tom: "menta" },
  parou: { rotulo: "Parou", tom: "alerta" },
  preparo: { rotulo: "Plano em preparo", tom: "info" },
  sem_plano: { rotulo: "Sem plano", tom: "neutro" },
};
const ORIGEM_ROTULO = { consultoria: "Consultoria", solo: "Formulário guiado" } as const;

export default function Empresas() {
  const { isInterno } = useAuth();
  const consulta = useEmpresasArea(isInterno);
  const [busca, setBusca] = useState("");
  const [origem, setOrigem] = useState<Origem>("todas");
  const [uso, setUso] = useState<Uso | "todas" | "outras">("todas");

  const todas = useMemo(() => (consulta.data ?? []).map((e) => ({ e, origem: origemDe(e), uso: usoDe(e) })), [consulta.data]);
  const termo = normalizarBusca(busca);
  const filtradas = todas.filter((x) => (origem === "todas" || x.origem === origem) && (uso === "todas" || x.uso === uso || (uso === "outras" && (x.uso === "preparo" || x.uso === "sem_plano")))
    && (!termo || normalizarBusca(`${x.e.empresa} ${x.e.origem_parceiro ?? ""}`).includes(termo)))
    // Quem parou primeiro, depois quem está usando, depois o resto
    .sort((a, b) => ORDEM_USO[a.uso] - ORDEM_USO[b.uso] || (atividadeDe(a.e) ?? "").localeCompare(atividadeDe(b.e) ?? ""));
  const contar = (u: Uso) => todas.filter((x) => (origem === "todas" || x.origem === origem) && x.uso === u).length;
  const comPlano = todas.filter((x) => (origem === "todas" || x.origem === origem) && (x.uso === "usando" || x.uso === "parou")).length;

  const cabecalho = <Cabecalho titulo="Empresas" descricao="Quais empresas estão usando o plano e quais pararam?" />;
  if (!isInterno) return <div>{cabecalho}<Vazio titulo="Sem permissão">Só a equipe da Wise vê as empresas clientes.</Vazio></div>;
  if (consulta.isLoading) return <div>{cabecalho}<Carregando texto="Carregando as empresas" /></div>;
  if (consulta.error) return <div>{cabecalho}<ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} /></div>;
  if (!todas.length) {
    return (
      <div>{cabecalho}
        <Vazio titulo="Nenhuma empresa com área no portal">
          A empresa ganha a área quando o plano da consultoria é publicado no cartão do lead, ou quando conclui o formulário guiado pelo link de um parceiro.
        </Vazio>
      </div>
    );
  }
  const semAtividade = todas.some((x) => x.uso !== "sem_plano" && !atividadeDe(x.e));

  return (
    <div className="pb-16 lg:pb-0">
      {cabecalho}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Resumo rotulo="Usando o plano" valor={contar("usando")} total={comPlano} detalhe={`com atividade nos últimos ${DIAS_PARADA} dias`} tom="menta"
          ativo={uso === "usando"} onClick={() => setUso(uso === "usando" ? "todas" : "usando")} />
        <Resumo rotulo="Pararam" valor={contar("parou")} total={comPlano} detalhe={`sem atividade há mais de ${DIAS_PARADA} dias`} tom="alerta"
          ativo={uso === "parou"} onClick={() => setUso(uso === "parou" ? "todas" : "parou")} />
        <Resumo rotulo="Plano em preparo ou sem plano" valor={contar("preparo") + contar("sem_plano")} detalhe="ainda sem tarefas na área"
          ativo={uso === "outras"} onClick={() => setUso(uso === "outras" ? "todas" : "outras")} />
      </div>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative md:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar empresa ou parceiro" aria-label="Buscar empresa ou parceiro" className="pl-9" />
        </div>
        <Chips<Origem> rotulo="Origem" valor={origem} onChange={setOrigem} opcoes={[
          { id: "todas", rotulo: "Todas", n: todas.length },
          { id: "consultoria", rotulo: "Consultoria", n: todas.filter((x) => x.origem === "consultoria").length },
          { id: "solo", rotulo: "Formulário guiado", n: todas.filter((x) => x.origem === "solo").length },
        ]} />
      </div>

      {semAtividade && (
        <p className="mb-3 text-xs text-muted-foreground">Empresa sem nenhum acesso registrado conta como parada.</p>
      )}

      {!filtradas.length ? (
        <Vazio titulo="Nenhuma empresa com esse filtro">Limpe a busca ou escolha outra origem.</Vazio>
      ) : (
        <div className={cn(CLASSE_CARD, "overflow-hidden")}>
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_1rem] gap-4 border-b border-white/10 px-4 py-2.5 text-xs font-medium text-muted-foreground lg:grid">
            <span>Empresa</span><span>Origem</span><span>Plano</span><span>Tarefas feitas</span><span>Última atividade</span><span />
          </div>
          <ul className="divide-y divide-white/10">
            {filtradas.map(({ e, origem: o, uso: u }) => <Linha key={e.parceiro_id} e={e} origem={o} uso={u} />)}
          </ul>
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">{filtradas.length} de {todas.length} empresas.</p>
    </div>
  );
}

const ORDEM_USO: Record<Uso, number> = { parou: 0, usando: 1, preparo: 2, sem_plano: 3 };

function Linha({ e, origem, uso }: { e: EmpresaArea; origem: "consultoria" | "solo"; uso: Uso }) {
  const link = origem === "consultoria" && e.indicacao_id ? `/app/oportunidades/o/${e.indicacao_id}?aba=plano` : `/app/parceiros/${e.parceiro_id}`;
  const ult = atividadeDe(e);
  const pct = e.tarefas_total ? Math.round((e.tarefas_feitas / e.tarefas_total) * 100) : 0;
  return (
    <li>
      <Link to={link} className="pressionavel grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 px-4 py-3 hover:bg-white/5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_1rem] lg:items-center lg:gap-4">
        <span className="min-w-0">
          <span className="block truncate font-medium">{e.empresa}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {e.origem_parceiro ? `Trazida por ${e.origem_parceiro}` : "Sem parceiro de origem"} · desde {dataCurta(e.criada_em)}
          </span>
        </span>
        <span className="row-span-2 self-center lg:hidden"><ChevronRight className="size-4 text-muted-foreground" aria-hidden /></span>
        <span className="flex flex-wrap items-center gap-1.5 text-sm lg:block">
          <span className="text-muted-foreground lg:text-foreground">{ORIGEM_ROTULO[origem]}</span>
          <span className="lg:hidden"><Pilula tom={USO[uso].tom}>{USO[uso].rotulo}</Pilula></span>
        </span>
        <span className="hidden lg:block"><Pilula tom={USO[uso].tom}>{USO[uso].rotulo}</Pilula></span>
        <span className="col-span-2 flex items-center gap-2 text-sm lg:col-span-1">
          {e.tarefas_total ? (
            <>
              <span className="w-12 shrink-0 tabular-nums">{e.tarefas_feitas}/{e.tarefas_total}</span>
              <span className="h-1.5 w-full max-w-[8rem] overflow-hidden rounded-full bg-white/10" aria-hidden>
                <span className={cn("block h-full rounded-full", uso === "parou" ? "bg-neutro-300" : "bg-menta-500")} style={{ width: `${pct}%` }} />
              </span>
            </>
          ) : <span className="text-muted-foreground">Sem tarefas</span>}
          <span className="ml-auto text-xs text-muted-foreground lg:hidden">{ult ? haQuanto(ult) : "Nunca acessou"}</span>
        </span>
        <span className="hidden text-sm lg:block" title={ult ? dataCurta(ult) : undefined}>
          {ult ? haQuanto(ult) : <span className="text-muted-foreground">Nunca acessou</span>}
        </span>
        <ChevronRight className="hidden size-4 text-muted-foreground lg:block" aria-hidden />
      </Link>
    </li>
  );
}

function Resumo({ rotulo, valor, total, detalhe, tom, ativo, onClick }: {
  rotulo: string; valor: number; total?: number; detalhe: string; tom?: "menta" | "alerta"; ativo: boolean; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={cn(CLASSE_CARD, "pressionavel min-w-0 p-4 text-left transition-colors hover:border-white/25", ativo && "border-menta-500/50")}>
      <span className="block text-sm text-muted-foreground">{rotulo}</span>
      <span className="mt-1 flex items-baseline gap-1.5">
        <span className={cn("text-3xl font-bold tabular-nums", valor === 0 ? "text-muted-foreground" : tom === "alerta" ? "text-warning" : tom === "menta" ? "text-menta-400" : "")}>{valor}</span>
        {total != null && total > 0 && <span className="text-sm tabular-nums text-muted-foreground">de {total} com plano</span>}
      </span>
      <span className="mt-0.5 block text-xs text-muted-foreground">{detalhe}</span>
    </button>
  );
}
