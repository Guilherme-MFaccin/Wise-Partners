import type { ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Info } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Vazio } from "@/components/comum/Estados";
import { NavegacaoSecoes, type Secao } from "@/components/comum/NavegacaoSecoes";
import { SecaoContrapartidas, SecaoEmpresas, SecaoEtapas, SecaoFeriados, SecaoNiveis, SecaoTextosEmail } from "@/components/config/Secoes";
import { CategoriasCampos } from "@/components/config/CategoriasCampos";
import { SecaoMetas } from "@/components/config/Metas";

// Oito seções que mudam no dia a dia (28/11/2026, resposta G5). As outras regras ficaram fixas: requisitos de nível, SLA,
// pontos, regras publicadas, modelos de contrato, fase, indicadores, ICP, custos, régua, ações da Wise, tipos de atividade,
// parâmetros e backup continuam no banco com os valores atuais e mudam por pedido, sem tela.
const ABAS: (Secao & { admin?: boolean })[] = [
  { id: "niveis", rotulo: "Níveis e benefícios", grupo: "Programa" },
  { id: "empresas", rotulo: "Empresas e comissões", grupo: "Programa" },
  { id: "contrapartidas", rotulo: "Contrapartidas", grupo: "Programa" },
  { id: "metas", rotulo: "Metas", grupo: "Programa" },
  { id: "categorias", rotulo: "Categorias e campos", grupo: "Operação" },
  { id: "etapas", rotulo: "Etapas e motivos de perda", grupo: "Operação" },
  { id: "emails", rotulo: "Textos de e-mail", grupo: "Operação" },
  { id: "feriados", rotulo: "Feriados", grupo: "Operação" },
];

// Regras do programa como dados configuráveis (princípio III). Admin edita; time de parcerias só lê.
// A permissão real está na RLS: só administradores gravam.
export default function Configuracoes() {
  const { isAdmin, isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  if (!isParcerias) return <Vazio titulo="Acesso restrito">Só administradores e o time de parcerias acessam as configurações.</Vazio>;
  const leitura = !isAdmin;
  const abas = ABAS.filter((a) => !a.admin || isAdmin);
  const abaParam = params.get("aba");
  // Avisos antigos apontavam para as abas das páginas, que saíram daqui (v3)
  if (abaParam === "landing") return <Navigate to="/app/candidatos" replace />;
  if (abaParam === "landing-cliente") return <Navigate to="/app/diagnosticos" replace />;
  const aba = abas.some((a) => a.id === abaParam) ? abaParam! : "niveis";
  const conteudo: Record<string, ReactNode> = {
    niveis: <SecaoNiveis somenteLeitura={leitura} />,
    empresas: <SecaoEmpresas somenteLeitura={leitura} />,
    contrapartidas: <SecaoContrapartidas somenteLeitura={leitura} />,
    metas: <SecaoMetas somenteLeitura={leitura} />,
    categorias: <CategoriasCampos somenteLeitura={leitura} />,
    etapas: <SecaoEtapas somenteLeitura={leitura} />,
    emails: <SecaoTextosEmail somenteLeitura={leitura} />,
    feriados: <SecaoFeriados somenteLeitura={leitura} />,
  };

  return (
    <div>
      <Cabecalho titulo="Regras" descricao={leitura ? "Você pode consultar as regras; só administradores alteram." : "Quais regras o portal aplica sozinho? Níveis, comissão, prazos, metas e a operação do programa."} />
      <p className="mb-4 flex gap-2 rounded-[10px] border border-menta-500/30 bg-menta-500/5 px-3 py-2 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-menta-400" />
        Mudanças de regra valem só para registros novos; os registros existentes mantêm os valores da época.
      </p>
      <NavegacaoSecoes secoes={abas} ativa={aba} onChange={(v) => setParams(v === "niveis" ? {} : { aba: v }, { replace: true })}>
        <div key={aba}>{conteudo[aba]}</div>
      </NavegacaoSecoes>
    </div>
  );
}
