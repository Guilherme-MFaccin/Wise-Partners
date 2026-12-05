import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ChevronRight, Link2, Loader2, MessageCircle, Plus, Smartphone, User, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { haQuanto } from "@/lib/formato";
import { telefone, useConversasDaEmpresa, useTodasConversas, useVincular, type ConversaDaEmpresa } from "@/components/mensagens/dados";
import { ProcurarNoCelularDialog } from "@/components/mensagens/Procurar";

// WhatsApp na ficha da empresa (05/12/2026): o portal gira em torno da conversa com os contatos. Aqui ficam o grupo e as conversas
// particulares ligados à empresa, com atalho para a conversa em Mensagens; as sugestões (número de um contato, contato que está num
// grupo, nome do grupo) se ligam com um toque, e qualquer outra conversa que o robô viu pode ser escolhida pela busca.
// Conversa que o portal ainda não tem (antiga ou fora do filtro): Procurar no celular (robô 1.5). Ligada, vira contexto da empresa.

function Icone({ tipo }: { tipo: "grupo" | "pessoa" }) {
  const I = tipo === "grupo" ? Users : User;
  return <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted"><I className="size-5 text-muted-foreground" aria-hidden /></span>;
}

function Linha({ c, acao }: { c: ConversaDaEmpresa; acao: React.ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 py-2.5">
      <Icone tipo={c.tipo} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="truncate font-medium">{c.nome}</span>
          {c.tipo === "grupo" && c.participantes ? <span className="text-xs text-muted-foreground">{c.participantes} pessoas</span> : null}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {c.motivo ?? (c.ultima_texto ? `${c.ultima_texto}` : "Sem mensagens guardadas ainda")}
          {c.ultima_em && !c.motivo ? ` · ${haQuanto(c.ultima_em)}` : ""}
        </span>
      </span>
      {acao}
    </li>
  );
}

function EscolherConversa({ parceiroId, ligadas }: { parceiroId: string; ligadas: Set<string> }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [procurar, setProcurar] = useState(false);
  const todas = useTodasConversas(aberto);
  const vincular = useVincular();
  const opcoes = (todas.data ?? []).filter((c) => !ligadas.has(c.jid));
  return (
    <>
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" disabled={vincular.isPending}>
          {vincular.isPending ? <Loader2 className="animate-spin" /> : <Plus />} Escolher conversa
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(22rem,calc(100vw-2rem))] p-0" align="end">
        <Command filter={(v, s) => (v.toLowerCase().includes(s.toLowerCase()) ? 1 : 0)}>
          <CommandInput placeholder="Nome do grupo, pessoa ou número" value={busca} onValueChange={setBusca} />
          <CommandList>
            {todas.isLoading ? <p className="p-3 text-sm text-muted-foreground">Carregando as conversas</p>
              : todas.error ? <p role="alert" className="p-3 text-sm text-destructive">Não deu para carregar as conversas.</p> : (
                <>
                  <CommandEmpty>Nenhuma conversa encontrada.</CommandEmpty>
                  <CommandGroup>
                    {opcoes.map((c) => (
                      <CommandItem key={c.jid} value={`${c.nome} ${c.numero ?? ""} ${c.jid}`}
                        onSelect={() => vincular.mutate({ jid: c.jid, parceiro: parceiroId }, {
                          onSuccess: () => { setAberto(false); toast.success("Conversa ligada à empresa."); },
                        })}>
                        {c.tipo === "grupo" ? <Users className="mr-2 size-4 opacity-60" aria-hidden /> : <User className="mr-2 size-4 opacity-60" aria-hidden />}
                        <span className="min-w-0 flex-1 truncate">{c.nome}</span>
                        <span className="ml-2 shrink-0 text-xs text-muted-foreground">
                          {c.parceiro_id ? "de outra empresa" : c.tipo === "pessoa" && c.numero ? telefone(c.numero) : ""}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
          </CommandList>
          <div className="border-t p-1">
            <button type="button" onClick={() => { setAberto(false); setProcurar(true); }}
              className="flex min-h-11 w-full items-center gap-2 rounded-[10px] px-2 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none">
              <Smartphone className="size-4 opacity-60" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{busca.trim() ? `Procurar "${busca.trim()}" no celular` : "Procurar no celular"}</span>
            </button>
          </div>
        </Command>
      </PopoverContent>
    </Popover>
    <ProcurarNoCelularDialog aberto={procurar} onOpenChange={setProcurar} termoInicial={busca.trim()} parceiroId={parceiroId} />
    </>
  );
}

export function WhatsAppEmpresa({ parceiroId }: { parceiroId: string }) {
  const q = useConversasDaEmpresa(parceiroId);
  const vincular = useVincular();
  if (q.isLoading) return <Carregando texto="Procurando as conversas" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const ligadas = (q.data ?? []).filter((c) => c.ligada);
  const sugestoes = (q.data ?? []).filter((c) => !c.ligada);
  return (
    <div className="rounded-[18px] border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Grupo e conversas particulares com os contatos desta empresa.</p>
        <EscolherConversa parceiroId={parceiroId} ligadas={new Set(ligadas.map((c) => c.jid))} />
      </div>
      {!ligadas.length ? (
        <p className="mt-3 flex items-center gap-2 rounded-[14px] bg-muted/50 p-4 text-sm">
          <MessageCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          Nenhuma conversa ligada ainda. {sugestoes.length ? "Veja as sugestões abaixo ou escolha uma conversa." : "Escolha o grupo ou a conversa com o contato."}
        </p>
      ) : (
        <ul className="mt-2 divide-y">
          {ligadas.map((c) => (
            <Linha key={c.jid} c={c} acao={
              <Button asChild variant="ghost" size="sm" className="shrink-0">
                <Link to={`/app/mensagens?g=${encodeURIComponent(c.jid)}`}>Abrir <ChevronRight /></Link>
              </Button>
            } />
          ))}
        </ul>
      )}
      {sugestoes.length > 0 && (
        <>
          <h3 className="mt-5 flex items-center gap-2 text-sm font-semibold">Pode ser desta empresa <Pilula>{sugestoes.length}</Pilula></h3>
          <ul className="mt-1 divide-y">
            {sugestoes.map((c) => (
              <Linha key={c.jid} c={c} acao={
                <Button variant="outline" size="sm" className="shrink-0" disabled={vincular.isPending}
                  onClick={() => vincular.mutate({ jid: c.jid, parceiro: parceiroId }, { onSuccess: () => toast.success("Conversa ligada à empresa.") })}>
                  <Link2 /> Ligar
                </Button>
              } />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
