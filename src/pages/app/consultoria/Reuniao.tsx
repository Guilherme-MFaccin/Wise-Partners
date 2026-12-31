import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CalendarPlus, Check, Loader2, MessageCircle, Pencil, Plus, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Segmentado } from "@/components/comum/Visoes";
import { chamar, mudar, QUEM, useGravar, usePrevia, useProjeto, type Projeto, type Reuniao as R } from "@/components/carteira/dados";
import { DialogoReuniao } from "@/components/carteira/dialogos";
import { contatoPrincipal } from "@/components/carteira/PartesDoCliente";
import { AulasDaTarefa, CAMPO, CampoTexto, CARTAO, DetalheTarefa, ListaTarefas, Secao, TelaDaCarteira } from "@/components/carteira/pecas";
import { TextoPronto } from "@/components/kit/TextoPronto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { lerReuniao, linhas, linkAgenda, nomeDaReuniao, pautaSugerida, quandoLongo, resumoParaMandar, textoDaReuniao, type TarefaNova } from "@/lib/carteira";
import { data } from "@/lib/formato";
import { numeroWhatsApp } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import { Topicos, Voltar } from "./Passo";

// Uma reunião da consultoria integral (31/12/2026, migração 115), em três tempos. Pergunta: "O que eu preciso para esta reunião render?".
// Antes: o preparo e a pauta. Durante: a pauta e o que fazer na sala, com as anotações. Depois: o registro, as tarefas e o resumo do cliente.
type Tempo = "antes" | "durante" | "depois";
type P = { p: Projeto; r: R };

export default function Reuniao() {
  const { id, reuniao } = useParams();
  const q = useProjeto(id);
  const [params, setParams] = useSearchParams();
  const [mudarDia, setMudarDia] = useState(false);
  const p = q.data, r = p?.reunioes.find((x) => x.id === reuniao);
  const passou = !!r && (r.situacao === "realizada" || Date.parse(r.quando) + r.minutos * 60_000 < Date.now());
  const agora = !!r && !passou && Date.parse(r.quando) - 15 * 60_000 < Date.now();
  const pedido = params.get("ver");
  const tempo: Tempo = pedido === "antes" || pedido === "durante" || pedido === "depois" ? pedido : passou ? "depois" : agora ? "durante" : "antes";
  const cancelar = useGravar((situacao: R["situacao"]) => mudar("carteira_reunioes", r!.id, { situacao }));
  const link = r?.local && /^https:\/\//.test(r.local) ? r.local : p?.link_reuniao;
  return (
    <div>
      <Voltar to={`/app/consultoria/clientes/${id}?ver=reunioes`} rotulo={p?.empresa ?? "Cliente"} />
      <TelaDaCarteira titulo={r ? nomeDaReuniao(r) : "Reunião"} consulta={q} blocos={["h-14", "h-96"]}
        descricao={r && p ? <><span className="inline-block first-letter:uppercase">{quandoLongo(r.quando)}</span>{r.situacao === "cancelada" ? ". Cancelada" : r.local && !/^https:\/\//.test(r.local) ? `. ${r.local}` : ""}</> : undefined}
        acoes={r && p && r.situacao !== "realizada" && <div className="flex flex-wrap gap-2">
          {r.situacao === "cancelada" ? <Button variant="outline" className="h-11" onClick={() => cancelar.mutate("marcada")}>Voltar a marcar</Button> : <>
            {link && <Button asChild className="h-11"><a href={link} target="_blank" rel="noreferrer"><Video aria-hidden /> Entrar<span className="sr-only"> na reunião (abre em outra aba)</span></a></Button>}
            <Button asChild variant="outline" className="h-11"><a href={linkAgenda(p.empresa, r)} target="_blank" rel="noreferrer"><CalendarPlus aria-hidden /> Pôr na agenda<span className="sr-only"> (abre o Google Agenda)</span></a></Button>
            <Button variant="outline" className="h-11" onClick={() => setMudarDia(true)}><Pencil aria-hidden /> Mudar</Button></>}
        </div>}>
        {!p || !r ? <Vazio titulo="Reunião não encontrada">Volte à página do cliente e escolha outra.</Vazio> : <>
          <DialogoReuniao projeto={p.id} cadencia={p.cadencia} reuniao={r} aberto={mudarDia} fechar={() => setMudarDia(false)} />
          <Segmentado<Tempo> rotulo="Momento da reunião" valor={tempo} onChange={(v) => setParams({ ver: v }, { replace: true })} opcoes={[{ id: "antes", rotulo: "Antes" }, { id: "durante", rotulo: "Durante" }, { id: "depois", rotulo: "Depois" }]} className="mb-6 sm:max-w-md [&>button]:min-h-10" />
          {tempo === "antes" ? <Antes p={p} r={r} aoCancelar={() => { if (window.confirm("Cancelar esta reunião? As tarefas dela passam para a próxima.")) cancelar.mutate("cancelada"); }} /> : tempo === "durante" ? <Durante p={p} r={r} /> : <Depois key={r.id} p={p} r={r} />}
        </>}
      </TelaDaCarteira>
    </div>
  );
}

function Pauta({ p, r }: P) {
  const salvar = useGravar((pauta: string[]) => mudar("carteira_reunioes", r.id, { pauta }));
  return (
    <Secao titulo="Pauta" detalhe="O cliente vê." acao={!r.pauta.length && <Button variant="outline" className="h-11" disabled={salvar.isPending} onClick={() => salvar.mutate(pautaSugerida(p.tarefas_lista, r.id, p.hoje))}>Montar a pauta</Button>}>
      <CampoTexto key={r.pauta.join("|")} rotulo="Um assunto por linha" valor={r.pauta.join("\n")} max={3000} exemplo="O que vamos resolver nesta reunião" aoSalvar={(v) => salvar.mutate(linhas(v))} />
    </Secao>
  );
}
// O lado do cliente (migração 116): o assunto sai das etapas ligadas a esta reunião, e a prévia é uma aula publicada do Wise Hub
function OClienteVe({ p, r }: P) {
  const q = usePrevia(r.id);
  const trocar = useGravar((v: string) => mudar("carteira_reunioes", r.id, { previa_id: v === "etapa" || v === "nenhuma" ? null : v, sem_previa: v === "nenhuma" }));
  const d = q.data;
  if (!p.parceiro_id) return <Secao titulo="O que o cliente vê"><p className={cn(CARTAO, "p-5 text-[0.9375rem] text-muted-foreground")}>Este cliente ainda não tem a área dele no portal. Abra em Cadastro, na página do cliente.</p></Secao>;
  return (
    <Secao titulo="O que o cliente vê" detalhe={d?.assuntos.length ? undefined : "Sem etapa ligada a esta reunião, ele vê só a pauta."}>
      <div className={cn(CARTAO, "grid gap-4 p-5")}>
        {!!d?.assuntos.length && <div><p className="text-sm text-muted-foreground">Assunto</p><p className="text-[0.9375rem] font-medium leading-snug">{d.assuntos.join(". ")}</p></div>}
        {d && <div><Label htmlFor="previa" className="text-sm font-normal text-muted-foreground">Aula do Wise Hub para ver antes</Label>
          <select id="previa" className={cn(CAMPO, "mt-1.5 w-full")} disabled={trocar.isPending} value={d.escolha === "escolhida" ? d.previa?.id ?? "etapa" : d.escolha} onChange={(e) => trocar.mutate(e.target.value)}>
            <option value="etapa">{d.escolha === "etapa" ? (d.previa ? `Pela etapa: ${d.previa.titulo}` : "Pela etapa: ainda não há aula deste assunto") : "Usar a da etapa"}</option>
            <option value="nenhuma">Não mandar aula</option>{d.opcoes.map((o) => <option key={o.id} value={o.id}>{o.titulo}</option>)}</select></div>}
        {q.error && <p className="text-sm text-muted-foreground">Não deu para ler o que o cliente vê. <button type="button" className="min-h-11 font-medium underline underline-offset-4" onClick={() => void q.refetch()}>Tentar de novo</button></p>}
      </div>
    </Secao>
  );
}
function Pedidos({ p, r }: P) {
  const l = p.registros.filter((x) => x.tipo === "pedido" && !x.resolvido_em);
  const resolver = useGravar(async ({ id, texto, por }: { id: string; texto: string; por: boolean }) => {
    if (por) await mudar("carteira_reunioes", r.id, { pauta: [...r.pauta, texto] });
    await mudar("carteira_registros", id, { resolvido_em: p.hoje, reuniao_id: r.id });
  });
  if (!l.length) return null;
  return (
    <Secao titulo="O cliente pediu para falar sobre"><ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">{l.map((x) => (
      <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"><span className="min-w-0 flex-1 basis-60"><span className="block break-words text-[0.9375rem] font-medium">{x.texto}</span>{x.autor && <span className="block text-sm text-muted-foreground">{x.autor}</span>}</span>
        <span className="flex gap-2"><Button variant="outline" className="h-11" disabled={resolver.isPending} onClick={() => resolver.mutate({ id: x.id, texto: x.texto, por: true })}>Pôr na pauta</Button><Button variant="ghost" className="h-11" disabled={resolver.isPending} onClick={() => resolver.mutate({ id: x.id, texto: x.texto, por: false })}>Já respondi</Button></span></li>))}</ul></Secao>
  );
}
function UltimaVez({ p, r }: P) {
  const u = p.reunioes.filter((x) => x.situacao === "realizada" && x.quando < r.quando).slice(-1)[0];
  if (!u) return null;
  return (
    <Secao titulo="Na última reunião"><div className={cn(CARTAO, "p-5")}><p className="text-sm text-muted-foreground">{data(u.quando)}</p>
      {u.resumo && <p className="mt-1.5 whitespace-pre-line text-[0.9375rem] leading-relaxed">{u.resumo}</p>}{u.decisoes.length > 0 && <Topicos itens={u.decisoes} />}
      {!u.resumo && !u.decisoes.length && <p className="mt-1.5 text-[0.9375rem]">Sem resumo registrado.</p>}</div></Secao>
  );
}
function Antes({ p, r, aoCancelar }: P & { aoCancelar: () => void }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const dela = p.tarefas_lista.filter((t) => t.reuniao_id === r.id && t.momento === "antes");
  const meu = dela.filter((t) => t.quem !== "cliente"), deles = [...new Set([...dela.filter((t) => t.quem === "cliente"), ...p.tarefas_lista.filter((t) => t.quem === "cliente" && t.status !== "feito" && t.atrasada)])];
  const aulas = [...new Set(p.tarefas_lista.filter((t) => t.reuniao_id === r.id).flatMap((t) => t.aulas))];
  const c = contatoPrincipal(p);
  const recado = [`Olá${c ? `, ${c.nome.split(" ")[0]}` : ""}! Confirmando a nossa reunião: ${quandoLongo(r.quando)}.`, r.pauta.length ? `O que vamos ver:\n${r.pauta.map((x) => `• ${x}`).join("\n")}` : "", deles.some((t) => t.status !== "feito") ? `Para render bem, traga pronto:\n${deles.filter((t) => t.status !== "feito").map((t) => `• ${t.titulo}`).join("\n")}` : ""].filter(Boolean).join("\n\n");
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="space-y-7">
        <Secao titulo="Seu preparo" detalhe={meu.length ? `${meu.filter((t) => t.status === "feito").length} de ${meu.length} feitas` : undefined}><ListaTarefas tarefas={meu} mostraQuem={false} aoAbrir={(t) => setAberta(t.id)} vazio="Nada para preparar. As tarefas aparecem aqui quando uma etapa do plano começa." /></Secao>
        <Secao titulo="O cliente traz"><ListaTarefas tarefas={deles} mostraQuem={false} aoAbrir={(t) => setAberta(t.id)} vazio="Nada pedido ao cliente para esta reunião." /></Secao>
        {r.situacao === "marcada" && <Pedidos p={p} r={r} />}
        <Pauta p={p} r={r} />
      </div>
      <div className="space-y-7">
        <Button asChild variant="outline" className="h-12 w-full"><a href={`https://wa.me/${numeroWhatsApp(c?.telefone) ?? ""}?text=${encodeURIComponent(recado)}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Confirmar no WhatsApp</a></Button>
        {r.situacao === "marcada" && <OClienteVe p={p} r={r} />}
        {aulas.length > 0 && <Secao titulo="Reveja antes" detalhe="Aulas do método, só para você."><AulasDaTarefa codigos={aulas} /></Secao>}
        <UltimaVez p={p} r={r} />
        {r.situacao === "marcada" && <Button variant="ghost" className="h-11 text-muted-foreground" onClick={aoCancelar}>Cancelar a reunião</Button>}
      </div>
      <DetalheTarefa t={p.tarefas_lista.find((t) => t.id === aberta) ?? null} fechar={() => setAberta(null)} />
    </div>
  );
}
function Durante({ p, r }: P) {
  const [aberta, setAberta] = useState<string | null>(null);
  const [notas, setNotas] = useState(r.anotacoes ?? "");
  const salvar = useGravar((anotacoes: string) => mudar("carteira_reunioes", r.id, { anotacoes: anotacoes || null }));
  const naSala = p.tarefas_lista.filter((t) => t.reuniao_id === r.id && t.momento === "reuniao");
  const decisoes = p.registros.filter((x) => x.tipo === "decisao").slice(0, 5);
  return (
    <div className="grid items-start gap-7 lg:grid-cols-2">
      <div className="space-y-7">
        <Pauta p={p} r={r} />
        <Secao titulo="Para fazer na reunião"><ListaTarefas tarefas={naSala} aoAbrir={(t) => setAberta(t.id)} vazio="Nenhuma tarefa do plano para esta reunião. Siga a pauta." /></Secao>
        {decisoes.length > 0 && <Secao titulo="Já decidido"><div className={cn(CARTAO, "px-5 pb-5 pt-3")}><Topicos itens={decisoes.map((d) => d.texto)} /></div></Secao>}
      </div>
      <Secao titulo="Anotações" detalhe={salvar.isPending ? "Salvando" : "Só a Wise lê. Salva quando você sai do campo."} className="lg:sticky lg:top-6">
        <Label htmlFor="notas" className="sr-only">Anotações</Label>
        <Textarea id="notas" rows={18} maxLength={60000} value={notas} onChange={(e) => setNotas(e.target.value)} onBlur={() => notas !== (r.anotacoes ?? "") && salvar.mutate(notas)} placeholder="O que foi dito, os números e quem ficou com o quê" className="min-h-[22rem] bg-card text-base leading-relaxed" />
      </Secao>
      <DetalheTarefa t={p.tarefas_lista.find((t) => t.id === aberta) ?? null} fechar={() => setAberta(null)} />
    </div>
  );
}

const VAZIA: TarefaNova = { titulo: "", quem: "cliente", responsavel: "", prazo: "", para_o_cliente: "" };
function Depois({ p, r }: P) {
  const feita = r.situacao === "realizada";
  const [editar, setEditar] = useState(!feita);
  if (!editar) return <Registrada p={p} r={r} aoCorrigir={() => setEditar(true)} />;
  return <Registrar p={p} r={r} aoFim={() => setEditar(false)} voltar={feita ? () => setEditar(false) : undefined} />;
}
function Registrar({ p, r, aoFim, voltar }: P & { aoFim: () => void; voltar?: () => void }) {
  const naSala = p.tarefas_lista.filter((t) => t.reuniao_id === r.id && t.momento === "reuniao" && t.status !== "feito");
  const [notas, setNotas] = useState(r.anotacoes ?? "");
  const [colado, setColado] = useState(""); const [erro, setErro] = useState(""); const [conferir, setConferir] = useState<string[]>([]);
  const [f, setF] = useState({ resumo: r.resumo ?? "", decisoes: r.decisoes.join("\n"), participantes: r.participantes ?? "", gravacao_url: r.gravacao_url ?? "", ficaram: [] as string[], tarefas: [] as TarefaNova[] });
  const gravar = useGravar(() => chamar("carteira_concluir_reuniao", { p_reuniao: r.id, p: { ...f, resumo: f.resumo.trim(), decisoes: linhas(f.decisoes), anotacoes: notas.trim() || null, tarefas: f.tarefas.filter((t) => t.titulo.trim().length > 1).map((t) => ({ ...t, prazo: t.prazo || null })) } }), () => { toast.success("Reunião registrada. Falta mandar o resumo ao cliente."); aoFim(); });
  function trazer() {
    const l = lerReuniao(colado);
    if (l.ok === false) { setErro(l.erro); return; }
    const v = l.valor;
    setErro(""); setConferir(v.conferir); setColado("");
    setF({ ...f, resumo: v.resumo || f.resumo, decisoes: v.decisoes.length ? v.decisoes.join("\n") : f.decisoes, participantes: v.participantes || f.participantes, ficaram: v.ficaram.filter((x) => naSala.some((t) => t.id === x)), tarefas: v.tarefas });
    toast.success("Pronto para conferir.");
  }
  const mexer = (i: number, c: Partial<TarefaNova>) => setF({ ...f, tarefas: f.tarefas.map((t, k) => (k === i ? { ...t, ...c } : t)) });
  const linkRuim = !!f.gravacao_url.trim() && !/^https:\/\/\S+$/.test(f.gravacao_url.trim());
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="space-y-5">
        <div className="space-y-1.5"><Label htmlFor="trans">Transcrição ou anotações</Label><Textarea id="trans" rows={7} maxLength={60000} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Cole aqui as anotações do Gemini ou do Read AI" className="max-h-72" /></div>
        <TextoPronto titulo="Peça ao Claude para organizar" texto={textoDaReuniao(p, r, p.tarefas_lista, notas)} falta={notas.trim() ? [] : ["a transcrição"]} rotulo="Copiar o texto" className="[&_pre]:max-h-56" />
        <div className={cn(CARTAO, "p-4 sm:p-5")}><Label htmlFor="volta" className="text-lg font-semibold tracking-[-0.012em]">Cole a resposta</Label>
          <Textarea id="volta" rows={4} spellCheck={false} className="mt-3 max-h-56 text-sm" value={colado} aria-invalid={!!erro || undefined} aria-describedby={erro ? "volta-erro" : undefined} onChange={(e) => { setColado(e.target.value); setErro(""); }} />
          {erro && <p id="volta-erro" role="alert" className="mt-3 rounded-[12px] bg-destructive/10 p-3 text-sm">{erro}</p>}
          <Button variant="outline" className="mt-3 h-11" disabled={!colado.trim()} onClick={trazer}>Preencher o registro</Button></div>
      </div>
      <form className={cn(CARTAO, "space-y-5 p-5 sm:p-6")} onSubmit={(e) => { e.preventDefault(); gravar.mutate(); }}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold tracking-[-0.018em]">O registro</h2>{voltar && <Button type="button" variant="ghost" className="h-11" onClick={voltar}>Voltar</Button>}</div>
        {conferir.length > 0 && <div className="rounded-[14px] bg-warning/10 p-4 text-sm" role="status"><p className="font-semibold">Confira antes de gravar</p><Topicos itens={conferir} /></div>}
        <div className="space-y-1.5"><Label htmlFor="rs">Resumo, o cliente lê</Label><Textarea id="rs" rows={5} maxLength={6000} value={f.resumo} onChange={(e) => setF({ ...f, resumo: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="ds">Decisões, uma por linha</Label><Textarea id="ds" rows={3} maxLength={3000} value={f.decisoes} onChange={(e) => setF({ ...f, decisoes: e.target.value })} /></div>
        {naSala.length > 0 && <fieldset><legend className="text-sm font-medium">O que ficou para a próxima?</legend><p className="text-sm text-muted-foreground">O que não for marcado entra como feito.</p>{naSala.map((t) => <label key={t.id} className="flex min-h-11 items-center gap-3 py-1 text-[0.9375rem]"><input type="checkbox" className="size-5 shrink-0 accent-[hsl(var(--primary))]" checked={f.ficaram.includes(t.id)} onChange={(e) => setF({ ...f, ficaram: e.target.checked ? [...f.ficaram, t.id] : f.ficaram.filter((x) => x !== t.id) })} />{t.titulo}</label>)}</fieldset>}
        <div><h3 className="text-sm font-medium">Tarefas novas</h3>
          <ul className="mt-2 space-y-3">{f.tarefas.map((t, i) => (
            <li key={i} className="grid gap-2.5 rounded-[14px] border border-border p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Input aria-label={`Tarefa ${i + 1}`} placeholder="O que fazer" maxLength={200} className="h-11 sm:col-span-4" value={t.titulo} onChange={(e) => mexer(i, { titulo: e.target.value })} />
              <select aria-label={`Quem faz a tarefa ${i + 1}`} className={CAMPO} value={t.quem} onChange={(e) => mexer(i, { quem: e.target.value as TarefaNova["quem"] })}>{Object.entries(QUEM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <Input aria-label={`Responsável pela tarefa ${i + 1}`} placeholder="Responsável" maxLength={120} className="h-11" value={t.responsavel} onChange={(e) => mexer(i, { responsavel: e.target.value })} />
              <Input aria-label={`Prazo da tarefa ${i + 1}`} type="date" className="h-11" value={t.prazo} onChange={(e) => mexer(i, { prazo: e.target.value })} />
              <Button type="button" variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`Tirar a tarefa ${i + 1}`} onClick={() => setF({ ...f, tarefas: f.tarefas.filter((_, k) => k !== i) })}><Trash2 aria-hidden /></Button>
            </li>))}</ul>
          <Button type="button" variant="outline" className="mt-3 h-11" onClick={() => setF({ ...f, tarefas: [...f.tarefas, { ...VAZIA }] })}><Plus aria-hidden /> Incluir tarefa</Button></div>
        <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="pt">Quem participou</Label><Input id="pt" maxLength={400} className="h-11" value={f.participantes} onChange={(e) => setF({ ...f, participantes: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="gv">Link da gravação, só a Wise vê</Label><Input id="gv" inputMode="url" placeholder="https://" className="h-11" aria-invalid={linkRuim || undefined} value={f.gravacao_url} onChange={(e) => setF({ ...f, gravacao_url: e.target.value })} /></div></div>
        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={gravar.isPending || !f.resumo.trim() || linkRuim}>{gravar.isPending && <Loader2 className="animate-spin" aria-hidden />}Gravar a reunião</Button>
        {!f.resumo.trim() && <p className="text-sm text-muted-foreground">Escreva o resumo para gravar.</p>}
      </form>
    </div>
  );
}
function Registrada({ p, r, aoCorrigir }: P & { aoCorrigir: () => void }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const saiu = p.tarefas_lista.filter((t) => t.reuniao_id === r.id && t.momento === "depois");
  const proxima = p.reunioes.find((x) => x.situacao === "marcada" && x.quando > r.quando && Date.parse(x.quando) > Date.now());
  const c = contatoPrincipal(p);
  const mandado = useGravar((quando: string | null) => mudar("carteira_reunioes", r.id, { resumo_enviado_em: quando }));
  const recado = resumoParaMandar(p.empresa, c?.nome ?? null, r, saiu, proxima?.quando ?? null, p.tem_acesso);
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="space-y-7">
        <section className={cn(CARTAO, "p-5 sm:p-6")}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold tracking-[-0.012em]">O que foi tratado</h2><Button variant="ghost" className="h-11" onClick={aoCorrigir}><Pencil aria-hidden /> Corrigir</Button></div>
          <p className="max-w-[68ch] whitespace-pre-line text-[0.9375rem] leading-relaxed">{r.resumo ?? "Sem resumo registrado."}</p>
          {r.decisoes.length > 0 && <><h3 className="mt-5 text-[0.9375rem] font-semibold">Decisões</h3><Topicos itens={r.decisoes} /></>}
          {r.participantes && <p className="mt-4 text-sm text-muted-foreground">Participaram: {r.participantes}</p>}
          {r.gravacao_url && <a href={r.gravacao_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline"><Video className="size-4" aria-hidden /> Ver a gravação</a>}
        </section>
        <Secao titulo="O que ficou combinado"><ListaTarefas tarefas={saiu} aoAbrir={(t) => setAberta(t.id)} vazio="Nenhuma tarefa saiu desta reunião." /></Secao>
      </div>
      <div className="space-y-5">
        <section className={cn(CARTAO, "p-5")}>
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-[-0.012em]">Resumo para o cliente {r.resumo_enviado_em && <Pilula tom="menta">Mandado em {data(r.resumo_enviado_em)}</Pilula>}</h2>
          <p className="mt-2 max-h-72 overflow-y-auto whitespace-pre-line rounded-[14px] bg-muted/60 p-3.5 text-sm leading-relaxed" tabIndex={0} aria-label="Texto do resumo">{recado}</p>
          <Button asChild className="mt-3 h-12 w-full"><a href={`https://wa.me/${numeroWhatsApp(c?.telefone) ?? ""}?text=${encodeURIComponent(recado)}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Abrir no WhatsApp</a></Button>
          <Button variant="ghost" className="mt-1 h-11 w-full" disabled={mandado.isPending} onClick={() => mandado.mutate(r.resumo_enviado_em ? null : new Date().toISOString())}>{r.resumo_enviado_em ? "Marcar como não mandado" : <><Check aria-hidden /> Já mandei</>}</Button>
        </section>
        {proxima ? <p className="px-1 text-sm text-muted-foreground">Próxima reunião: {quandoLongo(proxima.quando)}.</p> : <Button asChild variant="outline" className="h-12 w-full"><Link to={`/app/consultoria/clientes/${p.id}?ver=reunioes&marcar=1`}><CalendarPlus aria-hidden /> Marcar a próxima</Link></Button>}
      </div>
      <DetalheTarefa t={p.tarefas_lista.find((t) => t.id === aberta) ?? null} fechar={() => setAberta(null)} />
    </div>
  );
}
