import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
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
import { FASES, duracao, useConteudos, useMetodo, useTrilhas, type Conteudo, type Etapa, type Fase, type Trilha } from "../dados";
import { EsqueletoLinhas } from "../Partes";
import { inteiroOpcional, useInvalidarFormacao } from "./comum";

type Destino = "nenhum" | "conteudo" | "trilha" | "rota";

// Aba Método da Gestão: as etapas do Método Wise em sequência, com fase, destino (aula, trilha ou endereço) e ordem.
export function AbaMetodo({ novo, onNovo, onNovoFeito }: { novo: boolean; onNovo: () => void; onNovoFeito: () => void }) {
  const metodoQ = useMetodo();
  const conteudosQ = useConteudos(true);
  const trilhasQ = useTrilhas(true);
  const invalidar = useInvalidarFormacao();
  const [editando, setEditando] = useState<Etapa | null>(null);
  const etapas = useMemo(() => metodoQ.data ?? [], [metodoQ.data]);
  const conteudos = useMemo(() => new Map((conteudosQ.data ?? []).map((c) => [c.id, c])), [conteudosQ.data]);
  const trilhas = useMemo(() => new Map((trilhasQ.data ?? []).map((t) => [t.id, t])), [trilhasQ.data]);
  const fechar = () => { setEditando(null); onNovoFeito(); };

  // Troca a posição de duas etapas vizinhas (a posição é única: passa por um valor provisório)
  const trocar = useMutation({
    mutationFn: async ([a, b]: [Etapa, Etapa]) => {
      const t = () => supabase.from("formacao_metodo" as any);
      const tmp = -1 - Math.floor(Math.random() * 1_000_000);
      for (const [id, pos] of [[a.id, tmp], [b.id, a.posicao], [a.id, b.posicao]] as const) {
        const { error } = await t().update({ posicao: pos }).eq("id", id);
        if (error) throw error;
      }
    },
    onSettled: invalidar,
    onError: toastErro,
  });

  if (metodoQ.isLoading) return <EsqueletoLinhas n={6} />;
  if (metodoQ.error) return <ErroCarga erro={metodoQ.error} aoTentar={() => metodoQ.refetch()} />;

  function destino(e: Etapa) {
    if (e.conteudo_id) return `Aula: ${conteudos.get(e.conteudo_id)?.titulo ?? "removida"}`;
    if (e.trilha_id) return `Trilha: ${trilhas.get(e.trilha_id)?.titulo ?? "removida"}`;
    if (e.rota) return `Endereço: ${e.rota}`;
    return "Sem destino";
  }

  const proximaPosicao = etapas.reduce((m, e) => Math.max(m, e.posicao), 0) + 1;

  return (
    <div className="space-y-4">
      {etapas.length === 0 ? (
        <Vazio titulo="Nenhuma etapa no Método">
          O Método Wise é a ordem sugerida para a empresa organizar o comercial, em quatro fases.
          <div className="mt-4"><Button onClick={onNovo}><Plus aria-hidden /> Nova etapa</Button></div>
        </Vazio>
      ) : (
        <ol className="divide-y divide-white/10 overflow-hidden rounded-[14px] border border-white/10 bg-card sombra-cartao" aria-busy={trocar.isPending}>
          {etapas.map((e, i) => {
            const novaFase = i === 0 || etapas[i - 1].fase !== e.fase;
            return (
              <li key={e.id}>
                {novaFase && (
                  <p className="bg-white/[0.03] px-4 py-2 text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground sm:px-5">{e.fase}</p>
                )}
                <div className="flex items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-5">
                  <span className="w-6 shrink-0 text-right text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                  <button type="button" onClick={() => setEditando(e)} className="min-w-0 flex-1 rounded-[4px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="block truncate text-sm font-semibold hover:underline">{e.titulo}</span>
                    <span className="block truncate text-xs text-muted-foreground">{[destino(e), duracao(e.minutos)].filter(Boolean).join(" · ")}</span>
                  </button>
                  <div className="flex shrink-0">
                    <Button variant="ghost" size="icon" aria-label="Subir" disabled={i === 0 || trocar.isPending} onClick={() => trocar.mutate([e, etapas[i - 1]])}><ArrowUp aria-hidden /></Button>
                    <Button variant="ghost" size="icon" aria-label="Descer" disabled={i === etapas.length - 1 || trocar.isPending} onClick={() => trocar.mutate([e, etapas[i + 1]])}><ArrowDown aria-hidden /></Button>
                    <Button variant="ghost" size="icon" aria-label={`Editar ${e.titulo}`} onClick={() => setEditando(e)}><Pencil aria-hidden /></Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {etapas.some((e, i) => i > 0 && FASES.indexOf(e.fase) < FASES.indexOf(etapas[i - 1].fase)) && (
        <p role="status" className="rounded-[10px] bg-warning/10 px-3 py-2 text-[0.8125rem] text-warning">
          Há etapas fora da ordem das fases (Diagnosticar, Planejar, Estruturar, Escalar). Para a empresa, elas aparecem agrupadas pela fase.
        </p>
      )}
      <EtapaDialog aberto={novo || !!editando} etapa={editando} proximaPosicao={proximaPosicao}
        conteudos={conteudosQ.data ?? []} trilhas={trilhasQ.data ?? []} onFechar={fechar} />
    </div>
  );
}

function EtapaDialog({ aberto, etapa, proximaPosicao, conteudos, trilhas, onFechar }: {
  aberto: boolean; etapa: Etapa | null; proximaPosicao: number; conteudos: Conteudo[]; trilhas: Trilha[]; onFechar: () => void;
}) {
  const invalidar = useInvalidarFormacao();
  const [fase, setFase] = useState<Fase>("Diagnosticar");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState<Destino>("nenhum");
  const [alvo, setAlvo] = useState("");
  const [rota, setRota] = useState("");
  const [minutos, setMinutos] = useState("");
  const [apagar, setApagar] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setFase(etapa?.fase ?? "Diagnosticar");
    setTitulo(etapa?.titulo ?? "");
    setDescricao(etapa?.descricao ?? "");
    setTipo(etapa?.conteudo_id ? "conteudo" : etapa?.trilha_id ? "trilha" : etapa?.rota ? "rota" : "nenhum");
    setAlvo(etapa?.conteudo_id ?? etapa?.trilha_id ?? "");
    setRota(etapa?.rota ?? "");
    setMinutos(etapa?.minutos != null ? String(etapa.minutos) : "");
  }, [aberto, etapa]);

  const salvar = useMutation({
    mutationFn: async () => {
      const t = semTravessao(titulo.trim());
      if (t.length < 2) throw new Error("Dê um título à etapa.");
      if ((tipo === "conteudo" || tipo === "trilha") && !alvo) throw new Error(tipo === "conteudo" ? "Escolha a aula." : "Escolha a trilha.");
      if (tipo === "rota" && !/^\/\S*$/.test(rota.trim())) throw new Error("O endereço começa com /, como /parceiro/ferramentas.");
      const dados = {
        fase, titulo: t, descricao: semTravessao(descricao.trim()) || null,
        conteudo_id: tipo === "conteudo" ? alvo : null, trilha_id: tipo === "trilha" ? alvo : null, rota: tipo === "rota" ? rota.trim() : null,
        minutos: inteiroOpcional(minutos, "Duração", 0, 10000),
      };
      const tb = supabase.from("formacao_metodo" as any);
      const { error } = etapa ? await tb.update(dados).eq("id", etapa.id) : await tb.insert({ ...dados, posicao: proximaPosicao });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(etapa ? "Etapa salva." : "Etapa criada no fim do Método."); invalidar(); onFechar(); },
    onError: toastErro,
  });
  const excluir = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("formacao_metodo" as any).delete().eq("id", etapa!.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Etapa excluída."); setApagar(false); invalidar(); onFechar(); },
    onError: toastErro,
  });

  return (
    <>
      <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] max-w-lg overflow-y-auto rounded-[14px] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{etapa ? "Editar etapa" : "Nova etapa"}</DialogTitle>
            <DialogDescription>Etapa nova entra no fim. Use as setas da lista para mudar a ordem.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
            <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
              <Campo rotulo="Fase">
                <Select value={fase} onValueChange={(v) => setFase(v as Fase)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{FASES.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                </Select>
              </Campo>
              <Campo rotulo="Minutos">
                <Input inputMode="numeric" value={minutos} onChange={(e) => setMinutos(e.target.value.replace(/\D/g, ""))} />
              </Campo>
            </div>
            <Campo rotulo="Título" obrigatorio dica="Comece com um verbo, como Desenhar o funil.">
              <Input value={titulo} required onChange={(e) => setTitulo(e.target.value)} />
            </Campo>
            <Campo rotulo="Descrição">
              <Textarea rows={2} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
            </Campo>
            <Campo rotulo="Leva para">
              <Select value={tipo} onValueChange={(v) => { setTipo(v as Destino); setAlvo(""); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Nada, só a orientação</SelectItem>
                  <SelectItem value="conteudo">Uma aula ou material</SelectItem>
                  <SelectItem value="trilha">Uma trilha</SelectItem>
                  <SelectItem value="rota">Um endereço do portal</SelectItem>
                </SelectContent>
              </Select>
            </Campo>
            {tipo === "conteudo" && (
              <Campo rotulo="Aula ou material">
                <Select value={alvo} onValueChange={setAlvo}>
                  <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
                  <SelectContent>{conteudos.map((c) => <SelectItem key={c.id} value={c.id}>{[c.codigo, c.titulo].filter(Boolean).join(" ")}</SelectItem>)}</SelectContent>
                </Select>
              </Campo>
            )}
            {tipo === "trilha" && (
              <Campo rotulo="Trilha">
                <Select value={alvo} onValueChange={setAlvo}>
                  <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
                  <SelectContent>{trilhas.map((t) => <SelectItem key={t.id} value={t.id}>{t.titulo}</SelectItem>)}</SelectContent>
                </Select>
              </Campo>
            )}
            {tipo === "rota" && (
              <Campo rotulo="Endereço" dica="Da área da empresa, como /parceiro/ferramentas. No time da Wise ele vira o endereço equivalente.">
                <Input value={rota} onChange={(e) => setRota(e.target.value)} placeholder="/parceiro/ferramentas" />
              </Campo>
            )}
            <DialogFooter className="gap-2 pt-2 sm:justify-between">
              {etapa ? (
                <Button type="button" variant="ghost" className="text-red-300 hover:text-red-300" onClick={() => setApagar(true)}><Trash2 aria-hidden /> Excluir</Button>
              ) : <span />}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
                <Button type="submit" disabled={salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" aria-hidden />} {etapa ? "Salvar" : "Criar etapa"}</Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={apagar} onOpenChange={setApagar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a etapa "{etapa?.titulo}"?</AlertDialogTitle>
            <AlertDialogDescription>Quem já marcou esta etapa como feita perde a marcação.</AlertDialogDescription>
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
