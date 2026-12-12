import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ok, toastErro } from "@/lib/erros";
import { corValida } from "@/lib/marca";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Cor da marca do parceiro (white label, 11/12/2026): entra no lugar do menta na página do link, no formulário,
// no login e no portal de quem chegou pelo link. O contraste é ajustado sozinho em cada aparência (src/lib/marca.ts).
// Só o responsável pela parceria muda (definir_cores_parceiro confere).
export function CorDaMarca({ parceiroId, nome, logo }: { parceiroId: string; nome: string; logo: string | null }) {
  const qc = useQueryClient();
  const corQ = useQuery({
    queryKey: ["cor-marca", parceiroId],
    queryFn: async () => {
      const r = ok<any>(await supabase.from("parceiros").select("cor_principal").eq("id", parceiroId).single()) as { cor_principal: string | null };
      return r.cor_principal;
    },
  });
  const [cor, setCor] = useState("");
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (corQ.data !== undefined) setCor(corQ.data ?? ""); }, [corQ.data]);

  const valida = cor === "" || corValida(cor);
  const mudou = (corQ.data ?? "") !== cor;

  async function salvar(valor: string) {
    if (valor !== "" && !corValida(valor)) return;
    setSalvando(true);
    const { error } = await supabase.rpc("definir_cores_parceiro" as never, { p_principal: valor, p_destaque: null, p_parceiro: parceiroId } as never);
    setSalvando(false);
    if (error) return toastErro(error);
    toast.success(valor ? "Cor da marca salva." : "Voltou para as cores da Wise.");
    setCor(valor);
    qc.invalidateQueries({ queryKey: ["cor-marca", parceiroId] });
    qc.invalidateQueries({ queryKey: ["marca-atual"] });
  }

  return (
    <section className="rounded-[18px] border border-white/10 bg-card p-5" aria-labelledby="cor-marca-titulo">
      <h2 id="cor-marca-titulo" className="font-semibold">A sua marca para os seus clientes</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Quem chega pelo seu link vê a página, o formulário e o portal com o logo e a cor da {nome}, ao lado da Wise Makers.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="cor-marca">Cor principal</Label>
          <div className="flex items-center gap-2">
            <input type="color" aria-label="Escolher a cor" value={corValida(cor) ? cor : "#000000"} onChange={(e) => setCor(e.target.value)}
              className="h-10 w-12 cursor-pointer rounded-[10px] border border-white/10 bg-transparent p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            <Input id="cor-marca" value={cor} onChange={(e) => setCor(e.target.value.trim())} placeholder="#2563EB" maxLength={7}
              className="w-32 font-mono" aria-invalid={!valida} aria-describedby="cor-marca-ajuda" />
          </div>
          <p id="cor-marca-ajuda" className={valida ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>
            {valida ? "Em hexadecimal, como no manual da marca." : "Use o formato #RRGGBB."}
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-[12px] border border-white/10 px-3 py-2" aria-hidden="true">
          {logo && <img src={logo} alt="" className="h-6 w-auto max-w-[90px] object-contain" />}
          <span className="rounded-full px-3 py-1 text-xs font-semibold text-puro" style={{ backgroundColor: corValida(cor) ? cor : undefined }}>
            {corValida(cor) ? "Exemplo" : "Cor da Wise"}
          </span>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" disabled={!valida || !mudou || salvando || corQ.isLoading} onClick={() => salvar(cor)}>
          {salvando && <Loader2 className="animate-spin" />} Salvar cor
        </Button>
        {(corQ.data ?? "") !== "" && (
          <Button size="sm" variant="ghost" disabled={salvando} onClick={() => salvar("")}>Usar as cores da Wise</Button>
        )}
      </div>
      {!logo && <p className="mt-3 text-xs text-muted-foreground">Envie também o logo acima: sem ele, os clientes veem só a cor.</p>}
    </section>
  );
}
