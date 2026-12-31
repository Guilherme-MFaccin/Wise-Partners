import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { LogoMarca, useMarcaDoPortal } from "@/components/layout/MarcaParceiro";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

// Conta que não administra a empresa (uma unidade, por exemplo) antes do aceite do acordo da consultoria (31/12/2026, migração 114).
// Quem responde pela empresa é a conta principal. Aqui a pessoa entende o que falta, confere de novo ou sai; a tela também confere sozinha.
export function EsperandoAceite({ quem, conferir, conferindo, erro }: { quem?: string | null; conferir: () => Promise<unknown>; conferindo: boolean; erro: boolean }) {
  const { sair } = useAuth();
  const marca = useMarcaDoPortal();
  const [conferiu, setConferiu] = useState(false);
  const recado = conferindo ? "" : erro ? "Não deu para conferir agora. Tente de novo em instantes." : conferiu ? "Ainda não foi aceito." : "";
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] sm:px-6 sm:pt-12">
      {marca ? <LogoMarca marca={marca} /> : <Logo />}
      <h1 className="mt-10 text-balance font-display text-[2.25rem] font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">Falta um aceite para você entrar</h1>
      <p className="mt-3 max-w-[56ch] text-[1.0625rem] leading-relaxed text-muted-foreground">Antes de começar, a conta principal da empresa aceita o acordo da consultoria. É uma vez só e vale para todas as contas.</p>
      <section aria-labelledby="quem-aceita" className="mt-8 rounded-[22px] border border-border bg-card p-5 sm:p-6">
        <h2 id="quem-aceita" className="text-xl font-semibold tracking-[-0.018em]">{quem ? `Quem aceita: ${quem}` : "Quem aceita: a conta principal"}</h2>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
          {quem ? "Peça para essa pessoa entrar no portal com a conta dela. O acordo aparece logo na entrada e leva um minuto." : "A empresa ainda não tem uma conta principal. Fale com o seu consultor da Wise Makers para definir quem responde."}
        </p>
      </section>
      <div className="mt-6 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
        <Button size="lg" disabled={conferindo} className="h-12 w-full text-base sm:w-auto sm:px-10" onClick={async () => { await conferir(); setConferiu(true); }}>
          {conferindo && <Loader2 className="animate-spin" aria-hidden />} Conferir de novo
        </Button>
        <Button type="button" variant="ghost" size="lg" className="h-12 w-full text-base sm:w-auto" onClick={() => sair()}>Sair</Button>
      </div>
      <p className="mt-5 text-sm text-muted-foreground">Quando o aceite chegar, o portal abre aqui mesmo.</p>
      <p role="status" className="mt-1 min-h-5 text-sm font-medium">{recado}</p>
    </main>
  );
}
