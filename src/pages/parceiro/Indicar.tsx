import { Link, Navigate } from "react-router-dom";
import { ArrowUpRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Bloco, EsqueletoTela } from "@/components/kit/Esqueleto";
import { LinkCopiavel } from "@/components/kit/LinkCopiavel";
import { useLinkAfiliado } from "@/components/app-parceiro/dados";
import { useMomento } from "@/components/app-parceiro/momento";
import { PassarContato } from "@/components/app-parceiro/PassarContato";
import { PreviaPagina } from "@/components/app-parceiro/PreviaPagina";
import { useCaminhoSelect } from "@/components/portal/CaminhoSelect";
import { moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Indicar (26/12/2026): dois jeitos, lado a lado. O parceiro manda o link da página dele, ou passa o contato e a Wise fala com o
// cliente. O formulário vale desde o primeiro dia; o link sai com o curso e a prova (regra de 23/12/2026).
const cartao = "rounded-[22px] border border-border bg-card p-5 sm:p-6";

export default function Indicar() {
  const { parceiroQ: q, termosQ, clientesQ } = useMomento();
  const p = q.data;
  const semLink = p?.tipo_parceria === "comercial" && !p.select_desde;
  const tabela = p?.tipo_parceria === "comercial" ? clientesQ.data?.tabela : null;
  // Antes do aceite não há parceria: a primeira tela são os termos
  if (termosQ.data?.precisa) return <Navigate to="/parceiro" replace />;
  return (
    <div>
      <Cabecalho titulo="Indicar" descricao={semLink ? "Já tem um cliente em mente?" : "Como levar um cliente até a Wise?"} />
      {q.isLoading || termosQ.isLoading ? <EsqueletoTela blocos={["h-96", "h-72"]} rotulo="Carregando" />
        : q.error || !p ? <ErroCarga erro={q.error ?? "Empresa não encontrada."} aoTentar={() => q.refetch()} />
        : (
          <>
            <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
              <div className={cn(cartao, !semLink && "lg:order-2")}><PassarContato titulo={semLink ? "Passe o contato" : "Ou passe o contato"} /></div>
              <div className={cn(!semLink && "max-lg:order-first")}>{semLink ? <PaginaFechada parceiroId={p.id} /> : <MinhaPagina />}</div>
            </div>
            {tabela && (
              <p className="mt-6 text-[0.9375rem] text-muted-foreground">
                Cada cliente que fecha com a Wise paga a você de <b className="font-semibold text-foreground">{moeda(tabela.projeto_1_mes)}</b> a <b className="font-semibold text-foreground">{moeda(tabela.continuo_semanal)}</b>.{" "}
                <Link to="/parceiro/regras" className="font-medium text-foreground underline underline-offset-4">Ver as regras</Link>
              </p>
            )}
          </>
        )}
    </div>
  );
}

function MinhaPagina() {
  const q = useLinkAfiliado();
  if (q.isLoading) return <Bloco className="h-96" />;
  if (q.error || !q.data) return <ErroCarga erro={q.error ?? "Link indisponível."} aoTentar={() => q.refetch()} />;
  return (
    <section aria-labelledby="t-pagina" className={cartao}>
      <h2 id="t-pagina" className="text-xl font-semibold tracking-[-0.015em]">Mande a sua página</h2>
      <p className="mb-5 mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">Quem se cadastra por ela fica registrado como seu cliente.</p>
      <LinkCopiavel link={q.data} />
      <a href={q.data} target="_blank" rel="noopener" tabIndex={-1} aria-hidden className="pressionavel mt-6 block rounded-[18px]"><PreviaPagina /></a>
      <Button asChild size="lg" variant="outline" className="mt-3 h-12 w-full text-base">
        <a href={q.data} target="_blank" rel="noopener">Ver a minha página <ArrowUpRight aria-hidden /><span className="sr-only"> (abre em outra aba)</span></a>
      </Button>
    </section>
  );
}

function PaginaFechada({ parceiroId }: { parceiroId: string }) {
  const { data: c } = useCaminhoSelect(parceiroId);
  const falta = !c ? null : c.curso.feito ? "Falta só a prova." : c.curso.feitos ? `Você fez ${c.curso.feitos} de ${c.curso.total} aulas.` : null;
  return (
    <section aria-labelledby="t-pagina" className={cartao}>
      <h2 id="t-pagina" className="flex items-center gap-2 text-xl font-semibold tracking-[-0.015em]"><Lock className="size-5 text-muted-foreground" aria-hidden /> A sua página</h2>
      <p className="mb-5 mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">Com um link só seu. Sai na hora em que você passar na prova do curso. {falta}</p>
      <PreviaPagina />
      <Button asChild size="lg" variant="outline" className="mt-5 h-12 w-full text-base"><Link to="/parceiro/curso">{c?.curso.feitos ? "Continuar o curso" : "Começar o curso"}</Link></Button>
    </section>
  );
}
