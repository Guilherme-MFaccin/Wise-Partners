import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Folha } from "@/components/kit/Folha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ok, toastErro } from "@/lib/erros";
import { data, semTravessao } from "@/lib/formato";

// A empresa aparece na Comunidade? (migração 113) Ela mesma escolhe no portal; quando responde por conversa, o gerente registra aqui, com o nome
// de quem respondeu.
const Escolha = z.object({ aparece_comunidade: z.boolean(), comunidade_aceite_em: z.string().nullable(), comunidade_aceite_por: z.string().nullable() });

export function EscolhaComunidade({ parceiroId, empresa }: { parceiroId: string; empresa: string }) {
  const { isParcerias, cuidaDaRotina } = useAuth();
  const [aberto, setAberto] = useState(false);
  const q = useQuery({
    queryKey: ["parceiro", parceiroId, "escolha-comunidade"],
    queryFn: async () => Escolha.parse(ok(await supabase.from("parceiros").select("aparece_comunidade, comunidade_aceite_em, comunidade_aceite_por" as "*").eq("id", parceiroId).single())),
  });
  if (q.isLoading) return <Carregando texto="Carregando a escolha" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const e = q.data!;
  return (
    <section aria-labelledby="t-escolha" className="mb-4 flex flex-col gap-4 rounded-[18px] border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h3 id="t-escolha" className="flex flex-wrap items-center gap-2.5 font-semibold">{e.aparece_comunidade ? "Aparece na Comunidade" : "Não aparece na Comunidade"}{!e.comunidade_aceite_em && <Pilula tom="alerta">Falta a resposta</Pilula>}</h3>
        <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
          {e.comunidade_aceite_em ? `Resposta de ${e.comunidade_aceite_por ?? "alguém da empresa"}, em ${data(e.comunidade_aceite_em)}.` : "A empresa ainda não disse se quer aparecer. Ela escolhe no portal, em Minha empresa, ou você registra o que ela responder."}
        </p>
      </div>
      {isParcerias && cuidaDaRotina && <Button variant="outline" className="h-11 shrink-0" onClick={() => setAberto(true)}>{e.comunidade_aceite_em ? "Mudar a resposta" : "Registrar a resposta"}</Button>}
      {aberto && <Registrar parceiroId={parceiroId} empresa={empresa} aparece={e.aparece_comunidade} aoFechar={() => setAberto(false)} />}
    </section>
  );
}

function Registrar({ parceiroId, empresa, aparece: inicial, aoFechar }: { parceiroId: string; empresa: string; aparece: boolean; aoFechar: () => void }) {
  const qc = useQueryClient();
  const [aparece, setAparece] = useState(inicial);
  const [nome, setNome] = useState("");
  const salvar = useMutation({
    mutationFn: async () => { ok(await supabase.rpc("comunidade_registrar_aceite" as any, { p_parceiro: parceiroId, p_aparece: aparece, p_nome: semTravessao(nome.trim()) } as any)); },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["parceiro", parceiroId] }); qc.invalidateQueries({ queryKey: ["catalogo"] });
      toast.success("Resposta registrada."); aoFechar();
    },
    onError: toastErro,
  });
  const pronto = nome.trim().length >= 2;
  return (
    <Dialog open onOpenChange={(v) => { if (!v && !salvar.isPending) aoFechar(); }}>
      <Folha>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (pronto) salvar.mutate(); }}>
          <DialogHeader className="text-left">
            <DialogTitle>{empresa} quer aparecer na Comunidade?</DialogTitle>
            <DialogDescription>A página mostra o nome, a logo e o que a empresa faz. Diagnóstico, plano e vendas não aparecem.</DialogDescription>
          </DialogHeader>
          <RadioGroup value={aparece ? "sim" : "nao"} onValueChange={(v) => setAparece(v === "sim")} aria-label="Resposta da empresa" className="gap-2">
            {([["sim", "Sim, pode aparecer"], ["nao", "Não quer aparecer"]] as const).map(([v, r]) => (
              <Label key={v} htmlFor={`com-${v}`} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[14px] border border-border px-4 text-[0.9375rem] font-medium has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
                <RadioGroupItem value={v} id={`com-${v}`} />{r}
              </Label>
            ))}
          </RadioGroup>
          <div className="space-y-1.5">
            <Label htmlFor="com-nome">Quem respondeu pela empresa</Label>
            <Input id="com-nome" className="h-11" value={nome} maxLength={160} placeholder="Nome e sobrenome" onChange={(e) => setNome(e.target.value)} />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" className="h-11" disabled={salvar.isPending} onClick={aoFechar}>Cancelar</Button>
            <Button type="submit" className="h-11" disabled={!pronto || salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" aria-hidden />} Registrar</Button>
          </DialogFooter>
        </form>
      </Folha>
    </Dialog>
  );
}
