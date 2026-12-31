import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, ListChecks, Search } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { normalizarBusca } from "@/components/comum/NavegacaoSecoes";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEmpresasArea, type EmpresaArea } from "@/components/hub/consultoria/dados";
import { PainelVagas } from "@/components/hub/consultoria/PainelVagas";
import { SITUACAO } from "@/components/hub/projeto/dados";
import { data as dataCurta, diaCurto, haQuanto } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Consultoria, antes Empresas clientes (11/12/2026): as empresas com área no portal, da consultoria e do formulário guiado.
// Pergunta: "Quais empresas estão usando o plano e quais pararam?". Usando = alguma atividade nos últimos 14 dias.
// 01/2027: no alto, as vagas da consultoria sem custo (PainelVagas): quantas restam e quem precisa andar.
// 01/2027: a meta principal de cada plano e o tempo do projeto; Conteúdos e Roteiro saíram das abas e abrem daqui, só para a Gestão.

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
  const { perfil, isInterno, isParcerias } = useAuth();
  const pode = isInterno && perfil?.papel !== "financeiro";
  const consulta = useEmpresasArea(pode);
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

  const cabecalho = <Cabecalho titulo="Consultoria de parceiros" descricao="Quais empresas estão chegando à meta do plano, e quais pararam?" acoes={isParcerias && (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" className="h-11 rounded-full px-5"><Link to="/app/hub/conteudos"><BookOpen aria-hidden /> Conteúdos</Link></Button>
      <Button asChild variant="outline" className="h-11 rounded-full px-5"><Link to="/app/hub/roteiro"><ListChecks aria-hidden /> Roteiro</Link></Button>
    </div>
  )} />;
  if (!pode) return <div>{cabecalho}<Vazio titulo="Sem permissão">Só a equipe da Wise vê as empresas clientes.</Vazio></div>;
  if (consulta.isLoading) return <div>{cabecalho}<PainelVagas /><Carregando texto="Carregando as empresas" /></div>;
  if (consulta.error) return <div>{cabecalho}<PainelVagas /><ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} /></div>;
  if (!todas.length) {
    return (
      <div>{cabecalho}
        <PainelVagas />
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
      <PainelVagas />

      <h2 className="mb-3 px-1 text-lg font-semibold tracking-[-0.012em]">Quem já tem a área no portal</h2>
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
          <div className="hidden grid-cols-[minmax(0,1.7fr)_minmax(0,1.9fr)_minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_1rem] gap-4 border-b border-border px-4 py-2.5 text-xs font-medium text-muted-foreground lg:grid">
            <span>Empresa</span><span>Meta do plano</span><span>Andamento</span><span>Uso</span><span>Última atividade</span><span />
          </div>
          <ul className="divide-y divide-border">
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
  const ult = atividadeDe(e);
  const pct = e.tarefas_total ? Math.round((e.tarefas_feitas / e.tarefas_total) * 100) : 0;
  const p = e.projeto;
  return (
    <li>
      <Link to={`/app/hub/empresas/${e.parceiro_id}`} className="pressionavel grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-3 px-4 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1.9fr)_minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_1rem] lg:items-center lg:gap-4 [@media(hover:hover)]:hover:bg-muted/60">
        <span className="flex min-w-0 items-center gap-3">
          <AvatarEmpresa nome={e.empresa} caminho={e.logo} />
          <span className="min-w-0">
          <span className="block break-words font-medium leading-snug">{e.empresa}</span>
          <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">
            {e.origem_parceiro ? `Trazida por ${e.origem_parceiro}` : "Sem parceiro de origem"}, {ORIGEM_ROTULO[origem].toLowerCase()}
          </span>
          </span>
        </span>
        <span className="lg:hidden"><Pilula tom={USO[uso].tom}>{USO[uso].rotulo}</Pilula></span>
        <span className="col-span-2 min-w-0 text-sm lg:col-span-1">
          {p?.meta ? (
            <>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-semibold tabular-nums">{p.meta.pct == null || p.meta.situacao === "sem_medida" ? "Falta medir" : `${p.meta.pct}%`}</span>{p.meta.situacao !== "sem_medida" && <Pilula tom={SITUACAO[p.meta.situacao].tom}>{SITUACAO[p.meta.situacao].rotulo}</Pilula>}</span>
              <span className="mt-1 block text-[0.8125rem] leading-snug text-muted-foreground">{p.meta.titulo}{p.meta.prazo && `, até ${diaCurto(p.meta.prazo)}`}</span>
            </>
          ) : <span className="text-muted-foreground">Sem meta definida</span>}
        </span>
        <span className="col-span-2 min-w-0 text-sm lg:col-span-1">
          {e.tarefas_total ? (
            <span className="flex items-center gap-2">
              <span className="shrink-0 tabular-nums">{e.tarefas_feitas} de {e.tarefas_total} tarefas</span>
              <span className="h-1.5 min-w-8 max-w-[8rem] flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className={cn("block h-full rounded-full", uso === "parou" ? "bg-neutro-300" : "bg-menta-500")} style={{ width: `${pct}%` }} />
              </span>
            </span>
          ) : <span className="text-muted-foreground">Sem tarefas</span>}
          {p?.tempo != null && <span className="mt-1 block text-[0.8125rem] leading-snug text-muted-foreground">{p.fase === "fechamento" ? "Projeto no fechamento" : `${p.tempo}% do tempo do projeto`}{p.atencao > 0 && `, ${p.atencao === 1 ? "1 objetivo pede" : `${p.atencao} objetivos pedem`} atenção`}</span>}
        </span>
        <span className="hidden lg:block"><Pilula tom={USO[uso].tom}>{USO[uso].rotulo}</Pilula></span>
        <span className="col-span-2 text-[0.8125rem] text-muted-foreground lg:col-span-1 lg:text-sm" title={ult ? dataCurta(ult) : undefined}>
          <span className="lg:hidden">Última atividade: </span>{ult ? haQuanto(ult) : "nunca acessou"}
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
