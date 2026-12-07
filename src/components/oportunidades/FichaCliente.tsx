import { useEffect, useState, type ReactNode } from "react";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { dataHora } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { linhas, partes, useFicha, useSalvarFicha, type Ficha } from "./dados";

// Cartão do possível cliente (07/12/2026): o que a Wise sabe da empresa para vender. Preenchido a partir do diagnóstico,
// das conversas e das reuniões. Só a equipe interna vê.
export function FichaCliente({ id, podeEditar }: { id: string; podeEditar: boolean }) {
  const consulta = useFicha(id);
  const [editando, setEditando] = useState(false);
  const r = consulta.data;
  const f: Ficha = r?.ficha ?? {};
  const vazia = !r || (!r.resumo && !Object.keys(f).length);

  return (
    <section className={cn(CLASSE_CARD, "p-4 sm:p-5")} aria-labelledby="ficha-titulo">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 id="ficha-titulo" className="text-[1.0625rem] font-semibold">Cartão do cliente</h2>
          <p className="text-sm text-muted-foreground">Quem é, quem decide, os números, as dores e o que foi proposto.</p>
        </div>
        {podeEditar && !consulta.isLoading && !consulta.error && (
          <Button variant="outline" size="sm" onClick={() => setEditando(true)}><Pencil /> {vazia ? "Preencher" : "Editar"}</Button>
        )}
      </header>
      {consulta.isLoading ? <Carregando texto="Carregando o cartão" />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : vazia ? (
          <p className="rounded-[10px] border border-dashed p-4 text-sm text-muted-foreground">
            Ainda sem informações. Depois do primeiro contato ou da reunião de diagnóstico, preencha o cartão para quem pegar a venda saber o contexto.
          </p>
        ) : (
          <div className="space-y-5">
            {r?.resumo && <p className="max-w-[72ch] text-[0.9375rem] leading-relaxed">{r.resumo}</p>}
            <div className="grid gap-5 md:grid-cols-2">
              {(f.segmento || f.empresa || f.local || f.unidades?.length || f.sistemas?.length) && (
                <Bloco titulo="Empresa">
                  <dl className="space-y-1.5 text-sm">
                    {f.segmento && <Par rotulo="Segmento" valor={f.segmento} />}
                    {f.empresa && <Par rotulo="Estrutura" valor={f.empresa} />}
                    {f.local && <Par rotulo="Onde" valor={f.local} />}
                    {!!f.unidades?.length && <Par rotulo="Unidades" valor={f.unidades.join(", ")} />}
                    {!!f.sistemas?.length && <Par rotulo="Sistemas" valor={f.sistemas.join(", ")} />}
                  </dl>
                </Bloco>
              )}
              {!!f.decisores?.length && (
                <Bloco titulo="Quem decide e quem participa">
                  <ul className="space-y-1.5 text-sm">
                    {f.decisores.map((p, i) => (
                      <li key={i}><span className="font-medium">{p.nome}</span>{p.cargo ? `, ${p.cargo}` : ""}{p.papel && <span className="block text-xs text-muted-foreground">{p.papel}</span>}</li>
                    ))}
                  </ul>
                </Bloco>
              )}
            </div>
            {!!f.numeros?.length && (
              <Bloco titulo="Números que o cliente contou">
                <dl className="grid gap-x-5 gap-y-2 text-sm sm:grid-cols-2">
                  {f.numeros.map((n, i) => (
                    <div key={i} className="flex items-baseline justify-between gap-3 border-b border-dashed pb-1.5">
                      <dt className="text-muted-foreground">{n.rotulo}</dt>
                      <dd className="text-right font-medium tabular-nums">{n.valor}</dd>
                    </div>
                  ))}
                </dl>
              </Bloco>
            )}
            <div className="grid gap-5 md:grid-cols-2">
              {!!f.dores?.length && <Bloco titulo="Dores"><Lista itens={f.dores} /></Bloco>}
              {!!f.recomendacoes?.length && <Bloco titulo="O que a Wise recomendou"><Lista itens={f.recomendacoes} /></Bloco>}
            </div>
            {(f.proposta?.resumo || f.proposta?.opcoes?.length) && (
              <Bloco titulo={f.proposta.data ? `Proposta apresentada em ${f.proposta.data}` : "Proposta"}>
                {f.proposta.resumo && <p className="mb-2 text-sm">{f.proposta.resumo}</p>}
                {!!f.proposta.opcoes?.length && (
                  <ul className="divide-y rounded-[10px] border text-sm">
                    {f.proposta.opcoes.map((o, i) => (
                      <li key={i} className="flex items-baseline justify-between gap-3 px-3 py-2">
                        <span>{o.nome}</span><span className="shrink-0 font-semibold tabular-nums">{o.valor}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Bloco>
            )}
            <div className="grid gap-5 md:grid-cols-2">
              {!!f.dados_pedidos?.length && <Bloco titulo="Dados pedidos ao cliente"><Lista itens={f.dados_pedidos} /></Bloco>}
              {!!f.proximos_passos?.length && <Bloco titulo="Próximos passos combinados"><Lista itens={f.proximos_passos} /></Bloco>}
            </div>
            <p className="text-xs text-muted-foreground">
              {f.fonte ? `Fonte: ${f.fonte}. ` : ""}Atualizado em {dataHora(r!.atualizada_em)}{r?.autor?.nome ? ` por ${r.autor.nome}` : ""}.
            </p>
          </div>
        )}
      {podeEditar && <EditarFicha id={id} aberto={editando} onOpenChange={setEditando} resumo={r?.resumo ?? ""} ficha={f} />}
    </section>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{titulo}</h3>
      {children}
    </div>
  );
}
function Par({ rotulo, valor }: { rotulo: string; valor: string }) {
  return <div className="grid grid-cols-[6.5rem_1fr] gap-2"><dt className="text-muted-foreground">{rotulo}</dt><dd>{valor}</dd></div>;
}
function Lista({ itens }: { itens: string[] }) {
  return <ul className="list-disc space-y-1 pl-5 text-sm marker:text-muted-foreground">{itens.map((t, i) => <li key={i}>{t}</li>)}</ul>;
}

// Edição em texto simples: um item por linha; nas linhas com mais de um campo, os campos vão separados por barra vertical
const juntar = (l?: string[]) => (l ?? []).join("\n");
function EditarFicha({ id, aberto, onOpenChange, resumo, ficha }: { id: string; aberto: boolean; onOpenChange: (v: boolean) => void; resumo: string; ficha: Ficha }) {
  const salvar = useSalvarFicha(id);
  const inicial = () => ({
    resumo, segmento: ficha.segmento ?? "", empresa: ficha.empresa ?? "", local: ficha.local ?? "",
    unidades: (ficha.unidades ?? []).join(", "), sistemas: (ficha.sistemas ?? []).join(", "),
    decisores: (ficha.decisores ?? []).map((p) => [p.nome, p.cargo ?? "", p.papel ?? ""].join(" | ")).join("\n"),
    numeros: (ficha.numeros ?? []).map((n) => `${n.rotulo} | ${n.valor}`).join("\n"),
    dores: juntar(ficha.dores), recomendacoes: juntar(ficha.recomendacoes),
    proposta_data: ficha.proposta?.data ?? "", proposta_resumo: ficha.proposta?.resumo ?? "",
    opcoes: (ficha.proposta?.opcoes ?? []).map((o) => `${o.nome} | ${o.valor}`).join("\n"),
    dados_pedidos: juntar(ficha.dados_pedidos), proximos_passos: juntar(ficha.proximos_passos), fonte: ficha.fonte ?? "",
  });
  const [v, setV] = useState(inicial);
  useEffect(() => { if (aberto) setV(inicial()); }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof ReturnType<typeof inicial>) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  const lista = (t: string) => t.split(",").map((s) => s.trim()).filter(Boolean);
  const temTravessao = Object.values(v).some((t) => /[–—]/.test(t));

  function gravar() {
    const nova: Ficha = {
      segmento: v.segmento.trim() || undefined, empresa: v.empresa.trim() || undefined, local: v.local.trim() || undefined,
      unidades: lista(v.unidades), sistemas: lista(v.sistemas),
      decisores: linhas(v.decisores).map((l) => { const [nome, cargo, papel] = partes(l); return { nome, cargo: cargo || undefined, papel: papel || undefined }; }),
      numeros: linhas(v.numeros).map((l) => { const [rotulo, ...resto] = partes(l); return { rotulo, valor: resto.join(" | ") }; }),
      dores: linhas(v.dores), recomendacoes: linhas(v.recomendacoes),
      proposta: (v.proposta_resumo.trim() || v.opcoes.trim()) ? {
        data: v.proposta_data.trim() || undefined, resumo: v.proposta_resumo.trim() || undefined,
        opcoes: linhas(v.opcoes).map((l) => { const [nome, ...resto] = partes(l); return { nome, valor: resto.join(" | ") }; }),
      } : undefined,
      dados_pedidos: linhas(v.dados_pedidos), proximos_passos: linhas(v.proximos_passos), fonte: v.fonte.trim() || undefined,
    };
    const limpa = JSON.parse(JSON.stringify(nova, (_k, x) => (Array.isArray(x) && !x.length ? undefined : x)));
    salvar.mutate({ resumo: v.resumo, ficha: limpa }, { onSuccess: () => { toast.success("Cartão salvo."); onOpenChange(false); } });
  }

  const campo = (k: keyof ReturnType<typeof inicial>, rotulo: string, ajuda?: string, linhasN = 0) => (
    <div className="space-y-1.5">
      <Label htmlFor={`ficha-${k}`}>{rotulo}</Label>
      {linhasN ? <Textarea id={`ficha-${k}`} value={v[k]} onChange={set(k)} rows={linhasN} /> : <Input id={`ficha-${k}`} value={v[k]} onChange={set(k)} />}
      {ajuda && <p className="text-xs text-muted-foreground">{ajuda}</p>}
    </div>
  );
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cartão do cliente</DialogTitle>
          <DialogDescription>Um item por linha. Onde há mais de um campo na linha, separe com uma barra vertical ( | ).</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {campo("resumo", "Resumo", "Em duas ou três frases: quem é o cliente, o que precisa e em que pé está.", 3)}
          <div className="grid gap-4 sm:grid-cols-2">
            {campo("segmento", "Segmento")}
            {campo("local", "Onde")}
          </div>
          {campo("empresa", "Estrutura", "Ex.: grupo com 3 clínicas franqueadas, 4 sócios")}
          <div className="grid gap-4 sm:grid-cols-2">
            {campo("unidades", "Unidades", "Separadas por vírgula")}
            {campo("sistemas", "Sistemas", "Separados por vírgula")}
          </div>
          {campo("decisores", "Quem decide e quem participa", "Nome | cargo | papel na decisão", 4)}
          {campo("numeros", "Números", "O que medir | valor, como o cliente disse", 6)}
          {campo("dores", "Dores", undefined, 5)}
          {campo("recomendacoes", "O que a Wise recomendou", undefined, 4)}
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            {campo("proposta_data", "Proposta em")}
            {campo("proposta_resumo", "Resumo da proposta")}
          </div>
          {campo("opcoes", "Opções da proposta", "Opção | valor", 4)}
          {campo("dados_pedidos", "Dados pedidos ao cliente", undefined, 4)}
          {campo("proximos_passos", "Próximos passos combinados", undefined, 3)}
          {campo("fonte", "Fonte", "Ex.: transcrição do diagnóstico de 01/12/2026")}
          {temTravessao && <p role="alert" className="text-sm text-destructive">Troque o travessão por vírgula, dois pontos ou ponto.</p>}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={salvar.isPending || temTravessao} onClick={gravar}>{salvar.isPending && <Loader2 className="animate-spin" />} Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
