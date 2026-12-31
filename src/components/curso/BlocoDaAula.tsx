import { useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { PreviaPagina } from "@/components/app-parceiro/PreviaPagina";
import { FOTOS_MOMENTO } from "@/components/landing/ClienteParceiro";
import { Beneficios, CabecalhoSecao, CartoesPublico, FOTOS_BENEFICIO, FaixaResultados, JornadaPaga, ListaEntregas, Recibo } from "@/components/landing/Parceiros";
import { carregarConfig } from "@/lib/landing";
import { PADRAO_CLIENTE, PADRAO_PARCEIROS, montarConteudo, resolverDados } from "@/lib/paginas";

// Embaixo de cada aula, a parte da página de parceiros que mostra o assunto dela (26/12/2026). Os blocos, os textos e os preços são os
// mesmos das páginas públicas: mudou lá, muda aqui.
export function BlocoDaAula({ n }: { n: number }) {
  const { data: cfg } = useQuery({ queryKey: ["landing-parceiros"], queryFn: carregarConfig, retry: 0, staleTime: 5 * 60_000 });
  const { s, cliente, valores } = useMemo(() => {
    const { valores, vars } = resolverDados(cfg);
    return { valores, s: montarConteudo(PADRAO_PARCEIROS, cfg?.conteudo, vars).secoes, cliente: montarConteudo(PADRAO_CLIENTE, null, vars).secoes };
  }, [cfg]);

  switch (n) {
    case 1: return <Parte titulo={s.resultados.titulo} texto={s.resultados.texto}><FaixaResultados /></Parte>;
    case 2: return (
      <Parte titulo="Algum cliente seu está assim?" texto="Toque em cada cartão para ver o que a consultoria muda. É o que ele lê na sua página.">
        <CartoesPublico itens={cliente.para_quem.itens} fotos={FOTOS_MOMENTO} />
      </Parte>
    );
    case 3: return <Parte titulo={s.beneficios.titulo}><Beneficios itens={s.beneficios.itens} fotos={FOTOS_BENEFICIO} total={valores.total.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })} /></Parte>;
    case 4: return <Parte titulo="É isto que o seu cliente abre." texto="A página é sua: o seu logo, as suas cores e o vídeo que explica a consultoria."><PreviaPagina className="mt-8 max-w-2xl" /></Parte>;
    case 5: return (
      <Parte titulo="O que o seu cliente recebe na consultoria.">
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-start"><Recibo valores={valores} /><ListaEntregas itens={s.incluido.itens} colunas="sm:grid-cols-2" /></div>
      </Parte>
    );
    case 6: return <Parte titulo={s.jornada.titulo} texto={s.jornada.texto}><JornadaPaga itens={s.jornada.itens} valores={valores} nota={s.jornada.nota} /></Parte>;
    default: return null;
  }
}

function Parte({ titulo, texto, children }: { titulo: string; texto?: string; children: ReactNode }) {
  return (
    <section aria-labelledby="t-parte" className="mt-14 border-t border-border pt-10 sm:mt-20 sm:pt-14">
      <CabecalhoSecao id="t-parte" titulo={titulo} texto={texto} />
      {children}
    </section>
  );
}
