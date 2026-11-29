import { useState } from "react";
import { Plus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { NovoParceiroDialog } from "@/components/parceiros/NovoParceiroDialog";
import { QuadroFunil } from "@/components/parceiros/QuadroFunil";
import { useCarteira, useCategorias, useEtapas } from "@/components/parceiros/dados";

// Funil (29/11/2026): a entrada dos novos parceiros, da primeira conversa ao onboarding. Fica em Cadastros, junto da fila,
// porque é por aqui que uma empresa cadastrada vira parceira.
export default function Funil() {
  const { isParcerias } = useAuth();
  const [novo, setNovo] = useState(false);
  const { parceiros, vinculos, passos } = useCarteira();
  const categorias = useCategorias();
  const etapas = useEtapas();
  const carregando = parceiros.isLoading || vinculos.isLoading || categorias.isLoading || etapas.isLoading;
  const erro = parceiros.error || vinculos.error || categorias.error || etapas.error;

  return (
    <div>
      <Cabecalho titulo="Funil" descricao="Em que etapa da entrada está cada empresa que pode virar parceira?"
        acoes={isParcerias ? <Button onClick={() => setNovo(true)}><Plus /> Novo parceiro</Button> : undefined} />
      {erro ? <ErroCarga erro={erro} aoTentar={() => { parceiros.refetch(); etapas.refetch(); }} /> : carregando ? <Carregando /> : (
        <QuadroFunil parceiros={parceiros.data ?? []} etapas={etapas.data ?? []} vinculos={vinculos.data ?? []}
          categorias={categorias.data ?? []} passos={passos.data ?? []} podeEditar={isParcerias} />
      )}
      {isParcerias && <NovoParceiroDialog aberto={novo} onOpenChange={setNovo} />}
    </div>
  );
}
