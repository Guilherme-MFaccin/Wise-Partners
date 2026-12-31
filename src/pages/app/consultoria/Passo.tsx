import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { MOMENTO, QUEM, usePasso, type Material, type PassoMetodo } from "@/components/carteira/dados";
import { AulasDaTarefa, CARTAO, Secao, TelaDaCarteira } from "@/components/carteira/pecas";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Uma etapa do método, do jeito de conduzir (31/12/2026, migração 115). Pergunta: "Como eu conduzo esta etapa, do preparo à entrega?".
export default function Passo() {
  const { passo } = useParams();
  const q = usePasso(Number(passo));
  const p = q.data;
  return (
    <div>
      <Voltar to="/app/consultoria/metodo" rotulo="Método" />
      <TelaDaCarteira titulo={p?.titulo ?? "Etapa"} descricao={p?.objetivo} consulta={q} blocos={["h-40", "h-96"]}>
        {!p ? <Vazio titulo="Etapa não encontrada">Volte ao Método e escolha outra.</Vazio> : (
          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <div className="space-y-7">
              {(p.conteudo.por_que || p.conteudo.pronto_quando.length > 0) && (
                <section className={cn(CARTAO, "p-5 sm:p-6")}>
                  {p.conteudo.por_que && <><h2 className="text-[1.0625rem] font-semibold">Por que esta etapa existe</h2><p className="mt-1.5 max-w-[68ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{p.conteudo.por_que}</p></>}
                  {p.conteudo.pronto_quando.length > 0 && <><h2 className="mt-5 text-[1.0625rem] font-semibold first:mt-0">Está pronta quando</h2><Topicos itens={p.conteudo.pronto_quando} /></>}
                </section>
              )}
              <Encontros p={p} />
            </div>
            <div className="space-y-7">
              {p.aulas.length > 0 && <Secao titulo="Aulas desta etapa"><AulasDaTarefa codigos={p.aulas.map((a) => a.codigo)} /></Secao>}
              {p.conteudo.materiais.length > 0 && <Secao titulo="Modelos para usar"><Materiais itens={p.conteudo.materiais} /></Secao>}
              <Dobras>
                {p.conteudo.perguntas.length > 0 && <Dobra titulo="O que perguntar ao cliente"><Topicos itens={p.conteudo.perguntas} /></Dobra>}
                {p.conteudo.indicadores.length > 0 && <Dobra titulo="O que medir"><Topicos itens={p.conteudo.indicadores} /></Dobra>}
                {p.conteudo.riscos.length > 0 && <Dobra titulo="O que costuma dar errado"><Topicos itens={p.conteudo.riscos} /></Dobra>}
                {p.depende.length > 0 && <Dobra titulo="O que vem antes"><ul className="space-y-1">{p.depende.map((d) => <li key={d.n}><Link className="inline-flex min-h-11 items-center font-medium text-foreground underline-offset-4 hover:underline" to={`/app/consultoria/metodo/${d.n}`}>{d.titulo}</Link></li>)}</ul></Dobra>}
              </Dobras>
              {p.clientes.length > 0 && <Secao titulo="Clientes nesta etapa agora"><ul className="divide-y divide-border overflow-hidden rounded-[18px] border border-border bg-card">{p.clientes.map((c) => <li key={c.id}><Link className="flex min-h-12 items-center px-4 text-[0.9375rem] font-medium hover:bg-muted/60" to={`/app/consultoria/clientes/${c.id}`}>{c.empresa}</Link></li>)}</ul></Secao>}
            </div>
          </div>
        )}
      </TelaDaCarteira>
    </div>
  );
}
export const Voltar = ({ to, rotulo }: { to: string; rotulo: string }) => <Link to={to} className="-ml-1 mb-1 inline-flex min-h-11 items-center gap-1 text-[0.9375rem] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ChevronLeft className="size-4" aria-hidden /> {rotulo}</Link>;
export const Topicos = ({ itens }: { itens: string[] }) => <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[0.9375rem] leading-relaxed marker:text-muted-foreground">{itens.map((x, i) => <li key={i} className="pl-0.5">{x}</li>)}</ul>;
export function Materiais({ itens }: { itens: Material[] }) {
  const [todos, setTodos] = useState(false);
  const lista = todos || itens.length <= 6 ? itens : itens.slice(0, 5);
  return (
  <><ul className="divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-card">{lista.map((x) => (
    <li key={x.url}><a href={/^https:\/\//.test(x.url) ? x.url : undefined} target="_blank" rel="noreferrer" className="flex min-h-[3.25rem] items-center gap-3 px-3.5 py-2.5 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <span className="min-w-0 flex-1"><span className="block text-sm font-medium leading-snug">{x.nome}<span className="sr-only"> (abre em outra aba)</span></span>{x.para_que && <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{x.para_que}</span>}</span><ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden /></a></li>))}</ul>
  {lista.length < itens.length && <Button variant="ghost" className="mt-1 h-11" onClick={() => setTodos(true)}>Ver mais {itens.length - lista.length}</Button>}</>
  );
}
function Encontros({ p }: { p: PassoMetodo }) {
  const encontros = [...new Set(p.tarefas.map((t) => t.encontro))].sort((a, b) => a - b);
  return (
    <>{encontros.map((e) => (
      <Secao key={e} titulo={encontros.length > 1 ? `Reunião ${e}` : "Do preparo à entrega"}>
        <div className="space-y-4">
          {(["antes", "reuniao", "depois"] as const).map((momento) => {
            const l = p.tarefas.filter((t) => t.encontro === e && t.momento === momento);
            return l.length > 0 && (
              <div key={momento}><h3 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">{MOMENTO[momento]}</h3>
                <Dobras>{l.map((t) => (
                  <Dobra key={t.id} titulo={t.titulo}>
                    <p className="flex flex-wrap gap-2"><Pilula tom={t.quem === "cliente" ? "info" : t.quem === "juntos" ? "menta" : "neutro"}>{QUEM[t.quem]}</Pilula>{t.sugestao && <Pilula tom="alerta">Sugestão, ainda sem aula</Pilula>}</p>
                    {t.como_fazer.length > 0 && <Topicos itens={t.como_fazer} />}
                    {t.entregavel && <p className="mt-3">No fim, existe: <span className="font-medium text-foreground">{t.entregavel}</span></p>}
                    {t.para_o_cliente && <p className="mt-3">O cliente lê: <span className="text-foreground">{t.para_o_cliente}</span></p>}
                    {t.aulas.length > 0 && <div className="mt-3 text-foreground"><AulasDaTarefa codigos={t.aulas} /></div>}
                  </Dobra>
                ))}</Dobras></div>
            );
          })}
        </div>
      </Secao>
    ))}</>
  );
}
