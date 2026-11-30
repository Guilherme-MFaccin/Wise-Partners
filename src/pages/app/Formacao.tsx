import { Cabecalho } from "@/components/comum/Cabecalho";
import { AulasWise } from "@/components/comum/AulasWise";

// Formação do Time do grupo (30/11/2026): as aulas Como vender a Wise Makers, para ler em poucos minutos.
// Os links de campanha ficam em Cadastros, Campanhas (Gestão); a Gestão edita as aulas em Ajustes, Capacitação.
export default function Formacao() {
  return (
    <div>
      <Cabecalho titulo="Formação" descricao="Como apresentar e indicar a Wise Makers para os seus clientes?" />
      <AulasWise />
    </div>
  );
}
