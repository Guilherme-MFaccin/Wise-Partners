import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, MessageCircle, ShieldCheck, Unlock, Wallet } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FaixaLogos, Video } from "@/components/landing/Blocos";
import { BarraFixa, EsqueletoPagina, ListaPerguntas, PaginaAviso, useBarraFixa, useCabecalhoPagina } from "@/components/landing/Secoes";
import {
  Aurora, AvisoConsentimento, Beneficios, Bloco, BotaoPausa, CabecalhoSecao, CartoesPublico, DoisCaminhos, FaixaEvento, FaixaResultados,
  JornadaPaga, Numeros, lerConsentimento, useAuroraPausada, useCabecalhoRecolhe,
} from "@/components/landing/Parceiros";
import {
  CartoesQuem, FOTOS_MOMENTO, FOTOS_MUDA, ICONES_MUDA, IncluidoCliente, LogoParceiro, PontosGratis, VISUAIS_MUDA,
} from "@/components/landing/ClienteParceiro";
import { CampoCliente } from "@/components/landing/cliente/Pecas";
import { CaixaAceite, LerTexto } from "@/components/landing/cliente/Acordo";
import { AjudaCnpj, AvisoJaCadastrada } from "@/components/landing/CnpjEmpresa";
import { VagasConsultoria } from "@/components/kit/VagasConsultoria";
import { useConferirCnpj } from "@/hooks/useConferirCnpj";
import { useVagas } from "@/hooks/useVagas";
import { guardarMarca, useIconeDaMarca, useIdentidadeDaMarca } from "@/lib/marca";
import { useMedicaoPagina } from "@/lib/medicao";
import {
  capturarOrigem, carregarPaginaCliente, cnpjValido, enviarCliente, iniciarMedicao, mascaraCnpj, mascaraTelefone, registrarLead, somenteDigitos,
  type PaginaCliente, type RespostaCadastroCliente,
} from "@/lib/landing";
import { FAIXAS_CLIENTE } from "@/lib/diagnostico";
import { PADRAO_CLIENTE, PADRAO_CLIENTE_PAGO, montarConteudo, reais, resolverDados, variaveisParceiro, variaveisVagas } from "@/lib/paginas";
import { cn } from "@/lib/utils";
import { FormRetomar, TelaConsultor, TelaRetomada, useEhCelular } from "@/components/landing/cliente/Retomada";

// Página do cliente do parceiro (/c/:codigo, ou /c/nomedoparceiro desde 18/12/2026), refeita em 18/12/2026 na estrutura e com as peças da página de parceiros.
// Pergunta que a página responde: "O que a minha empresa ganha com essa consultoria e como eu começo?"
// White label: a página inteira veste a identidade do parceiro que mandou o link (logo para fundo escuro, cor principal,
// segunda cor, fundo e fonte dos títulos), só por tokens (src/lib/marca.ts), com o logo da Wise ao lado. Sem identidade
// cadastrada, fica a da Wise Makers. O nome do parceiro entra nos textos pelos marcadores de src/lib/paginas.ts.
// Ordem: topo com vídeo, número e logos, para quem é, como funciona, o que muda, o que está incluído, resultados em vídeo,
// por que é gratuita, formatos depois, quem está com você, faixa com foto, perguntas e cadastro.
// Formulário simples: no perfil da reunião, ou sem vaga livre, vira lead e a Wise chama no WhatsApp; fora dele segue para o formulário
// guiado (/c/:codigo/plano). O código do link atribui o cadastro ao parceiro.
// Desde 31/12/2026 o cadastro começa pelo CNPJ (empresa já cadastrada pede o acesso ao gerente) e tem o acordo da consultoria,
// obrigatório, e o convite da pesquisa, opcional e desmarcado. As vagas sem custo vêm do banco (useVagas).

const PAGINA_PROGRAMA = "https://plano.programawise.com.br/";
const ROTULO_LOGO = "Wise Makers: conhecer o Programa Wise (abre em outra aba)";
const CLASSE_LINK_LOGO = "-my-3 flex shrink-0 items-center rounded-md py-3 outline-none transition-opacity duration-150 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none";

const VAZIO = {
  cnpj: "", razao_social: "", empresa: "", nome: "", email: "", whatsapp: "", vendedores: "", faturamento_faixa: "",
  aceite_acordo: false, aceite_pesquisa: false, aceite_privacidade: false, empresa_site: "",
};
type Etapa =
  | { tipo: "form" }
  | { tipo: "contato"; nome: string; id: string; chave: string; gratis: boolean }
  | { tipo: "existente"; email: string | null; whatsapp: string | null }
  | { tipo: "retomar" };
const ICONES_CADASTRO = [Wallet, Unlock, ShieldCheck];

// A primeira expressão encontrada no título do topo aparece na cor de destaque:
// o processo comercial (título padrão, a dor) ou o valor, se a página editada o citar
function destacarValor(titulo: string, ...trechos: string[]) {
  for (const trecho of trechos) {
    const i = titulo.indexOf(trecho);
    if (i < 0) continue;
    return <>{titulo.slice(0, i)}<span className={cn("text-menta-400", trecho.startsWith("R$") && "whitespace-nowrap")}>{trecho}</span>{titulo.slice(i + trecho.length)}</>;
  }
  return titulo;
}

export default function LandingCliente() {
  const { rolou, escondido } = useCabecalhoRecolhe();
  const aurora = useAuroraPausada();
  const { codigo = "" } = useParams();
  // Logo da Wise Makers no topo leva à página do Programa Wise, com a origem do parceiro na UTM (21/12/2026).
  const linkPrograma = `${PAGINA_PROGRAMA}?utm_source=wise-partners&utm_medium=lp-cliente-parceiro&utm_campaign=${encodeURIComponent(codigo)}&utm_content=logo-topo`;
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
  useEffect(() => {
    if (etapa.tipo !== "form") confirmacaoRef.current?.focus();
  }, [etapa.tipo]);
  const enviandoRef = useRef(false);
  const celular = useEhCelular();
  const set = (k: keyof typeof VAZIO, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  const { data, isLoading, isError, refetch } = useQuery<PaginaCliente>({
    queryKey: ["landing-cliente", codigo], queryFn: () => carregarPaginaCliente(codigo), retry: 1, staleTime: 5 * 60_000,
  });
  // Enquanto a função publicada for a anterior, ela ainda manda o parceiro em vez de link_valido
  const linkValido = data?.link_valido ?? !!data?.parceiro;
  const pronta = !!data && data.publicada && linkValido;
  const marca = pronta ? data?.marca ?? null : null;
  useIdentidadeDaMarca(marca);
  useIconeDaMarca(marca?.icone_url);
  useEffect(() => {
    if (marca) guardarMarca(marca);
  }, [marca]);
  useCabecalhoPagina(`${marca?.nome ?? "Wise Makers"} | Consultoria comercial`);

  const { data: vagas } = useVagas();
  const gratis = vagas?.gratis !== false;
  const cnpj = useConferirCnpj(f.cnpj, (trocar) => setF((x) => ({ ...x, razao_social: trocar(x.razao_social) })), codigo);
  const { valores, vars } = useMemo(() => resolverDados(data), [data]);
  const varsPagina = useMemo(() => ({ ...vars, ...variaveisVagas(vagas), ...variaveisParceiro(marca?.nome) }), [vars, vagas, marca?.nome]);
  const conteudo = useMemo(() => montarConteudo(gratis ? PADRAO_CLIENTE : PADRAO_CLIENTE_PAGO, data?.conteudo, varsPagina), [gratis, data?.conteudo, varsPagina]);
  const s = conteudo.secoes;
  const { ctaTopo, formRef, fimRef, visivel } = useBarraFixa(pronta);
  const barraFixa = visivel && etapa.tipo === "form";

  // Pixel do Meta e GA4 só depois de "Aceitar" no aviso de cookies
  const [medir, setMedir] = useState(() => lerConsentimento() === "aceito");
  useEffect(() => {
    if (medir && data && pronta) iniciarMedicao(data);
  }, [medir, data, pronta]);

  const erros = {
    cnpj: !cnpjValido(f.cnpj) ? "Confira os 14 números do CNPJ." : "",
    razao_social: !f.razao_social.trim() ? "Informe a razão social." : "",
    vendedores: !/^\d{1,4}$/.test(f.vendedores) ? "Informe quantas pessoas vendem." : "",
    acordo: !f.aceite_acordo ? "Marque a caixa do acordo para continuar." : "",
    empresa: !f.empresa.trim() ? "Informe o nome da empresa." : "",
    nome: !f.nome.trim() ? "Informe o nome de quem responde pela empresa." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? "Informe um e-mail válido." : "",
    whatsapp: somenteDigitos(f.whatsapp).length < 10 ? "Informe o WhatsApp com DDD." : "",
    faturamento_faixa: !f.faturamento_faixa ? "Escolha uma faixa." : "",
    aceite: !f.aceite_privacidade ? "Marque a caixa da política de privacidade para continuar." : "",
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
    // Clique duplo: a trava fica no ref, que muda na hora (o estado só muda no próximo desenho)
    if (enviandoRef.current || cnpj.cadastrada) return;
    enviandoRef.current = true;
    setEnviando(true);
    const email = f.email.trim().toLowerCase();
    try {
      const r = await enviarCliente<RespostaCadastroCliente>({ acao: "cadastro", codigo, ...f, email, ...origem });
      if (r.existente) {
        setEtapa({ tipo: "existente", email: r.email ?? null, whatsapp: r.whatsapp ?? null });
        setTimeout(rolarParaCadastro, 50);
        return;
      }
      if (!r.id) return; // campo armadilha preenchido
      registrarLead(r.icp);
      // Quem decide o caminho é o banco: no perfil da reunião ou sem vaga livre, a Wise chama no WhatsApp
      if ((r.caminho ?? (r.icp ? "lead" : "solo")) === "lead") {
        setEtapa({ tipo: "contato", nome: f.nome.trim().split(/\s+/)[0] ?? "", id: r.id, chave: r.chave, gratis });
        setTimeout(rolarParaCadastro, 50);
      } else {
        navigate(`/c/${encodeURIComponent(codigo)}/plano?id=${encodeURIComponent(r.id)}&chave=${encodeURIComponent(r.chave)}`);
      }
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Sem conexão com o servidor. Confira a internet e tente de novo.");
      void cnpj.conferir(); // se a empresa entrou no portal enquanto a pessoa preenchia, o aviso aparece
    } finally {
      enviandoRef.current = false;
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

  const botao = s.topo.botao || "Quero minha consultoria";
  const campo = "h-12 border-white/40 text-base";
  const nomeParceiro = marca?.nome ?? null;

  return (
    <div className={cn("relative min-h-screen overflow-x-clip bg-background text-foreground", marca?.fonte_titulos && "identidade-marca")}>
      <Aurora pausada={aurora.pausada} />

      <header className={cn("material-barra sticky top-0 z-20 border-b transition-[transform,border-color] duration-200 ease-out motion-reduce:transition-none",
        rolou ? "borda-material" : "border-transparent", escondido && "max-sm:-translate-y-full")}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {marca && (marca.logo_negativo_url || marca.logo_url) ? (
            <span className="flex min-w-0 items-center gap-3">
              <LogoParceiro marca={marca} className="shrink-0" />
              <span className="flex shrink-0 items-center gap-2 border-l border-white/15 pl-3">
                <span className="text-xs text-neutro-300">com</span>
                <a href={linkPrograma} target="_blank" rel="noopener" aria-label={ROTULO_LOGO} className={CLASSE_LINK_LOGO}>
                  <Logo className="h-5 shrink-0" />
                </a>
              </span>
            </span>
          ) : (
            <a href={linkPrograma} target="_blank" rel="noopener" aria-label={ROTULO_LOGO} className={CLASSE_LINK_LOGO}>
              <Logo className="h-7 shrink-0" />
            </a>
          )}
          <Button size="sm" onClick={irParaCadastro} className="hidden rounded-full sm:inline-flex">{botao}</Button>
        </div>
      </header>

      <main className="relative z-[1]">
        {/* 1. Topo: a oferta, o vídeo ao lado e o primeiro botão */}
        <section aria-labelledby="topo-titulo" className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-10 pt-10 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-x-12 lg:pb-14 lg:pt-16">
          <div className="min-w-0 lg:self-center">
            <h1 id="topo-titulo" className="text-balance break-words font-display text-[40px] font-extrabold leading-[1.04] sm:text-[56px]">{destacarValor(s.topo.titulo, "processo comercial", reais(valores.total))}</h1>
            {s.topo.texto && <p className="mt-5 max-w-[44ch] text-lg text-neutro-100 sm:text-xl">{s.topo.texto}</p>}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button ref={ctaTopo} size="lg" onClick={irParaCadastro} className="h-12 self-start rounded-full px-7 text-base">{botao}</Button>
              {s.topo.nota && <p className="text-sm text-neutro-300">{s.topo.nota}</p>}
            </div>
            <VagasConsultoria className="mt-6" />
          </div>
          <div className="w-full min-w-0 sm:max-w-[560px] lg:max-w-none lg:self-center">
            <Video url={data.video_url} formato={data.video_formato} />
          </div>
        </section>

        {/* 2. Número e logos */}
        {s.numeros.visivel && <Numeros numero={s.numeros.titulo} texto={s.numeros.texto} />}
        {s.logos.visivel && <FaixaLogos titulo={s.logos.titulo} />}

        {/* 3. Para quem é: o momento da empresa em cartões que viram */}
        {s.para_quem.visivel && (
          <Bloco id="para-quem" rotulo="para-quem-titulo">
            <CabecalhoSecao id="para-quem-titulo" eyebrow={s.para_quem.eyebrow} titulo={s.para_quem.titulo} texto={s.para_quem.texto} />
            <CartoesPublico itens={s.para_quem.itens} fotos={FOTOS_MOMENTO} />
          </Bloco>
        )}

        {/* 4. Como funciona */}
        {s.como_funciona.visivel && (
          <Bloco id="como-funciona" rotulo="como-funciona-titulo">
            <CabecalhoSecao id="como-funciona-titulo" eyebrow={s.como_funciona.eyebrow} titulo={s.como_funciona.titulo} texto={s.como_funciona.texto} />
            <DoisCaminhos parceiro={s.como_funciona.itens} grupo={[]} />
          </Bloco>
        )}

        {/* 5. O que muda */}
        {s.beneficios.visivel && (
          <Bloco rotulo="beneficios-titulo">
            <CabecalhoSecao id="beneficios-titulo" eyebrow={s.beneficios.eyebrow} titulo={s.beneficios.titulo} texto={s.beneficios.texto} />
            <Beneficios itens={s.beneficios.itens} fotos={FOTOS_MUDA} total={reais(valores.total)} visuais={VISUAIS_MUDA} icones={ICONES_MUDA} />
          </Bloco>
        )}

        {/* 6. O que está incluído, com o recibo */}
        {s.incluido.visivel && (
          <Bloco rotulo="incluido-titulo">
            <CabecalhoSecao id="incluido-titulo" eyebrow={s.incluido.eyebrow} titulo={s.incluido.titulo} texto={s.incluido.texto} />
            <IncluidoCliente itens={s.incluido.itens} valores={valores} frase={s.incluido.nota} />
          </Bloco>
        )}

        {/* 7. Resultados em vídeo */}
        {s.resultados.visivel && (
          <Bloco rotulo="resultados-titulo">
            <CabecalhoSecao id="resultados-titulo" eyebrow={s.resultados.eyebrow} titulo={s.resultados.titulo} texto={s.resultados.texto} />
            <FaixaResultados />
            {s.resultados.nota && <p className="mt-4 text-sm text-neutro-300">{s.resultados.nota}</p>}
          </Bloco>
        )}

        {/* 8. Por que é gratuita */}
        {s.gratis.visivel && (
          <Bloco rotulo="gratis-titulo">
            <CabecalhoSecao id="gratis-titulo" eyebrow={s.gratis.eyebrow} titulo={s.gratis.titulo} texto={s.gratis.texto} />
            <PontosGratis itens={s.gratis.itens} />
          </Bloco>
        )}

        {/* 9. Formatos para seguir com a Wise, sem comissão à vista */}
        {s.jornada.visivel && (
          <Bloco rotulo="jornada-titulo">
            <CabecalhoSecao id="jornada-titulo" eyebrow={s.jornada.eyebrow} titulo={s.jornada.titulo} texto={s.jornada.texto} centro />
            <JornadaPaga itens={s.jornada.itens} valores={valores} nota={s.jornada.nota} cliente />
          </Bloco>
        )}

        {/* 10. Quem está com você */}
        {s.quem.visivel && (
          <Bloco rotulo="quem-titulo">
            <CabecalhoSecao id="quem-titulo" eyebrow={s.quem.eyebrow} titulo={s.quem.titulo} texto={s.quem.texto} />
            <CartoesQuem itens={s.quem.itens} marca={marca} />
          </Bloco>
        )}

        {/* 11. Faixa com foto */}
        {s.evento.visivel && (
          <FaixaEvento titulo={s.evento.titulo} texto={s.evento.texto}
            acao={<Button size="lg" onClick={irParaCadastro} className="h-12 rounded-full px-7 text-base">{s.evento.botao || botao}</Button>} />
        )}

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
              <VagasConsultoria compacto className="mt-4" />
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
              {etapa.tipo === "contato" ? (
                <TelaConsultor refFoco={confirmacaoRef} nome={etapa.nome} gratis={etapa.gratis} agenda={data.agenda_url ?? null}
                  aoAgendar={() => void enviarCliente({ acao: "evento", tipo: "agenda", id: etapa.id, chave: etapa.chave }).catch(() => {})} />
              ) : etapa.tipo === "existente" ? (
                <TelaRetomada refFoco={confirmacaoRef} email={etapa.email} whatsapp={etapa.whatsapp} aoVoltar={() => setEtapa({ tipo: "form" })} />
              ) : etapa.tipo === "retomar" ? (
                <FormRetomar refFoco={confirmacaoRef} codigo={codigo} aoVoltar={() => setEtapa({ tipo: "form" })}
                  aoEnviado={(r) => setEtapa({ tipo: "existente", email: r.email, whatsapp: r.whatsapp })} />
              ) : (
                <form onSubmit={enviar} noValidate className="space-y-6">
                  <CampoCliente id="cnpj" rotulo="CNPJ" erro={mostra("cnpj") || (cnpj.completo && !cnpj.valido ? erros.cnpj : "")}>
                    <Input aria-required="true" className={campo} id="cnpj" inputMode="numeric" autoComplete="off" placeholder="00.000.000/0000-00" value={f.cnpj}
                      onChange={(e) => set("cnpj", mascaraCnpj(e.target.value))} aria-invalid={!!mostra("cnpj") || (cnpj.completo && !cnpj.valido)}
                      aria-describedby={cn("cnpj-ajuda", (mostra("cnpj") || (cnpj.completo && !cnpj.valido)) && "cnpj-erro")} />
                    <AjudaCnpj id="cnpj-ajuda" conferindo={cnpj.conferindo} semRazao={cnpj.semRazao} />
                  </CampoCliente>

                  {cnpj.cadastrada ? <AvisoJaCadastrada situacao={cnpj.cadastrada} cnpj={f.cnpj} /> : (
                  <>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <CampoCliente id="razao_social" rotulo="Razão social" erro={mostra("razao_social")}>
                      <Input aria-required="true" className={campo} id="razao_social" autoComplete="off" maxLength={200} value={f.razao_social} onChange={(e) => set("razao_social", e.target.value)} aria-invalid={!!mostra("razao_social")} aria-describedby={mostra("razao_social") ? "razao_social-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="empresa" rotulo="Como a empresa é conhecida" erro={mostra("empresa")}>
                      <Input aria-required="true" className={campo} id="empresa" autoComplete="organization" value={f.empresa} onChange={(e) => set("empresa", e.target.value)} aria-invalid={!!mostra("empresa")} aria-describedby={mostra("empresa") ? "empresa-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="nome" rotulo="Responsável" erro={mostra("nome")}>
                      <Input aria-required="true" className={campo} id="nome" autoComplete="name" placeholder="Quem responde pela empresa" value={f.nome} onChange={(e) => set("nome", e.target.value)} aria-invalid={!!mostra("nome")} aria-describedby={mostra("nome") ? "nome-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="whatsapp" rotulo="Telefone com WhatsApp" erro={mostra("whatsapp")}>
                      <Input aria-required="true" className={campo} id="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="(44) 99999-0000" value={f.whatsapp}
                        onChange={(e) => set("whatsapp", mascaraTelefone(e.target.value))} aria-invalid={!!mostra("whatsapp")} aria-describedby={mostra("whatsapp") ? "whatsapp-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="email" rotulo="E-mail" erro={mostra("email")}>
                      <Input aria-required="true" className={campo} id="email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!mostra("email")} aria-describedby={mostra("email") ? "email-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="vendedores" rotulo="Quantas pessoas vendem" erro={mostra("vendedores")}>
                      <Input aria-required="true" className={campo} id="vendedores" inputMode="numeric" autoComplete="off" value={f.vendedores} onChange={(e) => set("vendedores", somenteDigitos(e.target.value).slice(0, 4))}
                        aria-invalid={!!mostra("vendedores")} aria-describedby={mostra("vendedores") ? "vendedores-erro" : undefined} />
                    </CampoCliente>
                    <CampoCliente id="faturamento" rotulo="Faturamento médio por mês" erro={mostra("faturamento_faixa")} className="sm:col-span-2">
                      {celular ? (
                        <select id="faturamento" aria-required="true" value={f.faturamento_faixa} onChange={(e) => set("faturamento_faixa", e.target.value)}
                          className={cn(campo, "w-full appearance-none rounded-[10px] border bg-background px-3 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
                          aria-invalid={!!mostra("faturamento_faixa")} aria-describedby={cn("faturamento-ajuda", mostra("faturamento_faixa") && "faturamento-erro")}>
                          <option value="" disabled>Escolha a faixa</option>
                          {FAIXAS_CLIENTE.map((x) => <option key={x.valor} value={x.valor}>{x.rotulo}</option>)}
                        </select>
                      ) : (
                        <Select value={f.faturamento_faixa} onValueChange={(v) => set("faturamento_faixa", v)}>
                          <SelectTrigger aria-required="true" id="faturamento" className={campo} aria-invalid={!!mostra("faturamento_faixa")} aria-describedby={cn("faturamento-ajuda", mostra("faturamento_faixa") && "faturamento-erro")}><SelectValue placeholder="Escolha a faixa" /></SelectTrigger>
                          <SelectContent>{FAIXAS_CLIENTE.map((x) => <SelectItem key={x.valor} value={x.valor}>{x.rotulo}</SelectItem>)}</SelectContent>
                        </Select>
                      )}
                      <p id="faturamento-ajuda" className="mt-2 text-[14px] leading-snug text-neutro-300">Some as vendas dos últimos 3 meses fechados, sem devoluções, e divida por 3.</p>
                    </CampoCliente>
                  </div>

                  {/* Armadilha para robôs: fora da tela, fora da ordem de foco e escondida dos leitores de tela */}
                  <div aria-hidden="true" className="pointer-events-none absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
                    <input name="empresa_site" tabIndex={-1} autoComplete="off" value={f.empresa_site} onChange={(e) => set("empresa_site", e.target.value)} />
                  </div>

                  <div className="space-y-3 border-t border-white/10 pt-5">
                    <CaixaAceite id="aceite_acordo" marcado={f.aceite_acordo} mudar={(v) => set("aceite_acordo", v)} erro={mostra("acordo")}
                      rotulo="Li e aceito o acordo da consultoria"
                      detalhe={`Por ele, ${nomeParceiro ?? "quem te indicou"} acompanha o seu diagnóstico, o plano e os resultados.`}
                      leitura={<LerTexto qual="consultoria">Ler o acordo</LerTexto>} />
                    <CaixaAceite id="aceite_pesquisa" marcado={f.aceite_pesquisa} mudar={(v) => set("aceite_pesquisa", v)}
                      rotulo={<>Aceito participar da pesquisa <span className="text-neutro-300">(opcional)</span></>}
                      detalhe="É da UniCesumar, sobre o uso do CRM. Recusar não muda nada na consultoria."
                      leitura={<LerTexto qual="pesquisa">Ler sobre a pesquisa</LerTexto>} />
                    <CaixaAceite id="aceite_privacidade" marcado={f.aceite_privacidade} mudar={(v) => set("aceite_privacidade", v)} erro={mostra("aceite")}
                      rotulo={<>Concordo com a <Link to="/parceiros/privacidade" target="_blank" className="whitespace-nowrap text-menta-300 underline underline-offset-2">política de privacidade<span className="sr-only"> (abre em outra aba)</span></Link> e com o uso dos meus dados para fazer a consultoria e falar comigo sobre ela.</>} />
                  </div>

                  {falha && <p role="alert" className="rounded-[12px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-[15px]">{falha}</p>}

                  <Button type="submit" size="lg" className="h-12 w-full rounded-full text-base" disabled={enviando} aria-busy={enviando}>
                    {enviando ? <><Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden />Enviando…</> : (s.cadastro.botao || botao)}
                  </Button>
                  </>
                  )}
                  <p className="text-center text-[15px]">
                    Já começou o diagnóstico?{" "}
                    <button type="button" onClick={() => setEtapa({ tipo: "retomar" })} className="inline-flex min-h-11 items-center font-semibold text-menta-300 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
                      Continuar de onde parei
                    </button>
                  </p>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer ref={fimRef} className="relative z-[1] border-t border-white/10 pb-20 sm:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-neutro-300 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>{nomeParceiro ? `Consultoria oferecida por ${nomeParceiro} com a Wise Makers, empresa do Grupo Tríade. Maringá, Paraná.` : "Wise Makers, empresa do Grupo Tríade. Maringá, Paraná."}</p>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="Documentos">
            <Link to="/parceiros/privacidade" className="inline-flex min-h-11 items-center hover:text-foreground">Política de privacidade</Link>
            <BotaoPausa pausado={aurora.pausada} aoAlternar={aurora.alternar} rotulo="o fundo animado" className="-ml-3 motion-reduce:hidden" />
          </nav>
        </div>
      </footer>

      <AvisoConsentimento ativo={!!(data.pixel_meta_id || data.ga4_id)} aoAceitar={() => setMedir(true)} />
      <BarraFixa visivel={barraFixa} texto={botao} aoClicar={irParaCadastro} />
    </div>
  );
}
