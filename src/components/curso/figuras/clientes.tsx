import { AppWindow, ArrowRight, Building2, Check, Handshake, Lightbulb, Link2, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Bola, comeco, curto, MARCADA, Palco, Vaga, type PropsFigura } from "./pecas";

// Os números são os das próprias alternativas
const EMPRESAS = [
  { n: "Distribuidora", mil: 350, vend: 0, nota: "só o dono vende" }, { n: "Indústria", mil: 400, vend: 3, nota: "sem CRM nem metas" },
  { n: "Fábrica", mil: 120, vend: 4, nota: "com CRM e metas" }, { n: "Loja", mil: 500, vend: 5, nota: "varejo, ticket baixo" },
];
export function PerfilIdeal({ escolhida }: PropsFigura) {
  return (
    <Palco className="px-2.5 figura:px-6">
      <div className="w-full max-w-xl">
        <p className="mb-2 text-center text-xs text-muted-foreground">Faturamento por mês e vendedores</p>
        {/* No celular as empresas viram linhas; no computador, colunas */}
        <div className="grid gap-1.5 figura:hidden">
          {EMPRESAS.map((e) => {
            const a = escolhida?.startsWith(e.n) ?? false;
            return (
              <div key={e.n} className={cn("grid grid-cols-[1fr_1.05fr] items-center gap-2 rounded-[12px] px-2.5 py-1.5", a ? cn(MARCADA, "ring-2 ring-menta-500") : "bg-card ring-1 ring-border")}>
                <div className="min-w-0"><p className="text-[0.8125rem] font-semibold leading-tight">{e.n}</p><p className="mt-0.5 text-xs leading-tight text-muted-foreground">{e.nota}</p></div>
                <div>
                  <div className="flex items-center gap-1.5"><span className={cn("h-3 rounded-[4px]", a ? "bg-menta-500" : "bg-chart-2/70")} style={{ width: `${e.mil / 9.5}%` }} /><span className="whitespace-nowrap text-xs font-semibold tabular-nums">{e.mil} mil</span></div>
                  <Vendedores n={e.vend} className="mt-1 h-3.5" />
                </div>
              </div>
            );
          })}
        </div>
        <div className="hidden grid-cols-4 gap-3 figura:grid">
          {EMPRESAS.map((e) => {
            const a = escolhida?.startsWith(e.n) ?? false;
            return (
              <div key={e.n} className={cn("flex flex-col items-center rounded-[14px] px-0.5 py-2 text-center transition-colors duration-200", a ? cn(MARCADA, "ring-2 ring-menta-500") : "bg-card ring-1 ring-border")}>
                <div className="flex h-24 w-full flex-col items-center justify-end">
                  <span className="mb-1 whitespace-nowrap text-xs font-semibold tabular-nums figura:text-sm">{e.mil} mil</span>
                  <div className={cn("w-7 rounded-t-[7px] transition-colors duration-200 figura:w-10", a ? "bg-menta-500" : "bg-chart-2/70")} style={{ height: `${e.mil / 7.2}%` }} />
                </div>
                <Vendedores n={e.vend} className="h-7 justify-center" />
                <p className="text-sm font-semibold">{e.n}</p>
                <p className="mt-0.5 text-xs leading-tight text-muted-foreground">{e.nota}</p>
              </div>
            );
          })}
        </div>
      </div>
    </Palco>
  );
}

function Vendedores({ n, className }: { n: number; className?: string }) {
  return <div className={cn("flex items-center", className)}>{n ? Array.from({ length: n }, (_, i) => <UserRound key={i} className="-mx-px size-3.5 figura:size-4" strokeWidth={2.4} />) : <span className="text-xs font-medium">nenhum</span>}</div>;
}

export function EmpresaMenor({ escolhida }: PropsFigura) {
  return (
    <Palco className="block p-0 figura:p-0">
      <div className="absolute inset-x-0 top-14 border-t-2 border-dashed border-foreground/35" />
      <p className="absolute left-4 top-7 text-[0.8125rem] font-semibold figura:left-8">Perfil do cliente ideal</p>
      <div className="absolute inset-x-0 bottom-0 h-10 bg-foreground/10" />
      <div className="absolute bottom-10 left-[5%] flex items-end gap-2 figura:left-[18%]">
        <svg aria-hidden viewBox="0 0 96 78" className="h-[4.5rem] w-auto figura:h-[6.5rem]" fill="none">
          <rect x="8" y="26" width="80" height="52" rx="3" className="fill-card stroke-foreground/30" strokeWidth="1.5" />
          <path d="M4 26 L12 6 H84 L92 26 Z" className="fill-verde-wise" />
          <path d="M4 26a11 9 0 0 0 22 0a11 9 0 0 0 22 0a11 9 0 0 0 22 0a11 9 0 0 0 22 0Z" className="fill-menta-500" />
          <rect x="17" y="44" width="20" height="34" rx="2" className="fill-foreground/70" /><rect x="46" y="44" width="33" height="20" rx="2" className="fill-chart-2/35 stroke-foreground/30" strokeWidth="1.5" />
        </svg>
        <div className="relative mb-0 h-32 w-3 figura:h-36"><span className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" /><span className="absolute inset-x-0 top-0 h-px bg-foreground/40" /><span className="absolute inset-x-0 bottom-0 h-px bg-foreground/40" /><span className="absolute bottom-[4.5rem] left-0 figura:bottom-[6.5rem] h-0.5 w-3 bg-foreground" /></div>
      </div>
      <div className="absolute bottom-10 right-[7%] flex w-[36%] max-w-44 flex-col items-center figura:right-[18%]">
        <Vaga texto={comeco(escolhida, /:/)} className="w-full bg-card figura:text-lg" />
        <span className="h-9 w-1.5 bg-foreground/50" />
      </div>
      <p className="absolute bottom-2.5 left-[5%] text-xs font-medium figura:left-[18%]">Empresa menor</p>
      <p className="absolute bottom-2.5 right-[7%] w-[36%] max-w-44 text-center text-xs font-medium figura:right-[18%]">O que fazer?</p>
    </Palco>
  );
}

export function AlemDoTamanho({ escolhida }: PropsFigura) {
  return (
    <Palco className="pt-9 figura:pt-10">
      <span className="absolute top-0 h-10 w-7 bg-verde-wise" />
      <div className="relative w-full max-w-[21rem] rounded-[18px] bg-card p-4 pt-6 shadow-[var(--sombra-flutuante)] ring-1 ring-border">
        <span className="absolute left-1/2 top-2 h-1.5 w-11 -translate-x-1/2 rounded-full bg-foreground/25" />
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-verde-wise text-puro"><Building2 className="size-5" /></span>
          <div className="min-w-0"><p className="text-base font-semibold">Cliente ideal</p>
            <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">{["Faturamento", "Vendedores"].map((x) => <span key={x} className="inline-flex items-center gap-1"><Check className="size-3" strokeWidth={3} />{x}</span>)}</p>
          </div>
        </div>
        <p className="mb-1.5 mt-3.5 text-xs font-semibold">E o que mais?</p>
        <Vaga texto={escolhida} className="min-h-[4.5rem]" />
      </div>
    </Palco>
  );
}

export function UsoBaixo({ escolhida }: PropsFigura) {
  return (
    <Palco>
      <div className="flex w-full max-w-xl flex-col items-stretch gap-2.5 figura:flex-row figura:items-center figura:gap-4">
        <div className="min-w-0 flex-[1.25] overflow-hidden rounded-[14px] bg-card ring-1 ring-border">
          <p className="flex items-center gap-2 border-b border-border px-3.5 py-2 text-xs font-semibold"><AppWindow className="size-3.5" />Uso da sua ferramenta</p>
          <div className="relative h-24 px-3.5 pt-2 figura:h-32">
            <svg aria-hidden viewBox="0 0 200 80" preserveAspectRatio="none" className="size-full" fill="none">
              {[20, 45, 70].map((y) => <path key={y} d={`M0 ${y}H200`} vectorEffect="non-scaling-stroke" className="stroke-foreground/10" />)}
              <path d="M0 14C30 10 45 20 70 26S115 50 140 58S180 68 200 70V80H0Z" className="fill-chart-2/20" />
              <path d="M0 14C30 10 45 20 70 26S115 50 140 58S180 68 200 70" vectorEffect="non-scaling-stroke" className="stroke-chart-2" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <p className="flex justify-between px-3.5 pb-2 pt-1 text-xs text-muted-foreground"><span>No começo</span><span>Hoje</span></p>
        </div>
        <ArrowRight className="hidden size-5 shrink-0 text-muted-foreground figura:block" />
        <div className="min-w-0 flex-1"><p className="mb-1.5 text-xs font-semibold">O seu próximo passo</p><Vaga texto={comeco(escolhida, /, | e, | e voltar/)} className="min-h-[3.75rem] figura:min-h-24" /></div>
      </div>
    </Palco>
  );
}

export function ConversaServico({ escolhida }: PropsFigura) {
  return (
    <Palco>
      <div className="w-full max-w-lg space-y-3.5">
        <div className="flex items-end gap-2.5">
          <div className="flex w-12 flex-col items-center gap-1 text-xs font-medium"><Bola icone={Building2} menor />Cliente</div>
          <p className="max-w-[75%] rounded-[18px] rounded-bl-[5px] bg-card px-4 py-3 text-[0.9375rem] leading-snug ring-1 ring-border">O serviço deste mês ficou ótimo, obrigado.</p>
        </div>
        <div className="flex items-end justify-end gap-2.5">
          <Vaga texto={comeco(escolhida, /, | e enviar| e perguntar| e como/)} className="min-h-[4.5rem] w-[72%] rounded-[18px] rounded-br-[5px] px-4 text-sm" />
          <div className="flex w-12 flex-col items-center gap-1 text-xs font-medium"><Bola icone={UserRound} menor />Você</div>
        </div>
      </div>
      <Lightbulb className="absolute -right-5 -top-6 -z-10 size-36 rotate-12 text-foreground/[0.06]" strokeWidth={1.5} />
    </Palco>
  );
}

export function AntesDoLink({ escolhida }: PropsFigura) {
  const passo = "relative flex items-center gap-3 text-[0.8125rem] font-medium leading-tight figura:flex-col figura:gap-1.5 figura:pt-9 figura:text-center figura:text-xs";
  return (
    <Palco className="px-5">
      <div className="relative w-full max-w-xl">
        <div className="absolute bottom-6 left-[1.4375rem] top-6 w-0.5 bg-foreground/20 figura:inset-x-[12%] figura:bottom-auto figura:left-[12%] figura:top-1/2 figura:h-0.5 figura:w-auto" />
        <div className="relative flex flex-col gap-2.5 figura:grid figura:grid-cols-[7rem_1fr_7rem] figura:items-center figura:gap-6">
          <div className={passo}><Bola icone={Handshake} /><span className="figura:h-9">Apareceu a oportunidade</span></div>
          <div className="pl-[3.75rem] figura:pb-5 figura:pl-0">
            <p className="mb-1.5 hidden text-center text-xs font-semibold figura:block">Antes do link</p>
            <Vaga className="min-h-[4.5rem] bg-card figura:min-h-[5.75rem] figura:text-sm" texto={curto(escolhida, [
              [/^avisar no grupo/i, "Avisar no grupo de WhatsApp com a Wise"], [/^preencher/i, "Preencher o formulário no lugar do cliente"],
              [/^marcar/i, "Marcar a reunião com o consultor"], [/^pedir/i, "Pedir ao cliente uma autorização assinada"]])} />
          </div>
          <div className={passo}><Bola icone={Link2} className="bg-foreground text-background" /><span className="figura:h-9">Mandar o link</span></div>
        </div>
      </div>
    </Palco>
  );
}
