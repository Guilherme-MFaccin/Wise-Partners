import { useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import { moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Valores em dinheiro que a pessoa pode esconder, como no aplicativo do banco. A escolha fica no navegador e vale para todas as telas.
const CHAVE = "wp-valores-escondidos";
const ouvintes = new Set<() => void>();
function ler() {
  try { return localStorage.getItem(CHAVE) === "1"; } catch { return false; }
}
function assinar(f: () => void) {
  ouvintes.add(f);
  window.addEventListener("storage", f);
  return () => { ouvintes.delete(f); window.removeEventListener("storage", f); };
}
function trocar() {
  try { localStorage.setItem(CHAVE, ler() ? "0" : "1"); } catch { /* sem armazenamento, os valores ficam à vista */ }
  ouvintes.forEach((f) => f());
}

export const useValoresEscondidos = () => useSyncExternalStore(assinar, ler, () => false);

export function Dinheiro({ valor, className }: { valor: number; className?: string }) {
  const escondido = useValoresEscondidos();
  return (
    <span className={cn("whitespace-nowrap tabular-nums", className)}>
      {escondido ? <><span aria-hidden>R$ ••••</span><span className="sr-only">Valor escondido</span></> : moeda(valor)}
    </span>
  );
}

export function BotaoEsconderValores({ className }: { className?: string }) {
  const escondido = useValoresEscondidos();
  return (
    <button type="button" onClick={trocar} aria-pressed={escondido} aria-label="Esconder valores"
      className={cn("pressionavel grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
      {escondido ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
    </button>
  );
}
