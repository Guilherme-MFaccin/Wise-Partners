import { useMemo, useState } from "react";
import { CircleCheck, History, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toastErro } from "@/lib/erros";
import { CampoCalculadora } from "./CampoCalculadora";
import {
  entradasPadrao, entradasSalvas, formatarEntrada, resultadoParaSalvar,
  type Calculadora, type Entradas,
} from "./calculadoras";
import { semPermissao, useCalculos, useSalvarCalculo, type CalculoSalvo } from "./dados";
import { AvisoParcial, Cartao, dataCurta, SemPermissao, VoltarFerramentas } from "./Partes";

// Uma calculadora (pergunta no subtítulo, vinda da própria calculadora). O cálculo roda na tela a cada ajuste;
// Salvar grava em calculos_empresa e o histórico abaixo permite reabrir um cálculo antigo nos campos.
export function CalculadoraTela({ calc }: { calc: Calculadora }) {
  const [entradas, setEntradas] = useState<Entradas>(() => entradasPadrao(calc));
  const [aberto, setAberto] = useState<string | null>(null);
  const [faltando, setFaltando] = useState<string[]>([]);
  const resultado = useMemo(() => calc.calcular(entradas), [calc, entradas]);
  const salvar = useSalvarCalculo();
  const historico = useCalculos(calc.tipo);

  function mudar(id: string, v: number) {
    setEntradas((e) => ({ ...e, [id]: v }));
    setAberto(null);
  }

  function reabrir(c: CalculoSalvo) {
    const { entradas: e, faltando: f } = entradasSalvas(calc, c.entradas);
    setEntradas(e);
    setFaltando(f);
    setAberto(c.id);
    const reduzir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduzir ? "auto" : "smooth" });
    toast.success(`Cálculo de ${dataCurta(c.created_at)} reaberto nos campos.`);
  }

  function gravar() {
    salvar.mutate(
      { tipo: calc.tipo, entradas, resultado: resultadoParaSalvar(resultado) },
      { onSuccess: () => toast.success("Cálculo salvo no histórico."), onError: toastErro },
    );
  }

  const destaque = resultado.intensidade >= 0.5;

  return (
    <div className="mx-auto max-w-6xl">
      <VoltarFerramentas />
      <Cabecalho titulo={calc.nome} descricao={calc.pergunta} />

      {faltando.length > 0 && (
        <div className="mb-4">
          <AvisoParcial>
            Este cálculo foi salvo sem {faltando.length === 1 ? "o campo" : "os campos"} {faltando.join(", ")}. Usamos o valor padrão; confira antes de salvar de novo.
          </AvisoParcial>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-6">
        <Cartao aria-labelledby="calc-numeros" className="lg:sticky lg:top-20">
          <h2 id="calc-numeros" className="text-[1.0625rem] font-semibold tracking-[-0.01em]">Seus números</h2>
          <p className="mt-1 text-sm text-muted-foreground">O resultado muda enquanto você ajusta os campos.</p>
          <div className="mt-5 space-y-5">
            {calc.campos.map((f) => (
              <CampoCalculadora key={f.id} campo={f} valor={entradas[f.id] ?? f.padrao} onChange={(v) => mudar(f.id, v)} />
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={gravar} disabled={salvar.isPending}>
              <Save aria-hidden /> {salvar.isPending ? "Salvando..." : "Salvar cálculo"}
            </Button>
            <Button variant="ghost" onClick={() => { setEntradas(entradasPadrao(calc)); setFaltando([]); setAberto(null); }}>
              <RotateCcw aria-hidden /> Recomeçar
            </Button>
          </div>
        </Cartao>

        <div className="space-y-4">
          <Cartao aria-labelledby="calc-ancora" className="border-menta-500/30">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 id="calc-ancora" className="text-sm font-medium text-muted-foreground">{resultado.ancora.rotulo}</h2>
              {destaque && <Pilula tom="alerta">Potencial relevante</Pilula>}
            </div>
            <p className="mt-2 break-words font-display text-[2.25rem] font-bold leading-none tracking-[-0.02em] tabular-nums sm:text-[3rem]">
              {resultado.ancora.valor}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{resultado.ancora.legenda}</p>
          </Cartao>

          <ul className="grid gap-3 sm:grid-cols-2" aria-label="Indicadores do cálculo">
            {resultado.metricas.map((m) => (
              <li key={m.rotulo} className="sombra-cartao rounded-[14px] border border-white/10 bg-card p-4">
                <p className="text-xs font-medium text-muted-foreground">{m.rotulo}</p>
                <p className="mt-1 text-xl font-semibold tracking-[-0.01em] tabular-nums">{m.valor}</p>
                {m.dica && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{m.dica}</p>}
              </li>
            ))}
          </ul>

          <Cartao aria-labelledby="calc-cenarios">
            <h2 id="calc-cenarios" className="text-[1.0625rem] font-semibold tracking-[-0.01em]">Comparativo de cenários</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-3">
              {resultado.cenarios.map((s) => (
                <li key={s.rotulo} className="rounded-[10px] bg-muted/60 p-3">
                  <p className="text-xs font-medium text-muted-foreground">{s.rotulo}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">{s.valor}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.nota}</p>
                </li>
              ))}
            </ul>
          </Cartao>

          <Cartao aria-labelledby="calc-leitura">
            <h2 id="calc-leitura" className="text-[1.0625rem] font-semibold tracking-[-0.01em]">O que esse número significa</h2>
            <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{resultado.leitura}</p>
            <h3 className="mt-5 text-sm font-semibold">Próximos passos</h3>
            <ul className="mt-2 space-y-2">
              {resultado.proximosPassos.map((p) => (
                <li key={p} className="flex gap-2 text-sm leading-relaxed">
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-menta-400" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </Cartao>
          <p className="px-1 text-xs leading-relaxed text-muted-foreground">
            Os números são estimativas de referência calculadas a partir das informações que você informou.
          </p>
        </div>
      </div>

      <HistoricoCalculos calc={calc} consulta={historico} aberto={aberto} aoReabrir={reabrir} />
    </div>
  );
}

const LIMITE = 5;

function HistoricoCalculos({ calc, consulta, aberto, aoReabrir }: {
  calc: Calculadora; consulta: ReturnType<typeof useCalculos>; aberto: string | null; aoReabrir: (c: CalculoSalvo) => void;
}) {
  // As três primeiras entradas resumem o cálculo na lista; os 5 mais recentes aparecem de início
  const principais = calc.campos.slice(0, 3);
  const [todos, setTodos] = useState(false);
  return (
    <Cartao aria-labelledby="calc-historico" className="mt-8">
      <h2 id="calc-historico" className="flex items-center gap-2 text-[1.0625rem] font-semibold tracking-[-0.01em]">
        <History className="h-4 w-4 text-muted-foreground" aria-hidden /> Cálculos salvos
      </h2>
      {consulta.isLoading ? (
        <div className="mt-4 space-y-3" aria-hidden>
          {[0, 1].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : consulta.error ? (
        <div className="mt-4">
          {semPermissao(consulta.error)
            ? <SemPermissao texto="O seu acesso não permite ver os cálculos salvos." />
            : <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />}
        </div>
      ) : !consulta.data?.length ? (
        <p className="mt-2 text-sm text-muted-foreground">Nenhum cálculo salvo ainda. Ajuste os campos e toque em Salvar cálculo para guardar o resultado aqui.</p>
      ) : (
        <>
        <ul className="mt-3 divide-y divide-white/10">
          {consulta.data.slice(0, todos ? undefined : LIMITE).map((c) => {
            const { entradas, faltando } = entradasSalvas(calc, c.entradas);
            const atual = aberto === c.id;
            return (
              <li key={c.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-base font-semibold tabular-nums">{c.resultado?.valor ?? "Sem resultado"}</span>
                    {c.resultado?.rotulo && <span className="text-sm text-muted-foreground">{c.resultado.rotulo.toLowerCase()}</span>}
                    <span className="text-xs text-muted-foreground">em {dataCurta(c.created_at)}</span>
                    {faltando.length > 0 && <Pilula tom="alerta">Incompleto</Pilula>}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {principais.map((f) => `${f.rotulo}: ${formatarEntrada(f, entradas[f.id])}`).join(". ")}.
                  </p>
                </div>
                <Button size="sm" variant={atual ? "secondary" : "outline"} className="self-start sm:self-center"
                  disabled={atual} onClick={() => aoReabrir(c)}>
                  {atual ? "Aberto nos campos" : "Reabrir"}
                </Button>
              </li>
            );
          })}
        </ul>
        {consulta.data.length > LIMITE && (
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setTodos((v) => !v)} aria-expanded={todos}>
            {todos ? "Mostrar só os recentes" : `Ver todos os ${consulta.data.length}`}
          </Button>
        )}
        </>
      )}
    </Cartao>
  );
}
