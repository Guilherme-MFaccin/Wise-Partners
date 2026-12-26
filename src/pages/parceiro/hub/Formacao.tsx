import { useDeferredValue, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Star, X } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AulasParceiro } from "@/components/app-parceiro/Aulas";
import { useAcessoHub } from "@/components/catalogo/dados";
import { MesmasDasTarefas } from "@/components/hub/empresa/MesmasDasTarefas";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";
import {
  TIPOS_CONTEUDO, ehSemPermissao, mapaProgresso, useConteudos, useMarcar, useMeusCertificados, useProgresso, useTrilhas,
  type Conteudo, type Progresso,
} from "@/components/hub/formacao/dados";
import { CartaoConteudo, CartaoTrilha, EsqueletoCartoes, SemPermissao } from "@/components/hub/formacao/Partes";

const TODOS = "todos";

function normalizar(t: string) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Biblioteca da Formação (antigo Wise Hub): continuar de onde parou, trilhas (só para o time da Wise) e o catálogo com busca e filtros.
// A mesma tela serve à empresa (/parceiro/formacao) e ao time da Wise (/app/formacao/aulas).
export default function Formacao() {
  const r = useRotasHub();
  const { data: acesso } = useAcessoHub();
  // O parceiro do programa vê a versão curta, uma lista só
  if (!r.interno && acesso?.parceiroPrograma && !acesso.cliente_hub) return <AulasParceiro />;
  return <Biblioteca />;
}

function Biblioteca() {
  const r = useRotasHub();
  const conteudosQ = useConteudos();
  const trilhasQ = useTrilhas();
  const progressoQ = useProgresso();
  const certQ = useMeusCertificados();
  const marcar = useMarcar();

  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState<string>(TODOS);
  const [tema, setTema] = useState<string>(TODOS);
  const [favoritos, setFavoritos] = useState(false);
  const termo = normalizar(useDeferredValue(busca).trim());

  const conteudos = useMemo(() => conteudosQ.data ?? [], [conteudosQ.data]);
  const progresso = useMemo(() => mapaProgresso(progressoQ.data), [progressoQ.data]);
  const porId = useMemo(() => new Map(conteudos.map((c) => [c.id, c])), [conteudos]);

  const tipos = useMemo(() => {
    const n = new Map<string, number>();
    conteudos.forEach((c) => n.set(c.tipo, (n.get(c.tipo) ?? 0) + 1));
    return [{ id: TODOS, rotulo: "Todos", n: conteudos.length },
      ...Object.entries(TIPOS_CONTEUDO).filter(([k]) => n.has(k)).map(([k, v]) => ({ id: k, rotulo: v, n: n.get(k) }))];
  }, [conteudos]);
  const temas = useMemo(() => [...new Set(conteudos.map((c) => c.tema).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")), [conteudos]);

  const filtrados = useMemo(() => conteudos.filter((c) => {
    if (tipo !== TODOS && c.tipo !== tipo) return false;
    if (tema !== TODOS && c.tema !== tema) return false;
    if (favoritos && !progresso.get(c.id)?.favorito) return false;
    if (termo) {
      const alvo = normalizar([c.titulo, c.subtitulo, c.descricao, c.tema, c.codigo].filter(Boolean).join(" "));
      if (!termo.split(/\s+/).every((p) => alvo.includes(p))) return false;
    }
    return true;
  }), [conteudos, tipo, tema, favoritos, termo, progresso]);

  // Em andamento: abertos e não concluídos, do acesso mais recente para o mais antigo
  const emAndamento = useMemo(() => [...(progressoQ.data ?? [])]
    .filter((p) => !p.concluido_em && porId.has(p.conteudo_id))
    .sort((a, b) => b.ultimo_acesso.localeCompare(a.ultimo_acesso))
    .slice(0, 3)
    .map((p) => porId.get(p.conteudo_id)!), [progressoQ.data, porId]);
  const nadaFeito = !(progressoQ.data ?? []).length;
  const paraComecar = useMemo(() => conteudos.filter((c) => c.destaque).slice(0, 3), [conteudos]);

  const filtrando = tipo !== TODOS || tema !== TODOS || favoritos || !!termo;
  const limpar = () => { setTipo(TODOS); setTema(TODOS); setFavoritos(false); setBusca(""); };
  const favoritar = (c: Conteudo, p?: Progresso) => marcar.mutate({ conteudo: c.id, favorito: !p?.favorito });

  const cabecalho = (
    <><Cabecalho titulo={r.interno ? "Formação" : "Aulas"} descricao={r.interno ? "O que vale aprender agora para vender melhor?" : "Qual aula você quer rever?"} />{!r.interno && <MesmasDasTarefas oque="aulas" />}</>
  );

  if (conteudosQ.error) {
    return (
      <div>
        {cabecalho}
        {ehSemPermissao(conteudosQ.error)
          ? <SemPermissao>A formação abre para quem tem acesso ativo ao portal. Fale com a Wise se você acha que deveria ver esta área.</SemPermissao>
          : <ErroCarga erro={conteudosQ.error} aoTentar={() => conteudosQ.refetch()} />}
      </div>
    );
  }

  const carregando = conteudosQ.isLoading;
  const trilhas = trilhasQ.data ?? [];

  return (
    <div className="space-y-10">
      <div>
        {cabecalho}
        {progressoQ.error && (
          <p role="status" className="-mt-4 rounded-[10px] bg-warning/10 px-3 py-2 text-[0.8125rem] text-warning">
            Seu progresso não carregou agora. O catálogo está completo, mas os selos de concluído e os favoritos podem faltar.
          </p>
        )}
      </div>

      {!carregando && conteudos.length > 0 && (emAndamento.length > 0 || (nadaFeito && paraComecar.length > 0)) && (
        <Secao titulo={emAndamento.length ? "Continuar de onde parou" : "Para começar"}>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {(emAndamento.length ? emAndamento : paraComecar).map((c) => (
              <CartaoConteudo key={c.id} c={c} para={r.conteudo(c.slug)} progresso={progresso.get(c.id)} compacto
                onFavoritar={() => favoritar(c, progresso.get(c.id))} />
            ))}
          </div>
        </Secao>
      )}

      {/* 16/12/2026: na área da empresa e do parceiro a Formação mostra só as aulas; trilhas ficam para o time da Wise */}
      {r.interno && (trilhasQ.isLoading || trilhas.length > 0 || trilhasQ.error) && (
        <Secao titulo="Trilhas" detalhe="Sequências com certificado ao final">
          {trilhasQ.error ? <ErroCarga erro={trilhasQ.error} aoTentar={() => trilhasQ.refetch()} />
            : trilhasQ.isLoading ? <div className="h-32 animate-pulse rounded-[14px] bg-muted" aria-busy="true" aria-label="Carregando trilhas" />
              : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {trilhas.map((t) => {
                    const visiveis = t.itens.filter((i) => porId.has(i.conteudo_id));
                    const feitos = visiveis.filter((i) => progresso.get(i.conteudo_id)?.concluido_em).length;
                    return (
                      <CartaoTrilha key={t.id} t={t} para={r.trilha(t.slug)} feitos={feitos} total={visiveis.length}
                        certificado={!!certQ.data?.some((x) => x.trilha_id === t.id)} />
                    );
                  })}
                </div>
              )}
        </Secao>
      )}

      <Secao titulo="Biblioteca" detalhe={carregando ? undefined : filtrando ? `${filtrados.length} de ${conteudos.length}` : `${conteudos.length} conteúdos`}>
        {conteudos.length > 0 && (
          <div className="mb-5 space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por título, tema ou código"
                  aria-label="Buscar na biblioteca" className="pl-9" />
              </div>
              <div className="flex gap-2">
                {temas.length > 1 && (
                  <Select value={tema} onValueChange={setTema}>
                    <SelectTrigger className="min-w-0 flex-1 sm:w-44" aria-label="Filtrar por tema"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={TODOS}>Todos os temas</SelectItem>
                      {temas.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
                <Button type="button" variant="outline" aria-pressed={favoritos} onClick={() => setFavoritos((v) => !v)}
                  className={cn("shrink-0", favoritos && "border-transparent bg-foreground text-background hover:bg-foreground/90")}>
                  <Star className={cn(favoritos && "fill-current")} aria-hidden /> Favoritos
                </Button>
              </div>
            </div>
            {tipos.length > 2 && <Chips opcoes={tipos} valor={tipo} onChange={setTipo} rotulo="Filtrar por tipo" />}
          </div>
        )}

        {carregando ? <EsqueletoCartoes /> : conteudos.length === 0 ? (
          <Vazio titulo="A biblioteca está sendo montada">
            As aulas, os playbooks e as planilhas aparecem aqui assim que a Wise publicar.
            {r.interno && <div className="mt-4"><Button asChild variant="outline"><Link to={r.metodo}>Abrir o Método Wise</Link></Button></div>}
          </Vazio>
        ) : filtrados.length === 0 ? (
          <Vazio titulo={favoritos && !termo && tipo === TODOS && tema === TODOS ? "Nenhum favorito ainda" : "Nada encontrado com esses filtros"}>
            {favoritos && !termo && tipo === TODOS && tema === TODOS
              ? "Toque na estrela de um conteúdo para guardar aqui o que você quer rever."
              : "Tente outra palavra ou tire um dos filtros."}
            <div className="mt-4"><Button variant="outline" onClick={limpar}><X aria-hidden /> Limpar filtros</Button></div>
          </Vazio>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {filtrados.map((c) => (
              <CartaoConteudo key={c.id} c={c} para={r.conteudo(c.slug)} progresso={progresso.get(c.id)}
                onFavoritar={() => favoritar(c, progresso.get(c.id))} />
            ))}
          </div>
        )}
      </Secao>
    </div>
  );
}

function Secao({ titulo, detalhe, children }: { titulo: string; detalhe?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[1.1875rem] font-semibold">{titulo}</h2>
        {detalhe && <span className="text-[0.8125rem] tabular-nums text-muted-foreground">{detalhe}</span>}
      </div>
      {children}
    </section>
  );
}
