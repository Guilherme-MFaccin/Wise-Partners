import type { ReactNode } from "react";

// Percentual em anel (28/12/2026). O número do meio vem pronto do banco; o anel só o desenha.
export function Anel({ pct, rotulo, children }: { pct: number; rotulo: string; children?: ReactNode }) {
  const v = Math.min(100, Math.max(0, pct));
  return (
    <div role="img" aria-label={`${rotulo}: ${v}%`} className="relative grid size-36 shrink-0 place-items-center sm:size-40">
      <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="11" className="stroke-foreground/10" />
        {v > 0 && <circle cx="60" cy="60" r="52" fill="none" strokeWidth="11" strokeLinecap="round" pathLength={100} strokeDasharray={`${v} 100`}
          className="stroke-menta-500 transition-[stroke-dasharray] duration-500 ease-out motion-reduce:transition-none" />}
      </svg>
      <span className="font-display text-4xl font-bold leading-none tracking-[-0.03em] tabular-nums" aria-hidden>{v}<span className="text-xl">%</span></span>
      {children}
    </div>
  );
}
