import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ok, toastErro } from "@/lib/erros";
import { dataHora } from "@/lib/formato";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Etapa, Questionario } from "@shared/diagnostico360";

// Editor dos textos do questionário (18/12/2026). Só texto: títulos, perguntas, explicações, rótulos e exemplos.
// A estrutura (ids, formatos, opções, ordem) e o que vem do Diagnóstico 360 (nome, descrição e frases dos pilares,
// escala, ângulos) ficam travados aqui e no banco (migração 87). Travessão é recusado nos dois lados.

type Linha = { versao: string; config: Questionario; atualizado_em: string | null };
const TRACO = /[\u2013\u2014]/;

function Campo({ id, rotulo, valor, aoMudar, longo }: { id: string; rotulo: string; valor: string | undefined; aoMudar: (v: string) => void; longo?: boolean }) {
  const erro = valor && TRACO.test(valor) ? "Tire o travessão. Use vírgula, ponto ou dois-pontos." : null;
  const props = { id, value: valor ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => aoMudar(e.target.value), "aria-invalid": !!erro, "aria-describedby": erro ? `${id}-erro` : undefined };
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{rotulo}</Label>
      {longo ? <Textarea rows={2} {...props} /> : <Input {...props} />}
      {erro && <p id={`${id}-erro`} className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}

function Travado({ rotulo, texto }: { rotulo: string; texto: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className="flex gap-2 rounded-[10px] bg-muted/40 px-3 py-2 text-sm"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />{texto}</p>
    </div>
  );
}

export function EditorQuestionario({ aoSalvar }: { aoSalvar?: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["questionario-ativo"],
    queryFn: async () => ok<Linha[]>(await supabase.from("questionarios" as never).select("versao, config, atualizado_em").eq("ativo", true).limit(1) as never)[0] ?? null,
  });
  const [rascunho, setRascunho] = useState<Questionario | null>(null);
  const [etapaId, setEtapaId] = useState<string>("numeros1");
  const [salvando, setSalvando] = useState(false);
  const [aberto, setAberto] = useState(false);
  useEffect(() => { if (q.data) setRascunho(structuredClone(q.data.config)); }, [q.data]);

  const mudou = useMemo(() => !!q.data && !!rascunho && JSON.stringify(q.data.config) !== JSON.stringify(rascunho), [q.data, rascunho]);
  const comTraco = useMemo(() => !!rascunho && TRACO.test(JSON.stringify(rascunho)), [rascunho]);

  function mudar(fn: (c: Questionario) => void) {
    setRascunho((r) => { if (!r) return r; const c = structuredClone(r); fn(c); return c; });
  }
  async function salvar() {
    if (!q.data || !rascunho) return;
    setSalvando(true);
    try {
      ok(await supabase.rpc("questionario_salvar" as never, { p_versao: q.data.versao, p_config: rascunho } as never));
      await qc.invalidateQueries({ queryKey: ["questionario-ativo"] });
      aoSalvar?.();
    } catch (e) { toastErro(e); } finally { setSalvando(false); }
  }

  const etapa: Etapa | undefined = rascunho?.etapas.find((e) => e.id === etapaId);
  const ie = rascunho?.etapas.findIndex((e) => e.id === etapaId) ?? -1;
  const pilar = etapa?.tipo === "pilar";

  return (
    <section aria-labelledby="editor-titulo" className="space-y-4 rounded-[18px] border border-white/10 bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="editor-titulo" className="text-[17px] font-semibold">Textos do questionário</h2>
          <p className="text-sm text-muted-foreground">Alguma pergunta está confusa para quem responde? Ajuste o texto aqui. Vale para quem abrir o formulário depois de salvar.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {q.data?.atualizado_em && <p className="text-xs text-muted-foreground">Última mudança em {dataHora(q.data.atualizado_em)}</p>}
          <Button variant="outline" size="sm" aria-expanded={aberto} aria-controls="editor-corpo" onClick={() => setAberto((a) => !a)}>
            {aberto ? "Fechar editor" : "Abrir editor"}
          </Button>
        </div>
      </div>

      {!aberto ? null : q.isLoading ? <Carregando /> : q.error ? (
        <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
      ) : !rascunho || !etapa ? <Vazio titulo="Nenhum questionário ativo" /> : (
        <div id="editor-corpo" className="space-y-4">
          <div className="max-w-sm space-y-1">
            <Label htmlFor="editor-etapa" className="text-xs text-muted-foreground">Etapa</Label>
            <Select value={etapaId} onValueChange={setEtapaId}>
              <SelectTrigger id="editor-etapa"><SelectValue /></SelectTrigger>
              <SelectContent>
                {rascunho.etapas.map((e) => <SelectItem key={e.id} value={e.id}>{e.pergunta ?? e.titulo}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {pilar ? (
            <div className="space-y-3">
              <Travado rotulo="Pilar" texto={`${etapa.titulo}. ${etapa.descricao ?? ""}`} />
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">As 5 frases vêm do Diagnóstico 360 e não mudam por aqui.</p>
                {rascunho.angulos.map((a) => etapa.frases?.[a.chave] && <Travado key={a.chave} rotulo={a.nome} texto={etapa.frases[a.chave]} />)}
              </div>
              {etapa.guia_frases && (
                <div className="space-y-3 rounded-[12px] border border-white/10 p-3">
                  <p className="text-xs text-muted-foreground">Explicação do botão i das frases</p>
                  {etapa.guia_frases.paragrafos.map((t, k) => (
                    <Campo key={k} id={`gf-${k}`} rotulo={`Parágrafo ${k + 1}`} longo valor={t} aoMudar={(v) => mudar((c) => { c.etapas[ie].guia_frases!.paragrafos[k] = v; })} />
                  ))}
                  {rascunho.angulos.map((a) => etapa.guia_frases?.criterios?.[a.chave] !== undefined && (
                    <Campo key={a.chave} id={`gf-${a.chave}`} rotulo={`Quando marcar 4 ou 5: ${a.nome}`} longo valor={etapa.guia_frases.criterios[a.chave]}
                      aoMudar={(v) => mudar((c) => { c.etapas[ie].guia_frases!.criterios![a.chave] = v; })} />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <Campo id="et-titulo" rotulo="Título da etapa" valor={etapa.titulo} aoMudar={(v) => mudar((c) => { c.etapas[ie].titulo = v; })} />
              <Campo id="et-pergunta" rotulo="Nome no topo da tela" valor={etapa.pergunta} aoMudar={(v) => mudar((c) => { c.etapas[ie].pergunta = v; })} />
              <div className="md:col-span-2">
                <Campo id="et-descricao" rotulo="Descrição" longo valor={etapa.descricao} aoMudar={(v) => mudar((c) => { c.etapas[ie].descricao = v; })} />
              </div>
            </div>
          )}

          {(etapa.perguntas ?? []).map((p, ip) => (
            <fieldset key={p.id} className="space-y-3 border-t border-white/10 pt-4">
              <legend className="sr-only">Pergunta {p.roteiro ?? p.id}</legend>
              <p className="text-xs text-muted-foreground">Pergunta {p.roteiro ?? p.id}</p>
              <Campo id={`${p.id}-texto`} rotulo="Pergunta" longo valor={p.texto} aoMudar={(v) => mudar((c) => { c.etapas[ie].perguntas![ip].texto = v; })} />
              <div className="grid gap-3 md:grid-cols-2">
                <Campo id={`${p.id}-porque`} rotulo="Por que perguntamos" longo valor={p.porque} aoMudar={(v) => mudar((c) => { c.etapas[ie].perguntas![ip].porque = v; })} />
                <Campo id={`${p.id}-ajuda`} rotulo="Ajuda" longo valor={p.ajuda} aoMudar={(v) => mudar((c) => { c.etapas[ie].perguntas![ip].ajuda = v; })} />
              </div>
              {p.guia && (
                <div className="space-y-3 rounded-[12px] border border-white/10 p-3">
                  <p className="text-xs text-muted-foreground">Explicação do botão i (o diagrama e as fontes mudam com o Claude)</p>
                  {p.guia.paragrafos.map((t, k) => (
                    <Campo key={k} id={`${p.id}-g${k}`} rotulo={`Parágrafo ${k + 1}`} longo valor={t} aoMudar={(v) => mudar((c) => { c.etapas[ie].perguntas![ip].guia!.paragrafos[k] = v; })} />
                  ))}
                  <div className="grid gap-3 md:grid-cols-2">
                    <Campo id={`${p.id}-gvago`} rotulo="Resposta vaga" longo valor={p.guia.vago} aoMudar={(v) => mudar((c) => { c.etapas[ie].perguntas![ip].guia!.vago = v; })} />
                    <Campo id={`${p.id}-gbom`} rotulo="Resposta que ajuda" longo valor={p.guia.bom} aoMudar={(v) => mudar((c) => { c.etapas[ie].perguntas![ip].guia!.bom = v; })} />
                  </div>
                </div>
              )}
              {p.campos.map((cp, ic) => (
                <div key={cp.id} className="grid gap-3 rounded-[12px] bg-muted/30 p-3 md:grid-cols-2">
                  <Campo id={`${p.id}-${cp.id}-rotulo`} rotulo="Rótulo do campo" valor={cp.rotulo} aoMudar={(v) => mudar((c) => { c.etapas[ie].perguntas![ip].campos[ic].rotulo = v; })} />
                  <Campo id={`${p.id}-${cp.id}-exemplo`} rotulo="Exemplo" valor={cp.exemplo} aoMudar={(v) => mudar((c) => { c.etapas[ie].perguntas![ip].campos[ic].exemplo = v; })} />
                </div>
              ))}
            </fieldset>
          ))}

          <div className="sticky bottom-[calc(var(--barra-app,0px)+0.75rem)] flex flex-wrap items-center justify-end gap-3 rounded-[14px] border border-white/10 bg-card/90 p-3 backdrop-blur">
            <p id="editor-situacao" className="mr-auto text-sm text-muted-foreground" aria-live="polite">
              {comTraco ? "Há travessão em algum texto. Troque antes de salvar." : mudou ? "Há mudanças não salvas." : "Nada mudou."}
            </p>
            <Button variant="ghost" disabled={!mudou || salvando} onClick={() => setRascunho(structuredClone(q.data!.config))}>Desfazer</Button>
            <Button disabled={!mudou || comTraco || salvando} onClick={salvar}>
              {salvando && <Loader2 className="animate-spin" aria-hidden />}Salvar textos
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
