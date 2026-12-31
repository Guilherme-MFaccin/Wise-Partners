import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, History } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { useAuth } from "@/hooks/useAuth";
import { data } from "@/lib/formato";
import { mesesDoPlano, type PlanoConteudo } from "@/lib/hub/plano";
import { useRotasHub } from "@/lib/hub/rotas";
import { BannerDaTela } from "@/components/layout/TopoDaTela";
import { Partes } from "@/components/kit/Partes";
import { mesAtual, useDadosEmpresa, useMarcaAtual, usePlanosEmpresa, useResumoEmpresa, useTarefasEmpresa, type PlanoResumo } from "@/components/hub/empresa/dados";
import { EsqueletoCartoes, SemAcesso, SemPlano } from "@/components/hub/empresa/Partes";
import { SeloParceria } from "@/components/hub/empresa/Parceria";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useMinhaJornada } from "@/components/hub/jornada/dados";
import { AnelDados, progressoDados } from "@/components/hub/jornada/Jornada";
import { CorpoDoPlano, PARTES_PLANO, visaoDaUrl, type VisaoPlano } from "@/components/hub/empresa/CorpoDoPlano";
import { temRelatorio } from "@/components/hub/empresa/RelatorioPlano";
import { AcoesPlano, useAbrirNaImpressao } from "@/components/hub/empresa/Devolutiva";

// Plano publicado, visto pela empresa (antigo Wise Hub, 11/12/2026). Tem 6 meses, com as tarefas nos 3 primeiros; a consultoria
// pode publicar um de 6 (Odonto Excellence, 21/12/2026), e a tela segue o tamanho do roteiro.
// Pergunta da tela: "Para onde a empresa vai nos próximos meses?"
// 26/12/2026: refeita como uma página de apresentação, com o mesmo conteúdo do relatório. Banner na cor do parceiro, três partes
// (o plano, o diagnóstico e os riscos; a escolhida fica no endereço, ?ver=) e, em cada parte, o essencial à vista e o resto
// em linhas que abrem ao toque. As tarefas uma a uma ficam em Tarefas; aqui cada mês mostra só as frentes.
// Enquanto faltam informações pedidas no Levantamento, o plano aparece como provisório.

export default function Plano() {
  const { perfil } = useAuth();
  const [params, setParams] = useSearchParams();
  const versao = params.get("versao");
  const visao = visaoDaUrl(params.get("ver"));
  const mudarVisao = (v: VisaoPlano) => setParams((p) => { const n = new URLSearchParams(p); if (v === "plano") n.delete("ver"); else n.set("ver", v); return n; }, { replace: true });
  const planosQ = usePlanosEmpresa();
  const dadosQ = useDadosEmpresa();
  const resumoQ = useResumoEmpresa(dadosQ.data?.caminho);
  const marcaQ = useMarcaAtual();
  const tarefasQ = useTarefasEmpresa();
  const rotas = useRotasHub();
  useAbrirNaImpressao();
  const comJornada = !!useAcessoHub().data?.jornada;
  const jornada = useMinhaJornada(comJornada).data;
  const dadosFaltando = jornada ? progressoDados(jornada) : null;
  const provisorio = !!dadosFaltando && dadosFaltando.total > 0 && dadosFaltando.faltam > 0;

  const publicado = planosQ.data?.publicado ?? null;
  const arquivados = planosQ.data?.arquivados ?? [];
  const plano = versao ? arquivados.find((p) => p.id === versao) ?? (publicado?.id === versao ? publicado : null) : publicado;
  const empresa = dadosQ.data?.nome ?? resumoQ.data?.empresa ?? "a empresa";

  const meses = mesesDoPlano(plano?.conteudo);
  const cabecalho = (
    <Cabecalho titulo={plano?.situacao === "arquivado" ? "Plano anterior" : "Meu plano"}
      descricao={`Para onde ${empresa} vai nos próximos ${meses} meses?`}
      acoes={<SeloParceria marca={marcaQ.data} />} />
  );

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (planosQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={4} /></>;
  if (planosQ.error) return <>{cabecalho}<ErroCarga erro={planosQ.error} aoTentar={() => planosQ.refetch()} /></>;
  if (versao && !plano) {
    return (
      <div className="space-y-6">
        {cabecalho}
        <section className="rounded-[14px] border border-dashed border-white/15 p-6">
          <p className="font-semibold">Este plano não está mais disponível</p>
          <p className="mt-1 text-sm text-muted-foreground">O endereço pode estar errado, ou o plano foi substituído.</p>
          <Link to={rotas.plano} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-menta-400 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />Ver o plano atual</Link>
        </section>
      </div>
    );
  }
  if (!plano) {
    return <div className="space-y-6">{cabecalho}<SemPlano gerando={!!resumoQ.data?.gerando} caminho={dadosQ.data?.caminho} consultor={dadosQ.data?.consultor?.nome} /></div>;
  }

  const c: PlanoConteudo = plano.conteudo ?? {};
  const tarefas = (tarefasQ.data ?? []).filter((t) => t.plano_id === plano.id);
  const atual = plano.situacao === "publicado" ? mesAtual(plano.inicio, undefined, meses) : null;
  const completo = temRelatorio(c);
  const ver: VisaoPlano = completo ? visao : "plano";

  const periodo = plano.inicio && plano.fim ? ` Vai de ${data(plano.inicio)} a ${data(plano.fim)}.` : "";
  const quem = plano.origem === "consultoria" ? `Feito pela Wise Makers${marcaQ.data ? ` com a ${marcaQ.data.nome}` : ""}, a partir do diagnóstico da empresa.`
    : plano.feito_por === "regras" ? "Um primeiro plano, montado a partir das suas respostas." : "Um primeiro plano, montado pela IA a partir das suas respostas.";
  const outros = arquivados.filter((p) => p.id !== plano.id);

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="space-y-4">
        {cabecalho}
        <BannerDaTela foto="/banners/plano.webp" id="plano-banner" titulo={`O caminho para vender mais em ${meses} meses`} texto={`${quem}${periodo}`}
          acao={plano.situacao === "publicado" ? { rotulo: "Abrir as tarefas", to: rotas.tarefas } : undefined} />
        {provisorio && plano.situacao === "publicado" && dadosFaltando && <AvisoProvisorio {...dadosFaltando} />}
        {plano.situacao === "arquivado" && (
          <div role="status" className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-5 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span>Você está vendo um plano anterior, que foi substituído. As tarefas abertas dele saíram da lista.</span>
            <Link to={rotas.plano} className="inline-flex min-h-11 shrink-0 items-center gap-1 font-semibold hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />Ver o plano atual</Link>
          </div>
        )}
        {completo && <Partes opcoes={PARTES_PLANO} valor={ver} onChange={mudarVisao} rotulo="Partes do plano" className="print:hidden" />}
        {(c.tres_pontos?.length ?? 0) > 0 && <AcoesPlano c={c} />}
      </div>

      <CorpoDoPlano key={plano.id} c={c} ver={ver} tarefas={tarefas} atual={atual} carregando={tarefasQ.isLoading} comoUsar={plano.situacao === "publicado"} />
      {outros.length > 0 && <Historico planos={outros} />}
    </div>
  );
}

// ------------------------------------------------------------------ aviso de plano provisório (16/12/2026)
// Sem as informações pedidas no Levantamento, o plano parte só do que foi contado na conversa.
function AvisoProvisorio({ faltam, total, pct }: { faltam: number; total: number; pct: number }) {
  return (
    <Link to="/parceiro/diagnostico"
      className="pressionavel sombra-cartao group flex items-center gap-4 rounded-[20px] border border-border bg-card p-4 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 print:hidden">
      <AnelDados pct={pct} tamanho={56} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">Este plano ainda é provisório</span>
        <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{faltam === 1 ? "Falta 1" : `Faltam ${faltam}`} das {total} informações que a Wise pediu. Quando {faltam === 1 ? "ela chegar" : "elas chegarem"}, a Wise revisa as metas e as prioridades.</span>
      </span>
      <span className="hidden shrink-0 text-sm font-semibold text-menta-400 sm:inline">Mandar o que falta</span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
    </Link>
  );
}

// ------------------------------------------------------------------ histórico
function Historico({ planos }: { planos: PlanoResumo[] }) {
  const rotas = useRotasHub();
  return (
    <nav aria-label="Planos anteriores" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4 text-sm">
      <span className="inline-flex items-center gap-1.5 text-muted-foreground"><History className="h-4 w-4" aria-hidden />Planos anteriores:</span>
      {planos.map((p) => (
        <Link key={p.id} to={`${rotas.plano}?versao=${p.id}`} className="rounded-[4px] font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {p.origem === "consultoria" ? "Consultoria" : "Plano inicial"} de {data(p.publicado_em ?? p.inicio)}
        </Link>
      ))}
    </nav>
  );
}
