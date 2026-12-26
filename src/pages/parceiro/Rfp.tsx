import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { useRfpPortal } from "@/components/rfp/funil";
import { processoDe, type EtapaVenda } from "@/components/rfp/processos";
import { agoraDoFornecedor, colunaFornecedor } from "@/components/rfp/trilha";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { CartaoKanban, Kanban } from "@/components/kit/Kanban";
import { Linha } from "@/components/kit/Lista";

// RFP na área da empresa: o lado de quem vende. Um quadro com os pedidos em que a empresa foi chamada (27/12/2026), cada um na própria página:
// só a participação dela, nunca os outros fornecedores nem quantos são. As colunas seguem o processo de venda da empresa (processos.ts). Quem compra tem a aba Contratações (26/12/2026).
export default function RfpPortal() {
  const { perfil } = useAuth();
  const consulta = useRfpPortal();
  if (!perfil?.parceiro_id) return <div><Cabecalho titulo="RFP" /><Vazio titulo="Sem permissão">Esta tela é das empresas cadastradas no portal.</Vazio></div>;
  const { como_fornecedor, processo } = consulta.data ?? { como_fornecedor: [], processo: "geral" };
  const etapas = processoDe(processo).etapas;
  const encerrados = como_fornecedor.filter((p) => colunaFornecedor(p.minha, p.etapa) === "encerrado");

  return (
    <div>
      <Cabecalho titulo="RFP" descricao="Em que pé está cada empresa que pediu proposta para você?" />
      {consulta.isLoading ? <EsqueletoTela blocos={["h-96"]} rotulo="Carregando os pedidos de RFP" />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : (
            <section aria-label="Pedidos em que a sua empresa é fornecedora" className="space-y-6">
              {!como_fornecedor.length && (
                <div className="rounded-[22px] border border-border bg-card p-6 sm:p-8">
                  <h2 className="text-balance text-2xl font-semibold tracking-[-0.02em]">O primeiro pedido aparece aqui</h2>
                  <p className="mt-2 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Quando um cliente da Wise procurar uma solução como a sua, você recebe um convite. Estas são as etapas até o contrato: toque no "i" para ver o que cada uma espera.</p>
                </div>
              )}
              <Kanban rotulo="Pedidos por etapa" chave={(p) => p.participante_id} vazio="Nenhum pedido aqui"
                colunas={etapas.map((e, i) => ({ id: e.chave, titulo: e.titulo, ajuda: <AjudaDaEtapa e={e} seguinte={etapas[i + 1]} />, itens: como_fornecedor.filter((p) => colunaFornecedor(p.minha, p.etapa) === e.chave) }))}
                cartao={(p) => (
                  <CartaoKanban to={`/parceiro/rfp/${p.id}`} nome={p.cliente} logo={p.cliente_logo} titulo={p.minha.solucao ?? p.titulo} frase={agoraDoFornecedor(p.minha, p.etapa, p.cliente).frase}
                    aviso={colunaFornecedor(p.minha, p.etapa) === "convite" ? "Novo" : undefined} rodape={p.minha.proposta_valor ?? undefined} />
                )} />
              {como_fornecedor.length > 0 && <p className="text-[0.9375rem] text-muted-foreground">Quem move os cartões é a Wise. Teve novidade? Abra o cliente e conte.</p>}
              {encerrados.length > 0 && (
                <Dobras className="max-w-2xl"><Dobra titulo={encerrados.length === 1 ? "1 pedido encerrado" : `${encerrados.length} pedidos encerrados`}>
                  <ul className="-mx-4 -mb-4 divide-y divide-border border-t border-border">{encerrados.map((p) => (
                    <Linha key={p.participante_id} to={`/parceiro/rfp/${p.id}`} frente={<AvatarEmpresa nome={p.cliente} caminho={p.cliente_logo} className="rounded-[12px]" />} titulo={p.cliente} detalhe={agoraDoFornecedor(p.minha, p.etapa, p.cliente).frase} />
                  ))}</ul>
                </Dobra></Dobras>
              )}
            </section>
      )}
    </div>
  );
}

// O "i" de cada coluna: por que o cliente está ali, quem faz o quê agora e o que leva à coluna seguinte
function AjudaDaEtapa({ e, seguinte }: { e: EtapaVenda; seguinte?: EtapaVenda }) {
  const linhas = [["Já aconteceu", e.chegou], [seguinte ? "Falta" : "E agora", e.falta], ...(seguinte ? [[`Vai para ${seguinte.titulo}`, `Quando ${e.passa}.`]] : [])];
  return (
    <dl className="space-y-3.5 text-[0.9375rem] leading-snug">
      {linhas.map(([rotulo, texto]) => <div key={rotulo}><dt className="text-[0.8125rem] text-muted-foreground">{rotulo}</dt><dd className="mt-0.5">{texto}</dd></div>)}
    </dl>
  );
}
