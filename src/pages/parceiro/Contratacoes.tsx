import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { RESULTADOS, useAcessoHub, usePedidos } from "@/components/catalogo/dados";
import { CartaoMais, CartaoServico } from "@/components/kit/CartaoServico";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { Banner } from "@/components/kit/Quadro";
import { BotaoContato } from "@/components/app-parceiro/FalarComWise";
import { andamentoDaCompra, nomeDoServico, ordenarConcorrentes } from "@/components/rfp/contratacao";
import { useRfpPortal, type PedidoDoCliente } from "@/components/rfp/funil";
import { data } from "@/lib/formato";

// Contratações (26/12/2026): o lado de quem compra. Um cartão por serviço, com os logos de quem concorre; tocar no cartão mostra as
// propostas lado a lado. Quem vende acompanha os clientes na aba RFP.
export default function Contratacoes() {
  const { perfil } = useAuth();
  const q = useRfpPortal();
  const acesso = useAcessoHub();
  const feitosQ = usePedidos({ solicitanteId: perfil?.parceiro_id ?? null });
  const cabecalho = <Cabecalho titulo="Contratações" descricao="Que serviço a sua empresa está contratando e quem pode atender?" />;
  if (!perfil?.parceiro_id) return <div>{cabecalho}<Vazio titulo="Sem permissão">Esta tela é das empresas cadastradas no portal.</Vazio></div>;
  const pedidos = q.data?.como_cliente ?? [];
  const abertos = pedidos.filter((p) => p.etapa !== "cancelado" && p.etapa !== "contratado");
  const contratados = pedidos.filter((p) => p.etapa === "contratado");
  const cancelados = pedidos.filter((p) => p.etapa === "cancelado");
  const feitos = feitosQ.data ?? [];
  // A empresa que veio pelo link de um parceiro não tem a Comunidade no menu
  const comunidade = !acesso.data?.cliente_hub;

  return (
    <div>
      {cabecalho}
      {comunidade && (
        <Banner className="mb-8" foto="/banners/contratacoes.webp" titulo="O que mais a sua empresa precisa resolver?"
          texto="A Comunidade tem empresas de vendas, tecnologia, marketing e gestão. A Wise ajuda você a comparar e a escolher."
          acao={{ rotulo: "Escolher na Comunidade", to: "/parceiro/catalogo" }} />
      )}
      {q.isLoading ? <EsqueletoTela blocos={["h-56", "h-56"]} rotulo="Carregando as contratações" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : (
          <div className="space-y-10">
            <section aria-labelledby="t-abertas">
              <h2 id="t-abertas" className="mb-4 text-xl font-semibold tracking-[-0.016em]">{abertos.length ? "Em andamento" : "Nenhuma contratação em andamento"}</h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {abertos.map((p) => <li key={p.id} className="grid"><Cartao p={p} /></li>)}
                {comunidade && <li className="grid"><CartaoMais to="/parceiro/catalogo" titulo={abertos.length ? "Contratar outro serviço" : "Contratar um serviço"} texto="Escolha uma empresa da Comunidade e peça o contato." /></li>}
              </ul>
              {q.data?.contato && <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                <p className="text-[0.9375rem] text-muted-foreground">Não sabe por onde começar? Conte o problema e a Wise procura quem resolve.</p>
                <BotaoContato contato={q.data.contato} texto="Olá! Quero contratar um serviço para a minha empresa e preciso de ajuda para escolher." rotulo="Falar com a Wise" variant="outline" />
              </div>}
            </section>

            {contratados.length > 0 && (
              <section aria-labelledby="t-contratados">
                <h2 id="t-contratados" className="mb-4 text-xl font-semibold tracking-[-0.016em]">Já contratados</h2>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{contratados.map((p) => <li key={p.id} className="grid"><Cartao p={p} /></li>)}</ul>
              </section>
            )}

            {feitosQ.error ? <ErroCarga erro={feitosQ.error} aoTentar={() => feitosQ.refetch()} /> : feitos.length > 0 && (
              <GrupoLinhas titulo="Contatos que você pediu na Comunidade" className="max-w-2xl">
                {feitos.map((f) => (
                  <Linha key={f.id} to={`/parceiro/catalogo/${f.ofertante_id}`} frente={<AvatarEmpresa nome={f.ofertante_nome || f.ofertante?.nome_fantasia || "Empresa"} caminho={null} className="rounded-[12px] !border-border" />}
                    titulo={f.ofertante_nome || f.ofertante?.nome_fantasia} detalhe={`${f.titulo_oferta}. Pedido em ${data(f.created_at)}`} direita={<span className="text-[0.8125rem] text-muted-foreground">{RESULTADOS[f.resultado]}</span>} />
                ))}
              </GrupoLinhas>
            )}

            {cancelados.length > 0 && (
              <Dobras className="max-w-2xl"><Dobra titulo={cancelados.length === 1 ? "1 contratação cancelada" : `${cancelados.length} contratações canceladas`}>
                <ul className="-mx-4 -mb-4 divide-y divide-border border-t border-border">{cancelados.map((p) => <Linha key={p.id} to={`/parceiro/contratacoes/${p.id}`} titulo={nomeDoServico(p.titulo)} detalhe={`Cancelada em ${data(p.etapa_desde)}`} />)}</ul>
              </Dobra></Dobras>
            )}
          </div>
        )}
    </div>
  );
}

function Cartao({ p }: { p: PedidoDoCliente }) {
  // Depois da escolha, o cartão mostra só quem ficou com o serviço
  const escolhida = p.participantes.filter((x) => x.situacao === "escolhido");
  const mostrar = p.etapa === "contratado" && escolhida.length ? escolhida : ordenarConcorrentes(p.participantes);
  return (
    <CartaoServico to={`/parceiro/contratacoes/${p.id}`} nome={nomeDoServico(p.titulo)} destaque={p.etapa === "decisao"}
      empresas={mostrar.map((x) => ({ id: x.id, nome: x.nome, logo: x.logo_caminho }))} vazio="A Wise está escolhendo as empresas que vão concorrer."
      frase={p.etapa === "contratado" && escolhida.length ? `Com a ${escolhida[0].nome}` : andamentoDaCompra(p.etapa).frase} />
  );
}
