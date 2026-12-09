import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import { useMedicaoPagina } from "@/lib/medicao";
import { useRolou } from "@/hooks/useRolou";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CheckCircle2, ClipboardList, ExternalLink, Loader2, Map as MapaIcone, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Video } from "@/components/landing/Blocos";
import { BarraFixa, EsqueletoPagina, PaginaAviso, useBarraFixa, useCabecalhoPagina } from "@/components/landing/Secoes";
import {
  BlocosBeneficios, CAIXA, Cabeca, CampoCliente, Depoimentos, FotosEquipe, GRADE, Formatos, LinhasPilares, ListaEntregas, MuralClientes, Passos, Perguntas,
  RankingCases, Recibo, TabelaLadoALado,
} from "@/components/landing/cliente/Pecas";
import "./landing-cliente.css";
import { Autodiagnostico } from "@/components/landing/Autodiagnostico";
import {
  capturarOrigem, carregarPaginaCliente, cnpjValido, enviarCliente, iniciarMedicao, mascaraCnpj, mascaraTelefone, registrarLead, somenteDigitos,
  type PaginaCliente, type RespostaCadastroCliente,
} from "@/lib/landing";
import { FAIXAS_FATURAMENTO } from "@/lib/diagnostico";
import { PADRAO_CLIENTE, montarConteudo, reais, resolverDados } from "@/lib/paginas";

// Página única do cliente do parceiro (/c/:codigo): igual para todos, sem nome, logo ou cor do parceiro.
// Desenho de 09/12/2026 (hallmark redesign completo e unslop, sobre apple-design e a marca Wise): as peças ficam em
// src/components/landing/cliente/Pecas.tsx e o carimbo do desenho em ./landing-cliente.css.
// Pergunta que a página responde: "O que eu ganho com essa consultoria e como começo?"
// O código do link só atribui o cadastro ao parceiro que mandou o link. Textos, seções, perguntas, valores e cases
// vêm do portal (Programa, Páginas); o padrão está em src/lib/paginas.ts.
// No perfil (vendedores e faturamento mínimos, configuráveis), a pessoa escolhe o horário da reunião de diagnóstico;
// abaixo dele, faz o autodiagnóstico na hora e só depois recebe o link do Wise Hub.

const VAZIO = {
  nome: "", cargo: "", email: "", whatsapp: "", empresa: "", cnpj: "", faturamento_faixa: "", vendedores: "", segmento: "", desafio: "",
  autoriza_parceiro: false, aceite_privacidade: false, website: "",
};

const ICONES_INCLUIDO = [CalendarCheck, MapaIcone, Sparkles, ClipboardList];

type Etapa = { tipo: "form" } | { tipo: "agenda"; url: string | null } | { tipo: "diagnostico"; id: string; chave: string; email: string };

export default function LandingCliente() {
  const rolou = useRolou();
  const { codigo = "" } = useParams();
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
    if (etapa.tipo === "agenda") confirmacaoRef.current?.focus();
    else if (etapa.tipo === "diagnostico") painelRef.current?.focus();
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
  const conteudo = useMemo(() => montarConteudo(PADRAO_CLIENTE, data?.conteudo, vars), [data?.conteudo, vars]);
  const s = conteudo.secoes;
  const { ctaTopo, formRef, fimRef, visivel } = useBarraFixa(pronta);
  const barraFixa = visivel && etapa.tipo === "form";

  useEffect(() => {
    if (data && pronta) iniciarMedicao(data);
  }, [data, pronta]);

  const erros = {
    nome: !f.nome.trim() ? "Informe o seu nome." : "",
    cargo: !f.cargo.trim() ? "Informe o seu cargo." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? "Informe um e-mail válido." : "",
    whatsapp: somenteDigitos(f.whatsapp).length < 10 ? "Informe o WhatsApp com DDD." : "",
    empresa: !f.empresa.trim() ? "Informe o nome da empresa." : "",
    cnpj: !cnpjValido(f.cnpj) ? "Informe um CNPJ válido." : "",
    faturamento_faixa: !f.faturamento_faixa ? "Escolha uma faixa." : "",
    vendedores: !/^\d{1,6}$/.test(f.vendedores) ? "Informe um número." : "",
    segmento: !f.segmento.trim() ? "Informe o segmento." : "",
    desafio: !f.desafio.trim() ? "Conte em uma frase." : "",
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
      const r = await enviarCliente<RespostaCadastroCliente>({
        acao: "cadastro", codigo, ...f, email, cnpj: somenteDigitos(f.cnpj), ...origem,
      });
      if (!r.id) return; // campo oculto preenchido
      registrarLead(r.icp);
      setEtapa(r.icp ? { tipo: "agenda", url: r.agenda_url } : { tipo: "diagnostico", id: r.id, chave: r.chave, email });
      setTimeout(rolarParaCadastro, 50);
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
  // A nota da chamada do meio vem do portal como "A · B · C": vira uma lista, sem os pontos no meio
  const pedacosNota = (t: string) => t.split(/\s*·\s*/).filter(Boolean);

  return (
    <div className="lp-cliente min-h-screen overflow-x-clip bg-background text-foreground">
      <header className={cn("material-barra sticky top-0 z-20 border-b transition-colors duration-200", rolou ? "borda-material" : "border-transparent")}>
        <div className={cn(CAIXA, "flex h-16 items-center justify-between gap-4")}>
          <div className="flex min-w-0 items-center gap-4">
            <Logo className="h-7 shrink-0" />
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

        {s.logos.visivel && <MuralClientes titulo={s.logos.titulo} />}

        {s.como_funciona.visivel && (
          <section className="py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.como_funciona.eyebrow} titulo={s.como_funciona.titulo} />
              <Passos itens={s.como_funciona.itens} />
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

        {s.beneficios.visivel && (
          <section className="border-t border-white/10 py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.beneficios.eyebrow} titulo={s.beneficios.titulo} />
              <BlocosBeneficios itens={s.beneficios.itens} />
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

        {s.faixa_meio.visivel && (
          <section className="bg-card">
            <div className={cn(CAIXA, GRADE, "grid items-center gap-y-10 py-20 lg:py-28")}>
              <img src="/landing/evento.webp" width={1200} height={868} loading="lazy" decoding="async"
                alt="Equipe da Wise Makers com dezenas de profissionais de vendas de clientes num encontro presencial"
                className="aspect-[4/3] h-auto w-full rounded-[20px] object-cover lg:col-span-7" />
              <div className="min-w-0 lg:col-span-4 lg:col-start-9">
                <h2 className="break-words font-display text-[30px] font-semibold leading-[1.1] tracking-[-0.025em] lg:text-[40px]">{s.faixa_meio.titulo}</h2>
                {s.faixa_meio.texto && <p className="mt-5 text-[17px] leading-[1.6] text-neutro-300">{s.faixa_meio.texto}</p>}
                <Button size="lg" onClick={irParaCadastro} className="mt-8 h-12 px-7 text-base">{s.faixa_meio.botao || botao}</Button>
                {s.faixa_meio.nota && (
                  <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-neutro-300">
                    {pedacosNota(s.faixa_meio.nota).map((t) => <li key={t}>{t}</li>)}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {s.incluido.visivel && (
          <section className="py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.incluido.eyebrow} titulo={s.incluido.titulo} />
              <ListaEntregas itens={s.incluido.itens} icones={ICONES_INCLUIDO} />
            </div>
          </section>
        )}

        {s.valor.visivel && (
          <section className={cn("pb-24 lg:pb-36", !s.incluido.visivel && "pt-24 lg:pt-36")}>
            <div className={CAIXA}>
              <Cabeca rotulo={s.valor.eyebrow} titulo={s.valor.titulo} texto={s.valor.texto} />
              <div className="mt-14 grid gap-12 lg:mt-20 lg:grid-cols-12 lg:items-start lg:gap-x-8">
                <div className="min-w-0 lg:col-span-5"><Recibo valores={valores} perfil={vars.perfil_reuniao} /></div>
                <div className="min-w-0 lg:col-span-7">
                  <img src="/landing/wise-hub.webp" width={1200} height={519} loading="lazy" decoding="async"
                    alt="Tela inicial do Wise Hub com o painel de evolução, o vídeo de boas-vindas e a próxima etapa do Método Wise"
                    className="h-auto w-full rounded-[20px] border border-white/10" />
                  {s.valor.itens.length > 0 && (
                    <ul className="mt-8 grid gap-x-8 gap-y-3 text-[16px] sm:grid-cols-2">
                      {s.valor.itens.map((v, i) => (
                        <li key={`${i}-${v.titulo}`} className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />{v.titulo}</li>
                      ))}
                    </ul>
                  )}
                  {s.valor.nota && <p className="mt-8 border-l-2 border-menta-500/60 pl-4 text-[19px] font-semibold leading-snug">{s.valor.nota}</p>}
                </div>
              </div>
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

        {s.cases.visivel && cases.itens.length > 0 && (
          <section className="border-t border-white/10 py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.cases.eyebrow} titulo={s.cases.titulo} texto={s.cases.texto} />
              <RankingCases cases={cases} nota={s.cases.nota} />
            </div>
          </section>
        )}

        {s.jornada.visivel && (
          <section className="border-t border-white/10 py-24 lg:py-36">
            <div className={CAIXA}>
              <Cabeca rotulo={s.jornada.eyebrow} titulo={s.jornada.titulo} texto={s.jornada.texto} />
              <Formatos itens={s.jornada.itens} nota={s.jornada.nota} ponte={s.jornada.botao}
                acao={<Button size="lg" onClick={irParaCadastro} className="h-12 px-7 text-base">Começar pelo diagnóstico</Button>} />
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
              <h2 className="max-w-[18ch] break-words font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[40px] lg:text-[48px]">{s.cadastro.titulo}</h2>
              <ul className="mt-10 space-y-4 text-[17px]">
                {s.incluido.itens.map((t, i) => (
                  <li key={`${i}-${t.titulo}`} className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />{t.titulo}</li>
                ))}
              </ul>
              {s.cadastro.itens.length > 0 && (
                <ul className="mt-10 space-y-3 border-t border-white/10 pt-8 text-[15px] text-neutro-300">
                  {s.cadastro.itens.map((g, i) => (
                    <li key={`${i}-${g.titulo}`} className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{g.titulo}</li>
                  ))}
                </ul>
              )}
            </div>
            <div ref={painelRef} tabIndex={-1} className="mt-12 min-w-0 rounded-[20px] bg-card p-6 outline-none sm:p-8 lg:col-span-7 lg:mt-0 lg:p-10">
              {etapa.tipo === "agenda" ? (
                <div className="space-y-4">
                  <p ref={confirmacaoRef} tabIndex={-1} role="status" className="flex items-center gap-2 text-[19px] font-semibold outline-none"><CheckCircle2 className="h-5 w-5 text-menta-400" aria-hidden />Cadastro feito. Agora escolha o horário.</p>
                  <p className="text-[16px] text-neutro-300">Pelo perfil da sua empresa, o diagnóstico é numa reunião online de cerca de 2 horas com a equipe da Wise Makers. O plano de ação chega por e-mail em até 2 dias úteis.</p>
                  {etapa.url ? (
                    <>
                      <iframe src={etapa.url} title="Agenda da reunião de diagnóstico" className="h-[640px] w-full rounded-[12px] border border-white/10 bg-puro" />
                      <a href={etapa.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-menta-300 underline-offset-4 hover:underline">
                        Abrir a agenda em outra aba <ExternalLink className="h-4 w-4" aria-hidden />
                      </a>
                    </>
                  ) : (
                    <p className="text-[16px]">A equipe da Wise vai te chamar no WhatsApp pra combinar o horário.</p>
                  )}
                </div>
              ) : etapa.tipo === "diagnostico" ? (
                <Autodiagnostico id={etapa.id} chave={etapa.chave} email={etapa.email} />
              ) : (
                <form onSubmit={enviar} noValidate className="space-y-6">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <CampoCliente id="nome" rotulo="Seu nome" erro={mostra("nome")}>
                      <Input aria-required="true" className={campo} id="nome" autoComplete="name" value={f.nome} onChange={(e) => set("nome", e.target.value)} aria-invalid={!!mostra("nome")} aria-describedby={mostra("nome") ? "nome-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="cargo" rotulo="Cargo" erro={mostra("cargo")}>
                      <Input aria-required="true" className={campo} id="cargo" autoComplete="organization-title" value={f.cargo} onChange={(e) => set("cargo", e.target.value)} aria-invalid={!!mostra("cargo")} aria-describedby={mostra("cargo") ? "cargo-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="email" rotulo="E-mail de trabalho" erro={mostra("email")}>
                      <Input aria-required="true" className={campo} id="email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!mostra("email")} aria-describedby={mostra("email") ? "email-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="whatsapp" rotulo="WhatsApp" erro={mostra("whatsapp")}>
                      <Input aria-required="true" className={campo} id="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="(44) 99999-0000" value={f.whatsapp}
                        onChange={(e) => set("whatsapp", mascaraTelefone(e.target.value))} aria-invalid={!!mostra("whatsapp")} aria-describedby={mostra("whatsapp") ? "whatsapp-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="empresa" rotulo="Empresa" erro={mostra("empresa")}>
                      <Input aria-required="true" className={campo} id="empresa" autoComplete="organization" value={f.empresa} onChange={(e) => set("empresa", e.target.value)} aria-invalid={!!mostra("empresa")} aria-describedby={mostra("empresa") ? "empresa-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="cnpj" rotulo="CNPJ" erro={mostra("cnpj")}>
                      <Input aria-required="true" className={campo} id="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" value={f.cnpj}
                        onChange={(e) => set("cnpj", mascaraCnpj(e.target.value))} aria-invalid={!!mostra("cnpj")} aria-describedby={mostra("cnpj") ? "cnpj-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="faturamento" rotulo="Faturamento por mês" erro={mostra("faturamento_faixa")}>
                      <Select value={f.faturamento_faixa} onValueChange={(v) => set("faturamento_faixa", v)}>
                        <SelectTrigger aria-required="true" id="faturamento" className={campo} aria-invalid={!!mostra("faturamento_faixa")} aria-describedby={mostra("faturamento_faixa") ? "faturamento-erro" : undefined}><SelectValue placeholder="Escolha a faixa" /></SelectTrigger>
                        <SelectContent>{FAIXAS_FATURAMENTO.map((x) => <SelectItem key={x.valor} value={x.valor}>{x.rotulo}</SelectItem>)}</SelectContent>
                      </Select>
                    </CampoCliente>
                    <CampoCliente id="vendedores" rotulo="Quantas pessoas vendem na empresa" erro={mostra("vendedores")}>
                      <Input aria-required="true" className={campo} id="vendedores" inputMode="numeric" placeholder="Ex.: 5" value={f.vendedores}
                        onChange={(e) => set("vendedores", somenteDigitos(e.target.value).slice(0, 6))} aria-invalid={!!mostra("vendedores")} aria-describedby={mostra("vendedores") ? "vendedores-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="segmento" rotulo="Segmento" erro={mostra("segmento")}>
                      <Input aria-required="true" className={campo} id="segmento" placeholder="Ex.: indústria de alimentos" value={f.segmento} onChange={(e) => set("segmento", e.target.value)} aria-invalid={!!mostra("segmento")} aria-describedby={mostra("segmento") ? "segmento-erro" : undefined} />
                    </CampoCliente>
                    <div className="sm:col-span-2">
                      <CampoCliente id="desafio" rotulo="Seu principal desafio no comercial hoje" erro={mostra("desafio")}>
                        <Textarea aria-required="true" className="min-h-[96px] border-white/40 text-base" id="desafio" rows={3} maxLength={600} placeholder="Ex.: o time não prospecta, a meta não fecha, ninguém sabe em que pé está cada venda"
                          value={f.desafio} onChange={(e) => set("desafio", e.target.value)} aria-invalid={!!mostra("desafio")} aria-describedby={mostra("desafio") ? "desafio-erro" : undefined} />
                      </CampoCliente>
                    </div>
                  </div>

                  <div className="hidden" aria-hidden>
                    <label htmlFor="website">Site</label>
                    <input id="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website", e.target.value)} />
                  </div>

                  <div className="space-y-4 border-t border-white/10 pt-6 text-[15px] leading-snug">
                    <label className="flex items-start gap-3">
                      <Checkbox checked={f.autoriza_parceiro} onCheckedChange={(v) => set("autoriza_parceiro", v === true)} className="mt-0.5 rounded-[4px] border-white/60" />
                      <span>Autorizo a Wise Makers a compartilhar o resultado do meu diagnóstico com o fornecedor que me enviou este link. <span className="text-neutro-300">(opcional)</span></span>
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
