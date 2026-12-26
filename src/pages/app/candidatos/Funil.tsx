import { useState } from "react";
import { Plus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { NovoParceiroDialog } from "@/components/parceiros/NovoParceiroDialog";
import { QuadroFunil } from "@/components/parceiros/QuadroFunil";
import { FilaParceiros } from "@/components/config/FilaParceiros";
import { useCarteira, useCategorias, useEtapas } from "@/components/parceiros/dados";

// Funil (29/11/2026): a entrada dos novos parceiros, da primeira conversa ao onboarding. Desde 30/11/2026 a fila de cadastros da
// página é a primeira coluna: quem se cadastrou ainda não falou com a Wise, então não é "retornou" (que é a resposta a um contato
// nosso) e tem ações próprias (ver os dados, chamar no WhatsApp, aprovar e criar o acesso).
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
      <Cabecalho titulo="Funil" descricao="Quem se cadastrou pela página e em que etapa da entrada está cada empresa que pode virar parceira?"
        acoes={isParcerias ? <Button onClick={() => setNovo(true)}><Plus /> Novo parceiro</Button> : undefined} />
      {erro ? <ErroCarga erro={erro} aoTentar={() => { parceiros.refetch(); etapas.refetch(); }} /> : carregando ? <Carregando /> : (
        // O cliente da Wise entra direto como Aspirante: só aparece aqui depois de aceitar os termos (26/12/2026)
        <QuadroFunil parceiros={(parceiros.data ?? []).filter((p) => !p.cliente_grupo || p.data_assinatura)} etapas={etapas.data ?? []} vinculos={vinculos.data ?? []}
          categorias={categorias.data ?? []} passos={passos.data ?? []} podeEditar={isParcerias}
          antes={isParcerias ? <FilaParceiros modo="coluna" /> : undefined} />
      )}
      {isParcerias && <NovoParceiroDialog aberto={novo} onOpenChange={setNovo} />}
    </div>
  );
}
