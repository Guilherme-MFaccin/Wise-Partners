import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight, FileText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Dinheiro } from "@/components/kit/Dinheiro";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { BannerDaTela, NoTopo } from "@/components/layout/TopoDaTela";
import { LembreteWhatsApp } from "@/components/kit/LembreteWhatsApp";
import { BarraDeEtapas } from "@/components/kit/BarraDeEtapas";
import { SeloVenda } from "@/components/kit/SeloVenda";
import { LinhaDoTempo } from "@/components/kit/LinhaDoTempo";
import { AcompanhamentoCliente } from "@/components/app-parceiro/AcompanhamentoCliente";
import { ContarAndamento } from "@/components/app-parceiro/ContarAndamento";
import { CartaoContato } from "@/components/app-parceiro/FalarComWise";
import { useCliente, type ClienteDetalhe } from "@/components/app-parceiro/dados";
import { COMISSAO, PASSOS_CLIENTE, linhaDoCliente, lugarDoCliente, mensagemPronta, vendaDoCliente } from "@/components/app-parceiro/jornada";
import { data, moedaInteira } from "@/lib/formato";

// Um cliente (28/12/2026): a faixa com a mensagem pronta e o ganho possível, a etapa do programa e o acompanhamento ao vivo. A venda que não
// segue o programa da Wise mantém a linha do tempo. Quem atualiza o andamento é o time da Wise; o parceiro só conta como está quando a
// venda é dele (cliente que a Wise apresentou).
export default function ClienteDoParceiro() {
  const { id } = useParams();
  const q = useCliente(id);
  const [busca, setBusca] = useSearchParams();
  const contar = busca.get("contar") === "1";
  const abrir = (v: boolean) => setBusca(v ? { contar: "1" } : {}, { replace: true });
  const c = q.data;

  return (
    <div>
      {q.isLoading ? <EsqueletoTela blocos={["h-16", "h-80", "h-32"]} rotulo="Carregando o cliente" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : !c ? <Vazio titulo="Cliente não encontrado">Ele pode ter sido retirado da lista ou não fazer parte da sua empresa.</Vazio>
        : <Detalhe c={c} contar={() => abrir(true)} />}
      {c && c.sentido === "grupo_para_parceiro" && <ContarAndamento c={c} aberto={contar && !c.aguarda_wise} onClose={() => abrir(false)} />}
    </div>
  );
}

function Detalhe({ c, contar }: { c: ClienteDetalhe; contar: () => void }) {
  const mensagem = mensagemPronta(c);
  const recebido = c.sentido === "grupo_para_parceiro";
  const venda = vendaDoCliente(c);
  // Só enquanto há venda aberta e o banco diz que a estimativa vale
  const ganho = c.estimativa && c.tabela ? <>Se fechar, você pode ganhar até <span className="whitespace-nowrap text-[rgb(var(--wise-500))]">{moedaInteira(c.tabela.continuo_semanal)}</span></> : undefined;
  const programa = !!c.passo && c.visivel && lugarDoCliente(c) === "quadro";
  return (
    <>
      <Cabecalho titulo={c.cliente} descricao={recebido ? "Em que pé está a sua venda?" : `Em que pé está a conversa com a ${c.destino}?`} />
      {mensagem ? <NoTopo><LembreteWhatsApp nome={c.cliente} logo={c.logo_caminho} titulo={`Lembre a ${c.cliente} de seguir com a ${c.destino}`} texto={mensagem} destaque={ganho} /></NoTopo>
        : recebido && <BannerDaTela foto="/banners/rfp.webp" titulo="Um cliente que a Wise apresentou a você" texto="Conte como está a conversa. Com a novidade em mãos, a Wise ajuda a fazer esta venda sair." acao={{ rotulo: "Ver o andamento", to: "#tela" }} />}
      <div className="space-y-5">
        {!c.visivel ? (
          <section className="rounded-[22px] border border-border bg-card p-5">
            <h2 className="text-lg font-semibold">Entrou pelo seu link em {data(c.indicado_em)}</h2>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">O cliente preferiu não mostrar o andamento. Ele continua registrado como seu, e a sua comissão aparece aqui quando for liberada.</p>
          </section>
        ) : programa ? (
          <section aria-label="Etapa do cliente" className="relative rounded-[22px] border border-border bg-card p-5 sm:p-7">
            {venda && <SeloVenda estado={venda} className="mb-3 px-3 text-sm sm:absolute sm:right-6 sm:top-6 sm:mb-0" />}
            <BarraDeEtapas rotulo={`Etapas de ${c.cliente}`} etapas={PASSOS_CLIENTE} atual={c.passo!} />
          </section>
        ) : (
          <section aria-label="Andamento" className="max-w-2xl rounded-[22px] border border-border bg-card p-5 sm:p-6">
            <LinhaDoTempo passos={linhaDoCliente(c)} rotulo={`Andamento de ${c.cliente}`} />
            {recebido && c.situacao === "andamento" && (c.aguarda_wise
              ? <p className="mt-5 border-t border-border pt-4 text-sm text-muted-foreground">Você já contou a novidade. A Wise está conferindo.</p>
              : <Button size="lg" className="mt-6 w-full" onClick={contar}>Contar como está</Button>)}
          </section>
        )}

        {c.plano && <LinkDoPlano id={c.id} cliente={c.cliente} falta={c.plano === "falta_acordo"} />}
        {c.acompanhamento && <AcompanhamentoCliente a={c.acompanhamento} cliente={c.cliente} />}

        <div className="max-w-2xl space-y-5">
        <Comissao c={c} />
        {c.protecao_ate && (
          <p className="flex items-start gap-2.5 px-1 text-sm leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> Este cliente está protegido como seu até {data(c.protecao_ate)}. Cada nova conversa renova o prazo.
          </p>
        )}
        <CartaoContato contato={c.contato} texto={`Olá! Queria falar sobre o cliente ${c.cliente}.`} />
        </div>
      </div>
    </>
  );
}

function LinkDoPlano({ id, cliente, falta }: { id: string; cliente: string; falta: boolean }) {
  const caixa = "flex items-center gap-4 rounded-[22px] border border-border bg-card p-5";
  const texto = (
    <>
      <FileText className="size-6 shrink-0 text-menta-400" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">O diagnóstico e o plano</span>
        <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{falta ? `Aparecem aqui quando a ${cliente} aceitar o acordo da consultoria.` : "O que a Wise encontrou e o que a empresa faz em cada mês."}</span>
      </span>
    </>
  );
  if (falta) return <div className={caixa}>{texto}</div>;
  return <Link to={`/parceiro/clientes/${id}/plano`} className={`${caixa} pressionavel sombra-cartao hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}>{texto}<ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden /></Link>;
}

function Comissao({ c }: { c: ClienteDetalhe }) {
  const caixa = "rounded-[22px] border border-border bg-card p-5";
  if (c.comissao_valor != null && c.comissao_estado) {
    return (
      <section aria-labelledby="t-comissao" className={caixa}>
        <h2 id="t-comissao" className="text-[0.9375rem] font-medium text-muted-foreground">Sua comissão</h2>
        <p className="mt-1 text-2xl font-semibold tracking-[-0.02em]"><Dinheiro valor={c.comissao_valor} /></p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{COMISSAO[c.comissao_estado].longo}</p>
        <Link to="/parceiro/comissoes" className="mt-1 inline-flex min-h-11 items-center text-[0.9375rem] font-medium text-menta-400 underline-offset-4 hover:underline">Ver todas as comissões</Link>
      </section>
    );
  }
  if (!c.estimativa && c.situacao === "andamento" && c.comissao_estado === "aguardando_fechamento" && c.comissao_pct) {
    return (
      <section aria-labelledby="t-regra" className={caixa}>
        <h2 id="t-regra" className="text-lg font-semibold">Se fechar, quanto você ganha</h2>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
          {Number(c.comissao_pct).toLocaleString("pt-BR")}%{c.comissao_base ? ` sobre: ${c.comissao_base.toLowerCase()}` : " do valor fechado"}. O valor sai quando o cliente fechar.
        </p>
      </section>
    );
  }
  return null;
}
