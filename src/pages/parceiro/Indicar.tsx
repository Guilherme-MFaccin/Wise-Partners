import { useRef, useState } from "react";
import { urlImagemEmpresa } from "@/lib/imagens";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Copy, ImagePlus, Loader2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok, toastErro } from "@/lib/erros";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { useMeuParceiro } from "@/components/portal/dados";
import { NovaIndicacaoDialog } from "@/components/portal/NovaIndicacaoDialog";
import { CorDaMarca } from "@/components/portal/CorDaMarca";

// Indicar (28/11/2026): um botão para copiar o link de afiliado, o logo da empresa e o registro de indicação. Mais nada.
// Quem entrou pelo link fica em Minhas indicações.
export default function Indicar() {
  const { perfil } = useAuth();
  const pid = perfil?.parceiro_id ?? null;
  const qc = useQueryClient();
  const parceiroQ = useMeuParceiro();
  const [nova, setNova] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);

  const linkQ = useQuery({
    enabled: !!pid, queryKey: ["portal-link-cliente", pid], retry: false,
    queryFn: async () => ok<any>(await supabase.rpc("garantir_link_cliente", { p_parceiro: pid })) as string,
  });
  const logoQ = useQuery({
    enabled: !!pid, queryKey: ["portal-logo", pid],
    queryFn: async () => {
      const r = ok<any>(await supabase.from("parceiros").select("logo_caminho").eq("id", pid).single()) as { logo_caminho: string | null };
      return urlImagemEmpresa(r.logo_caminho);
    },
  });

  async function copiar() {
    if (!linkQ.data) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/c/${linkQ.data}`);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não foi possível copiar agora. Tente de novo.");
    }
  }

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
    qc.invalidateQueries({ queryKey: ["portal-logo", pid] });
    qc.invalidateQueries({ queryKey: ["comunidade"] });
  }

  const nome = parceiroQ.data?.nome_fantasia ?? "sua empresa";
  return (
    <div className="space-y-6">
      <Cabecalho titulo="Indicar" descricao="Mande o seu link para os seus clientes. Quem se cadastrar por ele fica registrado como seu." />

      <section className="rounded-[18px] border border-menta-500/30 bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Seu link de afiliado</h2>
        <p className="mt-1 text-sm text-muted-foreground">Leva o cliente para a página do diagnóstico gratuito da Wise Makers.</p>
        {linkQ.error ? (
          <div className="mt-4"><ErroCarga erro={linkQ.error} aoTentar={() => linkQ.refetch()} /></div>
        ) : (
          <Button size="lg" className="mt-4 w-full sm:w-auto" onClick={copiar} disabled={!linkQ.data}>
            {linkQ.isLoading ? <Loader2 className="animate-spin" /> : copiado ? <Check /> : <Copy />}
            {copiado ? "Link copiado" : "Copiar link de afiliado"}
          </Button>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Acompanhe quem entrou em <Link to="/parceiro/indicacoes" className="text-menta-400 hover:underline">Minhas indicações</Link>.</p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-[18px] border border-white/10 bg-card p-5">
          <h2 className="font-semibold">Registrar uma indicação</h2>
          <p className="mt-1 text-sm text-muted-foreground">Já falou com o cliente? Passe o contato e a Wise fala com ele.</p>
          <Button variant="outline" className="mt-4" onClick={() => setNova(true)}><Plus /> Registrar indicação</Button>
        </section>
        <section className="rounded-[18px] border border-white/10 bg-card p-5">
          <h2 className="font-semibold">Logo da {nome}</h2>
          <div className="mt-3 flex items-center gap-4">
            <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-white/10 bg-puro p-2">
              {logoQ.data ? <img src={logoQ.data} alt={`Logo da ${nome}`} className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-neutral-500">Sem logo</span>}
            </div>
            <div>
              <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => { trocarLogo(e.target.files?.[0]); e.target.value = ""; }} />
              <Button variant="outline" size="sm" disabled={enviando} onClick={() => arquivo.current?.click()}>
                {enviando ? <Loader2 className="animate-spin" /> : <ImagePlus />}{logoQ.data ? "Trocar" : "Enviar"}
              </Button>
              <p className="mt-1 text-xs text-muted-foreground">Aparece na sua página da Comunidade e na página e no portal de quem chega pelo seu link. Até 1 MB.</p>
            </div>
          </div>
        </section>
      </div>

      {pid && perfil?.is_responsavel_parceiro && <CorDaMarca parceiroId={pid} nome={nome} logo={logoQ.data ?? null} />}

      <NovaIndicacaoDialog aberto={nova} onClose={() => setNova(false)} />
    </div>
  );
}
