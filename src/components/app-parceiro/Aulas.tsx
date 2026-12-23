import { useMemo, useState } from "react";
import { CheckCircle2, Search } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Input } from "@/components/ui/input";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { duracao, ehSemPermissao, mapaProgresso, rotuloTipo, useConteudos, useProgresso, type Conteudo } from "@/components/hub/formacao/dados";
import { iconeTipo } from "@/components/hub/formacao/Partes";

const normalizar = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Aulas para o parceiro do programa (25/12/2026): uma lista só, com o que está pela metade em cima. A busca entra quando a lista cresce;
// os filtros por tema, tipo e favoritos ficam para a empresa cliente e o time da Wise, que estudam a biblioteca inteira.
export function AulasParceiro() {
  const q = useConteudos();
  const progressoQ = useProgresso();
  const [busca, setBusca] = useState("");
  const progresso = useMemo(() => mapaProgresso(progressoQ.data), [progressoQ.data]);
  const cab = <Cabecalho titulo="Aulas" descricao="O que vale aprender agora para vender melhor?" />;

  if (q.isLoading) return <div className="mx-auto max-w-2xl lg:mx-0"><EsqueletoTela blocos={["h-24", "h-72"]} rotulo="Carregando as aulas" /></div>;
  if (q.error) return (
    <div className="mx-auto max-w-2xl lg:mx-0">{cab}
      {ehSemPermissao(q.error) ? <Vazio titulo="As aulas não estão abertas para este acesso">Fale com a Wise se você acha que deveria ver esta área.</Vazio>
        : <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />}
    </div>
  );
  const todas = q.data ?? [];
  const termo = normalizar(busca.trim());
  const visiveis = termo ? todas.filter((c) => normalizar([c.titulo, c.subtitulo, c.tema].filter(Boolean).join(" ")).includes(termo)) : todas;
  const abertas = visiveis.filter((c) => progresso.has(c.id) && !progresso.get(c.id)!.concluido_em);
  const resto = visiveis.filter((c) => !abertas.includes(c));
  const linha = (c: Conteudo) => (
    <Linha key={c.id} icone={iconeTipo(c.tipo)} titulo={c.titulo} detalhe={[rotuloTipo(c.tipo), duracao(c.minutos)].filter(Boolean).join(", ")}
      to={`/parceiro/formacao/${c.slug}`}
      direita={progresso.get(c.id)?.concluido_em ? <CheckCircle2 className="size-5 text-menta-400" role="img" aria-label="Concluída" /> : undefined} />
  );

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      {cab}
      {progressoQ.error && <p role="status" className="mb-4 rounded-[14px] bg-warning/10 px-4 py-3 text-sm text-warning">O seu progresso não carregou agora. A lista está completa.</p>}
      {todas.length === 0 ? <Vazio titulo="As aulas estão sendo preparadas">Elas aparecem aqui assim que a Wise publicar.</Vazio> : (
        <div className="space-y-6">
          {todas.length > 10 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar uma aula" aria-label="Buscar uma aula" className="h-12 rounded-full pl-11" />
            </div>
          )}
          {abertas.length > 0 && <GrupoLinhas titulo="Continuar">{abertas.map(linha)}</GrupoLinhas>}
          {resto.length > 0 && <GrupoLinhas titulo={abertas.length ? "Outras aulas" : undefined}>{resto.map(linha)}</GrupoLinhas>}
          {visiveis.length === 0 && <Vazio titulo="Nenhuma aula com essa palavra">Tente outro termo.</Vazio>}
        </div>
      )}
    </div>
  );
}
