import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronRight, Plus, Search } from "lucide-react";
import { Chips } from "@/components/comum/Chips";
import { Vazio } from "@/components/comum/Estados";
import { normalizarBusca } from "@/components/comum/NavegacaoSecoes";
import { Pilula } from "@/components/comum/Selos";
import { TIPO_PROJETO, useCarteira, useConsultores, type ClienteDeParceiro, type ResumoCliente } from "@/components/carteira/dados";
import { DialogoCliente } from "@/components/carteira/dialogos";
import { Barra, CAMPO, LogoCliente, SinalDoCliente, TelaDaCarteira } from "@/components/carteira/pecas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { quandoCurto, valorEscrito } from "@/lib/carteira";
import { cn } from "@/lib/utils";

// A carteira (31/12/2026, migração 115). Pergunta: "Como está cada cliente e quem precisa de mim?". Os dois tipos de consultoria na mesma lista, com
// o nome de cada um: a integral abre aqui; a do cliente do parceiro abre na tela dela, que segue um plano pronto.
type Filtro = "todos" | "consultoria" | "crm" | "parceiro";
const ORDEM: Record<ResumoCliente["sinal"], number> = { parado: 0, atencao: 1, em_dia: 2, preparacao: 3, pausado: 4, encerrado: 5 };

export default function Clientes() {
  const { perfil } = useAuth();
  const ir = useNavigate();
  const q = useCarteira();
  const dir = !!perfil?.is_diretor;
  const consultores = useConsultores(dir);
  const [params, setParams] = useSearchParams();
  const [busca, setBusca] = useState("");
  const [novo, setNovo] = useState(params.get("novo") === "1");
  const filtro = (["consultoria", "crm", "parceiro"].includes(params.get("tipo") ?? "") ? params.get("tipo") : "todos") as Filtro;
  const quem = dir ? params.get("consultor") ?? "" : "";
  const por = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); n.delete("novo"); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  useEffect(() => { if (params.get("novo") === "1") setNovo(true); }, [params]);
  const termo = normalizarBusca(busca);
  const passa = (nome: string, c: { id?: string } | null) => (!termo || normalizarBusca(nome).includes(termo)) && (!quem || c?.id === quem);
  const base = (q.data?.integral ?? []).filter((c) => passa(`${c.empresa} ${c.segmento ?? ""} ${c.cidade ?? ""}`, c.consultor));
  const parceiros = (q.data?.de_parceiros ?? []).filter((c) => passa(`${c.empresa} ${c.parceiro}`, c.consultor));
  const integral = base.filter((c) => filtro === "todos" || c.tipo === filtro).sort((a, b) => ORDEM[a.sinal] - ORDEM[b.sinal] || a.empresa.localeCompare(b.empresa));
  const mostraParceiro = filtro === "todos" || filtro === "parceiro";
  const n = q.data ? q.data.integral.length + q.data.de_parceiros.length : 0;
  return (
    <TelaDaCarteira titulo="Clientes" descricao="Como está cada cliente, e quem precisa de mim?" consulta={q} blocos={["h-14", "h-96"]} acoes={<Button className="h-11 px-5" onClick={() => setNovo(true)}><Plus aria-hidden /> Novo cliente</Button>}>
      <DialogoCliente aberto={novo} fechar={() => { setNovo(false); por("novo", ""); }} aoCriar={(id) => ir(`/app/consultoria/clientes/${id}`)} />
      {!n ? <Vazio titulo="Nenhum cliente na carteira">Cadastre o primeiro em Novo cliente. Quem veio pela indicação de um parceiro aparece aqui sozinho quando o plano é publicado.</Vazio> : (
        <>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative sm:w-72"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente" aria-label="Buscar cliente" className="h-11 pl-9" /></div>
              {dir && <select aria-label="Consultor" className={cn(CAMPO, "sm:w-52")} value={quem} onChange={(e) => por("consultor", e.target.value)}><option value="">Todos os consultores</option>{(consultores.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>}
            </div>
            <Chips<Filtro> rotulo="Tipo" valor={filtro} onChange={(v) => por("tipo", v === "todos" ? "" : v)} opcoes={[
              { id: "todos", rotulo: "Todos", n: base.length + parceiros.length }, { id: "consultoria", rotulo: "Consultoria integral", n: base.filter((c) => c.tipo === "consultoria").length },
              { id: "crm", rotulo: "CRM", n: base.filter((c) => c.tipo === "crm").length }, { id: "parceiro", rotulo: "De parceiros", n: parceiros.length }]} />
          </div>
          {!integral.length && !(mostraParceiro && parceiros.length) && <Vazio titulo="Nenhum cliente com esse filtro">Limpe a busca ou escolha outro tipo.</Vazio>}
          {integral.length > 0 && <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{integral.map((c) => <Cartao key={c.id} c={c} dono={dir} />)}</ul>}
          {mostraParceiro && parceiros.length > 0 && (
            <section aria-labelledby="de-parceiros" className="mt-8">
              <h2 id="de-parceiros" className="px-1 text-lg font-semibold tracking-[-0.012em]">Clientes de parceiros</h2>
              <p className="mb-3 mt-0.5 px-1 text-sm text-muted-foreground">Seguem um plano pronto, com aulas próprias. É outra consultoria, em outra tela.</p>
              <ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">{parceiros.map((c) => <DoParceiro key={c.id} c={c} />)}</ul>
            </section>
          )}
        </>
      )}
    </TelaDaCarteira>
  );
}

function Cartao({ c, dono }: { c: ResumoCliente; dono: boolean }) {
  return (
    <li>
      <Link to={`/app/consultoria/clientes/${c.id}`} className="sombra-cartao pressionavel flex h-full flex-col rounded-[22px] border border-border bg-card p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5">
        <span className="flex items-start gap-3">
          <LogoCliente c={c} />
          <span className="min-w-0 flex-1"><span className="block break-words text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em]">{c.empresa}</span>
            <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">{[c.tipo === "crm" ? TIPO_PROJETO.crm : c.segmento ?? TIPO_PROJETO.consultoria, c.cidade].filter(Boolean).join(", ")}</span></span>
          <SinalDoCliente sinal={c.sinal} />
        </span>
        {(c.sinal === "parado" || c.sinal === "atencao") && c.motivos[0] && <span className="mt-3 block text-sm font-medium">{c.motivos[0]}{c.motivos.length > 1 && <span className="font-normal text-muted-foreground"> e mais {c.motivos.length - 1}</span>}</span>}
        <span className="mt-auto block pt-4">
          <span className="block text-sm">{c.passo ? c.passo.titulo : c.passos.total ? "Nenhuma etapa em andamento" : "Sem plano ainda"}</span>
          {c.passos.total > 0 && <span className="mt-2 flex items-center gap-3"><Barra pct={c.passos.pct ?? 0} rotulo="Etapas concluídas" className="flex-1" /><span className="text-xs tabular-nums text-muted-foreground">{c.passos.feitos} de {c.passos.total}</span></span>}
          <span className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[0.8125rem] text-muted-foreground">
            {c.proxima && <span className="tabular-nums">{quandoCurto(c.proxima.quando)}</span>}
            {c.numero && <span className="tabular-nums">{c.numero.nome}: {valorEscrito(c.numero.atual ?? c.numero.base, c.numero.unidade)}</span>}
            {dono && c.consultor && <span>{c.consultor.nome}</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}
function DoParceiro({ c }: { c: ClienteDeParceiro }) {
  return (
    <li><Link to={`/app/hub/empresas/${c.id}`} className="flex min-h-[4.25rem] items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <LogoCliente c={{ empresa: c.empresa, logo: c.logo, logo_url: null }} />
      <span className="min-w-0 flex-1"><span className="block break-words text-[0.9375rem] font-medium">{c.empresa}</span><span className="block text-[0.8125rem] text-muted-foreground">Indicado por {c.parceiro}. {c.tarefas.feitas} de {c.tarefas.total} tarefas feitas</span></span>
      {c.tarefas.atrasadas > 0 && <Pilula tom="alerta">{c.tarefas.atrasadas} atrasadas</Pilula>}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link></li>
  );
}
