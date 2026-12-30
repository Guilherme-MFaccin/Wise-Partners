import { Link } from "react-router-dom";
import { ArrowRight, Handshake, Laptop, MessageCircle, MessagesSquare, Phone, Users, type LucideIcon } from "lucide-react";
import type { Base, Canal, EtapaGuia, Toque } from "@/lib/guia";
import { cn } from "@/lib/utils";

// Uma etapa de um funil, com o texto de src/lib/guia (30/12/2026). AjudaDaEtapa é o resumo que abre no "i" da coluna, com o caminho para a
// parte dela no Guia; Sequencia são os contatos, no dia de cada um. Os números são metas: a palavra "meta" acompanha cada um.
export const CANAL: Record<Canal, { nome: string; icone: LucideIcon }> = {
  whatsapp: { nome: "WhatsApp", icone: MessageCircle }, ligacao: { nome: "Ligação", icone: Phone }, reuniao: { nome: "Reunião", icone: Users },
  grupo: { nome: "Grupo", icone: MessagesSquare }, portal: { nome: "No portal", icone: Laptop }, parceiro: { nome: "Com o parceiro", icone: Handshake },
};
export const nomeDaBase = (b: Base) => (b === "regra" ? "Regra do programa" : "Meta inicial");

export function AjudaDaEtapa({ e, seguinte, para }: { e: EtapaGuia; seguinte?: string; para: string }) {
  return (
    <div className="-mx-5 -my-5 flex max-h-[min(32rem,var(--radix-popover-content-available-height))] flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-5 text-[0.9375rem] leading-snug [scrollbar-width:thin]" tabIndex={0} role="group" aria-label={`Resumo de ${e.titulo}`}>
        <div><p className="text-[0.8125rem] text-muted-foreground">O que falta</p><p className="mt-0.5 font-semibold tracking-[-0.01em]">{e.falta}</p></div>
        <dl className="mt-3.5 grid grid-cols-2 gap-2">
          {e.segue && <Numero rotulo={seguinte ? `Vão para ${seguinte}` : "Seguem adiante"} valor={`${e.segue.pct}%`} base={e.segue.base} />}
          <Numero rotulo="Tempo na etapa" valor={e.tempo.texto} base={e.tempo.base} texto className={e.segue ? undefined : "col-span-2"} />
        </dl>
        <h3 className="mt-4 text-[0.8125rem] text-muted-foreground">O que precisa acontecer</h3>
        <ul className="mt-1.5 space-y-1.5">{e.precisa.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-menta-500" />{x}</li>)}</ul>
        {e.sequencia.length > 0 && <><h3 className="mt-4 text-[0.8125rem] text-muted-foreground">Sequência de contatos</h3><Sequencia toques={e.sequencia} compacta /></>}
        {e.passa && <><h3 className="mt-4 text-[0.8125rem] text-muted-foreground">{seguinte ? `Passa para ${seguinte}` : "Sai daqui"}</h3><p className="mt-0.5">{frase(e.passa)}</p></>}
      </div>
      <div className="border-t border-border p-3">
        <Link to={para} className="pressionavel flex min-h-11 items-center justify-center gap-1.5 rounded-[12px] bg-foreground px-4 text-[0.9375rem] font-semibold text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
          Saiba mais<span className="sr-only"> sobre {e.titulo}, no Guia</span><ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
/** "ela responder" vira "Quando ela responder."; o que já é frase fica como está */
export const frase = (t: string) => (/^[A-ZÀ-Ý]/.test(t) ? t : `Quando ${t}.`);

function Numero({ rotulo, valor, base, texto, className }: { rotulo: string; valor: string; base: Base; texto?: boolean; className?: string }) {
  return (
    <div className={cn("flex flex-col rounded-[14px] bg-muted px-3 py-2.5", className)}>
      <dt className="flex-1 text-[0.8125rem] leading-tight text-muted-foreground">{rotulo}</dt>
      <dd className="mt-1"><span className={cn("block font-semibold tabular-nums", texto ? "text-[0.9375rem] leading-tight" : "text-xl leading-6 tracking-[-0.02em]")}>{valor}</span><span className="mt-0.5 block text-xs text-muted-foreground">{nomeDaBase(base)}</span></dd>
    </div>
  );
}

export function Sequencia({ toques, compacta }: { toques: Toque[]; compacta?: boolean }) {
  return (
    <ol className={compacta ? "mt-2" : "mt-4"}>
      {toques.map((t, i) => {
        const { nome, icone: Icone } = CANAL[t.canal];
        return (
          <li key={`${t.dia}${t.quando}${i}`} className="relative flex gap-3 pb-4 last:pb-0">
            {i < toques.length - 1 && <span aria-hidden className={cn("absolute w-0.5 bg-border", compacta ? "bottom-0 left-[0.8125rem] top-7" : "bottom-0 left-[1.1875rem] top-10")} />}
            <span aria-hidden className={cn("relative grid shrink-0 place-items-center rounded-full bg-menta-500/15 text-menta-400", compacta ? "size-7" : "size-10")}><Icone className={compacta ? "size-3.5" : "size-[1.125rem]"} /></span>
            <div className={cn("min-w-0", !compacta && "pt-0.5")}>
              <p className="text-[0.8125rem] leading-tight text-muted-foreground"><span className="font-semibold text-foreground">{t.quando}</span>, {nome.charAt(0).toLowerCase() === "w" ? nome : nome.toLowerCase()}</p>
              <p className="mt-0.5 leading-snug">{t.faz}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
