import { useAuth } from "@/hooks/useAuth";
import { useProgresso } from "@/components/capacitacao-parceiro/dados";
import { useTermosParceiro } from "@/components/contrato/termos";
import { useMeuParceiro } from "@/components/portal/dados";
import { secoesDoApp } from "@/lib/navegacao";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useTemConsultoria } from "@/components/carteira/cliente";
import { useClientes } from "./dados";

// Em que momento a empresa está. O menu, a primeira tela e o que cada tela mostra saem daqui (src/lib/navegacao.ts).
export function useMomento() {
  const { perfil } = useAuth();
  const parceiroQ = useMeuParceiro();
  const p = parceiroQ.data;
  // O cliente de um parceiro entra no programa com o aceite: os termos já valem para ele
  const doPrograma = !!p && (p.tipo_parceria !== "cliente" || !!p.parceiro_origem_id);
  const termosQ = useTermosParceiro(!!perfil?.parceiro_id && doPrograma);
  const clientesQ = useClientes();
  const progressoQ = useProgresso("eu");
  const acessoQ = useAcessoHub();
  const integralQ = useTemConsultoria(!!perfil?.parceiro_id);
  const temLink = !!p && (p.tipo_parceria === "comercial" ? !!p.select_desde : true);
  const secoes = secoesDoApp({ faltaAceite: !!termosQ.data?.precisa, formado: !!progressoQ.data?.certificados.length, temPlano: !!acessoQ.data?.tem_plano, lidera: !!perfil?.is_responsavel_parceiro, integral: !!integralQ.data });
  return {
    parceiroQ, termosQ, clientesQ, temLink, secoes,
    carregando: parceiroQ.isLoading || termosQ.isLoading || progressoQ.isLoading || acessoQ.isLoading || integralQ.isLoading,
    // Os termos até o aceite; depois, Indicar, mesmo com a Formação antes no menu (27/12/2026)
    inicio: integralQ.data ? "/parceiro/consultoria" : termosQ.data?.precisa ? "/parceiro/contrato" : "/parceiro/indicar",
  };
}
