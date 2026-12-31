import { Link } from "react-router-dom";
import { ChevronRight, LifeBuoy } from "lucide-react";
import { Vazio } from "@/components/comum/Estados";
import { SINAL, useCarteira, useConsultores, type Consultor, type ResumoCliente } from "@/components/carteira/dados";
import { Barra, CARTAO, LogoCliente, Secao, SinalDoCliente, TelaDaCarteira } from "@/components/carteira/pecas";
import { useAuth } from "@/hooks/useAuth";
import { data } from "@/lib/formato";
import { cn } from "@/lib/utils";

// A visão da Diretoria (31/12/2026, migração 115) e a primeira tela dela. Pergunta: "Como está cada carteira, e quem precisa de mim?". Primeiro quem
// pediu ajuda, depois os clientes que pedem atenção em todas as carteiras, depois cada consultor. O sinal de cada cliente sai de regras
// à vista (sem reunião, tarefa vencida, contrato no fim), nunca de uma nota sem explicação.
const COR = { parado: "bg-destructive", atencao: "bg-warning", em_dia: "bg-menta-500", preparacao: "bg-sky-300", pausado: "bg-foreground/30", encerrado: "bg-foreground/15" } as const;
const PLURAL = { parado: "parados", atencao: "pedem atenção", em_dia: "em dia", preparacao: "em preparação", pausado: "pausados", encerrado: "encerrados" } as const;
export default function Consultores() {
  const { perfil } = useAuth();
  const dir = !!perfil?.is_diretor;
  const q = useConsultores(dir);
  const l = q.data ?? [];
  const lista = useCarteira();
  const alerta = (lista.data?.integral ?? []).filter((c) => c.sinal === "parado" || c.sinal === "atencao").sort((a, b) => Number(b.sinal === "parado") - Number(a.sinal === "parado") || a.empresa.localeCompare(b.empresa));
  const pedidos = l.flatMap((c) => (c.ajuda ?? []).map((a) => ({ ...a, consultor: c.nome }))).sort((a, b) => a.data.localeCompare(b.data));
  if (!dir) return <TelaDaCarteira titulo="Carteiras"><Vazio titulo="Só para a Diretoria">Aqui ficam as carteiras de todos os consultores.</Vazio></TelaDaCarteira>;
  return (
    <TelaDaCarteira titulo="Carteiras" descricao="Como está cada carteira, e quem precisa de mim?" consulta={q} blocos={["h-32", "h-72"]}>
      {!l.length ? <Vazio titulo="Nenhum consultor marcado">Em Usuários, edite a conta da pessoa e ligue a opção Consultor.</Vazio> : (
        <div className="space-y-8">
          {pedidos.length > 0 && <Secao titulo="Pediram a sua ajuda"><ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">{pedidos.map((a) => (
            <li key={a.id}><Link to={`/app/consultoria/clientes/${a.projeto}`} className="flex min-h-[4.25rem] items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><LifeBuoy className="size-5 shrink-0 text-warning" aria-hidden /><span className="min-w-0 flex-1"><span className="block text-[0.9375rem] font-medium">{a.empresa}</span><span className="block text-sm text-muted-foreground">{a.texto}</span><span className="block text-xs text-muted-foreground">{a.consultor}, {data(a.data)}</span></span><ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>
          ))}</ul></Secao>}
          {alerta.length > 0 && <Secao titulo="Clientes que pedem atenção" detalhe="De todas as carteiras, com o motivo."><ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">{alerta.slice(0, 6).map((c) => <Alerta key={c.id} c={c} />)}</ul>
            {alerta.length > 6 && <Link to="/app/consultoria/clientes" className="mt-1 inline-flex min-h-11 items-center px-1 text-[0.9375rem] font-semibold underline-offset-4 hover:underline">Ver os {alerta.length}</Link>}</Secao>}
          {lista.error && <p className="text-sm text-muted-foreground">Não deu para ler os clientes que pedem atenção. <button type="button" className="min-h-11 font-medium underline underline-offset-4" onClick={() => void lista.refetch()}>Tentar de novo</button></p>}
          <Secao titulo="Por consultor"><ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{l.map((c) => <Cartao key={c.id} c={c} />)}</ul></Secao>
        </div>
      )}
    </TelaDaCarteira>
  );
}
function Alerta({ c }: { c: ResumoCliente }) {
  return (
    <li><Link to={`/app/consultoria/clientes/${c.id}`} className="flex min-h-[4.25rem] items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <LogoCliente c={c} />
      <span className="min-w-0 flex-1"><span className="block break-words text-[0.9375rem] font-medium">{c.empresa}</span><span className="block text-sm text-muted-foreground">{[c.motivos.slice(0, 2).join(". "), c.consultor?.nome].filter(Boolean).join(". ")}</span></span>
      <SinalDoCliente sinal={c.sinal} /><ChevronRight className="size-4 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden />
    </Link></li>
  );
}
function Cartao({ c }: { c: Consultor }) {
  const sinais = (Object.keys(SINAL) as (keyof typeof SINAL)[]).map((k) => ({ k, n: c.sinais?.[k] ?? 0 })).filter((x) => x.n > 0);
  const total = sinais.reduce((a, x) => a + x.n, 0);
  return (
    <li className={cn(CARTAO, "flex flex-col p-5 sm:p-6")}>
      <h3 className="text-xl font-semibold tracking-[-0.018em]">{c.nome}</h3>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">{c.ativos ? `${c.ativos} ${c.ativos === 1 ? "cliente ativo" : "clientes ativos"}` : "Nenhum cliente ativo cadastrado"}</p>
      {total > 0 && <>
        <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>{sinais.map((x) => <span key={x.k} className={COR[x.k]} style={{ flex: x.n }} />)}</div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">{sinais.map((x) => <li key={x.k} className="flex items-center gap-2"><span className={cn("size-2.5 rounded-full", COR[x.k])} aria-hidden /><span className="tabular-nums">{x.n}</span> {x.n > 1 ? PLURAL[x.k] : SINAL[x.k].rotulo.toLowerCase()}</li>)}</ul></>}
      <dl className="mt-5 grid gap-2.5 text-[0.9375rem]">
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Reuniões feitas em 30 dias</dt><dd className="font-semibold tabular-nums">{c.reunioes_30 ?? 0}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Tarefas do consultor atrasadas</dt><dd className="font-semibold tabular-nums">{c.atrasadas ?? 0}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Aulas do método vistas</dt><dd className="font-semibold tabular-nums">{c.aulas_vistas ?? 0} de {c.aulas ?? 0}</dd></div>
      </dl>
      <Barra pct={(100 * (c.aulas_vistas ?? 0)) / Math.max(1, c.aulas ?? 1)} rotulo={`Estudo de ${c.nome}`} className="mt-2.5" />
      <div className="mt-auto flex flex-wrap gap-x-5 pt-4 text-[0.9375rem] font-semibold"><Link className="inline-flex min-h-11 items-center underline-offset-4 hover:underline" to={`/app/consultoria/clientes?consultor=${c.id}`}>Ver a carteira</Link><Link className="inline-flex min-h-11 items-center underline-offset-4 hover:underline" to={`/app/consultoria?consultor=${c.id}`}>O que tem para hoje</Link></div>
    </li>
  );
}
