import { useRef } from "react";
import { FileUp, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { arquivoParaBase64 } from "@/lib/ia";
import { data as fmtData } from "@/lib/formato";
import { ETAPAS, rotulo } from "@/lib/rotulos";

// Leitura do contato pela IA (29/11/2026): o arquivo da conversa (transcrição do Meet em PDF, e-mail, print, Word ou texto)
// vai para a Edge Function ler-contato, que devolve o registro pronto para conferir.

export type TarefaNova = { titulo: string; prazo: string | null; responsavel_id: string | null };
export type LeituraContato = {
  tipo_contato: string; data_contato: string | null; participantes: string; resumo: string;
  decisoes: string[]; pendencias_wise: string[]; pendencias_parceiro: string[];
  proximo_passo: { descricao: string; data: string | null; responsavel_id: string | null } | null;
  outras_tarefas: TarefaNova[];
  tarefas_concluidas: { tarefa_id: string; motivo: string; titulo: string }[];
  etapa_sugerida: { codigo: string; motivo: string } | null;
};
export type RespostaLeitura =
  | { precisa_escolher: true; identificacao: { motivo: string } | null }
  | { precisa_escolher?: false; parceiro_id: string; leitura: LeituraContato; leitura_id: string | null; etapa_atual: string;
      identificacao: { confianca: "alta" | "media" | "baixa"; motivo: string } | null };

export const ACEITOS_IA = "application/pdf,.pdf,image/png,image/jpeg,image/webp,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.md,.vtt,.srt,text/plain";
const ehDocx = (f: File) => /\.docx$/i.test(f.name) || f.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const ehTexto = (f: File) => /\.(txt|md|vtt|srt)$/i.test(f.name) || f.type.startsWith("text/");

// Monta o pedido: PDF e imagem vão como arquivo (o Claude lê direto); Word e texto viram texto aqui no navegador
export async function lerContatoComIA(arquivo: File | null, textoColado: string, parceiroId: string | null): Promise<{ resposta: RespostaLeitura; textoExtraido: string | null }> {
  let texto = textoColado.trim();
  let enviar: { nome: string; mime: string; base64: string } | null = null;
  let textoExtraido: string | null = null;
  if (arquivo) {
    if (arquivo.size > 16 * 1024 * 1024) throw new Error("O arquivo passa de 16 MB.");
    if (ehDocx(arquivo)) textoExtraido = (await import("@/lib/contrato")).extrairTexto(await arquivo.arrayBuffer()); // leitor de Word só quando há um .docx
    else if (ehTexto(arquivo)) textoExtraido = await arquivo.text();
    else if (arquivo.type === "application/pdf" || /\.pdf$/i.test(arquivo.name) || arquivo.type.startsWith("image/")) {
      enviar = { nome: arquivo.name, mime: arquivo.type || "application/pdf", base64: await arquivoParaBase64(arquivo) };
    } else throw new Error("Formato não lido pela IA. Use PDF, Word, texto ou imagem.");
    if (textoExtraido) texto = [texto, textoExtraido].filter(Boolean).join("\n\n");
  }
  const { data, error } = await supabase.functions.invoke("ler-contato", { body: { parceiro_id: parceiroId, texto: texto || null, arquivo: enviar } });
  if (error) {
    let msg = error.message;
    try {
      const corpo = await (error as { context?: { json?: () => Promise<{ erro?: string }> } }).context?.json?.();
      if (corpo?.erro) msg = corpo.erro;
    } catch {
      /* mantém a mensagem original */
    }
    throw new Error(msg || "Não foi possível ler o arquivo agora.");
  }
  if (data?.erro) throw new Error(data.erro);
  return { resposta: data as RespostaLeitura, textoExtraido };
}

export function ImportarArquivo({ lendo, nome, aoEscolher, aoLerTexto, podeLerTexto }: {
  lendo: boolean; nome: string | null; aoEscolher: (f: File) => void; aoLerTexto: () => void; podeLerTexto: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-[14px] border border-dashed border-menta-500/40 bg-menta-500/5 p-4">
      <input ref={ref} type="file" accept={ACEITOS_IA} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) aoEscolher(f); e.target.value = ""; }} />
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Importar a conversa</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Transcrição do Meet em PDF, e-mail, print, Word ou texto. A IA lê, descobre a empresa e preenche o registro, o próximo passo, as tarefas e a etapa. Você confere antes de salvar.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => ref.current?.click()} disabled={lendo}>
              {lendo ? <Loader2 className="animate-spin" /> : <FileUp />} {lendo ? "Lendo..." : "Escolher arquivo"}
            </Button>
            {podeLerTexto && (
              <Button type="button" size="sm" variant="outline" onClick={aoLerTexto} disabled={lendo}><Sparkles /> Ler o texto colado</Button>
            )}
          </div>
          {nome && <p className="mt-2 truncate text-xs text-muted-foreground">{lendo ? "Lendo " : "Lido: "}{nome}</p>}
        </div>
      </div>
    </div>
  );
}

function Lista({ titulo, itens }: { titulo: string; itens: string[] }) {
  if (!itens.length) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{titulo}</p>
      <ul className="ml-4 list-disc text-sm">{itens.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

// O que a IA propõe além dos campos do registro: resumo, tarefas novas, tarefas resolvidas e a etapa. Tudo vem marcado e pode ser desmarcado.
export function RevisaoLeitura({ leitura, resumo, setResumo, novas, setNovas, concluir, setConcluir, mudarEtapa, setMudarEtapa, etapaAtual, nomePerfil }: {
  leitura: LeituraContato; resumo: string; setResumo: (v: string) => void;
  novas: Set<number>; setNovas: (s: Set<number>) => void; concluir: Set<string>; setConcluir: (s: Set<string>) => void;
  mudarEtapa: boolean; setMudarEtapa: (v: boolean) => void; etapaAtual: string; nomePerfil: (id: string | null) => string;
}) {
  const alternar = <T,>(s: Set<T>, v: T) => { const n = new Set(s); if (n.has(v)) n.delete(v); else n.add(v); return n; };
  return (
    <div className="space-y-4 rounded-[14px] border border-white/10 p-3 sm:p-4">
      <div className="space-y-1.5">
        <label htmlFor="ia-resumo" className="text-sm font-semibold">Resumo</label>
        <Textarea id="ia-resumo" rows={4} value={resumo} onChange={(e) => setResumo(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Lista titulo="Decisões" itens={leitura.decisoes} />
        <Lista titulo="Pendências da Wise" itens={leitura.pendencias_wise} />
        <Lista titulo="Pendências da empresa" itens={leitura.pendencias_parceiro} />
      </div>
      {leitura.outras_tarefas.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Tarefas novas</legend>
          {leitura.outras_tarefas.map((t, i) => (
            <label key={i} className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox className="mt-0.5" checked={novas.has(i)} onCheckedChange={() => setNovas(alternar(novas, i))} />
              <span>{t.titulo}<span className="block text-xs text-muted-foreground">{[t.prazo ? `até ${fmtData(t.prazo)}` : null, t.responsavel_id ? nomePerfil(t.responsavel_id) : "sem responsável"].filter(Boolean).join(" · ")}</span></span>
            </label>
          ))}
        </fieldset>
      )}
      {leitura.tarefas_concluidas.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Tarefas que esta conversa resolve</legend>
          {leitura.tarefas_concluidas.map((t) => (
            <label key={t.tarefa_id} className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox className="mt-0.5" checked={concluir.has(t.tarefa_id)} onCheckedChange={() => setConcluir(alternar(concluir, t.tarefa_id))} />
              <span>Marcar como feita: {t.titulo}<span className="block text-xs text-muted-foreground">{t.motivo}</span></span>
            </label>
          ))}
        </fieldset>
      )}
      {leitura.etapa_sugerida && (
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <Checkbox className="mt-0.5" checked={mudarEtapa} onCheckedChange={(v) => setMudarEtapa(!!v)} />
          <span>Mudar a etapa de {rotulo(ETAPAS, etapaAtual)} para <strong>{rotulo(ETAPAS, leitura.etapa_sugerida.codigo)}</strong>
            <span className="block text-xs text-muted-foreground">{leitura.etapa_sugerida.motivo}</span></span>
        </label>
      )}
    </div>
  );
}
