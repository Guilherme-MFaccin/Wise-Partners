import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { mensagemErro } from "@/lib/erros";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Escolha } from "@/components/kit/Escolha";
import { useEmpresasGrupo } from "@/components/rfp/dados";
import { atualizarApp } from "./dados";

// O outro jeito de indicar: passar o contato e deixar a Wise falar com o cliente (26/12/2026). Fica na própria tela Indicar, ao lado
// do link, com o mínimo à vista. O banco força sentido e origem e aplica a regra do primeiro registro.
const VAZIO = { cliente: "", cnpj: "", nome: "", telefone: "", email: "", consentimento: false, destino: "", necessidade: "" };

export function PassarContato({ titulo }: { titulo: string }) {
  const qc = useQueryClient();
  const empresasQ = useEmpresasGrupo();
  const [f, setF] = useState(VAZIO);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<{ campo: "cliente" | "consentimento" | "geral"; texto: string } | null>(null);
  const [feito, setFeito] = useState<{ id: string; cliente: string; destino: string } | null>(null);
  const recibo = useRef<HTMLHeadingElement>(null);
  const set = (k: keyof typeof VAZIO, v: string | boolean) => { setErro(null); setF((x) => ({ ...x, [k]: v })); };
  useEffect(() => { if (feito) recibo.current?.focus(); }, [feito]);

  const wise = empresasQ.data?.find((e) => e.codigo === "wise")?.id ?? "";
  const destino = f.destino || wise;
  const nomeDestino = empresasQ.data?.find((e) => e.id === destino)?.nome ?? "Wise Makers";
  const temContato = !!(f.nome.trim() || f.telefone.trim() || f.email.trim());

  function falhar(campo: "cliente" | "consentimento", texto: string) {
    setErro({ campo, texto });
    document.getElementById(`indicar-${campo}`)?.focus();
  }
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!f.cliente.trim()) return falhar("cliente", "Escreva o nome da empresa.");
    if (temContato && !f.consentimento) return falhar("consentimento", "Confirme que a pessoa autorizou passar o contato dela.");
    // Sem a lista de empresas não há para quem mandar: busca de novo antes de desistir
    if (!destino) { empresasQ.refetch(); return setErro({ campo: "geral", texto: "Não foi possível enviar agora. Tente de novo." }); }
    setErro(null);
    setEnviando(true);
    const { data, error } = await supabase.rpc("registrar_indicacao", {
      p: {
        empresa_grupo_id: destino, cliente_razao_social: f.cliente.trim(), cliente_cnpj: f.cnpj.trim() || null,
        contato_nome: f.nome.trim() || null, contato_email: f.email.trim() || null, contato_telefone: f.telefone.trim() || null,
        consentimento: temContato ? f.consentimento : false, necessidade: f.necessidade.trim() || null, observacoes: null,
      },
    });
    setEnviando(false);
    if (error) return setErro({ campo: "geral", texto: mensagemErro(error) });
    atualizarApp(qc);
    setFeito({ id: String(data), cliente: f.cliente.trim(), destino: nomeDestino });
  }

  if (feito) {
    return (
      <div>
        <span className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-6" strokeWidth={3} aria-hidden /></span>
        <h2 ref={recibo} tabIndex={-1} className="mt-4 text-xl font-semibold tracking-[-0.015em] outline-none">Cliente registrado</h2>
        <dl className="mt-3 divide-y divide-border text-[0.9375rem]">
          <Recibo r="Cliente" v={feito.cliente} />
          <Recibo r="Quem atende" v={feito.destino} />
          <Recibo r="Primeiro contato" v="Em até 2 dias úteis" />
          <Recibo r="Protegido como seu" v="Por 180 dias" />
        </dl>
        <div className="mt-4 flex flex-col gap-2">
          <Button asChild size="lg" className="h-12"><Link to={`/parceiro/clientes/${feito.id}`}>Acompanhar</Link></Button>
          <Button size="lg" variant="ghost" onClick={() => { setF(VAZIO); setFeito(null); }}>Indicar outro cliente</Button>
        </div>
      </div>
    );
  }

  const invalido = (c: string) => erro?.campo === c ? { "aria-invalid": true, "aria-describedby": "indicar-erro" } : {};
  return (
    <form onSubmit={enviar} noValidate className="space-y-4" aria-labelledby="t-contato">
      <div className="pb-1">
        <h2 id="t-contato" className="text-xl font-semibold tracking-[-0.015em]">{titulo}</h2>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">A Wise faz o primeiro contato em até 2 dias úteis.</p>
      </div>
      <Campo id="indicar-cliente" rotulo="Empresa do cliente">
        <Input id="indicar-cliente" className="h-12" autoComplete="off" required value={f.cliente} onChange={(e) => set("cliente", e.target.value)} {...invalido("cliente")} />
      </Campo>
      <div className="grid gap-4 min-[420px]:grid-cols-2">
        <Campo id="indicar-nome" rotulo="Com quem falar">
          <Input id="indicar-nome" className="h-12" autoComplete="off" value={f.nome} onChange={(e) => set("nome", e.target.value)} />
        </Campo>
        <Campo id="indicar-telefone" rotulo="WhatsApp">
          <Input id="indicar-telefone" className="h-12" type="tel" inputMode="tel" autoComplete="off" value={f.telefone} onChange={(e) => set("telefone", e.target.value)} />
        </Campo>
      </div>
      {temContato && (
        <label className="flex min-h-12 cursor-pointer items-center gap-3 text-[0.9375rem] leading-snug">
          <Checkbox id="indicar-consentimento" checked={f.consentimento} onCheckedChange={(c) => set("consentimento", !!c)} {...invalido("consentimento")} />
          <span>A pessoa autorizou passar o contato dela para a Wise.</span>
        </label>
      )}
      <details className="group">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded-[8px] text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          Contar mais, se quiser <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-4 pt-2">
          <Campo id="indicar-necessidade" rotulo="O que ele precisa">
            <Textarea id="indicar-necessidade" rows={2} className="rounded-[14px]" value={f.necessidade} onChange={(e) => set("necessidade", e.target.value)} />
          </Campo>
          <Campo id="indicar-email" rotulo="E-mail">
            <Input id="indicar-email" className="h-12" type="email" autoComplete="off" autoCapitalize="none" value={f.email} onChange={(e) => set("email", e.target.value)} />
          </Campo>
          <Campo id="indicar-cnpj" rotulo="CNPJ">
            <Input id="indicar-cnpj" className="h-12" inputMode="numeric" autoComplete="off" value={f.cnpj} onChange={(e) => set("cnpj", e.target.value)} />
          </Campo>
          {!!empresasQ.data?.length && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Quem do grupo atende</p>
              <Escolha rotulo="Quem do grupo atende" valor={destino} aoMudar={(v) => set("destino", v)}
                opcoes={[...empresasQ.data].sort((a, b) => Number(b.codigo === "wise") - Number(a.codigo === "wise")).map((e) => ({ valor: e.id, titulo: e.nome, detalhe: e.codigo === "wise" ? "Consultoria comercial" : e.descricao_institucional?.replace(/\.$/, "") }))} />
            </div>
          )}
        </div>
      </details>
      {erro && <p id="indicar-erro" role="alert" className="text-sm text-destructive">{erro.texto}</p>}
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={enviando}>
        {enviando && <Loader2 className="animate-spin" aria-hidden />} Enviar para a Wise
      </Button>
    </form>
  );
}

function Campo({ id, rotulo, children }: { id: string; rotulo: string; children: ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id} className="text-sm">{rotulo}</Label>{children}</div>;
}

function Recibo({ r, v }: { r: string; v: string }) {
  return <div className="flex items-baseline justify-between gap-4 py-3"><dt className="shrink-0 text-muted-foreground">{r}</dt><dd className="min-w-0 break-words text-right font-medium">{v}</dd></div>;
}
