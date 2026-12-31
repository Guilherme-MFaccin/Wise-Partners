import { useState, type ReactNode } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { data as dataCurta, semTravessao } from "@/lib/formato";
import type { Acao, PlanoConteudo } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import type { ConteudoComObjetivos, ResultadoObjetivo } from "./planoClaude";
import { avisosAcompanhamento } from "./regras";

// Editor do rascunho do plano (11/12/2026): o consultor revisa o plano antes de publicar.
// Plano colado do Claude traz os objetivos medidos (okrs); o antigo, as prioridades e os indicadores. Cada um aparece só quando existe.
// Cada seção edita uma parte de planos_empresa.conteudo; o que não aparece aqui (tese longa, trilha de aulas, rituais) segue como veio.

type Alterar = (fn: (c: ConteudoComObjetivos) => void) => void;
const t = (v: string) => semTravessao(v);

export function EditorPlano({ conteudo: c, alterar }: { conteudo: ConteudoComObjetivos; alterar: Alterar }) {
  return (
    <div className="space-y-4">
      <Secao titulo="Diagnóstico resumido" descricao="O que a empresa vai ler primeiro.">
        <Campo rotulo="Tese" id="pl-tese">
          <Textarea id="pl-tese" rows={2} className="[field-sizing:content]" value={c.sumario_executivo?.tese ?? ""}
            onChange={(e) => alterar((x) => { (x.sumario_executivo ??= {}).tese = t(e.target.value); })} />
        </Campo>
        <Campo rotulo="Resumo" id="pl-texto">
          <Textarea id="pl-texto" rows={3} className="[field-sizing:content]" value={c.sumario_executivo?.texto ?? ""}
            onChange={(e) => alterar((x) => { (x.sumario_executivo ??= {}).texto = t(e.target.value); })} />
        </Campo>
        <div className="grid gap-4 md:grid-cols-[12rem_minmax(0,1fr)]">
          <Campo rotulo="Estágio" id="pl-estagio">
            <Input id="pl-estagio" value={c.sumario_executivo?.estagio ?? ""} maxLength={60}
              onChange={(e) => alterar((x) => { (x.sumario_executivo ??= {}).estagio = t(e.target.value); })} />
          </Campo>
          <Campo rotulo="O que os 3 meses de tarefas resolvem" id="pl-resolvem">
            <Input id="pl-resolvem" value={c.sumario_executivo?.o_que_os_3_meses_resolvem ?? ""}
              onChange={(e) => alterar((x) => { (x.sumario_executivo ??= {}).o_que_os_3_meses_resolvem = t(e.target.value); })} />
          </Campo>
        </div>
        <ListaTextos rotulo="Três maiores riscos" itens={c.sumario_executivo?.tres_maiores_riscos ?? []} max={3}
          onChange={(l) => alterar((x) => { (x.sumario_executivo ??= {}).tres_maiores_riscos = l; })} />
      </Secao>

      {c.okrs && <Objetivos c={c} alterar={alterar} />}
      {(!c.okrs || !!c.prioridades?.length) && <Secao titulo={c.okrs ? "Prioridades" : "Objetivos"} descricao="As prioridades em ordem, com o que fazer em cada uma.">
        <ol className="space-y-3">
          {(c.prioridades ?? []).map((p, i) => (
            <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-2 rounded-[12px] border border-border p-3">
              <span className="flex size-7 items-center justify-center rounded-full bg-foreground/10 text-xs font-semibold tabular-nums">{i + 1}</span>
              <div className="min-w-0 space-y-2">
                <Input aria-label={`Objetivo ${i + 1}`} value={p.titulo} placeholder="Objetivo"
                  onChange={(e) => alterar((x) => { x.prioridades![i].titulo = t(e.target.value); })} />
                <Textarea aria-label={`O que fazer no objetivo ${i + 1}`} rows={2} className="min-h-[2.75rem] [field-sizing:content]" placeholder="O que fazer"
                  value={p.o_que_fazer ?? ""} onChange={(e) => alterar((x) => { x.prioridades![i].o_que_fazer = t(e.target.value); })} />
              </div>
              <BotaoRemover rotulo={`Remover objetivo ${i + 1}`} onClick={() => alterar((x) => {
                x.prioridades!.splice(i, 1);
                x.prioridades!.forEach((q, j) => { q.ordem = j + 1; });
              })} />
            </li>
          ))}
        </ol>
        <Button variant="outline" size="sm" onClick={() => alterar((x) => { (x.prioridades ??= []).push({ ordem: x.prioridades.length + 1, titulo: "" }); })}>
          <Plus /> Objetivo
        </Button>
      </Secao>}

      {(c.roteiro ?? []).map((m, mi) => <Mes key={mi} c={c} mi={mi} alterar={alterar} />)}
      {!c.roteiro?.length && (
        <p className="rounded-[14px] border border-dashed border-border p-4 text-sm text-muted-foreground">O plano veio sem o roteiro dos meses. Troque o plano para publicar.</p>
      )}

      {(!c.okrs || !!c.indicadores?.tabela?.length) && <Secao titulo="Indicadores" descricao="Como a empresa vai saber que andou: linha de base e meta do mês 3.">
        <ul className="space-y-3">
          {(c.indicadores?.tabela ?? []).map((ind, i) => (
            <li key={i} className="grid gap-2 rounded-[12px] border border-border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_minmax(0,1.2fr)_auto] lg:items-end">
              <Campo rotulo="Indicador" id={`ind-${i}-n`}>
                <Input id={`ind-${i}-n`} value={ind.indicador} onChange={(e) => alterar((x) => { x.indicadores!.tabela![i].indicador = t(e.target.value); })} />
              </Campo>
              <Campo rotulo="Hoje" id={`ind-${i}-b`}>
                <Input id={`ind-${i}-b`} inputMode="decimal" value={ind.linha_base ?? ""} className="tabular-nums"
                  onChange={(e) => alterar((x) => { x.indicadores!.tabela![i].linha_base = numero(e.target.value); })} />
              </Campo>
              <Campo rotulo="Meta do mês 3" id={`ind-${i}-m`}>
                <Input id={`ind-${i}-m`} inputMode="decimal" value={ind.meta_mes3 ?? ""} className="tabular-nums"
                  onChange={(e) => alterar((x) => { x.indicadores!.tabela![i].meta_mes3 = numero(e.target.value); })} />
              </Campo>
              <Campo rotulo="Unidade" id={`ind-${i}-u`}>
                <Input id={`ind-${i}-u`} value={ind.unidade ?? ""} onChange={(e) => alterar((x) => { x.indicadores!.tabela![i].unidade = t(e.target.value); })} />
              </Campo>
              <Campo rotulo="Responsável" id={`ind-${i}-r`}>
                <Input id={`ind-${i}-r`} value={ind.responsavel ?? ""} onChange={(e) => alterar((x) => { x.indicadores!.tabela![i].responsavel = t(e.target.value); })} />
              </Campo>
              <BotaoRemover rotulo={`Remover ${ind.indicador || "indicador"}`} onClick={() => alterar((x) => { x.indicadores!.tabela!.splice(i, 1); })} />
            </li>
          ))}
        </ul>
        <Button variant="outline" size="sm" onClick={() => alterar((x) => { ((x.indicadores ??= {}).tabela ??= []).push({ indicador: "" }); })}>
          <Plus /> Indicador
        </Button>
      </Secao>}

      <MensagensRascunho c={c} alterar={alterar} />
    </div>
  );
}

// Os objetivos medidos: viram a parte Objetivos do cliente quando o plano é publicado
function Objetivos({ c, alterar }: { c: ConteudoComObjetivos; alterar: Alterar }) {
  const mudar = (i: number, j: number, fn: (r: ResultadoObjetivo) => void) => alterar((x) => { fn(x.okrs![i].resultados[j]); });
  return (
    <Secao titulo="Objetivos" descricao="Aonde a empresa quer chegar e como vai saber que chegou. Sem número de hoje, deixe em branco: a empresa mede.">
      <ol className="space-y-3">
        {c.okrs!.map((o, i) => (
          <li key={i} className="space-y-3 rounded-[12px] border border-border p-3">
            <div className="flex items-end gap-2">
              <Campo rotulo={`Objetivo ${i + 1}`} id={`ok-${i}`} className="flex-1">
                <Input id={`ok-${i}`} value={o.titulo} className="font-medium" onChange={(e) => alterar((x) => { x.okrs![i].titulo = t(e.target.value); })} />
              </Campo>
              <BotaoRemover rotulo={`Remover o objetivo ${i + 1}`} onClick={() => alterar((x) => { x.okrs!.splice(i, 1); })} />
            </div>
            {o.resultados.map((r, j) => (
              <div key={j} className="grid grid-cols-2 gap-2 border-t border-border pt-3 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] md:items-end">
                <Campo rotulo="O que medir" id={`ok-${i}-${j}-t`} className="col-span-2 md:col-span-1">
                  <Input id={`ok-${i}-${j}-t`} value={r.titulo} onChange={(e) => mudar(i, j, (x) => { x.titulo = t(e.target.value); })} />
                </Campo>
                {r.tipo === "entrega" ? <p className="col-span-2 pb-2.5 text-sm text-muted-foreground md:col-span-3">Uma entrega: feita ou não feita.</p> : (
                  <>
                    <CampoNumero rotulo="Hoje" id={`ok-${i}-${j}-b`} valor={r.base} mudar={(v) => mudar(i, j, (x) => { x.base = v; })} />
                    <CampoNumero rotulo="Meta" id={`ok-${i}-${j}-m`} valor={r.meta} mudar={(v) => mudar(i, j, (x) => { x.meta = v; })} />
                    <Campo rotulo="Unidade" id={`ok-${i}-${j}-u`}><Input id={`ok-${i}-${j}-u`} value={r.unidade ?? ""} maxLength={20} onChange={(e) => mudar(i, j, (x) => { x.unidade = t(e.target.value); })} /></Campo>
                  </>
                )}
                {o.resultados.length > 1 && <BotaoRemover rotulo={`Remover ${r.titulo || "resultado"}`} onClick={() => alterar((x) => { x.okrs![i].resultados.splice(j, 1); })} className="self-end" />}
              </div>
            ))}
            <Button variant="ghost" size="sm" onClick={() => alterar((x) => { x.okrs![i].resultados.push({ titulo: "", tipo: "numero", base: null, meta: null, direcao: "subir", fonte: "manual" }); })}><Plus /> Resultado</Button>
          </li>
        ))}
      </ol>
      <Button variant="outline" size="sm" onClick={() => alterar((x) => { x.okrs!.push({ titulo: "", mes_inicio: 1, mes_fim: 3, resultados: [{ titulo: "", tipo: "numero", base: null, meta: null, direcao: "subir", fonte: "manual" }] }); })}><Plus /> Objetivo</Button>
    </Secao>
  );
}

// Guarda o que a pessoa digita até sair do campo, para a vírgula do decimal não sumir no meio
function CampoNumero({ rotulo, id, valor, mudar }: { rotulo: string; id: string; valor?: number | null; mudar: (v: number | null) => void }) {
  const [texto, setTexto] = useState<string | null>(null);
  return (
    <Campo rotulo={rotulo} id={id}>
      <Input id={id} inputMode="decimal" className="tabular-nums" value={texto ?? (valor == null ? "" : valor.toLocaleString("pt-BR", { maximumFractionDigits: 4 }))}
        onChange={(e) => { setTexto(e.target.value); mudar(numero(e.target.value)); }} onBlur={() => setTexto(null)} />
    </Campo>
  );
}

function Mes({ c, mi, alterar }: { c: PlanoConteudo; mi: number; alterar: Alterar }) {
  const m = c.roteiro![mi];
  const acoes = m.frentes.reduce((s, f) => s + f.acoes.length, 0);
  const periodo = m.inicio && m.fim ? `${dataCurta(m.inicio)} a ${dataCurta(m.fim)}` : null;
  return (
    <Secao titulo={`Mês ${m.mes}${m.tema ? `: ${m.tema}` : ""}`} descricao={[periodo, `${acoes} ${acoes === 1 ? "ação" : "ações"}`].filter(Boolean).join(" · ")} recolhivel>
      <div className="grid gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
        <Campo rotulo="Tema" id={`mes-${mi}-tema`}>
          <Input id={`mes-${mi}-tema`} value={m.tema ?? ""} onChange={(e) => alterar((x) => { x.roteiro![mi].tema = t(e.target.value); })} />
        </Campo>
        <Campo rotulo="Objetivo de negócio" id={`mes-${mi}-obj`}>
          <Input id={`mes-${mi}-obj`} value={m.objetivo_de_negocio ?? ""} onChange={(e) => alterar((x) => { x.roteiro![mi].objetivo_de_negocio = t(e.target.value); })} />
        </Campo>
      </div>
      {m.frentes.map((f, fi) => (
        <div key={fi} className="space-y-2">
          <div className="flex items-end gap-2">
            <Campo rotulo="Frente" id={`mes-${mi}-f-${fi}`} className="flex-1">
              <Input id={`mes-${mi}-f-${fi}`} value={f.nome} className="font-medium" onChange={(e) => alterar((x) => { x.roteiro![mi].frentes[fi].nome = t(e.target.value); })} />
            </Campo>
          </div>
          <ul className="space-y-2">
            {f.acoes.map((a, ai) => (
              <LinhaAcao key={a.id || ai} acao={a}
                mudar={(fn) => alterar((x) => { fn(x.roteiro![mi].frentes[fi].acoes[ai]); })}
                remover={() => alterar((x) => { x.roteiro![mi].frentes[fi].acoes.splice(ai, 1); })} />
            ))}
          </ul>
          <Button variant="ghost" size="sm" onClick={() => alterar((x) => {
            x.roteiro![mi].frentes[fi].acoes.push({ id: novoIdAcao(x, m.mes), titulo: "", esforco: "medio", prazo: m.fim ?? undefined });
          })}>
            <Plus /> Ação em {f.nome || "esta frente"}
          </Button>
        </div>
      ))}
    </Secao>
  );
}

function LinhaAcao({ acao: a, mudar, remover }: { acao: Acao; mudar: (fn: (a: Acao) => void) => void; remover: () => void }) {
  const [detalhe, setDetalhe] = useState(false);
  return (
    <li className="rounded-[12px] border border-border p-3">
      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_10rem_9.5rem_8.5rem_auto] md:items-end">
        <Campo rotulo={`Ação ${a.id}`} id={`ac-${a.id}-t`}>
          <Input id={`ac-${a.id}-t`} value={a.titulo} placeholder="O que fazer" onChange={(e) => mudar((x) => { x.titulo = t(e.target.value); })} />
        </Campo>
        <div className="grid grid-cols-2 gap-2 md:contents">
          <Campo rotulo="Dono" id={`ac-${a.id}-d`}>
            <Input id={`ac-${a.id}-d`} value={a.responsavel_cargo ?? ""} placeholder="Cargo" onChange={(e) => mudar((x) => { x.responsavel_cargo = t(e.target.value); })} />
          </Campo>
          <Campo rotulo="Prazo" id={`ac-${a.id}-p`}>
            <Input id={`ac-${a.id}-p`} type="date" value={(a.prazo ?? "").slice(0, 10)} onChange={(e) => mudar((x) => { x.prazo = e.target.value || undefined; })} />
          </Campo>
        </div>
        <div className="flex items-end gap-2 md:contents">
          <Campo rotulo="Esforço" id={`ac-${a.id}-e`} className="flex-1">
            <Select value={a.esforco ?? "medio"} onValueChange={(v) => mudar((x) => { x.esforco = v as Acao["esforco"]; })}>
              <SelectTrigger id={`ac-${a.id}-e`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="baixo">Baixo</SelectItem>
                <SelectItem value="medio">Médio</SelectItem>
                <SelectItem value="alto">Alto</SelectItem>
              </SelectContent>
            </Select>
          </Campo>
          <BotaoRemover rotulo={`Remover a ação ${a.titulo || a.id}`} onClick={remover} />
        </div>
      </div>
      <button type="button" aria-expanded={detalhe} onClick={() => setDetalhe((v) => !v)}
        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
        <ChevronDown className={cn("size-3.5 transition-transform duration-200 motion-reduce:transition-none", detalhe && "rotate-180")} aria-hidden />
        {detalhe ? "Menos detalhes" : "Entrega e critério de pronto"}
      </button>
      {detalhe && (
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          <Campo rotulo="O que produzir" id={`ac-${a.id}-o`}>
            <Textarea id={`ac-${a.id}-o`} rows={2} className="min-h-[2.75rem] [field-sizing:content]" value={a.o_que_produzir ?? ""}
              onChange={(e) => mudar((x) => { x.o_que_produzir = t(e.target.value); })} />
          </Campo>
          <Campo rotulo="Critério de pronto" id={`ac-${a.id}-c`}>
            <Textarea id={`ac-${a.id}-c`} rows={2} className="min-h-[2.75rem] [field-sizing:content]" value={a.criterio_pronto ?? ""}
              onChange={(e) => mudar((x) => { x.criterio_pronto = t(e.target.value); })} />
          </Campo>
        </div>
      )}
    </li>
  );
}

function MensagensRascunho({ c, alterar }: { c: PlanoConteudo; alterar: Alterar }) {
  const lista = c.acompanhamento ?? [];
  const avisos = avisosAcompanhamento(lista.map((a) => a.quando));
  return (
    <Secao titulo="Mensagens de acompanhamento" descricao="Check-in curto no grupo, no máximo uma por semana, de 6 a 10 no total. Ao publicar, cada uma vira uma tarefa sua na data.">
      {avisos.length > 0 && (
        <ul className="space-y-1 rounded-[10px] bg-warning/10 p-3 text-sm" role="status">
          {avisos.map((a) => <li key={a}>{a}</li>)}
        </ul>
      )}
      <ul className="space-y-3">
        {lista.map((m, i) => (
          <li key={i} className="grid gap-2 rounded-[12px] border border-border p-3 md:grid-cols-[9.5rem_minmax(0,1fr)_auto] md:items-start">
            <Campo rotulo="Data" id={`msg-${i}-d`}>
              <Input id={`msg-${i}-d`} type="date" value={(m.quando ?? "").slice(0, 10)}
                onChange={(e) => alterar((x) => { x.acompanhamento![i].quando = e.target.value; })} />
            </Campo>
            <Campo rotulo={m.gatilho ? `Mensagem (${m.gatilho})` : "Mensagem"} id={`msg-${i}-m`}>
              <Textarea id={`msg-${i}-m`} rows={2} maxLength={1000} className="min-h-[2.75rem] [field-sizing:content]" value={m.mensagem}
                onChange={(e) => alterar((x) => { x.acompanhamento![i].mensagem = t(e.target.value); })} />
            </Campo>
            <BotaoRemover rotulo={`Remover a mensagem de ${dataCurta(m.quando)}`} onClick={() => alterar((x) => { x.acompanhamento!.splice(i, 1); })} className="md:mt-6" />
          </li>
        ))}
      </ul>
      <Button variant="outline" size="sm" disabled={lista.length >= 10} onClick={() => alterar((x) => {
        const l = (x.acompanhamento ??= []);
        const ultima = l.map((a) => a.quando).filter(Boolean).sort().pop();
        l.push({ quando: somarDias(ultima ?? new Date().toISOString().slice(0, 10), 7), mensagem: "" });
      })}>
        <Plus /> Mensagem
      </Button>
    </Secao>
  );
}

function Secao({ titulo, descricao, children, recolhivel }: { titulo: string; descricao?: string; children: ReactNode; recolhivel?: boolean }) {
  const [aberto, setAberto] = useState(true);
  const cabeca = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">{titulo}</span>
        {descricao && <span className="mt-0.5 block text-sm font-normal text-muted-foreground">{descricao}</span>}
      </span>
      {recolhivel && <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", aberto && "rotate-180")} aria-hidden />}
    </>
  );
  return (
    <section className={CLASSE_CARD}>
      {recolhivel ? (
        <h3><button type="button" aria-expanded={aberto} onClick={() => setAberto((v) => !v)} className="pressionavel flex w-full items-start gap-3 rounded-[14px] p-4 text-left">{cabeca}</button></h3>
      ) : <h3 className="flex items-start gap-3 p-4 pb-0">{cabeca}</h3>}
      {aberto && <div className={cn("space-y-4 p-4", recolhivel && "border-t border-border")}>{children}</div>}
    </section>
  );
}

function Campo({ rotulo, id, children, className }: { rotulo: string; id: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">{rotulo}</Label>
      {children}
    </div>
  );
}

function ListaTextos({ rotulo, itens, onChange, max }: { rotulo: string; itens: string[]; onChange: (l: string[]) => void; max: number }) {
  const linhas = itens.length < max ? [...itens, ""] : itens;
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-xs font-medium text-muted-foreground">{rotulo}</legend>
      {linhas.map((v, i) => (
        <Input key={i} aria-label={`${rotulo}, item ${i + 1}`} value={v} placeholder={i >= itens.length ? "Acrescentar" : undefined}
          onChange={(e) => {
            const n = [...itens]; n[i] = t(e.target.value);
            onChange(n.filter((x, j) => x.trim() || j < n.length - 1));
          }} />
      ))}
    </fieldset>
  );
}

function BotaoRemover({ rotulo, onClick, className }: { rotulo: string; onClick: () => void; className?: string }) {
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={rotulo} title={rotulo} onClick={onClick} className={cn("shrink-0 text-muted-foreground hover:text-destructive", className)}>
      <Trash2 />
    </Button>
  );
}

function numero(v: string) {
  const s = v.replace(/\./g, "").replace(",", ".").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function novoIdAcao(c: PlanoConteudo, mes: number) {
  const ids = new Set((c.roteiro ?? []).flatMap((m) => m.frentes.flatMap((f) => f.acoes.map((a) => a.id))));
  let n = 1;
  while (ids.has(`M${mes}-A${n}`)) n++;
  return `M${mes}-A${n}`;
}

function somarDias(iso: string, dias: number) {
  const d = new Date(iso.slice(0, 10) + "T12:00:00");
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}
