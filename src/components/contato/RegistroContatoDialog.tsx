import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, ImageIcon, Loader2, Paperclip, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ParceiroBusca } from "@/components/comum/ParceiroBusca";
import { toastErro } from "@/lib/erros";
import { TIPOS_CONTATO } from "@/lib/rotulos";
import { Campo } from "@/components/parceiros/ui";
import { ImportarArquivo, RevisaoLeitura, lerContatoComIA, type LeituraContato } from "./LeituraIA";

const localDe = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
import {
  invalidarParceiro, nomeArquivoSeguro, passoAtivo, perfisInternos, podeRegistrarContato, usePerfis,
  useProximosPassos, useTiposAtividade,
} from "@/components/parceiros/dados";

// Tipo de atividade sugerido a partir do tipo de contato (nomes do cadastro tipos_atividade)
const ATIVIDADE_POR_TIPO: Record<string, string> = {
  ligacao: "Ligação",
  whatsapp: "Mensagem ou follow-up",
  email: "Mensagem ou follow-up",
  reuniao_presencial: "Reunião de apresentação",
  reuniao_online: "Reunião de apresentação",
  documento_enviado: "Documento enviado",
  evento: "Evento ou palestra",
};

const NENHUM = "__nenhum";
const ACEITOS = "image/*,application/pdf,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Data e hora local no formato do input datetime-local
function agoraLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

// Registro rápido de ponto de contato (história 2, FR-020 a FR-025). Meta: menos de 1 minuto no celular.
// Conversa que chegou sozinha (Read AI ou WhatsApp) para conferir: abre o diálogo já preenchido com a leitura da IA
export type ConversaPendente = {
  id: string; origem?: string; titulo: string | null; texto: string | null; parceiro_id: string | null; ocorrida_em: string | null;
  resultado: { leitura?: LeituraContato; etapa_atual?: string; erro?: string } | null;
};

export function RegistroContatoDialog({
  aberto, onOpenChange, parceiroIdInicial, conversa,
}: { aberto: boolean; onOpenChange: (v: boolean) => void; parceiroIdInicial: string | null; conversa?: ConversaPendente | null }) {
  const { perfil } = useAuth();
  const qc = useQueryClient();
  const { data: tipos = [] } = useTiposAtividade();
  const { data: perfis = [] } = usePerfis();

  const [parceiroId, setParceiroId] = useState<string | null>(null);
  const [tipo, setTipo] = useState("whatsapp");
  const [quando, setQuando] = useState(agoraLocal());
  const [participantes, setParticipantes] = useState("");
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<File[]>([]);
  const [atividade, setAtividade] = useState<string>(NENHUM);
  const [atividadeManual, setAtividadeManual] = useState(false);
  const [passo, setPasso] = useState({ descricao: "", data: "", responsavel_id: "" });
  const [salvando, setSalvando] = useState(false);
  const arquivoRef = useRef<HTMLInputElement>(null);
  // Leitura pela IA
  const [lendo, setLendo] = useState(false);
  const [nomeLido, setNomeLido] = useState<string | null>(null);
  const [ia, setIa] = useState<{ leitura: LeituraContato; id: string | null; etapaAtual: string } | null>(null);
  const [resumoIA, setResumoIA] = useState("");
  const [novas, setNovas] = useState<Set<number>>(new Set());
  const [concluir, setConcluir] = useState<Set<string>>(new Set());
  const [mudarEtapa, setMudarEtapa] = useState(true);

  const { data: passos } = useProximosPassos(parceiroId);

  // Cada abertura começa um registro novo
  useEffect(() => {
    if (!aberto) return;
    setParceiroId(parceiroIdInicial);
    setTipo("whatsapp");
    setQuando(agoraLocal());
    setParticipantes("");
    setTexto("");
    setAnexos([]);
    setAtividadeManual(false);
    setPasso({ descricao: "", data: "", responsavel_id: "" });
    setIa(null);
    setNomeLido(null);
    if (conversa) {
      setParceiroId(conversa.parceiro_id);
      setTexto(conversa.texto ?? "");
      if (conversa.ocorrida_em) setQuando(localDe(conversa.ocorrida_em));
      if (conversa.origem === "readai") setTipo("reuniao_online");
      const l = conversa.resultado?.leitura;
      if (l) aplicarLeitura(l, conversa.id, conversa.resultado?.etapa_atual ?? "");
    }
  }, [aberto, parceiroIdInicial, conversa]);

  function aplicarLeitura(l: LeituraContato, id: string | null, etapaAtual: string) {
    setTipo(l.tipo_contato);
    if (l.data_contato) setQuando(`${l.data_contato}T09:00`);
    if (l.participantes) setParticipantes(l.participantes);
    setPasso(l.proximo_passo
      ? { descricao: l.proximo_passo.descricao, data: l.proximo_passo.data ?? "", responsavel_id: l.proximo_passo.responsavel_id ?? "" }
      : { descricao: "", data: "", responsavel_id: "" });
    setIa({ leitura: l, id, etapaAtual });
    setResumoIA(l.resumo);
    setNovas(new Set(l.outras_tarefas.map((_, i) => i)));
    setConcluir(new Set(l.tarefas_concluidas.map((t) => t.tarefa_id)));
    setMudarEtapa(true);
  }

  async function ler(arquivo: File | null) {
    setLendo(true);
    setNomeLido(arquivo?.name ?? "texto colado");
    try {
      const { resposta, textoExtraido } = await lerContatoComIA(arquivo, arquivo ? "" : texto, parceiroId);
      if (!("leitura" in resposta)) {
        toast.message("Não deu para saber de qual empresa é esta conversa. Escolha a empresa e importe de novo.");
        return;
      }
      setParceiroId(resposta.parceiro_id);
      if (textoExtraido && !texto.trim()) setTexto(textoExtraido.slice(0, 200000));
      if (arquivo && !anexos.some((a) => a.name === arquivo.name && a.size === arquivo.size)) setAnexos((a) => [...a, arquivo]);
      aplicarLeitura(resposta.leitura, resposta.leitura_id, resposta.etapa_atual);
      toast.success(resposta.identificacao ? "Conversa lida. A empresa foi identificada pela IA: confira." : "Conversa lida. Confira antes de salvar.");
    } catch (e) {
      toastErro(e);
    } finally {
      setLendo(false);
    }
  }

  // Pré-seleciona o tipo de atividade pelo tipo de contato, até o usuário escolher outro
  useEffect(() => {
    if (atividadeManual) return;
    const nome = ATIVIDADE_POR_TIPO[tipo];
    setAtividade(tipos.find((t) => t.ativo && t.nome === nome)?.id ?? NENHUM);
  }, [tipo, tipos, atividadeManual]);

  async function salvar() {
    if (!parceiroId) {
      toast.error("Escolha o parceiro.");
      return;
    }
    if (!texto.trim() && !anexos.length) {
      toast.error("Escreva o que aconteceu ou anexe um arquivo.");
      return;
    }
    if (passo.descricao.trim() && !passo.data) {
      toast.error("Informe a data do próximo passo.");
      return;
    }
    setSalvando(true);
    try {
      // Anexos: enviados só na confirmação
      const enviados: { caminho: string; nome: string; tipo: string }[] = [];
      for (const a of anexos) {
        const caminho = `${parceiroId}/${crypto.randomUUID()}-${nomeArquivoSeguro(a.name)}`;
        const up = await supabase.storage.from("anexos").upload(caminho, a, { contentType: a.type || undefined });
        if (up.error) throw up.error;
        enviados.push({ caminho, nome: a.name, tipo: a.type });
      }
      if (ia) {
        const l = ia.leitura;
        const { data: r, error: erroIa } = await supabase.rpc("registrar_contato_lido" as any, {
          p_parceiro: parceiroId, p_tipo: tipo, p_data: (quando ? new Date(quando) : new Date()).toISOString(),
          p_participantes: participantes.trim() || null, p_texto: texto.trim() || null,
          p_resumo: { resumo: resumoIA.trim(), decisoes: l.decisoes, pendencias_wise: l.pendencias_wise, pendencias_parceiro: l.pendencias_parceiro, proximo_passo: l.proximo_passo, lido_pela_ia: true },
          p_anexos: enviados,
          p_passo: passo.descricao.trim() ? { descricao: passo.descricao.trim(), data: passo.data, responsavel_id: passo.responsavel_id || null } : null,
          p_tarefas: l.outras_tarefas.filter((_, i) => novas.has(i)),
          p_concluir: [...concluir],
          p_etapa: l.etapa_sugerida && mudarEtapa ? l.etapa_sugerida.codigo : null,
          // Conversa que veio da Read AI ou do WhatsApp: é ela que fica marcada como gravada (e a tarefa de conferir fecha)
          p_leitura: conversa?.id ?? ia.id,
        });
        if (erroIa) throw erroIa;
        const res = r as { tarefas_criadas: number; tarefas_concluidas: number; aviso: string | null };
        invalidarParceiro(qc, parceiroId);
        qc.invalidateQueries({ queryKey: ["tarefas"] }); qc.invalidateQueries({ queryKey: ["tarefas-lista"] });
        qc.invalidateQueries({ queryKey: ["painel"] });
        qc.invalidateQueries({ queryKey: ["conversas"] });
        toast.success(["Contato registrado", res.tarefas_criadas ? `${res.tarefas_criadas} tarefa(s) criada(s)` : null, res.tarefas_concluidas ? `${res.tarefas_concluidas} concluída(s)` : null].filter(Boolean).join(". ") + ".");
        if (res.aviso) toast.message(res.aviso);
        onOpenChange(false);
        return;
      }
      const { error } = await supabase.from("pontos_contato").insert({
        parceiro_id: parceiroId,
        tipo,
        data: (quando ? new Date(quando) : new Date()).toISOString(),
        participantes: participantes.trim() || null,
        texto: texto.trim() || null,
        resumo: null,
        tipo_atividade_id: atividade === NENHUM ? null : atividade,
        anexos: enviados,
        autor_id: perfil?.id,
      });
      if (error) throw error;
      if (passo.descricao.trim()) {
        const r = await supabase.from("proximos_passos").insert({
          parceiro_id: parceiroId, descricao: passo.descricao.trim(), data: passo.data, responsavel_id: passo.responsavel_id || null,
        });
        if (r.error) {
          toastErro(r.error);
          toast.message("O contato foi registrado, mas o próximo passo não. Registre-o na ficha.");
        }
      }
      if (conversa) await supabase.from("leituras_ia").update({ aplicada_em: new Date().toISOString(), parceiro_id: parceiroId }).eq("id", conversa.id);
      invalidarParceiro(qc, parceiroId);
      qc.invalidateQueries({ queryKey: ["painel"] });
      qc.invalidateQueries({ queryKey: ["conversas"] });
      toast.success("Contato registrado");
      onOpenChange(false);
    } catch (e) {
      toastErro(e);
    } finally {
      setSalvando(false);
    }
  }

  const pode = podeRegistrarContato(perfil?.papel);

  return (
    <Dialog open={aberto} onOpenChange={(v) => !salvando && onOpenChange(v)}>
      <DialogContent className="flex h-[100dvh] max-w-2xl flex-col gap-0 p-0 sm:h-auto sm:max-h-[92vh] sm:rounded-[14px]">
        <DialogHeader className="border-b border-white/10 px-4 py-4 text-left sm:px-6">
          <DialogTitle>{conversa ? "Conferir conversa" : "Registrar contato"}</DialogTitle>
          <DialogDescription>{conversa
            ? `${conversa.titulo ?? "Conversa"}. Confira o que a IA preencheu, ajuste e salve.${conversa.resultado?.leitura ? "" : " A IA ainda não leu: escolha a empresa e toque em Ler o texto colado."}`
            : "Importe a conversa e a IA preenche, ou escreva duas linhas: o que aconteceu e o próximo passo."}</DialogDescription>
        </DialogHeader>

        {!pode ? (
          <p className="p-6 text-sm text-muted-foreground">Seu papel não registra pontos de contato.</p>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              <ImportarArquivo lendo={lendo} nome={nomeLido} aoEscolher={(f) => ler(f)} aoLerTexto={() => ler(null)} podeLerTexto={!!texto.trim() && !ia} />

              <Campo rotulo="Empresa" obrigatorio dica="Ao importar, pode deixar em branco: a IA descobre.">
                <ParceiroBusca valor={parceiroId} onChange={setParceiroId} />
              </Campo>

              <div className="grid grid-cols-2 gap-3">
                <Campo rotulo="Tipo">
                  <Select value={tipo} onValueChange={setTipo}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{Object.entries(TIPOS_CONTATO).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                  </Select>
                </Campo>
                <Campo rotulo="Data e hora">
                  <Input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} />
                </Campo>
              </div>

              <Campo rotulo="Participantes">
                <Input value={participantes} onChange={(e) => setParticipantes(e.target.value)} placeholder="Ex.: João (diretor), Maria" />
              </Campo>

              <Campo rotulo="O que aconteceu" dica="Cole a conversa, o e-mail ou a transcrição já feita (Gemini, gravador do celular).">
                <Textarea rows={7} value={texto} onChange={(e) => setTexto(e.target.value)} className="min-h-[160px]" />
              </Campo>

              {ia && (
                <RevisaoLeitura leitura={ia.leitura} resumo={resumoIA} setResumo={setResumoIA} novas={novas} setNovas={setNovas}
                  concluir={concluir} setConcluir={setConcluir} mudarEtapa={mudarEtapa} setMudarEtapa={setMudarEtapa} etapaAtual={ia.etapaAtual}
                  nomePerfil={(id) => perfis.find((x) => x.id === id)?.nome ?? "sem responsável"} />
              )}

              {/* Anexos */}
              <div className="space-y-2">
                <input ref={arquivoRef} type="file" multiple accept={ACEITOS} className="hidden"
                  onChange={(e) => {
                    const novos = Array.from(e.target.files ?? []);
                    setAnexos((a) => [...a, ...novos]);
                    e.target.value = "";
                  }} />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => arquivoRef.current?.click()}>
                    <Paperclip /> Anexar print ou arquivo
                  </Button>
                </div>
                {anexos.length > 0 && (
                  <ul className="space-y-1.5">
                    {anexos.map((a, i) => (
                      <li key={`${a.name}-${i}`} className="flex items-center gap-2 rounded-[8px] border border-white/10 px-2 py-1.5 text-sm">
                        {a.type.startsWith("image/") ? <ImageIcon className="h-4 w-4 shrink-0" /> : <FileText className="h-4 w-4 shrink-0" />}
                        <span className="min-w-0 flex-1 truncate">{a.name}</span>
                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="Remover anexo"
                          onClick={() => setAnexos((l) => l.filter((_, j) => j !== i))}>
                          <Trash2 />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                {anexos.length === 0 && <p className="text-xs text-muted-foreground">Imagens, PDF ou documento de texto.</p>}
              </div>

              {/* Próximo passo: substitui o atual do parceiro */}
              <div className="space-y-3 rounded-[10px] border border-white/10 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Próximo passo</p>
                  {passo.descricao && (
                    <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setPasso({ descricao: "", data: "", responsavel_id: "" })}>
                      Limpar
                    </Button>
                  )}
                </div>
                <Input value={passo.descricao} onChange={(e) => setPasso((x) => ({ ...x, descricao: e.target.value }))} placeholder="Opcional. Ex.: enviar a minuta" />
                {passo.descricao.trim() && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Campo rotulo="Data" obrigatorio>
                      <Input type="date" value={passo.data} onChange={(e) => setPasso((x) => ({ ...x, data: e.target.value }))} />
                    </Campo>
                    <Campo rotulo="Responsável">
                      <Select value={passo.responsavel_id || NENHUM} onValueChange={(v) => setPasso((x) => ({ ...x, responsavel_id: v === NENHUM ? "" : v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NENHUM}>Responsável do parceiro</SelectItem>
                          {perfisInternos(perfis).map((x) => <SelectItem key={x.id} value={x.id}>{x.nome}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </Campo>
                  </div>
                )}
                {passoAtivo(passos) && passo.descricao.trim() && (
                  <p className="text-xs text-muted-foreground">Substitui o próximo passo atual: {passoAtivo(passos)!.descricao}</p>
                )}
              </div>
            </div>

            <div className="flex gap-2 border-t border-white/10 px-4 py-3 sm:justify-end sm:px-6">
              <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)} disabled={salvando}>Cancelar</Button>
              <Button className="flex-1 sm:flex-none" onClick={salvar} disabled={salvando}>
                {salvando ? <Loader2 className="animate-spin" /> : null} Salvar
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
