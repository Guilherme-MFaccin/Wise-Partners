import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Megaphone, Plus, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { NovoParceiroDialog } from "@/components/parceiros/NovoParceiroDialog";
import { VisaoCategorias } from "@/components/parceiros/VisaoCategorias";
import { QuadroFunil } from "@/components/parceiros/QuadroFunil";
import { LinhaFunil } from "@/components/metas/FunilReverso";
import { ListaParceiros } from "@/components/parceiros/ListaParceiros";
import { useCarteira, useCategorias, useEtapas, usePerfis } from "@/components/parceiros/dados";

const VISTAS = ["categorias", "funil", "lista"];

// Carteira de parceiros (história 1): por categoria, funil e lista com filtros.
export default function Parceiros() {
  const { isParcerias, perfil } = useAuth();
  const [params, setParams] = useSearchParams();
  // ?etapa= e ?categoria= (links do painel) abrem a lista já filtrada
  const etapaLink = params.get("etapa");
  const categoriaLink = params.get("categoria");
  // Meus parceiros (28/11/2026, resposta G2): a antiga Minha carteira virou este filtro
  const meus = params.get("meus") === "1";
  const vista = VISTAS.includes(params.get("vista") ?? "")
    ? params.get("vista")!
    : etapaLink || categoriaLink || meus ? "lista" : "categorias";
  const [novo, setNovo] = useState(false);

  const { parceiros, vinculos, contatos, passos } = useCarteira();
  const categorias = useCategorias();
  const etapas = useEtapas();
  const perfis = usePerfis();

  const carregando = parceiros.isLoading || vinculos.isLoading || categorias.isLoading || etapas.isLoading;
  const erro = parceiros.error || vinculos.error || categorias.error || etapas.error;

  return (
    <div>
      <Cabecalho
        titulo="Parceiros"
        descricao="Quem são os parceiros, em que etapa está cada um e quem cuida de cada parceria?"
        acoes={
          <>
            <Button asChild variant="outline"><Link to="/app/parceiros?vista=lista&meus=1"><UserRound /> Meus parceiros</Link></Button>
            {isParcerias && <Button asChild variant="outline"><Link to="/app/comunicados"><Megaphone /> Comunicados</Link></Button>}
            {isParcerias && <Button onClick={() => setNovo(true)}><Plus /> Novo parceiro</Button>}
          </>
        }
      />

      {erro ? (
        <ErroCarga erro={erro} />
      ) : carregando ? (
        <Carregando />
      ) : (
        <Tabs value={vista} onValueChange={(v) => setParams((atual) => {
          const n = new URLSearchParams(atual);
          n.set("vista", v);
          return n;
        }, { replace: true })}>
          <TabsList className="mb-4">
            <TabsTrigger value="categorias">Por categoria</TabsTrigger>
            <TabsTrigger value="funil">Funil</TabsTrigger>
            <TabsTrigger value="lista">Lista</TabsTrigger>
          </TabsList>
          <TabsContent value="categorias">
            <VisaoCategorias parceiros={parceiros.data ?? []} vinculos={vinculos.data ?? []} categorias={categorias.data ?? []} etapas={etapas.data ?? []} />
          </TabsContent>
          <TabsContent value="funil">
            <LinhaFunil versao={parceiros.dataUpdatedAt} />
            <QuadroFunil parceiros={parceiros.data ?? []} etapas={etapas.data ?? []} vinculos={vinculos.data ?? []}
              categorias={categorias.data ?? []} passos={passos.data ?? []} podeEditar={isParcerias} />
          </TabsContent>
          <TabsContent value="lista">
            <ListaParceiros parceiros={parceiros.data ?? []} vinculos={vinculos.data ?? []} categorias={categorias.data ?? []}
              etapas={etapas.data ?? []} perfis={perfis.data ?? []} contatos={contatos.data ?? []}
              filtroInicial={{
                etapa: etapas.data?.some((e) => e.codigo === etapaLink) ? etapaLink : null,
                categoria: categorias.data?.some((c) => c.id === categoriaLink) ? categoriaLink : null,
                responsavel: meus ? perfil?.id ?? null : null,
              }} key={meus ? "meus" : "todos"} />
          </TabsContent>
        </Tabs>
      )}

      {isParcerias && <NovoParceiroDialog aberto={novo} onOpenChange={setNovo} />}
    </div>
  );
}
