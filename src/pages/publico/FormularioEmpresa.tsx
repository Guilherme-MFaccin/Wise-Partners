import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CircleAlert, Loader2, LogIn, Mail, UserRound } from "lucide-react";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EsqueletoPagina, PaginaAviso, useCabecalhoPagina } from "@/components/landing/Secoes";
import { CampoCliente } from "@/components/landing/cliente/Pecas";
import { supabase } from "@/integrations/supabase/client";
import { carregarFormulario, concluirFormulario, salvarFormulario, trocarEmailFormulario, verificarEmailFormulario, type ContaCriada } from "@/lib/landing";
import { PASSOS, TOTAL_PASSOS, type Bloco, type Campo, type Formulario } from "@/lib/hub/formulario";
import { AFIRMACOES, CRITERIOS, ESCALA, PILARES, TOTAL_PERGUNTAS, chaveResposta } from "@/lib/diagnostico";
import { guardarMarca, useCoresDaMarca, useIconeDaMarca } from "@/lib/marca";
import { cn } from "@/lib/utils";

// Formulário guiado (/c/:codigo/plano?id=&chave=), para a empresa fora do perfil da reunião (11/12/2026).
// Os 8 blocos do antigo Planejador do Wise Hub em 9 passos curtos, a Matriz 5x5 e a conta (e-mail e senha).
// Cada passo salva sozinho no servidor; quem fecha a aba volta pelo mesmo link e continua de onde parou.
// Ao concluir, a empresa ganha a conta no portal e o plano de ação de 3 meses é gerado em segundo plano.
// No passo Acesso o e-mail é conferido antes (18/12/2026): e-mail novo cria a conta; cliente de parceiro que já tem conta
// entra com a senha e o diagnóstico novo vai para a conta dela; e-mail de outra conta do portal pede outro e-mail.
// Pergunta que a tela responde: "O que preciso contar para receber um plano de ação feito para a minha empresa?"

const PASSO_MATRIZ = PASSOS.length;
const PASSO_CONTA = PASSOS.length + 1;

function numero(v: string, decimais = false) {
  const limpo = v.replace(/[^\d,]/g, "").replace(",", ".");
  if (!limpo) return undefined;
  const n = decimais ? parseFloat(limpo) : parseInt(limpo, 10);
  return Number.isFinite(n) ? n : undefined;
}

const formatoDinheiro = (n: unknown) =>
  typeof n === "number" ? n.toLocaleString("pt-BR", { maximumFractionDigits: 0 }) : "";

function CampoFormulario({ campo, valor, mudar }: { campo: Campo; valor: unknown; mudar: (v: unknown) => void }) {
  const id = `c-${campo.chave}`;
  const base = "h-12 text-base";
  let controle;
  switch (campo.tipo) {
    case "longo":
      controle = (
        <Textarea id={id} rows={3} maxLength={1500} className="min-h-[96px] text-base" placeholder={campo.exemplo}
          value={typeof valor === "string" ? valor : ""} onChange={(e) => mudar(e.target.value)} />
      );
      break;
    case "dinheiro":
      controle = (
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutro-300" aria-hidden>R$</span>
          <Input id={id} inputMode="numeric" className={cn(base, "pl-11 tabular-nums")} placeholder="0"
            value={formatoDinheiro(valor)} onChange={(e) => mudar(numero(e.target.value.replace(/\./g, "")))} />
        </div>
      );
      break;
    case "percentual":
      controle = (
        <div className="relative max-w-[200px]">
          <Input id={id} inputMode="decimal" className={cn(base, "pr-10 tabular-nums")} placeholder="0"
            value={typeof valor === "number" ? String(valor).replace(".", ",") : ""}
            onChange={(e) => { const n = numero(e.target.value, true); mudar(n === undefined ? undefined : Math.min(100, n)); }} />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-neutro-300" aria-hidden>%</span>
        </div>
      );
      break;
    case "numero":
      controle = (
        <Input id={id} inputMode="numeric" className={cn(base, "max-w-[200px] tabular-nums")} placeholder="0"
          value={typeof valor === "number" ? String(valor) : ""} onChange={(e) => mudar(numero(e.target.value))} />
      );
      break;
    case "simnao":
      controle = (
        <div role="radiogroup" aria-labelledby={`${id}-rotulo`} className="flex gap-2">
          {[{ v: true, r: "Sim" }, { v: false, r: "Não" }].map((o) => {
            const marcado = valor === o.v;
            return (
              <button key={o.r} type="button" role="radio" aria-checked={marcado} onClick={() => mudar(marcado ? undefined : o.v)}
                className={cn("pressionavel h-11 min-w-[88px] rounded-full border px-5 text-[15px] transition-colors duration-150",
                  marcado ? "border-primary bg-primary text-primary-foreground" : "border-white/25 hover:border-white/50")}>
                {o.r}
              </button>
            );
          })}
        </div>
      );
      break;
    case "opcoes":
      controle = (
        <Select value={typeof valor === "string" && valor ? valor : "_"} onValueChange={(v) => mudar(v === "_" ? "" : v)}>
          <SelectTrigger id={id} className={cn(base, "max-w-[280px]")}><SelectValue /></SelectTrigger>
          <SelectContent>
            {(campo.opcoes ?? []).map((o) => <SelectItem key={o.valor || "_"} value={o.valor || "_"}>{o.rotulo}</SelectItem>)}
          </SelectContent>
        </Select>
      );
      break;
    default:
      controle = (
        <Input id={id} className={base} maxLength={200} placeholder={campo.exemplo}
          value={typeof valor === "string" ? valor : ""} onChange={(e) => mudar(e.target.value)} />
      );
  }
  return (
    <div className="space-y-2">
      <label id={`${id}-rotulo`} htmlFor={campo.tipo === "simnao" ? undefined : id} className="block text-[15px] text-neutro-100">{campo.rotulo}</label>
      {controle}
      {campo.ajuda && <p className="text-[14px] text-neutro-300">{campo.ajuda}</p>}
    </div>
  );
}

function Matriz({ resp, mudar }: { resp: Record<string, number>; mudar: (k: string, n: number) => void }) {
  return (
    <div className="space-y-10">
      {PILARES.map((p, ip) => (
        <section key={p.chave} aria-labelledby={`pilar-${p.chave}`}>
          <h3 id={`pilar-${p.chave}`} className="text-[19px] font-semibold">{p.nome}</h3>
          <p className="mt-1 text-[15px] text-neutro-300">{p.dica}</p>
          <ol className="mt-4 space-y-3">
            {CRITERIOS.map((c, ic) => {
              const k = chaveResposta(p.chave, c.chave);
              return (
                <li key={k}>
                  <fieldset className="rounded-[14px] border border-white/10 p-4">
                    <legend className="sr-only">{AFIRMACOES[p.chave][c.chave]}</legend>
                    <p className="text-[15px] font-medium" aria-hidden>
                      <span className="mr-1.5 tabular-nums text-neutro-300">{ip * 5 + ic + 1}.</span>{AFIRMACOES[p.chave][c.chave]}
                    </p>
                    <div className="mt-3 grid grid-cols-5 gap-1.5">
                      {ESCALA.map((e) => {
                        const marcado = resp[k] === e.nota;
                        return (
                          <label key={e.nota} className={cn("pressionavel flex cursor-pointer flex-col items-center gap-1 rounded-[10px] border px-1 py-2 text-center transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                            marcado ? "border-primary bg-primary/10" : "border-white/15 hover:border-white/40")}>
                            <input type="radio" name={k} value={e.nota} checked={marcado} onChange={() => mudar(k, e.nota)} className="sr-only" />
                            <span className="text-base font-semibold tabular-nums">{e.nota}</span>
                            <span className="text-[11px] leading-tight text-neutro-300">{e.rotulo}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

export default function FormularioEmpresa() {
  useCabecalhoPagina("Wise Makers | Plano de ação da sua empresa");
  const { codigo = "" } = useParams();
  const [busca] = useSearchParams();
  const id = busca.get("id") ?? "";
  const chave = busca.get("chave") ?? "";
  const navigate = useNavigate();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["formulario-empresa", id, chave], queryFn: () => carregarFormulario(id, chave), enabled: !!id && !!chave, retry: 1,
    staleTime: Infinity, refetchOnWindowFocus: false,
  });
  const marca = data?.marca ?? null;
  useCoresDaMarca(marca?.cor_principal);
  useIconeDaMarca(marca?.icone_url);
  useEffect(() => {
    if (marca) guardarMarca(marca);
  }, [marca]);

  const [f, setF] = useState<Formulario>({});
  const [passo, setPasso] = useState(0);
  const [salvo, setSalvo] = useState<"ok" | "salvando" | "falhou">("ok");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [tocado, setTocado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [fim, setFim] = useState<ContaCriada | null>(null);
  const [trocando, setTrocando] = useState(false);
  const [novoEmail, setNovoEmail] = useState("");
  const [salvandoEmail, setSalvandoEmail] = useState(false);
  const [erroEmail, setErroEmail] = useState<string | null>(null);
  const sujo = useRef<Set<string>>(new Set());
  const topo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!data) return;
    setF(data.formulario ?? {});
    setPasso(Math.min(data.passo ?? 0, PASSO_CONTA));
  }, [data]);

  const salvar = useCallback(async (ate: number) => {
    const blocos = [...sujo.current];
    if (!blocos.length) {
      if (ate > (data?.passo ?? 0)) await salvarFormulario(id, chave, ate, {}).catch(() => {});
      return true;
    }
    sujo.current.clear();
    setSalvo("salvando");
    const dados = Object.fromEntries(blocos.map((b) => [b, f[b as Bloco | "matriz"] ?? {}]));
    try {
      await salvarFormulario(id, chave, ate, dados);
      setSalvo("ok");
      return true;
    } catch {
      blocos.forEach((b) => sujo.current.add(b));
      setSalvo("falhou");
      return false;
    }
  }, [f, id, chave, data?.passo]);

  // Salva sozinho 1,5 s depois da última mudança
  useEffect(() => {
    if (!sujo.current.size) return;
    const t = window.setTimeout(() => void salvar(passo), 1500);
    return () => window.clearTimeout(t);
  }, [f, passo, salvar]);

  const mudar = (bloco: Bloco | "matriz", k: string, v: unknown) => {
    sujo.current.add(bloco);
    setF((x) => {
      const atual = { ...((x[bloco] as Record<string, unknown>) ?? {}) };
      if (v === undefined || v === "") delete atual[k];
      else atual[k] = v;
      return { ...x, [bloco]: atual };
    });
  };

  const respostas = (f.matriz ?? {}) as Record<string, number>;
  const feitas = Object.keys(respostas).length;

  function irPara(n: number) {
    void salvar(Math.max(n, passo));
    setPasso(n);
    setFalha(null);
    requestAnimationFrame(() => {
      topo.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  }

  // Quem é o dono do e-mail: conferido ao chegar no passo Acesso e de novo depois de trocar o e-mail
  const emailQ = useQuery({
    queryKey: ["formulario-empresa-email", id, chave], queryFn: () => verificarEmailFormulario(id, chave),
    enabled: !!data && !data.concluido && passo === PASSO_CONTA, retry: 1, staleTime: Infinity, refetchOnWindowFocus: false,
  });
  const situacao = emailQ.data?.situacao;
  const emailAtual = emailQ.data?.email ?? data?.email ?? "";
  const pedirEmail = situacao === "outra" || trocando;

  async function salvarEmail(e: FormEvent) {
    e.preventDefault();
    const v = novoEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { setErroEmail("Confira o e-mail."); return; }
    if (v === emailAtual) { setErroEmail("Este é o mesmo e-mail. Escreva outro."); return; }
    setSalvandoEmail(true);
    setErroEmail(null);
    try {
      await trocarEmailFormulario(id, chave, v);
      await emailQ.refetch();
      setTrocando(false);
      setNovoEmail("");
      setSenha("");
      setSenha2("");
      setTocado(false);
      setFalha(null);
    } catch (err) {
      setErroEmail(err instanceof Error ? err.message : "Não foi possível trocar o e-mail agora.");
    } finally {
      setSalvandoEmail(false);
    }
  }

  const erroSenha = situacao === "cliente"
    ? (senha ? "" : "Digite a sua senha.")
    : senha.length < 8 ? "Use pelo menos 8 caracteres." : senha !== senha2 ? "As duas senhas precisam ser iguais." : "";

  async function concluir(e: FormEvent) {
    e.preventDefault();
    setTocado(true);
    if (erroSenha || enviando || pedirEmail || !situacao) return;
    setEnviando(true);
    setFalha(null);
    try {
      const ok = await salvar(PASSO_CONTA);
      if (!ok) throw new Error("Não conseguimos salvar as respostas. Confira a internet e tente de novo.");
      const r = await concluirFormulario(id, chave, senha);
      // Conta nova já liberada ou cliente que entrou com a senha: entra direto na área da empresa
      if (r.conta === "criada" || (r.conta === "existente" && situacao === "cliente")) {
        const { error: e2 } = await supabase.auth.signInWithPassword({ email: r.email, password: senha });
        if (!e2) {
          navigate("/parceiro", { replace: true });
          return;
        }
      }
      setFim(r);
    } catch (err) {
      setFalha(err instanceof Error ? err.message : "Não foi possível concluir agora. Tente de novo.");
      // A situação do e-mail pode ter mudado entre a conferência e o envio
      void emailQ.refetch();
    } finally {
      setEnviando(false);
    }
  }

  const progresso = useMemo(() => Math.round(((passo + (passo === PASSO_MATRIZ ? feitas / TOTAL_PERGUNTAS : 0)) / TOTAL_PASSOS) * 100), [passo, feitas]);

  if (!id || !chave) {
    return <PaginaAviso titulo="Este link está incompleto." texto={<>Volte para a <Link to={`/c/${codigo}`} className="underline underline-offset-2">página do convite</Link> e faça o cadastro de novo.</>} />;
  }
  if (isLoading) return <EsqueletoPagina />;
  if (isError || !data) {
    const msg = error instanceof Error ? error.message : "";
    return (
      <PaginaAviso titulo={/inválido|vencido/i.test(msg) ? "Este link não vale mais." : "Não conseguimos abrir o formulário agora."}
        texto={/inválido|vencido/i.test(msg) ? "Faça o cadastro de novo pela página do convite." : "Pode ser a conexão. Tente de novo em instantes."}
        acao={<Button variant="outline" onClick={() => refetch()}>Tentar de novo</Button>} />
    );
  }

  if (fim || data.concluido) {
    const conta = fim?.conta ?? "existente";
    return (
      <Moldura marca={marca}>
        <div className="mx-auto max-w-[560px] space-y-5 py-10 text-center" role="status">
          {conta === "confirmar" ? <Mail className="mx-auto h-12 w-12 text-menta-400" aria-hidden /> : <CheckCircle2 className="mx-auto h-12 w-12 text-menta-400" aria-hidden />}
          <h1 className="font-display text-[30px] font-semibold leading-tight tracking-[-0.02em]">
            {conta === "confirmar" ? "Falta só confirmar o seu e-mail" : "Seu plano está sendo preparado"}
          </h1>
          <p className="text-[17px] leading-relaxed text-neutro-300">
            {conta === "confirmar"
              ? <>Mandamos um link para <strong className="text-foreground">{fim?.email ?? data.email}</strong>. Confirme por lá e entre no portal com o e-mail e a senha que você criou. O plano de 3 meses fica pronto em poucos minutos.</>
              : conta === "existente"
                ? <>O diagnóstico está na sua conta. Entre com <strong className="text-foreground">{fim?.email ?? data.email}</strong> e a sua senha para ver o plano de ação.</>
                : <>A conta foi criada. Entre com <strong className="text-foreground">{fim?.email ?? data.email}</strong> e a senha que você escolheu.</>}
          </p>
          <Button asChild size="lg" className="h-12 px-7 text-base"><Link to="/login">Entrar no portal</Link></Button>
        </div>
      </Moldura>
    );
  }

  const passoAtual = passo < PASSO_MATRIZ ? PASSOS[passo] : null;
  const titulo = passoAtual?.pergunta ?? (passo === PASSO_MATRIZ ? "Como está o comercial hoje, em 25 frases?"
    : situacao === "cliente" && !trocando ? "Você já tem uma conta no portal" : situacao === "outra" ? "Escolha outro e-mail de acesso" : "Crie o seu acesso ao portal");
  const subtitulo = passoAtual
    ? passo === 0 ? "Responda o que souber. Nada aqui é obrigatório, e quanto mais você contar, mais o plano fica com a cara da sua empresa." : "Uma estimativa já ajuda. Pode deixar em branco o que não souber."
    : passo === PASSO_MATRIZ ? "Marque o quanto cada frase vale para a sua empresa hoje. É a base do seu plano e da comparação daqui a 3 meses."
      : situacao === "cliente" && !trocando ? "Quer refazer o seu diagnóstico? Entre com a sua senha e o resultado novo vai para a sua conta, com o plano de ação atualizado."
        : situacao === "outra" ? "Para receber o diagnóstico e o plano de ação, crie o acesso com um e-mail que ainda não está no portal."
          : "Com ele você vê o plano de ação de 3 meses, as aulas e as ferramentas. Tudo gratuito.";

  return (
    <Moldura marca={marca}>
      <div className="mx-auto w-full max-w-[720px]">
        <div className="flex items-center justify-between gap-4 text-[14px] text-neutro-300">
          <span className="tabular-nums">Passo {passo + 1} de {TOTAL_PASSOS}{passoAtual ? `: ${passoAtual.titulo}` : passo === PASSO_MATRIZ ? ": Matriz" : ": Acesso"}</span>
          <span aria-live="polite">{salvo === "salvando" ? "Salvando..." : salvo === "falhou" ? "Não salvou. Vamos tentar de novo." : "Respostas salvas"}</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Andamento do formulário" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progresso}>
          <div className="h-full origin-left rounded-full bg-primary transition-transform duration-300 motion-reduce:transition-none" style={{ transform: `scaleX(${progresso / 100})` }} />
        </div>

        <h1 ref={topo} tabIndex={-1} className="mt-10 font-display text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] outline-none sm:text-[36px]">{titulo}</h1>
        <p className="mt-3 max-w-[56ch] text-[17px] leading-relaxed text-neutro-300">{subtitulo}</p>

        <div className="mt-10">
          {passoAtual && (
            <div className="space-y-7">
              {passoAtual.campos.map((c) => (
                <CampoFormulario key={c.chave} campo={c} valor={(f[passoAtual.bloco] as Record<string, unknown> | undefined)?.[c.chave]}
                  mudar={(v) => mudar(passoAtual.bloco, c.chave, v)} />
              ))}
            </div>
          )}
          {passo === PASSO_MATRIZ && <Matriz resp={respostas} mudar={(k, n) => mudar("matriz", k, n)} />}
          {passo === PASSO_CONTA && (emailQ.isLoading ? (
            <p className="flex items-center gap-2 text-[15px] text-neutro-300" role="status"><Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden />Conferindo o e-mail...</p>
          ) : emailQ.isError ? (
            <div role="alert" className="space-y-3 rounded-[12px] border border-white/15 px-4 py-3 text-[15px]">
              <p>Não conseguimos conferir o e-mail agora. Pode ser a conexão.</p>
              <Button variant="outline" onClick={() => emailQ.refetch()}>Tentar de novo</Button>
            </div>
          ) : pedirEmail ? (
            <form id="email-novo" onSubmit={salvarEmail} noValidate className="space-y-6">
              {situacao === "outra" && (
                <p className="flex gap-3 rounded-[12px] border border-white/15 bg-white/[0.04] px-4 py-3 text-[15px] leading-relaxed">
                  <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-menta-300" aria-hidden />
                  <span><strong className="font-semibold">{emailAtual}</strong> já está cadastrado no portal numa conta que não é de cliente de parceiro.</span>
                </p>
              )}
              <CampoCliente id="email-novo-campo" rotulo="Novo e-mail de acesso" erro={erroEmail ?? ""}>
                <Input id="email-novo-campo" type="email" inputMode="email" autoComplete="email" autoFocus className="h-12 text-base" value={novoEmail}
                  onChange={(e) => { setNovoEmail(e.target.value); setErroEmail(null); }}
                  aria-invalid={!!erroEmail} aria-describedby={erroEmail ? "email-novo-campo-erro" : undefined} />
              </CampoCliente>
              {trocando && situacao !== "outra" && (
                <button type="button" className="text-[15px] font-semibold text-menta-300 underline underline-offset-2" onClick={() => { setTrocando(false); setErroEmail(null); }}>
                  Manter {emailAtual}
                </button>
              )}
            </form>
          ) : (
            <form id="conta" onSubmit={concluir} noValidate className="space-y-6">
              {situacao === "cliente" && (
                <p className="flex gap-3 rounded-[12px] border border-white/15 bg-white/[0.04] px-4 py-3 text-[15px] leading-relaxed">
                  <UserRound className="mt-0.5 h-5 w-5 shrink-0 text-menta-300" aria-hidden />
                  <span>Achamos a sua conta de cliente. O diagnóstico anterior fica guardado no histórico, e as tarefas já feitas continuam lá.</span>
                </p>
              )}
              <CampoCliente id="email" rotulo="E-mail de acesso">
                <Input id="email" value={emailAtual} readOnly className="h-12 text-base text-neutro-300" />
              </CampoCliente>
              <button type="button" className="-mt-3 text-[15px] font-semibold text-menta-300 underline underline-offset-2" onClick={() => { setTrocando(true); setNovoEmail(""); setFalha(null); }}>
                Usar outro e-mail
              </button>
              {situacao === "cliente" ? (
                <CampoCliente id="senha" rotulo="Sua senha do portal" erro={tocado && !senha ? "Digite a sua senha." : ""}>
                  <Input id="senha" type="password" autoComplete="current-password" className="h-12 text-base" value={senha} onChange={(e) => setSenha(e.target.value)}
                    aria-invalid={tocado && !senha} aria-describedby={tocado && !senha ? "senha-erro" : undefined} />
                  <Link to="/login" target="_blank" rel="noopener" className="mt-2 inline-block text-[14px] text-neutro-300 underline underline-offset-2 hover:text-foreground">
                    Esqueci a senha (abre em outra aba)
                  </Link>
                </CampoCliente>
              ) : (
                <>
                  <CampoCliente id="senha" rotulo="Crie uma senha" erro={tocado && senha.length < 8 ? "Use pelo menos 8 caracteres." : ""}>
                    <Input id="senha" type="password" autoComplete="new-password" className="h-12 text-base" value={senha} onChange={(e) => setSenha(e.target.value)}
                      aria-invalid={tocado && senha.length < 8} aria-describedby={tocado && senha.length < 8 ? "senha-erro" : undefined} />
                  </CampoCliente>
                  <CampoCliente id="senha2" rotulo="Repita a senha" erro={tocado && senha.length >= 8 && senha !== senha2 ? "As duas senhas precisam ser iguais." : ""}>
                    <Input id="senha2" type="password" autoComplete="new-password" className="h-12 text-base" value={senha2} onChange={(e) => setSenha2(e.target.value)}
                      aria-invalid={tocado && senha.length >= 8 && senha !== senha2} aria-describedby={tocado && senha !== senha2 ? "senha2-erro" : undefined} />
                  </CampoCliente>
                </>
              )}
              {feitas < TOTAL_PERGUNTAS && (
                <p className="rounded-[12px] border border-white/15 px-4 py-3 text-[15px]">
                  Faltam {TOTAL_PERGUNTAS - feitas} frases da Matriz. <button type="button" className="font-semibold text-menta-300 underline underline-offset-2" onClick={() => irPara(PASSO_MATRIZ)}>Voltar para a Matriz</button>
                </p>
              )}
              {falha && <p role="alert" className="rounded-[12px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-[15px]">{falha}</p>}
            </form>
          ))}
        </div>

        <div className="mt-12 flex items-center justify-between gap-3 border-t border-white/10 pt-6">
          <Button variant="ghost" onClick={() => irPara(passo - 1)} disabled={passo === 0 || enviando}><ArrowLeft aria-hidden />Voltar</Button>
          {passo < PASSO_CONTA ? (
            <Button size="lg" className="h-12 px-7 text-base" onClick={() => irPara(passo + 1)} disabled={passo === PASSO_MATRIZ && feitas < TOTAL_PERGUNTAS}>
              Continuar<ArrowRight aria-hidden />
            </Button>
          ) : (
            pedirEmail ? (
              <Button type="submit" form="email-novo" size="lg" className="h-12 px-7 text-base" disabled={salvandoEmail}>
                {salvandoEmail ? <><Loader2 className="motion-safe:animate-spin" aria-hidden />Conferindo...</> : <>Usar este e-mail<ArrowRight aria-hidden /></>}
              </Button>
            ) : situacao === "cliente" ? (
              <Button type="submit" form="conta" size="lg" className="h-12 px-7 text-base" disabled={enviando || feitas < TOTAL_PERGUNTAS}>
                {enviando ? <><Loader2 className="motion-safe:animate-spin" aria-hidden />Entrando...</> : <><LogIn aria-hidden /><span className="sm:hidden">Receber na conta</span><span className="hidden sm:inline">Entrar e receber o diagnóstico</span></>}
              </Button>
            ) : (
              <Button type="submit" form="conta" size="lg" className="h-12 px-7 text-base" disabled={enviando || feitas < TOTAL_PERGUNTAS || !situacao}>
                {enviando ? <><Loader2 className="motion-safe:animate-spin" aria-hidden />Criando...</> : <><Check aria-hidden /><span className="sm:hidden">Criar acesso</span><span className="hidden sm:inline">Criar acesso e gerar o plano</span></>}
              </Button>
            )
          )}
        </div>
        {passo === PASSO_MATRIZ && feitas < TOTAL_PERGUNTAS && (
          <p className="mt-3 text-right text-[14px] text-neutro-300 tabular-nums">{feitas} de {TOTAL_PERGUNTAS} frases respondidas</p>
        )}
      </div>
    </Moldura>
  );
}

function Moldura({ marca, children }: { marca: { nome: string; logo_url: string | null } | null; children: React.ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <header className="material-barra borda-material sticky top-0 z-20 border-b">
        <div className="mx-auto flex h-16 w-full max-w-[1100px] items-center gap-3 px-4 sm:px-8">
          {marca?.logo_url ? (
            <>
              <img src={marca.logo_url} alt={marca.nome} className="h-8 max-w-[140px] object-contain" />
              <span className="text-[13px] text-neutro-300">com</span>
              <Logo className="h-5" />
            </>
          ) : <Logo className="h-7" />}
        </div>
      </header>
      <main className="px-4 pb-24 pt-10 sm:px-8 sm:pt-14">{children}</main>
    </div>
  );
}
