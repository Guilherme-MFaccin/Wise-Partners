import { useEffect, useMemo, useRef } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Check, Download, ExternalLink, RotateCcw, Star } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";
import {
  NIVEIS, duracao, ehSemPermissao, mapaProgresso, rotuloTipo, urlArquivo, useConteudos, useMarcar, useProgresso, useTrilhas,
  type Conteudo as TConteudo,
} from "@/components/hub/formacao/dados";
import { CartaoConteudo, SeloConcluido, SemPermissao, TextoConteudo } from "@/components/hub/formacao/Partes";
import { Reprodutor } from "@/components/hub/formacao/Reprodutor";

// Um conteúdo da Formação: vídeo, texto, arquivo e link, com concluir e favoritar. Com ?trilha=<slug>, o voltar e os
// próximos seguem a trilha.
export default function Conteudo() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const slugTrilha = params.get("trilha");
  const r = useRotasHub();
  const navigate = useNavigate();
  const conteudosQ = useConteudos();
  const trilhasQ = useTrilhas();
  const progressoQ = useProgresso();
  const marcar = useMarcar();

  const conteudos = useMemo(() => conteudosQ.data ?? [], [conteudosQ.data]);
  const c = conteudos.find((x) => x.slug === slug);
  const progresso = useMemo(() => mapaProgresso(progressoQ.data), [progressoQ.data]);
  const p = c ? progresso.get(c.id) : undefined;
  const trilha = slugTrilha ? (trilhasQ.data ?? []).find((t) => t.slug === slugTrilha && c && t.itens.some((i) => i.conteudo_id === c.id)) : undefined;

  // Registra o acesso uma vez por conteúdo (alimenta "Continuar de onde parou")
  const registrado = useRef<string | null>(null);
  useEffect(() => {
    if (c && progressoQ.isSuccess && registrado.current !== c.id) {
      registrado.current = c.id;
      marcar.mutate({ conteudo: c.id });
    }
  }, [c, progressoQ.isSuccess, marcar]);

  const proximos = useMemo<TConteudo[]>(() => {
    if (!c) return [];
    const porId = new Map(conteudos.map((x) => [x.id, x]));
    if (trilha) {
      const i = trilha.itens.findIndex((x) => x.conteudo_id === c.id);
      return trilha.itens.slice(i + 1).map((x) => porId.get(x.conteudo_id)).filter(Boolean).slice(0, 3) as TConteudo[];
    }
    const outros = conteudos.filter((x) => x.id !== c.id && !progresso.get(x.id)?.concluido_em);
    const mesmoTema = outros.filter((x) => c.tema && x.tema === c.tema);
    const depois = outros.filter((x) => !mesmoTema.includes(x) && x.ordem > c.ordem);
    return [...mesmoTema, ...depois, ...outros].filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
  }, [c, conteudos, trilha, progresso]);

  const voltar = trilha
    ? <VoltarPara to={r.trilha(trilha.slug)} rotulo={trilha.titulo} />
    : <VoltarPara to={r.aulas} rotulo="Formação" />;
  const paraConteudo = (s: string) => r.conteudo(s) + (trilha ? `?trilha=${trilha.slug}` : "");

  if (conteudosQ.isLoading) return <EsqueletoConteudo />;
  if (conteudosQ.error) {
    return (
      <div className="space-y-4">
        {voltar}
        {ehSemPermissao(conteudosQ.error)
          ? <SemPermissao>Este conteúdo abre para quem tem acesso ativo ao portal.</SemPermissao>
          : <ErroCarga erro={conteudosQ.error} aoTentar={() => conteudosQ.refetch()} />}
      </div>
    );
  }
  if (!c) {
    return (
      <div className="space-y-4">
        {voltar}
        <Vazio titulo="Conteúdo não encontrado">
          O endereço pode ter mudado ou o conteúdo saiu do ar.
          <div className="mt-4"><Button asChild variant="outline"><Link to={r.aulas}>Ver a biblioteca</Link></Button></div>
        </Vazio>
      </div>
    );
  }

  const concluido = !!p?.concluido_em;
  const arquivo = urlArquivo(c.arquivo_url);
  const semMaterial = !c.video_url && !c.corpo?.trim() && !arquivo && !c.link_url;

  function concluir(v: boolean) {
    marcar.mutate({ conteudo: c!.id, concluido: v }, {
      onSuccess: () => {
        if (!v) return;
        const prox = proximos[0];
        if (trilha && prox) toast.success("Aula concluída.", { action: { label: "Próxima aula", onClick: () => navigate(paraConteudo(prox.slug)) } });
        else if (trilha) toast.success("Aula concluída.", { action: { label: "Ver a trilha", onClick: () => navigate(r.trilha(trilha.slug)) } });
        else toast.success("Marcado como concluído.");
      },
    });
  }

  const meta = [rotuloTipo(c.tipo), c.codigo, duracao(c.minutos), c.nivel ? NIVEIS[c.nivel] : null, c.tema].filter(Boolean) as string[];

  return (
    <div className="space-y-8">
      <div>
        {voltar}
        <div className="mt-4">
          <Cabecalho titulo={c.titulo} descricao={c.descricao ?? c.subtitulo ?? undefined}
            acoes={(
              <>
                <Button variant="outline" aria-pressed={!!p?.favorito} disabled={!progressoQ.isSuccess}
                  onClick={() => marcar.mutate({ conteudo: c.id, favorito: !p?.favorito })}>
                  <Star className={cn(p?.favorito && "fill-current")} aria-hidden /> {p?.favorito ? "Favorito" : "Favoritar"}
                </Button>
                {concluido ? (
                  <Button variant="ghost" onClick={() => concluir(false)} title="Voltar a marcar como não concluído">
                    <RotateCcw aria-hidden /> Desmarcar
                  </Button>
                ) : (
                  <Button onClick={() => concluir(true)} disabled={!progressoQ.isSuccess}><Check aria-hidden /> Marcar como concluído</Button>
                )}
              </>
            )} />
        </div>
        <div className="-mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          {concluido && <SeloConcluido />}
          <p className="text-[0.8125rem] font-medium tabular-nums text-muted-foreground">{meta.join(" · ")}</p>
        </div>
        {progressoQ.error && (
          <p role="status" className="mt-3 rounded-[10px] bg-warning/10 px-3 py-2 text-[0.8125rem] text-warning">
            Seu progresso não carregou agora. Recarregue a página para concluir ou favoritar.
          </p>
        )}
      </div>

      {c.video_url && (progressoQ.isLoading ? <div className="aspect-video w-full max-w-4xl animate-pulse rounded-[14px] bg-muted motion-reduce:animate-none" />
        : <Reprodutor link={c.video_url} titulo={c.titulo} retrato={c.formato_video === "retrato"} conteudo={progressoQ.isSuccess ? c.id : undefined} progresso={p} />)}

      {(c.corpo?.trim() || arquivo || c.link_url) && (
        <div className={cn("grid gap-6", (arquivo || c.link_url) && c.corpo?.trim() && "lg:grid-cols-[minmax(0,1fr)_18rem]")}>
          {c.corpo?.trim() && (
            <section aria-label="Texto do conteúdo" className="max-w-3xl rounded-[14px] border border-white/10 bg-card p-5 sombra-cartao sm:p-6">
              <TextoConteudo texto={c.corpo} />
            </section>
          )}
          {(arquivo || c.link_url) && (
            <aside aria-label="Materiais" className="max-w-md space-y-2 self-start rounded-[14px] border border-white/10 bg-card p-5 sombra-cartao">
              <h2 className="text-[0.9375rem] font-semibold">Materiais</h2>
              <p className="text-[0.8125rem] text-muted-foreground">Para usar na sua empresa.</p>
              <div className="flex flex-col gap-2 pt-2">
                {arquivo && (
                  <Button asChild>
                    <a href={arquivo} target="_blank" rel="noreferrer noopener" download><Download aria-hidden /> Baixar o arquivo</a>
                  </Button>
                )}
                {c.link_url && (
                  <Button asChild variant="outline">
                    <a href={c.link_url} target="_blank" rel="noreferrer noopener"><ExternalLink aria-hidden /> Abrir o material</a>
                  </Button>
                )}
              </div>
            </aside>
          )}
        </div>
      )}

      {semMaterial && (
        <Vazio titulo="Conteúdo em preparação">A Wise está terminando este material. Ele aparece aqui assim que for publicado.</Vazio>
      )}

      {proximos.length > 0 && (
        <section>
          <h2 className="mb-3 text-[1.1875rem] font-semibold">{trilha ? "A seguir na trilha" : "Para continuar"}</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {proximos.map((x) => (
              <CartaoConteudo key={x.id} c={x} para={paraConteudo(x.slug)} progresso={progresso.get(x.id)} compacto />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function VoltarPara({ to, rotulo }: { to: string; rotulo: string }) {
  return (
    <Link to={to} className="inline-flex min-h-11 max-w-full items-center gap-1 rounded-[8px] text-sm font-medium text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden /> <span className="truncate">{rotulo}</span>
    </Link>
  );
}

function EsqueletoConteudo() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando o conteúdo">
      <div className="h-4 w-24 animate-pulse rounded bg-muted" />
      <div className="space-y-3">
        <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
      </div>
      <div className="aspect-video w-full animate-pulse rounded-[14px] bg-muted" />
    </div>
  );
}
