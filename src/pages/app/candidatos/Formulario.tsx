import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileDown, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ok, toastErro } from "@/lib/erros";
import { data } from "@/lib/formato";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { EditorQuestionario } from "@/components/formulario/EditorQuestionario";
import { cn } from "@/lib/utils";
import { exportarRoteiro, FAIXAS, type Questionario, type Respostas } from "@shared/diagnostico360";

// Cadastros, Formulário (18/12/2026): o questionário v2 visto pela Wise. Funil por parceiro, onde as empresas param,
// tempo por etapa, leads acima de R$ 300 mil, fila de diagnósticos concluídos com exportação no formato do roteiro,
// pesquisa e o editor dos textos do questionário. Parceiros de demonstração ficam fora (migração 86).

type Painel = {
  funil: { parceiro: string; parceiro_id: string; visitas: number; cadastros: number; inicios: number; conclusoes: number; acessos: number; leads: number }[];
  abandono: { etapa: string; parados: number }[];
  tempo: { etapa: string; minutos: number; n: number }[];
  leads_300k: { id: string; empresa: string; faixa: string; parceiro: string | null; em: string; adiantou: boolean }[];
  fila: { id: string; empresa: string; parceiro: string | null; media: number | null; fraco: string | null; concluido_em: string; empresa_id: string | null }[];
  pesquisa: { aceitaram: number; responderam: number };
  toques: number;
};

const PERIODOS = [{ dias: 7, rotulo: "7 dias" }, { dias: 30, rotulo: "30 dias" }, { dias: 90, rotulo: "90 dias" }];
const ETAPA: Record<string, string> = {
  antes_de_comecar: "Antes de começar", combinados: "Combinados", numeros1: "Sua empresa em números, parte 1", numeros2: "Sua empresa em números, parte 2",
  identidade: "Identidade", demanda: "Demanda", conversao: "Conversão", expansao: "Expansão", governanca: "Governança",
  dados: "Envio de dados", fechamento: "Próximos passos", previa: "Prévia", acesso: "Acesso",
};
const PILAR: Record<string, string> = { identidade: "Identidade", demanda: "Demanda", conversao: "Conversão", expansao: "Expansão", governanca: "Governança" };
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((100 * a) / b)}%` : "");
const virgula = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));

function Secao({ titulo, pergunta, children }: { titulo: string; pergunta: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 space-y-3 rounded-[18px] border border-white/10 bg-card p-4 sm:p-5">
      <div>
        <h2 className="text-[17px] font-semibold">{titulo}</h2>
        <p className="text-sm text-muted-foreground">{pergunta}</p>
      </div>
      {children}
    </section>
  );
}

function Tabela({ cab, linhas, numericas = [] }: { cab: string[]; linhas: React.ReactNode[][]; numericas?: number[] }) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-white/10 text-left text-xs text-muted-foreground">
            {cab.map((c, i) => <th key={c} scope="col" className={cn("py-2 pr-3 font-normal", numericas.includes(i) && "text-right")}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, k) => (
            <tr key={k} className="border-b border-white/5 last:border-0">
              {l.map((v, i) => <td key={i} className={cn("py-2 pr-3", numericas.includes(i) && "text-right tabular-nums")}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BotaoRoteiro({ id, empresa }: { id: string; empresa: string }) {
  const [ocupado, setOcupado] = useState(false);
  async function baixar() {
    setOcupado(true);
    try {
      const r = ok<unknown>(await supabase.rpc("formulario_wise_respostas" as never, { p_id: id } as never)) as {
        empresa: string; faixa: string | null; parceiro: string | null; respostas: Respostas; config: Questionario;
      };
      const texto = exportarRoteiro(r.config, r.respostas ?? {}, { empresa: r.empresa, parceiro: r.parceiro, faixa: r.faixa });
      const url = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = `roteiro-${(empresa || "empresa").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { toastErro(e); } finally { setOcupado(false); }
  }
  return (
    <Button variant="outline" size="sm" onClick={baixar} disabled={ocupado} aria-label={`Exportar o roteiro de ${empresa}`}>
      {ocupado ? <Loader2 className="animate-spin" aria-hidden /> : <FileDown aria-hidden />}Roteiro
    </Button>
  );
}

export default function Formulario() {
  const [dias, setDias] = useState(30);
  const q = useQuery({
    queryKey: ["painel-formulario-wise", dias],
    queryFn: async () => ok<unknown>(await supabase.rpc("painel_formulario_wise" as never, { p_dias: dias } as never)) as Painel,
  });
  const p = q.data;
  const tot = (p?.funil ?? []).reduce((a, f) => ({
    visitas: a.visitas + f.visitas, cadastros: a.cadastros + f.cadastros, inicios: a.inicios + f.inicios, conclusoes: a.conclusoes + f.conclusoes, acessos: a.acessos + f.acessos,
  }), { visitas: 0, cadastros: 0, inicios: 0, conclusoes: 0, acessos: 0 });

  return (
    <div className="space-y-5">
      <Cabecalho titulo="Formulário" descricao="Onde as empresas param no diagnóstico e quem está esperando a Wise?"
        acoes={
          <div role="radiogroup" aria-label="Período" className="inline-flex rounded-full border border-white/10 p-1">
            {PERIODOS.map((x) => (
              <button key={x.dias} type="button" role="radio" aria-checked={dias === x.dias} onClick={() => setDias(x.dias)}
                className={cn("min-h-9 rounded-full px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", dias === x.dias ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                {x.rotulo}
              </button>
            ))}
          </div>
        } />

      {q.isLoading ? <Carregando /> : q.error ? (
        /permiss/i.test(String((q.error as Error)?.message)) ? <Vazio titulo="Sem permissão">Esta tela é da Gestão.</Vazio> : <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
      ) : !p ? null : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[["Visitas", tot.visitas, ""], ["Cadastros", tot.cadastros, pct(tot.cadastros, tot.visitas)], ["Começaram", tot.inicios, pct(tot.inicios, tot.cadastros)],
              ["Concluíram", tot.conclusoes, pct(tot.conclusoes, tot.inicios)], ["Entraram no portal", tot.acessos, pct(tot.acessos, tot.conclusoes)]].map(([r, v, d]) => (
              <div key={r as string} className="rounded-[14px] border border-white/10 bg-card p-3">
                <dt className="text-xs text-muted-foreground">{r}</dt>
                <dd className="mt-0.5 text-xl font-semibold tabular-nums">{(v as number).toLocaleString("pt-BR")}</dd>
                {d && <dd className="text-xs text-muted-foreground">{d} da etapa anterior</dd>}
              </div>
            ))}
          </dl>

          <Secao titulo="Funil por parceiro" pergunta="Qual link traz empresas que chegam até o fim?">
            {p.funil.length ? (
              <Tabela cab={["Parceiro", "Visitas", "Cadastros", "Começaram", "Concluíram", "No portal", "Acima de R$ 300 mil"]} numericas={[1, 2, 3, 4, 5, 6]}
                linhas={p.funil.map((f) => [f.parceiro, f.visitas, f.cadastros, f.inicios, f.conclusoes, f.acessos, f.leads])} />
            ) : <Vazio titulo="Nenhum cadastro no período" />}
          </Secao>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Secao titulo="Onde param" pergunta="Em que etapa estão os cadastros parados há mais de 24 horas?">
              {p.abandono.length ? <Tabela cab={["Etapa", "Parados"]} numericas={[1]} linhas={p.abandono.map((a) => [ETAPA[a.etapa] ?? a.etapa, a.parados])} />
                : <Vazio titulo="Ninguém parado">Todos os cadastros do período andaram nas últimas 24 horas ou concluíram.</Vazio>}
            </Secao>
            <Secao titulo="Tempo por etapa" pergunta="Quanto tempo cada etapa leva, em média?">
              {p.tempo.length ? <Tabela cab={["Etapa", "Minutos", "Pessoas"]} numericas={[1, 2]} linhas={[...p.tempo].sort((a, b) => b.minutos - a.minutos).map((t) => [ETAPA[t.etapa] ?? t.etapa, virgula(t.minutos), t.n])} />
                : <Vazio titulo="Sem tempos ainda" />}
            </Secao>
          </div>

          <Secao titulo="Diagnósticos concluídos" pergunta="Quem concluiu e qual pilar está mais fraco? A menor média vem primeiro.">
            {p.fila.length ? (
              <Tabela cab={["Empresa", "Parceiro", "Concluiu em", "Média", "Pilar mais fraco", "Portal", ""]} numericas={[3]}
                linhas={p.fila.map((f) => [f.empresa, f.parceiro ?? "", data(f.concluido_em), virgula(f.media), f.fraco ? PILAR[f.fraco] ?? f.fraco : "", f.empresa_id ? "Sim" : "Não", <BotaoRoteiro key={f.id} id={f.id} empresa={f.empresa} />])} />
            ) : <Vazio titulo="Nenhum diagnóstico concluído no período" />}
          </Secao>

          <Secao titulo="Acima de R$ 300 mil" pergunta="Quais empresas maiores pediram conversa com consultor?">
            {p.leads_300k.length ? (
              <Tabela cab={["Empresa", "Faixa", "Parceiro", "Cadastro", "Adiantou o diagnóstico"]}
                linhas={p.leads_300k.map((l) => [l.empresa, FAIXAS[l.faixa]?.rotulo ?? l.faixa, l.parceiro ?? "", data(l.em), l.adiantou ? "Sim" : "Não"])} />
            ) : <Vazio titulo="Nenhum lead acima de R$ 300 mil no período" />}
          </Secao>

          <Secao titulo="Pesquisa e toques" pergunta="Quantos aceitaram a pesquisa de satisfação e quantas empresas voltaram por outro parceiro?">
            <p className="text-sm">
              {p.pesquisa.aceitaram} de {p.pesquisa.responderam} aceitaram a pesquisa. {p.toques} {p.toques === 1 ? "toque" : "toques"}: empresa que já tinha cadastro e entrou de novo pelo link de outro parceiro.
            </p>
          </Secao>
        </>
      )}

      <EditorQuestionario aoSalvar={() => toast.success("Textos do questionário salvos.")} />
    </div>
  );
}
