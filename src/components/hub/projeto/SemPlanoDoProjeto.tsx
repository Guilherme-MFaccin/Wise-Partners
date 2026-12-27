import { useDadosEmpresa, useResumoEmpresa } from "@/components/hub/empresa/dados";
import { SemPlano } from "@/components/hub/empresa/Partes";

/** Objetivos e Cronograma nascem do plano: enquanto ele não sai, a mesma explicação de Meu plano */
export function SemPlanoDoProjeto() {
  const d = useDadosEmpresa().data;
  const r = useResumoEmpresa(d?.caminho).data;
  return <SemPlano gerando={!!r?.gerando} caminho={d?.caminho} consultor={d?.consultor?.nome} />;
}
