import { ArrowRight, Building2, Check, FileText, Gift, Globe, Link2, MessageCircle, Send, Target, UserRound, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Bola, comeco, curto, MARCADA, Palco, Riscos, Vaga, type PropsFigura } from "./pecas";

export function OQueFaz({ escolhida }: PropsFigura) {
  const t = curto(escolhida, [[/^implanta o crm/i, "implanta o CRM"], [/^monta o time/i, "monta o time comercial"], [/^estrutura/i, "estrutura a área comercial"], [/^assume/i, "assume as vendas"]]);
  return (
    <Palco className="justify-start bg-verde-wise text-puro">
      <img src="/landing/evento.webp" alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 size-full object-cover object-[50%_58%]" />
      <span className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgb(var(--verde-wise)),rgb(var(--verde-wise)/0.6)_42%,rgb(var(--verde-wise)/0.05))]" />
      <div className="mt-auto w-full">
        <p className="font-display text-2xl font-bold tracking-[-0.022em] figura:text-3xl">A Wise Makers</p>
        <Vaga texto={t} escuro className="mt-3 min-h-14 justify-start px-4 text-left text-lg backdrop-blur-md figura:px-4 figura:w-fit figura:min-w-[20rem] figura:text-xl" />
      </div>
    </Palco>
  );
}

export function LetrasMcp({ escolhida }: PropsFigura) {
  const palavras = escolhida?.split(/, | e /) ?? [];
  return (
    <Palco className="p-3 figura:p-6">
      <div className="grid w-full max-w-lg gap-2 figura:grid-cols-3 figura:gap-4">
        {["M", "C", "P"].map((l, i) => (
          <div key={l} className="flex items-center gap-3 rounded-[16px] bg-card p-1.5 pl-3 shadow-[var(--sombra-cartao)] ring-1 ring-border figura:flex-col figura:gap-0 figura:rounded-[18px] figura:px-3 figura:pb-3 figura:pt-4 figura:shadow-[var(--sombra-flutuante)]">
            <span className="w-10 text-center font-display text-[2.5rem] font-bold leading-none tracking-[-0.04em] figura:w-auto figura:text-7xl">{l}</span>
            <Vaga texto={palavras[i] ?? null} className="min-w-0 flex-1 figura:mt-4 figura:min-h-[3.25rem] figura:w-full figura:text-sm" />
          </div>
        ))}
      </div>
    </Palco>
  );
}

export function DoisGanhos({ escolhida }: PropsFigura) {
  const corte = escolhida?.indexOf(" e ") ?? -1;
  const partes = escolhida ? corte < 0 ? [escolhida, null] : [escolhida.slice(0, corte), escolhida.slice(corte + 3)] : [null, null];
  const nos = [{ i: UserRound, n: "Você" }, { i: Building2, n: "Seu cliente" }, { i: Target, n: "Wise Makers" }];
  return (
    <Palco>
      <div className="w-full max-w-lg">
        <div className="flex items-start justify-center">
          {nos.map((no, i) => (
            <div key={no.n} className="contents">
              {i > 0 && <div className="mt-6 h-0.5 min-w-4 flex-1 bg-[repeating-linear-gradient(90deg,hsl(var(--foreground)/0.35)_0_5px,transparent_5px_10px)]" />}
              <div className="flex w-20 flex-col items-center gap-1.5 text-center text-xs font-medium"><Bola icone={no.i} />{no.n}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {partes.map((p, i) => (
            <div key={i}>
              <p className="mb-1.5 flex items-center justify-center gap-1.5 text-xs font-semibold"><Gift className="size-3.5" />Ganho {i + 1}</p>
              <Vaga texto={p ? p[0].toUpperCase() + p.slice(1) : null} className="min-h-[6.75rem] text-xs figura:min-h-[4.5rem] figura:text-[0.8125rem]" />
            </div>
          ))}
        </div>
      </div>
    </Palco>
  );
}

const LUGARES = [
  { n: "Portal, em Comunidade", i: Users, e: /comunidade/i }, { n: "Site da Wise", i: Globe, e: /no site/i },
  { n: "Portal, em Indicar", i: Send, e: /indicar,/i }, { n: "Grupo de WhatsApp", i: MessageCircle, e: /whatsapp/i },
];
export function OndeLink({ escolhida }: PropsFigura) {
  return (
    <Palco>
      <div className="relative grid w-full max-w-lg grid-cols-2 gap-3">
        {LUGARES.map((l) => {
          const a = !!escolhida && l.e.test(escolhida);
          return (
            <div key={l.n} className={cn("overflow-hidden rounded-[14px] bg-card ring-1 transition-shadow duration-200", a ? "ring-2 ring-menta-500" : "ring-border")}>
              <div className="flex h-5 items-center gap-1 border-b border-border px-2.5">{[0, 1, 2].map((k) => <span key={k} className="size-1.5 rounded-full bg-foreground/20" />)}</div>
              <div className={cn("flex h-[4.25rem] flex-col items-center justify-center gap-1.5 px-1 text-center text-xs font-medium leading-tight figura:text-[0.8125rem]", a && MARCADA)}><l.i className="size-5" />{l.n}</div>
            </div>
          );
        })}
        <span className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-foreground text-background shadow-[var(--sombra-flutuante)] ring-4 ring-muted"><Link2 className="size-5" /></span>
      </div>
    </Palco>
  );
}

export function DepoisDoFormulario({ escolhida }: PropsFigura) {
  return (
    <Palco>
      <div className="flex w-full max-w-lg flex-col items-center gap-2 figura:flex-row figura:gap-5">
        <div className="flex w-full items-center justify-between gap-2 rounded-[12px] bg-card p-2.5 pl-3 figura:block figura:w-36 figura:shrink-0 figura:-rotate-3 figura:p-3 shadow-[var(--sombra-flutuante)] ring-1 ring-border">
          <p className="text-xs font-semibold">Formulário do cliente</p>
          <div className="mt-2.5 hidden space-y-2 figura:block">{["70%", "90%", "55%"].map((w) => <div key={w} className="flex h-5 items-center rounded-[6px] bg-muted px-1.5"><div className="h-1.5 rounded-full bg-foreground/40" style={{ width: w }} /></div>)}</div>
          <p className="flex shrink-0 items-center justify-center gap-1 rounded-full bg-foreground px-2.5 py-1 figura:mt-2.5 text-xs font-semibold text-background"><Check className="size-3" />Enviado</p>
        </div>
        <ArrowRight className="size-4 shrink-0 rotate-90 text-muted-foreground figura:size-5 figura:rotate-0" />
        <div className="w-full min-w-0 rounded-[16px] bg-card p-3 figura:flex-1 ring-1 ring-border figura:p-4">
          <p className="text-[0.8125rem] font-semibold">O que a Wise faz</p>
          <div className="mt-3 flex items-center gap-2.5"><Numero n={1} forte /><Vaga texto={comeco(escolhida, /, porque/)} className="min-h-14 flex-1" /></div>
          {[2, 3].map((n) => <div key={n} className="mt-3 flex items-center gap-2.5"><Numero n={n} /><Riscos larguras={n === 2 ? ["75%"] : ["55%"]} className="flex-1" /></div>)}
        </div>
      </div>
    </Palco>
  );
}
function Numero({ n, forte }: { n: number; forte?: boolean }) {
  return <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums", forte ? "bg-foreground text-background" : "bg-foreground/10 text-muted-foreground")}>{n}</span>;
}

export function Caminho180({ escolhida }: PropsFigura) {
  const t = curto(escolhida, [[/^um consultor/i, "Reunião com um consultor"], [/^ele responde/i, "Ele responde no portal"], [/^você responde/i, "Você responde com ele"], [/^ele assiste/i, "Primeiro, todas as aulas"]]);
  return (
    <Palco>
      <div className="relative h-48 w-full max-w-lg">
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 -z-10 size-full" fill="none">
          <path d="M12 74 C 32 74, 28 40, 50 40 S 70 26, 88 26" vectorEffect="non-scaling-stroke" className="stroke-foreground/10" strokeWidth="26" strokeLinecap="round" />
          <path d="M12 74 C 32 74, 28 40, 50 40 S 70 26, 88 26" vectorEffect="non-scaling-stroke" className="stroke-foreground/45" strokeWidth="2" strokeDasharray="6 8" strokeLinecap="round" />
        </svg>
        <div className="absolute left-[16%] top-[74%] flex w-20 figura:left-[12%] figura:w-28 -translate-x-1/2 -translate-y-6 flex-col items-center"><Bola icone={Building2} /><span className="mt-1 text-center text-xs font-semibold leading-tight">R$ 180 mil por mês</span></div>
        <Vaga texto={t} className="absolute left-1/2 top-[40%] min-h-16 w-[42%] text-xs figura:w-[38%] figura:text-[0.8125rem] -translate-x-1/2 -translate-y-1/2 bg-card" />
        <div className="absolute left-[86%] top-[26%] flex w-20 figura:left-[88%] figura:w-28 -translate-x-1/2 -translate-y-8 flex-col items-center"><span className="grid h-16 w-12 place-items-center rounded-[10px] bg-verde-wise text-puro shadow-[var(--sombra-flutuante)]"><FileText className="size-6" /></span><span className="mt-1.5 text-center text-xs font-semibold">Plano de ação</span></div>
      </div>
    </Palco>
  );
}

export function GrupoWhatsApp({ escolhida }: PropsFigura) {
  return (
    <Palco className="items-end pb-0 figura:pb-0">
      <div className="w-full max-w-[19rem] rounded-t-[26px] bg-foreground/85 px-1.5 pt-1.5 shadow-[var(--sombra-flutuante)] dark:bg-puro/20">
        <div className="overflow-hidden rounded-t-[21px] bg-card">
          <div className="flex items-center gap-2.5 bg-verde-wise px-3.5 py-2.5 text-puro">
            <span className="grid size-9 place-items-center rounded-full bg-puro/15"><Users className="size-4" /></span>
            <span><span className="block text-[0.8125rem] font-semibold">Grupo com o cliente</span><span className="block text-xs text-puro/80">Cliente, consultor e você</span></span>
          </div>
          <div className="h-[9.25rem] space-y-2.5 p-3.5">
            <div className="w-2/5 rounded-[12px] rounded-tl-[4px] bg-muted p-2.5"><Riscos larguras={["100%", "60%"]} /></div>
            <Vaga texto={comeco(escolhida, /, /)} className="ml-auto min-h-[4.75rem] w-4/5 rounded-br-[4px]" />
          </div>
        </div>
      </div>
      {[{ n: "Cliente", i: Building2, c: "left-[7%] top-8" }, { n: "Consultor", i: Target, c: "bottom-8 left-[11%]" }, { n: "Você", i: UserRound, c: "right-[8%] top-20" }].map((x) => (
        <span key={x.n} className={cn("absolute hidden flex-col items-center gap-1.5 text-xs font-medium figura:flex", x.c)}><Bola icone={x.i} />{x.n}</span>
      ))}
    </Palco>
  );
}
