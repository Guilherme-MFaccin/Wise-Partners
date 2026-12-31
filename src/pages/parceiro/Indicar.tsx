import { Link } from "react-router-dom";
import { ArrowUpRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Aviso } from "@/components/kit/Aviso";
import { Bloco, EsqueletoTela } from "@/components/kit/Esqueleto";
import { LinkCopiavel } from "@/components/kit/LinkCopiavel";
import { useLinkAfiliado } from "@/components/app-parceiro/dados";
import { useMomento } from "@/components/app-parceiro/momento";
import { PassarContato } from "@/components/app-parceiro/PassarContato";
import { VagasConsultoria } from "@/components/kit/VagasConsultoria";
import { PreviaPagina } from "@/components/app-parceiro/PreviaPagina";
import { useCaminhoSelect } from "@/components/portal/CaminhoSelect";
import { BannerDaTela } from "@/components/layout/TopoDaTela";
import { FaixaResultados } from "@/components/landing/Parceiros";
import { PADRAO_CLIENTE } from "@/lib/paginas";
import { moedaInteira } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Indicar (26/12/2026): dois jeitos, lado a lado. O parceiro manda o link da página dele, ou passa o contato e a Wise fala com o
// cliente. O formulário vale desde o primeiro dia; o link sai com a prova (as aulas são opcionais desde 27/12/2026). Em cima, quanto
// cada cliente rende; embaixo, os depoimentos em vídeo de quem já fez com a Wise.
const resultados = PADRAO_CLIENTE.secoes.resultados;
const cartao = "rounded-[22px] border border-border bg-card p-5 sm:p-6";

export default function Indicar() {
  const { parceiroQ: q, termosQ, clientesQ } = useMomento();
  const p = q.data;
  const semLink = !!p && p.tipo_parceria !== "institucional" && !p.select_desde;
  const tabela = p?.tipo_parceria === "comercial" ? clientesQ.data?.tabela : null;
  // Antes do aceite não há parceria: a tela mostra quanto rende e como é a página, e o que falta para começar
  const faltaAceite = !!termosQ.data?.precisa;
  return (
    <div>
      <Cabecalho titulo="Indicar" descricao={semLink ? "Já tem um cliente em mente?" : "Como levar um cliente até a Wise?"} />
      {q.isLoading || termosQ.isLoading ? <EsqueletoTela blocos={["h-96", "h-72"]} rotulo="Carregando" />
        : q.error || !p ? <ErroCarga erro={q.error ?? "Empresa não encontrada."} aoTentar={() => q.refetch()} />
        : (
          <>
            {tabela && (
              <BannerDaTela foto="/landing/evento.webp"
                titulo={<>Um cliente que fecha rende até <span className="whitespace-nowrap text-[rgb(var(--wise-500))]">{moedaInteira(tabela.continuo_semanal)}</span> para você</>}
                texto={`A partir de ${moedaInteira(tabela.projeto_1_mes)} no projeto de um mês. Você apresenta a empresa e a Wise conduz a venda.`}
                acao={{ rotulo: "Indicar agora", to: "#tela" }}>
                <Link to="/parceiro/regras" className="mt-3 inline-flex min-h-11 w-fit items-center rounded-full px-5 text-[0.9375rem] font-medium text-puro/85 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-puro">Quanto rende cada projeto</Link>
              </BannerDaTela>
            )}
            {p.tipo_parceria !== "cliente" && <VagasConsultoria className="mb-5" />}
            <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
              {faltaAceite ? <Aviso titulo="Aceite os termos para indicar" botao="Ler e aceitar os termos" para="/parceiro/contrato">Depois do aceite, você já pode passar o contato de um cliente por aqui.</Aviso>
                : <div className={cn(cartao, !semLink && "lg:order-2")}><PassarContato titulo={semLink ? "Passe o contato" : "Ou passe o contato"} /></div>}
              <div className={cn(!semLink && !faltaAceite && "max-lg:order-first")}>{semLink || faltaAceite ? <PaginaFechada parceiroId={p.id} faltaAceite={faltaAceite} /> : <MinhaPagina />}</div>
            </div>
            <section aria-labelledby="t-resultados" className="mt-12 sm:mt-16">
              <h2 id="t-resultados" className="text-balance font-display text-[1.625rem] font-bold leading-[1.12] tracking-[-0.024em] sm:text-3xl">{resultados.titulo}</h2>
              <p className="mb-6 mt-2 max-w-[60ch] text-base leading-relaxed text-muted-foreground lg:mb-0">{resultados.texto}</p>
              <FaixaResultados sempreCarrossel />
              {resultados.nota && <p className="mt-3 max-w-[80ch] text-sm text-muted-foreground">{resultados.nota}</p>}
            </section>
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

function PaginaFechada({ parceiroId, faltaAceite }: { parceiroId: string; faltaAceite: boolean }) {
  const { data: c } = useCaminhoSelect(parceiroId);
  return (
    <section aria-labelledby="t-pagina" className={cartao}>
      <h2 id="t-pagina" className="flex items-center gap-2 text-xl font-semibold tracking-[-0.015em]"><Lock className="size-5 text-muted-foreground" aria-hidden /> A sua página</h2>
      <p className="mb-5 mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">Com um link só seu, que sai na hora em que você passa na prova. São {c?.prova.perguntas ?? 18} perguntas.</p>
      <PreviaPagina />
      {!faltaAceite && <Button asChild size="lg" className="mt-5 h-12 w-full text-base"><Link to="/parceiro/curso">Fazer a prova</Link></Button>}
    </section>
  );
}
