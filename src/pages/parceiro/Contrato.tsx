import { useRef } from "react";
import { Link, Navigate } from "react-router-dom";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { AceitarTermos, ContratoAnterior, RegistroAceite } from "@/components/contrato/AceitarTermos";
import { useTermosParceiro, type TermosDoParceiro } from "@/components/contrato/termos";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { BannerDaTela } from "@/components/layout/TopoDaTela";
import { useClientes } from "@/components/app-parceiro/dados";
import { data as fmtData, moedaInteira } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Termos (07/12/2026, no menu de todos desde 24/12/2026): o parceiro lê os termos e toca em "Aceito os termos de serviço". Até o aceite, é a
// primeira tela do portal; depois, guarda o registro e o texto aceito.

// A apresentação do programa para quem acabou de chegar (01/2027): o que é, quanto pode render e por que os termos vêm primeiro.
// O valor vem da tabela de comissões do banco; a parceria institucional não tem comissão e não vê número nenhum.
const PASSOS = ["Aceite os termos", "Tire o certificado", "Comece a indicar"];
function BannerDeEntrada({ comercial }: { comercial: boolean }) {
  const tabela = useClientes().data?.tabela;
  const maximo = comercial && tabela ? moedaInteira(tabela.continuo_semanal) : null;
  return (
    <BannerDaTela foto="/banners/parceria.webp"
      titulo={maximo ? <>Ganhe até <span className="whitespace-nowrap text-[rgb(var(--wise-500))]">{maximo}</span> por cliente que fechar</> : "Boas parcerias abrem portas"}
      texto={maximo
        ? "Este é o Wise Partners, o programa de parceria da Wise Makers. Você apresenta uma empresa que precisa vender mais, a Wise faz o trabalho e você recebe quando ela fecha. Os termos vêm primeiro porque são eles que garantem a sua comissão."
        : "Este é o Wise Partners, o programa de parceria da Wise Makers. Você apresenta empresas que precisam vender mais e a Wise faz o trabalho. Os termos vêm primeiro porque dizem o que cada lado faz."}
      destaque acao={{ rotulo: "Ler e aceitar os termos", to: "#aceitar" }}>
      <ol aria-label="Como começar" className="mt-6 flex flex-col gap-2 text-sm font-medium sm:flex-row sm:flex-wrap sm:gap-x-5">
        {PASSOS.map((p, i) => <li key={p} className="flex items-center gap-2"><span aria-hidden className={cn("grid size-6 place-items-center rounded-full text-xs font-bold tabular-nums", i === 0 ? "bg-puro text-[rgb(var(--faixa-fundo))]" : "bg-puro/20")}>{i + 1}</span>{p}</li>)}
      </ol>
    </BannerDaTela>
  );
}

function TelaAceitarTermos({ t }: { t: TermosDoParceiro }) {
  return (
    <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-4xl space-y-6">
      <BannerDeEntrada comercial={t.tipo === "comercial"} />
      <Cabecalho titulo="Vamos começar pelos termos" descricao={`O que a ${t.empresa} e a Wise combinam nesta parceria?`} />
      {t.termos && <div id="aceitar" tabIndex={-1} className="scroll-mt-20 outline-none"><AceitarTermos termos={t.termos} dados={t.dados} comercial={t.tipo === "comercial"} /></div>}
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
