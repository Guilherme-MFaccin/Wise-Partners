import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Eye, Pencil } from "lucide-react";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { PaginaEmpresa } from "@/components/catalogo/PaginaEmpresa";
import { useComunidadeParceiro } from "@/components/catalogo/dados";

// Página de uma empresa da Comunidade, vista por outra empresa, pelo time da Wise (com `interno`) ou pela própria empresa, que ganha a barra para editar
export default function ParceiroComunidade({ interno = false }: { interno?: boolean }) {
  const { id } = useParams();
  const q = useComunidadeParceiro(id);
  const base = interno ? "/app/comunidade" : "/parceiro/catalogo";
  const voltar = (
    <Link to={base} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" aria-hidden />Voltar para a Comunidade
    </Link>
  );
  if (q.isLoading) return <div>{voltar}<Carregando /></div>;
  if (q.error) return <div>{voltar}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>;
  if (!q.data) return <div>{voltar}<Vazio titulo="Empresa não encontrada">Ela pode ter saído da comunidade.</Vazio></div>;
  const propria = !interno && q.data.propria;
  return (
    <div>
      {voltar}
      {propria && (
        <div className="sticky top-[calc(var(--topo-app,0px)+0.75rem)] z-30 mb-5 flex items-center justify-between gap-3 rounded-[20px] border border-border bg-popover/95 py-2 pl-4 pr-2 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-popover/80 sm:pl-5">
          <p className="flex min-w-0 items-center gap-2.5 text-sm font-medium leading-snug sm:text-[0.9375rem]"><Eye className="size-5 shrink-0 text-muted-foreground" aria-hidden />É assim que as outras empresas veem a sua</p>
          <Button asChild className="h-11 shrink-0 rounded-full px-5"><Link to="/parceiro/ficha"><Pencil aria-hidden /><span>Editar<span className="hidden sm:inline"> a página</span></span></Link></Button>
        </div>
      )}
      <PaginaEmpresa p={q.data} modo={interno ? "interno" : q.data.propria ? "propria" : "visitante"} />
    </div>
  );
}
