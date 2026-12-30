import type { ReactNode } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { ETAPAS_PERDA } from "@/lib/rotulos";
import { NavegacaoSecoes } from "@/components/comum/NavegacaoSecoes";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { AbaContrato } from "@/components/contrato/AbaContrato";
import { leInterno, useParceiro } from "@/components/parceiros/dados";
import { CabecalhoFicha } from "@/components/parceiros/ficha/CabecalhoFicha";
import { CategoriasParceiro, DadosEmpresa } from "@/components/parceiros/ficha/DadosEmpresa";
import {
  Classificacao, DadosInternos, InstrumentoParceiro, ResumoAtividades, StatusAtividade, useInterno,
} from "@/components/parceiros/ficha/Classificacao";
import { AbaPerfil } from "@/components/parceiros/ficha/AbaPerfil";
import { AbaFichaApresentacao } from "@/components/parceiros/ficha/AbaFichaApresentacao";
import { AbaContatos } from "@/components/parceiros/ficha/AbaContatos";
import { AbaLinhaTempo } from "@/components/parceiros/ficha/AbaLinhaTempo";
import { AbaIndicacoes } from "@/components/parceiros/ficha/AbaIndicacoes";
import { WhatsAppEmpresa } from "@/components/parceiros/ficha/WhatsAppEmpresa";
import { AbaDocumentos } from "@/components/parceiros/ficha/AbaDocumentos";
import { AbaNossaParceria } from "@/components/parceiros/ficha/AbaNossaParceria";
import { AbaNivel } from "@/components/parceiros/ficha/AbaNivel";
import { AbaOnboarding } from "@/components/parceiros/ficha/AbaOnboarding";
import { AbaDesligamento, useFluxosDesligamento } from "@/components/parceiros/ficha/AbaDesligamento";
import { PAPEIS_V2 } from "@/components/parceiros/ficha/v2";
import { RfpsDaEmpresa } from "@/components/rfp/RfpsDaEmpresa";

type Aba = { valor: string; rotulo: string; grupo?: string; fixa?: boolean; papeis?: string[]; mostrar?: boolean };

// Ficha em quatro abas (28/11/2026, resposta G6): cada aba responde uma pergunta de quem abre a ficha.
// Resumo (quem é e o que trouxe), Conversas (WhatsApp, contatos e histórico), Contrato e onboarding, Parceria (o que combinamos).
// Scorecard e Maturidade saíram; o desligamento aparece só quando existe um fluxo aberto ou alguém começa a encerrar.
const LEITURA = ["admin", "parcerias", "consultor", "comercial"];
function abasDoParceiro(p: { tipo_parceria: string; data_assinatura: string | null; etapa: string }, temFluxo: boolean, encerrando: boolean): Aba[] {
  return [
    { valor: "visao", rotulo: "Resumo", fixa: true },
    { valor: "conversas", rotulo: "Conversas", papeis: LEITURA },
    // Contrato só para parceiro (comercial ou entidade); cliente do grupo e empresa da comunidade não assinam (29/11/2026)
    { valor: "contrato", rotulo: "Termos e onboarding", papeis: LEITURA, mostrar: ["comercial", "institucional"].includes(p.tipo_parceria) },
    { valor: "parceria", rotulo: "Parceria", papeis: PAPEIS_V2.nossaParceria },
    { valor: "desligamento", rotulo: "Desligamento", papeis: PAPEIS_V2.desligamento, mostrar: temFluxo || encerrando },
  ];
}

// Endereços antigos das abas (links em notificações e tarefas) apontam para a aba nova que tem o mesmo conteúdo
const ABA_ANTIGA: Record<string, string> = {
  perfil: "visao", indicacoes: "visao", contatos: "conversas", "linha-do-tempo": "conversas", documentos: "contrato", onboarding: "contrato",
  "nossa-parceria": "parceria", acoes: "parceria", contrapartidas: "parceria", nivel: "parceria", ficha: "parceria", scorecard: "visao", maturidade: "visao",
};

// Bloco de uma aba composta: título e o conteúdo que antes era uma aba
function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h2 className="mb-3 text-[1.375rem] font-semibold tracking-[-0.019em]">{titulo}</h2>
      {children}
    </section>
  );
}

// Ficha do parceiro (histórias 1, 2, 5 e 10). Aceita ?aba= para abrir uma aba.
export default function FichaParceiro() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { perfil, veComissao, isAdmin, isParcerias, cuidaDaRotina } = useAuth();
  const papel = perfil?.papel ?? "";
  const q = useParceiro(id);
  const interno = useInterno(id, leInterno(papel));
  const fluxos = useFluxosDesligamento(id, isParcerias && !!id);

  if (q.isLoading) return <Carregando />;
  if (q.error) return <ErroCarga erro={q.error} />;
  const p = q.data;
  if (!p) return <Vazio titulo="Parceiro não encontrado.">Ele pode ter sido excluído ou você não tem acesso a esta ficha.</Vazio>;

  const comercial = p.tipo_parceria === "comercial";
  const assinado = !!p.data_assinatura && !ETAPAS_PERDA.includes(p.etapa);
  const pedidaBruta = params.get("aba") ?? "";
  const pedida = ABA_ANTIGA[pedidaBruta] ?? pedidaBruta;
  const abas = abasDoParceiro(p, (fluxos.data?.length ?? 0) > 0, pedida === "desligamento" && isAdmin && assinado)
    .filter((a) => (!a.papeis || a.papeis.includes(papel)) && a.mostrar !== false);
  const aba = abas.some((a) => a.valor === pedida) ? pedida : "visao";

  return (
    <div className="min-w-0">
      <CabecalhoFicha parceiro={p} estrategico={!!interno.data?.estrategico} />
      <NavegacaoSecoes rotulo="abas" secoes={abas.map((a) => ({ id: a.valor, rotulo: a.rotulo, fixa: a.fixa, grupo: a.grupo }))} ativa={aba}
        onChange={(v) => setParams({ aba: v }, { replace: true })}>
        {aba === "visao" && (
          <div className="space-y-4">
            <div className="grid gap-4 2xl:grid-cols-2">
              <div className="min-w-0 space-y-4">
                <DadosEmpresa parceiro={p} />
                <CategoriasParceiro parceiro={p} />
              </div>
              <div className="min-w-0 space-y-4">
                <Classificacao parceiro={p} />
                <StatusAtividade parceiro={p} />
                {leInterno(papel) && <ResumoAtividades parceiroId={p.id} />}
              </div>
            </div>
            {/* 05/12/2026: o que a empresa trouxe vem logo depois de quem ela é */}
            <Bloco titulo="Indicações"><AbaIndicacoes parceiroId={p.id} /></Bloco>
            <RfpsDaEmpresa parceiroId={p.id} />
            {leInterno(papel) && <DadosInternos parceiroId={p.id} />}
            {veComissao && <InstrumentoParceiro parceiroId={p.id} />}
            {LEITURA.includes(papel) && <Bloco titulo="Perfil e categoria"><AbaPerfil parceiro={p} /></Bloco>}
            {isAdmin && assinado && !abas.some((a) => a.valor === "desligamento") && (
              <div className="flex justify-end">
                <Button variant="outline" size="sm" onClick={() => setParams({ aba: "desligamento" }, { replace: true })}>Encerrar parceria</Button>
              </div>
            )}
          </div>
        )}
        {aba === "conversas" && (
          <div className="space-y-8">
            {cuidaDaRotina && <Bloco titulo="WhatsApp"><WhatsAppEmpresa parceiroId={p.id} /></Bloco>}
            <Bloco titulo="Contatos"><AbaContatos parceiroId={p.id} /></Bloco>
            <Bloco titulo="Linha do tempo"><AbaLinhaTempo parceiro={p} /></Bloco>
          </div>
        )}
        {aba === "contrato" && (
          <div className="space-y-8">
            <Bloco titulo="Termos e contrato"><AbaContrato parceiroId={p.id} /></Bloco>
            <Bloco titulo="Documentos"><AbaDocumentos parceiro={p} /></Bloco>
            {comercial && PAPEIS_V2.onboarding.includes(papel) && <Bloco titulo="Onboarding"><AbaOnboarding parceiro={p} /></Bloco>}
          </div>
        )}
        {aba === "parceria" && (
          <div className="space-y-8">
            <Bloco titulo="Proposta de valor e origem"><AbaNossaParceria parceiro={p} /></Bloco>
            {comercial && !!p.data_assinatura && PAPEIS_V2.nivel.includes(papel) && <Bloco titulo="Nível"><AbaNivel parceiro={p} /></Bloco>}
            <Bloco titulo="Página na comunidade"><AbaFichaApresentacao parceiro={p} /></Bloco>
          </div>
        )}
        {aba === "desligamento" && <AbaDesligamento parceiro={p} />}
      </NavegacaoSecoes>
    </div>
  );
}
