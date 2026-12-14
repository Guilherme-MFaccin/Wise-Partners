import { useEffect, useMemo, useState } from "react";
import { Check, CircleAlert, Copy, Loader2, Pencil, Power } from "lucide-react";
import { toast } from "sonner";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AFIRMACOES, CRITERIOS, nomePilar } from "@/lib/diagnostico";
import { data as dataCurta, minutosParaHoras } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { minutosDoRoteiro, useAtivarRoteiro, useRoteiros, useSalvarRoteiro, validarRoteiro, type ConteudoRoteiro, type LinhaRoteiro } from "./dados";

// Gestão do roteiro do diagnóstico (11/12/2026): versões guardadas no banco, uma ativa por vez.
// O diagnóstico de cada lead guarda a versão com que começou, então ativar outra não muda reuniões já registradas.

type Edicao = { modo: "editar" | "nova"; texto: string; base: string };

export function GestaoRoteiros() {
  const consulta = useRoteiros();
  const ativar = useAtivarRoteiro();
  const salvar = useSalvarRoteiro();
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [confirmarAtivar, setConfirmarAtivar] = useState<string | null>(null);

  const lista = useMemo(() => consulta.data ?? [], [consulta.data]);
  const atual = lista.find((r) => r.versao === escolhida) ?? lista.find((r) => r.ativo) ?? lista[0];
  useEffect(() => { setEdicao(null); }, [atual?.versao]);

  if (consulta.isLoading) return <Carregando texto="Carregando os roteiros" />;
  if (consulta.error) return <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />;
  if (!lista.length || !atual) {
    return (
      <Vazio titulo="Nenhum roteiro cadastrado">
        O roteiro do diagnóstico é metodologia interna e é carregado direto no banco de produção. Depois disso, as versões aparecem aqui.
      </Vazio>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <nav aria-label="Versões do roteiro" className="min-w-0">
        <h2 className="mb-2 text-sm font-medium text-muted-foreground">Versões</h2>
        <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {lista.map((r) => (
            <li key={r.versao} className="min-w-[14rem] lg:min-w-0">
              <button type="button" onClick={() => setEscolhida(r.versao)} aria-current={r.versao === atual.versao ? "true" : undefined}
                className={cn(CLASSE_CARD, "pressionavel w-full p-3 text-left transition-colors hover:border-white/25", r.versao === atual.versao && "border-menta-500/50")}>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{r.versao}</span>
                  {r.ativo && <Pilula tom="menta">Ativo</Pilula>}
                </span>
                <span className="mt-0.5 block truncate text-sm">{r.titulo}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {dataCurta(r.updated_at)}{r.autor?.nome ? ` · ${r.autor.nome}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 space-y-4">
        <section className={cn(CLASSE_CARD, "flex flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between")}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{atual.titulo}</h2>
              {atual.ativo ? <Pilula tom="menta">Ativo</Pilula> : <Pilula>Inativo</Pilula>}
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Versão {atual.versao} · {atual.conteudo.blocos?.length ?? 0} blocos · {minutosParaHoras(minutosDoRoteiro(atual.conteudo))}
              {atual.conteudo.duracao_min ? ` de ${minutosParaHoras(atual.conteudo.duracao_min)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!atual.ativo && <Button variant="outline" onClick={() => setConfirmarAtivar(atual.versao)}><Power /> Ativar</Button>}
            <Button variant="outline" onClick={() => setEdicao({ modo: "nova", base: atual.versao, texto: jsonRoteiro({ ...atual.conteudo, versao: "" }) })}><Copy /> Nova versão</Button>
            <Button variant="outline" onClick={() => setEdicao({ modo: "editar", base: atual.versao, texto: jsonRoteiro(atual.conteudo) })}><Pencil /> Editar JSON</Button>
          </div>
        </section>

        {edicao ? (
          <EditorJson edicao={edicao} existentes={lista.map((r) => r.versao)} salvando={salvar.isPending} ativo={atual.ativo}
            aoMudar={(texto) => setEdicao({ ...edicao, texto })} aoCancelar={() => setEdicao(null)}
            aoSalvar={(roteiro) => salvar.mutate({ roteiro, novo: edicao.modo === "nova" }, {
              onSuccess: () => {
                toast.success(edicao.modo === "nova" ? `Versão ${roteiro.versao} criada. Ative quando quiser usar nas reuniões.` : "Roteiro salvo.");
                setEdicao(null); setEscolhida(roteiro.versao);
              },
            })} />
        ) : <VisaoRoteiro roteiro={atual} />}
      </div>

      <AlertDialog open={!!confirmarAtivar} onOpenChange={(v) => !v && !ativar.isPending && setConfirmarAtivar(null)}>
        <AlertDialogContent className="w-[calc(100vw-1rem)] rounded-[14px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Ativar a versão {confirmarAtivar}?</AlertDialogTitle>
            <AlertDialogDescription>
              Os próximos diagnósticos começam com esta versão. Os que já começaram continuam com a versão deles.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel disabled={ativar.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={ativar.isPending} onClick={(e) => {
              e.preventDefault();
              if (confirmarAtivar) ativar.mutate(confirmarAtivar, { onSuccess: () => { toast.success(`Versão ${confirmarAtivar} ativa.`); setConfirmarAtivar(null); } });
            }}>
              {ativar.isPending ? <Loader2 className="animate-spin" /> : <Power />} Ativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function VisaoRoteiro({ roteiro }: { roteiro: LinhaRoteiro }) {
  const blocos = roteiro.conteudo.blocos ?? [];
  return (
    <ol className="space-y-3">
      {blocos.map((b, i) => (
        <li key={b.id} className={cn(CLASSE_CARD, "p-4")}>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold tabular-nums">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 className="font-semibold">{b.titulo}</h3>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {b.minutos != null ? `${b.minutos} min` : "Depois da reunião"} · {b.tipo === "matriz" ? (b.pilar ? `Matriz 5x5, ${nomePilar(b.pilar)}` : "Matriz 5x5") : b.tipo === "dados" ? "Dados a receber" : "Perguntas"}
                </span>
              </div>
              {b.objetivo && <p className="mt-0.5 text-sm text-muted-foreground">{b.objetivo}</p>}
              {b.tipo === "matriz" && !b.pilar && <p className="mt-2 text-sm text-muted-foreground">As 25 afirmações da Matriz (5 pilares por 5 critérios), nota de 1 a 5.</p>}
              {b.tipo === "matriz" && b.pilar && (
                <ul className="mt-3 space-y-2 border-t border-white/10 pt-3">
                  {CRITERIOS.map((c) => (
                    <li key={c.chave} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2 text-sm">
                      <span className="text-muted-foreground">{c.nome}</span>
                      <span className="min-w-0">{AFIRMACOES[b.pilar!][c.chave]}</span>
                    </li>
                  ))}
                </ul>
              )}
              {b.perguntas.length > 0 && (
                <ul className="mt-3 space-y-2 border-t border-white/10 pt-3">
                  {b.perguntas.map((p) => (
                    <li key={p.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2 text-sm">
                      <span className="tabular-nums text-muted-foreground">{p.id}</span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {p.texto}
                          {p.essencial && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">Essencial</span>}
                          {p.origem.map((o) => <span key={o} className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-muted-foreground">{o}</span>)}
                        </span>
                        {p.ajuda && <span className="mt-0.5 block text-xs text-muted-foreground">{p.ajuda}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function EditorJson({ edicao, existentes, salvando, ativo, aoMudar, aoCancelar, aoSalvar }: {
  edicao: Edicao; existentes: string[]; salvando: boolean; ativo: boolean;
  aoMudar: (t: string) => void; aoCancelar: () => void; aoSalvar: (r: ConteudoRoteiro) => void;
}) {
  const [texto, setTexto] = useState(edicao.texto);
  // Valida pouco depois de parar de digitar, para não piscar erro a cada tecla
  const [validado, setValidado] = useState(edicao.texto);
  useEffect(() => { const t = window.setTimeout(() => setValidado(texto), 400); return () => window.clearTimeout(t); }, [texto]);
  const resultado = useMemo(() => {
    const r = validarRoteiro(validado);
    if (!r.ok) return r;
    if (edicao.modo === "nova" && existentes.includes(r.roteiro.versao)) return { ok: false as const, erros: [`Já existe a versão ${r.roteiro.versao}. Dê outro nome.`] };
    if (edicao.modo === "editar" && r.roteiro.versao !== edicao.base) return { ok: false as const, erros: [`A versão desta edição é ${edicao.base}. Para mudar o nome, use Nova versão.`] };
    return r;
  }, [validado, edicao, existentes]);
  const perguntas = resultado.ok ? resultado.roteiro.blocos.reduce((s, b) => s + b.perguntas.length, 0) : 0;
  const essenciais = resultado.ok ? resultado.roteiro.blocos.reduce((s, b) => s + b.perguntas.filter((p) => p.essencial).length, 0) : 0;

  return (
    <section className={cn(CLASSE_CARD, "space-y-3 p-4")} aria-labelledby="editor-json-titulo">
      <div>
        <h3 id="editor-json-titulo" className="font-semibold">{edicao.modo === "nova" ? `Nova versão a partir de ${edicao.base}` : `Editar a versão ${edicao.base}`}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {edicao.modo === "nova" ? "Preencha a chave versao com um nome novo, por exemplo 2026-12." : ativo ? "Esta é a versão ativa: a mudança vale também para os diagnósticos em andamento." : "Formato: versao, titulo, duracao_min e blocos com perguntas."}
        </p>
      </div>
      <Textarea aria-label="JSON do roteiro" spellCheck={false} value={texto} rows={22}
        onChange={(e) => { setTexto(e.target.value); aoMudar(e.target.value); }}
        className="min-h-[24rem] font-mono text-[12.5px] leading-relaxed" />
      {resultado.ok ? (
        <p className="flex items-center gap-1.5 text-sm text-menta-400" role="status">
          <Check className="size-4" aria-hidden />
          JSON válido: {resultado.roteiro.blocos.length} blocos, {perguntas} perguntas ({essenciais} essenciais), {minutosParaHoras(minutosDoRoteiro(resultado.roteiro))}.
        </p>
      ) : (
        <div role="alert" className="rounded-[10px] bg-destructive/10 p-3 text-sm">
          <p className="mb-1 flex items-center gap-1.5 font-medium text-destructive"><CircleAlert className="size-4" aria-hidden />Corrija antes de salvar</p>
          <ul className="list-disc space-y-0.5 pl-5">{("erros" in resultado ? resultado.erros : []).map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={aoCancelar} disabled={salvando}>Cancelar</Button>
        <Button disabled={!resultado.ok || salvando || validado !== texto} onClick={() => { if (resultado.ok) aoSalvar(resultado.roteiro); }}>
          {salvando && <Loader2 className="animate-spin" />} {edicao.modo === "nova" ? "Criar versão" : "Salvar"}
        </Button>
      </div>
    </section>
  );
}

// Chaves na ordem de leitura: versão e título primeiro, blocos por último
function jsonRoteiro(r: ConteudoRoteiro) {
  const { versao, titulo, duracao_min, blocos, ...resto } = r;
  return JSON.stringify({ versao, titulo, duracao_min, ...resto, blocos }, null, 2);
}
