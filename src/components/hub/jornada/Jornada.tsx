import { Link } from "react-router-dom";
import { ArrowRight, Check, ExternalLink, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { data as dataCurta } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { PASSOS_JORNADA, type Jornada } from "./dados";
import { numeroWhatsApp } from "@/lib/whatsapp";
import { telefoneLegivel } from "./Consultor";

// Jornada do cliente do parceiro (13/12/2026): os quatro passos do diagnóstico gratuito, com a data de cada um quando
// existe, e quem acompanha (consultor da Wise, parceiro que indicou e o grupo de WhatsApp).

function dataDoPasso(j: Jornada, n: number) {
  if (n === 1 && j.data_reuniao) return dataCurta(j.data_reuniao);
  if (n === 2 && j.dados_ate) return `até ${dataCurta(j.dados_ate)}`;
  if (n === 4 && j.devolutiva_em) return dataCurta(j.devolutiva_em);
  return null;
}

/** Quanto dos dados pedidos já chegou (enviado ou conferido) e quanto falta (pendente ou para ajustar) */
export function progressoDados(j: Jornada) {
  const feitos = j.dados.enviados + j.dados.recebidos;
  const faltam = j.dados.pendentes + j.dados.ajustar;
  const pct = j.dados.total ? Math.round((feitos / j.dados.total) * 100) : 0;
  return { feitos, faltam, total: j.dados.total, pct };
}

/** Anel do passo 2 (16/12/2026): a parte cheia é o que a Wise já recebeu, o resto é o que falta mandar */
export function AnelDados({ pct, tamanho = 56, className }: { pct: number; tamanho?: number; className?: string }) {
  const traco = 6;
  const r = (tamanho - traco) / 2;
  const c = 2 * Math.PI * r;
  const completo = pct >= 100;
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} viewBox={`0 0 ${tamanho} ${tamanho}`} className="-rotate-90" aria-hidden>
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" strokeWidth={traco} className={completo ? "stroke-primary" : "stroke-warning/35"} />
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" strokeWidth={traco} strokeLinecap="round"
          className="stroke-primary transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} />
      </svg>
      <span className="absolute text-[13px] font-bold tabular-nums leading-none">{pct}%</span>
    </span>
  );
}

/** Os quatro passos. No celular, a lista vertical; a partir de 640 px, em linha. */
export function PassosJornada({ jornada, className }: { jornada: Jornada; className?: string }) {
  const atual = jornada.passo ?? 0;
  const dados = progressoDados(jornada);
  return (
    <ol className={cn("grid gap-2 sm:grid-cols-4 sm:gap-3", className)} aria-label="Passos do diagnóstico">
      {PASSOS_JORNADA.map((p) => {
        const feito = p.n < atual || (p.n === 4 && jornada.situacao === "cliente");
        const agora = p.n === atual && !feito;
        const quando = dataDoPasso(jornada, p.n);
        // 16/12/2026: no passo 2, o anel mostra quanto dos dados pedidos chegou, mesmo depois de o passo ter passado
        const anel = p.n === 2 && dados.total > 0;
        const faltaDado = anel && dados.faltam > 0;
        return (
          <li key={p.n} aria-current={agora ? "step" : undefined}
            className={cn("flex gap-3 rounded-[10px] p-3 sm:flex-col sm:gap-2",
              faltaDado ? "bg-warning/10 ring-1 ring-warning/40" : agora ? "bg-primary/10" : "bg-muted/50")}>
            {anel ? <AnelDados pct={dados.pct} /> : (
              <span aria-hidden className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                feito ? "bg-primary text-primary-foreground" : agora ? "border-2 border-primary text-foreground" : "border border-border text-muted-foreground")}>
                {feito ? <Check className="size-3.5" /> : p.n}
              </span>
            )}
            <span className="min-w-0">
              <span className={cn("block text-sm font-semibold leading-tight", !feito && !agora && !anel && "text-muted-foreground")}>{p.titulo}</span>
              {anel ? (
                <span className="mt-0.5 block text-xs leading-snug">
                  <span className="font-semibold tabular-nums">{dados.feitos} de {dados.total}</span> <span className="text-muted-foreground">itens enviados</span>
                  {faltaDado && <span className="block font-semibold text-warning tabular-nums">Faltam {dados.faltam}</span>}
                </span>
              ) : <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{p.texto}</span>}
              {quando && <span className="mt-1 block text-xs font-medium tabular-nums">{quando}</span>}
              <span className="sr-only">{feito ? "Concluído" : agora ? "Passo atual" : "Próximo"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Os quatro passos em lista curta, para a lateral do Levantamento (26/12/2026) */
export function PassosCurtos({ jornada, className }: { jornada: Jornada; className?: string }) {
  const atual = jornada.passo ?? 0;
  return (
    <ol className={cn("space-y-1", className)} aria-label="Passos do trabalho">
      {PASSOS_JORNADA.map((p) => {
        const feito = p.n < atual || (p.n === 4 && jornada.situacao === "cliente");
        const agora = p.n === atual && !feito;
        const quando = dataDoPasso(jornada, p.n);
        return (
          <li key={p.n} aria-current={agora ? "step" : undefined} className="flex min-h-10 items-center gap-3">
            <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
              feito ? "bg-primary text-primary-foreground" : agora ? "border-2 border-primary" : "border border-border text-muted-foreground")}>
              {feito ? <Check className="size-3.5" strokeWidth={3} /> : p.n}
            </span>
            <span className={cn("min-w-0 flex-1 text-sm", agora ? "font-semibold" : !feito && "text-muted-foreground")}>{p.titulo}<span className="sr-only">{feito ? ", concluído" : agora ? ", passo atual" : ", próximo"}</span></span>
            {quando && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{quando}</span>}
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
  if (j.situacao === "cliente") return "Diagnóstico concluído. O plano de ação está em Meu plano.";
  switch (j.passo) {
    case 1: return j.data_reuniao ? `A conversa de diagnóstico está marcada para ${dataCurta(j.data_reuniao)}.` : "A Wise vai combinar com você o dia da conversa de diagnóstico.";
    case 2:
      if (!j.dados.total) return "A Wise está montando a lista do que precisa receber.";
      if (j.dados.ajustar) return `A Wise pediu ajuste em ${j.dados.ajustar} ${j.dados.ajustar === 1 ? "item" : "itens"}.`;
      if (faltam && j.plano_publicado) return `Faltam ${faltam} de ${j.dados.total} itens para a Wise fechar o diagnóstico e tirar o plano de provisório${j.dados_ate ? `. Combinado até ${dataCurta(j.dados_ate)}` : ""}.`;
      if (faltam) return `Faltam ${faltam} de ${j.dados.total} itens para a Wise montar o plano${j.dados_ate ? `, combinados até ${dataCurta(j.dados_ate)}` : ""}.`;
      return "Tudo enviado. A Wise está conferindo e começa o plano em seguida.";
    case 3: return j.devolutiva_em ? `A Wise está montando o plano e apresenta em ${dataCurta(j.devolutiva_em)}.` : "A Wise está montando o plano de ação e combina com você o dia de apresentar.";
    case 4: return j.plano_publicado ? "O plano de ação está publicado em Meu plano." : "O plano foi apresentado. Os próximos passos ficam combinados com a Wise.";
    default: return "A Wise acompanha o seu diagnóstico.";
  }
}

/** Quem acompanha: consultor, parceiro que indicou e o grupo de WhatsApp */
export function QuemAcompanha({ jornada, className, colunas = true }: { jornada: Jornada; className?: string; colunas?: boolean }) {
  const j = jornada;
  if (!j.consultor && !j.parceiro && !j.grupo) return null;
  return (
    <dl className={cn("grid gap-3 text-sm", colunas && "sm:grid-cols-3", className)}>
      {j.consultor && (
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Quem cuida na Wise</dt>
          <dd className="mt-0.5 truncate font-medium">{j.consultor.nome}</dd>
          {j.consultor.email && <dd className="truncate text-xs"><a className="inline-flex min-h-6 items-center underline underline-offset-2 hover:text-foreground text-muted-foreground" href={`mailto:${j.consultor.email}`}>{j.consultor.email}</a></dd>}
          {numeroWhatsApp(j.consultor.telefone) && (
            <dd className="mt-0.5 text-xs">
              <a href={`https://wa.me/${numeroWhatsApp(j.consultor.telefone)}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-6 items-center gap-1 font-medium text-foreground underline-offset-2 hover:underline">
                <MessageCircle className="size-3.5 text-primary" aria-hidden />WhatsApp {telefoneLegivel(j.consultor.telefone)}<span className="sr-only"> (abre em outra aba)</span>
              </a>
            </dd>
          )}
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
          <Link to="/parceiro/diagnostico">{pedeDados ? "Mandar os dados" : "Ver o levantamento"}<ArrowRight aria-hidden /></Link>
        </Button>
      </div>
      <PassosJornada jornada={jornada} />
    </section>
  );
}
