import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { PaginaEmpresa } from "@/components/catalogo/PaginaEmpresa";
import { useComunidadeParceiro } from "@/components/catalogo/dados";

// Página de uma empresa da Comunidade, vista por outra empresa (ou pelo time da Wise, com `interno`)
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
  return <div>{voltar}<PaginaEmpresa p={q.data} modo={interno ? "interno" : q.data.propria ? "propria" : "visitante"} /></div>;
}
