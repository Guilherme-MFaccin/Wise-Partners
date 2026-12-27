// Seções do plano na forma da devolutiva (questionário v2, 18/12/2026): os 3 pontos que travam a venda, a grade 5x5,
// a meta em escada e as hipóteses. Mais o PDF (impressão do navegador) e o resumo pronto para o WhatsApp.
// Cada seção some quando o plano não traz o dado, então planos antigos seguem iguais.
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileDown, MessageCircle, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { moeda } from "@/lib/formato";
import type { PlanoConteudo } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import { Cartao } from "@/components/hub/empresa/RelatorioPlano";

export function TresPontos({ c }: { c: PlanoConteudo }) {
  const p = c.tres_pontos ?? [];
  if (!p.length) return null;
  return (
    <Cartao titulo="Os 3 pontos que mais travam a venda hoje" id="plano-tres-pontos" subtitulo="Cada um vira um bloco de 30 dias do plano, nesta ordem.">
      <ol className="space-y-5">
        {p.map((x) => (
          <li key={x.ordem} className="grid gap-3 sm:grid-cols-[2rem_minmax(0,1fr)]">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground tabular-nums" aria-hidden>{x.ordem}</span>
            <div className="min-w-0 space-y-2">
              <h3 className="text-base font-semibold leading-snug">{x.titulo}{x.nota != null && <span className="ml-2 text-sm font-normal text-muted-foreground">nota {x.nota.toLocaleString("pt-BR")} de 5</span>}</h3>
              <dl className="grid gap-x-6 gap-y-2 text-sm leading-relaxed sm:grid-cols-2">
                <div><dt className="text-xs font-medium text-muted-foreground">Sintoma</dt><dd>{x.sintoma}</dd></div>
                <div><dt className="text-xs font-medium text-muted-foreground">Causa provável</dt><dd>{x.causa_provavel}</dd></div>
                {!!x.numeros?.length && <div><dt className="text-xs font-medium text-muted-foreground">O que você contou</dt><dd><ul className="space-y-0.5">{x.numeros.map((n) => <li key={n}>{n}</li>)}</ul></dd></div>}
                <div><dt className="text-xs font-medium text-muted-foreground">Se nada mudar</dt><dd>{x.consequencia}</dd></div>
              </dl>
              {x.por_que && <p className="text-sm text-muted-foreground">{x.por_que}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Cartao>
  );
}

export function GradePlano({ c }: { c: PlanoConteudo }) {
  const g = c.pilares?.grade ?? [];
  if (!g.length) return null;
  const angulos = g[0].notas.map((n) => n.angulo);
  return (
    <Cartao titulo="As 25 frases, pilar por ângulo" id="plano-grade" subtitulo="Quanto mais escura a casa, mais aquilo acontece hoje. Interrogação é Não sei, que fica fora das médias.">
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[300px] border-separate border-spacing-1 text-center text-sm">
          <caption className="sr-only">Notas de 1 a 5 das 25 frases: pilares nas linhas e ângulos nas colunas.</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left text-xs font-medium text-muted-foreground">Pilar</th>
              {angulos.map((a) => (
                <th key={a} scope="col" className="text-xs font-medium text-muted-foreground">
                  <abbr title={a} className="no-underline sm:hidden">{a.slice(0, 3)}</abbr><span className="hidden sm:inline">{a.split(" ")[0]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.map((l) => (
              <tr key={l.pilar}>
                <th scope="row" className="pr-1 text-left font-normal">{l.pilar}</th>
                {l.notas.map((n) => (
                  <td key={n.angulo} className={cn("h-9 rounded-[6px] tabular-nums", (n.nota == null || n.nota === 0) && "border border-dashed border-white/20 text-muted-foreground")}
                    style={n.nota ? { background: `hsl(var(--chart-1) / ${0.12 + (n.nota / 5) * 0.6})`, color: n.nota >= 4 ? "hsl(var(--primary-foreground))" : undefined } : undefined}>
                    {n.nota == null ? "-" : n.nota === 0 ? "?" : n.nota}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Cartao>
  );
}

const NOME_MES: Record<string, string> = { jan: "Janeiro", fev: "Fevereiro", mar: "Março", abr: "Abril", mai: "Maio", jun: "Junho", jul: "Julho", ago: "Agosto", set: "Setembro", out: "Outubro", nov: "Novembro", dez: "Dezembro" };

export function MetaEscadaPlano({ c }: { c: PlanoConteudo }) {
  const m = c.meta_escada;
  if (!m?.escada?.length) return null;
  const maior = Math.max(...m.escada.map((e) => e.valor));
  return (
    <Cartao titulo="Meta em escada" id="plano-escada" subtitulo={m.leitura}>
      {m.hipotese && <p className="mb-3 text-sm text-muted-foreground">Hipótese: a base usa uma estimativa ou a faixa do cadastro. Com o faturamento exato, a escada fica mais precisa.</p>}
      <ol className="grid gap-1.5 sm:grid-cols-2 sm:gap-x-6">
        {m.escada.map((e) => (
          <li key={e.mes} className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span className="text-muted-foreground">{NOME_MES[e.mes] ?? e.mes}</span>
            <span className="h-2 rounded-full bg-chart-1" style={{ width: `${Math.max(6, (e.valor / maior) * 100)}%` }} aria-hidden />
            <span className="tabular-nums">{moeda(e.valor)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm">Total da escada no ano: <span className="font-semibold tabular-nums">{moeda(m.total_escada)}</span>{m.meta_anual ? <> para uma meta de <span className="font-semibold tabular-nums">{moeda(m.meta_anual)}</span></> : null}.</p>
    </Cartao>
  );
}

export function Hipoteses({ c }: { c: PlanoConteudo }) {
  const h = c.hipoteses ?? [];
  if (!h.length) return null;
  return (
    <Cartao titulo="Hipóteses usadas no plano" id="plano-hipoteses" subtitulo="Estimativas, não números da empresa. Mandar os dados troca cada uma pelo valor real.">
      <ul className="space-y-1.5 text-sm leading-relaxed">{h.map((x) => <li key={x}>{x}</li>)}</ul>
    </Cartao>
  );
}

/** Texto curto para mandar no WhatsApp: o retrato, os 3 pontos e o que fazer nos primeiros 30 dias. */
export function resumoWhatsApp(c: PlanoConteudo): string {
  const linhas = [`*${c.capa?.titulo ?? "Plano de ação"}*${c.capa?.cliente ? `, ${c.capa.cliente}` : ""}`];
  if (c.pilares?.media != null) linhas.push(`Média da Matriz: ${c.pilares.media.toLocaleString("pt-BR")} de ${c.pilares.escala ?? 5}.`);
  if (c.tres_pontos?.length) linhas.push("", "*O que mais trava a venda*", ...c.tres_pontos.map((p) => `${p.ordem}. ${p.titulo}: ${p.sintoma}`));
  const m1 = c.roteiro?.find((m) => m.mes === 1);
  if (m1) linhas.push("", `*${m1.tema ?? "Primeiros 30 dias"}*`, ...m1.frentes.flatMap((f) => f.acoes).slice(0, 5).map((a) => `[ ] ${a.titulo}`));
  if (c.meta_escada?.leitura) linhas.push("", c.meta_escada.leitura);
  return linhas.join("\n");
}

/** PDF pela impressão do navegador, sempre no tema claro (fundo branco no papel); o tema volta depois. */
export function imprimir() {
  const html = document.documentElement;
  const escuro = html.classList.contains("dark");
  if (escuro) html.classList.remove("dark");
  const volta = () => { if (escuro) html.classList.add("dark"); window.removeEventListener("afterprint", volta); };
  window.addEventListener("afterprint", volta);
  window.print();
}

/** No papel tudo aparece aberto: as partes recolhidas abrem na hora de imprimir e voltam como estavam. */
export function useAbrirNaImpressao() {
  useEffect(() => {
    let fechadas: HTMLDetailsElement[] = [];
    const abre = () => { fechadas = [...document.querySelectorAll<HTMLDetailsElement>("main details:not([open])")]; fechadas.forEach((d) => { d.open = true; }); };
    const fecha = () => { fechadas.forEach((d) => { d.open = false; }); fechadas = []; };
    window.addEventListener("beforeprint", abre);
    window.addEventListener("afterprint", fecha);
    return () => { window.removeEventListener("beforeprint", abre); window.removeEventListener("afterprint", fecha); };
  }, []);
}

export function AcoesPlano({ c }: { c: PlanoConteudo }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button variant="outline" className="h-11 rounded-full" onClick={imprimir}><FileDown className="mr-1.5 h-4 w-4" aria-hidden />Baixar PDF</Button>
      <Button variant="outline" className="h-11 rounded-full" asChild>
        <a href={`https://wa.me/?text=${encodeURIComponent(resumoWhatsApp(c))}`} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="mr-1.5 h-4 w-4" aria-hidden />Resumo no WhatsApp
        </a>
      </Button>
    </div>
  );
}

type MinhaReavaliacao = { cadastro_id: string; chave: string; codigo: string | null; concluido_em: string | null; depois: unknown } | null;

/** A partir de 80 dias do diagnóstico, convida para a reavaliação (as 25 frases de novo, com antes e depois). */
export function CartaoReavaliacao() {
  const { data } = useQuery({
    queryKey: ["minha-reavaliacao"], staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("minha_reavaliacao" as never);
      if (error) throw error;
      return data as unknown as MinhaReavaliacao;
    },
  });
  if (!data?.concluido_em || !data.codigo) return null;
  const dias = Math.floor((Date.now() - new Date(data.concluido_em).getTime()) / 86_400_000);
  if (dias < 80 && !data.depois) return null;
  const url = `/c/${data.codigo}/plano?id=${data.cadastro_id}&chave=${data.chave}&reavaliar=1`;
  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-primary/30 bg-primary/10 p-4 text-sm print:hidden sm:flex-row sm:items-center sm:justify-between">
      <span>{data.depois ? "A reavaliação está feita. Veja o que mudou nos 5 pilares desde o diagnóstico." : `Já se passaram ${dias} dias do diagnóstico. Responda as 25 frases de novo e veja o antes e depois.`}</span>
      <Button asChild variant="outline" className="h-11 shrink-0 rounded-full">
        <a href={url}><RefreshCw className="mr-2 h-4 w-4" aria-hidden />{data.depois ? "Ver o antes e depois" : "Fazer a reavaliação"}</a>
      </Button>
    </div>
  );
}
