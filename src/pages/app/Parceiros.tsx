import { Navigate, useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { Megaphone, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { ListaParceiros } from "@/components/parceiros/ListaParceiros";
import { useCarteira, useCategorias, useEtapas, usePerfis } from "@/components/parceiros/dados";

// Empresas (29/11/2026): todas as empresas da base em lista, parceiros, clientes do grupo e empresas da comunidade, com os filtros
// da vitrine (tipo, nível, categoria, busca) e os da gestão (etapa, responsável, cidade). Cada linha abre a ficha.
// O funil foi para Cadastros; a visão por categoria é a Vitrine.
export default function Parceiros() {
  const { isParcerias, perfil } = useAuth();
  const [params] = useSearchParams();
  // Links antigos: ?vista=funil leva ao funil em Cadastros, ?vista=categorias à vitrine
  const vista = params.get("vista");
  const etapaLink = params.get("etapa");
  const categoriaLink = params.get("categoria");
  const meus = params.get("meus") === "1";
  const { parceiros, vinculos, contatos } = useCarteira();
  const categorias = useCategorias();
  const etapas = useEtapas();
  const perfis = usePerfis();
  if (vista === "funil") return <Navigate to="/app/candidatos/funil" replace />;
  if (vista === "categorias") return <Navigate to="/app/comunidade" replace />;

  const carregando = parceiros.isLoading || vinculos.isLoading || categorias.isLoading || etapas.isLoading;
  const erro = parceiros.error || vinculos.error || categorias.error || etapas.error;
  return (
    <div>
      <Cabecalho titulo="Empresas" descricao="Quais empresas estão na base, de que tipo, em que etapa e quem cuida de cada uma?"
        acoes={
          <>
            <Button asChild variant="outline"><Link to={meus ? "/app/parceiros" : "/app/parceiros?meus=1"}><UserRound /> {meus ? "Todas as empresas" : "Minhas empresas"}</Link></Button>
            {isParcerias && <Button asChild variant="outline"><Link to="/app/comunicados"><Megaphone /> Comunicados</Link></Button>}
          </>
        } />
      {erro ? <ErroCarga erro={erro} aoTentar={() => parceiros.refetch()} /> : carregando ? <Carregando /> : (
        <ListaParceiros parceiros={parceiros.data ?? []} vinculos={vinculos.data ?? []} categorias={categorias.data ?? []}
          etapas={etapas.data ?? []} perfis={perfis.data ?? []} contatos={contatos.data ?? []}
          filtroInicial={{
            etapa: etapas.data?.some((e) => e.codigo === etapaLink) ? etapaLink : null,
            categoria: categorias.data?.some((c) => c.id === categoriaLink) ? categoriaLink : null,
            responsavel: meus ? perfil?.id ?? null : null,
          }} key={meus ? "meus" : "todos"} />
      )}
    </div>
  );
}
