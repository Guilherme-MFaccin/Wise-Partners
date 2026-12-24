import { ArrowRight, ArrowUp, FileSignature, Gift, ShieldCheck, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { curto, ENTRA, Palco, Riscos, Vaga, type PropsFigura } from "./pecas";

const MARCOS = [
  { n: "Envio do link", e: /envio do link/i }, { n: "Cadastro", e: /desde o cadastro/i }, { n: "Primeira reunião", e: /primeira reunião/i }, { n: "Última interação", e: /última interação/i },
];
export function Protecao({ escolhida }: PropsFigura) {
  const prazo = escolhida?.match(/^\d+ \S+/)?.[0] ?? null;
  const i = escolhida ? MARCOS.findIndex((m) => m.e.test(escolhida)) : -1;
  return (
    <Palco>
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-center gap-3">
          <span className="grid size-14 place-items-center rounded-[18px] bg-verde-wise text-puro"><ShieldCheck className="size-7" /></span>
          <div className="min-w-[8.5rem]"><p className="text-xs font-medium text-muted-foreground">Indicação protegida por</p>
            <p key={prazo} className={cn("font-display text-3xl font-bold tracking-[-0.022em] tabular-nums", prazo ? ENTRA : "text-muted-foreground")}>{prazo ?? "?"}</p></div>
        </div>
        <div className="relative mt-7">
          <div className="absolute inset-x-0 top-1.5 h-2 rounded-full bg-foreground/15" />
          <div className="absolute right-0 top-1.5 h-2 origin-right rounded-full bg-menta-500 transition-[width] duration-500 ease-saida motion-reduce:transition-none" style={{ width: i < 0 ? 0 : `${100 - (i * 25 + 12.5)}%` }} />
          <div className="relative grid grid-cols-4">
            {MARCOS.map((m, k) => (
              <div key={m.n} className="flex flex-col items-center px-0.5 text-center text-xs font-medium leading-tight">
                <span className={cn("size-5 rounded-full border-4 bg-card transition-colors duration-200", k === i ? "border-menta-500" : "border-foreground/40")} />
                <span className="mt-2">{m.n}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">A partir de quando conta o prazo?</p>
      </div>
    </Palco>
  );
}

export function ComissaoPontual({ escolhida }: PropsFigura) {
  return (
    <Palco>
      <div className="flex w-full max-w-md flex-col items-center justify-center gap-2 figura:flex-row figura:gap-6">
        <div className="flex w-full items-center gap-2.5 rounded-[14px] bg-card px-3.5 py-2.5 ring-1 ring-border figura:block figura:min-w-0 figura:flex-1 figura:p-4">
          <FileSignature className="size-5" />
          <p className="text-xs text-muted-foreground figura:mt-2.5">Projeto pontual</p>
          <p className="ml-auto whitespace-nowrap font-display text-lg font-bold tracking-[-0.02em] figura:text-2xl">R$ 14 mil</p>
          <Riscos larguras={["100%", "80%", "45%"]} className="mt-3 hidden figura:block" />
        </div>
        <ArrowRight className="size-4 shrink-0 rotate-90 text-muted-foreground figura:size-5 figura:rotate-0" />
        <div className="w-44 drop-shadow-md">
          <div className="bg-card p-3 pb-6 text-center [clip-path:polygon(0_0,100%_0,100%_calc(100%-8px),91.6%_100%,83.3%_calc(100%-8px),75%_100%,66.6%_calc(100%-8px),58.3%_100%,50%_calc(100%-8px),41.6%_100%,33.3%_calc(100%-8px),25%_100%,16.6%_calc(100%-8px),8.3%_100%,0_calc(100%-8px))] figura:p-4 figura:pb-7">
            <p className="text-xs font-semibold">Recibo</p>
            <div className="my-2 border-t border-dashed figura:my-3 border-foreground/30" />
            <p className="text-xs text-muted-foreground">Você recebe</p>
            <p key={escolhida} className={cn("mt-1 whitespace-nowrap font-display text-2xl font-bold tracking-[-0.022em] tabular-nums figura:text-3xl", escolhida ? ENTRA : "text-muted-foreground")}>{escolhida ?? "?"}</p>
            <div className="mt-3 hidden border-t border-dashed border-foreground/30 figura:block" />
            <Riscos larguras={["60%"]} className="mt-3 hidden figura:block [&>div]:mx-auto" />
          </div>
        </div>
      </div>
    </Palco>
  );
}

// Doze meses de contrato em cima; embaixo, os meses em que a comissão da alternativa marcada cairia
export function ComissaoContinuo({ escolhida }: PropsFigura) {
  const valor = escolhida?.match(/^R\$ [\d.]+/)?.[0];
  const mensal = !!escolhida && /por mês/.test(escolhida);
  const unico = !!escolhida && /única vez/.test(escolhida);
  const naAssinatura = unico && /assinatura/.test(escolhida);
  const segue = mensal && /enquanto/.test(escolhida);
  const cai = (m: number) => mensal || (unico && m === (naAssinatura ? 0 : 1));
  const marca = "flex h-full items-end rounded-[5px]";
  return (
    <Palco>
      <div className="w-full max-w-lg">
        <p className="flex items-baseline justify-between gap-2 text-[0.8125rem] font-semibold">O cliente paga<span className="whitespace-nowrap">R$ 4 mil por mês</span></p>
        <div className="mt-2 grid h-14 grid-cols-[repeat(13,minmax(0,1fr))] gap-1 figura:gap-1.5">
          <span className="self-end border-t-2 border-foreground/40" />
          {Array.from({ length: 12 }, (_, m) => <div key={m} className={cn(marca, "bg-chart-2/70")} />)}
        </div>
        <div className="my-2.5 flex justify-between text-xs text-muted-foreground"><span>Assinatura</span><span>12 meses</span></div>
        <div className="grid h-9 grid-cols-[repeat(13,minmax(0,1fr))] gap-1 figura:gap-1.5">
          {Array.from({ length: 13 }, (_, m) => <div key={m} className={cn(marca, "border-2 transition-colors duration-300", cai(m) && !(mensal && m === 0) ? "border-menta-500 bg-menta-500" : "border-dashed border-foreground/20")} />)}
        </div>
        <p className="mt-2.5 flex min-h-5 items-baseline justify-between gap-2 text-[0.8125rem] font-semibold">Você recebe
          <span key={escolhida} className={cn("text-right", escolhida ? ENTRA : "text-muted-foreground")}>{valor ? `${valor} ${unico ? "uma vez" : segue ? "por mês, sem data para acabar" : "por mês"}` : "?"}</span></p>
      </div>
    </Palco>
  );
}

export function SelectPremium({ escolhida }: PropsFigura) {
  const t = curto(escolhida, [[/manda o link/i, "Manda o link ao primeiro cliente"], [/fecha o primeiro/i, "Cliente indicado fecha o primeiro projeto"], [/certificado/i, "Conclui o curso e passa na prova"], [/primeira reunião/i, "Cliente indicado faz a primeira reunião"]]);
  return (
    <Palco className="items-end pb-0 figura:pb-0">
      <div className="grid w-full max-w-lg grid-cols-[1fr_1.6fr_1fr] figura:grid-cols-[1fr_1.35fr_1fr] items-end gap-2 figura:gap-3">
        <Degrau nome="Select" cor="bg-nivel-select" altura="h-14" />
        <div className="self-center pb-6"><ArrowUp className="mx-auto mb-2 size-6 rotate-45 text-muted-foreground" /><Vaga texto={t} className="min-h-[5.5rem] bg-card text-xs figura:text-sm" /></div>
        <Degrau nome="Premium" cor="bg-nivel-premium" altura="h-28" />
      </div>
    </Palco>
  );
}
function Degrau({ nome, cor, altura }: { nome: string; cor: string; altura: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className={cn("grid size-11 place-items-center rounded-full text-puro figura:size-14 shadow-[var(--sombra-flutuante)] ring-4 ring-card", cor)}><ShieldCheck className="size-6" /></span>
      <div className={cn("mt-3 w-full rounded-t-[14px] bg-card pt-3 text-center text-xs font-semibold figura:text-sm ring-1 ring-border", altura)}>{nome}</div>
    </div>
  );
}

export function Elite({ escolhida }: PropsFigura) {
  const [req, ben] = escolhida?.split(/; o benefício é /) ?? [];
  const reqs = req?.split(/ e (?=\d|a )/) ?? [];
  const maiuscula = (s?: string) => s ? s[0].toUpperCase() + s.slice(1) : null;
  return (
    <Palco className="bg-nivel-elite text-puro">
      <span className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_50%_0%,theme(colors.nivel.dourado/45%),transparent)]" />
      <div className="w-full max-w-xl">
        <p className="flex items-center justify-center gap-2.5 font-display text-2xl font-bold tracking-[-0.02em]"><Star className="size-6 fill-nivel-dourado text-nivel-dourado" />Elite</p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {[0, 1].map((i) => <div key={i}><p className="mb-1.5 text-center text-xs font-semibold text-puro/85">Requisito {i + 1}</p><Vaga escuro texto={maiuscula(reqs[i])} className="min-h-[4.75rem] text-xs figura:min-h-14 figura:text-[0.8125rem]" /></div>)}
        </div>
        <p className="mb-1.5 mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-puro/85"><Gift className="size-3.5" />Benefício</p>
        <Vaga escuro texto={maiuscula(ben)} className="min-h-11" />
      </div>
    </Palco>
  );
}
