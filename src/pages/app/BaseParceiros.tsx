import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarPlus, Lock } from "lucide-react";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { FolhaAcao } from "@/components/base-ativa/Dialogos";
import { diasSemConversa, useBaseParceiros, useMarcarConversas, type LinhaBase, type Segmento } from "@/components/base-parceiros/dados";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { TextoParaCopiar } from "@/components/kit/TextoParaCopiar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { diaCurto, hojeISO, moedaInteira } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Base de parceiros (01/2027): a carteira do gerente de parcerias separada por recência (dias sem conversa), frequência (indicações) e valor
// (vendas). Pergunta da tela: com quem falar agora, e o que dizer? Cada segmento tem um plano só; a conversa marcada vira tarefa com data.
export default function BaseParceiros() {
  const { cuidaDaRotina } = useAuth();
  const base = useBaseParceiros();
  const [params, setParams] = useSearchParams();
  const [marcar, setMarcar] = useState(false);
  const d = base.data;
  const comGente = d?.segmentos.filter((s) => s.total > 0) ?? [];
  const atual = comGente.find((s) => s.codigo === params.get("segmento")) ?? null;
  const lista = d?.parceiros.filter((p) => !atual || p.segmento === atual.codigo) ?? [];
  const semData = lista.filter((p) => !p.tarefa_prazo && (atual || p.segmento !== "sem_contato")).length;
  const escolher = (codigo: string | null) => setParams(codigo ? { segmento: codigo } : {}, { replace: true });

  if (!cuidaDaRotina) {
    return <div><Cabecalho titulo="Base de parceiros" /><Vazio titulo="Sem permissão"><span className="inline-flex items-center gap-1"><Lock className="size-4" aria-hidden />Esta tela é de quem cuida das parcerias no dia a dia.</span></Vazio></div>;
  }
  return (
    <div>
      <Cabecalho titulo="Base de parceiros" descricao="Com quem falar agora, e o que dizer?"
        acoes={d && semData > 0 ? <Button onClick={() => setMarcar(true)}><CalendarPlus aria-hidden /> Marcar {semData === 1 ? "1 conversa" : `${semData} conversas`}</Button> : undefined} />
      {base.isPending ? <EsqueletoTela blocos={["h-40", "h-96"]} rotulo="Carregando a base de parceiros" />
        : base.isError ? <ErroCarga erro={base.error} aoTentar={() => base.refetch()} />
        : d!.total === 0 ? <Vazio titulo="Nenhum parceiro ainda">Quem entrar no programa aparece aqui, já no segmento certo.</Vazio>
        : (
          <div className="space-y-8">
            <nav aria-label="Segmentos" className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-4">
              <BotaoSegmento nome="Todos" total={d!.total} ativo={!atual} aoTocar={() => escolher(null)} />
              {comGente.map((s) => <BotaoSegmento key={s.codigo} nome={s.nome} total={s.total} ativo={atual?.codigo === s.codigo} aoTocar={() => escolher(s.codigo)} />)}
            </nav>
            {atual ? <Plano s={atual} /> : (d!.falta_termos > 0 || d!.falta_pagina > 0) && (
              <p className="max-w-[68ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
                {d!.falta_termos > 0 && <>{contar(d!.falta_termos, "parceiro ainda não aceitou", "parceiros ainda não aceitaram")} os termos. </>}
                {d!.falta_pagina > 0 && <>{contar(d!.falta_pagina, "empresa ainda não confirmou", "empresas ainda não confirmaram")} a página na Comunidade. </>}
                Os dois pedidos já vão na tarefa de cada conversa.
              </p>
            )}
            <GrupoLinhas titulo={atual ? atual.nome : "Todos os parceiros"}>
              {lista.map((p) => <LinhaParceiro key={p.id} p={p} segmento={atual ? undefined : d!.segmentos.find((s) => s.codigo === p.segmento)?.nome} />)}
            </GrupoLinhas>
          </div>
        )}
      {marcar && <Marcar n={semData} segmento={atual} fechar={() => setMarcar(false)} />}
    </div>
  );
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function BotaoSegmento({ nome, total, ativo, aoTocar }: { nome: string; total: number; ativo: boolean; aoTocar: () => void }) {
  return (
    <button type="button" aria-pressed={ativo} onClick={aoTocar}
      className={cn("pressionavel flex min-h-14 items-center justify-between gap-3 rounded-[14px] border px-4 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        ativo ? "border-foreground bg-foreground text-background" : "border-border bg-card [@media(hover:hover)]:hover:bg-muted/60")}>
      <span className="min-w-0 text-[0.9375rem] font-medium leading-snug">{nome}</span>
      <span className="text-xl font-semibold tabular-nums tracking-[-0.02em]">{total}</span>
    </button>
  );
}

function Plano({ s }: { s: Segmento }) {
  return (
    <section aria-label={`O que fazer com: ${s.nome}`} className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-[18px] border border-border bg-card p-5">
        <h2 className="text-base font-semibold tracking-[-0.012em]">O que fazer</h2>
        <p className="mt-1 text-[0.9375rem] leading-relaxed">{s.plano}</p>
        <dl className="mt-4 space-y-3 text-sm">
          <div><dt className="text-muted-foreground">Quem está aqui</dt><dd className="mt-0.5">{s.regra}</dd></div>
          <div><dt className="text-muted-foreground">De quanto em quanto tempo falar</dt><dd className="mt-0.5">{s.cadencia_dias ? `A cada ${s.cadencia_dias} dias. O portal cria a próxima tarefa sozinho.` : "Quando você marcar a primeira conversa."}</dd></div>
        </dl>
      </div>
      <TextoParaCopiar titulo="Mensagem para adaptar" detalhe="Troque o nome e conte algo que só vale para essa empresa." texto={s.mensagem} />
    </section>
  );
}

function LinhaParceiro({ p, segmento }: { p: LinhaBase; segmento?: string }) {
  const vencida = !!p.tarefa_prazo && p.tarefa_prazo < hojeISO();
  const consultoria = p.segmento.startsWith("consultoria");
  const detalhe = [segmento, diasSemConversa(p.dias), !consultoria && (p.indicacoes ? contar(p.indicacoes, "indicação em 12 meses", "indicações em 12 meses") : null),
    p.valor > 0 && `${moedaInteira(p.valor)} em vendas`].filter(Boolean).join(". ");
  return (
    <Linha to={`/app/parceiros/${p.id}`} frente={<AvatarEmpresa nome={p.nome} caminho={p.logo} className="!border-border" />} titulo={p.nome} detalhe={`${detalhe}.`}
      direita={<span className={cn("block text-sm", vencida ? "font-semibold" : "text-muted-foreground")}>{p.tarefa_prazo ? <><span className="block text-xs text-muted-foreground">Falar</span>{vencida ? "Atrasada" : diaCurto(p.tarefa_prazo)}</> : "Sem data"}</span>} />
  );
}

function Marcar({ n, segmento, fechar }: { n: number; segmento: Segmento | null; fechar: () => void }) {
  const marcar = useMarcarConversas();
  const [inicio, setInicio] = useState(hojeISO());
  const [porDia, setPorDia] = useState("5");
  const qtd = Number(porDia);
  const ok = !!inicio && inicio >= hojeISO() && Number.isInteger(qtd) && qtd >= 1 && qtd <= 30;
  return (
    <FolhaAcao titulo={n === 1 ? "Marcar 1 conversa" : `Marcar ${n} conversas`} descricao={`Uma tarefa por parceiro${segmento ? ` do segmento ${segmento.nome}` : ""}, só em dias úteis, com o que pedir e a mensagem. Quem já tem conversa marcada fica como está.`}
      acao="Marcar" pendente={marcar.isPending} bloqueado={!ok} fechar={fechar} aoConfirmar={() => marcar.mutate({ inicio, porDia: qtd, segmento: segmento?.codigo ?? null }, { onSuccess: fechar })}>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label htmlFor="base-inicio">A partir de</Label><Input id="base-inicio" type="date" min={hojeISO()} value={inicio} onChange={(e) => setInicio(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="base-dia">Conversas por dia</Label><Input id="base-dia" type="number" inputMode="numeric" min={1} max={30} value={porDia} onChange={(e) => setPorDia(e.target.value)} /></div>
      </div>
    </FolhaAcao>
  );
}
