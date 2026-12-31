import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Folha } from "@/components/kit/Folha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { paraCampo } from "@/lib/carteira";
import { hojeISO } from "@/lib/formato";
import { CADENCIA, chamar, criar, mudar, ORIGEM_NUMERO, TIPO_PROJETO, TIPO_REUNIAO, useConsultores, useGravar, type Numero, type Reuniao } from "./dados";
import { CAMPO } from "./pecas";
import { useAuth } from "@/hooks/useAuth";

export const Rodape = ({ rotulo, espera, desligado, fechar }: { rotulo: string; espera: boolean; desligado?: boolean; fechar: () => void }) => (
  <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" className="h-11" onClick={fechar}>Cancelar</Button>
    <Button type="submit" className="h-11 px-6" disabled={espera || desligado}>{espera && <Loader2 className="animate-spin" aria-hidden />}{rotulo}</Button></div>
);
export const enviar = (f: () => void) => (e: FormEvent) => { e.preventDefault(); f(); };

/** Marcar ou mudar uma reunião. Mudar o dia muda sozinho o prazo das tarefas ligadas a ela */
export function DialogoReuniao({ projeto, cadencia, minutos = 60, reuniao, aberto, fechar }: { projeto: string; cadencia: string | null; minutos?: number; reuniao?: Reuniao; aberto: boolean; fechar: () => void }) {
  return <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}><Folha>{aberto && <FormReuniao {...{ projeto, cadencia, minutos, reuniao, fechar }} />}</Folha></Dialog>;
}
function FormReuniao({ projeto, cadencia, minutos, reuniao: r, fechar }: { projeto: string; cadencia: string | null; minutos: number; reuniao?: Reuniao; fechar: () => void }) {
  const [f, setF] = useState({ quando: r ? paraCampo(r.quando) : "", tipo: r?.tipo ?? "sessao", titulo: r?.titulo ?? "", minutos: String(r?.minutos ?? minutos), local: r?.local ?? "", vezes: "1" });
  const gravar = useGravar(() => r
    ? mudar("carteira_reunioes", r.id, { quando: new Date(`${f.quando}:00-03:00`).toISOString(), tipo: f.tipo, titulo: f.titulo.trim() || null, minutos: Number(f.minutos), local: f.local.trim() || null })
    : chamar("carteira_marcar", { p_projeto: projeto, p: { ...f, minutos: Number(f.minutos), vezes: Number(f.vezes) } }),
  () => { toast.success(r ? "Reunião atualizada. Os prazos ligados a ela mudaram junto." : "Reunião marcada. As tarefas do plano já entraram nela."); fechar(); });
  return (
    <form onSubmit={enviar(() => gravar.mutate())} className="grid gap-4">
      <DialogHeader className="text-left"><DialogTitle>{r ? "Mudar a reunião" : "Marcar reunião"}</DialogTitle><DialogDescription>O portal guarda a data oficial. Os prazos das tarefas saem dela.</DialogDescription></DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="r-q">Dia e hora</Label><Input id="r-q" type="datetime-local" required className="h-11" value={f.quando} onChange={(e) => setF({ ...f, quando: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="r-m">Duração</Label><select id="r-m" className={CAMPO} value={f.minutos} onChange={(e) => setF({ ...f, minutos: e.target.value })}>{[...new Set([30, 45, 60, 90, 120, 180, 240, Number(f.minutos)])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutos` : m % 60 ? `${Math.floor(m / 60)}h${m % 60}` : m === 60 ? "1 hora" : `${m / 60} horas`}</option>)}</select></div>
        <div className="space-y-1.5"><Label htmlFor="r-t">Tipo</Label><select id="r-t" className={CAMPO} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as Reuniao["tipo"] })}>{Object.entries(TIPO_REUNIAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        {!r && cadencia && <div className="space-y-1.5"><Label htmlFor="r-v">Repetir</Label><select id="r-v" className={CAMPO} value={f.vezes} onChange={(e) => setF({ ...f, vezes: e.target.value })}><option value="1">Só esta</option>{[2, 4, 6, 12].map((n) => <option key={n} value={n}>{n} reuniões, {CADENCIA[cadencia as keyof typeof CADENCIA].toLowerCase()}</option>)}</select></div>}
      </div>
      <div className="space-y-1.5"><Label htmlFor="r-n">Assunto (opcional)</Label><Input id="r-n" maxLength={160} className="h-11" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor="r-l">Endereço ou link (opcional)</Label><Input id="r-l" maxLength={300} className="h-11" value={f.local} onChange={(e) => setF({ ...f, local: e.target.value })} /></div>
      <Rodape rotulo={r ? "Salvar" : "Marcar"} espera={gravar.isPending} desligado={!f.quando} fechar={fechar} />
    </form>
  );
}

export function DialogoNumero({ projeto, numero, temPrincipal, aberto, fechar }: { projeto: string; numero?: Numero; temPrincipal: boolean; aberto: boolean; fechar: () => void }) {
  return <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}><Folha>{aberto && <FormNumero {...{ projeto, numero, temPrincipal, fechar }} />}</Folha></Dialog>;
}
export const lerNumero = (t: string) => { const v = Number(t.trim().replace(/\./g, "").replace(",", ".")); return t.trim() && Number.isFinite(v) ? v : null; };
export const escreverNumero = (v: number | null | undefined) => (v === null || v === undefined ? "" : v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }));
function FormNumero({ projeto, numero: n, temPrincipal, fechar }: { projeto: string; numero?: Numero; temPrincipal: boolean; fechar: () => void }) {
  const [f, setF] = useState({ nome: n?.nome ?? "", unidade: n?.unidade ?? "R$", direcao: n?.direcao ?? "subir", base: escreverNumero(n?.base), meta: escreverNumero(n?.meta), meta_ate: n?.meta_ate ?? "", origem: n?.origem ?? "", fonte: n?.fonte ?? "", cliente_ve: n?.cliente_ve ?? true, cliente_preenche: n?.cliente_preenche ?? false, principal: n?.principal ?? !temPrincipal });
  const campos = { nome: f.nome.trim(), unidade: f.unidade, direcao: f.direcao, base: lerNumero(f.base), meta: lerNumero(f.meta), meta_ate: f.meta_ate || null, origem: f.origem || null, fonte: f.fonte.trim() || null, cliente_ve: f.cliente_ve, cliente_preenche: f.cliente_ve && f.cliente_preenche, principal: f.principal };
  const gravar = useGravar(() => (n ? mudar("carteira_numeros", n.id, campos) : criar("carteira_numeros", { ...campos, projeto_id: projeto })), () => { toast.success("Número salvo."); fechar(); });
  const marca = (k: "cliente_ve" | "cliente_preenche" | "principal", rotulo: string, desligado = false) => (
    <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-[hsl(var(--primary))]" checked={f[k]} disabled={desligado} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />{rotulo}</label>
  );
  return (
    <form onSubmit={enviar(() => gravar.mutate())} className="grid gap-4">
      <DialogHeader className="text-left"><DialogTitle>{n ? "Editar o número" : "Novo número"}</DialogTitle><DialogDescription>De onde a empresa partiu, aonde quer chegar e de onde veio a informação.</DialogDescription></DialogHeader>
      <div className="space-y-1.5"><Label htmlFor="n-n">Nome</Label><Input id="n-n" required minLength={2} maxLength={120} placeholder="Ex.: Faturamento por mês" className="h-11" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label htmlFor="n-u">Medido em</Label><select id="n-u" className={CAMPO} value={f.unidade} onChange={(e) => setF({ ...f, unidade: e.target.value })}>{[...new Set(["R$", "%", "", "dias", f.unidade])].map((u) => <option key={u} value={u}>{u || "Quantidade"}</option>)}</select></div>
        <div className="space-y-1.5"><Label htmlFor="n-d">É bom quando</Label><select id="n-d" className={CAMPO} value={f.direcao} onChange={(e) => setF({ ...f, direcao: e.target.value as "subir" })}><option value="subir">Sobe</option><option value="descer">Desce</option></select></div>
        <div className="space-y-1.5"><Label htmlFor="n-b">Ponto de partida</Label><Input id="n-b" inputMode="decimal" className="h-11" value={f.base} onChange={(e) => setF({ ...f, base: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="n-m">Meta</Label><Input id="n-m" inputMode="decimal" className="h-11" value={f.meta} onChange={(e) => setF({ ...f, meta: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="n-a">Meta até</Label><Input id="n-a" type="date" className="h-11" value={f.meta_ate} onChange={(e) => setF({ ...f, meta_ate: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="n-o">Origem</Label><select id="n-o" className={CAMPO} value={f.origem} onChange={(e) => setF({ ...f, origem: e.target.value as "" })}><option value="">Não sei</option>{Object.entries(ORIGEM_NUMERO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="n-f">Fonte (opcional)</Label><Input id="n-f" maxLength={200} placeholder="Ex.: relatório do sistema de 16/12" className="h-11" value={f.fonte} onChange={(e) => setF({ ...f, fonte: e.target.value })} /></div>
      <div>{marca("principal", "É o número principal deste cliente", temPrincipal && !n?.principal)}{marca("cliente_ve", "O cliente vê este número")}{marca("cliente_preenche", "O cliente preenche todo mês", !f.cliente_ve)}</div>
      <Rodape rotulo="Salvar" espera={gravar.isPending} desligado={f.nome.trim().length < 2} fechar={fechar} />
    </form>
  );
}
/** Cliente novo na carteira: só o que já se sabe. O resto entra depois, no cadastro */
export function DialogoCliente({ aberto, fechar, aoCriar }: { aberto: boolean; fechar: () => void; aoCriar: (id: string) => void }) {
  return <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}><Folha className="sm:max-w-lg">{aberto && <FormCliente fechar={fechar} aoCriar={aoCriar} />}</Folha></Dialog>;
}
function FormCliente({ fechar, aoCriar }: { fechar: () => void; aoCriar: (id: string) => void }) {
  const { perfil } = useAuth();
  const consultores = useConsultores();
  const [f, setF] = useState({ empresa: "", tipo: "consultoria", cadencia: "quinzenal", inicio: hojeISO(), segmento: "", cidade: "", contato: "", cargo: "", telefone: "", objetivo: "", consultor_id: "" });
  const quem = f.consultor_id || (perfil?.atende_consultoria ? perfil.id : "");
  const gravar = useGravar(async () => aoCriar(await chamar("carteira_criar", { p: { ...f, consultor_id: quem, pessoas: f.contato.trim() ? [{ nome: f.contato.trim(), cargo: f.cargo.trim() || null, telefone: f.telefone.trim() || null }] : [] } })), () => { toast.success("Cliente criado."); fechar(); });
  const c = (k: keyof typeof f, rotulo: string, mais?: object) => <div className="space-y-1.5"><Label htmlFor={`c-${k}`}>{rotulo}</Label><Input id={`c-${k}`} className="h-11" maxLength={160} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...mais} /></div>;
  return (
    <form onSubmit={enviar(() => gravar.mutate())} className="grid gap-4">
      <DialogHeader className="text-left"><DialogTitle>Novo cliente</DialogTitle><DialogDescription>Para quem a Wise atende direto. O cliente de um parceiro entra pela indicação.</DialogDescription></DialogHeader>
      {c("empresa", "Empresa", { required: true, minLength: 2, autoFocus: true })}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="c-tipo">O que foi contratado</Label><select id="c-tipo" className={CAMPO} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{Object.entries(TIPO_PROJETO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="space-y-1.5"><Label htmlFor="c-cad">Reuniões</Label><select id="c-cad" className={CAMPO} value={f.cadencia} onChange={(e) => setF({ ...f, cadencia: e.target.value })}>{Object.entries(CADENCIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}<option value="">Ainda não combinado</option></select></div>
        {c("inicio", "Início", { type: "date" })}{c("segmento", "Segmento")}{c("contato", "Com quem falar")}{c("cargo", "Cargo")}{c("telefone", "WhatsApp", { inputMode: "tel" })}{c("cidade", "Cidade")}
      </div>
      <div className="space-y-1.5"><Label htmlFor="c-obj">O que o cliente quer</Label><Textarea id="c-obj" rows={2} maxLength={2000} value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} /></div>
      {perfil?.is_diretor && <div className="space-y-1.5"><Label htmlFor="c-quem">Consultor</Label><select id="c-quem" required className={CAMPO} value={quem} onChange={(e) => setF({ ...f, consultor_id: e.target.value })}><option value="">Escolha</option>{(consultores.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div>}
      <Rodape rotulo="Criar" espera={gravar.isPending} desligado={f.empresa.trim().length < 2 || !quem} fechar={fechar} />
    </form>
  );
}
