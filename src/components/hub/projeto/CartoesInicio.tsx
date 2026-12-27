import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Target, TrendingUp, type LucideIcon } from "lucide-react";
import { moedaInteira } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { mesLongo, useProjeto, variacao } from "./dados";

// No Início (01/2027), as duas perguntas do projeto, com a resposta curta e o caminho para o detalhe: os objetivos e as vendas.
// Se o resumo não carregar, os cartões não aparecem: o Início continua com as tarefas da semana.
export function CartoesDoProjeto() {
  const p = useProjeto().data;
  if (!p) return null;
  const { objetivos: o, vendas: v } = p;
  return (
    <div className="grid gap-4 empty:hidden md:grid-cols-2">
      {o.total > 0 && (
        <Cartao to="/parceiro/objetivos" icone={Target} rotulo="Objetivos" valor={`${o.pct ?? 0}%`}
          texto={o.medir ? `${o.medir === 1 ? "1 resultado para" : `${o.medir} resultados para`} medir` : o.risco ? `${o.risco} ${o.risco === 1 ? "pede" : "pedem"} atenção` : "Tudo no ritmo"} />
      )}
      {v && (v.tem_dados ? (
        <Cartao to="/parceiro/resultados" icone={TrendingUp} rotulo={v.agora !== null ? "Faturamento médio com o plano" : "Faturamento médio antes do plano"}
          valor={<>{moedaInteira(Math.round((v.agora ?? v.antes)!))}{v.variacao !== null && <span className={cn("ml-2.5 text-base", v.variacao >= 0 ? "text-menta-400" : "text-warning")}>{variacao(v.variacao)}</span>}</>}
          texto={v.falta_mes ? `Faltam as vendas de ${mesLongo(v.falta_mes)}` : v.antes !== null && v.agora !== null ? `Antes do plano eram ${moedaInteira(Math.round(v.antes))}` : "É o ponto de partida"} />
      ) : (
        <Cartao to="/parceiro/resultados" icone={TrendingUp} rotulo="Vendas antes e depois do plano" valor={<span className="text-lg sm:text-xl">Mostre o ponto de partida</span>} texto="Mande as vendas dos últimos 12 meses" />
      ))}
    </div>
  );
}

function Cartao({ to, icone: Icone, rotulo, valor, texto }: { to: string; icone: LucideIcon; rotulo: string; valor: ReactNode; texto: string }) {
  return (
    <Link to={to} className="pressionavel sombra-cartao group flex items-center gap-4 rounded-[14px] border border-border bg-card p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:border-foreground/20">
      <Icone className="size-6 shrink-0 self-start text-menta-400" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted-foreground">{rotulo}</span>
        <span className="mt-1.5 block font-display text-2xl font-bold leading-tight tracking-[-0.02em] tabular-nums">{valor}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{texto}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
    </Link>
  );
}
