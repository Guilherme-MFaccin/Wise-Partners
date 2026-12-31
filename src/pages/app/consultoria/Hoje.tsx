import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BellRing, CalendarClock, CalendarPlus, ChevronRight, ClipboardCheck, ClipboardList, Gauge, ListTodo, Map, MessageSquarePlus, Send, type LucideIcon } from "lucide-react";
import { Pilula } from "@/components/comum/Selos";
import { useConsultores, useHoje, type Hoje as Dia } from "@/components/carteira/dados";
import { CAMPO, CARTAO, LogoCliente, Secao, TelaDaCarteira } from "@/components/carteira/pecas";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { horaDe, nomeDaReuniao, quandoCurto } from "@/lib/carteira";
import { diaCurto } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Hoje, da consultoria integral (31/12/2026, migração 115). Pergunta: "O que eu faço agora pelos meus clientes?". Primeiro a próxima reunião e o
// quanto do preparo já andou; depois a lista do que precisa de alguém, na ordem de fazer. O banco entrega a lista pronta.
type Item = Dia["fazer"][number];
const PARA: Record<Item["tipo"], { icone: LucideIcon; to: (i: Item) => string }> = {
  registrar: { icone: ClipboardCheck, to: (i) => `/app/consultoria/clientes/${i.projeto}/reuniao/${i.alvo}?ver=depois` }, resumo: { icone: Send, to: (i) => `/app/consultoria/clientes/${i.projeto}/reuniao/${i.alvo}?ver=depois` },
  tarefa: { icone: ListTodo, to: (i) => `/app/consultoria/clientes/${i.projeto}?ver=tarefas&tarefa=${i.alvo}` }, cobrar: { icone: BellRing, to: (i) => `/app/consultoria/clientes/${i.projeto}?ver=tarefas&de=cliente` },
  pedido: { icone: MessageSquarePlus, to: (i) => i.alvo ? `/app/consultoria/clientes/${i.projeto}/reuniao/${i.alvo}?ver=antes` : `/app/consultoria/clientes/${i.projeto}?ver=reunioes&marcar=1` },
  marcar: { icone: CalendarPlus, to: (i) => `/app/consultoria/clientes/${i.projeto}?ver=reunioes&marcar=1` }, diagnostico: { icone: ClipboardList, to: (i) => `/app/consultoria/clientes/${i.projeto}?ver=diagnostico` },
  plano: { icone: Map, to: (i) => `/app/consultoria/clientes/${i.projeto}?ver=plano` }, medir: { icone: Gauge, to: (i) => `/app/consultoria/clientes/${i.projeto}?ver=numeros` },
};

export default function Hoje() {
  const { perfil } = useAuth();
  const [params, setParams] = useSearchParams();
  const dir = !!perfil?.is_diretor;
  const quem = dir ? params.get("consultor") ?? "" : "";
  const q = useHoje(quem || undefined);
  const consultores = useConsultores(dir);
  const [tudo, setTudo] = useState(false);
  const d = q.data;
  const nome = (perfil?.nome ?? "").split(" ")[0];
  const lista = d ? (tudo ? d.fazer : d.fazer.slice(0, 8)) : [];
  const [primeira, ...outras] = d?.reunioes ?? [];
  return (
    <TelaDaCarteira titulo={dir ? "Hoje na consultoria" : `Olá, ${nome}`} descricao={dir ? "O que precisa de alguém hoje, em todas as carteiras?" : "O que eu faço agora pelos meus clientes?"} consulta={q} blocos={["h-40", "h-80"]}
      acoes={dir && <select aria-label="Ver a carteira de" className={cn(CAMPO, "sm:w-56")} value={quem} onChange={(e) => setParams(e.target.value ? { consultor: e.target.value } : {}, { replace: true })}>
        <option value="">Todos os consultores</option>{(consultores.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>}>
      {d && (!d.clientes ? (
        <section className={cn(CARTAO, "p-6 sm:p-8")}>
          <h2 className="text-xl font-semibold tracking-[-0.018em]">Nenhum cliente na carteira ainda</h2>
          <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Cadastre o primeiro cliente. Depois é marcar a reunião de diagnóstico, e o portal vai dizendo o próximo passo.</p>
          <Button asChild className="mt-5 h-12 px-6"><Link to="/app/consultoria/clientes?novo=1">Cadastrar cliente</Link></Button>
        </section>
      ) : (
        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="space-y-7">
            {primeira && (
              <section aria-label="Próxima reunião" className={cn(CARTAO, "p-5 sm:p-7")}>
                <p className="text-[0.9375rem] font-medium text-muted-foreground">{primeira.dia === d.hoje ? `Hoje, às ${horaDe(primeira.quando)}` : `Próxima reunião: ${quandoCurto(primeira.quando)}`}</p>
                <div className="mt-3 flex items-center gap-4">
                  <LogoCliente c={primeira} tamanho="lg" />
                  <div className="min-w-0"><h2 className="break-words text-2xl font-semibold leading-tight tracking-[-0.02em]">{primeira.empresa}</h2><p className="mt-0.5 text-sm text-muted-foreground">{nomeDaReuniao(primeira)}{dir ? `, com ${primeira.consultor}` : ""}</p></div>
                </div>
                <p className="mt-4 text-[0.9375rem]">{primeira.preparo.total ? (primeira.preparo.feitas === primeira.preparo.total ? "O preparo está completo." : `Preparo: ${primeira.preparo.feitas} de ${primeira.preparo.total} ${primeira.preparo.total === 1 ? "tarefa feita" : "tarefas feitas"}.`) : "Ainda não há preparo ligado a esta reunião."}{!primeira.pauta && " Falta escrever a pauta."}</p>
                <Button asChild size="lg" className="mt-5 h-12 w-full text-base sm:w-auto sm:px-8"><Link to={`/app/consultoria/clientes/${primeira.projeto}/reuniao/${primeira.id}`}>Preparar a reunião</Link></Button>
              </section>
            )}
            <Secao titulo="O que fazer" detalhe={d.fazer.length ? undefined : "Nada esperando por você."}>
              {d.fazer.length > 0 && (
                <ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">
                  {lista.map((i, k) => {
                    const p = PARA[i.tipo];
                    return (
                      <li key={`${i.tipo}${i.alvo ?? i.projeto}${k}`}>
                        <Link to={p.to(i)} className="flex min-h-[4.25rem] items-center gap-3 px-4 py-3 transition-colors duration-100 hover:bg-muted/60 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                          <LogoCliente c={i} />
                          <span className="min-w-0 flex-1">
                            <span className="block break-words text-[0.9375rem] font-medium leading-snug">{i.titulo}</span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-muted-foreground"><p.icone className="size-3.5" aria-hidden />{i.empresa}{dir && !quem ? `, ${i.consultor}` : ""}{i.quando && i.tipo === "tarefa" && <span className={cn("tabular-nums", i.atrasada && "font-semibold text-red-300")}>{i.atrasada ? "venceu " : "até "}{diaCurto(i.quando, d.hoje)}</span>}</span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              {d.fazer.length > 8 && <Button variant="ghost" className="mt-2 h-11" aria-expanded={tudo} onClick={() => setTudo((v) => !v)}>{tudo ? "Mostrar menos" : `Ver mais ${d.fazer.length - 8}`}</Button>}
            </Secao>
          </div>
          <Secao titulo="Próximos 7 dias" className="lg:sticky lg:top-6">
            {!d.reunioes.length ? <p className="rounded-[18px] border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">Nenhuma reunião marcada nos próximos 7 dias.</p>
              : <ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">
                {[primeira, ...outras].map((r) => (
                  <li key={r.id}><Link to={`/app/consultoria/clientes/${r.projeto}/reuniao/${r.id}`} className="flex min-h-[4rem] items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                    <CalendarClock className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[0.9375rem] font-medium">{r.empresa}</span><span className="block text-[0.8125rem] tabular-nums text-muted-foreground">{quandoCurto(r.quando)}{dir && !quem ? `, ${r.consultor}` : ""}</span></span>
                    {r.preparo.total > 0 && <Pilula tom={r.preparo.feitas === r.preparo.total ? "menta" : "neutro"}>{r.preparo.feitas} de {r.preparo.total}</Pilula>}
                  </Link></li>
                ))}
              </ul>}
            <Button asChild variant="outline" className="mt-3 h-11 w-full"><Link to="/app/consultoria/clientes">Ver todos os clientes</Link></Button>
          </Secao>
        </div>
      ))}
    </TelaDaCarteira>
  );
}
