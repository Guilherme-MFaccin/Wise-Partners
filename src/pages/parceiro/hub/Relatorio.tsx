import { Cabecalho } from "@/components/comum/Cabecalho";
import { useAuth } from "@/hooks/useAuth";
import { SemAcesso } from "@/components/hub/empresa/Partes";
import { RelatorioProjeto } from "@/components/hub/projeto/Relatorio";

// Relatório do projeto (01/2027). Pergunta da tela: "O que mudou desde o começo do plano?"
export default function Relatorio() {
  const { perfil } = useAuth();
  return (
    <>
      <Cabecalho titulo="Relatório do projeto" descricao="O que mudou desde o começo do plano?" />
      {perfil?.parceiro_id ? <RelatorioProjeto /> : <SemAcesso />}
    </>
  );
}
