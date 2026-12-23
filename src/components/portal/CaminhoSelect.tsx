import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, Link2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ok } from "@/lib/erros";
import { data, dataHora } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ErroCarga } from "@/components/comum/Estados";

// Caminho até o Select (23/12/2026): o parceiro comercial só é Select, e só recebe o link de afiliado, depois de aceitar os
// termos, concluir o curso Como vender a Wise Makers e passar na prova final. A situação vem pronta do banco (caminho_select).
export type Caminho = {
  aplica: boolean;
  select: boolean;
  select_desde: string | null;
  termos: { feito: boolean; em: string | null };
  curso: { feito: boolean; trilha_id: string | null; titulo: string | null; total: number; feitos: number; pessoa: string | null };
  prova: { feito: boolean; em: string | null; por: string | null; perguntas: number; nota_minima: number; ultima_nota: number | null; libera_em: string | null };
};

export const CHAVE_CAMINHO = "caminho-select";

export function useCaminhoSelect(parceiroId: string | null | undefined, ativo = true) {
  return useQuery({
    enabled: !!parceiroId && ativo,
    queryKey: [CHAVE_CAMINHO, parceiroId],
    queryFn: async () => ok<any>(await supabase.rpc("caminho_select" as any, { p_parceiro: parceiroId })) as Caminho | null,
  });
}

type Passo = { chave: string; titulo: string; detalhe: string; feito: boolean; progresso?: number };

function passosDe(c: Caminho, interno: boolean): Passo[] {
  const { termos, curso, prova } = c;
  const nota = prova.ultima_nota == null ? null : `Última nota: ${Number(prova.ultima_nota).toLocaleString("pt-BR")}%.`;
  return [
    { chave: "termos", titulo: "Aceitar os termos", feito: termos.feito,
      detalhe: termos.feito ? `Aceitos em ${data(termos.em)}` : interno ? "O parceiro ainda não aceitou." : "Leia e toque em Aceito os termos de serviço." },
    { chave: "curso", titulo: "Fazer o curso", feito: curso.feito, progresso: curso.total ? curso.feitos / curso.total : 0,
      detalhe: curso.feito ? `${curso.total} aulas concluídas`
        : `${curso.feitos} de ${curso.total} aulas${interno && curso.pessoa ? `, por ${curso.pessoa}` : ""}` },
    { chave: "prova", titulo: "Passar na prova", feito: prova.feito,
      detalhe: prova.feito ? `Aprovada em ${data(prova.em)}${prova.por ? `, por ${prova.por}` : ""}`
        : prova.libera_em ? `${nota} Nova tentativa a partir de ${dataHora(prova.libera_em)}.`
        : nota ? `${nota} Já dá para tentar de novo.`
        : `${prova.perguntas} perguntas, com ${prova.nota_minima}% de acertos.` },
  ];
}

// O próximo passo vira o único botão do cartão
function acaoDe(c: Caminho): { to: string; texto: string } {
  const trilha = `/parceiro/capacitacao/${c.curso.trilha_id ?? "como_vender"}`;
  if (!c.termos.feito) return { to: "/parceiro/contrato", texto: "Ler e aceitar os termos" };
  if (!c.curso.feito) return { to: trilha, texto: c.curso.feitos ? "Continuar o curso" : "Começar o curso" };
  if (c.prova.libera_em) return { to: trilha, texto: "Rever as aulas" };
  return { to: `${trilha}#prova`, texto: "Fazer a prova" };
}

export function PassosSelect({ caminho, interno = false }: { caminho: Caminho; interno?: boolean }) {
  const passos = passosDe(caminho, interno);
  const atual = passos.find((p) => !p.feito)?.chave;
  return (
    <ol className="grid gap-5 md:grid-cols-3 md:gap-6">
      {passos.map((p, i) => (
        <li key={p.chave} className="flex gap-3" aria-current={atual === p.chave ? "step" : undefined}>
          <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums",
            p.feito ? "bg-menta-500 text-primary-foreground" : atual === p.chave ? "border-2 border-menta-500 text-foreground" : "bg-muted text-muted-foreground")}>
            {p.feito ? <Check className="size-4" strokeWidth={3} /> : i + 1}
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <p className={cn("text-base font-semibold leading-snug", !p.feito && atual !== p.chave && "text-muted-foreground")}>
              {p.titulo}<span className="sr-only">{p.feito ? ", feito" : atual === p.chave ? ", passo atual" : ", depois"}</span>
            </p>
            <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{p.detalhe}</p>
            {atual === p.chave && p.progresso !== undefined && (
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full rounded-full bg-menta-500" style={{ width: `${Math.round(p.progresso * 100)}%` }} />
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

// O cartão do parceiro (25/12/2026): um passo por vez. O passo de agora em destaque com o único botão; os outros, em uma linha cada
export function CaminhoSelect({ parceiroId, titulo = "Libere o seu link" }: { parceiroId: string; titulo?: string }) {
  const q = useCaminhoSelect(parceiroId);
  if (q.isLoading) return <div className="h-72 rounded-[22px] border bg-card motion-safe:animate-pulse" role="status" aria-label="Carregando o seu caminho" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const c = q.data;
  if (!c?.aplica || c.select) return null;
  const passos = passosDe(c, false);
  const atual = passos.find((p) => !p.feito);
  const acao = acaoDe(c);
  const n = passos.filter((p) => p.feito).length;
  return (
    <section className="rounded-[22px] border border-menta-500/40 bg-card p-5 sm:p-6" aria-labelledby="t-caminho">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="t-caminho" className="text-xl font-semibold tracking-[-0.015em]">{titulo}</h2>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{n} de {passos.length}</span>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {passos.map((p) => (
          <span key={p.chave} className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/15">
            <span className="block h-full rounded-full bg-menta-500" style={{ width: p.feito ? "100%" : p === atual ? `${Math.round((p.progresso ?? 0) * 100)}%` : 0 }} />
          </span>
        ))}
      </div>
      <ol className="mt-5 space-y-3">
        {passos.map((p, i) => (
          <li key={p.chave} className="flex items-start gap-3" aria-current={p === atual ? "step" : undefined}>
            <span aria-hidden className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
              p.feito ? "bg-menta-500 text-primary-foreground" : p === atual ? "border-2 border-menta-500" : "bg-muted text-muted-foreground")}>
              {p.feito ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block leading-7", p === atual ? "text-base font-semibold" : "text-[0.9375rem] text-muted-foreground")}>
                {p.titulo}<span className="sr-only">{p.feito ? ", feito" : p === atual ? ", passo atual" : ", depois"}</span>
              </span>
              {p === atual && <span className="block text-sm leading-relaxed text-muted-foreground">{p.detalhe}</span>}
            </span>
          </li>
        ))}
      </ol>
      <Button asChild size="lg" className="mt-6 h-12 w-full text-base"><Link to={acao.to}>{acao.texto}</Link></Button>
      <p className="mt-3 text-center text-sm text-muted-foreground">Basta uma pessoa da empresa fazer o curso e a prova.</p>
    </section>
  );
}

// Na ficha do parceiro, para o time da Wise: em que passo a empresa está
export function CaminhoSelectFicha({ parceiroId }: { parceiroId: string }) {
  const q = useCaminhoSelect(parceiroId);
  if (q.isLoading) return <div className="h-32 rounded-[14px] border bg-card motion-safe:animate-pulse" aria-busy="true" aria-label="Carregando" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const c = q.data;
  if (!c?.aplica) return null;
  return (
    <section className="rounded-[14px] border bg-card p-4 sm:p-5" aria-labelledby="t-caminho-ficha">
      <h2 id="t-caminho-ficha" className="font-semibold">Caminho até o Select</h2>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">
        {c.select ? `Select desde ${data(c.select_desde)}. O link de afiliado está liberado.` : "O nível Select e o link de afiliado saem sozinhos quando os três passos estiverem feitos."}
      </p>
      {c.select && !c.prova.feito
        ? <p className="flex items-start gap-2 text-sm text-muted-foreground"><Link2 className="mt-0.5 size-4 shrink-0" aria-hidden /> Já era parceira antes da regra de 23/12/2026 e manteve o nível. O curso e a prova continuam recomendados.</p>
        : <PassosSelect caminho={c} interno />}
    </section>
  );
}
