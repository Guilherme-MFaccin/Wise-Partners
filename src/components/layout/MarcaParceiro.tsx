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

type MarcaAtual = { parceiro_id: string; nome: string; logo_caminho: string | null; logo_negativo_caminho?: string | null; banner_caminho: string | null; cor_principal: string | null; cor_destaque?: string | null; cor_fundo?: string | null };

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
    ? { nome: m!.nome, logo_url: urlImagemEmpresa(m!.logo_caminho), logo_negativo_url: urlImagemEmpresa(m!.logo_negativo_caminho ?? null), banner_url: urlImagemEmpresa(m!.banner_caminho), cor_principal: m!.cor_principal, cor_destaque: m!.cor_destaque, cor_fundo: m!.cor_fundo }
    : null;
  useCoresDaMarca(marca?.cor_principal ?? null, marca ?? undefined);
  const chave = marca ? `${marca.nome}|${marca.logo_url}|${marca.cor_principal}` : "";
  useEffect(() => {
    if (marca) guardarMarca(marca);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return marca;
}

/**
 * Logo do parceiro com a da Wise (16/12/2026: parceria em evidência). Logo quadrada (só o símbolo) ganha o nome do
 * parceiro ao lado; logo larga já traz o nome. Embaixo, "em parceria com" e a logo da Wise. Sem marca de parceiro, só a da Wise.
 * No escuro entra a versão para fundo escuro (logo_negativo); sem ela, a logo larga ganha uma placa branca, senão some.
 * empilhada: no menu lateral, a linha da parceria fica embaixo da logo, porque ao lado de uma logo larga ela não cabe.
 */
export function LogoMarca({ marca, className, empilhada }: { marca: Marca | null; className?: string; empilhada?: boolean }) {
  const [falhou, setFalhou] = useState<string | null>(null);
  const [larga, setLarga] = useState(false);
  if (!marca?.logo_url || falhou === marca.logo_url) return <Logo className={className} />;
  const negativa = larga && marca.logo_negativo_url ? marca.logo_negativo_url : null;
  return (
    <span className={cn("flex min-w-0", empilhada && larga ? "flex-col items-start gap-1" : "items-center gap-2.5", className)}>
      <img src={marca.logo_url} alt={larga ? marca.nome : ""} onError={() => setFalhou(marca.logo_url)}
        onLoad={(e) => setLarga(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight) > 1.6)}
        className={cn("shrink-0 object-contain", larga ? "h-8 w-auto max-w-[130px]" : "h-9 w-9 rounded-[9px] bg-puro",
          larga && (negativa ? "dark:hidden" : "dark:rounded-[8px] dark:bg-puro dark:px-2 dark:py-1"))} />
      {negativa && <img src={negativa} alt={marca.nome} className="hidden h-8 w-auto max-w-[130px] shrink-0 object-contain dark:block" />}
      <span className="min-w-0 leading-tight">
        {!larga && <span className="block truncate text-[0.9375rem] font-semibold text-foreground">{marca.nome}</span>}
        <span className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-[0.6875rem] text-muted-foreground">
          <span className="max-[359px]:sr-only">em parceria com</span> <Logo className="h-4" />
        </span>
      </span>
    </span>
  );
}
