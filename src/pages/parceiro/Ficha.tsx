import { useEffect, useState } from "react";
import { Eye, Loader2, Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DialogoOferta } from "@/components/catalogo/Componentes";
import { PaginaEmpresa } from "@/components/catalogo/PaginaEmpresa";
import {
  ESTADOS_OFERTA, useApagarOferta, useMinhaPagina, useOfertas, useSalvarMinhaPagina, useSalvarOferta, type Oferta, type Solucao,
} from "@/components/catalogo/dados";
import { data, semTravessao } from "@/lib/formato";

// Minha página (28/11/2026): a página da empresa na Comunidade, como os outros veem. A Wise monta a página com o cadastro e o site
// da empresa; a empresa ajusta a chamada e as soluções e publica ofertas especiais (a Wise confere antes de publicar).

function DialogoAjuste({ aberto, fechar, chamada, solucoes }: { aberto: boolean; fechar: () => void; chamada: string; solucoes: Solucao[] }) {
  const salvar = useSalvarMinhaPagina();
  const [c, setC] = useState(chamada);
  const [lista, setLista] = useState<Solucao[]>(solucoes);
  useEffect(() => { if (aberto) { setC(chamada); setLista(solucoes.length ? solucoes : [{ titulo: "", descricao: "" }]); } }, [aberto, chamada, solucoes]);
  const mudar = (i: number, k: keyof Solucao, v: string) => setLista((l) => l.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Ajustar a página</DialogTitle>
          <DialogDescription>A chamada e as soluções são suas. O resto da página vem do seu cadastro e é revisado pela Wise.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between"><Label htmlFor="aj-chamada">Chamada</Label><span className="text-xs tabular-nums text-muted-foreground">{c.length}/120</span></div>
            <Input id="aj-chamada" maxLength={120} value={c} onChange={(e) => setC(e.target.value)} placeholder="Em uma linha, o que a sua empresa faz" />
          </div>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Soluções (até 6)</legend>
            {lista.map((s, i) => (
              <div key={i} className="space-y-2 rounded-[14px] border border-white/10 p-3">
                <div className="flex items-center gap-2">
                  <Input aria-label={`Nome da solução ${i + 1}`} maxLength={80} value={s.titulo} onChange={(e) => mudar(i, "titulo", e.target.value)} placeholder="Nome do produto ou serviço" />
                  <Button type="button" variant="ghost" size="icon" aria-label={`Tirar a solução ${i + 1}`} onClick={() => setLista((l) => l.filter((_, j) => j !== i))}><Trash2 /></Button>
                </div>
                <Textarea aria-label={`Descrição da solução ${i + 1}`} rows={2} maxLength={300} value={s.descricao ?? ""} onChange={(e) => mudar(i, "descricao", e.target.value)} placeholder="Uma frase sobre o que ela resolve" />
              </div>
            ))}
            {lista.length < 6 && <Button type="button" variant="outline" size="sm" onClick={() => setLista((l) => [...l, { titulo: "", descricao: "" }])}><Plus /> Adicionar solução</Button>}
          </fieldset>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={fechar}>Cancelar</Button>
          <Button disabled={salvar.isPending} onClick={() => salvar.mutate({
            chamada: semTravessao(c.trim()),
            solucoes: lista.filter((s) => s.titulo.trim()).map((s) => ({ titulo: semTravessao(s.titulo.trim()), descricao: s.descricao ? semTravessao(s.descricao.trim()) : null })),
          }, { onSuccess: fechar })}>
            {salvar.isPending && <Loader2 className="animate-spin" />}Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MinhasOfertas({ pid, aoEditar }: { pid: string; aoEditar: (o: Oferta) => void }) {
  const q = useOfertas({ parceiroId: pid });
  const salvar = useSalvarOferta();
  const apagar = useApagarOferta();
  const lista = q.data ?? [];
  if (q.isLoading) return <Carregando />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  if (lista.length === 0) return null;
  return (
    <section aria-labelledby="t-ofertas" className="mb-6">
      <h2 id="t-ofertas" className="mb-3 text-[1.375rem] font-semibold tracking-[-0.019em]">Minhas ofertas especiais</h2>
      <ul className="space-y-3">
        {lista.map((o) => (
          <li key={o.id} className="flex flex-col gap-3 rounded-[14px] border border-white/10 bg-card p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{o.titulo}</p>
              <p className="text-sm text-menta-400">{o.condicao}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Atualizada em {data(o.updated_at)}{o.validade ? ` · válida até ${data(o.validade)}` : ""}</p>
              {o.estado === "recusada" && o.motivo_recusa && <p className="mt-1 text-sm text-destructive">Motivo: {o.motivo_recusa}</p>}
            </div>
            <Pilula tom={ESTADOS_OFERTA[o.estado].tom} className="self-start sm:self-center">{ESTADOS_OFERTA[o.estado].rotulo}</Pilula>
            <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={() => aoEditar(o)}><Pencil /> Editar</Button>
              {o.estado === "publicada" && <Button size="sm" variant="ghost" disabled={salvar.isPending} onClick={() => salvar.mutate({ id: o.id, dados: { estado: "pausada" } })}><Pause /> Pausar</Button>}
              {o.estado === "pausada" && <Button size="sm" variant="ghost" disabled={salvar.isPending} onClick={() => salvar.mutate({ id: o.id, dados: { estado: "em_validacao" } })}><Play /> Retomar</Button>}
              <Button size="sm" variant="ghost" className="text-destructive" disabled={apagar.isPending} onClick={() => apagar.mutate(o.id)}><Trash2 /> Apagar</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function MinhaPagina() {
  const { perfil } = useAuth();
  const pid = perfil?.parceiro_id ?? null;
  const q = useMinhaPagina(pid);
  const [ajuste, setAjuste] = useState(false);
  const [oferta, setOferta] = useState<{ aberta: boolean; o: Oferta | null }>({ aberta: false, o: null });
  const cab = (
    <Cabecalho titulo="Minha página" descricao="É assim que a sua empresa aparece na Comunidade. Você ajusta a chamada e as soluções e publica ofertas especiais."
      acoes={pid && q.data ? (
        <>
          <Button variant="outline" onClick={() => setAjuste(true)}><Pencil /> Ajustar a página</Button>
          <Button onClick={() => setOferta({ aberta: true, o: null })}><Plus /> Nova oferta especial</Button>
        </>
      ) : undefined} />
  );
  if (!pid) return <div>{cab}<Vazio titulo="Sem empresa vinculada">Este acesso não está ligado a uma empresa.</Vazio></div>;
  if (q.isLoading) return <div>{cab}<Carregando /></div>;
  if (q.error) return <div>{cab}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>;
  if (!q.data) return <div>{cab}<Vazio titulo="A sua página ainda não está na Comunidade">Ela aparece assim que a Wise liberar o seu acesso.</Vazio></div>;
  const p = q.data;
  return (
    <div>
      {cab}
      <MinhasOfertas pid={pid} aoEditar={(o) => setOferta({ aberta: true, o })} />
      <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"><Eye className="h-4 w-4" aria-hidden />Como os outros veem</p>
      <div className="rounded-[22px] border border-dashed border-white/15 p-4 sm:p-6">
        <PaginaEmpresa p={p} modo="propria" />
      </div>
      <DialogoAjuste aberto={ajuste} fechar={() => setAjuste(false)} chamada={p.chamada ?? ""} solucoes={p.solucoes} />
      <DialogoOferta aberto={oferta.aberta} oferta={oferta.o} parceiroId={pid} fechar={() => setOferta({ aberta: false, o: null })} />
    </div>
  );
}
