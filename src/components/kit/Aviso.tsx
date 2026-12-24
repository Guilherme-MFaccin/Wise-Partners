import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

// Um cartão com uma coisa só para fazer: o que falta, por que, e o botão que leva até lá. id: recebe o foco quando a tela rola até ele.
export function Aviso({ id, titulo, botao, para, aoTocar, children }: {
  id?: string; titulo: string; botao: string; para?: string; aoTocar?: () => void; children: ReactNode;
}) {
  return (
    <section className="rounded-[22px] border border-border bg-card p-6 sm:p-8">
      <h2 id={id} tabIndex={id ? -1 : undefined} className="text-balance text-2xl font-semibold tracking-[-0.02em] outline-none">{titulo}</h2>
      <p className="mt-2 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{children}</p>
      <Button asChild={!!para} size="lg" className="mt-6 h-12 w-full text-base sm:w-auto sm:px-8" onClick={aoTocar}>{para ? <Link to={para}>{botao}</Link> : botao}</Button>
    </section>
  );
}
