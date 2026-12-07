import { cn } from "@/lib/utils";

// Texto legal em blocos (termos de serviço, política de privacidade): "## " abre seção, "a) " vira item de lista,
// o resto é parágrafo. O primeiro "## " vira o título quando `comTitulo`.
export function TextoLegal({ texto, comTitulo = true, className }: { texto: string; comTitulo?: boolean; className?: string }) {
  const blocos = texto.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const partes: React.ReactNode[] = [];
  let itens: string[] = [];
  const fecharLista = (k: number) => {
    if (!itens.length) return;
    partes.push(
      <ul key={`l${k}`} className="space-y-1.5 pl-1">
        {itens.map((i) => (
          <li key={i} className="flex gap-2"><span className="shrink-0 font-medium tabular-nums">{i.slice(0, 2)}</span><span>{i.slice(3)}</span></li>
        ))}
      </ul>,
    );
    itens = [];
  };
  blocos.forEach((b, i) => {
    if (/^[a-z]\) /.test(b)) { itens.push(b); return; }
    fecharLista(i);
    if (b.startsWith("## ")) {
      if (i === 0) { if (comTitulo) partes.push(<h1 key={i} className="text-[1.75rem] font-semibold leading-tight tracking-tight">{b.slice(3)}</h1>); }
      else partes.push(<h2 key={i} className="pt-3 text-[1.0625rem] font-semibold leading-snug">{b.slice(3)}</h2>);
    } else partes.push(<p key={i}>{b}</p>);
  });
  fecharLista(blocos.length);
  return <div className={cn("max-w-[68ch] space-y-3 text-[0.9375rem] leading-relaxed", className)}>{partes}</div>;
}
