import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, Loader2, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Campo } from "@/components/parceiros/ui";
import { ok, toastErro } from "@/lib/erros";
import { semTravessao } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EsqueletoLinhas } from "../Partes";
import { inteiroOpcional, useInvalidarFormacao, validarConfig } from "./comum";
import { Interruptor } from "./ConteudoDialog";

type Autoavaliacao = {
  id: string; slug: string; titulo: string; objetivo: string | null; minutos: number | null; modo: "soma" | "percentual";
  config: Record<string, any>; publicado: boolean; ordem: number; updated_at: string;
};

export function useAutoavaliacoesGestao() {
  return useQuery({
    queryKey: ["formacao", "autoavaliacoes"],
    queryFn: async () =>
      ok(await supabase.from("diagnosticos_rapidos" as any)
        .select("id, slug, titulo, objetivo, minutos, modo, config, publicado, ordem, updated_at").order("ordem")) as unknown as Autoavaliacao[],
  });
}

// Aba Autoavaliações da Gestão: nome, descrição, se está ativa e a configuração (perguntas, pontos e níveis) em JSON.
// As perguntas são lidas pela função responder_diagnostico_rapido; a validação aqui segue o mesmo formato.
export function AbaAutoavaliacoes() {
  const q = useAutoavaliacoesGestao();
  const invalidar = useInvalidarFormacao();
  const [editando, setEditando] = useState<Autoavaliacao | null>(null);

  const ativar = useMutation({
    mutationFn: async ({ id, publicado }: { id: string; publicado: boolean }) => {
      const { error } = await supabase.from("diagnosticos_rapidos" as any).update({ publicado }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => toast.success(v.publicado ? "Autoavaliação ativa nas Ferramentas." : "Autoavaliação desativada."),
    onSettled: invalidar,
    onError: toastErro,
  });

  if (q.isLoading) return <EsqueletoLinhas n={2} />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const lista = q.data ?? [];

  return (
    <div className="space-y-4">
      {lista.length === 0 ? (
        <Vazio titulo="Nenhuma autoavaliação cadastrada">As autoavaliações rápidas das Ferramentas são carregadas pela Wise no banco e aparecem aqui para edição.</Vazio>
      ) : (
        <ul className="divide-y divide-white/10 overflow-hidden rounded-[14px] border border-white/10 bg-card sombra-cartao">
          {lista.map((a) => {
            const v = validarConfig(JSON.stringify(a.config ?? {}));
            return (
              <li key={a.id} className="flex items-center gap-3 px-3 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => setEditando(a)} className="block max-w-full truncate rounded-[4px] text-left text-[0.9375rem] font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {a.titulo}
                  </button>
                  {a.objetivo && <p className="mt-0.5 line-clamp-2 text-[0.8125rem] text-muted-foreground">{a.objetivo}</p>}
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {a.publicado ? <Pilula tom="menta">Ativa</Pilula> : <Pilula>Inativa</Pilula>}
                    <Pilula>{v.perguntas} {v.perguntas === 1 ? "pergunta" : "perguntas"}</Pilula>
                    <Pilula>{v.niveis} {v.niveis === 1 ? "nível" : "níveis"}</Pilula>
                    <Pilula>{a.modo === "percentual" ? "Nota de 0 a 100" : "Soma dos pontos"}</Pilula>
                    {v.erros.length > 0 && <Pilula tom="perigo">Configuração com problema</Pilula>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                  <Switch checked={a.publicado} aria-label={a.publicado ? `Desativar ${a.titulo}` : `Ativar ${a.titulo}`}
                    onCheckedChange={(p) => ativar.mutate({ id: a.id, publicado: p })} />
                  <Button variant="ghost" size="icon" aria-label={`Editar ${a.titulo}`} onClick={() => setEditando(a)}><Pencil aria-hidden /></Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <AutoavaliacaoDialog a={editando} onFechar={() => setEditando(null)} />
    </div>
  );
}

function AutoavaliacaoDialog({ a, onFechar }: { a: Autoavaliacao | null; onFechar: () => void }) {
  const invalidar = useInvalidarFormacao();
  const [titulo, setTitulo] = useState("");
  const [objetivo, setObjetivo] = useState("");
  const [minutos, setMinutos] = useState("");
  const [modo, setModo] = useState<"soma" | "percentual">("soma");
  const [publicado, setPublicado] = useState(true);
  const [config, setConfig] = useState("");

  useEffect(() => {
    if (!a) return;
    setTitulo(a.titulo);
    setObjetivo(a.objetivo ?? "");
    setMinutos(a.minutos != null ? String(a.minutos) : "");
    setModo(a.modo);
    setPublicado(a.publicado);
    setConfig(JSON.stringify(a.config ?? {}, null, 2));
  }, [a]);

  const v = useMemo(() => validarConfig(config), [config]);

  const salvar = useMutation({
    mutationFn: async () => {
      if (titulo.trim().length < 2) throw new Error("Dê um nome à autoavaliação.");
      if (v.erros.length) throw new Error("Corrija a configuração antes de salvar.");
      const { error } = await supabase.from("diagnosticos_rapidos" as any).update({
        titulo: semTravessao(titulo.trim()), objetivo: semTravessao(objetivo.trim()) || null, minutos: inteiroOpcional(minutos, "Minutos", 0, 600),
        modo, publicado, config: v.valor,
      }).eq("id", a!.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Autoavaliação salva. As próximas respostas já usam esta versão."); invalidar(); onFechar(); },
    onError: toastErro,
  });

  return (
    <Dialog open={!!a} onOpenChange={(x) => !x && onFechar()}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] max-w-2xl overflow-y-auto rounded-[14px] p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Editar autoavaliação</DialogTitle>
          <DialogDescription>Mudanças valem para as próximas respostas. As já dadas guardam o resultado da época.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
          <Campo rotulo="Nome" obrigatorio><Input value={titulo} onChange={(e) => setTitulo(e.target.value)} required /></Campo>
          <Campo rotulo="Descrição" dica="O que a empresa descobre ao responder.">
            <Textarea rows={2} value={objetivo} onChange={(e) => setObjetivo(e.target.value)} />
          </Campo>
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Minutos para responder">
              <Input inputMode="numeric" value={minutos} onChange={(e) => setMinutos(e.target.value.replace(/\D/g, ""))} />
            </Campo>
            <Campo rotulo="Nota">
              <Select value={modo} onValueChange={(x) => setModo(x as "soma" | "percentual")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="soma">Soma dos pontos</SelectItem>
                  <SelectItem value="percentual">De 0 a 100</SelectItem>
                </SelectContent>
              </Select>
            </Campo>
            <div className="flex items-end pb-1.5">
              <Interruptor id="aa-pub" rotulo="Ativa" dica="Aparece nas Ferramentas." valor={publicado} onChange={setPublicado} />
            </div>
          </div>
          <Campo rotulo="Configuração (JSON)"
            dica={'Perguntas em "questions" (id, text, pillar, options com label e score), níveis em "levels" (min, label, summary) e pilares em "pillars" (id, label).'}>
            <Textarea value={config} onChange={(e) => setConfig(e.target.value)} rows={14} spellCheck={false}
              aria-invalid={v.erros.length > 0} aria-describedby="aa-validacao"
              className={cn("font-mono text-[0.8125rem] leading-relaxed", v.erros.length > 0 && "border-destructive focus-visible:ring-destructive")} />
          </Campo>
          <div id="aa-validacao" role="status" aria-live="polite" className="flex items-start justify-between gap-3">
            {v.erros.length ? (
              <ul className="space-y-1 text-[0.8125rem] text-red-300">
                {v.erros.slice(0, 5).map((e) => <li key={e} className="flex gap-1.5"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{e}</li>)}
                {v.erros.length > 5 && <li className="pl-5">E mais {v.erros.length - 5}.</li>}
              </ul>
            ) : (
              <p className="flex items-center gap-1.5 text-[0.8125rem] text-menta-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                Configuração válida: {v.perguntas} perguntas, {v.niveis} níveis{v.pilares ? `, ${v.pilares} pilares` : ""}.
              </p>
            )}
            {v.valor !== null && (
              <Button type="button" variant="ghost" size="sm" className="shrink-0" onClick={() => setConfig(JSON.stringify(v.valor, null, 2))}>Arrumar recuo</Button>
            )}
          </div>
          <DialogFooter className="flex-col-reverse gap-2 pt-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvar.isPending || v.erros.length > 0}>{salvar.isPending && <Loader2 className="animate-spin" aria-hidden />} Salvar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
