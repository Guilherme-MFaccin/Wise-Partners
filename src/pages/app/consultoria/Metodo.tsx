import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ChevronRight, CirclePlay, Search } from "lucide-react";
import { Vazio } from "@/components/comum/Estados";
import { normalizarBusca } from "@/components/comum/NavegacaoSecoes";
import { Segmentado } from "@/components/comum/Visoes";
import { useMetodo, type IndiceMetodo } from "@/components/carteira/dados";
import { Barra, CARTAO, TelaDaCarteira } from "@/components/carteira/pecas";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Input } from "@/components/ui/input";
import { minutosDaAula } from "@/lib/carteira";
import { cn } from "@/lib/utils";

// O método da Wise, para o consultor estudar (31/12/2026, migração 115). Pergunta: "O que eu preciso saber para conduzir este passo?". Tudo vem do
// banco, liberado só para consultor e Diretoria: nome de passo e de aula nunca entra no código do site.
type Aula = IndiceMetodo["aulas"][number];

export default function Metodo() {
  const q = useMetodo();
  const [params, setParams] = useSearchParams();
  const ver = params.get("ver") === "aulas" ? "aulas" : "passos";
  const [busca, setBusca] = useState("");
  const m = q.data;
  const termo = normalizarBusca(busca);
  const vistas = m?.aulas.filter((a) => a.visto).length ?? 0;
  const parada = m?.aulas.filter((a) => !a.visto && (a.parou ?? 0) > 20)[0];
  const seguinte = parada ?? m?.aulas.slice().sort((a, b) => a.fase - b.fase || a.ordem - b.ordem).find((a) => !a.visto);
  const achados = m && termo ? { passos: m.passos.filter((p) => normalizarBusca(`${p.titulo} ${p.objetivo}`).includes(termo)), aulas: m.aulas.filter((a) => normalizarBusca(`${a.titulo} ${a.resumo}`).includes(termo)) } : null;
  const fases = m ? [...new Map(m.aulas.map((a) => [a.fase, a.fase_nome])).entries()].sort((a, b) => a[0] - b[0]) : [];
  return (
    <TelaDaCarteira titulo="Método" descricao="O que eu preciso saber para conduzir cada etapa?" consulta={q} blocos={["h-32", "h-96"]}>
      {m && (!m.passos.length ? <Vazio titulo="O método ainda não foi carregado">Peça a quem cuida do portal para carregar os passos e as aulas.</Vazio> : (
        <div className="space-y-6">
          <section aria-label="Seu estudo" className={cn(CARTAO, "flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6")}>
            <div className="min-w-0 flex-1"><p className="text-[0.9375rem]"><strong className="font-semibold tabular-nums">{vistas} de {m.aulas.length}</strong> aulas vistas</p><Barra pct={(100 * vistas) / Math.max(1, m.aulas.length)} rotulo="Aulas vistas" className="mt-2 max-w-md" /></div>
            {seguinte && <Link to={`/app/consultoria/metodo/aula/${seguinte.codigo}`} className="pressionavel flex min-h-12 items-center gap-3 rounded-[14px] bg-primary px-4 py-2.5 text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-sm">
              <CirclePlay className="size-5 shrink-0" aria-hidden /><span className="min-w-0"><span className="block text-xs font-medium">{parada ? "Continuar de onde parou" : "Próxima aula"}</span><span className="block truncate text-[0.9375rem] font-semibold">{seguinte.titulo}</span></span></Link>}
          </section>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Segmentado rotulo="Ver por" valor={ver} onChange={(v) => setParams(v === "aulas" ? { ver: "aulas" } : {}, { replace: true })} opcoes={[{ id: "passos", rotulo: "Etapas" }, { id: "aulas", rotulo: "Aulas" }]} className="[&>button]:min-h-10" />
            <div className="relative sm:w-72"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar assunto" aria-label="Buscar no método" className="h-11 pl-9" /></div>
          </div>
          {achados ? (!achados.passos.length && !achados.aulas.length ? <Vazio titulo="Nada com esse nome">Tente outra palavra, como meta, funil ou comissão.</Vazio> : (
            <div className="space-y-5">{achados.passos.length > 0 && <Lista><>{achados.passos.map((p) => <Passo key={p.n} p={p} />)}</></Lista>}{achados.aulas.length > 0 && <Lista><>{achados.aulas.map((a) => <LinhaAula key={a.codigo} a={a} />)}</></Lista>}</div>
          )) : ver === "passos" ? (
            <div className="gap-6 lg:columns-2 [&>*]:mb-7 [&>*]:break-inside-avoid">
              {m.pilares.filter((x) => m.passos.some((p) => p.pilar === x.n)).map((x) => (
                <section key={x.n} aria-label={x.nome}><h2 className="px-1 text-[1.0625rem] font-semibold tracking-[-0.01em]">{x.nome}</h2>{x.o_que_e && <p className="mb-2.5 mt-0.5 max-w-[60ch] px-1 text-sm leading-relaxed text-muted-foreground">{x.o_que_e}</p>}
                  <Lista>{m.passos.filter((p) => p.pilar === x.n).map((p) => <Passo key={p.n} p={p} />)}</Lista></section>
              ))}
            </div>
          ) : (
            <Dobras>{fases.map(([f, nome]) => { const l = m.aulas.filter((a) => a.fase === f).sort((a, b) => a.ordem - b.ordem); return (
              <Dobra key={f} titulo={`${nome} (${l.filter((a) => a.visto).length} de ${l.length})`} aberta={l.some((a) => a.codigo === seguinte?.codigo)}><ul className="-mx-4 -mb-4 divide-y divide-border border-t border-border text-foreground">{l.map((a) => <LinhaAula key={a.codigo} a={a} />)}</ul></Dobra>); })}</Dobras>
          )}
        </div>
      ))}
    </TelaDaCarteira>
  );
}
const Lista = ({ children }: { children: React.ReactNode }) => <ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">{children}</ul>;
function Passo({ p }: { p: IndiceMetodo["passos"][number] }) {
  return (
    <li><Link to={`/app/consultoria/metodo/${p.n}`} className="flex min-h-[4.25rem] items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold tabular-nums">{p.n}</span>
      <span className="min-w-0 flex-1"><span className="block break-words text-[0.9375rem] font-medium leading-snug">{p.titulo}</span><span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">{p.aulas ? `${p.vistas} de ${p.aulas} aulas vistas` : "Sem aula própria"}</span></span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link></li>
  );
}
function LinhaAula({ a }: { a: Aula }) {
  return (
    <li><Link to={`/app/consultoria/metodo/aula/${a.codigo}`} className="flex min-h-[3.75rem] items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      {a.visto ? <Check className="size-5 shrink-0 text-menta-400" aria-label="Já vista" /> : <CirclePlay className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
      <span className="min-w-0 flex-1"><span className="block break-words text-[0.9375rem] font-medium leading-snug">{a.titulo}</span><span className="mt-0.5 line-clamp-2 block text-[0.8125rem] leading-snug text-muted-foreground">{a.resumo}</span></span>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{minutosDaAula(a.segundos)}</span>
    </Link></li>
  );
}
