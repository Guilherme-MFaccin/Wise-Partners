import { useId, useRef, useState } from "react";
import { AlertCircle, Check, FileText, Loader2, Paperclip, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Pilula } from "@/components/comum/Selos";
import { data as dataCurta, semTravessao } from "@/lib/formato";
import { toastErro } from "@/lib/erros";
import { cn } from "@/lib/utils";
import {
  LIMITE_ARQUIVO, ROTULO_STATUS, agrupar, linkArquivo, tamanhoArquivo, useEnviarDado, useNaoTenho,
  type ArquivoPedido, type DadoPedido, type StatusPedido,
} from "./dados";

// Lista de dados pedidos, do lado da empresa (13/12/2026). Cada item abre um formulário curto: escrever, anexar arquivos
// ou dizer que não tem (com o motivo). Item conferido pela Wise fica só para leitura.

const TOM: Record<StatusPedido, "neutro" | "alerta" | "menta" | "info"> = {
  pendente: "neutro", enviado: "info", recebido: "menta", ajustar: "alerta", nao_tem: "neutro",
};

/** Abre o arquivo num link temporário. A aba abre antes da espera para o navegador não bloquear. */
export async function abrirArquivoDado(a: ArquivoPedido) {
  const aba = window.open("about:blank", "_blank");
  try {
    const url = await linkArquivo(a.caminho);
    if (aba) aba.location.href = url; else window.location.href = url;
  } catch (e) {
    aba?.close();
    toastErro(e);
  }
}

export function ArquivosDoItem({ arquivos, aoTirar }: { arquivos: ArquivoPedido[]; aoTirar?: (a: ArquivoPedido) => void }) {
  if (!arquivos.length) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Arquivos">
      {arquivos.map((a) => (
        <li key={a.caminho} className="flex min-w-0 max-w-full items-center gap-1 rounded-full border border-border bg-background py-1 pl-2.5 pr-1 text-xs">
          <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <button type="button" onClick={() => abrirArquivoDado(a)} className="min-w-0 truncate font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
            {a.nome}<span className="sr-only"> (abre em outra aba)</span>
          </button>
          {a.tamanho ? <span className="shrink-0 text-muted-foreground tabular-nums">{tamanhoArquivo(a.tamanho)}</span> : null}
          {aoTirar ? (
            <button type="button" onClick={() => aoTirar(a)} aria-label={`Tirar ${a.nome}`}
              className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <X className="size-3.5" aria-hidden />
            </button>
          ) : <span className="w-1.5" aria-hidden />}
        </li>
      ))}
    </ul>
  );
}

export function SeloStatusDado({ status }: { status: StatusPedido }) {
  return <Pilula tom={TOM[status]} className="shrink-0">{ROTULO_STATUS[status]}</Pilula>;
}

function FormularioItem({ item, aoFechar }: { item: DadoPedido; aoFechar: () => void }) {
  const id = useId();
  const enviar = useEnviarDado();
  const naoTenho = useNaoTenho();
  const [resposta, setResposta] = useState(item.status === "nao_tem" ? "" : item.resposta ?? "");
  const [manter, setManter] = useState<ArquivoPedido[]>(item.arquivos ?? []);
  const [novos, setNovos] = useState<File[]>([]);
  const [modoNaoTem, setModoNaoTem] = useState(item.status === "nao_tem");
  const [motivo, setMotivo] = useState(item.status === "nao_tem" ? item.resposta ?? "" : "");
  const entrada = useRef<HTMLInputElement>(null);
  const ocupado = enviar.isPending || naoTenho.isPending;
  const vazio = !resposta.trim() && !manter.length && !novos.length;

  const escolher = (lista: FileList | null) => {
    if (!lista) return;
    const arr = Array.from(lista);
    const grandes = arr.filter((f) => f.size > LIMITE_ARQUIVO);
    if (grandes.length) toast.error(`${grandes.map((f) => f.name).join(", ")} passa de 50 MB. Mande pelo grupo ou divida o arquivo.`);
    const cabem = arr.filter((f) => f.size <= LIMITE_ARQUIVO).slice(0, Math.max(0, 20 - manter.length - novos.length));
    setNovos((n) => [...n, ...cabem]);
    if (entrada.current) entrada.current.value = "";
  };

  if (modoNaoTem) {
    return (
      <form className="space-y-3 rounded-[10px] bg-muted/50 p-3" onSubmit={(e) => {
        e.preventDefault();
        naoTenho.mutate({ id: item.id, motivo }, { onSuccess: () => { toast.success("Anotado. A Wise vai ver outro caminho."); aoFechar(); } });
      }}>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-motivo`}>Por que a empresa não tem este dado?</Label>
          <Textarea id={`${id}-motivo`} rows={2} maxLength={2000} value={motivo} autoFocus
            placeholder="Por exemplo: não registramos por vendedor, só o total do mês"
            onChange={(e) => setMotivo(semTravessao(e.target.value))} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!motivo.trim() || ocupado}>{naoTenho.isPending && <Loader2 className="animate-spin" aria-hidden />}Confirmar</Button>
          <Button type="button" variant="ghost" onClick={() => setModoNaoTem(false)} disabled={ocupado}>Voltar</Button>
        </div>
      </form>
    );
  }

  return (
    <form className="space-y-3 rounded-[10px] bg-muted/50 p-3" onSubmit={(e) => {
      e.preventDefault();
      enviar.mutate({ item, resposta, novos, manter }, { onSuccess: () => { toast.success("Enviado. A Wise foi avisada."); aoFechar(); } });
    }}>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-resposta`}>Resposta ou observação</Label>
        <Textarea id={`${id}-resposta`} rows={3} maxLength={10000} value={resposta}
          placeholder="Escreva a resposta, ou explique o que vai nos arquivos (período, de onde saiu)"
          onChange={(e) => setResposta(semTravessao(e.target.value))} />
      </div>
      <div className="space-y-2">
        <ArquivosDoItem arquivos={manter} aoTirar={(a) => setManter((m) => m.filter((x) => x.caminho !== a.caminho))} />
        {novos.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Arquivos a enviar">
            {novos.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex min-w-0 max-w-full items-center gap-1 rounded-full border border-dashed border-border py-1 pl-2.5 pr-1 text-xs">
                <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 truncate">{f.name}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">{tamanhoArquivo(f.size)}</span>
                <button type="button" onClick={() => setNovos((n) => n.filter((_, j) => j !== i))} aria-label={`Tirar ${f.name}`}
                  className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input ref={entrada} id={`${id}-arquivos`} type="file" multiple className="sr-only" onChange={(e) => escolher(e.target.files)} />
        <Button type="button" variant="outline" size="sm" onClick={() => entrada.current?.click()} disabled={ocupado || manter.length + novos.length >= 20}>
          <Paperclip aria-hidden />Anexar arquivos
        </Button>
        <p className="text-xs text-muted-foreground">Planilhas, PDFs, prints ou exportações do sistema. Até 50 MB por arquivo.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={vazio || ocupado}>{enviar.isPending && <Loader2 className="animate-spin" aria-hidden />}{enviar.isPending ? "Enviando" : "Enviar"}</Button>
        <Button type="button" variant="ghost" onClick={aoFechar} disabled={ocupado}>Cancelar</Button>
        <button type="button" onClick={() => setModoNaoTem(true)} disabled={ocupado}
          className="ml-auto text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
          A empresa não tem este dado
        </button>
      </div>
    </form>
  );
}

function ItemCliente({ item }: { item: DadoPedido }) {
  const [aberto, setAberto] = useState(false);
  const podeResponder = item.status !== "recebido";
  const respondido = item.status === "enviado" || item.status === "nao_tem";
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium leading-snug">{item.titulo}</p>
          {item.ajuda && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.ajuda}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {item.essencial && item.status === "pendente" && <Pilula tom="alerta">Essencial</Pilula>}
          <SeloStatusDado status={item.status} />
        </div>
      </div>

      {item.status === "ajustar" && item.comentario_wise && (
        <p className="mt-2 flex items-start gap-2 rounded-[10px] bg-warning/10 p-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span className="min-w-0"><span className="font-medium">A Wise pediu: </span>{item.comentario_wise}</span>
        </p>
      )}

      {!aberto && (respondido || item.status === "recebido" || (item.status === "ajustar" && (item.resposta || item.arquivos.length > 0))) && (
        <div className="mt-2 space-y-2">
          {item.resposta && <p className="whitespace-pre-line text-sm text-muted-foreground">{item.status === "nao_tem" ? `Não tem: ${item.resposta}` : item.resposta}</p>}
          <ArquivosDoItem arquivos={item.arquivos} />
          {item.enviado_em && <p className="text-xs text-muted-foreground">Enviado em {dataCurta(item.enviado_em)}{item.status === "recebido" && item.conferido_em ? `, conferido em ${dataCurta(item.conferido_em)}` : ""}</p>}
        </div>
      )}

      {aberto ? (
        <div className="mt-3"><FormularioItem item={item} aoFechar={() => setAberto(false)} /></div>
      ) : podeResponder && (
        <div className="mt-3">
          <Button type="button" size="sm" variant={respondido ? "ghost" : item.status === "ajustar" ? "default" : "outline"} onClick={() => setAberto(true)}>
            {respondido ? <><Pencil aria-hidden />Mudar o que mandei</> : item.status === "ajustar" ? "Ajustar" : "Responder"}
          </Button>
        </div>
      )}
      {item.status === "recebido" && (
        <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary"><Check className="size-3.5" aria-hidden />A Wise conferiu e está tudo certo</p>
      )}
    </li>
  );
}

export function ListaDadosCliente({ itens }: { itens: DadoPedido[] }) {
  const grupos = agrupar(itens);
  return (
    <div className="space-y-5">
      {grupos.map((g) => {
        const faltam = g.itens.filter((i) => i.status === "pendente" || i.status === "ajustar").length;
        return (
          <section key={g.nome ?? "sem-grupo"} aria-label={g.nome ?? "Dados pedidos"} className="sombra-cartao rounded-[14px] border border-border bg-card p-4 sm:p-5">
            {(g.nome || grupos.length > 1) && (
              <div className="mb-4 flex items-baseline justify-between gap-3">
                <h3 className="font-semibold">{g.nome ?? "Outros"}</h3>
                <span className={cn("text-xs tabular-nums", faltam ? "text-muted-foreground" : "text-primary")}>
                  {faltam ? `${faltam} ${faltam === 1 ? "falta" : "faltam"}` : "Tudo enviado"}
                </span>
              </div>
            )}
            <ul className="divide-y divide-border">
              {g.itens.map((i) => <ItemCliente key={i.id} item={i} />)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
