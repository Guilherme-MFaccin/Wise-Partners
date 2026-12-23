import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { BotaoEsconderValores, Dinheiro } from "@/components/kit/Dinheiro";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { BotaoContato } from "@/components/app-parceiro/FalarComWise";
import { useGanhos, type DadosGanhos, type ItemGanho } from "@/components/app-parceiro/dados";
import { COMISSAO } from "@/components/app-parceiro/jornada";
import { useMeuParceiro } from "@/components/portal/dados";
import { diaCurto } from "@/lib/formato";

// Ganhos (25/12/2026): o extrato de comissões. Primeiro o que está para cair, depois o que já caiu, e a regra para quem quiser ler.
export default function Ganhos() {
  const q = useGanhos();
  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <Cabecalho titulo="Ganhos" descricao="Quanto você já ganhou e quando cai o próximo?" />
      {q.isLoading ? <EsqueletoTela blocos={["h-40", "h-64"]} rotulo="Carregando os seus ganhos" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : !q.data!.resumo.recebe_comissao ? <Vazio titulo="Esta parceria não tem comissão">Instituições públicas participam do programa sem comissão, como está nos termos de serviço.</Vazio>
        : <Extrato d={q.data!} />}
    </div>
  );
}

const PARCELA: Record<string, string> = { pontual: "projeto", continuo: "primeira mensalidade" };

function Extrato({ d }: { d: DadosGanhos }) {
  const { data: p } = useMeuParceiro();
  const g = d.resumo;
  const pagas = d.itens.filter((i) => i.estado === "paga");
  const abertas = d.itens.filter((i) => i.estado !== "paga");
  const liberadas = abertas.some((i) => i.estado === "a_pagar");
  return (
    <div className="space-y-5">
      <section aria-label="Resumo" className="rounded-[22px] border border-border bg-card p-5 sm:p-6 baixa:!p-4">
        <div className="-mr-2 -mt-2 flex items-center justify-between gap-2">
          <h2 className="text-[0.9375rem] font-medium text-muted-foreground">A receber</h2>
          <BotaoEsconderValores />
        </div>
        <p className="font-display text-[clamp(1.75rem,10vw,2.5rem)] font-bold leading-none tracking-[-0.03em] sm:text-5xl"><Dinheiro valor={g.a_receber} /></p>
        <p className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-border pt-4 text-[0.9375rem]"><span className="text-muted-foreground">Já recebido</span><span className="font-semibold"><Dinheiro valor={g.recebido} /></span></p>
        {liberadas && (
          <BotaoContato size="lg" className="mt-5 w-full" contato={d.contato} rotulo="Mandar a nota fiscal" texto={`Oi! Aqui é da ${p?.nome_fantasia ?? "empresa"}. Segue a nota fiscal da minha comissão.`} />
        )}
      </section>

      {abertas.length > 0 && <GrupoLinhas titulo="Para cair">{abertas.map((i) => <Item key={i.id} i={i} />)}</GrupoLinhas>}
      {pagas.length > 0 && <GrupoLinhas titulo="Já caiu">{pagas.map((i) => <Item key={i.id} i={i} />)}</GrupoLinhas>}

      {d.itens.length === 0 && (
        <div className="rounded-[22px] border border-border bg-card px-6 py-8 text-center">
          <h2 className="text-lg font-semibold">Nenhuma comissão ainda</h2>
          <p className="mx-auto mt-1.5 max-w-[40ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            {g.abertos > 0 ? `Você tem ${g.abertos === 1 ? "1 cliente" : `${g.abertos} clientes`} em andamento com a Wise. Quando um deles fechar, o valor aparece aqui.` : "Quando um cliente seu fechar com a Wise, o valor aparece aqui."}
          </p>
          <Button asChild size="lg" variant={g.abertos > 0 ? "outline" : "default"} className="mt-6">
            {g.abertos > 0 ? <Link to="/parceiro/clientes">Ver os clientes</Link> : <Link to="/parceiro/indicar">Indicar um cliente</Link>}
          </Button>
        </div>
      )}

      <Dobras>
        <Dobra titulo="Quanto eu ganho por cliente?">
          <ul className="space-y-2">
            <li><b className="font-semibold text-foreground">Wise Makers:</b> {d.tabela ? `${n(d.tabela.pct_projeto)}% do projeto de 1 ou 2 meses e ${n(d.tabela.pct_continuo)}% da primeira mensalidade do contrato contínuo.` : "os percentuais estão em Nível e regras."}</li>
            {d.tabela && <li>Pela tabela de hoje: <Dinheiro valor={d.tabela.projeto_1_mes} /> no projeto de 1 mês, <Dinheiro valor={d.tabela.projeto_2_meses} /> no de 2 meses e <Dinheiro valor={d.tabela.continuo} /> no contínuo.</li>}
            <li><b className="font-semibold text-foreground">Tríade:</b> 40% da primeira parcela.</li>
            <li><b className="font-semibold text-foreground">Swallow:</b> 6% do valor do projeto.</li>
          </ul>
        </Dobra>
        <Dobra titulo="Quando o dinheiro cai?">
          Depois que o pagamento do cliente compensar, a comissão é liberada. Você manda a nota fiscal (ou a fatura, fora do Brasil) e a Wise paga na conta da sua empresa.
        </Dobra>
        <Dobra titulo="O que não gera comissão?">O diagnóstico gratuito, o acesso do cliente ao portal e as renovações de contrato.</Dobra>
      </Dobras>
    </div>
  );
}

const n = (v: number) => Number(v).toLocaleString("pt-BR");

function Item({ i }: { i: ItemGanho }) {
  const parte = i.parcela ? PARCELA[i.parcela] : undefined;
  return (
    <Linha to={`/parceiro/clientes/${i.cliente_id}`} titulo={i.cliente} detalhe={parte ? `${i.destino}, ${parte}` : i.destino}
      direita={<><span className="block font-semibold"><Dinheiro valor={i.valor} /></span>
        <span className="text-[0.8125rem] text-muted-foreground">{i.estado === "paga" ? diaCurto(i.em) : COMISSAO[i.estado].curto}</span></>} />
  );
}
