import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import { useMedicaoPagina } from "@/lib/medicao";
import { useRolou } from "@/hooks/useRolou";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, MessageCircle, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Video } from "@/components/landing/Blocos";
import { BarraFixa, EsqueletoPagina, PaginaAviso, useBarraFixa, useCabecalhoPagina } from "@/components/landing/Secoes";
import {
  CAIXA, Cabeca, CampoCliente, Citacao, Depoimentos, FALAS, FotosEquipe, GRADE, Formatos, ItensHub, LinhasPilares, MomentoEmpresa, MuralClientes, Passos,
  Perguntas, PorQueGratis, QuemSomos, RankingCases, Recibo, TabelaLadoALado,
} from "@/components/landing/cliente/Pecas";
import "./landing-cliente.css";
import { guardarMarca, useCoresDaMarca } from "@/lib/marca";
import {
  capturarOrigem, carregarPaginaCliente, enviarCliente, iniciarMedicao, mascaraTelefone, registrarLead, somenteDigitos,
  type PaginaCliente, type RespostaCadastroCliente,
} from "@/lib/landing";
import { FAIXAS_FATURAMENTO } from "@/lib/diagnostico";
import { PADRAO_CLIENTE, montarConteudo, reais, resolverDados } from "@/lib/paginas";

// Página do cliente do parceiro (/c/:codigo). Desde 11/12/2026 é white label: logo, cor e banner do parceiro que mandou o link.
// Desenho de 09/12/2026 (hallmark redesign completo e unslop, sobre apple-design e a marca Wise): as peças ficam em
// src/components/landing/cliente/Pecas.tsx e o carimbo do desenho em ./landing-cliente.css.
// Pergunta que a página responde: "O que eu ganho com essa consultoria e como começo?"
// 10/12/2026: a ordem das seções segue o roteiro do vídeo (docs/ux/roteiro-video-cliente.pdf, versão 2): o que a pessoa
// ganhou, quem é a Wise, o momento da empresa, como funciona, o portal, os resultados, por que é de graça e o pedido.
// O código do link só atribui o cadastro ao parceiro que mandou o link. Textos, seções, perguntas, valores e cases
// vêm do portal (Programa, Páginas); o padrão está em src/lib/paginas.ts.
// Formulário simples: empresa, responsável, e-mail, WhatsApp, vendedores e faturamento médio dos últimos 3 meses.
// No perfil (a partir de R$ 130 mil por mês, configurável) vira lead e a Wise chama no WhatsApp para marcar o diagnóstico;
// fora dele segue para o formulário guiado (/c/:codigo/plano), que termina com a conta e o plano de ação de 3 meses.

const VAZIO = {
  nome: "", email: "", whatsapp: "", empresa: "", faturamento_faixa: "", vendedores: "",
  autoriza_parceiro: false, aceite_privacidade: false, website: "",
};

type Etapa = { tipo: "form" } | { tipo: "contato"; nome: string };

export default function LandingCliente() {
  const rolou = useRolou();
  const { codigo = "" } = useParams();
  const navigate = useNavigate();
  const origem = useMemo(() => capturarOrigem(), []);
  const contarClique = useMedicaoPagina("cliente");
  const [f, setF] = useState(VAZIO);
  const [tocado, setTocado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "form" });
  // Depois do envio o formulário sai da tela: o foco vai para a confirmação, e não para o começo da página
  const confirmacaoRef = useRef<HTMLParagraphElement>(null);
  const painelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (etapa.tipo === "contato") confirmacaoRef.current?.focus();
  }, [etapa.tipo]);
  const set = (k: keyof typeof VAZIO, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  useCabecalhoPagina("Wise Makers | Consultoria comercial");

  const { data, isLoading, isError, refetch } = useQuery<PaginaCliente>({
    queryKey: ["landing-cliente", codigo], queryFn: () => carregarPaginaCliente(codigo), retry: 1, staleTime: 5 * 60_000,
  });
  // Enquanto a função publicada for a anterior, ela ainda manda o parceiro em vez de link_valido
  const linkValido = data?.link_valido ?? !!data?.parceiro;
  const pronta = !!data && data.publicada && linkValido;
  const { valores, cases, vars } = useMemo(() => resolverDados(data), [data]);
  const marca = pronta ? data?.marca ?? null : null;
  useCoresDaMarca(marca?.cor_principal);
  useEffect(() => {
    if (marca) guardarMarca(marca);
  }, [marca]);
  const conteudo = useMemo(() => montarConteudo(PADRAO_CLIENTE, data?.conteudo, vars), [data?.conteudo, vars]);
  const s = conteudo.secoes;
  const { ctaTopo, formRef, fimRef, visivel } = useBarraFixa(pronta);
  const barraFixa = visivel && etapa.tipo === "form";

  useEffect(() => {
    if (data && pronta) iniciarMedicao(data);
  }, [data, pronta]);

  const erros = {
    empresa: !f.empresa.trim() ? "Informe o nome da empresa." : "",
    nome: !f.nome.trim() ? "Informe o nome de quem responde pela empresa." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? "Informe um e-mail válido." : "",
    whatsapp: somenteDigitos(f.whatsapp).length < 10 ? "Informe o WhatsApp com DDD." : "",
    vendedores: !/^\d{1,6}$/.test(f.vendedores) ? "Informe um número. Pode ser 0." : "",
    faturamento_faixa: !f.faturamento_faixa ? "Escolha uma faixa." : "",
    aceite: !f.aceite_privacidade ? "Marque a caixa da política de privacidade pra continuar." : "",
  };
  const valido = Object.values(erros).every((e) => !e);
  const mostra = (k: keyof typeof erros) => (tocado ? erros[k] : "");
  const rolarParaCadastro = () => formRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  const irParaCadastro = () => { contarClique(); rolarParaCadastro(); };

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setTocado(true);
    setFalha(null);
    if (!valido) {
      setTimeout(() => document.querySelector<HTMLElement>('#cadastro [aria-invalid="true"]')?.focus(), 0);
      return;
    }
    if (enviando) return;
    setEnviando(true);
    const email = f.email.trim().toLowerCase();
    try {
      const r = await enviarCliente<RespostaCadastroCliente>({ acao: "cadastro", codigo, ...f, email, ...origem });
      if (!r.id) return; // campo oculto preenchido
      registrarLead(r.icp);
      if (r.icp) {
        setEtapa({ tipo: "contato", nome: f.nome.trim().split(/\s+/)[0] ?? "" });
        setTimeout(rolarParaCadastro, 50);
      } else {
        navigate(`/c/${encodeURIComponent(codigo)}/plano?id=${encodeURIComponent(r.id)}&chave=${encodeURIComponent(r.chave)}`);
      }
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Sem conexão com o servidor. Confira a internet e tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  if (isLoading) return <EsqueletoPagina />;
  if (isError || !data) {
    return (
      <PaginaAviso titulo="Não conseguimos abrir a página agora." texto="Pode ser a conexão. Tente de novo em instantes."
        acao={<Button variant="outline" onClick={() => refetch()}>Tentar de novo</Button>} />
    );
  }
  if (!data.publicada) {
    return <PaginaAviso titulo="A página está fora do ar no momento." texto="Volte em breve ou fale com a Wise Makers pelo e-mail contato@wisemakers.com.br." />;
  }
  if (!linkValido) {
    return <PaginaAviso titulo="Este link não está ativo." texto="Peça um link novo para quem te enviou ou fale com a Wise Makers pelo e-mail contato@wisemakers.com.br." />;
  }


  const botao = s.topo.botao || "Quero meu diagnóstico";
  const campo = "h-12 border-white/40 text-base";

  return (
    <div className="lp-cliente min-h-screen overflow-x-clip bg-background text-foreground">
      <header className={cn("material-barra sticky top-0 z-20 border-b transition-colors duration-200", rolou ? "borda-material" : "border-transparent")}>
        <div className={cn(CAIXA, "flex h-16 items-center justify-between gap-4")}>
          <div className="flex min-w-0 items-center gap-4">
            {marca?.logo_url ? (
              <span className="flex min-w-0 items-center gap-3">
                <img src={marca.logo_url} alt={marca.nome} className="h-8 max-w-[140px] shrink-0 object-contain" />
                <span className="text-[13px] text-neutro-300">com</span>
                <Logo className="h-5 shrink-0" />
              </span>
            ) : <Logo className="h-7 shrink-0" />}
            {s.topo.eyebrow && <span className="hidden truncate border-l border-white/15 pl-4 text-[15px] text-neutro-300 lg:inline">{s.topo.eyebrow}</span>}
          </div>
          <Button size="sm" variant="outline" onClick={irParaCadastro} className="hidden h-10 px-5 text-[15px] sm:inline-flex">{botao}</Button>
        </div>
      </header>

      <main>
        {/* Topo: o título e o botão à esquerda, o vídeo grande à direita, ocupando a primeira tela */}
        <section aria-labelledby="topo-titulo">
          <div className={cn(CAIXA, "grid items-center gap-y-10 pb-16 pt-10 sm:pt-14 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-12 lg:gap-x-8 lg:py-16")}>
            <div className="min-w-0 lg:col-span-5">
              <h1 id="topo-titulo" className="break-words font-display text-[38px] font-semibold leading-[1.04] tracking-[-0.03em] sm:text-[48px] lg:text-[54px]">{s.topo.titulo}</h1>
              {s.topo.texto && <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.6] text-neutro-300 lg:text-[19px]">{s.topo.texto}</p>}
              <div className="mt-9 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
                <Button ref={ctaTopo} size="lg" onClick={irParaCadastro} className="h-12 px-7 text-base">{botao}</Button>
                {s.topo.nota && <p className="text-[15px] text-neutro-300">{s.topo.nota}</p>}
              </div>
            </div>
            <div className="min-w-0 lg:col-span-7 lg:col-start-6">
              <Video url={data.video_url} formato={data.video_formato} />
            </div>
          </div>
        </section>

        {s.quem.visivel && (
          <section aria-labelledby="quem-titulo" className="border-t border-white/10 py-24 lg:py-32">
            <div className={CAIXA}>
              <QuemSomos titulo={s.quem.titulo} rotulo={s.quem.eyebrow} texto={s.quem.texto} numeros={s.quem.itens} />
            </div>
          </section>
        )}

        {s.logos.visivel && <MuralClientes titulo={s.logos.titulo} />}

        {s.momento.visivel && (
          <section className="py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.momento.eyebrow} titulo={s.momento.titulo} texto={s.momento.texto} />
              <MomentoEmpresa itens={s.momento.itens} />
            </div>
          </section>
        )}

        {s.como_funciona.visivel && (
          <section className="bg-card py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.como_funciona.eyebrow} titulo={s.como_funciona.titulo} />
              <Passos itens={s.como_funciona.itens} />
              <div className={cn(GRADE, "mt-16 lg:mt-24")}>
                <Citacao fala={FALAS.diagnostico} className="lg:col-span-8 lg:col-start-4" />
              </div>
            </div>
          </section>
        )}

        {s.matriz.visivel && (
          <section className="border-t border-white/10 py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.matriz.eyebrow} titulo={s.matriz.titulo} texto={s.matriz.texto} />
              <LinhasPilares />
            </div>
          </section>
        )}

        {s.valor.visivel && (
          <section className="py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.valor.eyebrow} titulo={s.valor.titulo} texto={s.valor.texto} />
              <div className="mt-14 grid gap-12 lg:mt-20 lg:grid-cols-12 lg:items-start lg:gap-x-8">
                <img src="/landing/portal-empresa.webp" width={1200} height={519} loading="lazy" decoding="async"
                  alt="Início da empresa no portal: o mês do plano de 3 meses, as tarefas feitas e as próximas, a autoavaliação e as aulas"
                  className="h-auto w-full min-w-0 rounded-[20px] border border-white/10 lg:col-span-7" />
                {s.valor.itens.length > 0 && <div className="min-w-0 lg:col-span-5"><ItensHub itens={s.valor.itens} /></div>}
              </div>
              <div className="mt-16 grid gap-12 lg:mt-24 lg:grid-cols-12 lg:items-center lg:gap-x-8">
                <div className="min-w-0 lg:col-span-5"><Recibo valores={valores} perfil={vars.perfil_reuniao} /></div>
                <div className="min-w-0 lg:col-span-6 lg:col-start-7">
                  {s.valor.nota && <p className="break-words font-display text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] lg:text-[36px]">{s.valor.nota}</p>}
                  <Citacao fala={FALAS.ferramentas} className="mt-10 border-t border-white/10 pt-8" />
                </div>
              </div>
            </div>
          </section>
        )}

        {s.depoimentos.visivel && (
          <section className="border-t border-white/10 py-24 lg:py-36">
            <div className={CAIXA}>
              <Depoimentos cases={cases} cabeca={<Cabeca rotulo={s.depoimentos.eyebrow} titulo={s.depoimentos.titulo} />} />
            </div>
          </section>
        )}

        {s.cases.visivel && cases.itens.length > 0 && (
          <section className="border-t border-white/10 py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.cases.eyebrow} titulo={s.cases.titulo} texto={s.cases.texto} />
              <RankingCases cases={cases} nota={s.cases.nota} />
            </div>
          </section>
        )}

        {s.gratis.visivel && (
          <section className="bg-card py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.gratis.eyebrow} titulo={s.gratis.titulo} texto={s.gratis.texto} />
              <PorQueGratis itens={s.gratis.itens} />
            </div>
          </section>
        )}

        {s.jornada.visivel && (
          <section className="py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.jornada.eyebrow} titulo={s.jornada.titulo} texto={s.jornada.texto} />
              <Formatos itens={s.jornada.itens} nota={s.jornada.nota} ponte={s.jornada.botao}
                acao={<Button size="lg" onClick={irParaCadastro} className="h-12 px-7 text-base">Começar pelo diagnóstico</Button>} />
            </div>
          </section>
        )}

        {s.comparacao.visivel && (
          <section className="border-t border-white/10 py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.comparacao.eyebrow} titulo={s.comparacao.titulo} />
              <TabelaLadoALado legenda="Comparação entre resolver sozinho, contratar uma consultoria à parte e usar a consultoria incluída pelo seu fornecedor"
                colunas={["Sozinho", "Contratando à parte", "Incluído pelo fornecedor"]} marcas={[false, true, true]} linhas={s.comparacao.itens}
                custo={{ rotulo: "Quanto custa pra você", valores: ["Seu tempo", reais(valores.total), "R$ 0"] }} />
            </div>
          </section>
        )}

        {s.perguntas.visivel && conteudo.perguntas.length > 0 && (
          <section className="border-t border-white/10 py-24 lg:py-36">
            <div className={CAIXA}>
              <Perguntas titulo={s.perguntas.titulo} perguntas={conteudo.perguntas} />
            </div>
          </section>
        )}

        {s.equipe.visivel && (
          <section aria-labelledby="equipe-titulo" className="pb-24 lg:pb-36">
            <div className={CAIXA}>
              <Cabeca id="equipe-titulo" titulo={s.equipe.titulo} />
              <FotosEquipe />
            </div>
          </section>
        )}

        {/* Cadastro, agenda ou autodiagnóstico */}
        <div ref={formRef} id="cadastro" className="scroll-mt-16 border-t border-white/10">
          <section className={cn(CAIXA, GRADE, "py-24 lg:py-36")}>
            <div className="min-w-0 lg:col-span-5">
              {marca && (
                <figure className="mb-10 overflow-hidden rounded-[16px] border border-white/10 bg-card">
                  {marca.banner_url && <img src={marca.banner_url} alt="" loading="lazy" decoding="async" className="aspect-[4/1] w-full object-cover" />}
                  <figcaption className="flex items-center gap-3 px-4 py-3 text-[15px]">
                    {marca.logo_url && <img src={marca.logo_url} alt="" className="h-7 max-w-[96px] object-contain" />}
                    <span>Indicação de <strong className="font-semibold">{marca.nome}</strong></span>
                  </figcaption>
                </figure>
              )}
              <h2 className="max-w-[18ch] break-words font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[40px] lg:text-[48px]">{s.cadastro.titulo}</h2>
              <ul className="mt-10 space-y-4 text-[17px]">
                {s.incluido.itens.map((t, i) => (
                  <li key={`${i}-${t.titulo}`} className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />{t.titulo}</li>
                ))}
              </ul>
              <Citacao fala={FALAS.indicaria} className="mt-10 border-t border-white/10 pt-8" />
              {s.cadastro.itens.length > 0 && (
                <ul className="mt-10 space-y-3 border-t border-white/10 pt-8 text-[15px] text-neutro-300">
                  {s.cadastro.itens.map((g, i) => (
                    <li key={`${i}-${g.titulo}`} className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{g.titulo}</li>
                  ))}
                </ul>
              )}
            </div>
            <div ref={painelRef} tabIndex={-1} className="mt-12 min-w-0 rounded-[20px] bg-card p-6 outline-none sm:p-8 lg:col-span-7 lg:mt-0 lg:p-10">
              {etapa.tipo === "contato" ? (
                <div className="space-y-5">
                  <p ref={confirmacaoRef} tabIndex={-1} role="status" className="flex items-center gap-2 text-[21px] font-semibold outline-none">
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-menta-400" aria-hidden />Recebemos{etapa.nome ? `, ${etapa.nome}` : ""}.
                  </p>
                  <p className="text-[17px] leading-relaxed">
                    Pelo tamanho da sua empresa, o diagnóstico é feito numa reunião com a equipe da Wise Makers, online ou presencial.
                  </p>
                  <div className="flex items-start gap-3 rounded-[14px] border border-white/10 p-4">
                    <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />
                    <p className="text-[16px] leading-relaxed">
                      A Wise vai te chamar no WhatsApp que você informou para combinar o melhor horário. Responda por lá, por favor.
                    </p>
                  </div>
                  <ol className="space-y-2 border-t border-white/10 pt-5 text-[15px] text-neutro-300">
                    <li>1. Marcamos a reunião de diagnóstico pelo WhatsApp.</li>
                    <li>2. Na reunião a Wise entende a empresa e cria um grupo para receber os dados.</li>
                    <li>3. Em uma segunda reunião você recebe o plano de 3 meses e o acesso ao portal.</li>
                  </ol>
                </div>
              ) : (
                <form onSubmit={enviar} noValidate className="space-y-6">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <CampoCliente id="empresa" rotulo="Empresa" erro={mostra("empresa")}>
                      <Input aria-required="true" className={campo} id="empresa" autoComplete="organization" value={f.empresa} onChange={(e) => set("empresa", e.target.value)} aria-invalid={!!mostra("empresa")} aria-describedby={mostra("empresa") ? "empresa-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="nome" rotulo="Responsável" erro={mostra("nome")}>
                      <Input aria-required="true" className={campo} id="nome" autoComplete="name" placeholder="Quem responde pela empresa" value={f.nome} onChange={(e) => set("nome", e.target.value)} aria-invalid={!!mostra("nome")} aria-describedby={mostra("nome") ? "nome-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="email" rotulo="E-mail" erro={mostra("email")}>
                      <Input aria-required="true" className={campo} id="email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!mostra("email")} aria-describedby={mostra("email") ? "email-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="whatsapp" rotulo="Telefone com WhatsApp" erro={mostra("whatsapp")}>
                      <Input aria-required="true" className={campo} id="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="(44) 99999-0000" value={f.whatsapp}
                        onChange={(e) => set("whatsapp", mascaraTelefone(e.target.value))} aria-invalid={!!mostra("whatsapp")} aria-describedby={mostra("whatsapp") ? "whatsapp-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="vendedores" rotulo="Quantas pessoas vendem" erro={mostra("vendedores")}>
                      <Input aria-required="true" className={campo} id="vendedores" inputMode="numeric" placeholder="Ex.: 5" value={f.vendedores}
                        onChange={(e) => set("vendedores", somenteDigitos(e.target.value).slice(0, 6))} aria-invalid={!!mostra("vendedores")} aria-describedby={mostra("vendedores") ? "vendedores-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="faturamento" rotulo="Faturamento médio por mês nos últimos 3 meses" erro={mostra("faturamento_faixa")}>
                      <Select value={f.faturamento_faixa} onValueChange={(v) => set("faturamento_faixa", v)}>
                        <SelectTrigger aria-required="true" id="faturamento" className={campo} aria-invalid={!!mostra("faturamento_faixa")} aria-describedby={mostra("faturamento_faixa") ? "faturamento-erro" : undefined}><SelectValue placeholder="Escolha a faixa" /></SelectTrigger>
                        <SelectContent>{FAIXAS_FATURAMENTO.map((x) => <SelectItem key={x.valor} value={x.valor}>{x.rotulo}</SelectItem>)}</SelectContent>
                      </Select>
                    </CampoCliente>
                  </div>

                  <div className="hidden" aria-hidden>
                    <label htmlFor="website">Site</label>
                    <input id="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website", e.target.value)} />
                  </div>

                  <div className="space-y-4 border-t border-white/10 pt-6 text-[15px] leading-snug">
                    <label className="flex items-start gap-3">
                      <Checkbox checked={f.autoriza_parceiro} onCheckedChange={(v) => set("autoriza_parceiro", v === true)} className="mt-0.5 rounded-[4px] border-white/60" />
                      <span>Autorizo a Wise Makers a contar o andamento do meu plano para {marca?.nome ?? "o fornecedor que me enviou este link"}. <span className="text-neutro-300">(opcional)</span></span>
                    </label>
                    <label className="flex items-start gap-3">
                      <Checkbox checked={f.aceite_privacidade} onCheckedChange={(v) => set("aceite_privacidade", v === true)} className="mt-0.5 rounded-[4px] border-white/60"
                        aria-invalid={!!mostra("aceite")} aria-describedby={mostra("aceite") ? "aceite-erro" : undefined} />
                      <span>Concordo com a <Link to="/parceiros/privacidade" target="_blank" className="whitespace-nowrap text-menta-300 underline underline-offset-2">política de privacidade</Link> e com o uso dos meus dados pra fazer o diagnóstico e falar comigo sobre ele.</span>
                    </label>
                    {mostra("aceite") && <p id="aceite-erro" role="alert" className="text-[14px] text-destructive">{erros.aceite}</p>}
                  </div>

                  {falha && <p role="alert" className="rounded-[12px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-[15px]">{falha}</p>}

                  <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={enviando}>
                    {enviando ? <><Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden />Enviando…</> : (s.cadastro.botao || "Quero meu diagnóstico")}
                  </Button>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer ref={fimRef} className="border-t border-white/10">
        <div className={cn(CAIXA, GRADE, "grid gap-y-10 py-16 lg:py-20")}>
          <div className="lg:col-span-6">
            <Logo className="h-9" />
            <p className="mt-5 text-[17px] text-neutro-300">Estrutura e gestão comercial</p>
          </div>
          <div className="space-y-2 text-[15px] text-neutro-300 lg:col-span-4 lg:col-start-9">
            <p>Wise Makers</p>
            <p>Maringá, Paraná</p>
            <nav aria-label="Documentos" className="pt-2">
              <Link to="/parceiros/privacidade" className="inline-flex min-h-11 items-center underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline">Política de privacidade</Link>
            </nav>
          </div>
        </div>
      </footer>

      <BarraFixa visivel={barraFixa} texto={botao} aoClicar={irParaCadastro} />
    </div>
  );
}
