import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Logo } from "@/components/comum/Logo";
import { urlImagemEmpresa } from "@/lib/imagens";
import { guardarMarca, useCoresDaMarca, type Marca } from "@/lib/marca";
import { cn } from "@/lib/utils";

// White label na área logada (11/12/2026): a empresa que chegou pelo link de um parceiro vê o portal com a logo e a
// cor desse parceiro (marca_atual no banco). O próprio parceiro vê o portal da Wise. A marca fica guardada no
// navegador para o login seguinte já abrir com a mesma cara.

type MarcaAtual = { parceiro_id: string; nome: string; logo_caminho: string | null; banner_caminho: string | null; cor_principal: string | null };

export function useMarcaDoPortal(): Marca | null {
  const { perfil } = useAuth();
  const q = useQuery({
    queryKey: ["marca-atual", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("marca_atual" as never);
      if (error) throw error;
      return (data ?? null) as MarcaAtual | null;
    },
  });
  const m = q.data;
  const deOutro = !!m && m.parceiro_id !== perfil?.parceiro_id;
  const marca: Marca | null = deOutro
    ? { nome: m!.nome, logo_url: urlImagemEmpresa(m!.logo_caminho), banner_url: urlImagemEmpresa(m!.banner_caminho), cor_principal: m!.cor_principal }
    : null;
  useCoresDaMarca(marca?.cor_principal ?? null);
  const chave = marca ? `${marca.nome}|${marca.logo_url}|${marca.cor_principal}` : "";
  useEffect(() => {
    if (marca) guardarMarca(marca);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return marca;
}

/** Logo do parceiro com a da Wise ao lado; sem marca de parceiro, só a da Wise. */
export function LogoMarca({ marca, className }: { marca: Marca | null; className?: string }) {
  const [falhou, setFalhou] = useState<string | null>(null);
  if (!marca?.logo_url || falhou === marca.logo_url) return <Logo className={className} />;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <img src={marca.logo_url} alt={marca.nome} onError={() => setFalhou(marca.logo_url)} className={cn("h-7 w-auto max-w-[120px] shrink object-contain", className)} />
      <span className="shrink-0 text-xs text-muted-foreground">com</span>
      <Logo className={cn("h-5", className && "h-5")} />
    </span>
  );
}
