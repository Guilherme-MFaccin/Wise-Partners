import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toastErro } from "@/lib/erros";
import { urlImagemEmpresa } from "@/lib/imagens";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { CorDaMarca } from "@/components/portal/CorDaMarca";
import { useMeuParceiro } from "@/components/portal/dados";

// Logo e cores (25/12/2026): saiu de Indicar. É configuração, a pessoa mexe uma vez.
export default function Marca() {
  const { perfil } = useAuth();
  const pid = perfil?.parceiro_id ?? null;
  const qc = useQueryClient();
  const q = useMeuParceiro();
  const [enviando, setEnviando] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const p = q.data;
  const logo = urlImagemEmpresa(p?.logo_caminho ?? null);

  async function trocarLogo(f: File | undefined) {
    if (!f || !pid) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type)) return toast.error("Use uma imagem PNG, JPG, WebP ou SVG.");
    if (f.size > 1024 * 1024) return toast.error("O logo precisa ter até 1 MB.");
    setEnviando(true);
    const ext = f.name.split(".").pop()?.toLowerCase() || "png";
    const caminho = `${pid}/logo-${Date.now()}.${ext}`;
    const up = await supabase.storage.from("logos").upload(caminho, f, { contentType: f.type, upsert: true });
    if (up.error) { setEnviando(false); return toastErro(up.error); }
    const { error } = await supabase.rpc("definir_logo_parceiro", { p_parceiro: pid, p_caminho: caminho });
    setEnviando(false);
    if (error) return toastErro(error);
    toast.success("Logo atualizado.");
    qc.invalidateQueries({ queryKey: ["portal-parceiro"] });
    qc.invalidateQueries({ queryKey: ["comunidade"] });
  }

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <Cabecalho titulo="Logo e cores" descricao="O que o seu cliente vê quando abre o seu link?" />
      {q.isLoading ? <EsqueletoTela blocos={["h-36", "h-64"]} /> : q.error || !p ? <ErroCarga erro={q.error ?? "Empresa não encontrada."} aoTentar={() => q.refetch()} /> : (
        <div className="space-y-5">
          <section aria-labelledby="t-logo" className="flex flex-wrap items-center gap-4 rounded-[22px] border border-border bg-card p-5">
            <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-border bg-puro p-2">
              {logo ? <img src={logo} alt={`Logo da ${p.nome_fantasia}`} className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-neutral-500">Sem logo</span>}
            </div>
            <div className="min-w-40 flex-1">
              <h2 id="t-logo" className="text-lg font-semibold">Logo</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Imagem de até 1 MB.</p>
            </div>
            <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" aria-label="Arquivo do logo" onChange={(e) => { trocarLogo(e.target.files?.[0]); e.target.value = ""; }} />
            <Button variant="outline" disabled={enviando} onClick={() => arquivo.current?.click()}>{enviando ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}{logo ? "Trocar" : "Enviar"}</Button>
          </section>
          {perfil?.is_responsavel_parceiro ? <CorDaMarca parceiroId={p.id} nome={p.nome_fantasia} logo={logo ?? null} />
            : <p className="px-1 text-sm text-muted-foreground">As cores são escolhidas por quem responde pela parceria na sua empresa.</p>}
        </div>
      )}
    </div>
  );
}
