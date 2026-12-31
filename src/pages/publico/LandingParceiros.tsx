import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LogIn, MessageCircle, ShieldCheck, Unlock, Wallet } from "lucide-react";
import { FormularioCadastro } from "@/components/landing/FormularioCadastro";
import { Logo } from "@/components/comum/Logo";
import { VagasConsultoria } from "@/components/kit/VagasConsultoria";
import { useVagas } from "@/hooks/useVagas";
import { FaixaLogos, Video } from "@/components/landing/Blocos";
import { BarraFixa, EsqueletoPagina, ListaPerguntas, PaginaAviso, useBarraFixa, useCabecalhoPagina } from "@/components/landing/Secoes";
import {
  Aurora, AvisoConsentimento, Beneficios, Bloco, BotaoPausa, CabecalhoSecao, CartoesGrupo, CartoesPublico, ComunidadeEmpresas, DoisCaminhos,
  FOTOS_BENEFICIO, FOTOS_PUBLICO, FaixaEvento, FaixaResultados, Incluido, JornadaPaga, Numeros, lerConsentimento, useAuroraPausada, useCabecalhoRecolhe,
} from "@/components/landing/Parceiros";
import { Button } from "@/components/ui/button";
import { capturarOrigem, carregarConfig, iniciarMedicao, type ConfigLanding } from "@/lib/landing";
import { useMedicaoPagina } from "@/lib/medicao";
import { PADRAO_CRM_ERP, PADRAO_CRM_ERP_PAGO, PADRAO_PARCEIROS, PADRAO_PARCEIROS_PAGO, montarConteudo, reais, resolverDados, variaveisVagas } from "@/lib/paginas";
import { cn } from "@/lib/utils";

// Página de parceiros (/parceiros), refeita em 17/12/2026 a partir das 33 respostas do formulário de decisões.
// Pergunta que a página responde: "O que a minha empresa ganha sendo parceira da Wise, e como eu entro?"
// Ordem do vídeo: topo, números, para quem é, como funciona, benefícios, o que recebe, jornada, resultados, grupo,
// catálogo, evento, perguntas e cadastro. Textos em src/lib/paginas.ts; valores e perfil da reunião vêm do banco.

// Última configuração recebida, guardada no navegador (só o que a página pública já mostra)
const CHAVE_CFG = "wp_cfg_landing";
function lerConfigGuardada(): ConfigLanding | undefined {
  try {
    const t = localStorage.getItem(CHAVE_CFG);
    return t ? (JSON.parse(t) as ConfigLanding) : undefined;
  } catch {
    return undefined;
  }
}
async function carregarConfigGuardando(): Promise<ConfigLanding> {
  const cfg = await carregarConfig();
  try {
    localStorage.setItem(CHAVE_CFG, JSON.stringify(cfg));
  } catch {
    // sem armazenamento: segue sem guardar
  }
  return cfg;
}

// Campanhas com endereço próprio (28/11/2026): a página geral fica em /parceiros; cada campanha tem o seu caminho e o seu texto.
const CAMPANHAS = {
  "crm-erp": { pagina: "parceiros-crm-erp", padrao: PADRAO_CRM_ERP, pago: PADRAO_CRM_ERP_PAGO, titulo: "Wise Partners | Consultoria comercial incluída no seu CRM ou ERP", interesses: ["ser_parceiro"] },
} as const;
export type CampanhaParceiros = keyof typeof CAMPANHAS;

const ICONES_CADASTRO = [Wallet, Unlock, MessageCircle];

// O valor da oferta aparece em menta dentro do título do topo
function destacarValor(titulo: string, valor: string) {
  const i = titulo.indexOf(valor);
  if (i < 0) return titulo;
  return <>{titulo.slice(0, i)}<span className="whitespace-nowrap text-menta-400">{valor}</span>{titulo.slice(i + valor.length)}</>;
}

export default function LandingParceiros({ campanha }: { campanha?: CampanhaParceiros }) {
  const { rolou, escondido } = useCabecalhoRecolhe();
  const aurora = useAuroraPausada();
  useMemo(() => capturarOrigem(), []);
  const c = campanha ? CAMPANHAS[campanha] : null;
  useCabecalhoPagina(c?.titulo ?? "Wise Partners | Programa de parceiros da Wise Makers");
  const contarClique = useMedicaoPagina(c?.pagina ?? "parceiros");

  const { data: cfg, isLoading, isError, refetch } = useQuery<ConfigLanding>({
    queryKey: ["landing-parceiros"], queryFn: carregarConfigGuardando, retry: 1, staleTime: 5 * 60_000,
    // Quem já visitou abre com o conteúdo da última visita; a configuração nova chega por cima
    placeholderData: lerConfigGuardada,
  });

  // As vagas sem custo vêm do banco; quando acabam, os textos passam a falar em consultoria paga
  const { data: vagas } = useVagas();
  const gratis = vagas?.gratis !== false;
  const { valores, vars } = useMemo(() => {
    const d = resolverDados(cfg);
    return { ...d, vars: { ...d.vars, ...variaveisVagas(vagas) } };
  }, [cfg, vagas]);
  const conteudo = useMemo(() => (c ? montarConteudo(gratis ? c.padrao : c.pago, null, vars)
    : montarConteudo(gratis ? PADRAO_PARCEIROS : PADRAO_PARCEIROS_PAGO, cfg?.conteudo, vars)), [c, gratis, cfg?.conteudo, vars]);
  const s = conteudo.secoes;
  const foraDoAr = !!cfg && !cfg.publicada;
  const carregandoTudo = isLoading && !cfg;
  const { ctaTopo, formRef, fimRef, visivel: barraVisivel } = useBarraFixa(!carregandoTudo && !foraDoAr);

  // Pixel do Meta e GA4 só depois de "Aceitar" no aviso de cookies
  const [medir, setMedir] = useState(() => lerConsentimento() === "aceito");
  useEffect(() => {
    if (medir && cfg?.publicada) iniciarMedicao(cfg);
  }, [medir, cfg]);

  // "Cliente do Grupo Tríade? Conheça a comunidade." no topo abre a aba do cliente do grupo em Como funciona
  const [caminho, setCaminho] = useState("parceiro");
  const abrirCaminhoGrupo = () => setCaminho("grupo");
  const irParaCadastro = () => { contarClique(); rolarParaCadastro(); };
  const rolarParaCadastro = () => formRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  // Quem chega de /comunidade/cadastro ou de um link com #cadastro vai direto ao formulário
  useEffect(() => {
    if (!carregandoTudo && window.location.hash === "#cadastro") setTimeout(() => formRef.current?.scrollIntoView({ block: "start" }), 50);
  }, [carregandoTudo, formRef]);

  if (carregandoTudo) return <EsqueletoPagina />;
  if (foraDoAr) {
    return (
      <PaginaAviso titulo="O cadastro no Wise Partners está fora do ar no momento."
        texto="Volte em breve ou fale com a Wise Makers pelo e-mail contato@wisemakers.com.br."
        acao={<Button asChild variant="outline"><Link to="/login">Entrar no portal</Link></Button>} />
    );
  }

  const fixoTexto = s.topo.botao || "Quero ser parceiro";
  const grupo = cfg?.empresas_grupo ?? [];
  const avisoCliente = s.topo.itens[0];
  const botaoCadastro = <Button size="lg" onClick={irParaCadastro} className="h-12 px-6 text-base">{fixoTexto}</Button>;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-background text-foreground">
      <Aurora pausada={aurora.pausada} />

      <header className={cn("material-barra sticky top-0 z-20 border-b transition-[transform,border-color] duration-200 ease-out motion-reduce:transition-none",
        rolou ? "borda-material" : "border-transparent", escondido && "max-sm:-translate-y-full")}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <span className="flex min-w-0 items-center gap-3">
            <Logo className="h-7 shrink-0" />
            <span className="hidden border-l border-white/15 pl-3 text-sm font-semibold sm:inline">Wise Partners</span>
          </span>
          <nav className="flex items-center gap-2" aria-label="Acesso">
            <Button asChild variant="outline" size="sm"><Link to="/login"><LogIn aria-hidden />Entrar</Link></Button>
            <Button size="sm" onClick={irParaCadastro}>Cadastrar</Button>
          </nav>
        </div>
      </header>

      <main className="relative z-[1]">
        {/* 1. Topo: a oferta do parceiro primeiro, o vídeo ao lado e, logo abaixo, o caminho de quem já é cliente do grupo */}
        <section className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-10 pt-10 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-x-12 lg:pb-14 lg:pt-16">
          <div className="min-w-0 lg:self-center">
            {s.topo.eyebrow && <p className="mb-3 text-sm font-semibold text-menta-400">{s.topo.eyebrow}</p>}
            <h1 className="text-balance break-words font-display text-[40px] font-extrabold leading-[1.04] sm:text-[56px]">{destacarValor(s.topo.titulo, reais(valores.total))}</h1>
            {s.topo.texto && <p className="mt-5 max-w-[44ch] text-lg text-neutro-100 sm:text-xl">{s.topo.texto}</p>}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button ref={ctaTopo} size="lg" onClick={irParaCadastro} className="h-12 self-start rounded-full px-7 text-base">{fixoTexto}</Button>
              {s.topo.nota && <p className="text-sm text-neutro-300">{s.topo.nota}</p>}
            </div>
            <VagasConsultoria className="mt-6" />
            {avisoCliente && (
              <p className="mt-6 text-sm text-neutro-300">
                {avisoCliente.titulo}{" "}
                <a href="#como-funciona" onClick={abrirCaminhoGrupo}
                  className="rounded-sm font-medium text-neutro-100 underline decoration-white/30 underline-offset-4 transition-colors hover:text-foreground hover:decoration-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {avisoCliente.texto}
                </a>
              </p>
            )}
          </div>
          <div className="w-full min-w-0 sm:max-w-[560px] lg:max-w-none lg:self-center">
            <Video url={cfg?.video_url ?? null} formato={cfg?.video_formato} carregando={!cfg && !isError} />
          </div>
        </section>

        {/* 2. Números e logos */}
        {s.numeros.visivel && <Numeros numero={s.numeros.titulo} texto={s.numeros.texto} />}
        {s.logos.visivel && <FaixaLogos titulo={s.logos.titulo} />}

        {/* 3. Para quem é */}
        {s.para_quem.visivel && (
          <Bloco id="para-quem" rotulo="para-quem-titulo">
            <CabecalhoSecao id="para-quem-titulo" eyebrow={s.para_quem.eyebrow} titulo={s.para_quem.titulo} texto={s.para_quem.texto} />
            <CartoesPublico itens={s.para_quem.itens} fotos={FOTOS_PUBLICO} />
          </Bloco>
        )}

        {/* 4. Como funciona: dois caminhos */}
        {s.como_funciona.visivel && (
          <Bloco id="como-funciona" rotulo="como-funciona-titulo" className="scroll-mt-16">
            <CabecalhoSecao id="como-funciona-titulo" eyebrow={s.como_funciona.eyebrow} titulo={s.como_funciona.titulo} texto={s.como_funciona.texto} />
            <DoisCaminhos parceiro={s.como_funciona.itens} grupo={s.como_funciona.itens_grupo} aba={caminho} aoMudar={setCaminho} />
          </Bloco>
        )}

        {/* 5. Benefícios */}
        {s.beneficios.visivel && (
          <Bloco rotulo="beneficios-titulo">
            <CabecalhoSecao id="beneficios-titulo" eyebrow={s.beneficios.eyebrow} titulo={s.beneficios.titulo} texto={s.beneficios.texto} />
            <Beneficios itens={s.beneficios.itens} fotos={FOTOS_BENEFICIO} total={reais(valores.total)} />
          </Bloco>
        )}

        {/* 6. O que cada um recebe, com o recibo */}
        {s.incluido.visivel && (
          <Bloco rotulo="incluido-titulo">
            <CabecalhoSecao id="incluido-titulo" eyebrow={s.incluido.eyebrow} titulo={s.incluido.titulo} texto={s.incluido.texto} />
            <Incluido cliente={s.incluido.itens} parceiro={s.incluido.itens_parceiro} valores={valores} frase={s.incluido.nota} />
          </Bloco>
        )}

        {/* 7. Jornada paga e a comissão em cada formato */}
        {s.jornada.visivel && (
          <Bloco rotulo="jornada-titulo">
            <CabecalhoSecao id="jornada-titulo" eyebrow={s.jornada.eyebrow} titulo={s.jornada.titulo} texto={s.jornada.texto} centro />
            <JornadaPaga itens={s.jornada.itens} valores={valores} nota={s.jornada.nota} />
          </Bloco>
        )}

        {/* 8. Resultados */}
        {s.resultados.visivel && (
          <Bloco rotulo="resultados-titulo">
            <CabecalhoSecao id="resultados-titulo" eyebrow={s.resultados.eyebrow} titulo={s.resultados.titulo} texto={s.resultados.texto} />
            <FaixaResultados />
            {s.resultados.nota && <p className="mt-4 text-sm text-neutro-300">{s.resultados.nota}</p>}
          </Bloco>
        )}

        {/* 9. Empresas do grupo */}
        {s.grupo.visivel && grupo.length > 0 && (
          <Bloco rotulo="grupo-titulo">
            <CabecalhoSecao id="grupo-titulo" eyebrow={s.grupo.eyebrow} titulo={s.grupo.titulo} texto={s.grupo.texto} />
            <CartoesGrupo empresas={grupo} />
          </Bloco>
        )}

        {/* 10. Comunidade: todas as empresas por área */}
        {s.catalogo.visivel && (
          <Bloco id="comunidade" rotulo="catalogo-titulo" className="scroll-mt-16">
            <CabecalhoSecao id="catalogo-titulo" eyebrow={s.catalogo.eyebrow} titulo={s.catalogo.titulo} texto={s.catalogo.texto} />
            <ComunidadeEmpresas resumo={cfg?.resumo} nota={s.catalogo.nota} aoFazerParte={irParaCadastro} />
          </Bloco>
        )}

        {/* 11. Evento */}
        {s.evento.visivel && <FaixaEvento titulo={s.evento.titulo} texto={s.evento.texto} acao={botaoCadastro} />}

        {/* 12. Perguntas */}
        {s.perguntas.visivel && conteudo.perguntas.length > 0 && (
          <Bloco rotulo="perguntas-titulo">
            <CabecalhoSecao id="perguntas-titulo" eyebrow={s.perguntas.eyebrow} titulo={s.perguntas.titulo} />
            <div className="mt-10"><ListaPerguntas perguntas={conteudo.perguntas} /></div>
          </Bloco>
        )}

        {/* 13. Cadastro: promessas à esquerda (fixas ao rolar), formulário à direita */}
        <div ref={formRef} id="cadastro" className="scroll-mt-16 border-t border-white/10">
          <section aria-labelledby="cadastro-titulo" className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1fr_1.35fr] lg:gap-12">
            <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
              {s.cadastro.eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.12em] text-menta-400">{s.cadastro.eyebrow}</p>}
              <h2 id="cadastro-titulo" className="mt-2 text-balance break-words font-display text-[28px] font-extrabold leading-tight sm:text-[36px]">{s.cadastro.titulo}</h2>
              {s.cadastro.texto && <p className="mt-4 max-w-[52ch] text-neutro-100">{s.cadastro.texto}</p>}
              {/* Celular: as promessas numa linha curta acima do formulário */}
              <ul className="mt-5 flex flex-wrap gap-2 lg:hidden">
                {s.cadastro.itens.map((t, i) => {
                  const Icone = ICONES_CADASTRO[i] ?? ShieldCheck;
                  return <li key={`${i}-${t.titulo}`} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-neutro-100"><Icone className="h-3.5 w-3.5 text-menta-400" aria-hidden />{t.titulo}</li>;
                })}
              </ul>
              <ul className="mt-8 hidden space-y-6 lg:block">
                {s.cadastro.itens.map((t, i) => {
                  const Icone = ICONES_CADASTRO[i] ?? ShieldCheck;
                  return (
                    <li key={`${i}-${t.titulo}`} className="flex items-start gap-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-menta-500/40 bg-menta-500/10"><Icone className="h-5 w-5 text-menta-400" aria-hidden /></span>
                      <span><span className="block font-semibold">{t.titulo}</span>{t.texto && <span className="mt-0.5 block text-sm text-neutro-300">{t.texto}</span>}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="min-w-0 rounded-[18px] border border-white/10 bg-card p-5 sm:p-7">
              {isError && !cfg ? (
                <div className="space-y-3 text-sm" role="alert">
                  <p className="font-semibold">Não conseguimos abrir o cadastro agora.</p>
                  <p className="text-neutro-300">Pode ser a conexão. Tente de novo em instantes.</p>
                  <Button variant="outline" onClick={() => refetch()}>Tentar de novo</Button>
                </div>
              ) : (
                <FormularioCadastro empresasGrupo={grupo} categorias={cfg?.categorias ?? []} botao={s.cadastro.botao}
                  pagina={c?.pagina ?? "parceiros"} interessesIniciais={c ? [...c.interesses] : undefined} />
              )}
            </div>
          </section>
        </div>
      </main>

      <footer ref={fimRef} className="relative z-[1] border-t border-white/10 pb-20 sm:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-neutro-300 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Wise Partners, programa da Wise Makers, empresa do Grupo Tríade. Maringá, Paraná.</p>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="Documentos">
            <Link to="/comunidade/termo" className="inline-flex min-h-11 items-center hover:text-foreground">Termo de uso</Link>
            <Link to="/parceiros/termo" className="inline-flex min-h-11 items-center hover:text-foreground">Termos de serviço</Link>
            <Link to="/parceiros/privacidade" className="inline-flex min-h-11 items-center hover:text-foreground">Política de privacidade</Link>
            <BotaoPausa pausado={aurora.pausada} aoAlternar={aurora.alternar} rotulo="o fundo animado" className="-ml-3 motion-reduce:hidden" />
          </nav>
        </div>
      </footer>

      <AvisoConsentimento ativo={!!cfg?.publicada && !!(cfg.pixel_meta_id || cfg.ga4_id)} aoAceitar={() => setMedir(true)} />
      <BarraFixa visivel={barraVisivel} texto={fixoTexto} aoClicar={irParaCadastro} />
    </div>
  );
}
