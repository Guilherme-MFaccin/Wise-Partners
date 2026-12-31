import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BellRing, CalendarPlus, Check, ChevronRight, CircleAlert, ClipboardPaste, Eye, EyeOff, FileText, LifeBuoy, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Chips } from "@/components/comum/Chips";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Folha } from "@/components/kit/Folha";
import { TextoNoLugar } from "@/components/kit/NoLugar";
import { TextoPronto } from "@/components/kit/TextoPronto";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { cobranca, lerPlano, nomeDaReuniao, porMomento, quandoCurto, quandoLongo, textoDoPlano, type PlanoLido } from "@/lib/carteira";
import { data, diaCurto, hojeISO } from "@/lib/formato";
import { numeroWhatsApp } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import {
  apagar, CADENCIA, chamar, criar, FORMATO, mudar, NOTA, SITUACAO_PASSO, SITUACAO_PROJETO, TIPO_PROJETO, useConsultores, useGravar, useMetodo,
  type Contato, type Diagnostico, type NotaPilar, type Numero, type PassoDoPlano, type Projeto, type Registro, type Reuniao, type Tarefa,
} from "./dados";
import { DialogoNumero, DialogoReuniao } from "./dialogos";
import { CartaoNumero } from "./Numero";
import { Barra, CAMPO, CampoTexto, CARTAO, DetalheTarefa, ListaTarefas, NovaTarefa, Secao } from "./pecas";

// As partes da página de um cliente da consultoria integral (31/12/2026, migração 115). Cada uma responde a uma pergunta do consultor.
type P = { p: Projeto };
const LISTA = "overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border";
const zap = (tel: string | null | undefined, texto: string) => { const n = numeroWhatsApp(tel); return `https://wa.me/${n ?? ""}?text=${encodeURIComponent(texto)}`; };
export const contatoPrincipal = (p: Projeto): Contato | null => p.pessoas[0] ?? null;

// ------------------------------------------------------------------ Resumo: como está e o que fazer agora
const LEVA: [RegExp, string, string][] = [
  [/próxima reunião/i, "reunioes&marcar=1", "Marcar"], [/registrar|resumo/i, "reunioes", "Abrir"], [/do consultor/i, "tarefas", "Ver"], [/do cliente/i, "tarefas&de=cliente", "Cobrar"],
  [/diagnóstico/i, "diagnostico", "Fazer"], [/plano/i, "plano", "Montar"], [/contrato/i, "cadastro", "Ver"],
];
export function Resumo({ p }: P) {
  const { perfil } = useAuth();
  const [aberta, setAberta] = useState<string | null>(null);
  const proxima = p.reunioes.find((r) => r.id === p.proxima?.id);
  const abertas = p.tarefas_lista.filter((t) => t.status !== "feito" && t.quem !== "cliente" && t.momento !== "reuniao");
  const doCliente = p.tarefas_lista.filter((t) => t.status !== "feito" && t.quem === "cliente");
  const principal = p.numeros.find((n) => n.principal);
  const recados = p.registros.filter((r) => (r.tipo === "diretoria" || r.tipo === "ajuda") && !r.resolvido_em);
  const resolver = useGravar((id: string) => mudar("carteira_registros", id, { resolvido_em: new Date().toISOString() }));
  const passos = porMomento(p.passos_lista);
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="space-y-7">
        {recados.map((r) => (
          <section key={r.id} aria-label={r.tipo === "ajuda" ? "Pedido de ajuda" : "Recado da Diretoria"} className="flex flex-col gap-3 rounded-[18px] border border-warning/50 bg-warning/10 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed"><strong className="font-semibold">{r.tipo === "ajuda" ? "Ajuda pedida à Diretoria" : `Recado de ${r.autor ?? "Diretoria"}`}, {data(r.data)}.</strong> {r.texto}</p>
            {(r.tipo === "diretoria" || perfil?.is_diretor || p.meu) && <Button variant="outline" className="h-11 shrink-0" disabled={resolver.isPending} onClick={() => resolver.mutate(r.id)}><Check aria-hidden /> Resolvido</Button>}
          </section>
        ))}
        {p.motivos.length > 0 && (
          <Secao titulo="Pede atenção"><ul className={LISTA}>{p.motivos.filter((m) => !/ajuda/i.test(m)).map((m) => { const l = LEVA.find(([r]) => r.test(m)); return (
            <li key={m} className="flex min-h-14 items-center justify-between gap-3 px-4 py-1.5"><span className="flex items-center gap-3 text-[0.9375rem]"><CircleAlert className="size-5 shrink-0 text-warning" aria-hidden />{m}</span>
              {l && <Button asChild variant="ghost" className="h-11 shrink-0 font-semibold"><Link to={`?ver=${l[1]}`}>{l[2]}<span className="sr-only">: {m}</span></Link></Button>}</li>); })}</ul></Secao>
        )}
        <section aria-label="Próxima reunião" className={cn(CARTAO, "p-5 sm:p-6")}>
          <h2 className="text-lg font-semibold tracking-[-0.012em]">{proxima ? nomeDaReuniao(proxima) : "Próxima reunião"}</h2>
          <p className="mt-1 text-[0.9375rem] text-muted-foreground first-letter:uppercase">{proxima ? quandoLongo(proxima.quando) : "Nenhuma reunião marcada. Cliente ativo nunca fica sem a próxima data."}</p>
          <Button asChild size="lg" className="mt-4 h-12 w-full text-base sm:w-auto sm:px-8"><Link to={proxima ? `/app/consultoria/clientes/${p.id}/reuniao/${proxima.id}` : "?ver=reunioes&marcar=1"}>{proxima ? "Preparar a reunião" : "Marcar a reunião"}</Link></Button>
        </section>
        <Secao titulo="Suas próximas tarefas" acao={abertas.length > 4 && <Button asChild variant="ghost" className="h-11"><Link to="?ver=tarefas">Ver as {abertas.length}</Link></Button>}>
          <ListaTarefas tarefas={abertas.slice(0, 4)} mostraQuem={false} aoAbrir={(t) => setAberta(t.id)} vazio="Nenhuma tarefa sua em aberto." />
        </Secao>
      </div>
      <div className="space-y-7">
        {principal && <CartaoNumero n={principal} projeto={p.id} compacto />}
        <Secao titulo="Onde o trabalho está" acao={<Button asChild variant="ghost" className="h-11"><Link to="?ver=plano">Plano</Link></Button>}>
          <div className={cn(CARTAO, "p-5")}>
            {!p.passos_lista.length ? <p className="text-sm text-muted-foreground">O plano ainda não foi montado.</p> : <>
              {passos.agora.length ? <ul className="space-y-1.5">{passos.agora.map((x) => <li key={x.titulo} className="text-[0.9375rem] font-medium leading-snug">{x.titulo}</li>)}</ul> : <p className="text-[0.9375rem] font-medium leading-snug">Nenhuma etapa em andamento</p>}
              <Barra pct={p.passos.pct ?? 0} rotulo="Etapas concluídas" className="mt-3" /><p className="mt-2 text-sm tabular-nums text-muted-foreground">{p.passos.feitos} de {p.passos.total} etapas concluídas</p>
              {passos.depois[0] && <p className="mt-2 text-sm text-muted-foreground">Depois: {passos.depois[0].titulo}</p>}</>}
          </div>
        </Secao>
        <Secao titulo="Com o cliente" detalhe={doCliente.length ? `${doCliente.length} em aberto` : undefined}>
          <ListaTarefas tarefas={doCliente.slice(0, 3)} mostraQuem={false} aoAbrir={(t) => setAberta(t.id)} vazio="O cliente não tem nada em aberto." />
        </Secao>
        <Recado p={p} />
      </div>
      <DetalheTarefa t={p.tarefas_lista.find((t) => t.id === aberta) ?? null} fechar={() => setAberta(null)} />
    </div>
  );
}
function Recado({ p }: P) {
  const { perfil } = useAuth();
  const dir = !!perfil?.is_diretor && !p.meu;
  const [aberto, setAberto] = useState(false);
  const [t, setT] = useState("");
  const mandar = useGravar(() => criar("carteira_registros", { projeto_id: p.id, tipo: dir ? "diretoria" : "ajuda", texto: t.trim() }), () => { toast.success(dir ? "Recado enviado ao consultor." : "Pedido enviado à Diretoria."); setT(""); setAberto(false); });
  return (
    <>
      <Button variant="outline" className="h-11 w-full" onClick={() => setAberto(true)}><LifeBuoy aria-hidden /> {dir ? "Deixar um recado ao consultor" : "Pedir ajuda à Diretoria"}</Button>
      <Dialog open={aberto} onOpenChange={setAberto}><Folha><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (t.trim().length > 2) mandar.mutate(); }}>
        <DialogHeader className="text-left"><DialogTitle>{dir ? "Recado ao consultor" : "Pedir ajuda à Diretoria"}</DialogTitle><DialogDescription>{dir ? "Aparece no alto da página deste cliente até alguém resolver. O cliente não vê." : "Conte o que está travado: risco de saída, cliente sem resposta, decisão difícil. O cliente não vê."}</DialogDescription></DialogHeader>
        <div className="space-y-1.5"><Label htmlFor="recado">Mensagem</Label><Textarea id="recado" autoFocus rows={4} maxLength={2000} value={t} onChange={(e) => setT(e.target.value)} /></div>
        <Button type="submit" className="h-11" disabled={mandar.isPending || t.trim().length < 3}>Enviar</Button></form></Folha></Dialog>
    </>
  );
}

// ------------------------------------------------------------------ Plano: o que o cliente precisa, em que ordem
export function Plano({ p }: P) {
  const [montar, setMontar] = useState(!p.passos_lista.length);
  const [aberta, setAberta] = useState<string | null>(null);
  const publicar = useGravar((mostrar: boolean) => chamar("carteira_publicar", { p_projeto: p.id, p_mostrar: mostrar }));
  const g = porMomento(p.passos_lista);
  if (montar) return <Montar p={p} aoPronto={() => setMontar(false)} voltar={p.passos_lista.length ? () => setMontar(false) : undefined} />;
  return (
    <div className="space-y-7">
      <section className={cn(CARTAO, "flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between")}>
        <p className="max-w-[60ch] text-[0.9375rem] leading-relaxed">{p.plano_publicado_em ? <><strong className="font-semibold">O cliente vê este plano</strong> desde {data(p.plano_publicado_em)}: as etapas com o nome simples, sem as tarefas do consultor.</> : <><strong className="font-semibold">Só você vê este plano.</strong> Quando estiver conferido, mostre ao cliente.{!p.parceiro_id && " Antes, abra a área dele, no Cadastro."}</>}</p>
        <div className="flex flex-wrap gap-2"><Button variant="outline" className="h-11" onClick={() => setMontar(true)}><ClipboardPaste aria-hidden /> Atualizar com o Claude</Button>
          <Button variant={p.plano_publicado_em ? "outline" : "default"} className="h-11" disabled={publicar.isPending} onClick={() => publicar.mutate(!p.plano_publicado_em, { onSuccess: () => toast.success(p.plano_publicado_em ? "O plano voltou a ser só seu." : "Plano liberado para o cliente.") })}>{p.plano_publicado_em ? <><EyeOff aria-hidden /> Esconder</> : <><Eye aria-hidden /> Mostrar ao cliente</>}</Button></div>
      </section>
      {([["agora", "Agora"], ["depois", "Depois"], ["feito", "Já feito"], ["fora", "Fora do plano"]] as const).map(([k, titulo]) => g[k].length > 0 && (
        <Secao key={k} titulo={titulo}><div className="space-y-3">{g[k].map((s, i) => <Etapa key={s.id} s={s} p={p} aoAbrir={setAberta} aberta={k === "agora" && i === 0} />)}</div></Secao>
      ))}
      <AcrescentarEtapa p={p} />
      <DetalheTarefa t={p.tarefas_lista.find((t) => t.id === aberta) ?? null} fechar={() => setAberta(null)} />
    </div>
  );
}
function Etapa({ s, p, aoAbrir, aberta }: { s: PassoDoPlano; p: Projeto; aoAbrir: (id: string) => void; aberta: boolean }) {
  const mexer = useGravar((c: object) => chamar("carteira_passo", { p_projeto: p.id, p: { id: s.id, ...c } }));
  const tarefas = p.tarefas_lista.filter((t) => t.passo_id === s.id);
  const mudarPara = (v: string) => mexer.mutate({ situacao: v }, { onSuccess: () => toast.success(v === "agora" ? "Etapa começou: as tarefas dela já estão na lista." : "Etapa atualizada.") });
  return (
    <details open={aberta} className={cn(CARTAO, "group overflow-hidden")}>
      <summary className="flex min-h-[4.25rem] cursor-pointer list-none items-center gap-3 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><span className="block break-words text-base font-semibold leading-snug tracking-[-0.01em]">{s.titulo}</span>
          <span className="mt-0.5 block text-[0.8125rem] tabular-nums text-muted-foreground">{[s.situacao === "feito" ? (s.concluido_em ? `Concluída em ${data(s.concluido_em)}` : "Concluída") : s.inicio || s.fim ? `${s.inicio ? diaCurto(s.inicio) : ""}${s.fim ? ` até ${diaCurto(s.fim)}` : ""}`.trim() : null, s.tarefas.total ? `${s.tarefas.feitas} de ${s.tarefas.total} tarefas` : null].filter(Boolean).join(", ") || SITUACAO_PASSO[s.situacao]}</span></span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-90" aria-hidden />
      </summary>
      <div className="space-y-4 border-t border-border p-4 sm:p-5">
        {s.por_que && <p className="max-w-[68ch] text-[0.9375rem] leading-relaxed"><strong className="font-semibold">Por que aqui:</strong> {s.por_que}</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5"><Label htmlFor={`s-${s.id}`}>Situação</Label><select id={`s-${s.id}`} className={CAMPO} value={s.situacao} disabled={mexer.isPending} onChange={(e) => mudarPara(e.target.value)}>{Object.entries(SITUACAO_PASSO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="space-y-1.5"><Label htmlFor={`i-${s.id}`}>Começa</Label><Input id={`i-${s.id}`} type="date" className="h-11" defaultValue={s.inicio ?? ""} onBlur={(e) => e.target.value !== (s.inicio ?? "") && mexer.mutate({ inicio: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor={`f-${s.id}`}>Termina</Label><Input id={`f-${s.id}`} type="date" className="h-11" defaultValue={s.fim ?? ""} onBlur={(e) => e.target.value !== (s.fim ?? "") && mexer.mutate({ fim: e.target.value })} /></div>
        </div>
        <CampoTexto rotulo="Como o cliente lê esta etapa" valor={s.para_o_cliente} max={600} aoSalvar={(v) => mexer.mutate({ para_o_cliente: v })} />
        {tarefas.length > 0 ? <ListaTarefas tarefas={tarefas} aoAbrir={(t) => aoAbrir(t.id)} /> : s.situacao === "depois" && <p className="text-sm text-muted-foreground">As tarefas desta etapa entram na lista quando ela começar.</p>}
        <div className="flex flex-wrap gap-2">{s.situacao === "depois" && <Button className="h-11" disabled={mexer.isPending} onClick={() => mudarPara("agora")}>Começar esta etapa</Button>}{s.situacao === "agora" && <><NovaTarefa projeto={p.id} passo={s.id} /><Button variant="outline" className="h-11" disabled={mexer.isPending} onClick={() => mudarPara("feito")}><Check aria-hidden /> Concluir etapa</Button></>}
          {s.n && <Button asChild variant="ghost" className="h-11"><Link to={`/app/consultoria/metodo/${s.n}`}>Como conduzir <ArrowRight aria-hidden /></Link></Button>}</div>
      </div>
    </details>
  );
}
function AcrescentarEtapa({ p }: P) {
  const m = useMetodo();
  const [n, setN] = useState(""); const [outra, setOutra] = useState("");
  const tem = new Set(p.passos_lista.map((s) => s.n));
  const por = useGravar(() => chamar("carteira_passo", { p_projeto: p.id, p: n === "outra" ? { titulo: outra.trim() } : { n: Number(n) } }), () => { setN(""); setOutra(""); toast.success("Etapa incluída no plano."); });
  return (
    <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); por.mutate(); }}>
      <div className="min-w-0 space-y-1.5 sm:w-96"><Label htmlFor="nova-etapa">Incluir outra etapa</Label><select id="nova-etapa" className={CAMPO} value={n} onChange={(e) => setN(e.target.value)}><option value="">Escolha</option>{(m.data?.passos ?? []).filter((x) => !tem.has(x.n)).map((x) => <option key={x.n} value={x.n}>{x.titulo}</option>)}<option value="outra">Outra, só deste cliente</option></select></div>
      {n === "outra" && <div className="min-w-0 flex-1 space-y-1.5"><Label htmlFor="outra-etapa">Nome da etapa</Label><Input id="outra-etapa" className="h-11" maxLength={160} value={outra} onChange={(e) => setOutra(e.target.value)} /></div>}
      {n && <Button type="submit" className="h-11" disabled={por.isPending || (n === "outra" && outra.trim().length < 2)}><Plus aria-hidden /> Incluir</Button>}
    </form>
  );
}
/** Montar o plano com o Claude, em dois passos: levar o texto e trazer a resposta. O portal confere e mostra o que vai entrar antes de gravar */
export function Montar({ p, aoPronto, voltar }: P & { aoPronto?: () => void; voltar?: () => void }) {
  const m = useMetodo();
  const [material, setMaterial] = useState(""); const [colado, setColado] = useState("");
  const [lido, setLido] = useState<PlanoLido | null>(null); const [erro, setErro] = useState("");
  const gravar = useGravar(async () => { const r = await chamar("carteira_plano_colar", { p_projeto: p.id, p: lido!.bruto }); toast.success(`Entraram ${r.passos} etapas, ${r.tarefas} tarefas e ${r.numeros} números.`); }, () => aoPronto?.());
  if (m.isLoading) return <Carregando texto="Juntando o que o portal já sabe" />;
  if (m.error || !m.data) return <ErroCarga erro={m.error} aoTentar={() => m.refetch()} />;
  const falta = [!p.contexto && "o contexto da empresa, no Cadastro", !p.reunioes.some((r) => r.anotacoes) && !material.trim() && "as anotações da reunião de diagnóstico"].filter((x): x is string => !!x);
  function conferir() { const r = lerPlano(colado, m.data!); if (r.ok === false) { setErro(r.erro); setLido(null); } else { setErro(""); setLido(r.valor); } }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold tracking-[-0.018em]">{p.passos_lista.length ? "Atualizar o plano com o Claude" : "Montar o plano com o Claude"}</h2><p className="mt-1 max-w-[64ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Leve o texto pronto, traga a resposta. O portal mostra o que vai entrar antes de gravar, e o cliente só vê quando você liberar.</p></div>{voltar && <Button variant="ghost" className="h-11" onClick={voltar}>Voltar ao plano</Button>}</div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-3"><div className="space-y-1.5"><Label htmlFor="material">Material novo (opcional)</Label><Textarea id="material" rows={4} value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="Cole aqui a transcrição ou o relatório de passagem. Tire CPF, salário e outros dados pessoais." /></div>
          <TextoPronto titulo="1. Leve ao Claude" texto={textoDoPlano(p, m.data, material)} falta={falta} rotulo="Copiar o texto" /></div>
        <div className={cn(CARTAO, "min-w-0 p-4 sm:p-5")}>
          <Label htmlFor="plano-colado" className="text-lg font-semibold tracking-[-0.012em]">2. Cole a resposta</Label>
          <Textarea id="plano-colado" rows={8} spellCheck={false} className="mt-3 max-h-72 text-sm" value={colado} aria-invalid={!!erro || undefined} aria-describedby={erro ? "plano-erro" : undefined} onChange={(e) => { setColado(e.target.value); setLido(null); setErro(""); }} />
          {erro && <p id="plano-erro" role="alert" className="mt-3 rounded-[12px] bg-destructive/10 p-3 text-sm">{erro}</p>}
          {!lido && <Button className="mt-3 h-11" disabled={!colado.trim()} onClick={conferir}>Conferir</Button>}
          {lido && <div className="mt-4 space-y-4" aria-live="polite">
            <p className="text-[0.9375rem]">{[lido.pilares ? `Nota de ${lido.pilares} pilares` : "", `${lido.passos.length} etapas`, `${lido.numeros.length} números`].filter(Boolean).join(", ")}.</p>
            <ol className="divide-y divide-border overflow-hidden rounded-[14px] border border-border">{lido.passos.map((s, i) => <li key={i} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"><span className="min-w-0">{s.titulo}</span><Pilula tom={s.situacao === "agora" ? "menta" : "neutro"}>{SITUACAO_PASSO[s.situacao as "agora"]}</Pilula></li>)}</ol>
            {lido.avisos.length > 0 && <ul className="space-y-1 rounded-[12px] bg-warning/10 p-3 text-sm">{lido.avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
            <div className="flex flex-wrap gap-2"><Button className="h-11 px-6" disabled={gravar.isPending} onClick={() => gravar.mutate()}>{gravar.isPending && <Loader2 className="animate-spin" aria-hidden />}Gravar no plano</Button><Button variant="ghost" className="h-11" onClick={() => setLido(null)}>Corrigir o texto</Button></div></div>}
        </div>
      </div>
      {!p.passos_lista.length && <AcrescentarEtapa p={p} />}
    </div>
  );
}

// ------------------------------------------------------------------ Tarefas: tudo o que está combinado, dos dois lados
type De = "consultor" | "cliente" | "feitas";
export function Tarefas({ p }: P) {
  const [params, setParams] = useSearchParams();
  const de: De = params.get("de") === "cliente" ? "cliente" : params.get("de") === "feitas" ? "feitas" : "consultor";
  const abrir = (id: string | null) => setParams((x) => { const n = new URLSearchParams(x); if (id) n.set("tarefa", id); else n.delete("tarefa"); return n; }, { replace: true });
  const l = p.tarefas_lista;
  const abertas = (cliente: boolean) => l.filter((t) => t.status !== "feito" && (t.quem === "cliente") === cliente);
  const lista = de === "feitas" ? l.filter((t) => t.status === "feito").sort((a, b) => (b.concluida_em ?? "").localeCompare(a.concluida_em ?? "")) : abertas(de === "cliente");
  const hoje = p.hoje, sete = new Date(Date.parse(hoje) + 7 * 86_400_000).toISOString().slice(0, 10);
  const grupos: [string, Tarefa[]][] = de === "feitas" ? [["Feitas", lista]] : [["Atrasadas", lista.filter((t) => t.atrasada)], ["Até 7 dias", lista.filter((t) => !t.atrasada && t.prazo && t.prazo <= sete)], ["Mais para frente", lista.filter((t) => t.prazo && t.prazo > sete)], ["Sem data", lista.filter((t) => !t.prazo)]];
  const atrasadas = abertas(true).filter((t) => t.atrasada);
  const c = contatoPrincipal(p);
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Chips<De> rotulo="De quem" valor={de} onChange={(v) => setParams(v === "consultor" ? { ver: "tarefas" } : { ver: "tarefas", de: v }, { replace: true })} opcoes={[{ id: "consultor", rotulo: "Consultor", n: abertas(false).length }, { id: "cliente", rotulo: "Cliente", n: abertas(true).length }, { id: "feitas", rotulo: "Feitas", n: l.filter((t) => t.status === "feito").length }]} />
        {de === "cliente" && atrasadas.length > 0 && <Button asChild className="h-11"><a href={zap(c?.telefone, cobranca(c?.nome ?? null, atrasadas, p.proxima?.quando ?? null))} target="_blank" rel="noreferrer"><BellRing aria-hidden /> Cobrar no WhatsApp</a></Button>}
      </div>
      {de !== "feitas" && <NovaTarefa projeto={p.id} passo={p.passo?.id} />}
      {!lista.length ? <ListaTarefas tarefas={[]} aoAbrir={() => {}} vazio={de === "cliente" ? "O cliente não tem nada em aberto." : de === "feitas" ? "Nenhuma tarefa concluída ainda." : "Nenhuma tarefa em aberto. Comece uma etapa do plano para as tarefas aparecerem."} />
        : grupos.map(([g, ts]) => ts.length > 0 && <Secao key={g} titulo={g} detalhe={undefined}><ListaTarefas tarefas={ts} mostraQuem={de === "feitas" || "juntos"} aoAbrir={(t) => abrir(t.id)} /></Secao>)}
      <DetalheTarefa t={l.find((t) => t.id === params.get("tarefa")) ?? null} fechar={() => abrir(null)} />
    </div>
  );
}

// ------------------------------------------------------------------ Reuniões e decisões
export function Reunioes({ p }: P) {
  const [params, setParams] = useSearchParams();
  const [marcar, setMarcar] = useState(params.get("marcar") === "1");
  const fechar = () => { setMarcar(false); if (params.get("marcar")) setParams({ ver: "reunioes" }, { replace: true }); };
  const agora = Date.now() - 3 * 3_600_000;
  const futuras = p.reunioes.filter((r) => r.situacao === "marcada" && Date.parse(r.quando) >= agora);
  const semRegistro = p.reunioes.filter((r) => r.situacao === "marcada" && Date.parse(r.quando) < agora);
  const feitas = p.reunioes.filter((r) => r.situacao === "realizada").reverse();
  const ultima = p.reunioes[p.reunioes.length - 1];
  const decisoes = p.registros.filter((r) => r.tipo === "decisao");
  const linha = (r: Reuniao, selo?: React.ReactNode) => (
    <li key={r.id}><Link to={`/app/consultoria/clientes/${p.id}/reuniao/${r.id}`} className="flex min-h-[4rem] items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <span className="min-w-0 flex-1"><span className="block text-[0.9375rem] font-medium">{nomeDaReuniao(r)}</span><span className="block text-[0.8125rem] tabular-nums text-muted-foreground">{quandoCurto(r.quando)}</span></span>{selo}<ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>
  );
  return (
    <div className="grid items-start gap-7 lg:grid-cols-2">
      <DialogoReuniao projeto={p.id} cadencia={p.cadencia} minutos={ultima?.minutos} aberto={marcar} fechar={fechar} />
      <div className="space-y-7">
        {semRegistro.length > 0 && <Secao titulo="Falta registrar"><ul className={LISTA}>{semRegistro.map((r) => linha(r, <Pilula tom="alerta">Registrar</Pilula>))}</ul></Secao>}
        <Secao titulo="Próximas" acao={<Button className="h-11" onClick={() => setMarcar(true)}><CalendarPlus aria-hidden /> Marcar</Button>}>{futuras.length ? <ul className={LISTA}>{futuras.map((r) => linha(r))}</ul> : <p className="rounded-[18px] border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">Nenhuma marcada.</p>}</Secao>
        <Secao titulo="Feitas">{feitas.length ? <ul className={LISTA}>{feitas.map((r) => linha(r, !r.resumo_enviado_em && r.quando >= (p.criado_em ?? "") && <Pilula tom="alerta">Falta o resumo</Pilula>))}</ul> : <p className="rounded-[18px] border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">Nenhuma reunião registrada ainda.</p>}</Secao>
      </div>
      <Registros p={p} tipo="decisao" titulo="Decisões fechadas" detalhe="Para nunca discutir a mesma coisa duas vezes." itens={decisoes} />
    </div>
  );
}
function Registros({ p, tipo, titulo, detalhe, itens }: { p: Projeto; tipo: Registro["tipo"]; titulo: string; detalhe?: string; itens: Registro[] }) {
  const [t, setT] = useState(""); const [url, setUrl] = useState(""); const [aberto, setAberto] = useState(false); const [ve, setVe] = useState(tipo === "decisao");
  const doc = tipo === "documento";
  const por = useGravar(() => criar("carteira_registros", { projeto_id: p.id, tipo, texto: t.trim(), url: url.trim() || null, cliente_ve: ve }), () => { setT(""); setUrl(""); setAberto(false); });
  const mexer = useGravar(({ id, c }: { id: string; c: object | null }) => (c ? mudar("carteira_registros", id, c) : apagar("carteira_registros", id)));
  const link = /^https:\/\/\S+$/.test(url.trim());
  return (
    <Secao titulo={titulo} detalhe={detalhe} acao={!aberto && <Button variant="ghost" className="h-11" onClick={() => setAberto(true)}><Plus aria-hidden /> Incluir</Button>}>
      {aberto && <form className={cn(CARTAO, "mb-3 grid gap-3 p-4")} onSubmit={(e) => { e.preventDefault(); por.mutate(); }}>
        <div className="space-y-1.5"><Label htmlFor={`g-${tipo}`}>{doc ? "Nome do documento" : "Escreva em uma frase"}</Label><Input id={`g-${tipo}`} autoFocus className="h-11" maxLength={600} value={t} onChange={(e) => setT(e.target.value)} /></div>
        {doc && <div className="space-y-1.5"><Label htmlFor="g-url">Link (Google Drive)</Label><Input id="g-url" inputMode="url" placeholder="https://" className="h-11" value={url} onChange={(e) => setUrl(e.target.value)} /></div>}
        {tipo !== "nota" && <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-[hsl(var(--primary))]" checked={ve} onChange={(e) => setVe(e.target.checked)} />O cliente vê</label>}
        <div className="flex gap-2"><Button type="submit" className="h-11" disabled={por.isPending || t.trim().length < 2 || (doc && !link)}>Salvar</Button><Button type="button" variant="ghost" className="h-11" onClick={() => setAberto(false)}>Cancelar</Button></div></form>}
      {itens.length ? <ul className={LISTA}>{itens.map((r) => (
        <li key={r.id} className="flex items-start gap-3 px-4 py-3">
          <span className="min-w-0 flex-1">{r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium underline-offset-4 hover:underline"><FileText className="size-4 shrink-0" aria-hidden />{r.texto}<span className="sr-only"> (abre em outra aba)</span></a> : <span className={cn("block whitespace-pre-line text-[0.9375rem] leading-relaxed", r.resolvido_em && "text-muted-foreground line-through")}>{r.texto}</span>}
            <span className="block text-[0.8125rem] tabular-nums text-muted-foreground">{data(r.data)}{tipo === "problema" && r.resolvido_em ? ", resolvido" : ""}{r.cliente_ve ? ", o cliente vê" : ""}</span></span>
          {tipo === "problema" && <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`${r.resolvido_em ? "Reabrir" : "Resolver"}: ${r.texto}`} onClick={() => mexer.mutate({ id: r.id, c: { resolvido_em: r.resolvido_em ? null : new Date().toISOString() } })}><Check aria-hidden /></Button>}
          <Button variant="ghost" size="icon" className="size-11 shrink-0 text-muted-foreground" aria-label={`Apagar: ${r.texto}`} onClick={() => { if (window.confirm("Apagar este registro?")) mexer.mutate({ id: r.id, c: null }); }}><Trash2 aria-hidden /></Button></li>
      ))}</ul> : !aberto && <p className="rounded-[18px] border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">Nada registrado ainda.</p>}
    </Secao>
  );
}

// ------------------------------------------------------------------ Diagnóstico: a nota de cada pilar e o que prova
export function DiagnosticoDoCliente({ p }: P) {
  const ds = p.diagnosticos;
  const [id, setId] = useState<string | null>(null);
  const d = ds.find((x) => x.id === id) ?? ds[ds.length - 1];
  const primeiro = ds[0];
  const novo = useGravar(() => criar("carteira_diagnosticos", { projeto_id: p.id, data: hojeISO(), notas: d?.notas ?? {} }), () => { setId(null); toast.success("Avaliação aberta. Dê a nota de cada pilar."); });
  const [montar, setMontar] = useState(false);
  if (montar) return <Montar p={p} aoPronto={() => setMontar(false)} voltar={() => setMontar(false)} />;
  if (!d) return (
    <section className={cn(CARTAO, "p-6 sm:p-8")}>
      <h2 className="text-xl font-semibold tracking-[-0.018em]">O diagnóstico ainda não foi feito</h2>
      <p className="mt-1.5 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">São {p.pilares.length} pilares, com nota de 0 a 3 e a prova de cada nota. Leve a transcrição da reunião ao Claude e traga pronto, ou preencha à mão.</p>
      <div className="mt-5 flex flex-wrap gap-2"><Button className="h-12 px-6" onClick={() => setMontar(true)}>Fazer com o Claude</Button><Button variant="outline" className="h-12 px-6" disabled={novo.isPending} onClick={() => novo.mutate()}>Preencher à mão</Button></div>
    </section>
  );
  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">{ds.length > 1 ? <><Label htmlFor="d-qual" className="sr-only">Avaliação</Label><select id="d-qual" className={cn(CAMPO, "w-auto")} value={d.id} onChange={(e) => setId(e.target.value)}>{ds.slice().reverse().map((x) => <option key={x.id} value={x.id}>{data(x.data)}{x.id === primeiro.id ? ", a primeira" : ""}</option>)}</select></> : <p className="text-[0.9375rem]">Avaliação de {data(d.data)}</p>}
          {p.nota !== null && <Pilula tom="neutro">Média {p.nota.toLocaleString("pt-BR")} de 3</Pilula>}</div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" className="h-11" onClick={() => setMontar(true)}><ClipboardPaste aria-hidden /> Atualizar com o Claude</Button>{!ds.some((x) => x.data === p.hoje) && <Button variant="outline" className="h-11" disabled={novo.isPending} onClick={() => novo.mutate()}>Avaliar de novo</Button>}</div>
      </div>
      <Pilares key={d.id} p={p} d={d} antes={primeiro.id !== d.id ? primeiro : null} />
      <TextosDoDiagnostico key={`t${d.id}`} d={d} />
    </div>
  );
}
function Pilares({ p, d, antes }: { p: Projeto; d: Diagnostico; antes: Diagnostico | null }) {
  const salvar = useGravar(({ n, c }: { n: number; c: Partial<NotaPilar> }) => mudar("carteira_diagnosticos", d.id, { notas: { ...d.notas, [n]: { ...d.notas[n], ...c } } }));
  return (
    <ul className="space-y-3">{p.pilares.map((x) => {
      const v = d.notas[x.n], a = antes?.notas[x.n]?.nota;
      return (
        <li key={x.n} className={cn(CARTAO, "p-4 sm:p-5")}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0"><h3 className="text-base font-semibold tracking-[-0.01em]">{x.nome}</h3><p className="text-[0.8125rem] text-muted-foreground">{v?.nota === undefined || v.nota === null ? "Sem nota ainda" : NOTA[v.nota as 0]}{a !== undefined && a !== null ? `. Na primeira avaliação: ${a}` : ""}{v?.hipotese ? ". Hipótese, falta comprovar" : ""}</p></div>
            <div role="radiogroup" aria-label={`Nota de ${x.nome}`} className="grid grid-cols-4 gap-1.5">{NOTA.map((rotulo, n) => (
              <button key={n} type="button" role="radio" aria-checked={v?.nota === n} aria-label={`${n}, ${rotulo}`} title={rotulo} onClick={() => salvar.mutate({ n: x.n, c: { nota: n } })} className={cn("pressionavel h-11 min-w-12 rounded-[10px] border text-base font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", v?.nota === n ? "border-transparent bg-foreground text-background" : "border-border bg-background hover:bg-muted")}>{n}</button>
            ))}</div>
          </div>
          <div className="mt-3 grid gap-2.5 md:grid-cols-3">{([["sintoma", "O que acontece"], ["causa", "Por quê"], ["evidencia", "O que prova"]] as const).map(([k, r]) => <CampoTexto key={k} rotulo={r} valor={v?.[k] ?? null} max={600} aoSalvar={(t) => salvar.mutate({ n: x.n, c: { [k]: t } })} />)}</div>
        </li>
      );
    })}</ul>
  );
}
function TextosDoDiagnostico({ d }: { d: Diagnostico }) {
  const salvar = useGravar((c: object) => mudar("carteira_diagnosticos", d.id, c));
  const emLinhas = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <CampoTexto rotulo="Resumo" ajuda="O cliente lê quando o plano for liberado" valor={d.resumo} max={6000} aoSalvar={(v) => salvar.mutate({ resumo: v || null })} />
      <CampoTexto rotulo="As 3 decisões mais importantes" ajuda="Uma por linha, o cliente lê" valor={d.decisoes.join("\n")} max={3000} aoSalvar={(v) => salvar.mutate({ decisoes: emLinhas(v) })} />
      <CampoTexto rotulo="Alertas" ajuda="Só você lê" valor={d.alertas.join("\n")} max={3000} aoSalvar={(v) => salvar.mutate({ alertas: emLinhas(v) })} />
      <CampoTexto rotulo="O que falta saber" ajuda="Só você lê" valor={d.faltam.join("\n")} max={3000} aoSalvar={(v) => salvar.mutate({ faltam: emLinhas(v) })} />
    </div>
  );
}

// ------------------------------------------------------------------ Números: de onde partiu, onde está, aonde vai
export function Numeros({ p }: P) {
  const [editar, setEditar] = useState<Numero | "novo" | null>(null);
  const temPrincipal = p.numeros.some((n) => n.principal);
  return (
    <div>
      <DialogoNumero projeto={p.id} temPrincipal={temPrincipal} numero={editar === "novo" ? undefined : editar ?? undefined} aberto={!!editar} fechar={() => setEditar(null)} />
      <div className="mb-3 flex items-center justify-between gap-3 px-1"><p className="max-w-[58ch] text-sm text-muted-foreground">Poucos números, medidos todo mês. Diga sempre de onde cada um veio.</p><Button className="h-11 shrink-0" onClick={() => setEditar("novo")}><Plus aria-hidden /> Novo número</Button></div>
      {p.numeros.length ? <div className="grid items-start gap-4 lg:grid-cols-2">{p.numeros.map((n) => <CartaoNumero key={n.id} n={n} projeto={p.id} aoEditar={() => setEditar(n)} />)}</div>
        : <p className="rounded-[18px] border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Nenhum número ainda. Comece pelo faturamento do mês.</p>}
    </div>
  );
}

// ------------------------------------------------------------------ Cadastro: quem é, o combinado, a área do cliente e os documentos
export function Cadastro({ p }: P) {
  const { perfil } = useAuth();
  const s = useGravar((c: object) => mudar("carteira_projetos", p.id, c));
  const campo = (k: string, rotulo: string, valor: string | null, max = 300, ajuda?: string, exemplo?: string) => <CampoTexto rotulo={rotulo} ajuda={ajuda} exemplo={exemplo} valor={valor} max={max} aoSalvar={(v) => { if (/link|url/.test(k) && v && !/^https:\/\//.test(v)) { toast.error("O link precisa começar com https://"); return; } if (k === "empresa" && v.length < 2) { toast.error("O nome não pode ficar vazio."); return; } s.mutate({ [k]: v || null }); }} />;
  const escolha = (k: string, rotulo: string, valor: string | null, op: Record<string, string>, vazio?: string) => <div className="space-y-1.5"><Label htmlFor={`p-${k}`}>{rotulo}</Label><select id={`p-${k}`} className={CAMPO} value={valor ?? ""} onChange={(e) => s.mutate({ [k]: e.target.value || null }, { onSuccess: () => toast.success("Salvo.") })}>{vazio && <option value="">{vazio}</option>}{Object.entries(op).map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></div>;
  const dia = (k: "inicio" | "fim_previsto", rotulo: string) => <div className="space-y-1.5"><Label htmlFor={`p-${k}`}>{rotulo}</Label><Input id={`p-${k}`} type="date" className="h-11" defaultValue={p[k] ?? ""} onBlur={(e) => e.target.value !== (p[k] ?? "") && s.mutate({ [k]: e.target.value || null })} /></div>;
  return (
    <div className="grid items-start gap-7 lg:grid-cols-2">
      <div className="space-y-7">
        <Secao titulo="O combinado"><div className={cn(CARTAO, "grid gap-4 p-5 sm:grid-cols-2")}>{escolha("tipo", "O que foi contratado", p.tipo, TIPO_PROJETO)}{escolha("situacao", "Situação", p.situacao, SITUACAO_PROJETO)}{escolha("cadencia", "Reuniões", p.cadencia, CADENCIA, "Ainda não combinado")}{escolha("formato", "Contrato", p.formato, FORMATO, "Não informado")}{dia("inicio", "Início")}{dia("fim_previsto", "Contrato até")}
          {p.situacao !== "ativo" && <div className="sm:col-span-2">{campo("situacao_motivo", "Por que está assim", p.situacao_motivo, 500)}</div>}</div></Secao>
        <Pessoas p={p} />
        <Secao titulo="A empresa"><div className="space-y-2.5">{campo("empresa", "Nome", p.empresa, 160)}{campo("objetivo", "O que o cliente quer", p.objetivo, 2000, "Ele lê quando o plano for liberado")}{campo("segmento", "Segmento", p.segmento, 160)}{campo("cidade", "Cidade", p.cidade, 120)}{campo("site", "Site", p.site)}{campo("logo_url", "Endereço da logo", p.logo_url, 500, undefined, "https://")}
          {campo("contexto", "Contexto", p.contexto, 20000, "Só a Wise lê. É o que o Claude recebe para montar o plano", "O que a venda contou, a história, quem decide, o que já foi tentado")}</div></Secao>
      </div>
      <div className="space-y-7">
        <AreaDoCliente p={p} />
        <Secao titulo="Links do dia a dia"><div className="space-y-2.5">{campo("link_reuniao", "Link fixo da reunião", p.link_reuniao, 300, undefined, "https://")}{campo("pasta_url", "Pasta no Google Drive", p.pasta_url, 500, "Só a Wise vê", "https://")}{p.pasta_url && <Button asChild variant="outline" className="h-11 w-full"><a href={p.pasta_url} target="_blank" rel="noreferrer">Abrir a pasta<span className="sr-only"> (abre em outra aba)</span></a></Button>}</div></Secao>
        <Registros p={p} tipo="documento" titulo="Documentos" itens={p.registros.filter((r) => r.tipo === "documento")} />
        <Registros p={p} tipo="problema" titulo="Problemas encontrados" detalhe="O que apareceu e ainda não tem etapa." itens={p.registros.filter((r) => r.tipo === "problema")} />
        <Registros p={p} tipo="nota" titulo="Anotações" detalhe="Só a Wise lê. Nunca guarde senha aqui." itens={p.registros.filter((r) => r.tipo === "nota")} />
        {(p.consultor?.id === perfil?.id || perfil?.is_diretor) && <Passar p={p} />}
      </div>
    </div>
  );
}
function Pessoas({ p }: P) {
  const s = useGravar((pessoas: Contato[]) => mudar("carteira_projetos", p.id, { pessoas }));
  const mexer = (i: number, c: Partial<Contato>) => s.mutate(p.pessoas.map((x, k) => (k === i ? { ...x, ...c } : x)));
  const linha = "text-[0.9375rem]";
  return (
    <Secao titulo="Pessoas" detalhe="A primeira é com quem você fala." acao={<Button variant="ghost" className="h-11" disabled={s.isPending} onClick={() => s.mutate([...p.pessoas, { nome: "Nova pessoa", cargo: null, telefone: null, email: null }])}><Plus aria-hidden /> Incluir</Button>}>
      {p.pessoas.length ? <ul className={LISTA}>{p.pessoas.map((x, i) => (
        <li key={`${i}${p.pessoas.length}`} className="grid gap-x-4 gap-y-2 px-4 py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
          <span className="min-w-0 space-y-2"><TextoNoLugar discreto editar valor={x.nome} rotulo="Nome" max={120} className={cn(linha, "font-medium")} aoSalvar={(v) => mexer(i, { nome: v })} /><TextoNoLugar discreto editar valor={x.cargo ?? ""} rotulo="Cargo" max={120} className="text-sm text-muted-foreground" aoSalvar={(v) => mexer(i, { cargo: v || null })} /></span>
          <span className="min-w-0 space-y-2"><TextoNoLugar discreto editar valor={x.telefone ?? ""} rotulo="WhatsApp" max={30} className="text-sm tabular-nums" aoSalvar={(v) => mexer(i, { telefone: v || null })} /><TextoNoLugar discreto editar valor={x.email ?? ""} rotulo="E-mail" max={160} className="text-sm" aoSalvar={(v) => mexer(i, { email: v || null })} /></span>
          <span className="flex">{i > 0 && <Button variant="ghost" className="h-11" onClick={() => s.mutate([x, ...p.pessoas.filter((_, k) => k !== i)])}>Pôr em primeiro</Button>}<Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`Tirar ${x.nome}`} onClick={() => { if (window.confirm(`Tirar ${x.nome}?`)) s.mutate(p.pessoas.filter((_, k) => k !== i)); }}><Trash2 aria-hidden /></Button></span>
        </li>))}</ul> : <p className="rounded-[18px] border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">Ninguém cadastrado ainda.</p>}
    </Secao>
  );
}
function AreaDoCliente({ p }: P) {
  const { isParcerias } = useAuth();
  const abrir = useGravar(() => chamar("carteira_abrir_area", { p_projeto: p.id, p_parceiro: null }), () => toast.success("Área aberta. Falta criar a conta de quem vai usar."));
  return (
    <Secao titulo="A área do cliente no portal"><div className={cn(CARTAO, "p-5")}>
      <p className="text-[0.9375rem] leading-relaxed">{!p.parceiro_id ? "Este cliente ainda não tem área. Abrindo, ele passa a ver as tarefas dele, a próxima reunião e o que você liberar." : p.tem_acesso ? "A área está aberta e alguém da empresa já tem conta." : "A área está aberta, mas ninguém da empresa tem conta ainda."}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Ele nunca vê o método, as aulas, os alertas nem as suas anotações.{!p.parceiro_id && " Se a empresa já está no portal com este nome, a área abre nela."}</p>
      {!p.parceiro_id ? <Button className="mt-4 h-11" disabled={abrir.isPending} onClick={() => abrir.mutate()}>Abrir a área do cliente</Button> : isParcerias && <Button asChild variant="outline" className="mt-4 h-11"><Link to="/app/usuarios">{p.tem_acesso ? "Ver como o cliente, em Usuários" : "Criar a conta, em Usuários"}</Link></Button>}
    </div></Secao>
  );
}
function Passar({ p }: P) {
  const l = useConsultores();
  const [quem, setQuem] = useState(p.consultor?.id ?? ""); const [apoio, setApoio] = useState(p.apoios.map((a) => a.id!));
  const passar = useGravar(() => chamar("carteira_passar", { p_projeto: p.id, p_consultor: quem, p_apoio: apoio }), () => toast.success("Salvo."));
  const todos = l.data ?? [];
  if (todos.length < 2) return null;
  const mudou = quem !== p.consultor?.id || apoio.slice().sort().join() !== p.apoios.map((a) => a.id!).sort().join();
  return (
    <Secao titulo="Quem cuida"><div className={cn(CARTAO, "grid gap-4 p-5")}>
      <div className="space-y-1.5"><Label htmlFor="quem-cuida">Consultor</Label><select id="quem-cuida" className={CAMPO} value={quem} onChange={(e) => setQuem(e.target.value)}>{todos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
      <fieldset><legend className="text-sm font-medium">Também acompanha</legend>{todos.filter((c) => c.id !== quem).map((c) => <label key={c.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-[hsl(var(--primary))]" checked={apoio.includes(c.id!)} onChange={(e) => setApoio(e.target.checked ? [...apoio, c.id!] : apoio.filter((a) => a !== c.id))} />{c.nome}</label>)}</fieldset>
      {mudou && <Button className="h-11" disabled={passar.isPending} onClick={() => passar.mutate()}>Salvar quem cuida</Button>}
    </div></Secao>
  );
}
