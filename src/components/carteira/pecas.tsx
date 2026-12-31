import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, CirclePlay, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { Folha } from "@/components/kit/Folha";
import { TextoNoLugar } from "@/components/kit/NoLugar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { diaCurto } from "@/lib/formato";
import { minutosDaAula } from "@/lib/carteira";
import { cn } from "@/lib/utils";
import { apagar, criar, mudar, QUEM, SINAL, useGravar, useMetodo, usePodeCarteira, type ResumoCliente, type Tarefa } from "./dados";

export const CARTAO = "sombra-cartao rounded-[22px] border border-border bg-card";
/** O campo de escolha nativo, no tamanho dos outros campos: no celular abre a lista do próprio aparelho */
export const CAMPO = "h-11 w-full rounded-[10px] border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

/** A logo do portal, o endereço de uma imagem ou as iniciais */
export function LogoCliente({ c, tamanho = "md", className }: { c: { empresa?: string; logo?: string | null; logo_url?: string | null }; tamanho?: "sm" | "md" | "lg"; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (c.logo || !c.logo_url || falhou) return <AvatarEmpresa nome={c.empresa ?? ""} caminho={c.logo ?? null} tamanho={tamanho} className={className} />;
  const lado = { sm: "size-8 rounded-[8px]", md: "size-11 rounded-[10px]", lg: "size-14 rounded-[14px]" }[tamanho];
  return <img src={c.logo_url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} className={cn("shrink-0 border border-border bg-puro object-contain", lado, className)} />;
}
export const SinalDoCliente = ({ sinal }: { sinal: ResumoCliente["sinal"] }) => <Pilula tom={SINAL[sinal].tom}>{SINAL[sinal].rotulo}</Pilula>;

/** A moldura das telas da consultoria: título, sem permissão, carregando e erro */
export function TelaDaCarteira({ titulo, descricao, acoes, consulta, blocos, children }: {
  titulo: string; descricao?: ReactNode; acoes?: ReactNode; consulta?: { isLoading: boolean; error: unknown; refetch: () => unknown }; blocos?: string[]; children: ReactNode;
}) {
  const pode = usePodeCarteira();
  return (
    <div className="pb-16 lg:pb-0">
      <Cabecalho titulo={titulo} descricao={descricao} acoes={pode ? acoes : undefined} />
      {!pode ? <Vazio titulo="Sem permissão">Só os consultores da Wise e a Diretoria abrem esta área.</Vazio>
        : consulta?.isLoading ? <EsqueletoTela blocos={blocos} rotulo={`Carregando ${titulo.toLowerCase()}`} />
        : consulta?.error ? <ErroCarga erro={consulta.error} aoTentar={() => void consulta.refetch()} /> : children}
    </div>
  );
}
export function Secao({ titulo, detalhe, acao, children, className, id }: { titulo: string; detalhe?: ReactNode; acao?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} aria-label={titulo} className={cn("min-w-0", className)}>
      <div className="mb-2.5 flex min-h-11 items-center justify-between gap-3 px-1">
        <div className="min-w-0"><h2 className="text-lg font-semibold tracking-[-0.012em]">{titulo}</h2>{detalhe && <p className="mt-0.5 text-sm text-muted-foreground">{detalhe}</p>}</div>
        {acao}
      </div>
      {children}
    </section>
  );
}
export function Barra({ pct, rotulo, className }: { pct: number; rotulo: string; className?: string }) {
  const v = Math.max(0, Math.min(100, pct));
  return (
    <span role="progressbar" aria-label={rotulo} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className={cn("block h-1.5 overflow-hidden rounded-full bg-foreground/10", className)}>
      <span className="block h-full origin-left rounded-full bg-menta-500" style={{ width: `${v}%` }} />
    </span>
  );
}
/** Um texto que salva quando a pessoa sai dele */
export function CampoTexto({ rotulo, valor, aoSalvar, exemplo, max = 2000, ajuda }: { rotulo: string; valor: string | null; aoSalvar: (v: string) => void; exemplo?: string; max?: number; ajuda?: string }) {
  return (
    <div className="rounded-[14px] border border-border bg-background px-3.5 py-2.5">
      <p className="text-[0.8125rem] font-medium text-muted-foreground">{rotulo}{ajuda && <span className="font-normal">. {ajuda}</span>}</p>
      <TextoNoLugar discreto valor={valor} editar rotulo={rotulo} exemplo={exemplo ?? "Toque para escrever"} max={max} linhas aoSalvar={aoSalvar} className="mt-1 text-[0.9375rem] leading-relaxed" />
    </div>
  );
}

/** As aulas do método ligadas a uma tarefa, com o tempo de cada uma */
export function AulasDaTarefa({ codigos, limite = 5 }: { codigos: string[]; limite?: number }) {
  const m = useMetodo(codigos.length > 0);
  const [todas, setTodas] = useState(false);
  const achadas = codigos.map((c) => m.data?.aulas.find((a) => a.codigo === c)).filter((a) => !!a);
  if (!achadas.length) return null;
  // Uma só a mais não justifica o botão
  const aulas = todas || achadas.length <= limite + 1 ? achadas : achadas.slice(0, limite);
  return (
    <><ul className="divide-y divide-border overflow-hidden rounded-[14px] border border-border">
      {aulas.map((a) => (
        <li key={a.codigo}>
          <Link to={`/app/consultoria/metodo/aula/${a.codigo}`} className="flex min-h-[3.25rem] items-center gap-3 px-3.5 py-2.5 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            {a.visto ? <Check className="size-5 shrink-0 text-menta-400" aria-hidden /> : <CirclePlay className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
            <span className="min-w-0 flex-1 text-sm font-medium leading-snug">{a.titulo}{a.visto && <span className="sr-only">, já vista</span>}</span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{minutosDaAula(a.segundos)}</span>
          </Link>
        </li>
      ))}
    </ul>
    {aulas.length < achadas.length && <Button variant="ghost" className="mt-1 h-11" onClick={() => setTodas(true)}>Ver mais {achadas.length - aulas.length}</Button>}</>
  );
}

const TOM_QUEM = { consultor: "neutro", cliente: "info", juntos: "menta" } as const;
/** Uma tarefa da carteira: o círculo conclui, o texto abre os detalhes */
export function LinhaTarefa({ t, aoAbrir, mostraQuem = true }: { t: Tarefa; aoAbrir: (t: Tarefa) => void; mostraQuem?: boolean | "juntos" }) {
  const concluir = useGravar((status: Tarefa["status"]) => mudar("carteira_tarefas", t.id, { status }));
  const feito = t.status === "feito";
  return (
    <li className="flex items-stretch">
      <button type="button" disabled={concluir.isPending} aria-pressed={feito} aria-label={`${feito ? "Reabrir" : "Concluir"}: ${t.titulo}`}
        onClick={() => concluir.mutate(feito ? "a_fazer" : "feito", { onSuccess: () => { if (!feito) toast.success("Tarefa concluída."); } })}
        className="grid w-12 shrink-0 place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className={cn("grid size-6 place-items-center rounded-full border-2 transition-colors", feito ? "border-menta-500 bg-menta-500 text-primary-foreground" : "border-foreground/30")}>
          {concluir.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : feito && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
        </span>
      </button>
      <button type="button" onClick={() => aoAbrir(t)} className="flex min-h-[3.75rem] min-w-0 flex-1 items-center gap-3 py-3 pr-4 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className="min-w-0 flex-1">
          <span className={cn("block break-words text-[0.9375rem] font-medium leading-snug", feito && "text-muted-foreground line-through")}>{t.titulo}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-muted-foreground">
            {(mostraQuem === "juntos" ? t.quem === "juntos" : mostraQuem) && <Pilula tom={TOM_QUEM[t.quem]}>{QUEM[t.quem]}</Pilula>}
            {t.prazo && <span className={cn("tabular-nums", t.atrasada && "font-semibold text-red-300")}>{t.atrasada ? "Venceu " : "Até "}{diaCurto(t.prazo)}</span>}
            {t.responsavel && <span>{t.responsavel}</span>}
            {t.adiada > 1 && <span>Adiada {t.adiada} vezes</span>}
            {t.status === "fazendo" && <span>Em andamento</span>}
            {t.recado_cliente && <span>Tem recado do cliente</span>}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </li>
  );
}
export const ListaTarefas = ({ tarefas, aoAbrir, mostraQuem, vazio }: { tarefas: Tarefa[]; aoAbrir: (t: Tarefa) => void; mostraQuem?: boolean | "juntos"; vazio?: string }) => tarefas.length
  ? <ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">{tarefas.map((t) => <LinhaTarefa key={t.id} t={t} aoAbrir={aoAbrir} mostraQuem={mostraQuem} />)}</ul>
  : <p className="rounded-[18px] border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">{vazio ?? "Nenhuma tarefa aqui."}</p>;

/** Os detalhes de uma tarefa. Tudo o que é do consultor fica separado do que o cliente lê */
export function DetalheTarefa({ t, fechar }: { t: Tarefa | null; fechar: () => void }) {
  return <Dialog open={!!t} onOpenChange={(a) => !a && fechar()}>{t && <Folha className="sm:max-w-xl"><Detalhe key={t.id} t={t} fechar={fechar} /></Folha>}</Dialog>;
}
function Detalhe({ t, fechar }: { t: Tarefa; fechar: () => void }) {
  const salvar = useGravar((c: object) => mudar("carteira_tarefas", t.id, c));
  const tirar = useGravar(() => apagar("carteira_tarefas", t.id), fechar);
  const [certeza, setCerteza] = useState(false);
  const [prazo, setPrazo] = useState(t.prazo ?? "");
  const [status, setStatus] = useState(t.status);
  return (
    <>
      <DialogHeader className="pr-8 text-left">
        <DialogTitle className="text-balance text-xl leading-snug">{t.titulo}</DialogTitle>
        <DialogDescription>{t.quem === "cliente" ? "Quem faz é o cliente." : t.quem === "juntos" ? "Vocês fazem juntos, na reunião ou logo depois." : "Quem faz é o consultor. O cliente não vê esta tarefa."}{t.entregavel ? ` No fim, existe: ${t.entregavel}.` : ""}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="ct-status">Situação</Label>
          <select id="ct-status" className={CAMPO} value={status} onChange={(e) => { const v = e.target.value as Tarefa["status"]; setStatus(v); salvar.mutate({ status: v }); }}>
            <option value="a_fazer">A fazer</option><option value="fazendo">Em andamento</option><option value="feito">Feito</option>
          </select></div>
        <div className="space-y-1.5"><Label htmlFor="ct-prazo">Prazo</Label>
          <Input id="ct-prazo" type="date" className="h-11" value={prazo} onChange={(e) => setPrazo(e.target.value)} onBlur={() => prazo !== (t.prazo ?? "") && salvar.mutate({ prazo: prazo || null })} aria-describedby={t.prazo_auto ? "ct-auto" : undefined} />
          {t.prazo_auto && <p id="ct-auto" className="text-xs text-muted-foreground">Acompanha a data da reunião.</p>}</div>
      </div>
      {t.recado_cliente && <div className="rounded-[14px] bg-muted p-3.5 text-sm leading-relaxed"><p className="font-semibold">Recado do cliente</p><p className="mt-1 whitespace-pre-line">{t.recado_cliente}</p></div>}
      {t.como_fazer.length > 0 && (
        <div><h3 className="text-[0.9375rem] font-semibold">Como fazer</h3>
          <ol className="mt-2 space-y-2">{t.como_fazer.map((x, i) => <li key={i} className="flex gap-3 text-sm leading-relaxed"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums" aria-hidden>{i + 1}</span><span className="min-w-0 pt-0.5">{x}</span></li>)}</ol></div>
      )}
      {t.aulas.length > 0 && <div><h3 className="mb-2 text-[0.9375rem] font-semibold">Aula de apoio, só para você</h3><AulasDaTarefa codigos={t.aulas} /></div>}
      <div className="space-y-2.5">
        {t.quem !== "consultor" && <CampoTexto rotulo="O que o cliente lê" valor={t.para_o_cliente} exemplo="Uma frase que explica o que fazer e por quê" aoSalvar={(v) => salvar.mutate({ para_o_cliente: v || null })} />}
        <CampoTexto rotulo="Responsável" valor={t.responsavel} exemplo="Nome da pessoa" max={120} aoSalvar={(v) => salvar.mutate({ responsavel: v || null })} />
        <CampoTexto rotulo="Suas anotações" ajuda="O cliente não vê" valor={t.notas} max={6000} aoSalvar={(v) => salvar.mutate({ notas: v || null })} />
        <CampoTexto rotulo="Link do que foi feito" valor={t.link} exemplo="https://" max={500} aoSalvar={(v) => { if (v && !/^https:\/\//.test(v)) toast.error("O link precisa começar com https://"); else salvar.mutate({ link: v || null }); }} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {certeza ? <span className="flex items-center gap-2 text-sm">Apagar de vez? <Button variant="destructive" className="h-11" disabled={tirar.isPending} onClick={() => tirar.mutate()}>Apagar</Button><Button variant="ghost" className="h-11" onClick={() => setCerteza(false)}>Não</Button></span>
          : <Button variant="ghost" className="h-11 text-muted-foreground" onClick={() => setCerteza(true)}>Apagar tarefa</Button>}
        <Button className="h-11 px-6" onClick={fechar}>Pronto</Button>
      </div>
    </>
  );
}

/** Tarefa nova em uma linha: o que é, quem faz e até quando */
export function NovaTarefa({ projeto, passo }: { projeto: string; passo?: string | null }) {
  const [aberta, setAberta] = useState(false);
  const [f, setF] = useState({ titulo: "", quem: "consultor", prazo: "", responsavel: "" });
  const gravar = useGravar(() => criar("carteira_tarefas", { projeto_id: projeto, passo_id: passo ?? null, titulo: f.titulo.trim(), quem: f.quem, prazo: f.prazo || null, responsavel: f.responsavel.trim() || null, para_o_cliente: null }),
    () => { setF({ ...f, titulo: "" }); toast.success("Tarefa criada."); });
  if (!aberta) return <Button variant="outline" className="h-11" onClick={() => setAberta(true)}><Plus aria-hidden /> Nova tarefa</Button>;
  return (
    <form className={cn(CARTAO, "grid w-full gap-3 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end")} onSubmit={(e) => { e.preventDefault(); if (f.titulo.trim().length > 1) gravar.mutate(); }}>
      <div className="space-y-1.5"><Label htmlFor="nt-t">O que fazer</Label><Input id="nt-t" autoFocus maxLength={200} className="h-11" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor="nt-q">Quem</Label><select id="nt-q" className={CAMPO} value={f.quem} onChange={(e) => setF({ ...f, quem: e.target.value })}>{Object.entries(QUEM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div className="space-y-1.5"><Label htmlFor="nt-r">Responsável</Label><Input id="nt-r" maxLength={120} className="h-11" value={f.responsavel} onChange={(e) => setF({ ...f, responsavel: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor="nt-p">Prazo</Label><Input id="nt-p" type="date" className="h-11" value={f.prazo} onChange={(e) => setF({ ...f, prazo: e.target.value })} /></div>
      <div className="flex gap-2"><Button type="submit" className="h-11" disabled={gravar.isPending || f.titulo.trim().length < 2}>Criar</Button><Button type="button" variant="ghost" className="h-11" onClick={() => setAberta(false)}>Fechar</Button></div>
    </form>
  );
}
