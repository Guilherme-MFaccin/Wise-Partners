import { CalendarDays, Check, Hourglass, Lock, MessagesSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { hojeISO } from "@/lib/formato";
import { ROTULO_STATUS, type StatusTarefa } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import { diaMes, diasAte, type MarcaAtual, type Tarefa } from "./dados";

// Peças pequenas da área da empresa (11/12/2026): concluir com um toque, prazo, andamento, a marca do parceiro e os
// estados de quando o plano ainda não está publicado.

/** Círculo de concluir: alvo de 32 px, círculo de 20, resposta no toque. Não deixa o arrasto do quadro começar por ele. */
export function BotaoConcluir({ t, aoMudar, className }: { t: Pick<Tarefa, "titulo" | "status">; aoMudar: (feito: boolean) => void; className?: string }) {
  const feito = t.status === "feito";
  const parar = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <button type="button" aria-pressed={feito} aria-label={feito ? `Reabrir: ${t.titulo}` : `Concluir: ${t.titulo}`} title={feito ? "Reabrir" : "Concluir"}
      onClick={(e) => { e.stopPropagation(); aoMudar(!feito); }}
      onMouseDown={parar} onTouchStart={parar} onPointerDown={parar} onKeyDown={parar}
      className={cn("group/ok -m-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(pointer:coarse)]:-m-3 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11", className)}>
      <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border transition-[background-color,border-color,transform] duration-150 group-active/ok:scale-90 motion-reduce:transition-none",
        feito ? "border-primary bg-primary text-primary-foreground" : "border-white/30 text-transparent group-hover/ok:border-primary group-hover/ok:text-menta-400")}>
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
      </span>
    </button>
  );
}

/** Prazo com leitura: atrasada (com quantos dias), hoje, amanhã ou a data */
export function SeloPrazo({ t, className }: { t: Pick<Tarefa, "prazo" | "status">; className?: string }) {
  if (!t.prazo) return <span className={cn("inline-flex items-center gap-1 text-xs text-muted-foreground", className)}><CalendarDays className="h-3.5 w-3.5" aria-hidden />Sem prazo</span>;
  const d = diasAte(t.prazo, hojeISO());
  const aberta = t.status !== "feito";
  const atrasada = aberta && d < 0;
  const texto = atrasada ? `Atrasada ${-d} ${-d === 1 ? "dia" : "dias"}` : aberta && d === 0 ? "Hoje" : aberta && d === 1 ? "Amanhã" : diaMes(t.prazo);
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-[6px] px-1.5 py-0.5 text-xs tabular-nums",
      atrasada ? "bg-destructive/10 text-red-300" : aberta && d <= 1 ? "bg-warning/15 text-warning" : "bg-white/[0.06] text-muted-foreground", className)}>
      <CalendarDays className="h-3.5 w-3.5" aria-hidden />
      <span><span className="sr-only">Prazo: </span>{texto}</span>
    </span>
  );
}

const TOM_STATUS = { a_fazer: "neutro", fazendo: "info", feito: "menta" } as const;
export function SeloAndamento({ status }: { status: StatusTarefa }) {
  return <Pilula tom={TOM_STATUS[status]}>{ROTULO_STATUS[status]}</Pilula>;
}

/** Marca do parceiro que trouxe a empresa, discreta: logo pequena e o nome */
export function MarcaParceiro({ marca, className }: { marca: MarcaAtual | undefined; className?: string }) {
  if (!marca) return null;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 rounded-full border border-white/10 bg-card py-1 pl-1 pr-3 text-xs text-muted-foreground", className)}>
      <AvatarEmpresa nome={marca.nome} caminho={marca.logo_caminho} tamanho="xs" className="rounded-full" />
      <span className="truncate">Wise Makers em parceria com <span className="font-semibold text-foreground">{marca.nome}</span></span>
    </span>
  );
}

/** Plano ainda não publicado: sendo preparado (gerando) ou consultoria em andamento */
export function SemPlano({ gerando, caminho, consultor }: { gerando: boolean; caminho?: string | null; consultor?: string | null }) {
  if (gerando) {
    const consultoria = caminho === "lead";
    return (
      <section aria-live="polite" className="sombra-cartao flex flex-col items-start gap-4 rounded-[14px] border border-white/10 bg-card p-5 sm:flex-row sm:p-6">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-menta-400">
          <Hourglass className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 space-y-2">
          <h2 className="text-lg font-semibold leading-tight">{consultoria ? "O plano está com o consultor" : "Estamos montando o seu plano"}</h2>
          <p className="max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
            {consultoria
              ? `${consultor ?? "O consultor da Wise Makers"} está revisando o plano de 3 meses e vai apresentar tudo na segunda reunião. Esta tela atualiza sozinha quando ele for publicado.`
              : "Com as suas respostas, o portal está escrevendo o plano de 3 meses e as tarefas de cada semana. Leva poucos minutos. Pode deixar esta tela aberta: ela atualiza sozinha."}
          </p>
          {!consultoria && <p className="text-xs text-muted-foreground">Enquanto isso, dá para assistir às aulas da Formação.</p>}
        </div>
      </section>
    );
  }
  return (
    <section className="sombra-cartao flex flex-col items-start gap-4 rounded-[14px] border border-white/10 bg-card p-5 sm:flex-row sm:p-6">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-muted-foreground">
        <MessagesSquare className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 space-y-2">
        <h2 className="text-lg font-semibold leading-tight">O seu plano ainda não foi publicado</h2>
        <p className="max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
          {caminho === "lead"
            ? "A consultoria está em andamento. Depois da reunião de diagnóstico, a Wise Makers recebe os dados pelo grupo de WhatsApp, monta o plano de 3 meses e apresenta tudo na segunda reunião. O plano e as tarefas aparecem aqui nesse dia."
            : "Assim que o plano de 3 meses for publicado, ele e as tarefas de cada semana aparecem aqui. Se você parou o formulário no meio, use o link que chegou por e-mail para continuar."}
        </p>
        {consultor && <p className="text-sm">Quem acompanha: <span className="font-semibold">{consultor}</span></p>}
      </div>
    </section>
  );
}

/** Sem permissão: a conta não é de uma empresa da área do cliente */
export function SemAcesso() {
  return (
    <section className="flex flex-col items-start gap-3 rounded-[14px] border border-dashed border-white/15 p-6">
      <Lock className="h-5 w-5 text-muted-foreground" aria-hidden />
      <h2 className="font-semibold">Esta área é das empresas atendidas pela Wise Makers</h2>
      <p className="max-w-[60ch] text-sm text-muted-foreground">O plano de ação, as tarefas e a autoavaliação aparecem para a empresa que chegou pelo link de um parceiro.</p>
      <Button asChild variant="outline" size="sm"><Link to="/parceiro">Voltar ao início</Link></Button>
    </section>
  );
}

/** Esqueleto no formato de lista de cartões */
export function EsqueletoCartoes({ linhas = 3, className }: { linhas?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-[14px] bg-muted motion-reduce:animate-none" />)}
    </div>
  );
}
