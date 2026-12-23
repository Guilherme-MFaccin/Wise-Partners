import { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";
import { useAcessoHub } from "@/components/catalogo/dados";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { useMomento } from "@/components/app-parceiro/momento";
import { TelaAceitarTermos } from "@/pages/parceiro/Contrato";
import { useTemRfp } from "@/components/rfp/funil";

const InicioEmpresa = lazy(() => import("@/pages/parceiro/hub/Inicio"));

// 11/12/2026: a empresa que veio pelo link de um parceiro (antigo Wise Hub) tem um Início próprio, com o plano e as tarefas
export default function Inicio() {
  const hub = useAcessoHub();
  if (hub.isLoading) return <Carregando />;
  if (hub.data?.cliente_hub) return <Suspense fallback={<Carregando />}><InicioEmpresa /></Suspense>;
  return <EntradaParceiro />;
}

// 26/12/2026: o parceiro não tem mais uma tela de Início. Ele entra direto no que serve agora: os termos, o curso ou o link.
function EntradaParceiro() {
  const m = useMomento();
  const rfpQ = useTemRfp();
  const p = m.parceiroQ.data;
  if (m.carregando || rfpQ.isLoading) return <EsqueletoTela blocos={["h-16", "h-96"]} rotulo="Carregando" />;
  if (m.parceiroQ.error || !p) return <ErroCarga erro={m.parceiroQ.error ?? "Parceria não encontrada."} aoTentar={() => m.parceiroQ.refetch()} />;
  // Empresa só cliente: a área dela é a Comunidade (FO-19); com um RFP aberto, o RFP vem primeiro (09/12/2026)
  if (p.tipo_parceria === "cliente") return <Navigate to={rfpQ.data ? "/parceiro/rfp" : "/parceiro/catalogo"} replace />;
  if (m.termosQ.data?.precisa) return <TelaAceitarTermos t={m.termosQ.data} />;
  return <Navigate to={m.inicio} replace />;
}
