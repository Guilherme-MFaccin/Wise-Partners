import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { data, moedaInteira } from "@/lib/formato";
import { cn } from "@/lib/utils";
import type { MinhaConsultoria } from "./dados";

// O fim dos 6 meses (01/2027): o que mudou, com os números que a própria empresa registrou, e o convite para continuar. Sem número, a tela diz
// que faltou registrar, e não inventa resultado.
const linkConversa = (c: MinhaConsultoria) => c.gerente.telefone
  ? `https://wa.me/${c.gerente.telefone.length > 11 ? c.gerente.telefone : `55${c.gerente.telefone}`}?text=${encodeURIComponent(`Olá! Sou da ${c.empresa}. O nosso plano com a Wise ${c.encerrada ? "terminou" : "está terminando"} e quero saber como continuar.`)}`
  : null;

/** Nos últimos 30 dias, no alto do Início */
export function AvisoFimDaConsultoria({ c }: { c: MinhaConsultoria }) {
  const link = linkConversa(c);
  return (
    <section aria-labelledby="fim-perto" className="rounded-[18px] border border-border bg-card p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <h2 id="fim-perto" className="font-semibold">{c.dias === 0 ? "Hoje é o último dia do plano" : c.dias === 1 ? "Falta 1 dia para o fim do plano" : `Faltam ${c.dias} dias para o fim do plano`}</h2>
        <p className="mt-1 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">O portal da empresa fica aberto até {data(c.ate)}. Baixe o relatório do projeto e converse com a Wise se quiser continuar.</p>
      </div>
      <div className="mt-4 flex shrink-0 flex-wrap gap-2 sm:mt-0">
        <Button asChild className="h-11"><Link to="/parceiro/resultados/relatorio">Ver o relatório</Link></Button>
        {link && <Button asChild variant="secondary" className="h-11"><a href={link} target="_blank" rel="noreferrer">Falar com a Wise<span className="sr-only"> (abre em outra aba)</span></a></Button>}
      </div>
    </section>
  );
}

/** Depois do último dia: o antes e o depois, e o convite para continuar */
export function FimDaConsultoria({ c, dentro = false }: { c: MinhaConsultoria; dentro?: boolean }) {
  const { sair } = useAuth();
  const link = linkConversa(c);
  const r = c.resumo;
  const antes = r?.antes?.faturamento ?? null;
  const depois = r?.depois?.faturamento ?? null;
  const H = dentro ? "h2" : "h1";
  const corpo = (
    <>
      <H className="text-balance font-display text-[2.25rem] font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">O plano da {c.empresa} terminou</H>
      <p className="mt-3 max-w-[56ch] text-[1.0625rem] leading-relaxed text-muted-foreground">Foram 6 meses até {data(c.ate)}. Este é o resumo do que a empresa fez.</p>
      <dl className="mt-8 grid gap-3 sm:grid-cols-2">
        {(antes !== null || depois !== null) && <>
          <Numero rotulo="Vendas por mês, antes" valor={antes !== null ? moedaInteira(antes) : "Sem registro"} apagado={antes === null} />
          <Numero rotulo="Vendas por mês, depois" valor={depois !== null ? moedaInteira(depois) : "Sem registro"} apagado={depois === null}
            nota={r?.variacao != null ? `${r.variacao > 0 ? "Subiu" : r.variacao < 0 ? "Caiu" : "Ficou em"} ${Math.abs(r.variacao).toLocaleString("pt-BR")}%` : undefined} />
        </>}
        {!!r?.tarefas.total && <Numero rotulo="Tarefas feitas" valor={`${r.tarefas.feitas} de ${r.tarefas.total}`} />}
        {!!r?.objetivos.length && <Numero rotulo="Objetivos alcançados" valor={`${r.objetivos.filter((o) => (o.pct ?? 0) >= 100).length} de ${r.objetivos.length}`} />}
      </dl>
      {antes === null && depois === null && <p className="mt-3 text-sm text-muted-foreground">A empresa não registrou as vendas no portal, por isso não há comparação de antes e depois.</p>}
      <section aria-labelledby="fim-continuar" className="mt-8 rounded-[22px] border border-border bg-card p-6 sm:p-8">
        <h2 id="fim-continuar" className="text-2xl font-semibold tracking-[-0.02em]">Quer continuar com a Wise?</h2>
        <p className="mt-2 max-w-[56ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Na consultoria acompanhada, a equipe da Wise trabalha junto com o seu time para manter a rotina e buscar a próxima meta. O consultor explica como funciona e passa a proposta.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {link ? <Button asChild size="lg" className="h-12 text-base"><a href={link} target="_blank" rel="noreferrer"><MessageCircle aria-hidden />Falar com {c.gerente.nome?.split(" ")[0] ?? "a Wise"}<span className="sr-only"> no WhatsApp (abre em outra aba)</span></a></Button>
            : <p className="text-[0.9375rem]">Fale com a Wise Makers pelo grupo de WhatsApp do projeto.</p>}
          {!dentro && <Button size="lg" variant="secondary" className="h-12" onClick={() => sair()}>Sair</Button>}
        </div>
      </section>
    </>
  );
  return dentro ? <div>{corpo}</div> : <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] sm:px-6 sm:pt-12"><Logo className="mb-10 h-8" />{corpo}</main>;
}

const Numero = ({ rotulo, valor, nota, apagado }: { rotulo: string; valor: string; nota?: string; apagado?: boolean }) => (
  <div className="rounded-[18px] border border-border bg-card p-5">
    <dt className="text-sm text-muted-foreground">{rotulo}</dt>
    <dd className={cn("mt-1 text-2xl font-semibold tabular-nums tracking-[-0.02em]", apagado && "text-muted-foreground")}>{valor}</dd>
    {nota && <dd className="mt-0.5 text-sm">{nota}</dd>}
  </div>
);
