import { useEffect, useState } from "react";
import { Loader2, Search, Smartphone, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { data as dataCurta } from "@/lib/formato";
import { VincularDialog } from "./Organizar";
import {
  telefone, useProcurarNoCelular, useRoboMensagens, versaoAoMenos, VERSAO_PROCURAR, type Conversa, type Encontrada,
} from "./dados";

// Procurar no celular (05/12/2026, robô 1.5): a conversa com alguém que o portal ainda não tem (antiga, ou de antes do robô).
// O portal manda só o termo; o robô procura nos nomes salvos no celular e nas conversas que guarda no computador e devolve
// nome, número e quantas mensagens tem. Ao ligar a uma empresa, o robô manda as mensagens e a conversa vira contexto.

const comoConversa = (e: Encontrada, parceiroId: string | null) => ({
  jid: e.jid, tipo: "pessoa", nome: e.nome ?? telefone(e.numero) ?? "Contato", numero: e.numero, situacao: null, nota: null,
  participantes: 2, parceiro_id: parceiroId, empresa: null, contato_id: null, contato_nome: null, foto_caminho: null, foto_em: null,
  convite: null, criado_no_portal: false, ultima_texto: null, ultima_tipo: null, ultima_autor: null, ultima_de_mim: null, ultima_em: null,
  mensagens_hoje: 0, aguardando: false,
}) as Conversa;

export function ProcurarNoCelularDialog({ aberto, onOpenChange, termoInicial = "", parceiroId = null, aoLigar }: {
  aberto: boolean; onOpenChange: (v: boolean) => void; termoInicial?: string; parceiroId?: string | null; aoLigar?: () => void;
}) {
  const [termo, setTermo] = useState(termoInicial);
  const [escolhida, setEscolhida] = useState<Encontrada | null>(null);
  const robo = useRoboMensagens();
  const busca = useProcurarNoCelular();
  const pronto = versaoAoMenos(robo.data?.versao, VERSAO_PROCURAR);
  useEffect(() => {
    if (!aberto) return;
    setTermo(termoInicial);
    setEscolhida(null);
    busca.limpar();
  }, [aberto, termoInicial]); // eslint-disable-line react-hooks/exhaustive-deps
  const enviar = (e: React.FormEvent) => { e.preventDefault(); if (termo.trim().length >= 3) busca.procurar(termo.trim()); };

  return (
    <>
      <Dialog open={aberto && !escolhida} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[100dvh] max-w-lg overflow-y-auto sm:max-h-[90vh] [&>*]:min-w-0">
          <DialogHeader>
            <DialogTitle>Procurar no celular</DialogTitle>
            <DialogDescription>
              Para a conversa que ainda não aparece no portal. Escreva o nome como está salvo no celular da Wise, ou o número.
            </DialogDescription>
          </DialogHeader>
          {!robo.isLoading && !pronto ? (
            <p role="status" className="rounded-[14px] bg-warning/10 p-3 text-sm text-warning">
              O robô do computador da Wise precisa da versão {VERSAO_PROCURAR} para procurar no celular. Instale a versão nova e tente de novo.
            </p>
          ) : (
            <form onSubmit={enviar} className="flex gap-2">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Nome ou número</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Ex.: David, 44 99887-7665" className="pl-9" autoFocus maxLength={80} />
              </label>
              <Button type="submit" disabled={busca.esperando || termo.trim().length < 3}>
                {busca.esperando ? <Loader2 className="animate-spin" /> : <Smartphone />} Procurar
              </Button>
            </form>
          )}
          <div aria-live="polite" className="min-h-10">
            {busca.esperando && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden /> Procurando no celular da Wise</p>
            )}
            {busca.erro && <p role="alert" className="text-sm text-destructive">{busca.erro}</p>}
            {busca.encontradas && !busca.encontradas.length && (
              <p className="text-sm text-muted-foreground">
                Nada no celular com esse nome. Tente só o primeiro nome, o nome da empresa ou o número com DDD.
              </p>
            )}
            {busca.encontradas && busca.encontradas.length > 0 && (
              <ul className="-mx-2 divide-y">
                {busca.encontradas.map((e) => (
                  <li key={e.jid}>
                    <button type="button" onClick={() => setEscolhida(e)}
                      className="flex w-full items-center gap-3 rounded-[12px] px-2 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted"><User className="size-5 text-muted-foreground" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{e.nome ?? telefone(e.numero)}</span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {[e.nome && e.numero ? telefone(e.numero) : null, e.ultima ? `última conversa em ${dataCurta(e.ultima)}` : null].filter(Boolean).join(" · ")}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {e.mensagens ? `${e.mensagens} ${e.mensagens === 1 ? "mensagem guardada" : "mensagens guardadas"} no computador da Wise` : "Sem mensagens guardadas no computador"}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-medium text-primary">Ligar</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {busca.encontradas?.some((e) => !e.mensagens) && (
              <p className="mt-3 text-xs text-muted-foreground">
                Conversa sem mensagens guardadas: depois de ligar, use Mensagens, Conexão, Reconectar e trazer o histórico, para o celular mandar as recentes.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {escolhida && (
        <VincularDialog conversa={comoConversa(escolhida, parceiroId)} encontrada aberto
          onOpenChange={(v) => { if (!v) setEscolhida(null); }}
          aoLigar={() => { setEscolhida(null); onOpenChange(false); aoLigar?.(); }} />
      )}
    </>
  );
}
