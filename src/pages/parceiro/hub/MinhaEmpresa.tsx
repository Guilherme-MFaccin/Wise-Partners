import { lazy, Suspense, useState } from "react";
import { ClipboardCheck, Mail, TrendingDown, TrendingUp } from "lucide-react";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { NIVEIS, PILARES, nomePilar, rotuloFaixa } from "@/lib/diagnostico";
import { data, formatarCnpj } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { ROTULO_ORIGEM_AVALIACAO, diaMes, useAvaliacoes, useDadosEmpresa, type Avaliacao, type DadosEmpresa } from "@/components/hub/empresa/dados";
import { MatrizDialog } from "@/components/hub/empresa/MatrizDialog";
import { EsqueletoCartoes, SemAcesso } from "@/components/hub/empresa/Partes";

const LinhaEvolucao = lazy(() => import("@/components/hub/empresa/Graficos").then((m) => ({ default: m.LinhaEvolucao })));

// Minha empresa (antigo Wise Hub, 11/12/2026).
// Pergunta da tela: "Como a empresa evoluiu desde o começo?"
// Ordem: a evolução na autoavaliação (Matriz 5x5: nota geral, linha no tempo com 2 ou mais, histórico por pilar e o botão
// Refazer a avaliação), depois os dados da empresa, quem trouxe (parceiro de origem) e quem acompanha (consultor).

const curto = (k: string) => nomePilar(k).split(" e ")[0];

export default function MinhaEmpresa() {
  const { perfil } = useAuth();
  const dadosQ = useDadosEmpresa();
  const avQ = useAvaliacoes();
  const [avaliando, setAvaliando] = useState(false);
  const d = dadosQ.data;

  const cabecalho = (
    <Cabecalho titulo="Minha empresa" descricao={`Como ${d?.nome ?? "a empresa"} evoluiu desde o começo?`}
      acoes={perfil?.parceiro_id ? <Button onClick={() => setAvaliando(true)}><ClipboardCheck />{avQ.data?.length === 0 ? "Fazer a autoavaliação" : "Refazer a avaliação"}</Button> : undefined} />
  );

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;

  return (
    <div className="space-y-5">
      {cabecalho}
      <Evolucao q={avQ} aoAvaliar={() => setAvaliando(true)} />
      {dadosQ.isLoading ? <EsqueletoCartoes linhas={2} />
        : dadosQ.error ? <ErroCarga erro={dadosQ.error} aoTentar={() => dadosQ.refetch()} />
        : !d ? <SemAcesso />
        : (
          <div className="grid gap-5 lg:grid-cols-12">
            <DadosCadastro d={d} className="lg:col-span-7" />
            <Parceria d={d} className="lg:col-span-5" />
          </div>
        )}
      <MatrizDialog aberto={avaliando} aoFechar={() => setAvaliando(false)} />
    </div>
  );
}

// ------------------------------------------------------------------ evolução na autoavaliação
function Evolucao({ q, aoAvaliar }: { q: ReturnType<typeof useAvaliacoes>; aoAvaliar: () => void }) {
  if (q.isLoading) return <EsqueletoCartoes linhas={1} className="[&>div]:h-64" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const lista = q.data ?? [];
  if (!lista.length) {
    return (
      <section className="rounded-[14px] border border-dashed border-white/15 p-6">
        <h2 className="font-semibold">Ainda sem autoavaliação</h2>
        <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">
          São 25 afirmações sobre o comercial, em 5 passos rápidos. A primeira vira o ponto de partida; as próximas mostram quanto a empresa andou.
        </p>
        <Button className="mt-4" onClick={aoAvaliar}><ClipboardCheck />Responder agora</Button>
      </section>
    );
  }
  const primeira = lista[0];
  const ultima = lista[lista.length - 1];
  const delta = ultima.resultado.percentual - primeira.resultado.percentual;
  const varias = lista.length >= 2;
  const titulo = !varias ? "Ponto de partida da empresa"
    : delta > 0 ? `A nota subiu ${delta} ${delta === 1 ? "ponto" : "pontos"} desde o começo`
    : delta < 0 ? `A nota caiu ${-delta} ${delta === -1 ? "ponto" : "pontos"} desde o começo` : "A nota ficou igual desde o começo";
  const pontos = lista.map((a) => ({ rotulo: diaMes(a.created_at), valor: a.resultado.percentual }));
  const resumo = `Nota geral em cada autoavaliação: ${lista.map((a) => `${data(a.created_at)}, ${a.resultado.percentual}%`).join("; ")}.`;

  return (
    <section aria-labelledby="evolucao-titulo" className="sombra-cartao rounded-[14px] border border-white/10 bg-card p-5 sm:p-6">
      <h2 id="evolucao-titulo" className="text-[1.0625rem] font-semibold">{titulo}</h2>
      <div className={cn("mt-4 grid grid-cols-1 gap-6", varias && "lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]")}>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">Última autoavaliação, {data(ultima.created_at)}</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-5xl font-bold leading-none tabular-nums">{ultima.resultado.percentual}%</span>
            {varias && delta !== 0 && (
              <span className={cn("inline-flex items-center gap-0.5 text-sm font-semibold tabular-nums", delta > 0 ? "text-menta-400" : "text-warning")}>
                {delta > 0 ? <TrendingUp className="h-4 w-4" aria-hidden /> : <TrendingDown className="h-4 w-4" aria-hidden />}
                {delta > 0 ? "+" : ""}{delta}
              </span>
            )}
          </p>
          <p className="mt-2 font-semibold">{NIVEIS[ultima.resultado.nivel]?.nome ?? ultima.resultado.nivel}</p>
          {NIVEIS[ultima.resultado.nivel] && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{NIVEIS[ultima.resultado.nivel].texto}</p>}
          <p className="mt-3 text-sm">Pilar mais frágil: <span className="font-semibold">{nomePilar(ultima.resultado.pilar_mais_fragil)}</span></p>
        </div>
        {varias ? (
          <div className="min-w-0">
            <Suspense fallback={<div className="h-[220px] animate-pulse rounded-[10px] bg-muted motion-reduce:animate-none sm:h-[240px]" />}>
              <LinhaEvolucao pontos={pontos} resumo={resumo} />
            </Suspense>
          </div>
        ) : null}
      </div>
      {!varias && (
        <p className="mt-4 rounded-[10px] bg-white/[0.04] px-3 py-2 text-sm text-muted-foreground">
          A linha de evolução aparece a partir da segunda avaliação. O plano sugere refazer no fim do mês 3.
        </p>
      )}
      <Historico lista={lista} />
    </section>
  );
}

function Historico({ lista }: { lista: Avaliacao[] }) {
  const recentes = [...lista].reverse();
  return (
    <div className="mt-6 border-t border-white/10 pt-4">
      <h3 className="text-sm font-semibold">Histórico por pilar</h3>
      <p className="mt-0.5 text-xs text-muted-foreground">Percentual de 0 a 100 em cada pilar. Em destaque, o mais frágil de cada avaliação.</p>
      {/* Celular: um bloco por avaliação */}
      <ul className="mt-3 space-y-3 md:hidden">
        {recentes.map((a) => (
          <li key={a.id} className="rounded-[10px] bg-white/[0.03] p-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold tabular-nums">{data(a.created_at)}</p>
              <p className="text-sm font-bold tabular-nums">{a.resultado.percentual}%</p>
            </div>
            <p className="text-xs text-muted-foreground">{ROTULO_ORIGEM_AVALIACAO[a.origem]}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {PILARES.map((p) => {
                const v = a.resultado.pilares.find((x) => x.chave === p.chave)?.percentual;
                return (
                  <div key={p.chave} className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{curto(p.chave)}</dt>
                    <dd className={cn("tabular-nums", a.resultado.pilar_mais_fragil === p.chave && "font-semibold text-warning")}>{v ?? "?"}%</dd>
                  </div>
                );
              })}
            </dl>
          </li>
        ))}
      </ul>
      <div className="mt-3 hidden overflow-x-auto md:block">
        <table className="w-full text-[0.8125rem]">
          <thead>
            <tr className="border-b border-white/10 text-left text-xs text-muted-foreground">
              <th className="pb-2 font-medium">Data</th><th className="pb-2 font-medium">Origem</th><th className="pb-2 text-right font-medium">Geral</th>
              {PILARES.map((p) => <th key={p.chave} className="pb-2 text-right font-medium" title={p.nome}>{curto(p.chave)}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {recentes.map((a) => (
              <tr key={a.id} className="h-10">
                <td className="py-2 tabular-nums">{data(a.created_at)}</td>
                <td className="py-2 text-muted-foreground">{ROTULO_ORIGEM_AVALIACAO[a.origem]}</td>
                <td className="py-2 text-right font-semibold tabular-nums">{a.resultado.percentual}%</td>
                {PILARES.map((p) => (
                  <td key={p.chave} className={cn("py-2 text-right tabular-nums", a.resultado.pilar_mais_fragil === p.chave && "font-semibold text-warning")}>
                    {a.resultado.pilares.find((x) => x.chave === p.chave)?.percentual ?? "?"}%
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ dados da empresa
function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  const vazio = children == null || children === "";
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={cn("mt-0.5 [overflow-wrap:anywhere]", vazio ? "text-muted-foreground" : "font-medium")}>{vazio ? "Não informado" : children}</dd>
    </div>
  );
}

function DadosCadastro({ d, className }: { d: DadosEmpresa; className?: string }) {
  return (
    <section aria-labelledby="dados-titulo" className={cn("sombra-cartao rounded-[14px] border border-white/10 bg-card p-5 sm:p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="dados-titulo" className="text-[1.0625rem] font-semibold">Dados da empresa</h2>
        {d.caminho && <Pilula tom={d.caminho === "lead" ? "menta" : "neutro"}>{d.caminho === "lead" ? "Consultoria" : "Plano pelo formulário"}</Pilula>}
      </div>
      {d.parcial && <p className="mt-3 rounded-[10px] bg-warning/10 px-3 py-2 text-sm text-warning">Parte dos dados do cadastro não carregou. O resto da tela funciona normalmente.</p>}
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <Campo rotulo="Nome">{d.nome}</Campo>
        <Campo rotulo="CNPJ">{d.cnpj ? formatarCnpj(d.cnpj) : null}</Campo>
        <Campo rotulo="Segmento">{d.segmento}</Campo>
        <Campo rotulo="Cidade">{d.cidade}</Campo>
        <Campo rotulo="Faturamento por mês">{rotuloFaixa(d.faturamento_faixa)}</Campo>
        <Campo rotulo="Pessoas que vendem">{d.vendedores != null ? String(d.vendedores) : null}</Campo>
      </dl>
      {d.contato && (
        <div className="mt-5 border-t border-white/10 pt-4">
          <h3 className="text-xs font-medium text-muted-foreground">Contato principal</h3>
          <p className="mt-1 font-medium">{d.contato.nome}{d.contato.cargo && <span className="font-normal text-muted-foreground">, {d.contato.cargo}</span>}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {d.contato.email && <span className="break-all">{d.contato.email}</span>}
            {d.contato.whatsapp && <span className="tabular-nums">{d.contato.whatsapp}</span>}
          </p>
        </div>
      )}
      {d.desde && <p className="mt-4 text-xs text-muted-foreground">No portal desde {data(d.desde)}</p>}
    </section>
  );
}

function Parceria({ d, className }: { d: DadosEmpresa; className?: string }) {
  return (
    <section aria-labelledby="parceria-titulo" className={cn("sombra-cartao space-y-5 rounded-[14px] border border-white/10 bg-card p-5 sm:p-6", className)}>
      <h2 id="parceria-titulo" className="text-[1.0625rem] font-semibold">Quem está com você</h2>
      <div>
        <h3 className="text-xs font-medium text-muted-foreground">Quem trouxe</h3>
        {d.origem ? (
          <div className="mt-2 flex items-center gap-3">
            <AvatarEmpresa nome={d.origem.nome} caminho={d.origem.logo_caminho} tamanho="md" />
            <div className="min-w-0">
              <p className="font-semibold">{d.origem.nome}</p>
              <p className="text-sm text-muted-foreground">Parceiro da Wise Makers que indicou a empresa</p>
            </div>
          </div>
        ) : <p className="mt-1 text-sm text-muted-foreground">A empresa chegou direto pela Wise Makers.</p>}
      </div>
      <div className="border-t border-white/10 pt-4">
        <h3 className="text-xs font-medium text-muted-foreground">Quem acompanha</h3>
        {d.consultor?.nome ? (
          <>
            <p className="mt-1 font-semibold">{d.consultor.nome}</p>
            <p className="text-sm text-muted-foreground">Consultor da Wise Makers</p>
            {d.consultor.email && (
              <a href={`mailto:${d.consultor.email}`} className="mt-2 inline-flex items-center gap-1.5 break-all rounded-[4px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Mail className="h-4 w-4 shrink-0" aria-hidden />{d.consultor.email}
              </a>
            )}
          </>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            O plano foi montado a partir das suas respostas, sem consultor. As aulas e as ferramentas da Formação ajudam em cada tarefa.
          </p>
        )}
      </div>
    </section>
  );
}
