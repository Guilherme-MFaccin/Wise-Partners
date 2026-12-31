import { useId, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { LogoMarca, useMarcaDoPortal } from "@/components/layout/MarcaParceiro";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/useAuth";
import { mensagemErro } from "@/lib/erros";
import { useEscolherComunidade, useResponderAcordo, type AcordoDoCliente } from "./dados";

// Primeiro acesso da empresa em consultoria (01/2027). Três perguntas numa tela só: o acordo, que é condição do diagnóstico; o convite da
// pesquisa, que é livre e não muda nada; e a página na Comunidade, que vem ligada e a empresa pode desligar.
export function AntesDeComecar({ acordo, comunidade }: { acordo: AcordoDoCliente; comunidade: boolean }) {
  const { sair } = useAuth();
  const marca = useMarcaDoPortal();
  const responder = useResponderAcordo();
  const escolher = useEscolherComunidade();
  const [aceito, setAceito] = useState(false);
  const [pesquisa, setPesquisa] = useState(acordo.pesquisa?.aceitou ?? false);
  const [aparece, setAparece] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const { consultoria: c, pesquisa: q } = acordo.textos;
  const enviando = responder.isPending || escolher.isPending;

  async function entrar() {
    setErro(null);
    if (!aceito) { setErro("Para entrar, marque que você leu e aceita o acordo."); return; }
    try {
      if (comunidade) await escolher.mutateAsync(aparece);
      await responder.mutateAsync({ consultoria: true, pesquisa });
    } catch (e) { setErro(mensagemErro(e)); }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] sm:px-6 sm:pt-12">
      {marca ? <LogoMarca marca={marca} /> : <Logo />}
      <h1 className="mt-10 text-balance font-display text-[2.25rem] font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">Antes de começar</h1>
      <p className="mt-3 max-w-[56ch] text-[1.0625rem] leading-relaxed text-muted-foreground">Leva um minuto. Você responde uma vez, pela empresa.</p>
      <form noValidate className="mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); entrar(); }}>
        <Pergunta titulo={c.titulo} resumo={c.resumo} texto={c.texto} marcado={aceito} mudar={setAceito} rotulo="Li e aceito o acordo da consultoria" obrigatoria />
        <Pergunta titulo={q.titulo} resumo={q.resumo} texto={q.texto} marcado={pesquisa} mudar={setPesquisa} rotulo="Aceito participar da pesquisa" />
        {comunidade && (
          <Pergunta titulo="A sua página na Comunidade" marcado={aparece} mudar={setAparece} rotulo="A empresa pode aparecer na Comunidade"
            resumo="A Comunidade reúne as empresas do Wise Partners. A sua página mostra o nome, a logo e o que a empresa faz, para outras empresas encontrarem vocês. Diagnóstico, plano e vendas não aparecem. Você muda isso quando quiser, em Minha empresa." />
        )}
        <p role="alert" className="min-h-5 text-sm text-destructive">{erro}</p>
        <Button type="submit" size="lg" disabled={enviando} className="h-12 w-full text-base sm:w-auto sm:px-10">{enviando && <Loader2 className="animate-spin" aria-hidden />} Entrar no portal</Button>
        <p className="text-sm text-muted-foreground">Ficam registrados o seu nome, a data e a hora. <button type="button" onClick={() => sair()} className="min-h-11 font-medium text-foreground underline underline-offset-4">Sair sem responder</button></p>
      </form>
    </main>
  );
}

function Pergunta({ titulo, resumo, texto, rotulo, marcado, mudar, obrigatoria }: {
  titulo: string; resumo: ReactNode; texto?: string; rotulo: string; marcado: boolean; mudar: (v: boolean) => void; obrigatoria?: boolean;
}) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-t`} className="rounded-[22px] border border-border bg-card p-5 sm:p-6">
      <h2 id={`${id}-t`} className="text-xl font-semibold tracking-[-0.018em]">{titulo}{!obrigatoria && <span className="ml-2 align-middle text-sm font-normal text-muted-foreground">opcional</span>}</h2>
      <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{resumo}</p>
      {texto && <Dobras className="mt-3"><Dobra titulo="Ler o texto completo"><TextoLegal texto={`## ${titulo}\n\n${texto}`} comTitulo={false} /></Dobra></Dobras>}
      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem] font-medium leading-snug">
        <Checkbox className="size-5" checked={marcado} onCheckedChange={(v) => mudar(!!v)} aria-required={obrigatoria || undefined} />{rotulo}
      </label>
    </section>
  );
}
