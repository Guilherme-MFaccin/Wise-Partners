import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, CirclePlay, ExternalLink, Loader2, MessageCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Segmentado } from "@/components/comum/Visoes";
import { useMinhaGravacao, useMinhaIntegral, type MinhaConsultoria as M, type MinhaTarefa, type Previa } from "@/components/carteira/cliente";
import { CartaoNumero } from "@/components/carteira/Numero";
import { urlCapa } from "@/components/hub/formacao/dados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { Folha } from "@/components/kit/Folha";
import { LinhaDoTempo } from "@/components/kit/LinhaDoTempo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { linkAgenda, nomeDaReuniao, quandoCurto, quandoLongo } from "@/lib/carteira";
import { data, diaCurto } from "@/lib/formato";
import { numeroWhatsApp } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

// Minha consultoria (31/12/2026, migrações 115 e 116): a consultoria integral do lado do cliente. Pergunta: "Em que ponto estamos e o que vem na
// próxima reunião?". Primeiro a reunião, com o assunto e uma aula do Wise Hub para ver antes; depois o que fazer e o passo a passo. O banco só entrega o que o consultor liberou: nada do método, das aulas nem das anotações dele chega aqui.
const CARTAO = "sombra-cartao rounded-[22px] border border-border bg-card";
const LISTA = "overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border";
type Parte = "fazer" | "plano" | "reunioes" | "numeros";

export default function MinhaConsultoria() {
  const q = useMinhaIntegral();
  const [params, setParams] = useSearchParams();
  const d = q.data;
  const partes: { id: Parte; rotulo: string }[] = d ? [{ id: "fazer", rotulo: "Agora" }, ...(d.plano?.length || d.diagnostico ? [{ id: "plano" as const, rotulo: "Etapas" }] : []), ...(d.administra ? [{ id: "reunioes" as const, rotulo: "Reuniões" }] : []), ...(d.numeros.length ? [{ id: "numeros" as const, rotulo: "Números" }] : [])] : [];
  const parte = partes.find((x) => x.id === params.get("ver"))?.id ?? "fazer";
  return (
    <div className="pb-16 lg:pb-0">
      <Cabecalho titulo="Minha consultoria" descricao="Em que ponto estamos e o que vem na próxima reunião?" />
      {q.isLoading ? <EsqueletoTela blocos={["h-40", "h-72"]} rotulo="Carregando a sua consultoria" /> : q.error ? <ErroCarga erro={q.error} aoTentar={() => void q.refetch()} />
        : !d ? <Vazio titulo="Nenhuma consultoria em andamento">Quando a sua empresa começar uma consultoria com a Wise Makers, tudo aparece aqui.</Vazio> : <>
          {d.situacao !== "ativo" && <p className="mb-5 rounded-[14px] bg-muted p-4 text-[0.9375rem]">{d.situacao === "pausado" ? "A sua consultoria está pausada. O histórico continua aqui." : "A sua consultoria terminou. O histórico continua aqui."}</p>}
          {partes.length > 1 && <Segmentado<Parte> rotulo="Partes da consultoria" opcoes={partes} valor={parte} onChange={(v) => setParams(v === "fazer" ? {} : { ver: v }, { replace: true })} className="mb-6 sm:inline-flex sm:[&>button]:min-w-28 [&>button]:min-h-10 [&>button]:px-1.5 sm:[&>button]:px-3" />}
          {parte === "fazer" ? <Fazer d={d} /> : parte === "plano" ? <Plano d={d} /> : parte === "reunioes" ? <Reunioes d={d} /> : <Numeros d={d} />}
        </>}
    </div>
  );
}

function Fazer({ d }: { d: M }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const abertas = d.tarefas.filter((t) => t.status !== "feito"), feitas = d.tarefas.filter((t) => t.status === "feito");
  const suas = abertas.filter((t) => !t.juntos), juntos = abertas.filter((t) => t.juntos);
  const c = d.consultor;
  const zap = numeroWhatsApp(c?.telefone);
  return (
    <div className="space-y-7">
      {d.situacao === "ativo" && <Proxima d={d} />}
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-7">
          <Bloco titulo="Com a sua empresa" detalhe={suas.length ? undefined : "Tudo em dia. Nada esperando por vocês."}>
            {suas.length > 0 && <ul className={LISTA}>{suas.map((t) => <Linha key={t.id} t={t} aoAbrir={() => setAberta(t.id)} />)}</ul>}
          </Bloco>
          {juntos.length > 0 && <Bloco titulo="Vamos fazer juntos"><ul className={LISTA}>{juntos.map((t) => <Linha key={t.id} t={t} aoAbrir={() => setAberta(t.id)} />)}</ul></Bloco>}
          {d.situacao === "ativo" && <Pedir d={d} />}
          {feitas.length > 0 && <details className="group"><summary className="flex min-h-11 cursor-pointer items-center px-1 text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Já feito ({feitas.length})</summary><ul className={cn(LISTA, "mt-2")}>{feitas.map((t) => <Linha key={t.id} t={t} aoAbrir={() => setAberta(t.id)} />)}</ul></details>}
        </div>
        <div className="space-y-7">
          {!!d.plano?.length && <OndeEstamos plano={d.plano} />}
          {c && <section aria-label="Seu consultor" className={cn(CARTAO, "flex flex-wrap items-center justify-between gap-3 p-5")}><div><p className="text-sm text-muted-foreground">Seu consultor</p><p className="text-base font-semibold">{c.nome}</p></div>
            {zap && <Button asChild variant="outline" className="h-11"><a href={`https://wa.me/${zap}?text=${encodeURIComponent(`Olá, ${c.nome.split(" ")[0]}! Sou da ${d.empresa}.`)}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Falar</a></Button>}</section>}
          {d.documentos.length > 0 && <Bloco titulo="Documentos"><ul className={LISTA}>{d.documentos.map((x2) => <li key={x2.id}><a href={x2.url && /^https:\/\//.test(x2.url) ? x2.url : undefined} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-[0.9375rem] font-medium hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">{x2.texto}<ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-label="abre em outra aba" /></a></li>)}</ul></Bloco>}
        </div>
      </div>
      <Tarefa t={d.tarefas.find((t) => t.id === aberta) ?? null} fechar={() => setAberta(null)} />
    </div>
  );
}
// A próxima reunião: quando, de que assunto trata, a pauta, o que levar pronto e a aula para ver antes
function Proxima({ d }: { d: M }) {
  const x = d.proxima;
  const linkSala = x?.local && /^https:\/\//.test(x.local) ? x.local : null;
  if (!x) return <section aria-label="Próxima reunião" className={cn(CARTAO, "p-5 sm:p-7")}><p className="text-[0.9375rem] font-medium text-muted-foreground">Próxima reunião</p><h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em]">Ainda sem data</h2><p className="mt-1.5 text-[0.9375rem] text-muted-foreground">O seu consultor vai combinar com você. Quando ele marcar, o assunto e a pauta aparecem aqui.</p></section>;
  const [primeiro, ...outros] = x.titulo ? [x.titulo, ...x.assuntos.filter((a) => a !== x.titulo)] : x.assuntos;
  return (
    <section aria-label="Próxima reunião" className={cn(CARTAO, "grid overflow-hidden", x.previa && "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]")}>
      <div className="min-w-0 p-5 sm:p-7">
        <p className="text-[0.9375rem] font-medium text-muted-foreground">Próxima reunião: {quandoLongo(x.quando)}</p>
        <h2 className="mt-1.5 max-w-[26ch] text-balance break-words text-2xl font-semibold leading-tight tracking-[-0.02em] sm:text-[1.75rem]">{primeiro ?? nomeDaReuniao({ tipo: x.tipo as "sessao", titulo: null })}</h2>
        {outros.length > 0 && <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">E também: {outros.map((o, i2) => (i2 ? `, ${o.charAt(0).toLowerCase()}${o.slice(1)}` : `${o.charAt(0).toLowerCase()}${o.slice(1)}`)).join("")}.</p>}
        {x.local && !linkSala && <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{x.local}</p>}
        {x.pauta.length > 0 ? <><h3 className="mt-5 text-[0.9375rem] font-semibold">O que vamos ver</h3><ol className="mt-2 space-y-1.5">{x.pauta.map((i, n) => <li key={i} className="flex gap-3 text-[0.9375rem] leading-relaxed"><span className="w-4 shrink-0 text-right font-semibold tabular-nums text-muted-foreground" aria-hidden>{n + 1}</span><span className="min-w-0">{i}</span></li>)}</ol></>
          : <p className="mt-4 text-[0.9375rem] text-muted-foreground">A pauta detalhada chega antes da reunião.</p>}
        {x.levar > 0 && <p className="mt-5 text-[0.9375rem]">Até lá, a sua empresa tem <strong className="font-semibold">{x.levar} {x.levar === 1 ? "tarefa" : "tarefas"}</strong> para fazer.</p>}
        <div className="mt-5 flex flex-wrap gap-2">{linkSala && <Button asChild className="h-11"><a href={linkSala} target="_blank" rel="noreferrer">Entrar na reunião</a></Button>}<Button asChild variant="outline" className="h-11"><a href={linkAgenda(d.empresa, { ...x, tipo: x.tipo as "sessao" })} target="_blank" rel="noreferrer">Pôr na agenda<span className="sr-only"> (abre o Google Agenda)</span></a></Button></div>
      </div>
      {x.previa && <VerAntes p={x.previa} />}
    </section>
  );
}
const PARA_AULA = (p: Previa) => `/parceiro/formacao/${p.slug}`;
function VerAntes({ p }: { p: Previa }) {
  const capa = urlCapa({ capa_caminho: p.capa, capa_url: p.capa_url });
  return (
    <Link to={PARA_AULA(p)} className="group flex flex-col border-t border-border bg-muted/50 p-5 transition-colors duration-100 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:p-7 lg:border-l lg:border-t-0">
      <h3 className="text-[0.9375rem] font-semibold">Uma prévia do assunto</h3>
      <p className="mt-0.5 text-sm text-muted-foreground">Uma aula do Wise Hub para você já chegar sabendo.</p>
      <span className="relative mt-4 grid aspect-video place-items-center overflow-hidden rounded-[14px] bg-foreground/10">
        {capa && <img src={capa} alt="" decoding="async" className="absolute inset-0 size-full object-cover" />}
        <span className="relative grid size-14 place-items-center rounded-full bg-black/55 text-puro transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"><CirclePlay className="size-8" strokeWidth={1.75} aria-hidden /></span>
      </span>
      <span className="mt-3 text-base font-semibold leading-snug">{p.titulo}</span>
      <span className="mt-0.5 text-sm text-muted-foreground">Assistir à aula{p.minutos ? `, ${p.minutos} minutos` : ""}</span>
    </Link>
  );
}
// O passo a passo em poucas linhas: a última etapa concluída, as de agora e a próxima. O caminho inteiro fica em Etapas
function OndeEstamos({ plano }: { plano: NonNullable<M["plano"]> }) {
  const feitas = plano.filter((s) => s.situacao === "feito"), curto = [...feitas.slice(-1), ...plano.filter((s) => s.situacao === "agora"), ...plano.filter((s) => s.situacao === "depois").slice(0, 1)];
  return (
    <Bloco titulo="Em que ponto estamos" detalhe={`${feitas.length} de ${plano.length} etapas concluídas`}>
      <div className={cn(CARTAO, "p-5")}><LinhaDoTempo rotulo="Etapas de agora" passos={passos(curto)} />
        <Link to="/parceiro/consultoria?ver=plano" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Ver todas as etapas <ArrowRight className="size-4" aria-hidden /></Link></div>
    </Bloco>
  );
}
const passos = (l: NonNullable<M["plano"]>) => l.map((s) => ({ chave: s.id, titulo: s.titulo, estado: s.situacao === "agora" ? "atual" as const : s.situacao, quando: s.situacao === "feito" ? (s.concluido_em ? data(s.concluido_em) : "Concluída") : s.situacao === "agora" ? (s.fim ? `Até ${data(s.fim)}` : "Agora") : s.inicio ? `A partir de ${data(s.inicio)}` : undefined }));
// O cliente também monta a pauta: o assunto chega ao consultor no mesmo dia
function Pedir({ d }: { d: M }) {
  const [texto, setTexto] = useState("");
  const pedir = useMinhaGravacao<string>("meu_assunto_da_consultoria", (t) => ({ p_texto: t }), () => { setTexto(""); toast.success("Enviado. O seu consultor já vê."); });
  const tirar = useMinhaGravacao<string>("meu_assunto_apagar", (id) => ({ p_id: id }));
  return (
    <Bloco titulo="Quer falar de algo na próxima?" detalhe="Escreva o assunto e ele chega ao seu consultor.">
      <form onSubmit={(e) => { e.preventDefault(); if (texto.trim().length >= 3) pedir.mutate(texto.trim()); }} className="flex gap-2">
        <Label htmlFor="assunto" className="sr-only">O assunto</Label><Input id="assunto" value={texto} maxLength={500} onChange={(e) => setTexto(e.target.value)} placeholder="Uma dúvida ou um assunto" enterKeyHint="send" className="h-12 min-w-0 flex-1 bg-card text-base" />
        <Button type="submit" className="h-12 px-5" disabled={pedir.isPending || texto.trim().length < 3}>Enviar</Button></form>
      {d.pedidos.length > 0 && <ul aria-label="Assuntos enviados" className={cn(LISTA, "mt-3")}>{d.pedidos.map((x) => <li key={x.id} className="flex items-center gap-2 py-1.5 pl-4 pr-1.5"><span className="min-w-0 flex-1 break-words text-[0.9375rem]">{x.texto}</span>{(x.meu || d.administra) && <Button variant="ghost" size="icon" className="size-11 shrink-0 rounded-full" disabled={tirar.isPending} aria-label={`Tirar o assunto: ${x.texto}`} onClick={() => tirar.mutate(x.id)}><X aria-hidden /></Button>}</li>)}</ul>}
    </Bloco>
  );
}
const Bloco = ({ titulo, detalhe, children }: { titulo: string; detalhe?: string; children: React.ReactNode }) => <section aria-label={titulo}><h2 className="px-1 text-lg font-semibold tracking-[-0.012em]">{titulo}</h2>{detalhe && <p className="px-1 text-[0.9375rem] text-muted-foreground">{detalhe}</p>}<div className="mt-3">{children}</div></section>;
const useStatus = (depois?: () => void) => useMinhaGravacao<{ id: string; status: MinhaTarefa["status"]; recado?: string }>("minha_tarefa_da_consultoria", (a) => ({ p_tarefa: a.id, p_status: a.status, p_recado: a.recado ?? null }), depois);

function Linha({ t, aoAbrir }: { t: MinhaTarefa; aoAbrir: () => void }) {
  const mudar = useStatus();
  const feito = t.status === "feito";
  return (
    <li className="flex items-stretch">
      {!t.juntos && <button type="button" disabled={mudar.isPending} aria-pressed={feito} aria-label={`${feito ? "Reabrir" : "Marcar como feita"}: ${t.titulo}`} onClick={() => mudar.mutate({ id: t.id, status: feito ? "a_fazer" : "feito" }, { onSuccess: () => { if (!feito) toast.success("Feito. O seu consultor já vê."); } })} className="grid w-14 shrink-0 place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className={cn("grid size-7 place-items-center rounded-full border-2 transition-colors", feito ? "border-primary bg-primary text-primary-foreground" : "border-foreground/30")}>{mudar.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : feito && <Check className="size-4" strokeWidth={3} aria-hidden />}</span></button>}
      <button type="button" onClick={aoAbrir} className={cn("min-h-[4.25rem] min-w-0 flex-1 py-3 pr-4 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", t.juntos && "pl-4")}>
        <span className={cn("block break-words text-base font-medium leading-snug", feito && "text-muted-foreground line-through")}>{t.titulo}</span>
        <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">{t.prazo && <span className={cn("tabular-nums", t.atrasada && "font-semibold text-red-300")}>{t.atrasada ? "Venceu " : "Até "}{diaCurto(t.prazo)}</span>}{t.responsavel && <span>{t.responsavel}</span>}{t.status === "fazendo" && <span>Em andamento</span>}</span>
      </button>
    </li>
  );
}
function Tarefa({ t, fechar }: { t: MinhaTarefa | null; fechar: () => void }) {
  return <Dialog open={!!t} onOpenChange={(a) => !a && fechar()}>{t && <Folha><Detalhe key={t.id} t={t} fechar={fechar} /></Folha>}</Dialog>;
}
function Detalhe({ t, fechar }: { t: MinhaTarefa; fechar: () => void }) {
  const [recado, setRecado] = useState(t.recado ?? "");
  const mudar = useStatus(fechar);
  const manda = (status: MinhaTarefa["status"]) => mudar.mutate({ id: t.id, status, recado }, { onSuccess: () => toast.success(status === "feito" && t.status !== "feito" ? "Feito. O seu consultor já vê." : "Salvo. O seu consultor já vê.") });
  return (
    <div className="grid gap-4">
      <DialogHeader className="pr-8 text-left"><DialogTitle className="text-balance text-xl leading-snug">{t.titulo}</DialogTitle><DialogDescription>{[t.prazo && `Até ${data(t.prazo)}`, t.responsavel && `com ${t.responsavel}`].filter(Boolean).join(", ") || (t.juntos ? "Vocês fazem com o consultor." : "Sem prazo marcado.")}</DialogDescription></DialogHeader>
      {t.texto && <p className="whitespace-pre-line text-base leading-relaxed">{t.texto}</p>}
      {t.entregavel && <p className="rounded-[14px] bg-muted p-3.5 text-[0.9375rem]">No fim, vocês têm: <strong className="font-semibold">{t.entregavel}</strong></p>}
      {t.link && /^https:\/\//.test(t.link) && <Button asChild variant="outline" className="h-11"><a href={t.link} target="_blank" rel="noreferrer">Abrir o material<span className="sr-only"> (abre em outra aba)</span></a></Button>}
      {!t.juntos && <>
        <div className="space-y-1.5"><Label htmlFor="recado-t">Recado para o consultor (opcional)</Label><Textarea id="recado-t" rows={3} maxLength={2000} value={recado} onChange={(e) => setRecado(e.target.value)} placeholder="Uma dúvida, o que faltou ou onde está o arquivo" /></div>
        <div className="flex flex-col gap-2 sm:flex-row-reverse">{t.status === "feito" ? <Button variant="outline" className="h-12" disabled={mudar.isPending} onClick={() => manda("a_fazer")}>Reabrir</Button> : <Button className="h-12 px-8" disabled={mudar.isPending} onClick={() => manda("feito")}>Marcar como feita</Button>}
          {(t.status !== "fazendo" && t.status !== "feito") && <Button variant="outline" className="h-12" disabled={mudar.isPending} onClick={() => manda("fazendo")}>Já comecei</Button>}
          {recado.trim() !== (t.recado ?? "") && <Button variant="ghost" className="h-12" disabled={mudar.isPending} onClick={() => manda(t.status)}>Só mandar o recado</Button>}</div></>}
    </div>
  );
}

function Plano({ d }: { d: M }) {
  const g = d.diagnostico;
  const aulas = [...new Map((d.plano ?? []).filter((s) => s.situacao !== "feito" && s.previa).map((s) => [s.previa!.id, s.previa!])).values()];
  return (
    <div className="grid items-start gap-7 lg:grid-cols-2">
      {!!d.plano?.length && <div className="space-y-7"><Bloco titulo="O passo a passo do trabalho" detalhe={`${d.plano.filter((x) => x.situacao === "feito").length} de ${d.plano.length} etapas concluídas`}><div className={cn(CARTAO, "p-5 sm:p-6")}><LinhaDoTempo rotulo="Etapas da consultoria" passos={passos(d.plano)} /></div></Bloco>
        {aulas.length > 0 && <Bloco titulo="Para ir na frente" detalhe="Aulas do Wise Hub sobre as etapas de agora e as próximas."><ul className={LISTA}>{aulas.map((x) => <li key={x.id}><Link to={PARA_AULA(x)} className="flex min-h-[4rem] items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><CirclePlay className="size-6 shrink-0 text-menta-400" aria-hidden /><span className="min-w-0 flex-1"><span className="block text-[0.9375rem] font-medium leading-snug">{x.titulo}</span>{x.minutos && <span className="block text-sm text-muted-foreground">{x.minutos} minutos</span>}</span></Link></li>)}</ul></Bloco>}</div>}
      {g && <div className="space-y-7">
        {d.objetivo && <Bloco titulo="Aonde queremos chegar"><p className="px-1 text-base leading-relaxed">{d.objetivo}</p></Bloco>}
        {g.resumo && <Bloco titulo="O que encontramos"><p className={cn(CARTAO, "whitespace-pre-line p-5 text-[0.9375rem] leading-relaxed")}>{g.resumo}</p></Bloco>}
        {g.decisoes.length > 0 && <Bloco titulo="As decisões mais importantes"><ol className={LISTA}>{g.decisoes.map((x, i) => <li key={x} className="flex gap-3 px-4 py-3.5 text-[0.9375rem] leading-relaxed"><span className="font-display text-xl font-bold tabular-nums" aria-hidden>{i + 1}</span><span className="min-w-0 pt-0.5">{x}</span></li>)}</ol></Bloco>}
        {g.pilares.length > 0 && <Bloco titulo="Como a área comercial está" detalhe={`De 0, não existe, a 3, funciona. Avaliação de ${data(g.data)}.`}><ul className={LISTA}>{g.pilares.map((x) => <li key={x.nome} className="px-4 py-3.5"><div className="flex items-center justify-between gap-3"><span className="text-[0.9375rem] font-medium">{x.nome}</span><Nota nota={x.nota} antes={x.antes} /></div>{x.sintoma && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{x.sintoma}</p>}</li>)}</ul></Bloco>}
      </div>}
    </div>
  );
}
function Nota({ nota, antes }: { nota: number | null; antes: number | null }) {
  if (nota === null) return <span className="text-sm text-muted-foreground">Ainda sem nota</span>;
  return <span role="img" aria-label={`Nota ${nota} de 3${antes !== null && antes !== nota ? `, era ${antes}` : ""}`} className="flex shrink-0 items-center gap-2.5">{antes !== null && antes !== nota && <span className="text-xs text-muted-foreground">era {antes}</span>}<span className="flex gap-1">{[1, 2, 3].map((i) => <span key={i} className={cn("h-2 w-6 rounded-full", i <= nota ? "bg-primary" : "bg-foreground/15")} />)}</span><span className="text-sm font-semibold tabular-nums">{nota}</span></span>;
}
function Reunioes({ d }: { d: M }) {
  return <div className="max-w-3xl space-y-7">
    {d.depois.length > 0 && <Bloco titulo="Já marcadas, depois da próxima"><ul className={LISTA}>{d.depois.map((r) => <li key={r.id} className="px-4 py-3.5"><span className="block text-[0.9375rem] font-medium first-letter:uppercase">{quandoLongo(r.quando)}</span><span className="block text-sm text-muted-foreground">{r.titulo ?? (r.assuntos.join(". ") || "Assunto a combinar")}</span></li>)}</ul></Bloco>}
    <Bloco titulo="O que já conversamos"><Feitas d={d} /></Bloco></div>;
}
function Feitas({ d }: { d: M }) {
  if (!d.reunioes.length) return <Vazio titulo="Nenhuma reunião registrada ainda">Depois de cada reunião, o resumo e as decisões ficam aqui.</Vazio>;
  return (
    <ul className="space-y-4">{d.reunioes.map((r) => (
      <li key={r.id} className={cn(CARTAO, "p-5 sm:p-6")}><p className="text-sm text-muted-foreground first-letter:uppercase">{quandoCurto(r.quando)}</p><h2 className="mt-0.5 text-lg font-semibold tracking-[-0.012em]">{nomeDaReuniao(r)}</h2>
        {r.resumo && <p className="mt-2 max-w-[68ch] whitespace-pre-line text-[0.9375rem] leading-relaxed">{r.resumo}</p>}
        {r.decisoes.length > 0 && <><h3 className="mt-4 text-[0.9375rem] font-semibold">O que decidimos</h3><ul className="mt-1.5 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed">{r.decisoes.map((x) => <li key={x}>{x}</li>)}</ul></>}</li>))}</ul>
  );
}
function Numeros({ d }: { d: M }) {
  const medir = useMinhaGravacao<{ id: string; mes: string; valor: number }>("minha_medicao_da_consultoria", (a) => ({ p_numero: a.id, p_mes: a.mes, p_valor: a.valor }));
  return (
    <>
      {d.numeros.some((n) => n.medir && n.cliente_preenche) && <p className="mb-4 flex flex-wrap items-center gap-2 px-1 text-[0.9375rem]"><Pilula tom="alerta">Falta o mês passado</Pilula> Toque em Atualizar o mês nos números que são com vocês.</p>}
      <div className="grid items-start gap-4 lg:grid-cols-2">{d.numeros.map((n) => <CartaoNumero key={n.id} n={n} podeMedir={n.cliente_preenche && d.administra} gravar={(mes, valor) => medir.mutateAsync({ id: n.id, mes, valor })} />)}</div>
    </>
  );
}
