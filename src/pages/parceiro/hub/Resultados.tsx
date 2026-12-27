import { Cabecalho } from "@/components/comum/Cabecalho";
import { useAuth } from "@/hooks/useAuth";
import { SemAcesso } from "@/components/hub/empresa/Partes";
import { PainelVendas } from "@/components/hub/projeto/PainelVendas";

// Resultados da empresa (01/2027). Pergunta da tela: "A empresa vende mais do que antes do plano?"
export default function Resultados() {
  const { perfil } = useAuth();
  return (
    <>
      <Cabecalho titulo="Resultados" descricao="A empresa vende mais do que antes do plano?" />
      {perfil?.parceiro_id ? <PainelVendas relatorio="/parceiro/resultados/relatorio" /> : <SemAcesso />}
    </>
  );
}
