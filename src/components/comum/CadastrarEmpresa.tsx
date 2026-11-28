import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { FormularioCadastro } from "@/components/landing/FormularioCadastro";
import { carregarConfig } from "@/lib/landing";

// Cadastrar uma empresa pelo time da Wise (28/11/2026): o mesmo formulário da página pública, que entra na Fila de cadastros
export function CadastrarEmpresa({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const cfg = useQuery({ queryKey: ["landing-parceiros"], queryFn: carregarConfig, enabled: aberto, staleTime: 5 * 60_000 });
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Cadastrar uma empresa</DialogTitle>
          <DialogDescription>O mesmo cadastro da página do portal. A empresa entra na Fila de cadastros e a Wise libera o acesso.</DialogDescription>
        </DialogHeader>
        {cfg.isLoading && <Carregando />}
        {cfg.error && <ErroCarga erro={cfg.error} aoTentar={() => cfg.refetch()} />}
        {cfg.data && <FormularioCadastro empresasGrupo={cfg.data.empresas_grupo ?? []} categorias={cfg.data.categorias ?? []} pagina="parceiros" />}
      </DialogContent>
    </Dialog>
  );
}
