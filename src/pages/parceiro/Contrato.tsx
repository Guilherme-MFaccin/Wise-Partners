import { useMeuParceiro } from "@/components/portal/dados";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { AssinarContrato, ContratoSalvo } from "@/components/contrato/AssinarContrato";
import { useContratoParceiro, type ContratoDoParceiro } from "@/components/contrato/parceiro";

// Minha parceria, Contrato (05/12/2026): o contrato assinado no portal fica aqui. Sem assinatura, o mesmo fluxo do Início.

export function TelaAssinar({ contrato }: { contrato: ContratoDoParceiro }) {
  return (
    <div>
      <Cabecalho titulo="Contrato da parceria"
        descricao={`O que falta para a parceria de ${contrato.empresa} começar? Deixe os dados da ${contrato.tipo === "institucional" ? "instituição" : "empresa"}, leia o contrato e assine aqui mesmo.`} />
      <AssinarContrato contrato={contrato} />
    </div>
  );
}

export default function Contrato() {
  const q = useContratoParceiro();
  const parceiroQ = useMeuParceiro();
  if (q.isLoading) return <Carregando texto="Abrindo o contrato" />;
  if (q.error || !q.data) {
    const semPermissao = /42501|empresa parceira/.test(String((q.error as any)?.code ?? "") + String((q.error as any)?.message ?? ""));
    return (
      <div>
        <Cabecalho titulo="Contrato" />
        {semPermissao ? <Vazio titulo="Sem permissão">Só as pessoas da empresa parceira veem o contrato.</Vazio>
          : <ErroCarga erro={q.error ?? "Contrato não encontrado."} aoTentar={() => q.refetch()} />}
      </div>
    );
  }
  const c = q.data;
  if (c.aceite) {
    return (
      <div>
        <Cabecalho titulo="Contrato" descricao={`O que ${c.empresa} assinou com a Wise Makers? O contrato como foi aceito, com o registro do aceite.`} />
        <ContratoSalvo aceite={c.aceite} tipo={c.aceite.tipo} />
      </div>
    );
  }
  if (c.precisa) return <TelaAssinar contrato={c} />;
  const assinadoFora = !!parceiroQ.data?.data_assinatura;
  return (
    <div>
      <Cabecalho titulo="Contrato" descricao={`O que ${c.empresa} assinou com a Wise Makers?`} />
      <Vazio titulo={assinadoFora ? "Contrato assinado fora do portal" : "Sem contrato de parceria"}>
        {assinadoFora ? "O contrato da sua empresa foi assinado direto com a Wise. Peça a cópia ao seu responsável na Wise."
          : "A sua empresa participa da Comunidade sem contrato de parceria."}
      </Vazio>
    </div>
  );
}
