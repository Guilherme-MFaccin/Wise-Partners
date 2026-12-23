import { useAuth } from "@/hooks/useAuth";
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
  const temLink = !!p && (p.tipo_parceria === "comercial" ? !!p.select_desde : true);
  const secoes = secoesDoApp({ faltaAceite: !!termosQ.data?.precisa, temLink, temClientes: !!clientesQ.data?.clientes.length });
  return {
    parceiroQ, termosQ, clientesQ, temLink, secoes,
    carregando: parceiroQ.isLoading || termosQ.isLoading || clientesQ.isLoading,
    inicio: secoes[0].abas[0].to,
  };
}
