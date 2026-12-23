import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { mensagemErro } from "@/lib/erros";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErroCarga } from "@/components/comum/Estados";
import { Escolha } from "@/components/kit/Escolha";
import { useEmpresasGrupo } from "@/components/rfp/dados";
import { atualizarApp } from "@/components/app-parceiro/dados";

// Registrar um cliente (25/12/2026), como uma transferência no banco: uma pergunta por tela e um comprovante no fim.
// O passo fica no endereço, então o botão de voltar do celular volta um passo, sem perder o que foi escrito.
// O banco força sentido e origem e aplica a regra do primeiro registro (duplicado volta com mensagem neutra).

const VAZIO = { cliente: "", cnpj: "", nome: "", telefone: "", email: "", consentimento: false, destino: "", necessidade: "" };
const PERGUNTAS = ["Quem é o cliente?", "Com quem a Wise fala?", "O que ele precisa?"];

export default function RegistrarCliente() {
  const qc = useQueryClient();
  const [url, setUrl] = useSearchParams();
  const empresasQ = useEmpresasGrupo();
  const [f, setF] = useState(VAZIO);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<{ id: string; cliente: string; destino: string } | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const set = (k: keyof typeof VAZIO, v: string | boolean) => { setErro(null); setF((x) => ({ ...x, [k]: v })); };

  const wise = empresasQ.data?.find((e) => e.codigo === "wise")?.id ?? "";
  const destino = f.destino || wise;
  const nomeDestino = empresasQ.data?.find((e) => e.id === destino)?.nome ?? "Wise Makers";
  const pedido = Math.min(3, Math.max(1, Number(url.get("passo")) || 1));
  const passo = f.cliente.trim() ? pedido : 1;
  const temContato = !!(f.nome.trim() || f.telefone.trim() || f.email.trim());

  // Cada pergunta nova recebe o foco, para o leitor de tela anunciar
  const primeiro = useRef(true);
  useEffect(() => {
    if (primeiro.current) { primeiro.current = false; return; }
    titulo.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [passo, feito]);

  async function avancar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (passo === 1 && !f.cliente.trim()) return setErro("Escreva o nome da empresa.");
    if (passo === 2 && temContato && !f.consentimento) return setErro("Confirme que a pessoa autorizou passar o contato dela.");
    if (passo < 3) return setUrl({ passo: String(passo + 1) });
    setEnviando(true);
    const { data, error } = await supabase.rpc("registrar_indicacao", {
      p: {
        empresa_grupo_id: destino, cliente_razao_social: f.cliente.trim(), cliente_cnpj: f.cnpj.trim() || null,
        contato_nome: f.nome.trim() || null, contato_email: f.email.trim() || null, contato_telefone: f.telefone.trim() || null,
        consentimento: temContato ? f.consentimento : false, necessidade: f.necessidade.trim() || null, observacoes: null,
      },
    });
    setEnviando(false);
    if (error) return setErro(mensagemErro(error));
    atualizarApp(qc);
    setUrl({}, { replace: true });
    setFeito({ id: String(data), cliente: f.cliente.trim(), destino: nomeDestino });
  }

  if (feito) {
    return (
      <div className="mx-auto max-w-lg lg:mx-0 pt-6 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary text-primary-foreground motion-safe:animate-in motion-safe:zoom-in-90 motion-safe:fade-in-0 motion-safe:duration-300"><Check className="size-8" strokeWidth={3} aria-hidden /></span>
        <h1 ref={titulo} tabIndex={-1} className="mt-5 text-[1.75rem] font-bold leading-[1.1] tracking-[-0.024em] outline-none">Cliente registrado</h1>
        <p className="mt-2 text-[0.9375rem] text-muted-foreground">O que acontece agora?</p>
        <dl className="mt-6 divide-y divide-border rounded-[22px] border border-border bg-card px-5 text-left text-[0.9375rem]">
          <Recibo r="Cliente" v={feito.cliente} />
          <Recibo r="Quem atende" v={feito.destino} />
          <Recibo r="Primeiro contato" v="Em até 2 dias úteis" />
          <Recibo r="Protegido como seu" v="Por 180 dias" />
        </dl>
        <div className="mt-6 flex flex-col gap-2">
          <Button asChild size="lg" className="h-12"><Link to={`/parceiro/clientes/${feito.id}`}>Acompanhar</Link></Button>
          <Button size="lg" variant="ghost" onClick={() => { setF(VAZIO); setFeito(null); }}>Registrar outro cliente</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg lg:mx-0">
      <div className="flex gap-1.5" role="img" aria-label={`Passo ${passo} de 3`}>
        {[1, 2, 3].map((n) => <span key={n} className={`h-1 flex-1 rounded-full transition-colors duration-200 ${n <= passo ? "bg-menta-500" : "bg-foreground/15"}`} />)}
      </div>
      <h1 ref={titulo} tabIndex={-1} className="mt-6 text-[1.75rem] font-bold leading-[1.1] tracking-[-0.024em] outline-none">{PERGUNTAS[passo - 1]}</h1>

      {empresasQ.error ? <div className="mt-6"><ErroCarga erro={empresasQ.error} aoTentar={() => empresasQ.refetch()} /></div> : (
        <form onSubmit={avancar} noValidate className="mt-6 space-y-5">
          {passo === 1 && <>
            <Campo id="cliente" rotulo="Nome da empresa"><Input id="cliente" className="h-12" autoComplete="off" enterKeyHint="next" autoFocus value={f.cliente} onChange={(e) => set("cliente", e.target.value)} aria-invalid={!!erro} aria-describedby={erro ? "erro-registro" : undefined} /></Campo>
            <Campo id="cnpj" rotulo="CNPJ" opcional><Input id="cnpj" className="h-12" inputMode="numeric" autoComplete="off" enterKeyHint="next" value={f.cnpj} onChange={(e) => set("cnpj", e.target.value)} /></Campo>
          </>}
          {passo === 2 && <>
            <Campo id="nome" rotulo="Nome da pessoa" opcional><Input id="nome" className="h-12" autoComplete="off" enterKeyHint="next" value={f.nome} onChange={(e) => set("nome", e.target.value)} /></Campo>
            <Campo id="telefone" rotulo="WhatsApp" opcional><Input id="telefone" className="h-12" type="tel" inputMode="tel" autoComplete="off" enterKeyHint="next" value={f.telefone} onChange={(e) => set("telefone", e.target.value)} /></Campo>
            <Campo id="email" rotulo="E-mail" opcional><Input id="email" className="h-12" type="email" autoComplete="off" autoCapitalize="none" enterKeyHint="next" value={f.email} onChange={(e) => set("email", e.target.value)} /></Campo>
            {temContato && (
              <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-3 text-[0.9375rem] leading-snug">
                <Checkbox checked={f.consentimento} onCheckedChange={(c) => set("consentimento", !!c)} aria-describedby={erro ? "erro-registro" : undefined} />
                <span>A pessoa autorizou passar o contato dela para a Wise.</span>
              </label>
            )}
          </>}
          {passo === 3 && <>
            <Campo id="necessidade" rotulo="Conte em uma frase" opcional>
              <Textarea id="necessidade" rows={3} className="rounded-[14px]" placeholder="Ex.: os vendedores não seguem um processo e as vendas caíram" value={f.necessidade} onChange={(e) => set("necessidade", e.target.value)} />
            </Campo>
            <div className="space-y-2">
              <p className="text-sm font-medium">Quem do grupo atende?</p>
              <Escolha rotulo="Quem do grupo atende" valor={destino} aoMudar={(v) => set("destino", v)}
                opcoes={[...(empresasQ.data ?? [])].sort((a, b) => Number(b.codigo === "wise") - Number(a.codigo === "wise")).map((e) => ({ valor: e.id, titulo: e.nome, detalhe: e.codigo === "wise" ? "Consultoria comercial" : e.descricao_institucional?.replace(/\.$/, "") }))} />
            </div>
          </>}
          {erro && <p id="erro-registro" role="alert" className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={enviando || (passo === 3 && !destino)}>
            {enviando && <Loader2 className="animate-spin" aria-hidden />}
            {passo === 3 ? "Registrar cliente" : passo === 2 && !temContato ? "Continuar sem contato" : "Continuar"}
          </Button>
        </form>
      )}
    </div>
  );
}

function Campo({ id, rotulo, opcional, children }: { id: string; rotulo: string; opcional?: boolean; children: React.ReactNode }) {
  return <div className="space-y-2"><Label htmlFor={id} className="text-sm">{rotulo}{opcional && <span className="font-normal text-muted-foreground"> (opcional)</span>}</Label>{children}</div>;
}

function Recibo({ r, v }: { r: string; v: string }) {
  return <div className="flex items-baseline justify-between gap-4 py-3.5"><dt className="shrink-0 text-muted-foreground">{r}</dt><dd className="min-w-0 break-words text-right font-medium">{v}</dd></div>;
}
