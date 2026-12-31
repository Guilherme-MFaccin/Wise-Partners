import { useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Building2, ChevronLeft, ClipboardList, KeyRound, Store } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Segmentado } from "@/components/comum/Visoes";
import { Acompanhamentos } from "@/components/hub/consultoria/Acompanhamentos";
import { ProrrogarAcesso } from "@/components/hub/consultoria/ProrrogarAcesso";
import { PainelCronograma } from "@/components/hub/projeto/Cronograma";
import { EmpresaDoProjeto, SITUACAO } from "@/components/hub/projeto/dados";
import { Barra, PainelObjetivos } from "@/components/hub/projeto/Objetivos";
import { PainelVendas } from "@/components/hub/projeto/PainelVendas";
import { RelatorioProjeto } from "@/components/hub/projeto/Relatorio";
import { Anel } from "@/components/kit/Anel";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { Button } from "@/components/ui/button";
import { ok } from "@/lib/erros";
import { data, diaCurto, haQuanto } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Um cliente da consultoria (31/12/2026). Pergunta: "O que já foi feito e o que falta fazer?". O Resumo responde em uma tela: quanto andou, o que
// fazer agora, os meses e os objetivos. As outras partes são as mesmas telas que o cliente vê no portal dele.
const num = z.coerce.number();
const texto = z.string().nullable();
const Cliente = z.object({
  id: z.string(), empresa: z.string(), logo: texto, origem: texto, indicacao_id: texto, plano_id: texto, preparo: z.boolean(), na_comunidade: z.boolean(), ultimo_acesso: texto, mensagens: num,
  fase: z.enum(["diagnostico", "levantamento", "plano", "execucao", "fechamento"]),
  plano: z.object({ inicio: texto, fim: texto, meses: num, mes: num.nullable(), tempo: num.nullable() }).nullable(),
  tarefas: z.object({ total: num, feitas: num, atrasadas: num, semana: num, pct: num.nullable() }),
  agora: z.array(z.object({ titulo: z.string(), dono: texto, prazo: texto, atrasada: z.boolean(), fazendo: z.boolean(), vezes: num })),
  meses: z.array(z.object({ mes: num, tema: texto, inicio: texto, fim: texto, total: num, feitas: num, atrasadas: num, agora: z.boolean() })),
  metas: z.array(z.object({ id: z.string(), titulo: z.string(), pct: num.nullable(), situacao: z.enum(["concluido", "no_ritmo", "atencao", "atrasado", "sem_medida", "futuro"]), prazo: texto })),
});
type Cliente = z.infer<typeof Cliente>;

type Parte = "resumo" | "objetivos" | "cronograma" | "resultados" | "relatorio";
const PARTES: { id: Parte; rotulo: string }[] = [
  { id: "resumo", rotulo: "Resumo" }, { id: "objetivos", rotulo: "Objetivos" }, { id: "cronograma", rotulo: "Cronograma" }, { id: "resultados", rotulo: "Resultados" }, { id: "relatorio", rotulo: "Relatório" },
];
const cartao = "sombra-cartao rounded-[22px] border border-border bg-card";
const FASE: Record<"diagnostico" | "levantamento" | "plano", string> = {
  diagnostico: "A Wise ainda está fazendo o diagnóstico com a empresa.", levantamento: "A Wise espera os dados que pediu à empresa.", plano: "A Wise está montando o plano.",
};

export default function ClienteDaConsultoria() {
  const { id } = useParams();
  const { perfil, isInterno, isParcerias, cuidaDaRotina } = useAuth();
  const pode = isInterno && perfil?.papel !== "financeiro";
  const [params, setParams] = useSearchParams();
  const parte = PARTES.find((p) => p.id === params.get("ver"))?.id ?? "resumo";
  const q = useQuery({
    queryKey: ["projeto", id, "cliente"], enabled: pode && !!id,
    queryFn: async () => Cliente.nullable().parse(ok<unknown>(await supabase.rpc("consultoria_cliente" as never, { p_parceiro: id } as never))),
  });
  // No celular as partes rolam de lado: a escolhida fica à vista, sem mexer na rolagem da página
  const partes = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const faixa = partes.current?.querySelector<HTMLElement>("[role=tablist]"), ativa = faixa?.querySelector<HTMLElement>("[aria-selected=true]");
    if (faixa && ativa) faixa.scrollLeft = ativa.offsetLeft - faixa.offsetLeft - (faixa.clientWidth - ativa.offsetWidth) / 2;
  }, [parte, q.data]);
  const ir = (p: Parte) => setParams(p === "resumo" ? {} : { ver: p }, { replace: true });
  const voltar = (
    <Link to="/app/hub/empresas" className="-ml-1 mb-1 inline-flex min-h-11 items-center gap-1 text-[0.9375rem] text-muted-foreground hover:text-foreground">
      <ChevronLeft className="size-4" aria-hidden /> Consultoria de parceiros
    </Link>
  );
  if (!pode) return <div>{voltar}<Cabecalho titulo="Cliente" /><Vazio titulo="Sem permissão">Só a equipe da Wise vê os clientes da consultoria.</Vazio></div>;
  if (q.isLoading) return <div>{voltar}<EsqueletoTela blocos={["h-16", "h-48", "h-72"]} rotulo="Carregando o cliente" /></div>;
  if (q.error) return <div>{voltar}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>;
  const c = q.data;
  if (!c) return <div>{voltar}<Cabecalho titulo="Cliente" /><Vazio titulo="Empresa não encontrada">Ela pode ter saído da consultoria. Volte à lista para ver as outras.</Vazio></div>;

  return (
    <div>
      {voltar}
      <div className="flex items-start gap-4">
        <AvatarEmpresa nome={c.empresa} caminho={c.logo} tamanho="lg" className="mt-1 rounded-[14px]" />
        <div className="min-w-0 flex-1">
          <Cabecalho titulo={c.empresa} descricao={`${c.origem ? `Cliente indicado por ${c.origem}. ` : ""}O que já foi feito e o que falta fazer?`}
            acoes={c.na_comunidade && <Button asChild variant="outline"><Link to={`/app/comunidade/${c.id}`}><Store aria-hidden /> Ver na Comunidade</Link></Button>} />
        </div>
      </div>
      {!c.plano ? (
        <section className={cn(cartao, "p-6 sm:p-8")}>
          <h2 className="text-xl font-semibold tracking-[-0.018em]">O plano ainda não foi publicado</h2>
          <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            {c.preparo ? "Existe um plano em preparo." : c.fase in FASE ? FASE[c.fase as keyof typeof FASE] : ""} Quando ele for publicado, as tarefas, os objetivos e o cronograma aparecem aqui.
          </p>
        </section>
      ) : (
        <EmpresaDoProjeto value={c.id}>
          <div ref={partes}><Segmentado<Parte> rotulo="Partes do projeto" opcoes={PARTES} valor={parte} onChange={ir}
            className="mb-5 max-w-full overflow-x-auto [scrollbar-width:none] sm:inline-flex sm:[&>button]:min-w-[7rem] [&>button]:min-h-10 [&>button]:shrink-0 print:hidden" /></div>
          {parte === "resumo" && <ProrrogarAcesso empresaId={c.id} empresa={c.empresa} pode={cuidaDaRotina} />}
          {parte === "resumo" ? <Resumo c={c} ir={ir} /> : parte === "objetivos" ? <PainelObjetivos /> : parte === "cronograma" ? <PainelCronograma />
            : parte === "resultados" ? <PainelVendas /> : <RelatorioProjeto />}
        </EmpresaDoProjeto>
      )}
      {parte === "resumo" && (cuidaDaRotina || !isParcerias) && (
        <div className="mt-8 space-y-5">
          {c.plano_id && c.mensagens > 0 && <Acompanhamentos planoId={c.plano_id} grupo={undefined} />}
          <GrupoLinhas titulo="Para quem cuida desta conta">
            {c.indicacao_id && <Linha to={`/app/oportunidades/o/${c.indicacao_id}?aba=cliente`} icone={KeyRound} titulo="Acesso ao portal e dados pedidos" detalhe={c.ultimo_acesso ? `Último acesso ${haQuanto(c.ultimo_acesso)}` : "Ninguém da empresa entrou ainda"} />}
            {c.indicacao_id && <Linha to={`/app/oportunidades/o/${c.indicacao_id}`} icone={ClipboardList} titulo="Cartão da indicação" detalhe="A venda, o contrato e a comissão do parceiro" />}
            {isParcerias && <Linha to={`/app/parceiros/${c.id}`} icone={Building2} titulo="Cadastro da empresa" detalhe="Contatos, responsável e dados" />}
          </GrupoLinhas>
        </div>
      )}
    </div>
  );
}

function Resumo({ c, ir }: { c: Cliente; ir: (p: Parte) => void }) {
  const { tarefas: t, plano: p } = c;
  const quando = !p ? "" : c.fase === "fechamento" ? `O projeto terminou em ${data(p.fim)}.`
    : p.mes === null ? `O projeto começa em ${data(p.inicio)} e vai até ${data(p.fim)}.` : `Mês ${p.mes} de ${p.meses}, até ${data(p.fim)}. Já passou ${p.tempo ?? 0}% do tempo.`;
  return (
    <div className="space-y-5">
      <section aria-labelledby="t-feito" className={cn(cartao, "grid gap-7 p-5 sm:p-7 lg:grid-cols-2 lg:items-center lg:gap-12")}>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
          <Anel pct={t.pct ?? 0} rotulo="Tarefas feitas" />
          <div className="min-w-0 flex-1">
            <h2 id="t-feito" className="text-balance text-2xl font-semibold tracking-[-0.02em]">{t.feitas} de {t.total} tarefas feitas</h2>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{quando}</p>
            <p className="mt-4 flex flex-wrap gap-2">
              {t.atrasadas > 0 ? <Pilula tom="alerta">{t.atrasadas === 1 ? "1 atrasada" : `${t.atrasadas} atrasadas`}</Pilula> : <Pilula tom="menta">Nada atrasado</Pilula>}
              {t.semana > 0 && <Pilula>{t.semana === 1 ? "1 vence em 7 dias" : `${t.semana} vencem em 7 dias`}</Pilula>}
            </p>
          </div>
        </div>
        <ol aria-label="O plano, mês a mês" className="space-y-3.5">
          {c.meses.map((m) => (
            <li key={m.mes} aria-current={m.agora ? "step" : undefined}>
              <div className="flex items-start justify-between gap-4 text-[0.9375rem] leading-snug">
                <p className={cn("min-w-0 text-pretty", m.agora && "font-semibold")}><span className="mr-2 text-muted-foreground">Mês {m.mes}</span>{m.tema}</p>
                <span className="shrink-0 text-[0.8125rem] tabular-nums text-muted-foreground">{m.feitas} de {m.total}</span>
              </div>
              <Barra pct={m.total ? (100 * m.feitas) / m.total : 0} rotulo={`Mês ${m.mes}: ${m.feitas} de ${m.total} tarefas feitas`} className="mt-1.5 h-1.5" />
            </li>
          ))}
        </ol>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-labelledby="t-agora" className={cn(cartao, "flex flex-col p-5 sm:p-6")}>
          <h2 id="t-agora" className="text-lg font-semibold tracking-[-0.012em]">O que fazer agora</h2>
          {c.agora.length ? (
            <ol className="mt-2 flex-1 divide-y divide-border">
              {c.agora.map((x) => (
                <li key={`${x.titulo}-${x.prazo}`} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-pretty text-[0.9375rem] font-medium leading-snug">{x.titulo}</p>
                    <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">{[x.dono, x.vezes > 1 && `em ${x.vezes} contas`, x.fazendo && "já começou"].filter(Boolean).join(", ")}</p>
                  </div>
                  {x.prazo && <span className={cn("shrink-0 pt-0.5 text-right text-[0.8125rem] tabular-nums", x.atrasada ? "font-semibold text-warning" : "text-muted-foreground")}>{x.atrasada && <span className="block">Atrasada</span>}{diaCurto(x.prazo)}</span>}
                </li>
              ))}
            </ol>
          ) : <p className="mt-2 text-[0.9375rem] text-muted-foreground">Todas as tarefas foram feitas.</p>}
          <Button variant="outline" className="mt-3 self-start" onClick={() => ir("cronograma")}>Ver todas no cronograma</Button>
        </section>

        <section aria-labelledby="t-metas" className={cn(cartao, "p-5 sm:p-6")}>
          <h2 id="t-metas" className="text-lg font-semibold tracking-[-0.012em]">Aonde a empresa quer chegar</h2>
          {c.metas.length ? (
            <ul className="mt-2 divide-y divide-border">
              {c.metas.map((m) => (
                <li key={m.id} className="py-3">
                  <div className="flex items-start justify-between gap-4">
                    <p className="min-w-0 text-pretty text-[0.9375rem] font-medium leading-snug">{m.titulo}</p>
                    {m.situacao !== "futuro" && <span className="shrink-0"><Pilula tom={SITUACAO[m.situacao].tom}>{SITUACAO[m.situacao].rotulo}</Pilula></span>}
                  </div>
                  {m.situacao !== "futuro" && <div className="mt-2 flex items-center gap-3"><Barra pct={m.pct ?? 0} rotulo={`Avanço: ${m.titulo}`} className="h-1.5 flex-1" /><span className="text-sm font-semibold tabular-nums">{m.pct ?? 0}%</span></div>}
                  {m.prazo && <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{m.situacao === "futuro" ? "Ainda não começou, até" : "Até"} {diaCurto(m.prazo)}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-[0.9375rem] text-muted-foreground">O plano ainda não tem objetivos definidos.</p>}
          <Button variant="outline" className="mt-3" onClick={() => ir("objetivos")}>Ver os objetivos e as medições</Button>
        </section>
      </div>
    </div>
  );
}
