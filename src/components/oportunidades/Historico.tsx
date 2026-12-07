import { useEffect, useState } from "react";
import {
  ArrowRightLeft, CheckCircle2, FileText, Loader2, Mail, MessageCircle, NotebookPen, Paperclip, Phone, Plus, Users, Video,
} from "lucide-react";
import { toast } from "sonner";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { abrirArquivo } from "@/components/parceiros/dados";
import { dataHora } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { TIPOS_HISTORICO, TIPOS_REGISTRAVEIS, useHistorico, useRegistrarHistorico, type RegistroHistorico } from "./dados";

// Histórico da oportunidade: reuniões, contatos, notas e documentos registrados pela equipe, com anexos; as tarefas
// concluídas e as mudanças de etapa entram sozinhas.
const ICONE: Record<string, LucideIcon> = {
  reuniao_presencial: Users, reuniao_online: Video, ligacao: Phone, whatsapp: MessageCircle, email: Mail, nota: NotebookPen,
  documento: FileText, tarefa: CheckCircle2, etapa: ArrowRightLeft,
};
const AUTOMATICOS = ["tarefa", "etapa"];

export function HistoricoOportunidade({ id, podeEditar }: { id: string; podeEditar: boolean }) {
  const consulta = useHistorico(id);
  const [registrando, setRegistrando] = useState(false);
  const [verAutomaticos, setVerAutomaticos] = useState(true);
  const todos = consulta.data ?? [];
  const lista = verAutomaticos ? todos : todos.filter((r) => !AUTOMATICOS.includes(r.tipo));
  return (
    <section className={cn(CLASSE_CARD, "p-4 sm:p-5")} aria-labelledby="historico-titulo">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="historico-titulo" className="text-[1.0625rem] font-semibold">Histórico</h2>
          <p className="text-sm text-muted-foreground">Cada conversa, reunião e documento da venda, do mais recente ao mais antigo.</p>
        </div>
        <div className="flex gap-2">
          {todos.some((r) => AUTOMATICOS.includes(r.tipo)) && (
            <Button variant="ghost" size="sm" onClick={() => setVerAutomaticos((v) => !v)} aria-pressed={!verAutomaticos}>
              {verAutomaticos ? "Só contatos" : "Mostrar tudo"}
            </Button>
          )}
          {podeEditar && <Button size="sm" onClick={() => setRegistrando(true)}><Plus /> Registrar</Button>}
        </div>
      </header>
      {consulta.isLoading ? <Carregando texto="Carregando o histórico" />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : !lista.length ? (
          <p className="rounded-[10px] border border-dashed p-4 text-sm text-muted-foreground">
            Nada registrado ainda. Registre cada contato com o cliente: assim qualquer pessoa da Wise sabe o que já foi dito.
          </p>
        ) : (
          <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-border">
            {lista.map((r) => <Item key={r.id} r={r} />)}
          </ol>
        )}
      {podeEditar && <RegistrarDialog id={id} aberto={registrando} onOpenChange={setRegistrando} />}
    </section>
  );
}

function Item({ r }: { r: RegistroHistorico }) {
  const [aberto, setAberto] = useState(false);
  const Icone = ICONE[r.tipo] ?? NotebookPen;
  const auto = AUTOMATICOS.includes(r.tipo);
  const longo = (r.resumo?.length ?? 0) > 420;
  return (
    <li className="relative flex gap-3">
      <span className={cn("relative z-[1] grid size-8 shrink-0 place-items-center rounded-full border bg-card", auto ? "text-muted-foreground" : "text-primary")}>
        <Icone className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="text-xs text-muted-foreground">
          {TIPOS_HISTORICO[r.tipo] ?? r.tipo} · {dataHora(r.data)}{r.autor?.nome && !auto ? ` · ${r.autor.nome}` : ""}
        </p>
        <h3 className={cn("mt-0.5 leading-snug", auto ? "text-sm" : "font-semibold")}>{r.titulo}</h3>
        {!!r.participantes?.length && <p className="mt-0.5 text-xs text-muted-foreground">Com {r.participantes.join(", ")}</p>}
        {r.resumo && (
          <div className="mt-1.5">
            <p className={cn("whitespace-pre-line text-sm leading-relaxed text-muted-foreground", longo && !aberto && "line-clamp-5")}>{r.resumo}</p>
            {longo && (
              <button type="button" onClick={() => setAberto((v) => !v)} className="mt-1 text-sm font-medium text-primary hover:underline">
                {aberto ? "Mostrar menos" : "Ler tudo"}
              </button>
            )}
          </div>
        )}
        {!!r.anexos?.length && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {r.anexos.map((a) => (
              <li key={a.caminho}>
                <Button variant="outline" size="sm" className="h-8 max-w-[18rem]" onClick={() => abrirArquivo("documentos", a.caminho)}>
                  <Paperclip /><span className="truncate">{a.nome}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

const agoraLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
function RegistrarDialog({ id, aberto, onOpenChange }: { id: string; aberto: boolean; onOpenChange: (v: boolean) => void }) {
  const registrar = useRegistrarHistorico(id);
  const [tipo, setTipo] = useState<string>("whatsapp");
  const [quando, setQuando] = useState(agoraLocal);
  const [titulo, setTitulo] = useState("");
  const [resumo, setResumo] = useState("");
  const [participantes, setParticipantes] = useState("");
  const [arquivos, setArquivos] = useState<File[]>([]);
  useEffect(() => { if (aberto) { setTipo("whatsapp"); setQuando(agoraLocal()); setTitulo(""); setResumo(""); setParticipantes(""); setArquivos([]); } }, [aberto]);
  const temTravessao = /[–—]/.test(titulo + resumo);
  const grande = arquivos.some((f) => f.size > 20 * 1024 * 1024);
  const valido = titulo.trim().length > 0 && !!quando && !temTravessao && !grande;
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar no histórico</DialogTitle>
          <DialogDescription>Um contato, uma reunião, uma nota ou um documento da venda.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="h-tipo">Tipo</Label>
              <Select value={tipo} onValueChange={setTipo}>
                <SelectTrigger id="h-tipo"><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS_REGISTRAVEIS.map((t) => <SelectItem key={t} value={t}>{TIPOS_HISTORICO[t]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-quando">Quando</Label>
              <Input id="h-quando" type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="h-titulo">Título</Label>
            <Input id="h-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={200} placeholder="Ex.: Reunião de diagnóstico presencial" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="h-resumo">O que aconteceu</Label>
            <Textarea id="h-resumo" value={resumo} onChange={(e) => setResumo(e.target.value)} rows={5} maxLength={20000} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="h-part">Participantes</Label>
            <Input id="h-part" value={participantes} onChange={(e) => setParticipantes(e.target.value)} placeholder="Separados por vírgula" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="h-arq">Anexos</Label>
            <Input id="h-arq" type="file" multiple onChange={(e) => setArquivos(Array.from(e.target.files ?? []))} />
            {grande && <p role="alert" className="text-xs text-destructive">Cada arquivo pode ter até 20 MB.</p>}
          </div>
          {temTravessao && <p role="alert" className="text-sm text-destructive">Troque o travessão por vírgula, dois pontos ou ponto.</p>}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!valido || registrar.isPending}
            onClick={() => registrar.mutate({
              tipo, data: new Date(quando).toISOString(), titulo, resumo: resumo || null,
              participantes: participantes.split(",").map((p) => p.trim()).filter(Boolean), arquivos,
            }, { onSuccess: () => { toast.success("Registrado no histórico."); onOpenChange(false); } })}>
            {registrar.isPending && <Loader2 className="animate-spin" />} Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
