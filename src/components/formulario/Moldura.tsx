import { Logo } from "@/components/comum/Logo";
import type { CarregadoV2 } from "@/lib/formulario/api";

/** Moldura do questionário: logo do parceiro com o da Wise no topo e a situação do salvamento à direita. */
export function Moldura({ marca, children, salvamento }: { marca: CarregadoV2["marca"]; children: React.ReactNode; salvamento?: React.ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <header className="material-barra borda-material sticky top-0 z-20 border-b">
        <div className="mx-auto flex h-16 w-full max-w-[1100px] items-center gap-3 px-4 sm:px-8">
          {marca?.logo_url ? (
            <>
              <img src={marca.logo_url} alt={marca.nome} className="h-8 max-w-[110px] object-contain" />
              <span className="text-[13px] text-neutro-300">com</span>
              <Logo className="h-5" />
            </>
          ) : <Logo className="h-7" />}
          <div className="ml-auto max-w-[45%] text-right text-[13px] leading-tight text-neutro-300" aria-live="polite">{salvamento}</div>
        </div>
      </header>
      <main className="px-4 pb-32 pt-8 sm:px-8 sm:pt-12">{children}</main>
    </div>
  );
}
