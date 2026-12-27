import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Crown, Loader2, Search, Sparkles, Sprout, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ParceiroBusca } from "@/components/comum/ParceiroBusca";
import { Pilula } from "@/components/comum/Selos";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ETAPAS_INDICACAO, rotulo } from "@/lib/rotulos";
import { telefone, useLigarEncontrada, useLigarOportunidade, useMarcar, useParticipantes, useVincular, type Conversa } from "./dados";

// Organizar as conversas (05/12/2026). A conversa particular entra ligada quando o número é de um contato cadastrado; a de
// número desconhecido entra em triagem. Daqui a Gestão liga à empresa (com o contato), marca como possível parceiro ou tira
// do portal. No grupo, escolhe a empresa e vê quem está nele.

function useContatos(parceiroId: string | null) {
  return useQuery({
    queryKey: ["mensagens", "contatos-empresa", parceiroId],
    enabled: !!parceiroId,
    queryFn: async () => {
      const { data, error } = await supabase.from("parceiro_contatos").select("contatos(id, nome, cargo, whatsapp, telefone)").eq("parceiro_id", parceiroId!);
      if (error) throw error;
      return ((data ?? []) as any[]).map((l) => l.contatos).filter(Boolean) as { id: string; nome: string; cargo: string | null }[];
    },
  });
}

// `encontrada`: conversa achada no celular que o portal ainda não guardava (o portal cria e liga; o robô manda o que guardava)
export function VincularDialog({ conversa, aberto, onOpenChange, encontrada = false, aoLigar }: {
  conversa: Conversa; aberto: boolean; onOpenChange: (v: boolean) => void; encontrada?: boolean; aoLigar?: () => void;
}) {
  const [parceiro, setParceiro] = useState<string | null>(conversa.parceiro_id);
  const [contato, setContato] = useState<string>("novo");
  const [nome, setNome] = useState("");
  const [cargo, setCargo] = useState("");
  const contatos = useContatos(parceiro);
  const vincular = useVincular();
  const ligar = useLigarEncontrada();
  const salvando = vincular.isPending || ligar.isPending;
  const pessoa = conversa.tipo === "pessoa";
  useEffect(() => {
    if (!aberto) return;
    setParceiro(conversa.parceiro_id);
    setContato(conversa.contato_id ?? "novo");
    setNome(conversa.contato_nome ?? (/^\+?\d+$/.test(conversa.nome) ? "" : conversa.nome));
    setCargo("");
  }, [aberto, conversa]);
  const salvar = () => {
    const dados = { jid: conversa.jid, parceiro, contato: pessoa && contato !== "novo" ? contato : null, novoContato: pessoa && contato === "novo" ? nome : null, cargo: cargo || null };
    const fim = (texto: string) => { toast.success(texto); onOpenChange(false); aoLigar?.(); };
    if (encontrada && parceiro) {
      ligar.mutate({ ...dados, parceiro, nome: conversa.nome, numero: conversa.numero },
        { onSuccess: () => fim("Conversa ligada. As mensagens que o robô guardava chegam em instantes.") });
    } else vincular.mutate(dados, { onSuccess: () => fim(parceiro ? "Conversa ligada à empresa." : "Empresa tirada da conversa.") });
  };
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[100dvh] max-w-lg overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>{pessoa ? "Ligar a uma empresa" : "Empresa do grupo"}</DialogTitle>
          <DialogDescription>
            {pessoa ? "A conversa passa a contar como contato com a empresa, entra na ficha e no contexto dela, e a IA lê a conversa inteira."
              : "As mensagens do grupo passam a contar como contato com a empresa e aparecem na ficha dela."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Empresa</Label>
            <ParceiroBusca valor={parceiro} onChange={(v) => { setParceiro(v); setContato("novo"); }} placeholder="Buscar empresa" />
            <p className="text-xs text-muted-foreground">Empresa que ainda não está no portal: marque como possível parceiro e cadastre depois.</p>
          </div>
          {pessoa && parceiro && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Quem é {telefone(conversa.numero) || "esta pessoa"}?</legend>
              {contatos.isLoading ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden /> : (
                <div className="space-y-1">
                  {(contatos.data ?? []).map((c) => (
                    <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-2 hover:bg-muted/60">
                      <input type="radio" name="contato" checked={contato === c.id} onChange={() => setContato(c.id)} className="size-4 accent-primary" />
                      <span className="min-w-0"><span className="font-medium">{c.nome}</span>{c.cargo && <span className="text-sm text-muted-foreground"> · {c.cargo}</span>}</span>
                    </label>
                  ))}
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-2 hover:bg-muted/60">
                    <input type="radio" name="contato" checked={contato === "novo"} onChange={() => setContato("novo")} className="size-4 accent-primary" />
                    <span className="font-medium">Contato novo</span>
                  </label>
                </div>
              )}
              {contato === "novo" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label htmlFor="vc-nome">Nome</Label><Input id="vc-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={200} /></div>
                  <div className="space-y-1.5"><Label htmlFor="vc-cargo">Cargo (opcional)</Label><Input id="vc-cargo" value={cargo} onChange={(e) => setCargo(e.target.value)} maxLength={120} /></div>
                </div>
              )}
            </fieldset>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={salvando || (pessoa && !!parceiro && contato === "novo" && nome.trim().length < 2) || (!parceiro && !conversa.parceiro_id)} onClick={salvar}>
            {salvando && <Loader2 className="animate-spin" />} Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ProspeccaoDialog({ conversa, aberto, onOpenChange }: { conversa: Conversa; aberto: boolean; onOpenChange: (v: boolean) => void }) {
  const [nota, setNota] = useState(conversa.nota ?? "");
  const marcar = useMarcar();
  useEffect(() => { if (aberto) setNota(conversa.nota ?? ""); }, [aberto, conversa.nota]);
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Possível parceiro</DialogTitle>
          <DialogDescription>A conversa fica separada em Possíveis parceiros até a empresa entrar no portal. Anote o que ela faz e de onde veio.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="pp-nota">Sobre o negócio</Label>
          <Textarea id="pp-nota" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={2000} rows={4}
            placeholder="Ex.: indústria de embalagens em Ciudad del Este, conheceu a Wise na Expo Paraguay Brasil" />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={marcar.isPending} onClick={() => marcar.mutate({ jid: conversa.jid, situacao: "prospeccao", nota },
            { onSuccess: () => { toast.success("Marcada como possível parceiro."); onOpenChange(false); } })}>
            {marcar.isPending && <Loader2 className="animate-spin" />} Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Sem aberto/onOpenChange, traz o próprio botão; com eles, abre a partir de um menu
export function TirarDoPortal({ conversa, aoTirar, aberto, onOpenChange }: {
  conversa: Conversa; aoTirar: () => void; aberto?: boolean; onOpenChange?: (v: boolean) => void;
}) {
  const marcar = useMarcar();
  const pessoa = conversa.tipo === "pessoa";
  return (
    <AlertDialog {...(onOpenChange ? { open: aberto, onOpenChange } : {})}>
      {!onOpenChange && (
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="sm" className="text-muted-foreground"><Trash2 />{pessoa ? "É pessoal" : "Tirar do portal"}</Button>
        </AlertDialogTrigger>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Tirar {pessoa ? "esta conversa" : "este grupo"} do portal?</AlertDialogTitle>
          <AlertDialogDescription>
            As mensagens e os arquivos guardados no portal são apagados e {pessoa ? "a conversa" : "o grupo"} não volta, mesmo com mensagem nova. No celular, nada muda.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Manter</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => marcar.mutate({ jid: conversa.jid, situacao: "pessoal" }, { onSuccess: () => { toast.success("Tirada do portal."); aoTirar(); } })}>
            Tirar e apagar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Faixa da triagem no alto da conversa: decidir o que é a conversa
export function FaixaTriagem({ conversa, aoLigar, aoProspectar, aoTirar }: {
  conversa: Conversa; aoLigar: () => void; aoProspectar: () => void; aoTirar: () => void;
}) {
  if (conversa.tipo !== "pessoa" || conversa.parceiro_id) return null;
  const prospeccao = conversa.situacao === "prospeccao";
  return (
    <div className={cn("flex flex-col gap-2 border-b px-3 py-2.5 text-sm sm:flex-row sm:items-center", prospeccao ? "bg-menta-500/10" : "bg-warning/10")}>
      <p className="min-w-0 flex-1">
        {prospeccao ? <><span className="font-semibold">Possível parceiro.</span> {conversa.nota ?? "Sem anotação ainda."}</>
          : <><span className="font-semibold">Número fora do portal.</span> Conversou com a Wise desde 10/11. É de uma empresa?</>}
      </p>
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="outline" onClick={aoLigar}><Building2 /> Ligar a empresa</Button>
        <Button size="sm" variant="ghost" onClick={aoProspectar}><Sprout /> {prospeccao ? "Editar nota" : "Possível parceiro"}</Button>
        <TirarDoPortal conversa={conversa} aoTirar={aoTirar} />
      </div>
    </div>
  );
}

export function ParticipantesDialog({ conversa, aberto, onOpenChange }: { conversa: Conversa; aberto: boolean; onOpenChange: (v: boolean) => void }) {
  const q = useParticipantes(aberto ? conversa.jid : null);
  const lista = q.data ?? [];
  const daEmpresa = lista.filter((p) => p.parceiro_id && p.parceiro_id === conversa.parceiro_id).length;
  const semCadastro = lista.filter((p) => !p.contato_id && !p.do_time).length;
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[100dvh] max-w-lg overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Quem está no grupo</DialogTitle>
          <DialogDescription>
            {lista.length ? `${lista.length} pessoas: ${daEmpresa} da empresa, ${semCadastro} sem cadastro no portal.` : "O robô manda a lista a cada 10 minutos."}
          </DialogDescription>
        </DialogHeader>
        {q.isLoading ? <Carregando /> : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} /> : !lista.length ? (
          <p className="text-sm text-muted-foreground">Ainda sem a lista. Ela chega na próxima volta do robô (robô 1.4 ou mais novo).</p>
        ) : (
          <ul className="divide-y">
            {lista.map((p) => (
              <li key={p.participante} className="flex items-center gap-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground" aria-hidden><Users className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="truncate">{p.nome ?? (telefone(p.numero) || "Sem número visível")}</span>
                    {p.admin && <Crown className="size-3.5 shrink-0 text-muted-foreground" aria-label="Administrador" />}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{[p.nome ? telefone(p.numero) : null, p.empresa].filter(Boolean).join(" · ")}</span>
                </span>
                {p.do_time ? <Pilula tom="menta">Wise</Pilula>
                  : p.parceiro_id ? <Link to={`/app/parceiros/${p.parceiro_id}`} className="text-sm font-medium text-primary underline-offset-2 hover:underline">Ficha</Link>
                  : <Pilula>Sem cadastro</Pilula>}
              </li>
            ))}
          </ul>
        )}
        <DialogFooter><Button onClick={() => onOpenChange(false)}>Fechar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Conversa com possível cliente da Wise (07/12/2026): liga a conversa (grupo com o cliente ou conversa particular) a uma
// oportunidade de Clientes indicados. Ela segue em Mensagens (filtro Clientes) e aparece na oportunidade.
type OpcaoOportunidade = { id: string; etapa: string; cliente: { razao_social: string } | null; parceiro: { nome_fantasia: string } | null };
export function OportunidadeDialog({ conversa, aberto, onOpenChange }: { conversa: Conversa; aberto: boolean; onOpenChange: (v: boolean) => void }) {
  const qc = useQueryClient();
  const ligar = useLigarOportunidade();
  const [busca, setBusca] = useState("");
  const [escolhida, setEscolhida] = useState<string | null>(conversa.indicacao_id ?? null);
  useEffect(() => { if (aberto) { setBusca(""); setEscolhida(conversa.indicacao_id ?? null); } }, [aberto, conversa.indicacao_id]);
  const opcoes = useQuery({
    queryKey: ["mensagens", "oportunidades-abertas"],
    enabled: aberto,
    queryFn: async () => {
      const { data, error } = await supabase.from("indicacoes")
        .select("id, etapa, cliente:clientes(razao_social), parceiro:parceiros!indicacoes_parceiro_id_fkey(nome_fantasia)")
        .eq("sentido", "parceiro_para_grupo").not("etapa", "in", "(fechada,perdida)").order("updated_at", { ascending: false }).limit(300);
      if (error) throw error;
      return (data ?? []) as unknown as OpcaoOportunidade[];
    },
  });
  const termo = busca.trim().toLowerCase();
  const lista = (opcoes.data ?? []).filter((o) => !termo || [o.cliente?.razao_social, o.parceiro?.nome_fantasia].some((t) => (t ?? "").toLowerCase().includes(termo)));
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Possível cliente da Wise</DialogTitle>
          <DialogDescription>Escolha a oportunidade desta conversa. Ela continua em Mensagens e aparece também no cartão do cliente.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Cliente ou parceiro" aria-label="Buscar oportunidade" className="pl-9" />
        </div>
        <div className="max-h-72 overflow-y-auto rounded-[12px] border">
          {opcoes.isLoading ? <Carregando texto="Carregando as oportunidades" />
            : opcoes.error ? <ErroCarga erro={opcoes.error} aoTentar={() => opcoes.refetch()} />
            : !lista.length ? (
              <p className="p-4 text-sm text-muted-foreground">
                {termo ? `Nenhuma oportunidade com "${busca.trim()}".` : "Nenhuma oportunidade aberta."} Registre o cliente em
                {" "}<Link to="/app/oportunidades/wise" className="font-medium text-foreground underline underline-offset-2">Leads Wise</Link> e volte aqui.
              </p>
            ) : (
              <ul role="radiogroup" aria-label="Oportunidades" className="divide-y">
                {lista.map((o) => (
                  <li key={o.id}>
                    <button type="button" role="radio" aria-checked={escolhida === o.id} onClick={() => setEscolhida(o.id)}
                      className={cn("flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-muted/60", escolhida === o.id && "bg-muted")}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{o.cliente?.razao_social ?? "Cliente"}</span>
                        <span className="block truncate text-xs text-muted-foreground">Indicação de {o.parceiro?.nome_fantasia ?? "parceiro"}</span>
                      </span>
                      <Pilula tom="neutro">{rotulo(ETAPAS_INDICACAO, o.etapa)}</Pilula>
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!escolhida || ligar.isPending} onClick={() => ligar.mutate({ jid: conversa.jid, indicacao: escolhida },
            { onSuccess: () => { qc.invalidateQueries({ queryKey: ["oportunidade"] }); toast.success("Conversa ligada ao cliente."); onOpenChange(false); } })}>
            {ligar.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />} Ligar à oportunidade
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function useDesligarOportunidade() {
  const qc = useQueryClient();
  const ligar = useLigarOportunidade();
  return (jid: string, aoFim?: () => void) => ligar.mutate({ jid, indicacao: null }, {
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["oportunidade"] }); toast.success("A conversa não é mais de um possível cliente e voltou para a triagem."); aoFim?.(); },
  });
}
