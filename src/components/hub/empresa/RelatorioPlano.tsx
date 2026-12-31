import { createContext, lazy, Suspense, useContext, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, BookOpen, Check, ChevronDown, CircleHelp, ClipboardList, PlayCircle, Wrench } from "lucide-react";
import { Pilula } from "@/components/comum/Selos";
import { mapaProgresso, useConteudos, useProgresso, useTrilhas } from "@/components/hub/formacao/dados";
import { mesesDoPlano, type PlanoConteudo } from "@/lib/hub/plano";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";

const BarrasSensibilidade = lazy(() => import("@/components/hub/empresa/Graficos").then((m) => ({ default: m.BarrasSensibilidade })));

// Seções do relatório de resultado dentro do plano (15/12/2026): o mesmo conteúdo que a consultoria entrega em PDF,
// lido no portal. Cada seção some quando o plano não traz o dado, então planos antigos e o plano inicial seguem iguais.
// A Imersão Wise Makers (código IMS) é uma trilha; as aulas avulsas (A01 a A13) são conteúdos com código.

export const TRILHA_IMERSAO = "imersao-wise-makers";

// Dentro de Recolhidas, cada seção vira uma linha que abre ao toque: a página fica curta e nada do relatório se perde.
const EmLinhas = createContext(false);
export function Recolhidas({ titulo, texto, children }: { titulo: string; texto?: string; children: React.ReactNode }) {
  return (
    <section aria-label={titulo}>
      <TituloParte titulo={titulo} texto={texto} />
      <EmLinhas.Provider value>
        <div className="sombra-cartao overflow-hidden rounded-[20px] border border-border bg-card [&>*+*]:border-t [&>*+*]:border-border">{children}</div>
      </EmLinhas.Provider>
    </section>
  );
}

/** Título de uma parte da página do plano */
export function TituloParte({ titulo, texto, id }: { titulo: string; texto?: string; id?: string }) {
  return (
    <header className="mb-5 max-w-[44rem]">
      <h2 id={id} className="text-balance font-display text-[1.5rem] font-bold leading-[1.12] tracking-[-0.022em] sm:text-[1.875rem]">{titulo}</h2>
      {texto && <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">{texto}</p>}
    </header>
  );
}

/** Tira as marcas de fonte do meio da frase ("[Reunião 1 · 17:33]"). Elas continuam em Evidência e em De onde vieram as informações. */
export function semFontes(t: string): string;
export function semFontes(t?: string | null): string | undefined;
export function semFontes(t?: string | null) {
  return t?.replace(/\s*\[(?:Reuni(?:ão|ões)|Doc|Vídeo|Mercado|Dados?|Site)\b[^\]]*\]/g, "").trim() || undefined;
}

export function Cartao({ titulo, id, children, className, acao, subtitulo }: {
  titulo: string; id: string; children: React.ReactNode; className?: string; acao?: React.ReactNode; subtitulo?: string;
}) {
  if (useContext(EmLinhas)) {
    return (
      <details className="group/linha">
        <summary className="flex min-h-[3.75rem] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 transition-colors duration-100 hover:bg-muted/50 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6 [&::-webkit-details-marker]:hidden">
          <h3 id={id} className="min-w-0 text-base font-semibold leading-snug">{titulo}</h3>
          <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open/linha:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <div className="px-5 pb-6 pt-1 sm:px-6">
          {(subtitulo || acao) && (
            <div className="mb-4 flex items-start justify-between gap-3">
              {subtitulo && <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{subtitulo}</p>}
              {acao}
            </div>
          )}
          {children}
        </div>
      </details>
    );
  }
  return (
    <section aria-labelledby={id} className={cn("sombra-cartao min-w-0 rounded-[20px] border border-border bg-card p-5 sm:p-6", className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-[1.0625rem] font-semibold leading-snug">{titulo}</h2>
          {subtitulo && <p className="mt-1 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{subtitulo}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

export function Parcial({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[10px] bg-white/[0.04] px-3 py-2 text-sm text-muted-foreground">{children}</p>;
}

function Leitura({ children }: { children?: string }) {
  if (!children) return null;
  return <p className="mt-4 max-w-[72ch] rounded-[10px] bg-primary/[0.07] p-3 text-sm leading-relaxed">{children}</p>;
}

function Bloco({ titulo, children, className }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <h3 className="text-xs font-medium text-muted-foreground">{titulo}</h3>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

// ------------------------------------------------------------------ decisões que não esperam
// O que decidir e quem decide ficam à vista; o porquê e a evidência abrem ao toque.
const RESUMO = "inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-[6px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden";
export function Decisoes({ c }: { c: PlanoConteudo }) {
  const lista = c.decisoes_criticas ?? [];
  const antes = c.antes_do_recesso ?? [];
  if (!lista.length && !antes.length) return null;
  return (
    <section aria-labelledby="plano-decisoes">
      <TituloParte id="plano-decisoes" titulo="Decisões que não podem esperar" texto={semFontes(c.decisoes_criticas_resumo)} />
      <ol className={cn("grid gap-3 sm:gap-4", lista.length > 2 ? "lg:grid-cols-3" : "md:grid-cols-2")}>
        {lista.map((d, i) => (
          <li key={d.decisao} className="sombra-cartao flex min-w-0 flex-col rounded-[20px] border border-border bg-card p-5 sm:p-6">
            <span className="font-display text-[2rem] font-bold leading-none tabular-nums text-menta-400" aria-hidden>{i + 1}</span>
            <h3 className="mt-3 text-[1.0625rem] font-semibold leading-snug">{semFontes(d.decisao)}</h3>
            {d.quem_decide && <p className="mt-2 text-sm text-muted-foreground">Quem decide: <span className="text-foreground">{d.quem_decide}</span></p>}
            {(d.por_que_agora || d.se_nao_decidir_em_30_dias || d.evidencia) && (
              <details className="group mt-auto pt-3">
                <summary className={RESUMO}>Por que agora<ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden /></summary>
                <div className="space-y-3 pt-1 text-sm leading-relaxed">
                  {d.por_que_agora && <p>{semFontes(d.por_que_agora)}</p>}
                  {d.se_nao_decidir_em_30_dias && <p><span className="text-muted-foreground">Se não decidir em 30 dias: </span>{semFontes(d.se_nao_decidir_em_30_dias)}</p>}
                  {d.evidencia && <p className="border-t border-border pt-3 text-xs text-muted-foreground">{d.evidencia}</p>}
                </div>
              </details>
            )}
          </li>
        ))}
      </ol>
      {antes.length > 0 && (
        <details className="group mt-4 rounded-[20px] border border-border bg-card px-5 py-1.5 sm:px-6">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[0.9375rem] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            {c.antes_do_recesso_titulo ?? "Antes do recesso"}<ChevronDown className="size-5 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
          </summary>
          <ul className="list-disc space-y-1.5 pb-4 pl-5 text-sm leading-relaxed">{antes.map((a) => <li key={a}>{semFontes(a)}</li>)}</ul>
        </details>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ prioridades com impacto, esforço e risco
// Uma linha por prioridade, com o mês; o que fazer e as notas abrem ao toque.
const NOTA_1_5 = ["", "muito baixo", "baixo", "médio", "alto", "muito alto"];
export function Prioridades({ c }: { c: PlanoConteudo }) {
  const lista = [...(c.prioridades ?? [])].sort((a, b) => a.ordem - b.ordem);
  if (!lista.length) return null;
  return (
    <section aria-labelledby="plano-objetivos">
      <TituloParte id="plano-objetivos" titulo="O que vem primeiro" texto={semFontes(c.prioridades_resumo)} />
      <ol className="sombra-cartao divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card">
        {lista.map((p) => (
          <li key={p.ordem}>
            <details className="group">
              <summary className="flex min-h-[3.75rem] cursor-pointer list-none items-center gap-4 px-5 py-3.5 transition-colors duration-100 hover:bg-muted/50 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6 [&::-webkit-details-marker]:hidden">
                <span className="w-6 shrink-0 font-display text-xl font-bold tabular-nums text-menta-400" aria-hidden>{p.ordem}</span>
                <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                  <span className="block text-[0.9375rem] font-semibold leading-snug sm:text-base">{p.titulo}</span>
                  {p.quando && <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground sm:mt-0 sm:max-w-[16rem] sm:shrink-0 sm:text-right">{p.quando}</span>}
                </span>
                <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <div className="grid gap-5 px-5 pb-6 text-sm leading-relaxed sm:pl-[4rem] sm:pr-6 md:grid-cols-[minmax(0,1fr)_15rem]">
                <div className="space-y-2">
                  {p.o_que_fazer && <p className="max-w-[68ch]">{semFontes(p.o_que_fazer)}</p>}
                  {p.impacto_esperado && <p><span className="text-muted-foreground">Resultado esperado: </span>{semFontes(p.impacto_esperado)}</p>}
                  {p.se_nao_fizer && <p><span className="text-muted-foreground">Se não fizer: </span>{semFontes(p.se_nao_fizer)}</p>}
                  {!!p.causas_raiz?.length && <p className="text-muted-foreground">Resolve: {p.causas_raiz.join("; ")}</p>}
                </div>
                {p.impacto != null && (
                  <dl className="space-y-2.5 self-start text-[0.8125rem]">
                    {([["Impacto", p.impacto], ["Esforço", p.esforco], ["Risco de não fazer", p.risco_nao_fazer]] as const).map(([nome, v]) => (
                      <div key={nome}>
                        <dt className="flex justify-between gap-2"><span className="text-muted-foreground">{nome}</span><span>{v ? NOTA_1_5[v] : "sem nota"}</span></dt>
                        <dd className="mt-1 flex gap-1" aria-label={v ? `${v} de 5` : "sem nota"}>
                          {[1, 2, 3, 4, 5].map((n) => <span key={n} aria-hidden className={cn("h-1.5 flex-1 rounded-full", v && n <= v ? "bg-primary" : "bg-muted")} />)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </details>
          </li>
        ))}
      </ol>
      {c.prioridades_leitura && <p className="mt-3 max-w-[72ch] px-1 text-[0.8125rem] leading-relaxed text-muted-foreground">{semFontes(c.prioridades_leitura)}</p>}
    </section>
  );
}

// ------------------------------------------------------------------ arquitetura da solução
export function Arquitetura({ c }: { c: PlanoConteudo }) {
  const a = c.arquitetura;
  if (!a?.colunas?.length) return null;
  return (
    <Cartao titulo={a.titulo ?? "Como as frentes se encaixam"} id="plano-arquitetura">
      <ol className="grid gap-3 md:grid-cols-3">
        {a.colunas.map((col, i) => (
          <li key={col.nome} className="relative min-w-0 rounded-[10px] border border-white/10 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums", i === 0 ? "bg-primary text-primary-foreground" : "bg-white/[0.08]")} aria-hidden>{i + 1}</span>
              {col.nome}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">{col.itens.map((it) => <li key={it} className="rounded-[8px] bg-white/[0.04] px-3 py-2">{it}</li>)}</ul>
          </li>
        ))}
      </ol>
      <Leitura>{a.logica}</Leitura>
    </Cartao>
  );
}

// ------------------------------------------------------------------ trilha de aulas do plano
export function TrilhaPlano({ c, leitura = false }: { c: PlanoConteudo; leitura?: boolean }) {
  const rotas = useRotasHub();
  const conteudosQ = useConteudos();
  const trilhasQ = useTrilhas();
  const progQ = useProgresso();
  const aulas = [...(c.trilha_aulas ?? [])].sort((a, b) => a.ordem - b.ordem);
  const porCodigo = useMemo(() => new Map((conteudosQ.data ?? []).filter((x) => x.codigo).map((x) => [x.codigo!, x])), [conteudosQ.data]);
  const prog = useMemo(() => mapaProgresso(progQ.data), [progQ.data]);
  const imersao = (trilhasQ.data ?? []).find((t) => t.slug === TRILHA_IMERSAO);
  if (!aulas.length) return null;

  const feita = (codigo?: string) => {
    if (!codigo) return false;
    if (codigo === "IMS") return !!imersao?.itens.length && imersao.itens.every((i) => prog.get(i.conteudo_id)?.concluido_em);
    const x = porCodigo.get(codigo);
    return !!(x && prog.get(x.id)?.concluido_em);
  };
  const link = (codigo?: string) => {
    // 16/12/2026: a Imersão não aparece mais como curso para a empresa; o link leva à primeira aula ainda não vista
    if (codigo === "IMS") {
      if (rotas.interno && imersao) return rotas.trilha(imersao.slug);
      const proxima = imersao?.itens.find((i) => !prog.get(i.conteudo_id)?.concluido_em) ?? imersao?.itens[0];
      const aula = proxima && (conteudosQ.data ?? []).find((x) => x.id === proxima.conteudo_id);
      return aula ? rotas.conteudo(aula.slug) : rotas.aulas;
    }
    const x = codigo ? porCodigo.get(codigo) : undefined;
    return x ? rotas.conteudo(x.slug) : null;
  };
  const feitas = aulas.filter((a) => feita(a.codigo)).length;
  const minutos = aulas.reduce((s, a) => s + (a.minutos ?? 0), 0);

  return (
    <Cartao titulo="Trilha de aulas do seu plano" id="plano-trilha" subtitulo={c.trilha_resumo}
      acao={!leitura && <Pilula tom={feitas === aulas.length ? "menta" : "neutro"}>{feitas} de {aulas.length} assistidas</Pilula>}>
      {minutos > 0 && !c.trilha_resumo && <p className="-mt-2 mb-3 text-xs tabular-nums text-muted-foreground">Cerca de {Math.round(minutos / 60)} h de aula ao todo, uma ou duas por semana.</p>}
      <ol className="divide-y divide-white/10 rounded-[10px] border border-white/10">
        {aulas.map((a) => {
          const ok = !leitura && feita(a.codigo);
          const destino = leitura ? null : link(a.codigo);
          const corpo = (
            <>
              <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                ok ? "bg-primary text-primary-foreground" : "bg-white/[0.06] text-muted-foreground")} aria-hidden>
                {ok ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : a.ordem}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-snug">{a.titulo}</span>
                <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {a.mes && <span>Mês {a.mes}</span>}
                  {a.minutos ? <span className="tabular-nums">{a.minutos} min</span> : null}
                  {a.quem_assiste && <span>{a.quem_assiste}</span>}
                  {!leitura && <span className="sr-only">{ok ? "Assistida" : "Ainda não assistida"}</span>}
                </span>
                {a.por_que_agora && <span className="mt-1.5 block text-sm text-muted-foreground">{a.por_que_agora}</span>}
                {a.entregavel && <span className="mt-1 block text-sm"><span className="text-muted-foreground">Depois da aula: </span>{a.entregavel}</span>}
              </span>
              {destino && <PlayCircle className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />}
            </>
          );
          return (
            <li key={`${a.ordem}-${a.codigo}`}>
              {destino ? (
                <Link to={destino} className="flex items-start gap-3 px-3 py-3 text-sm hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">{corpo}</Link>
              ) : <div className="flex items-start gap-3 px-3 py-3 text-sm">{corpo}</div>}
            </li>
          );
        })}
      </ol>
      {(c.como_estudar || c.sem_aula_no_catalogo) && (
        <div className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          {c.como_estudar && <Bloco titulo="Como estudar"><p className="leading-relaxed">{c.como_estudar}</p></Bloco>}
          {c.sem_aula_no_catalogo && <Bloco titulo="Temas sem aula no catálogo"><p className="leading-relaxed text-muted-foreground">{c.sem_aula_no_catalogo}</p></Bloco>}
        </div>
      )}
    </Cartao>
  );
}

// ------------------------------------------------------------------ como usar o portal durante o plano
export function ComoUsar({ meses = 3 }: { meses?: number }) {
  const rotas = useRotasHub();
  const itens = [
    { icone: ClipboardList, titulo: "Tarefas", texto: "Cada ação do plano é uma tarefa, com responsável, prazo e o que entregar. Veja em lista ou em quadro, mude o andamento e conclua.", to: rotas.tarefas, acao: "Abrir as tarefas" },
    { icone: BookOpen, titulo: "Formação", texto: "As aulas da trilha ficam aqui. A tarefa de cada aula abre o vídeo direto, e o portal marca o que você já assistiu.", to: rotas.aulas, acao: "Abrir as aulas" },
    { icone: Wrench, titulo: "Ferramentas", texto: meses > 3 ? "Calculadoras e modelos para montar metas, funil e rotina, usados nas tarefas a partir do mês 2." : "Calculadoras e modelos para montar metas, funil e rotina, usados nas tarefas dos meses 2 e 3.", to: rotas.ferramentas, acao: "Abrir as ferramentas" },
  ];
  return (
    <Cartao titulo={`Como usar o portal nos ${meses} meses`} id="plano-como-usar">
      <ul className="grid gap-3 md:grid-cols-3">
        {itens.map((i) => (
          <li key={i.titulo} className="flex min-w-0 flex-col gap-2 rounded-[10px] bg-white/[0.03] p-4">
            <i.icone className="h-5 w-5 text-menta-400" aria-hidden />
            <h3 className="font-semibold">{i.titulo}</h3>
            <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{i.texto}</p>
            <Link to={i.to} className="inline-flex items-center gap-1 self-start rounded-[4px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {i.acao}<ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

// ------------------------------------------------------------------ tese e motor de receita
const TOM_STATUS: Record<string, "menta" | "alerta" | "neutro"> = { medido: "menta", ausente: "alerta", estimado: "neutro" };
export function Tese({ c }: { c: PlanoConteudo }) {
  const [verNumeros, setVerNumeros] = useState(false);
  const t = c.tese;
  if (!t) return null;
  const sens = (t.sensibilidade ?? []).filter((s) => typeof s.efeito_percentual === "number")
    .map((s) => ({ elo: s.elo, efeito: s.efeito_percentual as number, destaque: s.destaque }));
  const resumo = `Efeito na receita quando cada elo melhora: ${sens.map((s) => `${s.elo}, mais ${s.efeito}%`).join("; ")}.`;
  return (
    <>
      <Cartao titulo={t.titulo ?? "A tese do diagnóstico"} id="plano-tese">
        <div className="max-w-[72ch] space-y-3 text-[0.9375rem] leading-relaxed">{(t.paragrafos ?? []).map((p) => <p key={p}>{p}</p>)}</div>
        {!!t.hipoteses?.length && (
          <ul className="mt-4 space-y-2">
            {t.hipoteses.map((h) => (
              <li key={h.texto} className="flex gap-2 rounded-[10px] bg-white/[0.03] p-3 text-sm">
                <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden />
                <span><span className="font-medium">Hipótese: </span>{h.texto}{h.confirma && <span className="text-muted-foreground"> Confirma com: {h.confirma}</span>}</span>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      {!!t.motor?.length && (
        <Cartao titulo="O motor de receita, elo por elo" id="plano-motor">
          <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {t.motor.map((m, i) => (
              <li key={m.elo} className="flex min-w-0 flex-col gap-1.5 rounded-[10px] border border-white/10 p-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs tabular-nums text-muted-foreground">Elo {i + 1}</span>
                  {m.status && <Pilula tom={TOM_STATUS[m.status] ?? "neutro"}>{m.status === "ausente" ? "Sem dado" : m.status === "medido" ? "Medido" : m.status}</Pilula>}
                </div>
                <p className="font-semibold leading-snug">{m.elo}</p>
                {m.descricao && <p className="text-xs text-muted-foreground">{m.descricao}</p>}
                <p className="mt-auto pt-1 text-lg font-semibold tabular-nums">{m.valor_texto ?? "A medir"}</p>
                {m.nota && <p className="text-xs text-muted-foreground">{m.nota}</p>}
              </li>
            ))}
          </ol>
          {t.receita_base?.descricao && (
            <div className="mt-2 flex flex-col gap-1 rounded-[10px] border border-dashed border-white/15 p-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <span><span className="font-semibold">Receita da base: </span><span className="text-muted-foreground">{t.receita_base.descricao}</span></span>
              {t.receita_base.valor_texto && <span className="shrink-0 font-medium">{t.receita_base.valor_texto}</span>}
            </div>
          )}
          {t.motor_rodape && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t.motor_rodape}</p>}
        </Cartao>
      )}

      {sens.length > 0 && (
        <Cartao titulo={t.sensibilidade_titulo ?? "Onde cada melhora pesa na receita"} id="plano-sensibilidade"
          acao={<button type="button" onClick={() => setVerNumeros((v) => !v)} aria-pressed={verNumeros}
            className="shrink-0 rounded-[6px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{verNumeros ? "Ver gráfico" : "Ver números"}</button>}>
          {verNumeros ? (
            <table className="w-full text-sm">
              <caption className="sr-only">Efeito na receita por elo</caption>
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2 font-medium">Elo que melhora</th><th className="pb-2 text-right font-medium">Receita sobe</th></tr></thead>
              <tbody className="divide-y divide-white/10">{sens.map((s) => <tr key={s.elo}><td className="py-2 pr-3">{s.elo}</td><td className="py-2 text-right font-semibold tabular-nums">{s.efeito.toLocaleString("pt-BR")}%</td></tr>)}</tbody>
            </table>
          ) : (
            <Suspense fallback={<div className="h-[300px] animate-pulse rounded-[10px] bg-muted motion-reduce:animate-none" />}>
              <BarrasSensibilidade dados={sens} resumo={resumo} />
            </Suspense>
          )}
          <Leitura>{t.sensibilidade_leitura}</Leitura>
        </Cartao>
      )}

      {(!!t.dinheiro_na_mesa?.length || t.capacidade || t.qualidade_da_receita) && (
        <Cartao titulo="Dinheiro na mesa" id="plano-dinheiro" subtitulo={t.dinheiro_na_mesa_resumo}>
          {!!t.dinheiro_na_mesa?.length && (
            <ul className="divide-y divide-white/10 rounded-[10px] border border-white/10">
              {t.dinheiro_na_mesa.map((d) => (
                <li key={d.vazamento} className="flex flex-col gap-1 px-3 py-3 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    <p className="font-medium">{d.vazamento}</p>
                    {d.calculo && <p className="mt-0.5 text-xs text-muted-foreground">Como calcular: {d.calculo}</p>}
                    {d.fonte && <p className="mt-0.5 text-xs text-muted-foreground">{d.fonte}</p>}
                  </div>
                  <span className="shrink-0 text-right">{d.valor_texto ? <span className="font-semibold tabular-nums">{d.valor_texto}</span> : d.valor != null ? <span className="font-semibold tabular-nums">{d.valor.toLocaleString("pt-BR")}{d.unidade ? ` ${d.unidade}` : ""}</span> : <Pilula tom="alerta">A calcular com os dados</Pilula>}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 grid gap-4 text-sm md:grid-cols-3">
            {t.capacidade && <Bloco titulo="Capacidade"><p className="leading-relaxed">{t.capacidade}</p></Bloco>}
            {t.qualidade_da_receita && <Bloco titulo="Qualidade da receita"><p className="leading-relaxed">{t.qualidade_da_receita}</p></Bloco>}
            {t.referencia_mercado && <Bloco titulo="Referência de mercado"><p className="leading-relaxed">{t.referencia_mercado}</p></Bloco>}
          </div>
        </Cartao>
      )}
    </>
  );
}

// ------------------------------------------------------------------ gargalos: árvore de causas
export function Gargalos({ c }: { c: PlanoConteudo }) {
  const g = c.gargalos;
  if (!g) return null;
  const arv = g.arvore;
  const colunas = arv ? [
    { titulo: "Sintomas", itens: (arv.sintomas ?? []).map((s) => ({ id: s.id, texto: s.texto, extra: undefined as string | undefined })) },
    { titulo: "Causas intermediárias", itens: (arv.causas_intermediarias ?? []).map((s) => ({ id: s.id, texto: s.texto, extra: s.explica?.length ? `Explica ${s.explica.join(", ")}` : undefined })) },
    { titulo: "Causas raiz", raiz: true, itens: (arv.causas_raiz ?? []).map((s) => ({ id: s.id, texto: s.texto, extra: [s.categoria, s.confianca ? `confiança ${s.confianca.toLowerCase()}` : null, s.explica?.length ? `explica ${s.explica.join(", ")}` : null].filter(Boolean).join(", ") })) },
  ].filter((col) => col.itens.length) : []; // relatório sem causas intermediárias mostra só duas colunas
  return (
    <>
      {colunas.some((col) => col.itens.length) && (
        <Cartao titulo="Do sintoma à causa raiz" id="plano-arvore" subtitulo={g.resumo}>
          <div className={cn("grid gap-4", colunas.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
            {colunas.map((col) => (
              <div key={col.titulo} className="min-w-0">
                <h3 className={cn("mb-2 text-xs font-medium", "raiz" in col ? "text-warning" : "text-muted-foreground")}>{col.titulo}</h3>
                <ul className="space-y-1.5">
                  {col.itens.map((it) => (
                    <li key={it.id} className={cn("rounded-[8px] px-3 py-2 text-sm", "raiz" in col ? "border border-warning/30 bg-warning/[0.06]" : "bg-white/[0.04]")}>
                      <span className="mr-1.5 text-xs font-semibold tabular-nums text-muted-foreground">{it.id}</span>{it.texto}
                      {it.extra && <span className="mt-0.5 block text-xs text-muted-foreground">{it.extra}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <Leitura>{g.leitura_arvore}</Leitura>
        </Cartao>
      )}
      {!!g.analise_causas?.length && (
        <Cartao titulo="Por que cada causa raiz importa" id="plano-causas">
          <ul className="grid gap-3 md:grid-cols-2">
            {g.analise_causas.map((a) => (
              <li key={a.causa_raiz} className="min-w-0 rounded-[10px] bg-white/[0.03] p-4 text-sm">
                <p className="font-semibold">{a.causa_raiz}</p>
                {a.por_que_e_causa && <p className="mt-1.5 leading-relaxed">{a.por_que_e_causa}</p>}
                {a.sintomas_que_explica && <p className="mt-1.5 text-muted-foreground">Explica: {a.sintomas_que_explica}</p>}
                {a.se_tratar_so_sintomas && <p className="mt-1.5 text-muted-foreground">Se tratar só o sintoma: {a.se_tratar_so_sintomas}</p>}
              </li>
            ))}
          </ul>
        </Cartao>
      )}
      {!!g.tabela?.length && (
        <Cartao titulo="Gargalos com a evidência" id="plano-gargalos">
          <ul className="divide-y divide-white/10 rounded-[10px] border border-white/10">
            {g.tabela.map((l) => (
              <li key={l.sintoma} className="px-3 py-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-medium">{l.sintoma}</p>
                  <span className="flex gap-1.5">{l.categoria && <Pilula tom="neutro">{l.categoria}</Pilula>}{l.confianca && <Pilula tom={/alta/i.test(l.confianca) ? "menta" : "neutro"}>Confiança {l.confianca.toLowerCase()}</Pilula>}</span>
                </div>
                {l.causa_raiz && <p className="mt-1"><span className="text-muted-foreground">Causa raiz: </span>{l.causa_raiz}</p>}
                {l.evidencia && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{l.evidencia}</p>}
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </>
  );
}

// ------------------------------------------------------------------ o que foi dito e o que os dados mostram
export function DitoDados({ c }: { c: PlanoConteudo }) {
  const d = c.dito_x_dados;
  if (!d?.divergencias?.length) return null;
  return (
    <Cartao titulo="O que foi dito e o que os dados mostram" id="plano-dito" subtitulo={d.resumo}>
      <ul className="space-y-3">
        {d.divergencias.map((x) => (
          <li key={x.tema} className="rounded-[10px] border border-white/10 p-4 text-sm">
            <p className="font-semibold">{x.tema}</p>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              {x.versao_reuniao && <Bloco titulo="Na reunião"><p className="leading-relaxed">{x.versao_reuniao}</p></Bloco>}
              {x.versao_dados && <Bloco titulo="Nos dados e documentos"><p className="leading-relaxed">{x.versao_dados}</p></Bloco>}
            </div>
            {x.leitura && <p className="mt-3 border-t border-white/10 pt-3 leading-relaxed text-muted-foreground">{x.leitura}</p>}
          </li>
        ))}
      </ul>
      {!!d.passar_a_medir?.length && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold">Passar a medir</h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">{d.passar_a_medir.map((m) => <li key={m} className="rounded-[8px] bg-white/[0.04] px-3 py-2 text-sm">{m}</li>)}</ul>
          {d.passar_a_medir_leitura && <p className="mt-2 text-sm text-muted-foreground">{d.passar_a_medir_leitura}</p>}
        </div>
      )}
    </Cartao>
  );
}

// ------------------------------------------------------------------ pilar a pilar
export function MedidorNota({ nota, escala }: { nota: number; escala: number }) {
  return (
    <span className="flex items-center gap-2" aria-label={`Nota ${nota} de ${escala}`}>
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: escala }, (_, i) => <span key={i} className={cn("h-2 w-6 rounded-full", i < nota ? "bg-primary" : "bg-white/10")} />)}
      </span>
      <span className="text-sm font-semibold tabular-nums" aria-hidden>{nota} de {escala}</span>
    </span>
  );
}

export function PilaresDetalhe({ c }: { c: PlanoConteudo }) {
  const p = c.pilares;
  if (!p?.detalhe?.length) return null;
  const escala = p.escala ?? 100;
  return (
    <Cartao titulo="Pilar a pilar" id="plano-pilares" subtitulo={p.resumo}>
      {p.por_que_limita && (
        <div className="mb-4 rounded-[10px] border border-warning/30 bg-warning/[0.06] p-4 text-sm">
          <p className="font-semibold">{p.pilar_que_limita} é o pilar que mais limita</p>
          <p className="mt-1 leading-relaxed">{p.por_que_limita}</p>
        </div>
      )}
      <ul className="space-y-2">
        {p.detalhe.map((d) => (
          <li key={d.pilar}>
            <details className="group rounded-[10px] border border-white/10 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="min-w-0 font-semibold">{d.pilar}{d.pilar === p.pilar_que_limita && <span className="ml-2 text-xs font-medium text-warning">mais limita</span>}</span>
                <span className="flex items-center gap-3">
                  {escala <= 5 ? <MedidorNota nota={d.nota} escala={escala} /> : <span className="text-sm font-semibold tabular-nums">{d.nota} de {escala}</span>}
                  <span className="hidden w-28 text-xs text-muted-foreground sm:inline">{d.confianca ? `confiança ${d.confianca.toLowerCase()}` : ""}</span>
                  <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
                </span>
              </summary>
              <div className="space-y-3 border-t border-white/10 px-4 py-4 text-sm">
                {!!d.justificativa?.length && (
                  <Bloco titulo="Por que esta nota"><ul className="space-y-1.5">{d.justificativa.map((j) => <li key={j.texto} className="leading-relaxed">{j.texto}</li>)}</ul></Bloco>
                )}
                <div className="grid gap-3 md:grid-cols-2">
                  {!!d.proximo_nivel?.length && <Bloco titulo="Para subir de nível"><ul className="space-y-1">{d.proximo_nivel.map((x) => <li key={x}>{x}</li>)}</ul></Bloco>}
                  {d.risco_atual && <Bloco titulo="Risco de ficar como está"><p>{d.risco_atual}</p></Bloco>}
                </div>
                {d.hipotese && <p className="text-xs text-muted-foreground">Hipótese: {d.hipotese}</p>}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

// ------------------------------------------------------------------ riscos, dados ausentes e o que vem depois
const nivel = (x: string) => ({ media: "média", medio: "médio" } as Record<string, string>)[x.toLowerCase()] ?? x.toLowerCase();
const GRUPOS_ALERTA: [string, string][] = [["execucao", "Na execução"], ["oculto", "Ocultos"], ["politico", "Entre as pessoas"], ["financeiro", "Financeiros"]];
export function Alertas({ c }: { c: PlanoConteudo }) {
  const lista = c.alertas ?? [];
  if (!lista.length) return null;
  const grupos = GRUPOS_ALERTA.map(([id, rotulo]) => ({ id, rotulo, itens: lista.filter((a) => (a.grupo ?? "execucao") === id) })).filter((g) => g.itens.length);
  const soltos = lista.filter((a) => a.grupo && !GRUPOS_ALERTA.some(([id]) => id === a.grupo));
  if (soltos.length) grupos.push({ id: "outros", rotulo: "Outros", itens: soltos });
  return (
    <Cartao titulo="Riscos para acompanhar" id="plano-alertas" subtitulo={c.alertas_resumo}>
      <div className="space-y-5">
        {grupos.map((g) => (
          <div key={g.id}>
            <h3 className="mb-2 text-xs font-medium text-muted-foreground">{g.rotulo}</h3>
            <ul className="grid gap-3 md:grid-cols-2">
              {g.itens.map((a) => (
                <li key={a.risco} className="min-w-0 rounded-[10px] bg-white/[0.03] p-4 text-sm">
                  <p className="flex gap-2 font-semibold"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />{a.risco}</p>
                  {(a.probabilidade || a.impacto) && <p className="mt-1 text-xs text-muted-foreground">{[a.probabilidade && `Chance ${nivel(a.probabilidade)}`, a.impacto && `impacto ${nivel(a.impacto)}`].filter(Boolean).join(", ")}</p>}
                  {a.evidencia && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{a.evidencia}</p>}
                  {a.sinal_alerta && <p className="mt-2"><span className="text-muted-foreground">Sinal de alerta: </span>{a.sinal_alerta}</p>}
                  {a.resposta && <p className="mt-1"><span className="text-muted-foreground">O que fazer: </span>{a.resposta}</p>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Cartao>
  );
}

export function DadosAusentes({ c }: { c: PlanoConteudo }) {
  const d = c.dados_ausentes;
  if (!d?.tabela?.length && !d?.perguntas_proxima_conversa?.length) return null;
  return (
    <Cartao titulo="Dados que faltam" id="plano-dados" subtitulo={d.resumo}>
      {!!d.tabela?.length && (
        <ul className="divide-y divide-white/10 rounded-[10px] border border-white/10">
          {d.tabela.map((l) => (
            <li key={l.dado} className="grid gap-1 px-3 py-3 text-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] md:gap-4">
              <div className="min-w-0"><p className="font-medium">{l.dado}</p>{l.por_que_importa && <p className="mt-0.5 text-xs text-muted-foreground">{l.por_que_importa}</p>}</div>
              <div className="min-w-0 text-xs text-muted-foreground">{l.onde_buscar && <p>Onde buscar: {l.onde_buscar}</p>}{l.decisao_comprometida && <p className="mt-0.5">Trava: {l.decisao_comprometida}</p>}</div>
              {l.prazo_sugerido && <span className="self-start"><Pilula tom="neutro">{l.prazo_sugerido}</Pilula></span>}
            </li>
          ))}
        </ul>
      )}
      {!!d.perguntas_proxima_conversa?.length && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold">Para a próxima conversa</h3>
          <ol className="mt-2 space-y-1.5 text-sm">
            {d.perguntas_proxima_conversa.map((q, i) => (
              <li key={q.pergunta} className="flex gap-2"><span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">{i + 1}.</span><span>{q.pergunta}{q.pilar && <span className="text-muted-foreground"> ({q.pilar})</span>}</span></li>
            ))}
          </ol>
        </div>
      )}
    </Cartao>
  );
}

export function OndeTrava({ c }: { c: PlanoConteudo }) {
  const o = c.onde_trava;
  const depois = c.depois_do_horizonte ?? [];
  if (!o?.frentes?.length && !depois.length && !o?.proximos_passos) return null;
  return (
    <Cartao titulo="Onde a execução pode travar, e o que vem depois" id="plano-trava" subtitulo={o?.resumo}>
      {!!o?.frentes?.length && (
        <ul className="grid gap-3 md:grid-cols-2">
          {o.frentes.map((f) => (
            <li key={f.frente} className="min-w-0 rounded-[10px] bg-white/[0.03] p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-semibold">{f.frente}</p>
                <span className="flex gap-1.5">{f.mes && <Pilula tom="neutro">{f.mes}</Pilula>}{f.complexidade && <Pilula tom={/alta/i.test(f.complexidade) ? "alerta" : "neutro"}>{f.complexidade}</Pilula>}</span>
              </div>
              {f.por_que_trava && <p className="mt-1.5 leading-relaxed text-muted-foreground">{f.por_que_trava}</p>}
            </li>
          ))}
        </ul>
      )}
      {depois.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold">Depois dos {mesesDoPlano(c)} meses</h3>
          <ul className="mt-2 grid gap-2 md:grid-cols-2">
            {depois.map((d) => <li key={d.frente} className="rounded-[8px] bg-white/[0.04] px-3 py-2 text-sm"><span className="font-medium">{d.frente}</span>{d.por_que_depois && <span className="mt-0.5 block text-xs text-muted-foreground">{d.por_que_depois}</span>}</li>)}
          </ul>
        </div>
      )}
      {o?.proximos_passos && <Leitura>{o.proximos_passos}</Leitura>}
    </Cartao>
  );
}

export function Fontes({ c }: { c: PlanoConteudo }) {
  const f = c.anexos?.fontes ?? [];
  if (!f.length) return null;
  return (
    <Cartao titulo="De onde vieram as informações" id="plano-fontes">
      <ul className="divide-y divide-white/10 text-sm">
        {f.map((x) => (
          <li key={x.insumo} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between sm:gap-4">
            <span><span className="font-medium">{x.insumo}</span>{x.detalhe && <span className="text-muted-foreground">. {x.detalhe}</span>}</span>
            {x.data && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{x.data}</span>}
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

/** O plano traz as seções do relatório completo (feito pela consultoria) */
export function temRelatorio(c: PlanoConteudo) {
  return !!(c.tese || c.gargalos || c.dito_x_dados || c.alertas?.length || c.dados_ausentes || c.pilares?.detalhe?.length);
}
