import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Award, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Campo } from "@/components/parceiros/ui";
import { toastErro } from "@/lib/erros";
import { semTravessao } from "@/lib/formato";
import { duracao, rotuloTipo, useConteudos, useTrilhas, type Conteudo, type Trilha } from "../dados";
import { EsqueletoLinhas } from "../Partes";
import { SLUG_VALIDO, inteiroOpcional, paraSlug, useInvalidarFormacao } from "./comum";
import { Interruptor } from "./ConteudoDialog";

// Aba Trilhas da Gestão: criar e editar trilhas, montar a sequência de conteúdos e ordenar os itens.
export function AbaTrilhas({ novo, onNovo, onNovoFeito }: { novo: boolean; onNovo: () => void; onNovoFeito: () => void }) {
  const trilhasQ = useTrilhas(true);
  const conteudosQ = useConteudos(true);
  const [editando, setEditando] = useState<Trilha | null>(null);
  const porId = useMemo(() => new Map((conteudosQ.data ?? []).map((c) => [c.id, c])), [conteudosQ.data]);
  const fechar = () => { setEditando(null); onNovoFeito(); };

  if (trilhasQ.isLoading || conteudosQ.isLoading) return <EsqueletoLinhas n={3} />;
  const erro = trilhasQ.error || conteudosQ.error;
  if (erro) return <ErroCarga erro={erro} aoTentar={() => { trilhasQ.refetch(); conteudosQ.refetch(); }} />;
  const trilhas = trilhasQ.data ?? [];
  const proximaOrdem = trilhas.reduce((m, t) => Math.max(m, t.ordem), 0) + 1;

  return (
    <div className="space-y-4">
      {trilhas.length === 0 ? (
        <Vazio titulo="Nenhuma trilha ainda">
          Uma trilha junta conteúdos em sequência e, se você quiser, dá certificado no fim.
          <div className="mt-4"><Button onClick={onNovo}><Plus aria-hidden /> Nova trilha</Button></div>
        </Vazio>
      ) : trilhas.map((t) => <CartaoTrilhaGestao key={t.id} t={t} porId={porId} conteudos={conteudosQ.data ?? []} onEditar={() => setEditando(t)} />)}
      <TrilhaDialog aberto={novo || !!editando} trilha={editando} proximaOrdem={proximaOrdem} onFechar={fechar} />
    </div>
  );
}

function CartaoTrilhaGestao({ t, porId, conteudos, onEditar }: { t: Trilha; porId: Map<string, Conteudo>; conteudos: Conteudo[]; onEditar: () => void }) {
  const invalidar = useInvalidarFormacao();
  const [novoItem, setNovoItem] = useState("");
  const [modulo, setModulo] = useState("");
  const disponiveis = conteudos.filter((c) => !t.itens.some((i) => i.conteudo_id === c.id));
  const modulos = [...new Set(t.itens.map((i) => i.modulo).filter(Boolean) as string[])];
  const minutos = t.itens.reduce((s, i) => s + (porId.get(i.conteudo_id)?.minutos ?? 0), 0);
  const rascunhos = t.itens.filter((i) => porId.get(i.conteudo_id) && !porId.get(i.conteudo_id)!.publicado).length;

  // Grava as posições 1..n na ordem dada, só nas linhas que mudaram
  const ordenar = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const [i, id] of ids.entries()) {
        const atual = t.itens.find((x) => x.conteudo_id === id);
        if (atual?.posicao === i + 1) continue;
        const { error } = await supabase.from("formacao_trilha_itens" as any).update({ posicao: i + 1 }).eq("trilha_id", t.id).eq("conteudo_id", id);
        if (error) throw error;
      }
    },
    onSettled: invalidar,
    onError: toastErro,
  });
  const adicionar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("formacao_trilha_itens" as any).insert({
        trilha_id: t.id, conteudo_id: novoItem, posicao: t.itens.length + 1, modulo: semTravessao(modulo.trim()) || null,
      });
      if (error) throw error;
    },
    onSuccess: () => { setNovoItem(""); toast.success("Conteúdo adicionado à trilha."); invalidar(); },
    onError: toastErro,
  });
  const remover = useMutation({
    mutationFn: async (conteudo: string) => {
      const { error } = await supabase.from("formacao_trilha_itens" as any).delete().eq("trilha_id", t.id).eq("conteudo_id", conteudo);
      if (error) throw error;
      await ordenarRestante(t, conteudo);
    },
    onSuccess: () => { toast.success("Conteúdo tirado da trilha."); invalidar(); },
    onError: toastErro,
  });
  const mudarModulo = useMutation({
    mutationFn: async ({ conteudo, valor }: { conteudo: string; valor: string }) => {
      const { error } = await supabase.from("formacao_trilha_itens" as any).update({ modulo: semTravessao(valor.trim()) || null }).eq("trilha_id", t.id).eq("conteudo_id", conteudo);
      if (error) throw error;
    },
    onSettled: invalidar,
    onError: toastErro,
  });

  function mover(i: number, d: -1 | 1) {
    const ids = t.itens.map((x) => x.conteudo_id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    ordenar.mutate(ids);
  }

  return (
    <section aria-label={t.titulo} className="rounded-[14px] border border-white/10 bg-card sombra-cartao">
      <header className="flex flex-col gap-3 border-b border-white/10 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="min-w-0">
          <h3 className="text-[1.0625rem] font-semibold">{t.titulo}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[`/${t.slug}`, `${t.itens.length} ${t.itens.length === 1 ? "conteúdo" : "conteúdos"}`, duracao(minutos)].filter(Boolean).join(" · ")}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {t.publicado ? <Pilula tom="menta">Publicada</Pilula> : <Pilula>Rascunho</Pilula>}
            {t.certificado && <Pilula tom="info"><Award className="mr-1 h-3 w-3" aria-hidden />Com certificado</Pilula>}
            {rascunhos > 0 && <Pilula tom="alerta">{rascunhos === 1 ? "1 conteúdo em rascunho" : `${rascunhos} conteúdos em rascunho`}</Pilula>}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onEditar} className="self-start"><Pencil aria-hidden /> Editar trilha</Button>
      </header>

      {t.itens.length > 0 ? (
        <ol className="divide-y divide-white/10" aria-busy={ordenar.isPending}>
          {t.itens.map((i, idx) => {
            const c = porId.get(i.conteudo_id);
            return (
              <li key={i.conteudo_id} className="flex items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-5">
                <span className="w-6 shrink-0 text-right text-sm font-semibold tabular-nums text-muted-foreground">{idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug">{c?.titulo ?? "Conteúdo removido"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {c ? [rotuloTipo(c.tipo), c.codigo, duracao(c.minutos)].filter(Boolean).join(" · ") : ""}
                  </p>
                </div>
                <Input key={i.modulo ?? ""} defaultValue={i.modulo ?? ""} placeholder="Módulo" aria-label={`Módulo de ${c?.titulo ?? "item"}`} list={`modulos-${t.id}`}
                  className="hidden h-9 w-36 md:block"
                  onBlur={(e) => { if ((e.target.value.trim() || null) !== (i.modulo ?? null)) mudarModulo.mutate({ conteudo: i.conteudo_id, valor: e.target.value }); }} />
                <div className="flex shrink-0">
                  <Button variant="ghost" size="icon" disabled={idx === 0 || ordenar.isPending} onClick={() => mover(idx, -1)} aria-label="Subir"><ArrowUp aria-hidden /></Button>
                  <Button variant="ghost" size="icon" disabled={idx === t.itens.length - 1 || ordenar.isPending} onClick={() => mover(idx, 1)} aria-label="Descer"><ArrowDown aria-hidden /></Button>
                  <Button variant="ghost" size="icon" disabled={remover.isPending} onClick={() => remover.mutate(i.conteudo_id)} aria-label="Tirar da trilha" title="Tirar da trilha">
                    <X aria-hidden />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="px-5 py-4 text-sm text-muted-foreground">Nenhum conteúdo nesta trilha. Adicione abaixo, na ordem em que as pessoas devem fazer.</p>
      )}
      <datalist id={`modulos-${t.id}`}>{modulos.map((m) => <option key={m} value={m} />)}</datalist>

      <form className="flex flex-col gap-2 border-t border-white/10 p-3 sm:flex-row sm:items-center sm:px-5"
        onSubmit={(e) => { e.preventDefault(); if (novoItem) adicionar.mutate(); }}>
        <Select value={novoItem} onValueChange={setNovoItem} disabled={!disponiveis.length}>
          <SelectTrigger className="min-w-0 sm:flex-1" aria-label="Conteúdo para adicionar">
            <SelectValue placeholder={disponiveis.length ? "Escolha um conteúdo para adicionar" : "Todos os conteúdos já estão na trilha"} />
          </SelectTrigger>
          <SelectContent>
            {disponiveis.map((c) => <SelectItem key={c.id} value={c.id}>{[c.codigo, c.titulo].filter(Boolean).join(" ")}{c.publicado ? "" : " (rascunho)"}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input value={modulo} onChange={(e) => setModulo(e.target.value)} placeholder="Módulo (opcional)" aria-label="Módulo do novo item"
          list={`modulos-${t.id}`} className="sm:w-44" />
        <Button type="submit" variant="outline" disabled={!novoItem || adicionar.isPending}>
          {adicionar.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />} Adicionar
        </Button>
      </form>
    </section>
  );
}

async function ordenarRestante(t: Trilha, removido: string) {
  const resto = t.itens.filter((i) => i.conteudo_id !== removido);
  for (const [i, item] of resto.entries()) {
    if (item.posicao === i + 1) continue;
    const { error } = await supabase.from("formacao_trilha_itens" as any).update({ posicao: i + 1 }).eq("trilha_id", t.id).eq("conteudo_id", item.conteudo_id);
    if (error) throw error;
  }
}

function TrilhaDialog({ aberto, trilha, proximaOrdem, onFechar }: { aberto: boolean; trilha: Trilha | null; proximaOrdem: number; onFechar: () => void }) {
  const invalidar = useInvalidarFormacao();
  const [titulo, setTitulo] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTocado, setSlugTocado] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [certificado, setCertificado] = useState(true);
  const [publicado, setPublicado] = useState(false);
  const [ordem, setOrdem] = useState("0");
  const [apagar, setApagar] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setTitulo(trilha?.titulo ?? "");
    setSlug(trilha?.slug ?? "");
    setSlugTocado(!!trilha);
    setDescricao(trilha?.descricao ?? "");
    setCertificado(trilha?.certificado ?? true);
    setPublicado(trilha?.publicado ?? false);
    setOrdem(String(trilha?.ordem ?? proximaOrdem));
  }, [aberto, trilha, proximaOrdem]);

  const salvar = useMutation({
    mutationFn: async () => {
      const t = semTravessao(titulo.trim());
      if (t.length < 2) throw new Error("Dê um título à trilha.");
      if (!SLUG_VALIDO.test(slug)) throw new Error("Endereço: use de 2 a 80 letras minúsculas, números e hífens.");
      const dados = {
        titulo: t, slug, descricao: semTravessao(descricao.trim()) || null, certificado, publicado,
        ordem: inteiroOpcional(ordem, "Ordem", -100000, 100000) ?? 0,
      };
      const tb = supabase.from("formacao_trilhas" as any);
      const { error } = trilha ? await tb.update(dados).eq("id", trilha.id) : await tb.insert(dados);
      if (error) throw error.code === "23505" ? new Error("Já existe uma trilha com esse endereço.") : error;
    },
    onSuccess: () => { toast.success(trilha ? "Trilha salva." : "Trilha criada. Agora adicione os conteúdos."); invalidar(); onFechar(); },
    onError: toastErro,
  });
  const excluir = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("formacao_trilhas" as any).delete().eq("id", trilha!.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Trilha excluída."); setApagar(false); invalidar(); onFechar(); },
    onError: toastErro,
  });

  return (
    <>
      <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] max-w-lg overflow-y-auto rounded-[14px] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{trilha ? "Editar trilha" : "Nova trilha"}</DialogTitle>
            <DialogDescription>Os conteúdos e a ordem você monta no cartão da trilha.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
            <Campo rotulo="Título" obrigatorio>
              <Input value={titulo} required onChange={(e) => { setTitulo(e.target.value); if (!slugTocado) setSlug(paraSlug(e.target.value)); }} />
            </Campo>
            <Campo rotulo="Endereço" obrigatorio dica="Aparece no link da trilha.">
              <Input value={slug} onChange={(e) => { setSlugTocado(true); setSlug(e.target.value.toLowerCase()); }} />
            </Campo>
            <Campo rotulo="Descrição">
              <Textarea rows={2} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
            </Campo>
            <div className="grid gap-3 rounded-[10px] border border-white/10 p-3 sm:grid-cols-2">
              <Interruptor id="t-pub" rotulo="Publicada" dica="Aparece na Formação." valor={publicado} onChange={setPublicado} />
              <Interruptor id="t-cert" rotulo="Certificado" dica="Liberado ao concluir tudo." valor={certificado} onChange={setCertificado} />
            </div>
            <Campo rotulo="Ordem" dica="Menor vem antes.">
              <Input inputMode="numeric" value={ordem} onChange={(e) => setOrdem(e.target.value.replace(/[^\d-]/g, ""))} className="w-28" />
            </Campo>
            <DialogFooter className="gap-2 pt-2 sm:justify-between">
              {trilha ? (
                <Button type="button" variant="ghost" className="text-red-300 hover:text-red-300" onClick={() => setApagar(true)}><Trash2 aria-hidden /> Excluir</Button>
              ) : <span />}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
                <Button type="submit" disabled={salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" aria-hidden />} {trilha ? "Salvar" : "Criar trilha"}</Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={apagar} onOpenChange={setApagar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a trilha "{trilha?.titulo}"?</AlertDialogTitle>
            <AlertDialogDescription>Os conteúdos continuam na biblioteca, mas os certificados já emitidos desta trilha deixam de valer. Para tirar do ar sem perder nada, despublique.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={excluir.isPending}
              onClick={(e) => { e.preventDefault(); excluir.mutate(); }}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
