import { Cabecalho } from "@/components/comum/Cabecalho";
import { useAuth } from "@/hooks/useAuth";
import { SemAcesso } from "@/components/hub/empresa/Partes";
import { SemPlanoDoProjeto } from "@/components/hub/projeto/SemPlanoDoProjeto";
import { PainelObjetivos } from "@/components/hub/projeto/Objetivos";

// Objetivos da empresa (01/2027). Pergunta da tela: "A empresa está chegando aonde combinou?"
export default function Objetivos() {
  const { perfil } = useAuth();
  return (
    <>
      <Cabecalho titulo="Objetivos" descricao="A empresa está chegando aonde combinou?" />
      {perfil?.parceiro_id ? <PainelObjetivos semPlano={<SemPlanoDoProjeto />} /> : <SemAcesso />}
    </>
  );
}
