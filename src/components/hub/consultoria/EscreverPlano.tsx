import { useMemo, useState } from "react";
import { ArrowRight, CircleAlert, ClipboardPaste, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { useConteudos } from "@/components/hub/formacao/dados";
import { useDadosPedidos } from "@/components/hub/jornada/dados";
import { TextoParaCopiar } from "@/components/kit/TextoParaCopiar";
import { useConfiguracao } from "@/components/rfp/dados";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useColarPlano, useDiagnosticoLead, useRoteiroDoDiagnostico } from "./dados";
import { faltaNoTexto, lerPlanoColado, montarTextoDoPlano } from "./planoClaude";
import { semAceiteRepetido } from "./progresso";

// Escrever o plano no Claude, em dois passos: levar o texto e trazer a resposta (01/2027). O plano colado vira rascunho no editor; nada vai para a
// empresa antes de publicar. O botão da IA do portal só aparece se a configuração plano_com_ia estiver ligada.
export function EscreverPlano({ indicacaoId, cliente, indicadoPor, irParaDiagnostico, aoGerar, gerando, aoColar }: {
  indicacaoId: string; cliente: string; indicadoPor: string | null; irParaDiagnostico: () => void; aoGerar: () => void; gerando: boolean; aoColar?: () => void;
}) {
  const diag = useDiagnosticoLead(indicacaoId);
  const roteiro = useRoteiroDoDiagnostico(diag.data?.roteiro_versao, !diag.isLoading);
  const dados = useDadosPedidos(indicacaoId);
  const aulas = useConteudos();
  const comIA = useConfiguracao<boolean>("plano_com_ia").data === true;
  const colar = useColarPlano(indicacaoId);
  const [texto, setTexto] = useState("");
  const [erros, setErros] = useState<string[]>([]);
  const d = diag.data;
  const pronto = useMemo(() => (d && roteiro.data ? montarTextoDoPlano({
    cliente, indicadoPor, roteiro: semAceiteRepetido(roteiro.data.conteudo), diagnostico: d, dados: dados.data ?? [],
    aulas: (aulas.data ?? []).filter((a) => a.codigo).map((a) => ({ codigo: a.codigo!, titulo: a.titulo })),
  }) : null), [d, roteiro.data, dados.data, aulas.data, cliente, indicadoPor]);

  if (diag.isLoading || roteiro.isLoading || dados.isLoading || aulas.isLoading) return <Carregando texto="Juntando o diagnóstico" />;
  const erro = diag.error ?? roteiro.error ?? dados.error ?? aulas.error;
  if (erro) return <ErroCarga erro={erro} aoTentar={() => { diag.refetch(); roteiro.refetch(); dados.refetch(); aulas.refetch(); }} />;
  if (!d || !pronto) {
    return (
      <section className="rounded-[22px] border border-border bg-card p-6 sm:p-8">
        <h2 className="text-xl font-semibold tracking-[-0.018em]">Primeiro, o diagnóstico</h2>
        <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">O plano sai do que a empresa contou na reunião. Ainda não há nada anotado.</p>
        <Button className="mt-5 h-12 px-6" onClick={irParaDiagnostico}>Abrir o diagnóstico <ArrowRight aria-hidden /></Button>
      </section>
    );
  }
  const falta = faltaNoTexto(d);

  function abrir() {
    const r = lerPlanoColado(texto);
    if (r.ok === false) { setErros(r.erros); return; }
    setErros([]);
    colar.mutate(r.conteudo, { onSuccess: () => { toast.success("O plano virou rascunho. Revise e publique."); setTexto(""); aoColar?.(); } });
  }

  return (
    <div className="space-y-5">
      {!d.concluido_em && (
        <div className="flex flex-col gap-3 rounded-[18px] border border-warning/50 bg-warning/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed"><strong className="font-semibold">O diagnóstico ainda não foi concluído.</strong> Você já pode escrever o plano, mas só publica depois do acordo aceito e das 25 notas.</p>
          <Button variant="outline" className="h-11 shrink-0" onClick={irParaDiagnostico}>Abrir o diagnóstico</Button>
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <TextoParaCopiar titulo="1. Copie o texto para o Claude" texto={pronto}
          detalhe={falta.length ? `Leva o diagnóstico e o formato da resposta. Ainda falta: ${falta.join(", ")}.` : "Leva o diagnóstico inteiro, as notas, a transcrição e o formato da resposta."} />
        <form className="rounded-[18px] border border-border bg-card p-5" onSubmit={(e) => { e.preventDefault(); abrir(); }}>
          <h3 className="text-base font-semibold tracking-[-0.012em]"><Label htmlFor="plano-colado" className="text-base font-semibold">2. Cole o plano pronto</Label></h3>
          <p id="plano-ajuda" className="mt-1 text-sm leading-relaxed text-muted-foreground">A resposta inteira do Claude. Ela vira um rascunho para você revisar. A empresa só vê depois que você publicar.</p>
          <Textarea id="plano-colado" aria-describedby="plano-ajuda" aria-invalid={erros.length > 0 || undefined} rows={7} className="mt-4 max-h-80 text-sm" spellCheck={false}
            value={texto} onChange={(e) => { setTexto(e.target.value); setErros([]); }} />
          {erros.length > 0 && (
            <div role="alert" className="mt-3 flex items-start gap-2.5 rounded-[12px] bg-destructive/10 p-3 text-sm leading-relaxed">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              <div className="min-w-0"><p className="font-semibold">O plano ainda não pode entrar</p><ul className="mt-1 space-y-0.5">{erros.map((x) => <li key={x}>{x}</li>)}</ul></div>
            </div>
          )}
          <Button type="submit" className="mt-4 h-11 w-full sm:w-auto" disabled={!texto.trim() || colar.isPending}>
            {colar.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <ClipboardPaste aria-hidden />} Abrir como rascunho
          </Button>
        </form>
      </div>
      {comIA && (
        <div className="flex flex-col gap-3 rounded-[18px] border border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-muted-foreground">Se preferir, a IA do portal escreve o rascunho.</p>
          <Button variant="outline" className="h-11 shrink-0" onClick={aoGerar} disabled={gerando}>{gerando ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />} Gerar com a IA</Button>
        </div>
      )}
    </div>
  );
}
