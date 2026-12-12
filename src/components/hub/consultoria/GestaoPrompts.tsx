import { useMemo, useState } from "react";
import { ChevronDown, Loader2, Plus, Power } from "lucide-react";
import { toast } from "sonner";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { dataHora } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { CHAVES_PROMPT, useAtivarPrompt, useNovaVersaoPrompt, usePrompts, type ChavePrompt, type LinhaPrompt } from "./dados";

// Prompts da IA (11/12/2026): o texto que cada etapa da IA recebe, com versão. Criar uma versão nova já a deixa ativa;
// as anteriores ficam no histórico e podem voltar a valer.
export function GestaoPrompts() {
  const consulta = usePrompts();
  const [chave, setChave] = useState<ChavePrompt>("conferencia");
  const porChave = useMemo(() => {
    const m = new Map<ChavePrompt, LinhaPrompt[]>();
    for (const p of consulta.data ?? []) m.set(p.chave, [...(m.get(p.chave) ?? []), p]);
    return m;
  }, [consulta.data]);

  if (consulta.isLoading) return <Carregando texto="Carregando os prompts" />;
  if (consulta.error) return <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />;

  const info = CHAVES_PROMPT.find((c) => c.chave === chave)!;
  const versoes = porChave.get(chave) ?? [];
  return (
    <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <nav aria-label="Etapas da IA" className="min-w-0">
        <h2 className="mb-2 text-sm font-medium text-muted-foreground">Etapas da IA</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {CHAVES_PROMPT.map((c) => {
            const ativa = (porChave.get(c.chave) ?? []).find((p) => p.ativo);
            return (
              <li key={c.chave}>
                <button type="button" onClick={() => setChave(c.chave)} aria-current={chave === c.chave ? "true" : undefined}
                  className={cn(CLASSE_CARD, "pressionavel w-full p-3 text-left transition-colors hover:border-white/25", chave === c.chave && "border-menta-500/50")}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{c.nome}</span>
                    {ativa ? <span className="shrink-0 text-xs tabular-nums text-muted-foreground">versão {ativa.versao}</span> : <Pilula tom="alerta">Sem prompt</Pilula>}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{c.uso}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <DetalhePrompt key={chave} chave={chave} nome={info.nome} uso={info.uso} versoes={versoes} />
    </div>
  );
}

function DetalhePrompt({ chave, nome, uso, versoes }: { chave: ChavePrompt; nome: string; uso: string; versoes: LinhaPrompt[] }) {
  const ativa = versoes.find((v) => v.ativo) ?? null;
  const nova = useNovaVersaoPrompt();
  const ativar = useAtivarPrompt();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState("");
  const [modelo, setModelo] = useState("");
  const [aberta, setAberta] = useState<number | null>(null);
  const proxima = (versoes[0]?.versao ?? 0) + 1;

  function comecar() {
    setTexto(ativa?.texto ?? versoes[0]?.texto ?? "");
    setModelo(ativa?.modelo ?? "");
    setEditando(true);
  }

  return (
    <div className="min-w-0 space-y-4">
      <section className={cn(CLASSE_CARD, "space-y-3 p-4")} aria-labelledby="prompt-titulo">
        <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h2 id="prompt-titulo" className="text-lg font-semibold">{nome}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{uso}</p>
            {ativa && (
              <p className="mt-1 text-xs text-muted-foreground">
                Versão {ativa.versao} ativa{ativa.modelo ? ` · modelo ${ativa.modelo}` : " · modelo padrão"} · {dataHora(ativa.updated_at)}{ativa.autor?.nome ? ` · ${ativa.autor.nome}` : ""}
              </p>
            )}
          </div>
          {!editando && <Button onClick={comecar}><Plus /> Nova versão</Button>}
        </header>

        {editando ? (
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            nova.mutate({ chave, versao: proxima, texto: texto.trim(), modelo: modelo.trim() || null }, {
              onSuccess: () => { toast.success(`Versão ${proxima} criada e ativa.`); setEditando(false); },
            });
          }}>
            <div className="space-y-1.5">
              <Label htmlFor="prompt-texto">Texto da versão {proxima}</Label>
              <Textarea id="prompt-texto" value={texto} onChange={(e) => setTexto(e.target.value)} rows={18} spellCheck={false}
                className="min-h-[20rem] font-mono text-[12.5px] leading-relaxed" />
              <p className="text-xs tabular-nums text-muted-foreground">{texto.length.toLocaleString("pt-BR")} caracteres</p>
            </div>
            <div className="space-y-1.5 md:w-80">
              <Label htmlFor="prompt-modelo">Modelo (opcional)</Label>
              <Input id="prompt-modelo" value={modelo} onChange={(e) => setModelo(e.target.value)} placeholder="Em branco usa o padrão da função" />
            </div>
            {/[\u2013\u2014]/.test(texto) && (
              <p role="alert" className="rounded-[10px] bg-warning/10 p-3 text-sm">O texto tem travessão ou meia-risca. A IA tende a repetir: troque por vírgula, dois-pontos ou ponto.</p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditando(false)} disabled={nova.isPending}>Cancelar</Button>
              <Button type="submit" disabled={texto.trim().length < 20 || nova.isPending}>
                {nova.isPending && <Loader2 className="animate-spin" />} Criar e ativar
              </Button>
            </div>
          </form>
        ) : ativa ? (
          <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap break-words rounded-[10px] bg-muted/60 p-3 font-mono text-[12.5px] leading-relaxed">{ativa.texto}</pre>
        ) : (
          <p className="rounded-[10px] border border-dashed border-white/15 p-4 text-sm text-muted-foreground">
            Nenhuma versão ativa. Sem prompt, esta etapa da IA não roda. Crie uma versão ou ative uma do histórico.
          </p>
        )}
      </section>

      <section className={cn(CLASSE_CARD, "p-4")} aria-labelledby="historico-titulo">
        <h3 id="historico-titulo" className="mb-3 font-semibold">Histórico</h3>
        {!versoes.length ? <p className="text-sm text-muted-foreground">Ainda não há versões desta etapa.</p> : (
          <ul className="divide-y divide-white/10">
            {versoes.map((v) => (
              <li key={v.versao} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" aria-expanded={aberta === v.versao} onClick={() => setAberta(aberta === v.versao ? null : v.versao)}
                    className="flex min-w-0 items-center gap-2 text-left text-sm">
                    <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", aberta === v.versao && "rotate-180")} aria-hidden />
                    <span className="font-medium tabular-nums">Versão {v.versao}</span>
                    <span className="truncate text-muted-foreground">{dataHora(v.updated_at)}{v.autor?.nome ? ` · ${v.autor.nome}` : ""}</span>
                  </button>
                  {v.ativo ? <Pilula tom="menta">Ativa</Pilula> : (
                    <Button variant="ghost" size="sm" disabled={ativar.isPending}
                      onClick={() => ativar.mutate({ chave, versao: v.versao }, { onSuccess: () => toast.success(`Versão ${v.versao} voltou a valer.`) })}>
                      <Power /> Ativar
                    </Button>
                  )}
                </div>
                {aberta === v.versao && (
                  <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-[10px] bg-muted/60 p-3 font-mono text-[12.5px]">{v.texto}</pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
