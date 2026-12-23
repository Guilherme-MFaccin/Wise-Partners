import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatarEntrada, type Campo } from "./calculadoras";

// Campo de uma calculadora: dinheiro e número com formatação brasileira enquanto digita (1.250.000), percentual em régua.
// O texto é local enquanto a pessoa edita; o número sobe a cada tecla para o resultado acompanhar ao vivo.

function paraTexto(v: number, moeda: boolean) {
  if (!Number.isFinite(v)) return "";
  return v.toLocaleString("pt-BR", { maximumFractionDigits: moeda ? 0 : 2 });
}

// "1.250.000" vira 1250000; "2,5" vira 2.5. No dinheiro só valem dígitos (reais inteiros, como no Hub).
function paraNumero(t: string, moeda: boolean) {
  if (moeda) {
    const d = t.replace(/\D/g, "");
    return d ? Number(d) : NaN;
  }
  const limpo = t.replace(/[^\d,]/g, "");
  const [int, ...resto] = limpo.split(",");
  const dec = resto.join("").slice(0, 2);
  if (!int && !dec) return NaN;
  return Number(`${int || "0"}${resto.length ? "." + dec : ""}`);
}

// Formata o que foi digitado mantendo a vírgula em edição ("2," continua "2,")
function mascarar(t: string, moeda: boolean) {
  if (moeda) {
    const d = t.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    return d ? Number(d).toLocaleString("pt-BR") : "";
  }
  const limpo = t.replace(/[^\d,]/g, "");
  const i = limpo.indexOf(",");
  const int = (i >= 0 ? limpo.slice(0, i) : limpo).replace(/^0+(?=\d)/, "");
  const intFmt = int ? Number(int).toLocaleString("pt-BR") : i >= 0 ? "0" : "";
  return i >= 0 ? `${intFmt},${limpo.slice(i + 1).replace(/,/g, "").slice(0, 2)}` : intFmt;
}

export function CampoCalculadora({ campo, valor, onChange }: { campo: Campo; valor: number; onChange: (v: number) => void }) {
  const id = `campo-${campo.id}`;
  const dicaId = campo.dica ? `${id}-dica` : undefined;
  const moeda = campo.tipo === "moeda";
  const [texto, setTexto] = useState(() => paraTexto(valor, moeda));
  const editando = useRef(false);

  // Valor trocado de fora (reabrir um cálculo, voltar aos padrões): atualiza o texto se a pessoa não está digitando
  useEffect(() => {
    if (!editando.current) setTexto(paraTexto(valor, moeda));
  }, [valor, moeda]);

  if (campo.tipo === "percentual") {
    const min = campo.min ?? 0, max = campo.max ?? 100;
    const progresso = ((valor - min) / Math.max(1, max - min)) * 100;
    return (
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="text-sm font-medium">{campo.rotulo}</label>
          <span className="text-sm font-semibold tabular-nums text-menta-400" aria-hidden>{formatarEntrada(campo, valor)}</span>
        </div>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={campo.passo ?? 1}
          value={valor}
          aria-describedby={dicaId}
          aria-valuetext={formatarEntrada(campo, valor)}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ ["--progresso" as string]: `${Math.max(0, Math.min(100, progresso))}%` }}
          className={cn(
            "h-11 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none",
            "[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full",
            "[&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,hsl(var(--primary))_var(--progresso),hsl(var(--muted))_var(--progresso))]",
            "[&::-webkit-slider-thumb]:-mt-[9px] [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:appearance-none",
            "[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-border [&::-webkit-slider-thumb]:bg-puro",
            "[&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-100",
            "motion-safe:[&:active::-webkit-slider-thumb]:scale-110",
            "[&:focus-visible::-webkit-slider-thumb]:ring-4 [&:focus-visible::-webkit-slider-thumb]:ring-ring [&:focus-visible::-moz-range-thumb]:ring-4 [&:focus-visible::-moz-range-thumb]:ring-ring",
            "[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-muted",
            "[&::-moz-range-progress]:h-1.5 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-primary",
            "[&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-border [&::-moz-range-thumb]:bg-puro",
          )}
        />
        <div className="flex justify-between text-xs tabular-nums text-muted-foreground" aria-hidden>
          <span>{min}%</span>
          <span>{max}%</span>
        </div>
        {campo.dica && <p id={dicaId} className="text-xs leading-relaxed text-muted-foreground">{campo.dica}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">{campo.rotulo}</label>
      <div className="relative">
        {moeda && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden>R$</span>}
        <Input
          id={id}
          inputMode={moeda ? "numeric" : "decimal"}
          autoComplete="off"
          aria-describedby={dicaId}
          className={cn("h-11 text-right tabular-nums", moeda && "pl-10")}
          value={texto}
          onFocus={() => { editando.current = true; }}
          onBlur={() => {
            editando.current = false;
            const n = paraNumero(texto, moeda);
            const final = Number.isFinite(n) ? n : 0;
            setTexto(paraTexto(final, moeda));
            if (final !== valor) onChange(final);
          }}
          onChange={(e) => {
            const t = mascarar(e.target.value, moeda);
            setTexto(t);
            const n = paraNumero(t, moeda);
            onChange(Number.isFinite(n) ? n : 0);
          }}
        />
      </div>
      {campo.dica && <p id={dicaId} className="text-xs leading-relaxed text-muted-foreground">{campo.dica}</p>}
    </div>
  );
}
