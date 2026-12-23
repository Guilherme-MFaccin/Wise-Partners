import { PassosSelect, useCaminhoSelect } from "@/components/portal/CaminhoSelect";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { AceitarTermos, ContratoAnterior, RegistroAceite } from "@/components/contrato/AceitarTermos";
import { useTermosParceiro, type TermosDoParceiro } from "@/components/contrato/termos";
import { data as fmtData } from "@/lib/formato";

// Minha parceria, Termos de serviço (07/12/2026): no lugar do contrato, o parceiro lê os termos e toca em
// "Aceito os termos de serviço". Sem aceite, a mesma tela abre no Início.

export function TelaAceitarTermos({ t }: { t: TermosDoParceiro }) {
  const { perfil } = useAuth();
  const { data: caminho } = useCaminhoSelect(perfil?.parceiro_id, t.tipo === "comercial");
  return (
    <div className="space-y-6">
      <Cabecalho titulo="Termos de serviço"
        descricao={`O que falta para a parceria de ${t.empresa} começar? Leia os termos do programa e toque em Aceito os termos de serviço.`} />
      {t.tipo === "comercial" && caminho && (
        <section aria-labelledby="t-passos-select" className="rounded-[18px] border bg-card p-5 sm:p-6">
          <h2 id="t-passos-select" className="mb-5 font-semibold">Três passos para ser parceiro Select e receber o seu link de afiliado</h2>
          <PassosSelect caminho={caminho} />
        </section>
      )}
      {t.termos && <AceitarTermos termos={t.termos} comercial={t.tipo === "comercial"} />}
      <p className="text-sm text-muted-foreground">
        Dúvidas sobre os termos? Fale com o seu responsável na Wise antes de aceitar. As regras do dia a dia ficam em <Link to="/parceiro/regras" className="font-medium text-foreground underline underline-offset-4">Regras</Link>.
      </p>
    </div>
  );
}

export default function Contrato() {
  const q = useTermosParceiro();
  if (q.isLoading) return <Carregando texto="Abrindo os termos" />;
  if (q.error || !q.data) {
    const semPermissao = /42501|empresa parceira/.test(String((q.error as any)?.code ?? "") + String((q.error as any)?.message ?? ""));
    return (
      <div>
        <Cabecalho titulo="Termos de serviço" />
        {semPermissao ? <Vazio titulo="Sem permissão">Só as pessoas da empresa parceira veem os termos aceitos.</Vazio>
          : <ErroCarga erro={q.error ?? "Termos não encontrados."} aoTentar={() => q.refetch()} />}
      </div>
    );
  }
  const t = q.data;
  if (t.precisa) return <TelaAceitarTermos t={t} />;
  if (!t.termos) {
    return (
      <div>
        <Cabecalho titulo="Termos de serviço" descricao={`Que termos ${t.empresa} aceitou com a Wise Makers?`} />
        <Vazio titulo="Termos ainda não publicados">A Wise está preparando os termos do programa. Volte em breve.</Vazio>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <Cabecalho titulo="Termos de serviço" descricao={`Que termos ${t.empresa} aceitou com a Wise Makers, e quando?`} />
      {t.nova_versao && (
        <div className="space-y-3">
          <p className="rounded-[14px] border border-primary/30 bg-primary/5 p-4 text-sm">
            Há uma versão nova dos termos, em vigor desde {fmtData(t.termos.vigente_desde)}. Leia e aceite para continuar com as condições atualizadas.
          </p>
          <AceitarTermos termos={t.termos} nova />
        </div>
      )}
      {t.aceite && <RegistroAceite aceite={t.aceite} />}
      {t.contrato_antigo && <ContratoAnterior contrato={t.contrato_antigo} />}
      {!t.aceite && !t.contrato_antigo && (
        <p className="rounded-[14px] border bg-card p-4 text-sm text-muted-foreground">
          {t.data_assinatura ? `A parceria de ${t.empresa} começou em ${fmtData(t.data_assinatura)}, com o contrato assinado direto com a Wise. Os termos abaixo são a versão atual do programa.`
            : `${t.empresa} participa da Comunidade sem parceria. Os termos abaixo valem para as empresas parceiras.`}
        </p>
      )}
      {!t.nova_versao && (
        <section aria-label="Texto dos termos" className="rounded-[18px] border bg-card p-5 sm:p-6">
          <TextoLegal texto={t.aceite?.texto ?? t.termos.texto} />
        </section>
      )}
    </div>
  );
}
