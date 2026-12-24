import { useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { mensagemErro } from "@/lib/erros";
import { data as fmtData, dataHora, formatarCnpj } from "@/lib/formato";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { CamposEmpresa, idCampo, QuadroGanho } from "./FormularioTermo";
import { errosDoTermo, fraseGanho, FRASE_TERMOS, NIVEIS_TERMOS, RESUMO_TERMOS, useAceitarTermos, type AceiteTermos, type CampoTermo, type DadosTermo, type Termos } from "./termos";

const CARTAO = "rounded-[22px] border border-border bg-card p-5 sm:p-6";
const TITULO = "text-balance text-xl font-semibold tracking-[-0.018em]";

// O contrato em uma tela (27/12/2026): os níveis e o resumo em cima, o que a empresa preenche no meio e o aceite embaixo.
export function AceitarTermos({ termos, dados, nova = false, comercial = false }: { termos: Termos; dados: DadosTermo; nova?: boolean; comercial?: boolean }) {
  const aceitar = useAceitarTermos();
  const [d, setD] = useState<DadosTermo>(() => ({ ...dados, ganho: dados.ganho ?? [] }));
  const [poderes, setPoderes] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const faltas = errosDoTermo(d, comercial, poderes);
  const erros = tentou ? faltas : {};
  const mudar = (p: Partial<DadosTermo>) => setD((x) => ({ ...x, ...p }));

  function aceitarAgora() {
    setErro(null);
    setTentou(true);
    const primeira = (Object.keys(faltas) as CampoTermo[])[0];
    if (primeira) {
      const el = document.getElementById(idCampo(primeira));
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
      return;
    }
    aceitar.mutate({ versao: termos.versao, dados: { ...d, ganho: comercial ? d.ganho : [] } }, {
      onSuccess: () => toast.success(nova ? "Versão nova aceita. Obrigado." : comercial ? "Termos aceitos. Agora faça a prova para receber o seu link." : "Termos aceitos. A parceria começou."),
      onError: (e) => setErro(mensagemErro(e)),
    });
  }

  const resumo = RESUMO_TERMOS[termos.versao];
  const niveis = comercial ? NIVEIS_TERMOS[termos.versao] : undefined;
  const n = Object.keys(faltas).length;
  return (
    <div className="space-y-6">
      {niveis && (
        <section aria-labelledby="t-niveis">
          <h2 id="t-niveis" className={TITULO}>Você começa como Aspirante e sobe três níveis</h2>
          <ol className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {niveis.map((x, i) => (
              <li key={x.nome} className={cn("rounded-[18px] border p-3.5 sm:p-4", i === 0 ? "border-menta-500/50 bg-menta-500/[0.08]" : "border-border bg-card")}>
                <h3 className="text-xl font-semibold tracking-[-0.018em]">{x.nome}</h3>
                <p className="mt-1.5 text-[0.9375rem] leading-snug">{x.faz}</p>
                <p className="mt-2 text-sm leading-snug text-muted-foreground">{x.ganha}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section aria-labelledby="t-termos" className={CARTAO}>
        <h2 id="t-termos" className={TITULO}>O combinado</h2>
        {resumo ? (
          <>
            <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {resumo.filter((r) => comercial || !r.soComercial).map((r) => (
                <div key={r.titulo}><dt className="text-[0.9375rem] font-semibold">{r.titulo}</dt><dd className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{r.texto}</dd></div>
              ))}
            </dl>
            <Dobras className="mt-5"><Dobra titulo="Ler o contrato completo"><TextoLegal texto={termos.texto} comTitulo={false} /></Dobra></Dobras>
            <p className="mt-2 px-1 text-sm text-muted-foreground">Versão {termos.versao}, de {fmtData(termos.vigente_desde)}. O que vale é o texto completo.</p>
          </>
        ) : (
          <div tabIndex={0} role="region" aria-label="Texto dos termos de serviço"
            className="mt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:max-h-[min(60dvh,640px)] sm:overflow-y-auto sm:overscroll-contain">
            <TextoLegal texto={termos.texto} comTitulo={false} />
          </div>
        )}
      </section>
      <form noValidate onSubmit={(e) => { e.preventDefault(); aceitarAgora(); }} className="space-y-6">
        {comercial && (
          <section aria-labelledby="t-ganho" className={CARTAO}>
            <h2 id="t-ganho" className={TITULO}>Quanto a Wise ganha quando indica um cliente para você?</h2>
            <p className="mb-4 mt-1 text-[0.9375rem] text-muted-foreground">Escolha uma ou mais formas. Conta só sobre o que o cliente pagar.</p>
            <QuadroGanho ganho={d.ganho} mudar={(ganho) => mudar({ ganho })} erros={erros} />
          </section>
        )}
        <section aria-labelledby="t-dados" className={CARTAO}>
          <h2 id="t-dados" className={cn(TITULO, "mb-4")}>Dados da empresa</h2>
          <CamposEmpresa d={d} mudar={mudar} erros={erros} />
        </section>
        <section aria-label="Aceite" className={CARTAO}>
          <label className="flex cursor-pointer items-start gap-3 text-[0.9375rem] leading-snug">
            <Checkbox id={idCampo("poderes")} checked={poderes} onCheckedChange={(v) => setPoderes(!!v)} aria-invalid={!!erros.poderes || undefined} className="mt-0.5" />
            <span>Posso representar a empresa e concordo com o contrato.</span>
          </label>
          {erros.poderes && <p className="mt-1.5 text-sm text-destructive">{erros.poderes}</p>}
          <Button type="submit" size="lg" disabled={aceitar.isPending} className="mt-4 h-auto min-h-12 w-full whitespace-normal py-2 text-base sm:w-auto sm:px-8">
            {aceitar.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <ShieldCheck aria-hidden />} {FRASE_TERMOS}
          </Button>
          <p className="mt-3 text-sm text-muted-foreground">Vale como assinatura. Ficam registrados o seu nome, o e-mail, a data e a hora.</p>
          <p role="alert" className="text-sm text-destructive">{erro ?? (tentou && n > 0 ? (n === 1 ? "Falta 1 campo." : `Faltam ${n} campos.`) : "")}</p>
        </section>
      </form>
    </div>
  );
}

// O registro do aceite: quem, quando, de onde e qual versão
export function RegistroAceite({ aceite }: { aceite: AceiteTermos }) {
  const d = aceite.dados;
  const linhas: [string, string][] = [
    ...(d?.razao_social ? [["Empresa", `${d.razao_social}, ${d.pais === "BR" ? `CNPJ ${formatarCnpj(d.documento)}` : d.documento}`] as [string, string],
      ["Endereço", [d.endereco, d.cidade, d.uf].filter(Boolean).join(", ")] as [string, string]] : []),
    ...(d?.ganho?.length ? [["A Wise ganha", d.ganho.map(fraseGanho).join("; ")] as [string, string]] : []),
    ["Aceito por", `${aceite.nome}${d?.cargo ? `, ${d.cargo}` : ""} (${aceite.email})`],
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
