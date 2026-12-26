import { Info } from "lucide-react";
import { Dialog, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Folha } from "@/components/kit/Folha";
import type { Esquema, Tela } from "@/lib/telas";
import { cn } from "@/lib/utils";

// A explicação de uma tela (01/2027): o "i" no mesmo canto de todas as telas abre uma folha com a foto, alguns parágrafos e um esquema.
// O texto está em src/lib/telas.ts. sobreFoto: o botão fica em cima do banner; sem isso, em cima do fundo da página.
export function EntendaTela({ tela, sobreFoto, className }: { tela: Tela; sobreFoto?: boolean; className?: string }) {
  return (
    <Dialog>
      <DialogTrigger className={cn("pressionavel z-[2] inline-flex size-11 items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 lg:w-auto lg:px-4",
        sobreFoto ? "bg-[rgb(var(--faixa-fundo)/0.55)] text-puro backdrop-blur-md hover:bg-[rgb(var(--faixa-fundo)/0.75)] focus-visible:ring-puro" : "border border-border bg-card hover:bg-muted focus-visible:ring-ring", className)}>
        <Info className="size-5 shrink-0" aria-hidden /><span className="max-lg:sr-only">Entenda esta tela</span>
      </DialogTrigger>
      <Folha className={cn("gap-0 p-0 sm:max-w-xl", tela.banner && "[&>button]:!bg-card [&>button]:!text-foreground [&>button]:!opacity-100")}>
        {tela.banner && (
          <span aria-hidden className="relative block h-32 overflow-hidden bg-[rgb(var(--faixa-fundo))] sm:h-40">
            <img src={tela.banner.foto} alt="" decoding="async" className="size-full object-cover [mask-image:linear-gradient(black_45%,transparent)]" />
          </span>
        )}
        <div className="p-6 sm:p-8">
          <DialogTitle className="text-balance font-display text-[1.75rem] font-bold leading-[1.1] tracking-[-0.026em]">{tela.nome}</DialogTitle>
          <DialogDescription className="sr-only">O que é esta tela e o que fazer nela</DialogDescription>
          <div className="mt-4 space-y-3 text-[0.9375rem] leading-relaxed text-muted-foreground">
            {tela.paragrafos.map((p) => <p key={p}>{p}</p>)}
          </div>
          <Desenho esquema={tela.esquema} />
        </div>
      </Folha>
    </Dialog>
  );
}

// O esquema: um caminho com setas (passos, na ordem) ou um mapa (partes, sem ordem)
function Desenho({ esquema }: { esquema: Esquema }) {
  const passos = esquema.tipo === "passos";
  const Lista = passos ? "ol" : "ul";
  return (
    <section className="mt-7 rounded-[20px] bg-muted/60 p-5">
      <h3 className="text-[0.9375rem] font-semibold">{esquema.titulo}</h3>
      <Lista className={cn("mt-4", passos ? "space-y-0" : "grid gap-4 min-[420px]:grid-cols-2")}>
        {esquema.itens.map(({ icone: Icone, titulo, texto }, i) => {
          const ultimo = i === esquema.itens.length - 1;
          return (
            <li key={titulo} className={cn("relative flex gap-3.5", passos && !ultimo && "pb-5")}>
              {/* A linha que liga um passo ao outro */}
              {passos && !ultimo && <span aria-hidden className="absolute bottom-0 left-5 top-10 w-px bg-foreground/20" />}
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[rgb(var(--faixa-fundo))] text-puro"><Icone className="size-[1.125rem]" /></span>
              <span className="min-w-0 self-center">
                <span className="block text-[0.9375rem] font-semibold leading-snug">{titulo}</span>
                {texto && <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{texto}</span>}
              </span>
            </li>
          );
        })}
      </Lista>
    </section>
  );
}
