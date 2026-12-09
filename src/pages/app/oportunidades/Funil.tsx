import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NovaIndicacaoDialog } from "@/components/indicacoes/NovaIndicacaoDialog";
import { QuadroOportunidades } from "@/components/oportunidades/QuadroOportunidades";
import {
  clienteEsperando, ETAPAS_ABERTAS_DO_FUNIL, SENTIDO_DO_FUNIL, tarefasAbertas, useCadastrosForaDoFunil, useFunil, useLevarAoFunil, type Funil as TipoFunil, type Oportunidade,
} from "@/components/oportunidades/dados";
import { data as dataCurta, hojeISO, moeda } from "@/lib/formato";

// Oportunidades (07/12/2026): funil de venda sobre as indicações. Desde 09/12/2026 a aba é só "Leads Wise" (o que os
// parceiros trazem para a Wise fechar, pelo caminho do Diagnóstico Comercial 360); o que a Wise leva aos parceiros passou
// para o RFP. Toda etapa tem tarefa; concluída a tarefa sem mudar de etapa, nasce o follow-up.
type Filtro = "todas" | "minhas" | "vencidas" | "sem_tarefa" | "aguardando" | "esperando";
const TEXTOS: Record<TipoFunil, { titulo: string; pergunta: string; vazio: string; novo: string }> = {
  wise: {
    titulo: "Leads Wise",
    pergunta: "Em que passo do diagnóstico cada lead está, quem está esperando resposta no grupo e o que fazer hoje para ele virar cliente?",
    vazio: "Quando um parceiro indicar um cliente para a Wise, registre aqui. As tarefas de contato e de agendar o diagnóstico nascem sozinhas.",
    novo: "Registrar lead",
  },
  parceiros: {
    titulo: "Para os parceiros",
    pergunta: "Que clientes da Wise foram levados a cada parceiro, e como está a venda de cada um?",
    vazio: "Quando a Wise levar um cliente a um parceiro, registre aqui. A tarefa de apresentar no grupo nasce sozinha.",
    novo: "Levar cliente a um parceiro",
  },
};
const PODEM_REGISTRAR = ["admin", "parcerias", "consultor", "comercial"];

export default function Funil({ funil }: { funil: TipoFunil }) {
  const { perfil, isParcerias, isInterno } = useAuth();
  const navigate = useNavigate();
  const consulta = useFunil(funil);
  const cadastros = useCadastrosForaDoFunil(funil === "wise" && isInterno);
  const [params, setParams] = useSearchParams();
  const [filtro, setFiltro] = useState<Filtro>(() => (params.get("filtro") === "aguardando" ? "aguardando" : "todas"));
  const parceiroFiltro = params.get("parceiro");
  const [busca, setBusca] = useState("");
  const [nova, setNova] = useState(false);
  const t = TEXTOS[funil];
  const hoje = hojeISO();

  const todas = useMemo(() => consulta.data ?? [], [consulta.data]);
  const vencida = (o: Oportunidade) => tarefasAbertas(o).some((x) => !!x.prazo && x.prazo < hoje);
  const aberta = (o: Oportunidade) => o.etapa !== "fechada" && o.etapa !== "perdida";
  const passa: Record<Filtro, (o: Oportunidade) => boolean> = {
    todas: () => true,
    minhas: (o) => o.responsavel_id === perfil?.id,
    vencidas: vencida,
    sem_tarefa: (o) => aberta(o) && !tarefasAbertas(o).length,
    aguardando: (o) => !!o.atualizacao_pendente,
    esperando: clienteEsperando,
  };
  const termo = busca.trim().toLowerCase();
  const lista = todas.filter((o) => passa[filtro](o) && (!parceiroFiltro || o.parceiro_id === parceiroFiltro)
    && (!termo || [o.cliente?.razao_social, o.parceiro?.nome_fantasia, o.cliente?.contato_nome].some((x) => (x ?? "").toLowerCase().includes(termo))));

  const emAberto = todas.filter((o) => ETAPAS_ABERTAS_DO_FUNIL[funil].includes(o.etapa));
  const naColeta = todas.filter((o) => o.etapa === "dados").length;
  const esperando = todas.filter(clienteEsperando).length;
  const naProposta = todas.filter((o) => o.etapa === "proposta" || o.etapa === "negociacao");
  const emProposta = naProposta.reduce((s, o) => s + (Number(o.valor_total ?? o.valor_base) || 0), 0);
  const vencidas = todas.filter(vencida).length;
  const nutricao = todas.filter((o) => o.etapa === "nutricao").length;

  if (!isInterno) {
    return <div><Cabecalho titulo={t.titulo} /><Vazio titulo="Sem permissão">Só a equipe da Wise vê os funis de oportunidades.</Vazio></div>;
  }
  const podeRegistrar = !!perfil && PODEM_REGISTRAR.includes(perfil.papel);

  return (
    <div>
      <Cabecalho titulo={t.titulo} descricao={t.pergunta}
        acoes={podeRegistrar && <Button onClick={() => setNova(true)}><Plus /> {t.novo}</Button>} />

      {consulta.isLoading ? <Carregando texto="Carregando o funil" />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : (
          <>
            <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Numero rotulo="Em aberto" valor={emAberto.length} />
              {funil === "wise"
                ? <Numero rotulo="Esperando os dados" valor={naColeta} />
                : <Numero rotulo="Em nutrição" valor={nutricao} />}
              <Numero rotulo="Em proposta e negociação" valor={naProposta.length} detalhe={emProposta ? moeda(emProposta) : undefined} />
              <Numero rotulo="Tarefas vencidas" valor={vencidas} alerta={vencidas > 0} aoClicar={vencidas ? () => setFiltro("vencidas") : undefined} />
            </dl>

            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Chips<Filtro> rotulo="Mostrar" valor={filtro} onChange={setFiltro} opcoes={[
                { id: "todas", rotulo: "Todas", n: todas.length },
                ...(esperando ? [{ id: "esperando" as Filtro, rotulo: "Cliente esperando resposta", n: esperando }] : []),
                { id: "minhas", rotulo: "Comigo", n: todas.filter(passa.minhas).length },
                { id: "vencidas", rotulo: "Tarefa vencida", n: vencidas },
                { id: "sem_tarefa", rotulo: "Sem tarefa", n: todas.filter(passa.sem_tarefa).length },
                ...(funil === "parceiros" ? [{ id: "aguardando" as Filtro, rotulo: "Parceiro atualizou", n: todas.filter(passa.aguardando).length }] : []),
              ]} />
              <label className="relative block sm:w-72">
                <span className="sr-only">Buscar cliente, parceiro ou contato</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Cliente, parceiro ou contato" className="pl-9" />
              </label>
            </div>

            {parceiroFiltro && (
              <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                Só as oportunidades de {todas.find((o) => o.parceiro_id === parceiroFiltro)?.parceiro?.nome_fantasia ?? "um parceiro"}.
                <Button variant="ghost" size="sm" onClick={() => { const p = new URLSearchParams(params); p.delete("parceiro"); setParams(p, { replace: true }); }}><X /> Ver todas</Button>
              </p>
            )}
            {!todas.length && !(cadastros.data ?? []).length ? (
              <Vazio titulo="Nenhuma oportunidade ainda">{t.vazio}</Vazio>
            ) : !lista.length && (filtro !== "todas" || termo || parceiroFiltro) ? (
              <Vazio titulo={termo ? `Nada com "${busca.trim()}"` : "Nada neste filtro"}>Troque o filtro para ver as outras oportunidades.</Vazio>
            ) : (
              <QuadroOportunidades funil={funil} oportunidades={lista} podeEditar={isParcerias}
                antes={funil === "wise" ? <ColunaCadastros consulta={cadastros} podeLevar={isParcerias} aoLevado={(id) => navigate(`/app/oportunidades/o/${id}`)} /> : undefined} />
            )}
          </>
        )}

      {podeRegistrar && (
        <NovaIndicacaoDialog aberto={nova} onOpenChange={setNova} sentidoFixo={SENTIDO_DO_FUNIL[funil]} empresaInicial={perfil?.empresa_grupo_id ?? null}
          onCriada={(id) => { consulta.refetch(); navigate(`/app/oportunidades/o/${id}`); }} />
      )}
    </div>
  );
}

function Numero({ rotulo, valor, detalhe, alerta, aoClicar }: { rotulo: string; valor: React.ReactNode; detalhe?: string; alerta?: boolean; aoClicar?: () => void }) {
  const conteudo = (
    <>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={alerta ? "mt-1 text-xl font-semibold tabular-nums text-destructive" : "mt-1 text-xl font-semibold tabular-nums"}>
        {valor}{detalhe && <span className="ml-2 text-sm font-normal text-muted-foreground">{detalhe}</span>}
      </dd>
    </>
  );
  return aoClicar ? (
    <button type="button" onClick={aoClicar} className="pressionavel rounded-[12px] border bg-card px-3 py-2.5 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {conteudo}
    </button>
  ) : <div className="rounded-[12px] border bg-card px-3 py-2.5">{conteudo}</div>;
}

// Cadastros pelo link do parceiro que ainda não entraram no funil: um toque leva ao funil na etapa equivalente
function ColunaCadastros({ consulta, podeLevar, aoLevado }: {
  consulta: ReturnType<typeof useCadastrosForaDoFunil>; podeLevar: boolean; aoLevado: (id: string) => void;
}) {
  const levar = useLevarAoFunil();
  const lista = consulta.data ?? [];
  if (!consulta.isLoading && !consulta.error && !lista.length) return null;
  return (
    <section className="flex w-[280px] shrink-0 snap-start flex-col rounded-[14px] border border-dashed bg-card/40 p-3 md:max-h-full" aria-label="Cadastros pelo link fora do funil">
      <header className="mb-3 px-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Pelo link</h3>
          <Pilula tom={lista.length ? "info" : "neutro"}>{lista.length}</Pilula>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">Cadastros pela página do parceiro, ainda fora do funil.</p>
      </header>
      <div className="min-h-[48px] space-y-2 md:-mr-1 md:min-h-0 md:overflow-y-auto md:pr-1">
        {consulta.isLoading ? <p className="px-1 text-xs text-muted-foreground">Carregando...</p>
          : consulta.error ? <p role="alert" className="px-1 text-xs text-destructive">Os cadastros pelo link não carregaram. O funil abaixo está completo.</p>
          : lista.map((c) => (
            <article key={c.id} className="rounded-[12px] border bg-card p-3">
              <p className="font-semibold leading-snug">{c.empresa}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{[c.contato, `de ${c.parceiro}`, dataCurta(c.data)].filter(Boolean).join(" · ")}</p>
              {podeLevar && (
                <Button size="sm" variant="outline" className="mt-3 w-full" disabled={levar.isPending}
                  onClick={() => levar.mutate(c.id, { onSuccess: (id) => { toast.success(`${c.empresa} entrou no funil.`); aoLevado(id); } })}>
                  {levar.isPending && levar.variables === c.id ? <Loader2 className="animate-spin" /> : <ArrowRight />} Levar ao funil
                </Button>
              )}
            </article>
          ))}
      </div>
    </section>
  );
}
