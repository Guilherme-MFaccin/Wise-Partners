import { useId, useRef, useState } from "react";
import { Check, ChevronDown, FileText, Loader2, Paperclip, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Pilula } from "@/components/comum/Selos";
import { data as dataCurta, semTravessao } from "@/lib/formato";
import { toastErro } from "@/lib/erros";
import { cn } from "@/lib/utils";
import {
  LIMITE_ARQUIVO, ROTULO_STATUS, linkArquivo, tamanhoArquivo, useEnviarDado, useNaoTenho,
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

// 26/12/2026: sem etiquetas. O que falta vem primeiro, na ordem de importância, com um botão só; o que já foi mandado fica recolhido,
// com uma frase dizendo em que pé está.
const precisaDeResposta = (i: DadoPedido) => i.status === "pendente" || i.status === "ajustar";

function ItemFalta({ item, numero }: { item: DadoPedido; numero: number }) {
  const [aberto, setAberto] = useState(false);
  const ajustar = item.status === "ajustar";
  return (
    <li className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
        <span className="hidden w-6 shrink-0 font-display text-xl font-bold leading-tight tabular-nums text-menta-400 sm:block" aria-hidden>{numero}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold leading-snug">{item.titulo}</h3>
          {item.ajuda && <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">{item.ajuda}</p>}
          {ajustar && item.comentario_wise && <p className="mt-2 max-w-[62ch] text-sm leading-relaxed"><span className="font-semibold">A Wise pediu: </span>{item.comentario_wise}</p>}
        </div>
        {!aberto && <Button type="button" variant="outline" className="h-11 shrink-0 self-start rounded-full px-5" onClick={() => setAberto(true)} aria-label={`${ajustar ? "Ajustar" : "Responder"}: ${item.titulo}`}>{ajustar ? "Ajustar" : "Responder"}</Button>}
      </div>
      {aberto && <div className="mt-4 sm:pl-11"><FormularioItem item={item} aoFechar={() => setAberto(false)} /></div>}
    </li>
  );
}

function situacao(i: DadoPedido) {
  if (i.status === "recebido") return i.conferido_em ? `Conferido pela Wise em ${dataCurta(i.conferido_em)}` : "Conferido pela Wise";
  if (i.status === "nao_tem") return "A empresa não tem este dado";
  return i.enviado_em ? `Mandado em ${dataCurta(i.enviado_em)}, a Wise vai conferir` : "Mandado, a Wise vai conferir";
}

function ItemMandado({ item }: { item: DadoPedido }) {
  const [mudar, setMudar] = useState(false);
  return (
    <li>
      <details className="group">
        <summary className="flex min-h-[3.75rem] cursor-pointer list-none items-center gap-4 px-5 py-3 transition-colors duration-100 hover:bg-muted/50 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6 [&::-webkit-details-marker]:hidden">
          <Check className={cn("size-5 shrink-0", item.status === "recebido" ? "text-menta-400" : "text-muted-foreground")} strokeWidth={2.5} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-medium leading-snug">{item.titulo}</span>
            <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">{situacao(item)}</span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <div className="space-y-3 px-5 pb-5 sm:pl-[3.75rem] sm:pr-6">
          {item.resposta ? <p className="max-w-[68ch] whitespace-pre-line text-sm leading-relaxed">{item.resposta}</p> : !item.arquivos.length && <p className="text-sm text-muted-foreground">Sem texto nem arquivo.</p>}
          <ArquivosDoItem arquivos={item.arquivos} />
          {item.status !== "recebido" && (mudar ? <FormularioItem item={item} aoFechar={() => setMudar(false)} />
            : <Button type="button" variant="outline" className="h-11 rounded-full px-5" onClick={() => setMudar(true)}><Pencil aria-hidden />Mudar a resposta</Button>)}
        </div>
      </details>
    </li>
  );
}

const cartaoLista = "sombra-cartao divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card";

export function ListaDadosCliente({ itens }: { itens: DadoPedido[] }) {
  const faltam = itens.filter(precisaDeResposta).sort((a, b) => Number(b.status === "ajustar") - Number(a.status === "ajustar") || Number(b.essencial) - Number(a.essencial) || a.ordem - b.ordem);
  const mandados = itens.filter((i) => !precisaDeResposta(i)).sort((a, b) => a.ordem - b.ordem);
  // Quando nem tudo tem o mesmo peso, a lista se divide em duas frases, em vez de marcar item por item
  const primeiro = faltam.filter((i) => i.essencial || i.status === "ajustar");
  const depois = faltam.filter((i) => !primeiro.includes(i));
  return (
    <div className="space-y-10">
      {faltam.length > 0 && (
        <section aria-labelledby="falta-titulo" className="space-y-4">
          <div>
            <h2 id="falta-titulo" tabIndex={-1} className="scroll-mt-24 font-display text-[1.5rem] font-bold leading-tight tracking-[-0.022em] outline-none">O que falta mandar</h2>
            <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Pode ser texto, planilha, foto ou print. Se a empresa não tiver o dado, diga no próprio item.</p>
          </div>
          {primeiro.length > 0 && <ol className={cartaoLista}>{primeiro.map((i, n) => <ItemFalta key={i.id} item={i} numero={n + 1} />)}</ol>}
          {depois.length > 0 && (
            <>
              {primeiro.length > 0 && <h3 className="pt-3 text-[0.9375rem] font-semibold">Depois, para completar</h3>}
              <ol className={cartaoLista} start={primeiro.length + 1}>{depois.map((i, n) => <ItemFalta key={i.id} item={i} numero={primeiro.length + n + 1} />)}</ol>
            </>
          )}
        </section>
      )}
      {mandados.length > 0 && (
        <section aria-labelledby="mandado-titulo" className="space-y-4">
          <h2 id="mandado-titulo" className="font-display text-[1.5rem] font-bold leading-tight tracking-[-0.022em]">O que a Wise já recebeu</h2>
          <ul className={cartaoLista}>{mandados.map((i) => <ItemMandado key={i.id} item={i} />)}</ul>
        </section>
      )}
    </div>
  );
}
