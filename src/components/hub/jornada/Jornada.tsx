import { Link } from "react-router-dom";
import { ArrowRight, Check, ExternalLink, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { data as dataCurta } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { PASSOS_JORNADA, type Jornada } from "./dados";

// Jornada do cliente do parceiro (13/12/2026): os quatro passos do diagnóstico gratuito, com a data de cada um quando
// existe, e quem acompanha (consultor da Wise, parceiro que indicou e o grupo de WhatsApp).

function dataDoPasso(j: Jornada, n: number) {
  if (n === 1 && j.data_reuniao) return dataCurta(j.data_reuniao);
  if (n === 2 && j.dados_ate) return `até ${dataCurta(j.dados_ate)}`;
  if (n === 4 && j.devolutiva_em) return dataCurta(j.devolutiva_em);
  return null;
}

/** Os quatro passos. No celular, a lista vertical; a partir de 640 px, em linha. */
export function PassosJornada({ jornada, className }: { jornada: Jornada; className?: string }) {
  const atual = jornada.passo ?? 0;
  return (
    <ol className={cn("grid gap-2 sm:grid-cols-4 sm:gap-3", className)} aria-label="Passos do diagnóstico">
      {PASSOS_JORNADA.map((p) => {
        const feito = p.n < atual || (p.n === 4 && jornada.situacao === "cliente");
        const agora = p.n === atual && !feito;
        const quando = dataDoPasso(jornada, p.n);
        return (
          <li key={p.n} aria-current={agora ? "step" : undefined}
            className={cn("flex gap-3 rounded-[10px] p-3 sm:flex-col sm:gap-2",
              agora ? "bg-primary/10" : "bg-muted/50")}>
            <span aria-hidden className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
              feito ? "bg-primary text-primary-foreground" : agora ? "border-2 border-primary text-foreground" : "border border-border text-muted-foreground")}>
              {feito ? <Check className="size-3.5" /> : p.n}
            </span>
            <span className="min-w-0">
              <span className={cn("block text-sm font-semibold leading-tight", !feito && !agora && "text-muted-foreground")}>{p.titulo}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{p.texto}</span>
              {quando && <span className="mt-1 block text-xs font-medium tabular-nums">{quando}</span>}
              <span className="sr-only">{feito ? "Concluído" : agora ? "Passo atual" : "Próximo"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Frase do momento: o que está acontecendo e o que a empresa precisa fazer */
export function fraseDaJornada(j: Jornada) {
  const faltam = j.dados.pendentes + j.dados.ajustar;
  if (j.situacao === "encerrado") return "O diagnóstico foi encerrado. Se quiser retomar, fale com a Wise.";
  if (j.situacao === "pausa") return "O diagnóstico está em pausa. A Wise volta a falar com você na data combinada.";
  if (j.situacao === "cliente") return "Diagnóstico concluído. O plano de ação está na aba Meu plano.";
  switch (j.passo) {
    case 1: return j.data_reuniao ? `A conversa de diagnóstico está marcada para ${dataCurta(j.data_reuniao)}.` : "A Wise vai combinar com você o dia da conversa de diagnóstico.";
    case 2:
      if (!j.dados.total) return "A Wise está montando a lista do que precisa receber.";
      if (j.dados.ajustar) return `A Wise pediu ajuste em ${j.dados.ajustar} ${j.dados.ajustar === 1 ? "item" : "itens"}.`;
      if (faltam) return `Faltam ${faltam} de ${j.dados.total} itens para a Wise montar o plano${j.dados_ate ? `, combinados até ${dataCurta(j.dados_ate)}` : ""}.`;
      return "Tudo enviado. A Wise está conferindo e começa o plano em seguida.";
    case 3: return j.devolutiva_em ? `A Wise está montando o plano e apresenta em ${dataCurta(j.devolutiva_em)}.` : "A Wise está montando o plano de ação e combina com você o dia de apresentar.";
    case 4: return j.plano_publicado ? "O plano de ação está publicado na aba Meu plano." : "O plano foi apresentado. Os próximos passos ficam combinados com a Wise.";
    default: return "A Wise acompanha o seu diagnóstico.";
  }
}

/** Quem acompanha: consultor, parceiro que indicou e o grupo de WhatsApp */
export function QuemAcompanha({ jornada, className }: { jornada: Jornada; className?: string }) {
  const j = jornada;
  if (!j.consultor && !j.parceiro && !j.grupo) return null;
  return (
    <dl className={cn("grid gap-3 text-sm sm:grid-cols-3", className)}>
      {j.consultor && (
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Quem cuida na Wise</dt>
          <dd className="mt-0.5 truncate font-medium">{j.consultor.nome}</dd>
          {j.consultor.email && <dd className="truncate text-xs"><a className="underline underline-offset-2 hover:text-foreground text-muted-foreground" href={`mailto:${j.consultor.email}`}>{j.consultor.email}</a></dd>}
        </div>
      )}
      {j.parceiro && (
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Indicação de</dt>
          <dd className="mt-1 flex min-w-0 items-center gap-2 font-medium">
            <AvatarEmpresa nome={j.parceiro.nome} caminho={j.parceiro.logo_caminho} tamanho="xs" className="rounded-full" />
            <span className="truncate">{j.parceiro.nome}</span>
          </dd>
        </div>
      )}
      {j.grupo && (
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Conversa</dt>
          <dd className="mt-0.5 min-w-0">
            {j.grupo.convite ? (
              <a href={j.grupo.convite} target="_blank" rel="noreferrer"
                className="inline-flex max-w-full items-center gap-1.5 font-medium underline-offset-2 hover:underline">
                <MessageCircle className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="truncate">{j.grupo.nome ?? "Grupo no WhatsApp"}</span>
                <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="sr-only"> (abre em outra aba)</span>
              </a>
            ) : <span className="inline-flex items-center gap-1.5 font-medium"><MessageCircle className="size-4 text-primary" aria-hidden /><span className="truncate">{j.grupo.nome ?? "Grupo no WhatsApp"}</span></span>}
          </dd>
        </div>
      )}
    </dl>
  );
}

/** Cartão do Início: onde está o diagnóstico e o atalho para mandar os dados */
export function CartaoJornada({ jornada }: { jornada: Jornada }) {
  const faltam = jornada.dados.pendentes + jornada.dados.ajustar;
  const pedeDados = jornada.passo === 2 && faltam > 0;
  return (
    <section aria-labelledby="jornada-titulo" className="sombra-cartao space-y-5 rounded-[14px] border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="jornada-titulo" className="text-lg font-semibold leading-tight">Seu diagnóstico com a Wise</h2>
          <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">{fraseDaJornada(jornada)}</p>
        </div>
        <Button asChild variant={pedeDados ? "default" : "outline"} className="shrink-0">
          <Link to="/parceiro/diagnostico">{pedeDados ? "Mandar os dados" : "Ver o diagnóstico"}<ArrowRight aria-hidden /></Link>
        </Button>
      </div>
      <PassosJornada jornada={jornada} />
    </section>
  );
}
