import { useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, Check, Clock, Download, Loader2, PenLine, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { LeitorContrato } from "@/components/contrato/Leitor";
import { carregarModelo } from "@/components/contrato/modelo";
import {
  CAMPOS_PARCEIRO, CHAVE_CONTRATO, FRASE_ACEITE, assinarContrato, camposDoParceiro, faltaParceiro, useSalvarDadosContrato,
  type AceiteContrato, type CampoParceiro, type ContratoDoParceiro,
} from "@/components/contrato/parceiro";
import { lerDocx, marcadores, preencherDocx, validarQuadro, type DadosQuadro, type TipoContrato } from "@/lib/contrato";
import { data as fmtData, dataHora, hojeISO } from "@/lib/formato";
import { mensagemErro } from "@/lib/erros";
import { cn } from "@/lib/utils";

// Fluxo do parceiro (05/12/2026): 1. deixa os dados da empresa; 2. lê o contrato montado com eles e assina com
// "Li e concordo com os termos do contrato". O contrato assinado fica salvo na conta (Minha parceria, Contrato).

type Passo = "dados" | "ler";

function Passos({ atual }: { atual: Passo }) {
  const itens: { id: Passo; rotulo: string }[] = [{ id: "dados", rotulo: "Seus dados" }, { id: "ler", rotulo: "Ler e assinar" }];
  return (
    <ol className="mb-6 flex items-center gap-2 text-sm" aria-label="Passos para assinar">
      {itens.map((p, i) => {
        const feito = atual === "ler" && p.id === "dados";
        const ativo = atual === p.id;
        return (
          <li key={p.id} className="flex items-center gap-2" aria-current={ativo ? "step" : undefined}>
            {i > 0 && <span aria-hidden className="h-px w-6 bg-border sm:w-10" />}
            <span className={cn("grid size-6 place-items-center rounded-full text-xs font-semibold tabular-nums",
              ativo ? "bg-primary text-primary-foreground" : feito ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
              {feito ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn(ativo ? "font-semibold text-foreground" : "text-muted-foreground")}>{p.rotulo}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function AssinarContrato({ contrato }: { contrato: ContratoDoParceiro }) {
  const pronto = !!contrato.quadro && faltaParceiro(contrato.tipo, contrato.quadro.dados).length === 0;
  const [passo, setPasso] = useState<Passo>(pronto ? "ler" : "dados");
  const topo = useRef<HTMLDivElement>(null);
  const ir = (p: Passo) => {
    setPasso(p);
    requestAnimationFrame(() => topo.current?.scrollIntoView({ block: "start" }));
  };
  return (
    <div ref={topo} className="scroll-mt-24">
      <Passos atual={passo} />
      {passo === "dados" || !contrato.quadro
        ? <FormularioDados contrato={contrato} aoSalvar={() => ir("ler")} />
        : <LerEAssinar contrato={contrato} aoCorrigir={() => ir("dados")} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Seus dados
// ---------------------------------------------------------------------------
function FormularioDados({ contrato, aoSalvar }: { contrato: ContratoDoParceiro; aoSalvar: () => void }) {
  const { tipo } = contrato;
  const inicial = useMemo<DadosQuadro>(() => {
    const salvo = contrato.quadro?.dados ?? {};
    const d: DadosQuadro = {};
    for (const c of camposDoParceiro(tipo)) d[c.chave] = String(salvo[c.chave] ?? contrato.sugestao[c.chave] ?? "");
    return d;
  }, [contrato, tipo]);
  const [d, setD] = useState<DadosQuadro>(inicial);
  const [tentou, setTentou] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const salvar = useSalvarDadosContrato();
  const faltando = faltaParceiro(tipo, d);
  const aviso = useRef<HTMLDivElement>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    setErro(null);
    if (faltando.length) {
      requestAnimationFrame(() => aviso.current?.focus());
      return;
    }
    try {
      await salvar.mutateAsync(d);
      aoSalvar();
    } catch (err) {
      setErro(mensagemErro(err));
      requestAnimationFrame(() => aviso.current?.focus());
    }
  }

  const vazios = new Set(tentou ? faltando.map((c) => c.chave) : []);
  return (
    <form onSubmit={enviar} noValidate className="space-y-6">
      <div ref={aviso} tabIndex={-1} className="outline-none">
        {tentou && faltando.length > 0 && (
          <p role="alert" className="rounded-[14px] bg-warning/10 p-4 text-sm text-warning">
            Falta preencher: {faltando.map((c) => c.rotulo.replace(/\?$/, "")).join("; ")}.
          </p>
        )}
        {erro && <p role="alert" className="rounded-[14px] bg-destructive/10 p-4 text-sm text-destructive">{erro}</p>}
      </div>

      {CAMPOS_PARCEIRO[tipo].map((g) => (
        <fieldset key={g.titulo} className="rounded-[18px] border bg-card p-5 sm:p-6">
          <legend className="sr-only">{g.titulo}</legend>
          <h2 aria-hidden className="text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em]">{g.titulo}</h2>
          {g.descricao && <p className="mt-1 text-sm text-muted-foreground">{g.descricao}</p>}
          <div className="mt-5 grid gap-x-4 gap-y-5 sm:grid-cols-2">
            {g.campos.filter((c) => !c.visivel || c.visivel(d)).map((c) => (
              <CampoForm key={c.chave} c={c} valor={d[c.chave] ?? ""} invalido={vazios.has(c.chave)}
                aoMudar={(v) => setD((x) => ({ ...x, [c.chave]: v }))} />
            ))}
          </div>
        </fieldset>
      ))}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Os dados vão para a ficha da sua {tipo === "institucional" ? "instituição" : "empresa"} e para o contrato.</p>
        <Button type="submit" size="lg" disabled={salvar.isPending} className="sm:min-w-56">
          {salvar.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null} Continuar para o contrato
        </Button>
      </div>
    </form>
  );
}

function CampoForm({ c, valor, invalido, aoMudar }: { c: CampoParceiro; valor: string; invalido: boolean; aoMudar: (v: string) => void }) {
  const id = useId();
  const ajuda = c.ajuda ? `${id}-ajuda` : undefined;
  const comum = { id, "aria-invalid": invalido || undefined, "aria-describedby": ajuda };
  return (
    <div className={cn("min-w-0 space-y-2", c.largo && "sm:col-span-2")}>
      {c.tipo === "opcao" ? (
        <>
          <p id={`${id}-rotulo`} className={cn("text-sm font-medium", invalido && "text-warning")}>{c.rotulo}</p>
          <RadioGroup value={valor} onValueChange={aoMudar} aria-labelledby={`${id}-rotulo`} aria-describedby={ajuda}
            className={cn("gap-2", (c.opcoes?.length ?? 0) <= 3 && !c.opcoes?.some((o) => o.detalhe) ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {c.opcoes!.map((o) => (
              <Label key={o.valor} htmlFor={`${id}-${o.valor}`}
                className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-[12px] border bg-background/40 p-3 font-normal transition-colors",
                  "hover:bg-muted/50 has-[[data-state=checked]]:border-primary/60 has-[[data-state=checked]]:bg-primary/5", invalido && "border-warning/60")}>
                <RadioGroupItem id={`${id}-${o.valor}`} value={o.valor} className="mt-0.5" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-snug">{o.rotulo}</span>
                  {o.detalhe && <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{o.detalhe}</span>}
                </span>
              </Label>
            ))}
          </RadioGroup>
        </>
      ) : (
        <>
          <Label htmlFor={id} className={cn(invalido && "text-warning")}>{c.rotulo}</Label>
          {c.tipo === "longo" ? (
            <Textarea {...comum} value={valor} rows={3} onChange={(e) => aoMudar(e.target.value)} className={cn(invalido && "border-warning/60")} />
          ) : (
            <Input {...comum} value={valor} inputMode={c.inputMode} autoComplete={c.autoComplete ?? "off"}
              onChange={(e) => aoMudar(e.target.value)} className={cn(invalido && "border-warning/60")} />
          )}
        </>
      )}
      {c.ajuda && <p id={ajuda} className="text-xs leading-snug text-muted-foreground">{c.ajuda}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Ler e assinar
// ---------------------------------------------------------------------------
function LerEAssinar({ contrato, aoCorrigir }: { contrato: ContratoDoParceiro; aoCorrigir: () => void }) {
  const { perfil } = useAuth();
  const qc = useQueryClient();
  const navegar = useNavigate();
  const quadro = contrato.quadro!;
  const { tipo } = contrato;
  const esperando = contrato.falta_wise.length > 0;
  const [li, setLi] = useState(false);
  const [assinando, setAssinando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["contrato-parceiro-texto", quadro.id],
    enabled: !esperando,
    staleTime: Infinity,
    queryFn: async () => {
      const m = await carregarModelo(tipo);
      const falta = validarQuadro(tipo, quadro.dados);
      if (falta.length) throw new Error(`O contrato ainda não tem: ${falta.join("; ")}. Fale com a Wise.`);
      const docx = preencherDocx(m.modelo, marcadores(tipo, quadro.dados, hojeISO()));
      return { docx, blocos: lerDocx(docx), modelo: m.modeloId ?? `portal-${tipo}` };
    },
  });

  async function assinar() {
    if (!q.data || !perfil?.parceiro_id) return;
    setAssinando(true);
    setErro(null);
    try {
      await assinarContrato({
        parceiroId: perfil.parceiro_id, quadroId: quadro.id, docx: q.data.docx, modelo: q.data.modelo,
        nome: perfil.nome, email: perfil.email, empresa: String(quadro.dados.razao_social ?? quadro.dados.nome_instituicao ?? contrato.empresa),
        quando: dataHora(new Date().toISOString()),
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: CHAVE_CONTRATO }),
        qc.invalidateQueries({ queryKey: ["portal-parceiro"] }),
      ]);
      toast.success("Contrato assinado. Ele fica salvo em Minha parceria, Contrato.");
      navegar("/parceiro/contrato");
    } catch (e) {
      setErro(mensagemErro(e));
      // Dados mudaram no meio do caminho: recarrega o contrato para a pessoa ler de novo
      if (/mudaram|Recarregue/.test(mensagemErro(e))) qc.invalidateQueries({ queryKey: CHAVE_CONTRATO });
    } finally {
      setAssinando(false);
    }
  }

  if (esperando) {
    return (
      <section className="rounded-[18px] border bg-card p-5 sm:p-6" aria-labelledby="t-esperando">
        <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary"><Clock className="size-5" aria-hidden /></span>
        <h2 id="t-esperando" className="mt-4 text-[1.0625rem] font-semibold">Recebemos os seus dados</h2>
        <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
          A Wise está completando a parte dela no contrato: {contrato.falta_wise.join(", ")}. Assim que terminar, o contrato aparece aqui para você ler e assinar.
        </p>
        <Button variant="secondary" className="mt-5" onClick={aoCorrigir}>Corrigir meus dados</Button>
      </section>
    );
  }
  if (q.isLoading) return <Carregando texto="Montando o seu contrato" />;
  if (q.error || !q.data) return <ErroCarga erro={q.error ?? "Contrato não encontrado."} aoTentar={() => q.refetch()} />;

  const assinatura = (
    <section id="assinar" aria-labelledby="t-assinar" className="scroll-mt-24 rounded-[18px] border bg-card p-5 sm:p-6">
      <h2 id="t-assinar" className="flex items-center gap-2 text-[1.0625rem] font-semibold"><PenLine className="size-5 text-primary" aria-hidden /> Assinar</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Você assina como <span className="font-medium text-foreground">{perfil?.nome}</span> ({perfil?.email}), pela {contrato.empresa}. O contrato começa hoje, {fmtData(hojeISO())}.
      </p>
      <label className="mt-5 flex min-h-11 cursor-pointer items-start gap-3 rounded-[12px] border bg-background/40 p-4 transition-colors hover:bg-muted/50 has-[[data-state=checked]]:border-primary/60 has-[[data-state=checked]]:bg-primary/5">
        <Checkbox checked={li} onCheckedChange={(v) => setLi(v === true)} className="mt-0.5" />
        <span className="text-[0.9375rem] font-medium leading-snug">{FRASE_ACEITE}</span>
      </label>
      {erro && <p role="alert" className="mt-4 rounded-[12px] bg-destructive/10 p-3 text-sm text-destructive">{erro}</p>}
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button size="lg" onClick={assinar} disabled={!li || assinando} className="sm:min-w-56">
          {assinando ? <Loader2 className="animate-spin" aria-hidden /> : <ShieldCheck aria-hidden />} Assinar contrato
        </Button>
        <Button variant="ghost" size="lg" onClick={aoCorrigir} disabled={assinando}>Corrigir meus dados</Button>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        O portal guarda o PDF do contrato com o registro do aceite, a data e a hora, o IP e o navegador. Você baixa o contrato quando quiser.
      </p>
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 rounded-[14px] bg-primary/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>Este é o contrato com os dados da sua {tipo === "institucional" ? "instituição" : "empresa"}. Leia até o fim e assine no final.</p>
        <a href="#assinar" className="inline-flex min-h-8 shrink-0 items-center gap-1 font-medium text-primary hover:underline">
          Ir para a assinatura <ArrowDown className="size-4" aria-hidden />
        </a>
      </div>
      <LeitorContrato blocos={q.data.blocos} tipo={tipo} rotulo="Contrato da parceria" rodape={assinatura} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Contrato salvo na conta
// ---------------------------------------------------------------------------
async function linkAssinado(caminho: string) {
  const { data, error } = await supabase.storage.from("documentos").createSignedUrl(caminho, 300, { download: caminho.split("/").pop() });
  if (error || !data?.signedUrl) throw error ?? new Error("Não deu para abrir o arquivo agora.");
  return data.signedUrl;
}

export function ContratoSalvo({ aceite, tipo }: { aceite: AceiteContrato; tipo: TipoContrato }) {
  const [baixando, setBaixando] = useState(false);
  const q = useQuery({
    queryKey: ["contrato-aceito-texto", aceite.id],
    enabled: !!aceite.caminho_docx,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("documentos").download(aceite.caminho_docx!);
      if (error || !data) throw error ?? new Error("Não deu para abrir o contrato agora.");
      try {
        return lerDocx(new Uint8Array(await data.arrayBuffer()));
      } catch {
        throw new Error("Não deu para mostrar o texto do contrato aqui. O PDF assinado continua disponível em Baixar PDF.");
      }
    },
  });

  async function baixar() {
    setBaixando(true);
    try {
      window.location.assign(await linkAssinado(aceite.caminho_pdf));
    } catch (e) {
      toast.error(mensagemErro(e));
    } finally {
      setBaixando(false);
    }
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="t-aceite" className="rounded-[18px] border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"><ShieldCheck className="size-5" aria-hidden /></span>
            <div>
              <h2 id="t-aceite" className="text-[1.0625rem] font-semibold">Contrato assinado</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Aceito em {dataHora(aceite.aceito_em)} por {aceite.nome}.</p>
            </div>
          </div>
          <Button onClick={baixar} disabled={baixando} className="sm:shrink-0">
            {baixando ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />} Baixar PDF
          </Button>
        </div>
        <dl className="mt-5 grid gap-x-6 gap-y-4 border-t pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Registro rotulo="Aceito por">{aceite.nome}<span className="block break-all text-muted-foreground">{aceite.email}</span></Registro>
          <Registro rotulo="Data e hora">{dataHora(aceite.aceito_em)}</Registro>
          <Registro rotulo="Declaração">{aceite.frase}</Registro>
          <Registro rotulo="Código do PDF (SHA-256)"><span className="break-all font-mono text-xs">{aceite.hash_pdf}</span></Registro>
        </dl>
      </section>

      {aceite.caminho_docx && (
        q.isLoading ? <Carregando texto="Abrindo o contrato" />
          : q.error || !q.data ? <ErroCarga erro={q.error ?? "Contrato não encontrado."} aoTentar={() => q.refetch()} />
            : <LeitorContrato blocos={q.data} tipo={tipo} rotulo="Contrato assinado" />
      )}
    </div>
  );
}

function Registro({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{rotulo}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  );
}

