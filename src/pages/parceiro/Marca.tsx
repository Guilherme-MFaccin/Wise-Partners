import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { enviarImagemEmpresa } from "@/lib/enviarImagem";
import { urlImagemEmpresa } from "@/lib/imagens";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { SuperficieMarca } from "@/components/catalogo/SuperficieMarca";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { TrocarImagem } from "@/components/kit/NoLugar";
import { CorDaMarca } from "@/components/portal/CorDaMarca";
import { useMeuParceiro } from "@/components/portal/dados";

// Identidade visual da empresa (27/12/2026): o banner e o logo são trocados em cima da própria capa; as cores ficam logo abaixo.
export default function Marca() {
  const { perfil } = useAuth();
  const pid = perfil?.parceiro_id ?? null;
  const qc = useQueryClient();
  const q = useMeuParceiro();
  const p = q.data;

  async function trocar(tipo: "logo" | "banner", f: File) {
    const caminho = await enviarImagemEmpresa(pid!, f, tipo, tipo === "logo" ? 600 : 1800);
    const { error } = await supabase.rpc((tipo === "logo" ? "definir_logo_parceiro" : "definir_banner_parceiro") as any, { p_parceiro: pid, p_caminho: caminho });
    if (error) throw error;
    toast.success(tipo === "logo" ? "Logo atualizado." : "Banner atualizado.");
    for (const k of ["portal-parceiro", "comunidade", "cor-marca"]) qc.invalidateQueries({ queryKey: [k] });
  }

  return (
    <div className="max-w-3xl">
      <Cabecalho titulo="Identidade visual da empresa" descricao="Como a sua marca aparece para os clientes e na Comunidade?" />
      {q.isLoading ? <EsqueletoTela blocos={["h-72", "h-64"]} /> : q.error || !p ? <ErroCarga erro={q.error ?? "Empresa não encontrada."} aoTentar={() => q.refetch()} /> : (
        <div className="space-y-6">
          <SuperficieMarca nome={p.nome_fantasia} cores={p} imagem={p.banner_caminho} reserva="/landing/equipe.webp" wise
            acao={<TrocarImagem rotulo={p.banner_caminho ? "Trocar o banner" : "Enviar um banner"} aoEscolher={(f) => trocar("banner", f)} />}>
            <div className="p-5 sm:p-8 sm:pt-24">
              <div className="flex flex-wrap items-center gap-3">
                <AvatarEmpresa nome={p.nome_fantasia} caminho={p.logo_caminho ?? null} tamanho="lg" className="size-20 rounded-[20px]" />
                <TrocarImagem rotulo={p.logo_caminho ? "Trocar o logo" : "Enviar o logo"} aoEscolher={(f) => trocar("logo", f)} />
              </div>
              <h2 className="mt-4 break-words font-display text-3xl font-bold leading-[1.05] tracking-[-0.028em] sm:text-4xl">{p.nome_fantasia}</h2>
            </div>
          </SuperficieMarca>
          <p className="text-sm text-muted-foreground">O banner fica melhor na horizontal, com 1600 pixels de largura ou mais. O logo, com fundo transparente.</p>
          {perfil?.is_responsavel_parceiro ? <CorDaMarca parceiroId={p.id} nome={p.nome_fantasia} logo={urlImagemEmpresa(p.logo_caminho ?? null)} />
            : <p className="text-sm text-muted-foreground">As cores são escolhidas pelo administrador da conta da sua empresa.</p>}
        </div>
      )}
    </div>
  );
}
