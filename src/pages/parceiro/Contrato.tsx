import { useRef } from "react";
import { Link, Navigate } from "react-router-dom";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { AceitarTermos, ContratoAnterior, RegistroAceite } from "@/components/contrato/AceitarTermos";
import { useTermosParceiro, type TermosDoParceiro } from "@/components/contrato/termos";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { data as fmtData } from "@/lib/formato";

// Termos (07/12/2026, no menu de todos desde 24/12/2026): o parceiro lê os termos e toca em "Aceito os termos de serviço". Até o aceite, é a
// primeira tela do portal; depois, guarda o registro e o texto aceito.

function TelaAceitarTermos({ t }: { t: TermosDoParceiro }) {
  return (
    <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-4xl space-y-6">
      <Cabecalho titulo="Vamos começar" descricao={`Como funciona a parceria da ${t.empresa} com a Wise?${t.tipo === "comercial" ? " Aceite o contrato e passe na prova: são os dois passos para receber o seu link." : ""}`} />
      {t.termos && <AceitarTermos termos={t.termos} dados={t.dados} comercial={t.tipo === "comercial"} />}
      <p className="text-sm text-muted-foreground">
        Ficou com dúvida? Fale com o seu gerente de parcerias antes de aceitar, ou veja <Link to="/parceiro/regras" className="font-medium text-foreground underline underline-offset-4">Nível e regras</Link>.
      </p>
    </div>
  );
}

export default function Contrato() {
  const q = useTermosParceiro();
  const faltava = useRef(false);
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
  if (t.precisa) { faltava.current = true; return <TelaAceitarTermos t={t} />; }
  // Acabou de aceitar aqui: segue para onde o "Comece por aqui" foi, a Formação
  if (faltava.current) return <Navigate to="/parceiro/curso" replace />;
  if (!t.termos) {
    return (
      <div>
        <Cabecalho titulo="Termos de serviço" descricao={`Que termos ${t.empresa} aceitou com a Wise Makers?`} />
        <Vazio titulo="Termos ainda não publicados">A Wise está preparando os termos do programa. Volte em breve.</Vazio>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-4xl space-y-6">
      <Cabecalho titulo="Termos de serviço" descricao={`Que termos ${t.empresa} aceitou com a Wise Makers, e quando?`} />
      {t.nova_versao && (
        <div className="space-y-3">
          <p className="rounded-[14px] border border-primary/30 bg-primary/5 p-4 text-sm">
            Há uma versão nova dos termos, em vigor desde {fmtData(t.termos.vigente_desde)}. Leia e aceite para continuar com as condições atualizadas.
          </p>
          <AceitarTermos termos={t.termos} dados={t.dados} nova comercial={t.tipo === "comercial"} />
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
      {!t.nova_versao && <Dobras><Dobra titulo="Ler os termos completos"><TextoLegal texto={t.aceite?.texto ?? t.termos.texto} comTitulo={false} /></Dobra></Dobras>}
    </div>
  );
}
