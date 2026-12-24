import { useAuth } from "@/hooks/useAuth";
import { useProgresso } from "@/components/capacitacao-parceiro/dados";
import { useTermosParceiro } from "@/components/contrato/termos";
import { useMeuParceiro } from "@/components/portal/dados";
import { secoesDoApp } from "@/lib/navegacao";
import { useClientes } from "./dados";

// Em que momento a empresa está. O menu, a primeira tela e o que cada tela mostra saem daqui (src/lib/navegacao.ts).
export function useMomento() {
  const { perfil } = useAuth();
  const parceiroQ = useMeuParceiro();
  const p = parceiroQ.data;
  const doPrograma = !!p && p.tipo_parceria !== "cliente";
  const termosQ = useTermosParceiro(!!perfil?.parceiro_id && doPrograma);
  const clientesQ = useClientes();
  const progressoQ = useProgresso("eu");
  const temLink = !!p && (p.tipo_parceria === "comercial" ? !!p.select_desde : true);
  const secoes = secoesDoApp({ faltaAceite: !!termosQ.data?.precisa, formado: !!progressoQ.data?.certificados.length, temClientes: !!clientesQ.data?.clientes.length });
  return {
    parceiroQ, termosQ, clientesQ, temLink, secoes,
    carregando: parceiroQ.isLoading || termosQ.isLoading || clientesQ.isLoading || progressoQ.isLoading,
    // A Formação vem antes no menu, mas a tela de entrada é Indicar (27/12/2026)
    inicio: (secoes.find((s) => s.id === "indicar") ?? secoes[0]).abas[0].to,
  };
}
