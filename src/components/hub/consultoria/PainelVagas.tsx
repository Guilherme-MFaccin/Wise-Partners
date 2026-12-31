import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Bloco } from "@/components/kit/Esqueleto";
import { Folha } from "@/components/kit/Folha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { data } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { passoDaVaga, pedePasso, SITUACAO_VAGA, useComecarContagem, useNovoPrazo, useVagasPainel, type PainelDasVagas, type Vaga } from "./vagas";

// As vagas da consultoria sem custo, no alto da lista (01/2027). Responde "quantas restam e quem precisa andar?".
// A Diretoria vê tudo e não mexe: começar a contagem e dar novo prazo são do gerente.
export function PainelVagas() {
  const { cuidaDaRotina } = useAuth();
  const q = useVagasPainel();
  if (q.isLoading) return <div role="status" aria-label="Carregando as vagas" className="mb-6"><Bloco className="h-52" /></div>;
  if ((q.error as { code?: string } | null)?.code === "42501") return null;
  if (q.error) return <div className="mb-6"><ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>;
  if (!q.data) return null;
  return <Painel p={q.data} gerente={cuidaDaRotina} />;
}

function Painel({ p, gerente }: { p: PainelDasVagas; gerente: boolean }) {
  const [comecar, setComecar] = useState(false);
  const andando = p.lista.filter(pedePasso), feitos = p.lista.filter((v) => !pedePasso(v));
  const numeros: [string, number][] = [["Usadas", p.usadas], ["Reservadas", p.reservadas], ["Na fila", p.fila], ["Viraram venda", p.vendas]];
  return (
    <section aria-labelledby="t-vagas" className="sombra-cartao mb-8 overflow-hidden rounded-[22px] border border-border bg-card">
      <div className="p-5 sm:p-7">
        <h2 id="t-vagas" className="text-lg font-semibold tracking-[-0.012em]">Vagas da consultoria sem custo</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-[auto_1fr] md:items-end md:gap-12">
          <p className="flex items-baseline gap-2.5">
            <span className="font-display text-6xl font-bold leading-none tracking-[-0.04em] tabular-nums">{p.restam}</span>
            <span className="text-[0.9375rem] text-muted-foreground">{p.restam === 1 ? "resta" : "restam"} de {p.total}</span>
          </p>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {numeros.map(([r, v]) => (
              <div key={r} className="flex flex-col-reverse">
                <dt className="text-[0.8125rem] leading-snug text-muted-foreground">{r}</dt>
                <dd className={cn("text-2xl font-semibold tabular-nums tracking-[-0.02em]", !v && "text-muted-foreground")}>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        {p.valendo ? (
          <p className="mt-5 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
            Contando desde {data(p.valendo_desde)}{p.parecer && `, parecer ${p.parecer}`}. A vaga é usada quando o diagnóstico é concluído e a empresa aceita a pesquisa.
          </p>
        ) : (
          <div className="mt-5 flex flex-col gap-4 rounded-[16px] bg-muted/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-[62ch] text-sm leading-relaxed">
              <strong className="font-semibold">{p.valendo_desde ? `A contagem começa em ${data(p.valendo_desde)}.` : "A contagem ainda não começou."}</strong>{" "}
              O que existe hoje é piloto e não ocupa vaga.{!p.valendo_desde && " Ela começa quando o comitê de ética aprovar a pesquisa."}
            </p>
            {gerente && p.pode_comecar && !p.valendo_desde && <Button className="h-11 shrink-0" onClick={() => setComecar(true)}>Começar a contar as {p.total} vagas</Button>}
          </div>
        )}
      </div>

      <div className="border-t border-border">
        {andando.length ? <ul className="divide-y divide-border">{andando.map((v) => <LinhaVaga key={v.indicacao_id} v={v} gerente={gerente} />)}</ul>
          : <p className="px-5 py-4 text-sm text-muted-foreground sm:px-7">Nenhuma empresa espera a reunião agora.</p>}
      </div>
      {feitos.length > 0 && (
        <Dobras className="rounded-none border-x-0 border-b-0 [&>details>div]:px-0 [&>details>div]:pb-0 [&>details>div]:text-foreground [&_summary]:sm:px-7 [&_summary]:px-5">
          <Dobra titulo={`Já passaram pelo diagnóstico (${feitos.length})`}><ul className="divide-y divide-border border-t border-border">{feitos.map((v) => <LinhaVaga key={v.indicacao_id} v={v} gerente={gerente} />)}</ul></Dobra>
        </Dobras>
      )}
      {comecar && <Comecar total={p.total} aoFechar={() => setComecar(false)} />}
    </section>
  );
}

function LinhaVaga({ v, gerente }: { v: Vaga; gerente: boolean }) {
  const prazo = useNovoPrazo();
  const s = SITUACAO_VAGA[v.situacao];
  const cartao = `/app/oportunidades/o/${v.indicacao_id}`;
  const destino = gerente && v.situacao === "a_concluir" ? `${cartao}?aba=diagnostico` : v.empresa_id && !pedePasso(v) ? `/app/hub/empresas/${v.empresa_id}` : cartao;
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-5 sm:px-7">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="min-w-0 break-words text-[0.9375rem] font-medium leading-snug">{v.empresa}</span>
          <Pilula tom={s.tom}>{s.rotulo}</Pilula>
          {v.virou_venda && <Pilula tom="menta">Virou venda</Pilula>}
        </p>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">{passoDaVaga(v)} Indicada por {v.parceiro}.</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {gerente && v.situacao === "prazo_vencido" && (
          <Button variant="outline" className="h-11" disabled={prazo.isPending}
            onClick={() => prazo.mutate(v.indicacao_id, { onSuccess: () => toast.success(`${v.empresa} voltou para a fila, com mais 10 dias úteis.`) })}>
            {prazo.isPending && <Loader2 className="animate-spin" aria-hidden />} Dar mais 10 dias úteis
          </Button>
        )}
        <Button asChild variant={gerente && v.situacao === "a_concluir" ? "default" : "ghost"} className={cn("h-11", !(gerente && v.situacao === "a_concluir") && "max-sm:-ml-4")}>
          <Link to={destino}>{gerente && v.situacao === "a_concluir" ? "Abrir e concluir" : "Abrir"}<ChevronRight aria-hidden /><span className="sr-only">: {v.empresa}</span></Link>
        </Button>
      </div>
    </li>
  );
}

function Comecar({ total, aoFechar }: { total: number; aoFechar: () => void }) {
  const [parecer, setParecer] = useState("");
  const comecar = useComecarContagem();
  const pronto = parecer.trim().length >= 4;
  return (
    <Dialog open onOpenChange={(v) => { if (!v && !comecar.isPending) aoFechar(); }}>
      <Folha>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (pronto) comecar.mutate(parecer.trim(), { onSuccess: () => { toast.success(`A contagem das ${total} vagas começou hoje.`); aoFechar(); } }); }}>
          <DialogHeader className="text-left">
            <DialogTitle>Começar a contar as {total} vagas?</DialogTitle>
            <DialogDescription>A partir de hoje, cada diagnóstico concluído com a pesquisa aceita ocupa uma vaga. Quem já fez o diagnóstico continua como piloto. Não dá para desfazer por aqui.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="parecer">Número do parecer do comitê de ética</Label>
            <Input id="parecer" value={parecer} onChange={(e) => setParecer(e.target.value)} maxLength={60} autoComplete="off" className="h-11" />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" className="h-11" disabled={comecar.isPending} onClick={aoFechar}>Cancelar</Button>
            <Button type="submit" className="h-11" disabled={!pronto || comecar.isPending}>{comecar.isPending && <Loader2 className="animate-spin" aria-hidden />} Começar hoje</Button>
          </DialogFooter>
        </form>
      </Folha>
    </Dialog>
  );
}
