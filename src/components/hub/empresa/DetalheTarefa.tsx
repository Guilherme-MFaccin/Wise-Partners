import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, PlayCircle, Sparkles, Trash2 } from "lucide-react";
import { Segmentado } from "@/components/comum/Visoes";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ROTULO_ESFORCO, ROTULO_STATUS, type StatusTarefa } from "@/lib/hub/plano";
import { useRotasHub } from "@/lib/hub/rotas";
import { semTravessao } from "@/lib/formato";
import { TRILHA_IMERSAO } from "./RelatorioPlano";
import { useConteudos, useTrilhas } from "@/components/hub/formacao/dados";
import {
  useApagarTarefa, useAtualizarTarefa, useCriarTarefa, useGerarSugestao, type MudancaTarefa, type Tarefa,
} from "./dados";
import { SeloPrazo } from "./Partes";
import { useContas } from "./contas";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { useAuth } from "@/hooks/useAuth";

// Detalhe de uma tarefa da empresa (11/12/2026), numa folha lateral: andamento, dono (texto livre) e prazo, o que entregar,
// a aula ligada, o "Como fazer" (sugestão da IA, gerada na hora quando ainda não existe) e as notas da empresa.
// Tarefa do plano: título, descrição, mês e sugestão vêm do plano (o gatilho trg_tarefa_empresa protege) e aparecem só para ler.
// Tarefa criada pela empresa: título e descrição também mudam, e dá para apagar.

const STATUS: { id: StatusTarefa; rotulo: string }[] = (["a_fazer", "fazendo", "feito"] as StatusTarefa[]).map((id) => ({ id, rotulo: ROTULO_STATUS[id] }));
const ID_DONOS = "donos-tarefas-empresa";
const SEM_CONTA = "__empresa";

export function ListaDonos({ donos }: { donos: string[] }) {
  return <datalist id={ID_DONOS}>{donos.map((d) => <option key={d} value={d} />)}</datalist>;
}

export function DetalheTarefa({ t, aberta, aoFechar, donos, temaMes }: {
  t: Tarefa | null; aberta: boolean; aoFechar: () => void; donos: string[]; temaMes?: (mes: number) => string | undefined;
}) {
  const mudar = useAtualizarTarefa();
  const sugerir = useGerarSugestao();
  const apagar = useApagarTarefa();
  const rotas = useRotasHub();
  const { perfil } = useAuth();
  const { contas } = useContas();
  // Só a conta principal escolhe de qual conta é a tarefa, e só quando a empresa tem mais de uma
  const escolheConta = !!perfil?.is_responsavel_parceiro && contas.length > 1;
  const [form, setForm] = useState({ titulo: "", o_que_produzir: "", responsavel_nome: "", inicio: "", prazo: "", notas: "", conta: SEM_CONTA });

  // Recarrega o formulário quando abre outra tarefa (não a cada atualização da lista, para não apagar o que está sendo escrito)
  useEffect(() => {
    if (!t) return;
    setForm({ titulo: t.titulo, o_que_produzir: t.o_que_produzir ?? "", responsavel_nome: t.responsavel_nome ?? "", inicio: t.inicio ?? "", prazo: t.prazo ?? "", notas: t.notas ?? "",
      conta: t.responsavel_perfil_id ?? SEM_CONTA });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t?.id]);

  if (!t) return null;
  const propria = !t.plano_id;
  const mudanca: MudancaTarefa = {};
  if ((form.responsavel_nome.trim() || null) !== (t.responsavel_nome ?? null)) mudanca.responsavel_nome = form.responsavel_nome.trim() || null;
  if ((form.inicio || null) !== (t.inicio ?? null)) mudanca.inicio = form.inicio || null;
  if ((form.prazo || null) !== (t.prazo ?? null)) mudanca.prazo = form.prazo || null;
  if (escolheConta && (form.conta === SEM_CONTA ? null : form.conta) !== (t.responsavel_perfil_id ?? null)) mudanca.responsavel_perfil_id = form.conta === SEM_CONTA ? null : form.conta;
  if ((form.notas.trim() || null) !== (t.notas?.trim() || null)) mudanca.notas = form.notas.trim() || null;
  if (propria && form.titulo.trim() !== t.titulo) mudanca.titulo = form.titulo.trim();
  if (propria && (form.o_que_produzir.trim() || null) !== (t.o_que_produzir ?? null)) mudanca.o_que_produzir = form.o_que_produzir.trim() || null;
  const mudou = Object.keys(mudanca).length > 0;
  const datasValidas = !form.inicio || !form.prazo || form.inicio <= form.prazo;
  const tituloValido = !propria || form.titulo.trim().length >= 2;
  const tema = t.mes ? temaMes?.(t.mes) : undefined;

  function salvar() {
    if (!mudou || !tituloValido || !datasValidas) return;
    mudar.mutate({ id: t!.id, mudanca }, { onSuccess: aoFechar });
  }

  return (
    <Sheet open={aberta} onOpenChange={(v) => !v && aoFechar()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[30rem]" onOpenAutoFocus={(e) => e.preventDefault()}>
        <SheetHeader className="space-y-1 border-b border-white/10 p-5 pr-12 text-left">
          <p className="text-xs font-medium text-muted-foreground">
            {propria ? "Criada pela empresa" : [t.mes ? `Mês ${t.mes}${tema ? `: ${tema}` : ""}` : null, t.frente].filter(Boolean).join(". ")}
          </p>
          <SheetTitle className="text-xl leading-snug [overflow-wrap:anywhere]">{t.titulo}</SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <SeloPrazo t={t} />
            {t.esforco && <span className="text-xs">{ROTULO_ESFORCO[t.esforco]}{t.horas ? `, cerca de ${Number(t.horas)} h` : ""}</span>}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 p-5">
          <div className="space-y-2">
            <p id="andamento-rotulo" className="text-sm font-medium">Andamento</p>
            <Segmentado rotulo="Andamento" opcoes={STATUS} valor={t.status} onChange={(s) => mudar.mutate({ id: t.id, mudanca: { status: s } })} />
          </div>

          {escolheConta && (
            <div className="space-y-1.5">
              <Label htmlFor="tarefa-conta">Conta</Label>
              <Select value={form.conta} onValueChange={(v) => setForm((f) => ({ ...f, conta: v }))}>
                <SelectTrigger id="tarefa-conta"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_CONTA}>Empresa toda (todas as contas veem)</SelectItem>
                  {contas.map((c) => <SelectItem key={c.id} value={c.id}><span className="flex items-center gap-2"><AvatarEmpresa nome={c.nome} caminho={c.foto_caminho} tamanho="xs" />{c.nome}</span></SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">A conta escolhida vê a tarefa no quadro dela e conclui por lá.</p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="tarefa-dono">Quem faz</Label>
              <Input id="tarefa-dono" list={ID_DONOS} value={form.responsavel_nome} maxLength={120}
                placeholder="Nome de quem faz"
                onChange={(e) => setForm((f) => ({ ...f, responsavel_nome: e.target.value }))} />
              {t.responsavel_cargo && <p className="text-xs text-muted-foreground">No plano: {t.responsavel_cargo}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tarefa-inicio">Começa</Label>
              <Input id="tarefa-inicio" type="date" value={form.inicio} aria-invalid={!datasValidas} onChange={(e) => setForm((f) => ({ ...f, inicio: e.target.value }))} />
              {!datasValidas && <p role="alert" className="text-xs text-red-300">Precisa ser antes do prazo.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tarefa-prazo">Prazo</Label>
              <Input id="tarefa-prazo" type="date" value={form.prazo} onChange={(e) => setForm((f) => ({ ...f, prazo: e.target.value }))} />
            </div>
          </div>

          {propria ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="tarefa-titulo">Título</Label>
                <Input id="tarefa-titulo" value={form.titulo} maxLength={200} aria-invalid={!tituloValido}
                  onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tarefa-descricao">O que fazer</Label>
                <Textarea id="tarefa-descricao" rows={3} value={form.o_que_produzir} maxLength={2000}
                  onChange={(e) => setForm((f) => ({ ...f, o_que_produzir: e.target.value }))} />
              </div>
            </>
          ) : (t.o_que_produzir || t.criterio_pronto) && (
            <dl className="space-y-3 text-sm">
              {t.o_que_produzir && <div><dt className="text-xs font-medium text-muted-foreground">O que entregar</dt><dd className="mt-0.5 leading-relaxed">{t.o_que_produzir}</dd></div>}
              {t.criterio_pronto && <div><dt className="text-xs font-medium text-muted-foreground">Fica pronta quando</dt><dd className="mt-0.5 leading-relaxed">{t.criterio_pronto}</dd></div>}
            </dl>
          )}

          {/* 16/12/2026: o vídeo que explica a tarefa fica dentro do Como fazer, antes dos passos */}
          <section aria-labelledby="como-fazer" className="rounded-[10px] bg-white/[0.04] p-4" aria-busy={sugerir.isPending}>
            <h3 id="como-fazer" className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-menta-400" aria-hidden />Como fazer</h3>
            {!t.conteudo && t.aula_codigo === "IMS" && <AulasImersao />}
            {t.conteudo && (
              <Link to={rotas.conteudo(t.conteudo.slug)}
                className="pressionavel mt-3 flex items-center gap-3 rounded-[10px] border border-border bg-card p-3 text-sm hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <PlayCircle className="h-6 w-6 shrink-0 text-menta-400" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">Comece pelo vídeo{t.conteudo.minutos ? `, ${t.conteudo.minutos} min` : ""}</span>
                  <span className="block font-medium">{t.conteudo.titulo}</span>
                  {t.sugestao?.assistir && <span className="mt-0.5 block text-xs text-muted-foreground">{semTravessao(t.sugestao.assistir)}</span>}
                </span>
              </Link>
            )}
            {t.sugestao?.passos?.length ? (
              <>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
                  {t.sugestao.passos.map((p, i) => <li key={i}>{semTravessao(p)}</li>)}
                </ol>
                {t.sugestao.mensagem && <p className="mt-2 text-sm text-muted-foreground">{semTravessao(t.sugestao.mensagem)}</p>}
                <p className="mt-2 text-xs text-muted-foreground">
                  {t.sugestao.origem === "wise" ? "Passo a passo escrito pela Wise para esta tarefa. Dúvidas, fale com o consultor." : "Sugestão escrita pela IA a partir do plano. Ajuste ao jeito da empresa."}
                </p>
              </>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-muted-foreground">Um passo a passo curto, pensado para esta tarefa e para a sua empresa.</p>
                <Button type="button" variant="secondary" size="sm" disabled={sugerir.isPending} onClick={() => sugerir.mutate(t.id)}>
                  {sugerir.isPending ? <><Loader2 className="animate-spin" />Montando o passo a passo</> : <><Sparkles />Sugerir como fazer</>}
                </Button>
              </div>
            )}
          </section>

          <div className="space-y-1.5">
            <Label htmlFor="tarefa-notas">Notas</Label>
            <Textarea id="tarefa-notas" rows={4} value={form.notas} maxLength={4000} placeholder="O que foi combinado, onde ficou o arquivo, o que falta."
              onChange={(e) => setForm((f) => ({ ...f, notas: e.target.value }))} />
          </div>
        </div>

        <div className="sticky bottom-0 flex items-center gap-2 border-t border-white/10 bg-card/95 p-4 backdrop-blur supports-[backdrop-filter]:bg-card/80">
          {propria && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="ghost" size="sm" className="text-red-300"><Trash2 />Apagar</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Apagar esta tarefa?</AlertDialogTitle>
                  <AlertDialogDescription>"{t.titulo}" sai da lista. Não dá para desfazer.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Manter</AlertDialogCancel>
                  <AlertDialogAction onClick={() => apagar.mutate(t.id, { onSuccess: aoFechar })}>Apagar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="outline" onClick={aoFechar}>Fechar</Button>
            <Button type="button" disabled={!mudou || !tituloValido || mudar.isPending} onClick={salvar}>
              {mudar.isPending && <Loader2 className="animate-spin" />}Salvar
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ------------------------------------------------------------------ criar tarefa própria
export function NovaTarefaDialog({ aberto, aoFechar, mesInicial, meses = 3, contaInicial }: {
  aberto: boolean; aoFechar: () => void; mesInicial?: number | null; meses?: number; contaInicial?: string | null;
}) {
  const criar = useCriarTarefa();
  const { perfil } = useAuth();
  const { contas, principal } = useContas();
  const escolheConta = !!perfil?.is_responsavel_parceiro && contas.length > 1;
  const contaPadrao = contaInicial ?? principal?.id ?? SEM_CONTA;
  const [f, setF] = useState({ titulo: "", o_que_produzir: "", responsavel_nome: "", prazo: "", mes: "sem", conta: contaPadrao });
  useEffect(() => {
    if (aberto) setF({ titulo: "", o_que_produzir: "", responsavel_nome: "", prazo: "", mes: mesInicial ? String(mesInicial) : "sem", conta: contaPadrao });
  }, [aberto, mesInicial, contaPadrao]);
  const valido = f.titulo.trim().length >= 2;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido) return;
    criar.mutate({
      titulo: f.titulo.trim(), o_que_produzir: f.o_que_produzir.trim() || null, responsavel_nome: f.responsavel_nome.trim() || null,
      prazo: f.prazo || null, mes: f.mes === "sem" ? null : Number(f.mes),
      ...(escolheConta ? { responsavel_perfil_id: f.conta === SEM_CONTA ? null : f.conta } : {}),
    }, { onSuccess: aoFechar });
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={enviar} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Criar tarefa</DialogTitle>
            <DialogDescription>Uma tarefa da empresa, fora do plano. Ela aparece junto com as outras.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="nova-titulo">O que precisa ser feito</Label>
            <Input id="nova-titulo" autoFocus required minLength={2} maxLength={200} value={f.titulo} placeholder="Ex.: Ligar para os 10 clientes que mais compraram"
              onChange={(e) => setF((x) => ({ ...x, titulo: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nova-descricao">Detalhes <span className="font-normal text-muted-foreground">(opcional)</span></Label>
            <Textarea id="nova-descricao" rows={3} maxLength={2000} value={f.o_que_produzir} onChange={(e) => setF((x) => ({ ...x, o_que_produzir: e.target.value }))} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {escolheConta && (
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="nova-conta">Conta</Label>
                <Select value={f.conta} onValueChange={(v) => setF((x) => ({ ...x, conta: v }))}>
                  <SelectTrigger id="nova-conta"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM_CONTA}>Empresa toda (todas as contas veem)</SelectItem>
                    {contas.map((c) => <SelectItem key={c.id} value={c.id}><span className="flex items-center gap-2"><AvatarEmpresa nome={c.nome} caminho={c.foto_caminho} tamanho="xs" />{c.nome}</span></SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="nova-dono">Quem faz</Label>
              <Input id="nova-dono" list={ID_DONOS} maxLength={120} value={f.responsavel_nome} onChange={(e) => setF((x) => ({ ...x, responsavel_nome: e.target.value }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="nova-prazo">Prazo</Label>
              <Input id="nova-prazo" type="date" value={f.prazo} onChange={(e) => setF((x) => ({ ...x, prazo: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nova-mes">Mês do plano</Label>
              <Select value={f.mes} onValueChange={(v) => setF((x) => ({ ...x, mes: v }))}>
                <SelectTrigger id="nova-mes"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sem">Nenhum</SelectItem>
                  {Array.from({ length: meses }, (_, i) => i + 1).map((m) => <SelectItem key={m} value={String(m)}>Mês {m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={aoFechar}>Cancelar</Button>
            <Button type="submit" disabled={!valido || criar.isPending}>{criar.isPending && <Loader2 className="animate-spin" />}Criar tarefa</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// 16/12/2026: a Imersão saiu da Formação como curso; a tarefa dela mostra as aulas, uma por uma, na biblioteca
function AulasImersao() {
  const rotas = useRotasHub();
  const trilhasQ = useTrilhas();
  const conteudosQ = useConteudos();
  const porId = new Map((conteudosQ.data ?? []).map((c) => [c.id, c]));
  const aulas = ((trilhasQ.data ?? []).find((x) => x.slug === TRILHA_IMERSAO)?.itens ?? [])
    .map((i) => porId.get(i.conteudo_id)).filter((c): c is NonNullable<typeof c> => !!c);
  if (!aulas.length) {
    return (
      <Link to={rotas.aulas} className="pressionavel mt-3 flex items-center gap-3 rounded-[10px] border border-border bg-card p-3 text-sm hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <PlayCircle className="h-6 w-6 shrink-0 text-menta-400" aria-hidden />
        <span className="min-w-0"><span className="block text-xs text-muted-foreground">Comece pelos vídeos</span><span className="block font-medium">Aulas da Formação</span></span>
      </Link>
    );
  }
  return (
    <div className="mt-3">
      <p className="text-xs text-muted-foreground">Comece pelos vídeos, nesta ordem</p>
      <ol className="mt-2 divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
        {aulas.map((c, i) => (
          <li key={c.id}>
            <Link to={rotas.conteudo(c.slug)} className="flex items-center gap-3 p-3 text-sm hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold tabular-nums text-menta-400" aria-hidden>{i + 1}</span>
              <span className="min-w-0 flex-1 font-medium leading-snug">{c.titulo.replace(/^Treinamento:\s*/, "")}</span>
              {c.minutos ? <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{c.minutos} min</span> : null}
              <PlayCircle className="h-5 w-5 shrink-0 text-menta-400" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
