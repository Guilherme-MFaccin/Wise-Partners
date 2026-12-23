import { useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { mensagemErro } from "@/lib/erros";
import { data as fmtData, dataHora } from "@/lib/formato";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { FRASE_TERMOS, RESUMO_TERMOS, useAceitarTermos, type AceiteTermos, type Termos } from "./termos";

// O texto dos termos e o botão de aceite. O texto rola dentro do cartão; o botão fica sempre à vista, embaixo.
export function AceitarTermos({ termos, nova = false, comercial = false }: { termos: Termos; nova?: boolean; comercial?: boolean }) {
  const aceitar = useAceitarTermos();
  const [erro, setErro] = useState<string | null>(null);

  function aceitarAgora() {
    setErro(null);
    aceitar.mutate(termos.versao, {
      onSuccess: () => toast.success(nova ? "Versão nova aceita. Obrigado." : comercial ? "Termos aceitos. Agora faça o curso e a prova para liberar o seu link." : "Termos aceitos. A parceria começou."),
      onError: (e) => setErro(mensagemErro(e)),
    });
  }

  const resumo = RESUMO_TERMOS[termos.versao];
  return (
    <section aria-labelledby="t-termos" className="rounded-[18px] border bg-card">
      <div className="border-b px-5 py-4 sm:px-6">
        <h2 id="t-termos" className="text-[1.0625rem] font-semibold">{termos.titulo}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Versão {termos.versao}, em vigor desde {fmtData(termos.vigente_desde)}.</p>
      </div>
      {resumo ? (
        <div className="space-y-5 px-5 py-5 sm:px-6">
          <dl className="space-y-4">
            {resumo.filter((r) => comercial || !r.soComercial).map((r) => (
              <div key={r.titulo}><dt className="text-[0.9375rem] font-semibold">{r.titulo}</dt><dd className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{r.texto}</dd></div>
            ))}
          </dl>
          <Dobras><Dobra titulo="Ler os termos completos"><TextoLegal texto={termos.texto} comTitulo={false} /></Dobra></Dobras>
          <p className="text-sm text-muted-foreground">O resumo ajuda a leitura. O que vale é o texto completo.</p>
        </div>
      ) : (
        <div tabIndex={0} role="region" aria-label="Texto dos termos de serviço"
          className="px-5 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:max-h-[min(60dvh,640px)] sm:overflow-y-auto sm:overscroll-contain sm:px-6">
          <TextoLegal texto={termos.texto} comTitulo={false} />
        </div>
      )}
      {/* No celular o texto corre na página e o botão fica preso embaixo da tela; do tablet para cima, o texto rola no cartão */}
      <div className="sticky bottom-[var(--barra-app,0px)] z-10 baixa:static flex flex-col gap-3 rounded-b-[18px] border-t bg-card/95 px-5 py-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 sm:static sm:flex-row sm:items-center sm:justify-between sm:bg-muted/40 sm:px-6 sm:backdrop-blur-none">
        <p className="text-xs text-muted-foreground sm:max-w-[46ch] sm:text-sm">
          Ao tocar no botão, ficam registrados o seu nome, o seu e-mail, a data e a hora. O aceite vale como assinatura.
        </p>
        <Button size="lg" onClick={aceitarAgora} disabled={aceitar.isPending} className="h-auto min-h-11 whitespace-normal py-2 sm:shrink-0">
          {aceitar.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <ShieldCheck aria-hidden />} {FRASE_TERMOS}
        </Button>
      </div>
      {erro && <p role="alert" className="border-t px-5 py-3 text-sm text-destructive sm:px-6">{erro}</p>}
    </section>
  );
}

// O registro do aceite: quem, quando, de onde e qual versão
export function RegistroAceite({ aceite }: { aceite: AceiteTermos }) {
  const linhas: [string, string][] = [
    ["Aceito por", `${aceite.nome} (${aceite.email})`],
    ["Quando", dataHora(aceite.aceito_em)],
    ["Versão", String(aceite.versao)],
    ...(aceite.ip ? [["De onde", aceite.ip] as [string, string]] : []),
    ["Código do texto", aceite.hash],
  ];
  return (
    <section aria-labelledby="t-aceite" className="rounded-[18px] border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"><ShieldCheck className="size-5" aria-hidden /></span>
        <div className="min-w-0">
          <h2 id="t-aceite" className="text-[1.0625rem] font-semibold">Termos aceitos</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">A parceria segue estes termos desde {fmtData(aceite.aceito_em)}.</p>
        </div>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        {linhas.map(([r, v]) => (
          <div key={r} className="contents">
            <dt className="text-muted-foreground">{r}</dt>
            <dd className={r === "Código do texto" ? "break-all font-mono text-xs leading-5" : "min-w-0 break-words"}>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// Contrato do modelo anterior (aceito no portal antes de 07/12/2026), para baixar
export function ContratoAnterior({ contrato }: { contrato: { aceito_em: string; caminho_pdf: string; nome: string } }) {
  const [baixando, setBaixando] = useState(false);
  async function baixar() {
    setBaixando(true);
    try {
      const { data, error } = await supabase.storage.from("documentos")
        .createSignedUrl(contrato.caminho_pdf, 300, { download: contrato.caminho_pdf.split("/").pop() });
      if (error || !data?.signedUrl) throw error ?? new Error("Não deu para abrir o arquivo agora.");
      window.location.assign(data.signedUrl);
    } catch (e) {
      toast.error(mensagemErro(e));
    } finally {
      setBaixando(false);
    }
  }
  return (
    <section className="flex flex-col gap-3 rounded-[18px] border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div>
        <h2 className="text-[1.0625rem] font-semibold">Contrato assinado antes dos termos</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Aceito por {contrato.nome} em {dataHora(contrato.aceito_em)}.</p>
      </div>
      <Button variant="outline" onClick={baixar} disabled={baixando}>
        {baixando ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />} Baixar PDF
      </Button>
    </section>
  );
}
