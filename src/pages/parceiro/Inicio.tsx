import { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";
import { useAcessoHub } from "@/components/catalogo/dados";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { useMomento } from "@/components/app-parceiro/momento";
import { useRfpPortal } from "@/components/rfp/funil";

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
  const rfpQ = useRfpPortal();
  const p = m.parceiroQ.data;
  if (m.carregando || rfpQ.isLoading) return <EsqueletoTela blocos={["h-16", "h-96"]} rotulo="Carregando" />;
  if (m.parceiroQ.error || !p) return <ErroCarga erro={m.parceiroQ.error ?? "Parceria não encontrada."} aoTentar={() => m.parceiroQ.refetch()} />;
  // Empresa só da Comunidade: com uma contratação aberta, ela vem primeiro; senão, a Comunidade
  if (p.tipo_parceria === "cliente") return <Navigate to={rfpQ.data?.como_cliente.length ? "/parceiro/contratacoes" : "/parceiro/catalogo"} replace />;
  return <Navigate to={m.inicio} replace />;
}
