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

// Cores da marca do parceiro (white label, 11/12/2026; três cores desde 18/12/2026). A principal entra no lugar do menta na
// página do link, no formulário, no login e no portal de quem chegou pelo link. A segunda cor e a cor de fundo valem na página
// do link do cliente. O contraste é ajustado sozinho em cada aparência (src/lib/marca.ts).
// Só o responsável pela parceria muda (definir_identidade_parceiro confere).
type Cores = { cor_principal: string; cor_destaque: string; cor_fundo: string };
const VAZIAS: Cores = { cor_principal: "", cor_destaque: "", cor_fundo: "" };
const CAMPOS: { chave: keyof Cores; rotulo: string; ajuda: string; exemplo: string }[] = [
  { chave: "cor_principal", rotulo: "Cor principal", ajuda: "Botões, números e destaques.", exemplo: "#2563EB" },
  { chave: "cor_destaque", rotulo: "Segunda cor", ajuda: "Detalhes e o fundo animado. Opcional.", exemplo: "#22C55E" },
  { chave: "cor_fundo", rotulo: "Cor de fundo", ajuda: "Tom do fundo escuro da página. Opcional.", exemplo: "#0B1B5E" },
];

export function CorDaMarca({ parceiroId, nome, logo }: { parceiroId: string; nome: string; logo: string | null }) {
  const qc = useQueryClient();
  const corQ = useQuery({
    queryKey: ["cor-marca", parceiroId],
    queryFn: async () => {
      const r = ok<any>(await supabase.from("parceiros").select("cor_principal, cor_destaque, cor_fundo").eq("id", parceiroId).single()) as Record<keyof Cores, string | null>;
      return { cor_principal: r.cor_principal ?? "", cor_destaque: r.cor_destaque ?? "", cor_fundo: r.cor_fundo ?? "" } as Cores;
    },
  });
  const [cores, setCores] = useState<Cores>(VAZIAS);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (corQ.data) setCores(corQ.data); }, [corQ.data]);

  const valida = (v: string) => v === "" || corValida(v);
  const todasValidas = CAMPOS.every((c) => valida(cores[c.chave]));
  const salvo = corQ.data ?? VAZIAS;
  const mudou = CAMPOS.some((c) => salvo[c.chave] !== cores[c.chave]);
  const temAlguma = CAMPOS.some((c) => salvo[c.chave] !== "");

  async function salvar(v: Cores) {
    if (!CAMPOS.every((c) => valida(v[c.chave]))) return;
    setSalvando(true);
    const { error } = await supabase.rpc("definir_identidade_parceiro" as never,
      { p_principal: v.cor_principal, p_destaque: v.cor_destaque, p_fundo: v.cor_fundo, p_parceiro: parceiroId } as never);
    setSalvando(false);
    if (error) return toastErro(error);
    toast.success(v.cor_principal ? "Cores da marca salvas." : "Voltou para as cores da Wise.");
    setCores(v);
    qc.invalidateQueries({ queryKey: ["cor-marca", parceiroId] });
    qc.invalidateQueries({ queryKey: ["marca-atual"] });
    qc.invalidateQueries({ queryKey: ["portal-parceiro"] });
    qc.invalidateQueries({ queryKey: ["comunidade"] });
  }

  const principal = corValida(cores.cor_principal) ? cores.cor_principal : undefined;
  return (
    <section className="rounded-[18px] border border-white/10 bg-card p-5" aria-labelledby="cor-marca-titulo">
      <h2 id="cor-marca-titulo" className="font-semibold">Cores</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Quem chega pelo seu link vê a página, o formulário e o portal com o logo e as cores da {nome}, ao lado da Wise Makers.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {CAMPOS.map((c) => {
          const v = cores[c.chave];
          const ok = valida(v);
          return (
            <div key={c.chave} className="space-y-1.5">
              <Label htmlFor={`marca-${c.chave}`}>{c.rotulo}</Label>
              <div className="flex items-center gap-2">
                <input type="color" aria-label={`Escolher a ${c.rotulo.toLowerCase()}`} value={corValida(v) ? v : "#000000"}
                  onChange={(e) => setCores((x) => ({ ...x, [c.chave]: e.target.value }))}
                  className="h-10 w-12 [@media(pointer:coarse)]:h-11 shrink-0 cursor-pointer rounded-[10px] border border-white/10 bg-transparent p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                <Input id={`marca-${c.chave}`} value={v} onChange={(e) => setCores((x) => ({ ...x, [c.chave]: e.target.value.trim() }))}
                  placeholder={c.exemplo} maxLength={7} className="w-full min-w-0 font-mono" aria-invalid={!ok} aria-describedby={`marca-${c.chave}-ajuda`} />
              </div>
              <p id={`marca-${c.chave}-ajuda`} className={ok ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>
                {ok ? c.ajuda : "Use o formato #RRGGBB."}
              </p>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex w-fit items-center gap-3 rounded-[12px] border border-white/10 px-3 py-2"
        style={{ backgroundColor: corValida(cores.cor_fundo) ? cores.cor_fundo : undefined }} aria-hidden="true">
        {logo && <img src={logo} alt="" className="h-6 w-auto max-w-[90px] object-contain" />}
        <span className="rounded-full px-3 py-1 text-xs font-semibold text-puro" style={{ backgroundColor: principal }}>
          {principal ? "Exemplo" : "Cor da Wise"}
        </span>
        {corValida(cores.cor_destaque) && <span className="h-3 w-3 rounded-full" style={{ backgroundColor: cores.cor_destaque }} />}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" disabled={!todasValidas || !mudou || salvando || corQ.isLoading} onClick={() => salvar(cores)}>
          {salvando && <Loader2 className="animate-spin" />} Salvar cores
        </Button>
        {temAlguma && <Button size="sm" variant="ghost" disabled={salvando} onClick={() => salvar(VAZIAS)}>Usar as cores da Wise</Button>}
      </div>
      {!logo && <p className="mt-3 text-xs text-muted-foreground">Envie também o logo acima: sem ele, os clientes veem só as cores.</p>}
    </section>
  );
}
