import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Check, Copy, MessageCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Dinheiro } from "@/components/kit/Dinheiro";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { LinhaDoTempo } from "@/components/kit/LinhaDoTempo";
import { ContarAndamento } from "@/components/app-parceiro/ContarAndamento";
import { CartaoContato } from "@/components/app-parceiro/FalarComWise";
import { linkWhatsApp } from "@/lib/whatsapp";
import { useCliente, type ClienteDetalhe } from "@/components/app-parceiro/dados";
import { COMISSAO, linhaDoCliente, mensagemPronta } from "@/components/app-parceiro/jornada";
import { data } from "@/lib/formato";

// Um cliente (25/12/2026): a linha do tempo, quanto a empresa ganha e o que dá para fazer para ajudar.
export default function ClienteDoParceiro() {
  const { id } = useParams();
  const q = useCliente(id);
  const [busca, setBusca] = useSearchParams();
  const contar = busca.get("contar") === "1";
  const abrir = (v: boolean) => setBusca(v ? { contar: "1" } : {}, { replace: true });
  const c = q.data;

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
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
  return (
    <>
      <Cabecalho titulo={c.cliente} descricao={recebido ? "Em que pé está a sua venda?" : `Em que pé está a conversa com a ${c.destino}?`} />
      <div className="space-y-5">
        {!c.visivel ? (
          <section className="rounded-[22px] border border-border bg-card p-5">
            <h2 className="text-lg font-semibold">Entrou pelo seu link em {data(c.indicado_em)}</h2>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">O cliente preferiu não mostrar o andamento. Ele continua registrado como seu, e a sua comissão aparece aqui quando for liberada.</p>
          </section>
        ) : (
          <section aria-label="Andamento" className="rounded-[22px] border border-border bg-card p-5 sm:p-6">
            <LinhaDoTempo passos={linhaDoCliente(c)} rotulo={`Andamento de ${c.cliente}`} />
            {recebido && c.situacao === "andamento" && (c.aguarda_wise
              ? <p className="mt-5 border-t border-border pt-4 text-sm text-muted-foreground">Você já contou a novidade. A Wise está conferindo.</p>
              : <Button size="lg" className="mt-6 w-full" onClick={contar}>Contar como está</Button>)}
          </section>
        )}

        {mensagem && <Mensagem texto={mensagem} />}
        <Comissao c={c} />

        {c.protecao_ate && (
          <p className="flex items-start gap-2.5 px-1 text-sm leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> Este cliente está protegido como seu até {data(c.protecao_ate)}. Cada nova conversa renova o prazo.
          </p>
        )}
        <CartaoContato contato={c.contato} texto={`Oi! Queria falar sobre o cliente ${c.cliente}.`} />
      </div>
    </>
  );
}

function Mensagem({ texto }: { texto: string }) {
  const [copiada, setCopiada] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiada(true);
      setTimeout(() => setCopiada(false), 2000);
    } catch { toast.error("Não foi possível copiar agora. Tente de novo."); }
  }
  return (
    <section aria-labelledby="t-mensagem" className="rounded-[22px] border border-border bg-card p-5">
      <h2 id="t-mensagem" className="text-lg font-semibold">Dê uma força para o cliente</h2>
      <p className="mt-3 rounded-[16px] rounded-tl-[4px] bg-muted px-4 py-3 text-[0.9375rem] leading-relaxed">{texto}</p>
      <div className="mt-4 flex gap-2">
        <Button asChild size="lg" className="flex-1 px-4"><a href={linkWhatsApp(texto)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Mandar no WhatsApp<span className="sr-only"> (abre em outra aba)</span></a></Button>
        <Button size="icon" variant="outline" onClick={copiar} aria-label={copiada ? "Mensagem copiada" : "Copiar a mensagem"}>{copiada ? <Check aria-hidden /> : <Copy aria-hidden />}</Button>
      </div>
    </section>
  );
}

function Comissao({ c }: { c: ClienteDetalhe }) {
  const caixa = "rounded-[22px] border border-border bg-card p-5";
  if (c.comissao_valor != null && c.comissao_estado) {
    return (
      <section aria-labelledby="t-comissao" className={caixa}>
        <h2 id="t-comissao" className="text-[0.9375rem] font-medium text-muted-foreground">Sua comissão</h2>
        <p className="mt-1 text-2xl font-semibold tracking-[-0.02em]"><Dinheiro valor={c.comissao_valor} /></p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{COMISSAO[c.comissao_estado].longo}</p>
        <Link to="/parceiro/clientes#comissoes" className="mt-1 inline-flex min-h-11 items-center text-[0.9375rem] font-medium text-menta-400 underline-offset-4 hover:underline">Ver todas as comissões</Link>
      </section>
    );
  }
  if (c.estimativa && c.tabela) {
    const t = c.tabela;
    const linhas = [["Projeto de 1 mês", t.projeto_1_mes], ["Projeto de 2 meses", t.projeto_2_meses], ["Contrato contínuo", t.continuo]] as const;
    return (
      <section aria-labelledby="t-estimativa" className={caixa}>
        <h2 id="t-estimativa" className="text-lg font-semibold">Se fechar, quanto você ganha</h2>
        <dl className="mt-3 divide-y divide-border">
          {linhas.map(([r, v]) => (
            <div key={r} className="flex items-baseline justify-between gap-3 py-2.5 text-[0.9375rem]"><dt>{r}</dt><dd className="font-semibold"><Dinheiro valor={v} /></dd></div>
          ))}
        </dl>
        <p className="mt-2 text-[0.8125rem] leading-relaxed text-muted-foreground">Estimativa pela tabela de preços atual. O valor certo sai quando o cliente fechar.</p>
      </section>
    );
  }
  if (c.situacao === "andamento" && c.comissao_estado === "aguardando_fechamento" && c.comissao_pct) {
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
