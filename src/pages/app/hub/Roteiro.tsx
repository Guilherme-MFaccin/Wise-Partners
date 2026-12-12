import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Vazio } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { GestaoPrompts } from "@/components/hub/consultoria/GestaoPrompts";
import { GestaoRoteiros } from "@/components/hub/consultoria/GestaoRoteiros";

// Roteiro e prompts (11/12/2026, Gestão): o roteiro da reunião de diagnóstico, com versões, e os prompts que a IA recebe
// em cada etapa (conferência, plano da consultoria, plano do formulário guiado e sugestão de tarefa).
// Pergunta: "Como a Wise conduz o diagnóstico e o que a IA recebe?". A aba fica no endereço (?aba=prompts).
type Aba = "roteiro" | "prompts";

export default function Roteiro() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const aba: Aba = params.get("aba") === "prompts" ? "prompts" : "roteiro";
  const cabecalho = <Cabecalho titulo="Roteiro e prompts" descricao="Como a Wise conduz o diagnóstico e o que a IA recebe?" />;

  if (!isParcerias) {
    return <div>{cabecalho}<Vazio titulo="Sem permissão">Só a Gestão vê e edita o roteiro do diagnóstico e os prompts da IA.</Vazio></div>;
  }
  return (
    <div className="pb-16 lg:pb-0">
      {cabecalho}
      <Segmentado<Aba> rotulo="Roteiro ou prompts" valor={aba} onChange={(v) => setParams(v === "roteiro" ? {} : { aba: v }, { replace: true })}
        opcoes={[{ id: "roteiro", rotulo: "Roteiro" }, { id: "prompts", rotulo: "Prompts" }]}
        className="-mt-3 mb-5 w-full sm:inline-flex sm:w-auto sm:[&>button]:min-w-[7.5rem]" />
      {aba === "roteiro" ? <GestaoRoteiros /> : <GestaoPrompts />}
    </div>
  );
}
