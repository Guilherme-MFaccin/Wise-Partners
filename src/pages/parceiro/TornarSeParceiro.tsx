import { Navigate } from "react-router-dom";
import { ClipboardList, HandCoins, Handshake, Link2, Store } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { BannerDaTela } from "@/components/layout/TopoDaTela";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useClientes } from "@/components/app-parceiro/dados";
import { CaminhoSelect, useCaminhoSelect } from "@/components/portal/CaminhoSelect";
import { useMeuParceiro } from "@/components/portal/dados";
import { moedaInteira } from "@/lib/formato";

// Tornar-se parceiro (27/12/2026, migração 104): a empresa que chegou pela indicação de um parceiro também pode indicar. Aqui estão os dois
// passos (os termos e a prova) e o que abre depois. A consultoria não muda. O valor vem da tabela de comissões do banco.
export default function TornarSeParceiro() {
  const acesso = useAcessoHub();
  const p = useMeuParceiro();
  const caminho = useCaminhoSelect(p.data?.id, !!acesso.data?.pode_ser_parceiro);
  const tabela = useClientes().data?.tabela;
  if (acesso.isLoading || p.isLoading || caminho.isLoading) return <EsqueletoTela blocos={["h-16", "h-80", "h-56"]} rotulo="Carregando" />;
  // Já passou na prova: a aba deu lugar à parceria
  if (acesso.data?.parceiro_aberto) return <Navigate to="/parceiro/parceria" replace />;

  const cabecalho = <Cabecalho titulo="Tornar-se parceiro" descricao="O que falta para a sua empresa também indicar clientes e ganhar com isso?" />;
  const erro = acesso.error ?? p.error ?? caminho.error;
  if (erro || !p.data) return <>{cabecalho}<ErroCarga erro={erro ?? "Empresa não encontrada."} aoTentar={() => { acesso.refetch(); p.refetch(); caminho.refetch(); }} /></>;
  if (!acesso.data?.pode_ser_parceiro) return <>{cabecalho}<Vazio titulo="Sem convite por aqui">Esta tela é para empresas que chegaram pela indicação de um parceiro. Fale com a Wise se a sua empresa quer participar do programa.</Vazio></>;

  const aceitou = !!caminho.data?.termos.feito;
  const maximo = tabela ? moedaInteira(tabela.continuo_semanal) : null;
  const acao = aceitou ? { rotulo: "Fazer a prova", to: "/parceiro/curso" } : { rotulo: "Ler e aceitar os termos", to: "/parceiro/contrato" };
  return (
    <div>
      {cabecalho}
      <BannerDaTela foto="/banners/parceria.webp" destaque acao={acao}
        titulo={aceitou ? "Falta só a prova" : maximo ? <>Indique e ganhe até <span className="whitespace-nowrap text-[rgb(var(--wise-500))]">{maximo}</span> por cliente que fechar</> : "A sua empresa também pode indicar"}
        texto={aceitou ? "Os termos já estão aceitos. Passando na prova, o certificado sai na hora e as abas de parceiro abrem no menu."
          : "Você já conhece o trabalho da Wise por dentro. Apresente outra empresa que precisa vender mais: a Wise conduz a venda e você recebe quando ela fecha."} />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <CaminhoSelect parceiroId={p.data.id} titulo="Dois passos para ser parceiro" />
        <GrupoLinhas titulo="O que abre quando você passar">
          <Linha icone={Link2} titulo="Indicar" detalhe="Uma página com a marca da sua empresa e um link só seu" />
          <Linha icone={HandCoins} titulo="Clientes indicados" detalhe="Em que pé está cada empresa e quanto você ganha" />
          <Linha icone={Store} titulo="Comunidade" detalhe="As empresas parceiras, e a sua entre elas" />
          <Linha icone={Handshake} titulo="Pedidos de proposta" detalhe="Clientes que a Wise pode levar até você" />
        </GrupoLinhas>
      </div>
      <p className="mt-6 flex max-w-[68ch] items-start gap-2.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
        <ClipboardList className="mt-1 size-4 shrink-0" aria-hidden /> A consultoria continua igual: tarefas, plano, levantamento e equipe ficam onde estão. Ser parceiro não tem custo nem meta.
      </p>
    </div>
  );
}
