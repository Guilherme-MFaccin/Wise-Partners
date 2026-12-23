import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Logo } from "@/components/comum/Logo";
import { CAPA_PAGINA_CLIENTE } from "@/components/landing/Blocos";
import { LogoParceiro } from "@/components/landing/ClienteParceiro";
import { ok } from "@/lib/erros";
import { urlImagemEmpresa } from "@/lib/imagens";
import { estiloDaMarca, type Marca } from "@/lib/marca";
import { PADRAO_CLIENTE } from "@/lib/paginas";
import { cn } from "@/lib/utils";

function useMinhaMarca() {
  const { perfil } = useAuth();
  return useQuery({
    enabled: !!perfil?.parceiro_id, queryKey: ["cor-marca", perfil?.parceiro_id, "previa"], staleTime: 60_000,
    queryFn: async (): Promise<Marca> => {
      const p = ok<any>(await supabase.from("parceiros").select("nome_fantasia, logo_caminho, logo_negativo_caminho, cor_principal, cor_destaque, cor_fundo")
        .eq("id", perfil!.parceiro_id).single()) as Record<string, string | null>;
      return {
        nome: p.nome_fantasia ?? "", logo_url: urlImagemEmpresa(p.logo_caminho), logo_negativo_url: urlImagemEmpresa(p.logo_negativo_caminho),
        cor_principal: p.cor_principal, cor_destaque: p.cor_destaque, cor_fundo: p.cor_fundo,
      };
    },
  });
}

// O topo da página do parceiro (/c/código) em miniatura, com o logo e as cores da empresa. É desenhada aqui, e não aberta num
// quadro, porque abrir a página de verdade contaria uma visita. Só imagem: quem usa põe o nome no link ou no botão em volta.
export function PreviaPagina({ className }: { className?: string }) {
  const { data: marca } = useMinhaMarca();
  return (
    <div aria-hidden style={estiloDaMarca(marca) as CSSProperties}
      className={cn("dark flex aspect-[4/3] flex-col overflow-hidden rounded-[18px] border border-border bg-background p-[6%] text-foreground sm:aspect-[16/10] md:aspect-[2/1] lg:aspect-[16/10]", className)}>
      <div className="flex min-h-9 items-center gap-2.5">
        {marca && <LogoParceiro marca={marca} className="max-w-[55%] shrink truncate text-base" />}
        <span className="flex items-center gap-2 border-l border-border pl-2.5 text-xs text-muted-foreground">com <Logo className="h-4" /></span>
      </div>
      <div className="grid flex-1 grid-cols-[1.1fr_1fr] items-center gap-[6%]">
        <div>
          <p className="text-balance font-display text-lg font-bold leading-[1.12] tracking-[-0.02em] sm:text-2xl">{PADRAO_CLIENTE.secoes.topo.titulo}</p>
          <span className="mt-3 inline-block whitespace-nowrap rounded-full bg-primary px-2.5 py-1.5 text-[0.625rem] font-semibold sm:px-3 sm:text-[0.6875rem] text-primary-foreground">{PADRAO_CLIENTE.secoes.topo.botao}</span>
        </div>
        <span className="relative block overflow-hidden rounded-[10px]">
          <img src={CAPA_PAGINA_CLIENTE} alt="" width={1280} height={720} decoding="async" className="aspect-video w-full object-cover" />
          <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-primary text-primary-foreground"><Play className="ml-0.5 size-4 fill-current" /></span>
        </span>
      </div>
    </div>
  );
}
