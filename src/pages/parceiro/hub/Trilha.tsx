import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Award, Check, CheckCircle2, Circle, Copy, ExternalLink, Loader2 } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { useRotasHub } from "@/lib/hub/rotas";
import { dataExtenso } from "@/lib/formato";
import { cn } from "@/lib/utils";
import {
  duracao, ehSemPermissao, linkCertificado, mapaProgresso, useConteudos, useEmitirCertificado, useMarcar, useMeusCertificados, useProgresso, useTrilhas,
  type CertificadoFormacao, type Conteudo, type ItemTrilha,
} from "@/components/hub/formacao/dados";
import { BarraProgresso, EsqueletoLinhas, MetaConteudo, SemPermissao } from "@/components/hub/formacao/Partes";

// Trilha da Formação: itens em ordem com o progresso e, com tudo concluído, o certificado com código de verificação.
export default function Trilha() {
  const { slug } = useParams();
  const r = useRotasHub();
  const trilhasQ = useTrilhas();
  const conteudosQ = useConteudos();
  const progressoQ = useProgresso();
  const certQ = useMeusCertificados();
  const marcar = useMarcar();
  const emitir = useEmitirCertificado();

  const t = (trilhasQ.data ?? []).find((x) => x.slug === slug);
  const porId = useMemo(() => new Map((conteudosQ.data ?? []).map((c) => [c.id, c])), [conteudosQ.data]);
  const progresso = useMemo(() => mapaProgresso(progressoQ.data), [progressoQ.data]);

  const voltar = (
    <Link to={r.aulas} className="inline-flex min-h-11 items-center gap-1 rounded-[8px] text-sm font-medium text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" aria-hidden /> Formação
    </Link>
  );

  if (trilhasQ.isLoading || conteudosQ.isLoading) {
    return (
      <div className="space-y-6">
        {voltar}
        <div className="h-9 w-2/3 animate-pulse rounded bg-muted" />
        <EsqueletoLinhas n={4} />
      </div>
    );
  }
  const erro = trilhasQ.error || conteudosQ.error;
  if (erro) {
    return (
      <div className="space-y-4">
        {voltar}
        {ehSemPermissao(erro) ? <SemPermissao>As trilhas abrem para quem tem acesso ativo ao portal.</SemPermissao>
          : <ErroCarga erro={erro} aoTentar={() => { trilhasQ.refetch(); conteudosQ.refetch(); }} />}
      </div>
    );
  }
  if (!t) {
    return (
      <div className="space-y-4">
        {voltar}
        <Vazio titulo="Trilha não encontrada">
          O endereço pode ter mudado ou a trilha saiu do ar.
          <div className="mt-4"><Button asChild variant="outline"><Link to={r.aulas}>Ver a biblioteca</Link></Button></div>
        </Vazio>
      </div>
    );
  }

  const itens = t.itens.filter((i) => porId.has(i.conteudo_id));
  const emPreparo = t.itens.length - itens.length;
  const feitos = itens.filter((i) => progresso.get(i.conteudo_id)?.concluido_em).length;
  const total = itens.length;
  const completa = total > 0 && feitos === total && emPreparo === 0;
  const minutos = itens.reduce((s, i) => s + (porId.get(i.conteudo_id)?.minutos ?? 0), 0);
  const faltam = itens.filter((i) => !progresso.get(i.conteudo_id)?.concluido_em).reduce((s, i) => s + (porId.get(i.conteudo_id)?.minutos ?? 0), 0);
  const cert = certQ.data?.find((c) => c.trilha_id === t.id);
  const proximo = itens.find((i) => !progresso.get(i.conteudo_id)?.concluido_em);

  // Agrupa por módulo, mantendo a ordem dos itens
  const grupos: { modulo: string | null; itens: ItemTrilha[] }[] = [];
  itens.forEach((i) => {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.modulo === (i.modulo ?? null)) ultimo.itens.push(i);
    else grupos.push({ modulo: i.modulo ?? null, itens: [i] });
  });
  let n = 0;

  return (
    <div className="space-y-8">
      <div>
        {voltar}
        <div className="mt-4">
          <Cabecalho titulo={t.titulo} descricao={t.descricao ?? "Quanto falta para concluir a trilha?"}
            acoes={proximo && !completa ? (
              <Button asChild><Link to={`${r.conteudo(porId.get(proximo.conteudo_id)!.slug)}?trilha=${t.slug}`}>{feitos ? "Continuar" : "Começar"}</Link></Button>
            ) : undefined} />
        </div>
      </div>

      <section aria-label="Seu progresso" className="rounded-[14px] border border-white/10 bg-card p-4 sombra-cartao sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-[0.9375rem] font-semibold tabular-nums">{feitos} de {total} concluídos</p>
          <p className="text-[0.8125rem] tabular-nums text-muted-foreground">
            {completa ? `${duracao(minutos) ?? "0 min"} no total` : `Faltam ${duracao(faltam) ?? "poucos minutos"} de ${duracao(minutos) ?? "0 min"}`}
          </p>
        </div>
        <BarraProgresso feitos={feitos} total={total} rotulo="Progresso na trilha" className="mt-3 h-2" />
        {progressoQ.error && (
          <p role="status" className="mt-3 text-[0.8125rem] text-warning">Seu progresso não carregou agora. Recarregue a página.</p>
        )}
      </section>

      {t.certificado && (
        <BlocoCertificado cert={cert} completa={completa} faltam={total - feitos + emPreparo} titulo={t.titulo}
          emitindo={emitir.isPending} onEmitir={() => emitir.mutate(t.id, { onSuccess: () => toast.success("Certificado emitido.") })}
          erroCert={!!certQ.error} />
      )}

      <div className="space-y-6">
        {grupos.map((g, gi) => (
          <section key={gi} aria-label={g.modulo ?? "Itens da trilha"}>
            {g.modulo && <h2 className="mb-2 text-[0.8125rem] font-semibold uppercase tracking-[0.04em] text-muted-foreground">{g.modulo}</h2>}
            <ol className="divide-y divide-white/10 overflow-hidden rounded-[14px] border border-white/10 bg-card sombra-cartao">
              {g.itens.map((i) => {
                n += 1;
                const c = porId.get(i.conteudo_id)!;
                return (
                  <LinhaItem key={i.conteudo_id} n={n} c={c} para={`${r.conteudo(c.slug)}?trilha=${t.slug}`}
                    feito={!!progresso.get(c.id)?.concluido_em} proximo={proximo?.conteudo_id === c.id}
                    disabled={!progressoQ.isSuccess}
                    onAlternar={(v) => marcar.mutate({ conteudo: c.id, concluido: v })} />
                );
              })}
            </ol>
          </section>
        ))}
        {emPreparo > 0 && (
          <p className="rounded-[10px] bg-white/[0.04] px-3 py-2 text-[0.8125rem] text-muted-foreground">
            {emPreparo === 1 ? "1 conteúdo desta trilha está em preparação" : `${emPreparo} conteúdos desta trilha estão em preparação`} e aparece aqui quando for publicado.
          </p>
        )}
        {total === 0 && emPreparo === 0 && <Vazio titulo="Trilha sem conteúdos ainda">A Wise está montando esta trilha.</Vazio>}
      </div>
    </div>
  );
}

function LinhaItem({ n, c, para, feito, proximo, disabled, onAlternar }: {
  n: number; c: Conteudo; para: string; feito: boolean; proximo: boolean; disabled: boolean; onAlternar: (v: boolean) => void;
}) {
  return (
    <li className="relative flex items-center gap-3 px-3 py-3 transition-colors hover:bg-white/[0.03] sm:px-4">
      <button type="button" onClick={() => onAlternar(!feito)} disabled={disabled} aria-pressed={feito}
        aria-label={feito ? `Desmarcar ${c.titulo}` : `Marcar ${c.titulo} como concluído`}
        className="pressionavel relative z-10 -m-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-50">
        {feito ? <CheckCircle2 className="h-6 w-6 text-menta-400" aria-hidden /> : <Circle className="h-6 w-6 text-muted-foreground" aria-hidden />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[0.9375rem] font-semibold leading-snug", feito && "text-muted-foreground")}>
          <span className="mr-1.5 tabular-nums text-muted-foreground">{n}.</span>
          <Link to={para} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">{c.titulo}</Link>
        </p>
        <MetaConteudo c={c} className="mt-0.5" />
      </div>
      {proximo && <span className="hidden shrink-0 rounded-full bg-menta-500/15 px-2.5 py-0.5 text-xs font-semibold text-menta-300 sm:inline">Próximo</span>}
    </li>
  );
}

function BlocoCertificado({ cert, completa, faltam, titulo, emitindo, onEmitir, erroCert }: {
  cert?: CertificadoFormacao; completa: boolean; faltam: number; titulo: string; emitindo: boolean; onEmitir: () => void; erroCert: boolean;
}) {
  const [copiado, setCopiado] = useState(false);
  if (cert) {
    const link = linkCertificado(cert.codigo);
    const copiar = async () => {
      try {
        await navigator.clipboard.writeText(link);
        setCopiado(true);
        toast.success("Link do certificado copiado.");
        window.setTimeout(() => setCopiado(false), 2000);
      } catch {
        toast.error("Não deu para copiar. Selecione o link e copie.");
      }
    };
    return (
      <section aria-label="Certificado" className="rounded-[14px] border border-menta-500/30 bg-menta-500/[0.06] p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-3">
            <Award className="mt-0.5 h-6 w-6 shrink-0 text-menta-400" aria-hidden />
            <div className="min-w-0 text-sm">
              <p className="font-semibold">Certificado emitido em {dataExtenso(cert.emitido_em)}</p>
              <p className="mt-0.5 text-muted-foreground">
                Código <span className="font-semibold tabular-nums tracking-wide text-foreground">{cert.codigo}</span>. Qualquer pessoa confere pelo link.
              </p>
              <p className="mt-1 break-all text-[0.8125rem] text-muted-foreground">{link}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" onClick={copiar}>{copiado ? <Check aria-hidden /> : <Copy aria-hidden />} {copiado ? "Copiado" : "Copiar link"}</Button>
            <Button asChild><a href={`/certificado/${cert.codigo}`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /> Abrir certificado</a></Button>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Certificado" className={cn("flex flex-col gap-3 rounded-[14px] border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
      completa ? "border-menta-500/30 bg-menta-500/[0.06]" : "border-white/10 bg-card")}>
      <div className="flex gap-3">
        <Award className={cn("mt-0.5 h-6 w-6 shrink-0", completa ? "text-menta-400" : "text-muted-foreground")} aria-hidden />
        <div className="text-sm">
          <p className="font-semibold">{completa ? "Trilha concluída" : "Certificado ao concluir"}</p>
          <p className="mt-0.5 text-muted-foreground">
            {erroCert ? "Não conseguimos conferir se você já tem o certificado. Recarregue a página."
              : completa ? `Emita o certificado de ${titulo} com um código que qualquer pessoa pode conferir.`
                : faltam === 1 ? "Falta 1 conteúdo para liberar o certificado." : `Faltam ${faltam} conteúdos para liberar o certificado.`}
          </p>
        </div>
      </div>
      {completa && !erroCert && (
        <Button className="shrink-0" onClick={onEmitir} disabled={emitindo}>
          {emitindo ? <Loader2 className="animate-spin" aria-hidden /> : <Award aria-hidden />} Emitir certificado
        </Button>
      )}
    </section>
  );
}
