import { Navigate, useSearchParams } from "react-router-dom";

// Endereços antigos de Oportunidades (Recebidas e Enviadas, até 07/12/2026), ainda usados em avisos e links já enviados:
// com ?id abre a oportunidade; sem, abre o funil equivalente, levando o filtro de parceiro quando houver.
export default function RedirecionarOportunidade({ funil }: { funil: "wise" | "parceiros" }) {
  const [params] = useSearchParams();
  const id = params.get("id");
  if (id) return <Navigate to={`/app/oportunidades/o/${id}`} replace />;
  // 09/12/2026: o funil "Para os parceiros" deu lugar ao RFP
  if (funil === "parceiros") return <Navigate to="/app/rfp" replace />;
  const p = new URLSearchParams();
  if (params.get("parceiro")) p.set("parceiro", params.get("parceiro")!);
  if (params.get("aguardando") === "1") p.set("filtro", "aguardando");
  const q = p.toString();
  return <Navigate to={`/app/oportunidades/${funil}${q ? `?${q}` : ""}`} replace />;
}
