import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Check, Copy, Loader2, MessageCircle, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { hojeISO, semTravessao } from "@/lib/formato";
import { toastErro } from "@/lib/erros";
import { cn } from "@/lib/utils";
import {
  NOME_SITUACAO, ehAgendamento, opcoesAndamento, tituloPedido, useContatoCliente, useRegistrarAndamento,
  type Andamento, type MarcoAndamento, type ParticipanteRfp, type PedidoRfp, logoParticipante,
} from "./funil";
import {
  diasSemNoticia, encerrado, mensagemParaCliente, precisaPerguntar, rotuloSituacao, textoSemNoticia, trilhaDe,
  type EstadoMarco, type MarcosFornecedor,
} from "./trilha";

// Trilha de um fornecedor (09/12/2026): os marcos do processo de venda dele lado a lado, cada um com a própria data. Feito em menta cheio,
// marcado (data futura ou finalista) com anel menta, pendente em cinza. A decisão mostra o resultado.
const ESTILO_PONTO: Record<EstadoMarco, string> = {
  feito: "border-primary bg-primary text-primary-foreground",
  positivo: "border-primary bg-primary text-primary-foreground",
  marcado: "border-primary bg-background text-primary",
  pendente: "border-border bg-muted text-muted-foreground",
  negativo: "border-muted-foreground/60 bg-muted-foreground/60 text-background",
};

export function TrilhaMarcos({ p, nome, className }: { p: MarcosFornecedor; nome: string; className?: string }) {
  const marcos = trilhaDe(p);
  return (
    <ol className={cn("grid auto-cols-fr grid-flow-col", className)} aria-label={`Trilha de ${nome}`} lang="pt-BR">
      {marcos.map((m, i) => (
        <li key={m.chave} className="relative flex min-w-0 flex-col items-center text-center">
          {i > 0 && <span className="absolute right-1/2 top-3 h-px w-full -translate-y-1/2 bg-border" aria-hidden />}
          <span className={cn("relative z-[1] flex size-6 items-center justify-center rounded-full border-2", ESTILO_PONTO[m.estado])} aria-hidden>
            {m.estado === "feito" || m.estado === "positivo" ? <Check className="size-3.5" strokeWidth={3} />
              : m.estado === "negativo" ? <X className="size-3.5" strokeWidth={3} />
              : m.estado === "marcado" ? <CalendarClock className="size-3" strokeWidth={2.5} /> : null}
          </span>
          <span className="mt-1.5 w-full text-[0.6875rem] font-medium leading-tight [hyphens:auto]">{m.nome}</span>
          <span className={cn("w-full text-[0.6875rem] leading-tight tabular-nums", m.estado === "pendente" ? "text-muted-foreground" : "text-muted-foreground")}>
            {m.estado === "pendente" ? "A fazer" : m.data ? marcoCurto(m.data, m.estado) : ""}
          </span>
          <span className="sr-only">{m.detalhe}</span>
        </li>
      ))}
    </ol>
  );
}
function marcoCurto(d: string, estado: EstadoMarco) {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d + "T12:00:00" : d;
  const dt = new Date(iso);
  const dia = `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}`;
  return estado === "marcado" && !/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${dia} ${String(dt.getHours()).padStart(2, "0")}h${dt.getMinutes() ? String(dt.getMinutes()).padStart(2, "0") : ""}` : dia;
}

// Pontos da trilha em miniatura, para o cartão do quadro
export function TrilhaMini({ p, nome }: { p: MarcosFornecedor; nome: string }) {
  const marcos = trilhaDe(p);
  return (
    <span className="flex shrink-0 items-center gap-1" role="img"
      aria-label={`Trilha de ${nome}: ${marcos.map((m) => `${m.nome}, ${m.detalhe}`).join("; ")}`}>
      {marcos.map((m) => <span key={m.chave} className={cn("size-2 rounded-full border", ESTILO_PONTO[m.estado])} />)}
    </span>
  );
}

// Última notícia: em alerta quando passa de 7 dias sem saber nada de um fornecedor que ainda não teve decisão
export function UltimaNoticia({ p, className }: { p: Pick<ParticipanteRfp, "situacao" | "noticia_em">; className?: string }) {
  if (encerrado(p)) return null;
  const dias = diasSemNoticia(p.noticia_em);
  const alerta = precisaPerguntar(p);
  return <span className={cn("text-xs", alerta ? "font-medium text-warning" : "text-muted-foreground", className)}>{textoSemNoticia(dias)}</span>;
}

export const situacaoDoFornecedor = (p: MarcosFornecedor) => rotuloSituacao(p);

// ---------------------------------------------------------------------------------------------------------------
// Perguntar ao cliente: a mensagem pronta com uma pergunta por fornecedor que ainda não teve decisão
// ---------------------------------------------------------------------------------------------------------------
export function PerguntarAoCliente({ p, aberto, onOpenChange, aoRegistrar }: {
  p: PedidoRfp; aberto: boolean; onOpenChange: (v: boolean) => void; aoRegistrar: () => void;
}) {
  const { cuidaDaRotina } = useAuth();
  const contato = useContatoCliente(p.cliente_parceiro_id);
  const [texto, setTexto] = useState("");
  const pronto = !p.cliente_parceiro_id || !contato.isLoading;
  useEffect(() => {
    if (aberto && pronto) setTexto(mensagemParaCliente(tituloPedido(p), contato.data?.nome ?? null, p.participantes));
  }, [aberto, pronto, contato.data?.nome, p]);
  const ativos = p.participantes.filter((x) => !encerrado(x));
  async function copiar() {
    try { await navigator.clipboard.writeText(texto); toast.success("Mensagem copiada."); }
    catch { toast.error("Não deu para copiar. Selecione o texto e copie à mão."); }
  }
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Perguntar ao cliente</DialogTitle>
          <DialogDescription>
            Uma pergunta para cada fornecedor que ainda não teve decisão, pelo próximo passo que falta. Ajuste o texto se quiser.
          </DialogDescription>
        </DialogHeader>
        {!ativos.length ? (
          <p className="text-sm text-muted-foreground">Todos os fornecedores já tiveram decisão. Não há o que perguntar sobre eles.</p>
        ) : !pronto ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Buscando o contato do cliente...</p>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="pc-texto">Mensagem{contato.data?.nome ? ` para ${contato.data.nome}` : ""}</Label>
            <Textarea id="pc-texto" value={texto} onChange={(e) => setTexto(e.target.value)} rows={11} className="text-sm" />
            {contato.error && <p className="text-xs text-muted-foreground">Não achei o contato do cliente. A mensagem saiu sem o nome.</p>}
          </div>
        )}
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-between sm:gap-2">
          <Button variant="ghost" onClick={() => { onOpenChange(false); aoRegistrar(); }}>Registrar a resposta</Button>
          {ativos.length > 0 && pronto && (
            <div className="flex flex-wrap gap-2">
              {cuidaDaRotina && contato.data?.grupoJid && (
                <Button variant="outline" asChild><Link to={`/app/mensagens?g=${encodeURIComponent(contato.data.grupoJid)}`} target="_blank" rel="noopener"><Users /> Abrir o grupo</Link></Button>
              )}
              {contato.data?.numero && (
                <Button variant="outline" asChild>
                  <a href={`https://wa.me/${contato.data.numero}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a>
                </Button>
              )}
              <Button onClick={copiar}><Copy /> Copiar</Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Registrar o que o cliente contou: uma linha por fornecedor, cada um com o que aconteceu e quando
// ---------------------------------------------------------------------------------------------------------------
type Linha = { marco: MarcoAndamento | "nada"; data: string; quando: string; valor: string; texto: string };
const amanha14h = () => { const d = new Date(Date.now() + 86_400_000); d.setHours(14, 0, 0, 0); return paraLocal(d); };
const paraLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function RegistrarAndamento({ p, alvo, onClose }: { p: PedidoRfp; alvo: ParticipanteRfp[] | null; onClose: () => void }) {
  const registrar = useRegistrarAndamento();
  const [linhas, setLinhas] = useState<Record<string, Linha>>({});
  const [visivel, setVisivel] = useState(true);
  const varios = (alvo?.length ?? 0) > 1;
  useEffect(() => {
    if (!alvo) return;
    setVisivel(true);
    setLinhas(Object.fromEntries(alvo.map((x) => [x.id, { marco: varios ? "nada" : "reuniao", data: hojeISO(), quando: amanha14h(), valor: x.proposta_valor ?? "", texto: "" } as Linha])));
  }, [alvo, varios]);
  const lista = useMemo(() => (alvo ?? []).filter((x) => linhas[x.id] && linhas[x.id].marco !== "nada"), [alvo, linhas]);
  if (!alvo) return null;
  const hoje = hojeISO();
  const muda = (id: string, campo: keyof Linha, v: string) => setLinhas((l) => ({ ...l, [id]: { ...l[id], [campo]: v } }));
  const problema = (id: string): string | null => {
    const l = linhas[id];
    if (!l || l.marco === "nada") return null;
    if (ehAgendamento(l.marco)) return !l.quando || new Date(l.quando).getTime() <= Date.now() ? "Escolha uma data e hora futuras." : null;
    if (!l.data || l.data > hoje) return "A data não pode estar no futuro.";
    if (l.marco === "noticia" && !l.texto.trim()) return "Escreva o que o cliente contou.";
    return null;
  };
  const valido = lista.length > 0 && lista.every((x) => !problema(x.id));

  function gravar() {
    const envio: Andamento[] = lista.map((x) => {
      const l = linhas[x.id];
      return {
        participante: x.id, marco: l.marco as MarcoAndamento, visivel,
        data: ehAgendamento(l.marco) ? new Date(l.quando).toISOString() : new Date(`${l.data}T12:00:00-03:00`).toISOString(),
        texto: semTravessao(l.texto.trim()) || null,
        valor: l.marco === "proposta" ? semTravessao(l.valor.trim()) || null : null,
      };
    });
    registrar.mutate(envio, {
      onSuccess: () => { toast.success(envio.length === 1 ? "Andamento registrado." : `Andamento de ${envio.length} fornecedores registrado.`); onClose(); },
      onError: toastErro,
    });
  }

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{varios ? "Registrar o que o cliente contou" : `Andamento de ${alvo[0]?.nome}`}</DialogTitle>
          <DialogDescription>
            {varios ? "Marque só os fornecedores sobre os quais houve novidade. A data é quando aconteceu, mesmo que você tenha sabido depois."
              : "A data é quando aconteceu, mesmo que você tenha sabido depois."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {alvo.map((x) => {
            const l = linhas[x.id];
            if (!l) return null;
            const erro = problema(x.id);
            return (
              <fieldset key={x.id} className={cn("space-y-3", varios && "rounded-[12px] border p-3")}>
                {varios && (
                  <legend className="sr-only">{x.nome}</legend>
                )}
                {varios && (
                  <div className="flex items-center gap-2.5" aria-hidden>
                    <AvatarEmpresa nome={x.nome} caminho={logoParticipante(x)} tamanho="xs" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{x.nome}</span>
                      <span className="block text-xs text-muted-foreground">{situacaoDoFornecedor(x)} · <UltimaNoticia p={x} className="text-xs" /></span>
                    </span>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor={`an-m-${x.id}`}>O que aconteceu{varios ? ` com ${x.nome}` : ""}</Label>
                  <Select value={l.marco} onValueChange={(v) => muda(x.id, "marco", v)}>
                    <SelectTrigger id={`an-m-${x.id}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {varios && <SelectItem value="nada">Nada de novo</SelectItem>}
                      {opcoesAndamento(x.processo).map((o) => <SelectItem key={o.valor} value={o.valor}>{o.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {l.marco !== "nada" && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {ehAgendamento(l.marco) ? (
                        <div className="space-y-1.5">
                          <Label htmlFor={`an-q-${x.id}`}>Marcada para</Label>
                          <Input id={`an-q-${x.id}`} type="datetime-local" value={l.quando} min={paraLocal(new Date())} onChange={(e) => muda(x.id, "quando", e.target.value)} />
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <Label htmlFor={`an-d-${x.id}`}>Quando aconteceu</Label>
                          <Input id={`an-d-${x.id}`} type="date" value={l.data} max={hoje} onChange={(e) => muda(x.id, "data", e.target.value)} />
                        </div>
                      )}
                      {l.marco === "proposta" && (
                        <div className="space-y-1.5">
                          <Label htmlFor={`an-v-${x.id}`}>Valor da proposta</Label>
                          <Input id={`an-v-${x.id}`} value={l.valor} onChange={(e) => muda(x.id, "valor", e.target.value)} placeholder="Ex.: R$ 497 por mês" maxLength={300} />
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`an-t-${x.id}`}>O que o cliente contou{l.marco === "noticia" ? "" : " (opcional)"}</Label>
                      <Textarea id={`an-t-${x.id}`} value={l.texto} onChange={(e) => muda(x.id, "texto", e.target.value)} rows={2} maxLength={4000} />
                    </div>
                    {erro && <p role="alert" className="text-xs text-destructive">{erro}</p>}
                  </>
                )}
              </fieldset>
            );
          })}
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={visivel} onCheckedChange={(v) => setVisivel(!!v)} /> O cliente vê estes registros no portal
          </label>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valido || registrar.isPending} onClick={gravar}>
            {registrar.isPending && <Loader2 className="animate-spin" />} Registrar{varios && lista.length ? ` (${lista.length})` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
