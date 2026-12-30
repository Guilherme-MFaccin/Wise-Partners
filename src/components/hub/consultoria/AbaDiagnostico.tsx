import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, CircleAlert, Clock, ExternalLink, Loader2, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mensagemErro } from "@/lib/erros";
import { data as dataCurta, minutosParaHoras, semTravessao } from "@/lib/formato";
import { CRITERIOS, TOTAL_PERGUNTAS, type ResultadoMatriz } from "@/lib/diagnostico";
import { cn } from "@/lib/utils";
import {
  gravarDiagnostico, minutosDoRoteiro, useDiagnosticoLead, useRoteiroDoDiagnostico,
  type BlocoRoteiro, type CamposDiagnostico, type ConteudoRoteiro, type DiagnosticoLead, type Modalidade, type StatusDado,
} from "./dados";
import { MatrizEditor } from "./Matriz";
import { Link } from "react-router-dom";
import { useDadosPedidos, type DadoPedido } from "@/components/hub/jornada/dados";
import { calcularProgresso, notasDoPilar } from "./progresso";

// Aba Diagnóstico do lead Wise (11/12/2026): o consultor conduz a reunião de 2 horas pelo roteiro ativo, registra as respostas,
// a Matriz 5x5, a checagem dos dados recebidos no grupo e a transcrição. Tudo salva sozinho, pouco depois de parar de digitar.

type Estado = Required<Pick<DiagnosticoLead, "respostas" | "matriz" | "matriz_cliente" | "dados">> &
  Pick<DiagnosticoLead, "participantes" | "modalidade" | "transcricao" | "observacoes" | "realizado_em">;
type Salvamento = "ocioso" | "salvando" | "salvo" | "erro";

const ESPERA_MS = 800;

export function AbaDiagnostico({ indicacaoId, dataReuniao, grupo }: {
  indicacaoId: string;
  dataReuniao: string | null;
  grupo: { nome: string | null; convite: string | null } | null | undefined;
}) {
  const diag = useDiagnosticoLead(indicacaoId);
  const roteiro = useRoteiroDoDiagnostico(diag.data?.roteiro_versao, !diag.isLoading);

  if (diag.isLoading || roteiro.isLoading) return <Carregando texto="Carregando o diagnóstico" />;
  if (diag.error) return <ErroCarga erro={diag.error} aoTentar={() => diag.refetch()} />;
  if (roteiro.error) return <ErroCarga erro={roteiro.error} aoTentar={() => roteiro.refetch()} />;
  if (!roteiro.data) {
    return (
      <Vazio titulo="Nenhum roteiro ativo">
        A Gestão escolhe o roteiro do diagnóstico em Empresas clientes, Roteiro e prompts. Sem ele não dá para registrar a reunião.
      </Vazio>
    );
  }
  return <Formulario key={indicacaoId} indicacaoId={indicacaoId} inicial={diag.data} roteiro={roteiro.data.conteudo}
    versao={roteiro.data.versao} dataReuniao={dataReuniao} grupo={grupo} />;
}

function Formulario({ indicacaoId, inicial, roteiro, versao, dataReuniao, grupo }: {
  indicacaoId: string; inicial: DiagnosticoLead | null; roteiro: ConteudoRoteiro; versao: string;
  dataReuniao: string | null; grupo: { nome: string | null; convite: string | null } | null | undefined;
}) {
  const qc = useQueryClient();
  const [estado, setEstado] = useState<Estado>(() => ({
    respostas: inicial?.respostas ?? {}, matriz: inicial?.matriz ?? {}, matriz_cliente: inicial?.matriz_cliente ?? {}, dados: inicial?.dados ?? {},
    participantes: inicial?.participantes ?? null, modalidade: inicial?.modalidade ?? null,
    transcricao: inicial?.transcricao ?? null, observacoes: inicial?.observacoes ?? null, realizado_em: inicial?.realizado_em ?? null,
  }));
  const [resultado, setResultado] = useState<ResultadoMatriz | null>(inicial?.matriz_resultado ?? null);
  const [salvamento, setSalvamento] = useState<Salvamento>("ocioso");
  const [falha, setFalha] = useState<string | null>(null);
  const [salvoEm, setSalvoEm] = useState<string | null>(inicial?.updated_at ?? null);

  // Estado atual e campos ainda não gravados, fora do ciclo de renderização para a gravação em fila
  const atual = useRef(estado);
  const pendentes = useRef<CamposDiagnostico>({});
  const timer = useRef<number>();
  const fila = useRef<Promise<void>>(Promise.resolve());

  const gravar = useCallback(() => {
    window.clearTimeout(timer.current);
    fila.current = fila.current.then(async () => {
      const campos = pendentes.current;
      if (!Object.keys(campos).length) return;
      pendentes.current = {};
      setSalvamento("salvando");
      try {
        const linha = await gravarDiagnostico(indicacaoId, campos, versao);
        setResultado(linha?.matriz_resultado ?? null);
        setSalvoEm(linha?.updated_at ?? new Date().toISOString());
        qc.setQueryData(["consultoria", "diagnostico", indicacaoId], linha);
        setFalha(null);
        setSalvamento(Object.keys(pendentes.current).length ? "salvando" : "salvo");
      } catch (e) {
        pendentes.current = { ...campos, ...pendentes.current };
        setFalha(mensagemErro(e));
        setSalvamento("erro");
      }
    });
  }, [indicacaoId, versao, qc]);

  const mudar = useCallback((campos: CamposDiagnostico) => {
    atual.current = { ...atual.current, ...campos } as Estado;
    setEstado(atual.current);
    pendentes.current = { ...pendentes.current, ...campos };
    setSalvamento("salvando");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(gravar, ESPERA_MS);
  }, [gravar]);

  // Ao sair da aba, grava o que faltou; ao fechar a página com algo pendente, o navegador avisa
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => { if (Object.keys(pendentes.current).length) e.preventDefault(); };
    window.addEventListener("beforeunload", avisar);
    return () => { window.removeEventListener("beforeunload", avisar); if (Object.keys(pendentes.current).length) gravar(); };
  }, [gravar]);

  // Cliente do parceiro (13/12/2026): com lista de dados pedidos no lead, a situação de cada dado vem dela (dados pedidos)
  const pedidosQ = useDadosPedidos(indicacaoId);
  const pedidos = useMemo(() => pedidosQ.data ?? [], [pedidosQ.data]);
  const estadoProg = useMemo(() => !pedidos.length ? estado : {
    ...estado,
    dados: Object.fromEntries(pedidos.filter((p) => p.chave).map((p) => [p.chave!, {
      status: (p.status === "recebido" ? "recebido" : p.status === "nao_tem" ? "nao_tem" : "pendente") as StatusDado,
    }])),
  }, [estado, pedidos]);
  const progresso = useMemo(() => calcularProgresso(roteiro, estadoProg), [roteiro, estadoProg]);
  // Roteiro v3: o resultado da Matriz aparece no último bloco de Matriz, depois do quinto pilar
  const ultimaMatriz = useMemo(() => roteiro.blocos.filter((b) => b.tipo === "matriz").at(-1)?.id, [roteiro]);
  const [abertos, setAbertos] = useState<Set<string>>(() => {
    const primeiro = roteiro.blocos.find((b) => !blocoCompleto(b, estadoProg));
    return new Set(primeiro ? [primeiro.id] : []);
  });
  const alternar = (id: string, abrir?: boolean) => setAbertos((s) => {
    const n = new Set(s);
    if (abrir ?? !n.has(id)) n.add(id); else n.delete(id);
    return n;
  });
  const irPara = (id: string) => {
    alternar(id, true);
    requestAnimationFrame(() => document.getElementById(`bloco-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const totalBlocos = minutosDoRoteiro(roteiro);
  const todosAbertos = abertos.size === roteiro.blocos.length;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <aside className="min-w-0 space-y-4 lg:order-2">
        <div className="grid gap-4 md:grid-cols-2 md:items-start lg:sticky lg:top-20 lg:grid-cols-1">
          <section className={cn(CLASSE_CARD, "space-y-4 p-4")} aria-labelledby="reuniao-titulo">
            <header className="flex items-start justify-between gap-2">
              <h2 id="reuniao-titulo" className="font-semibold">Reunião</h2>
              <EstadoSalvamento estado={salvamento} salvoEm={salvoEm} falha={falha} aoTentar={gravar} />
            </header>
            <div className="space-y-1.5">
              <Label htmlFor="diag-data">Data</Label>
              <Input id="diag-data" type="date" value={(estado.realizado_em ?? "").slice(0, 10)} onChange={(e) => mudar({ realizado_em: e.target.value || null })} />
              {!estado.realizado_em && dataReuniao && <p className="text-xs text-muted-foreground">Agendada para {dataCurta(dataReuniao)}.</p>}
            </div>
            <div className="space-y-1.5">
              <span className="text-sm font-medium" id="diag-modalidade">Modalidade</span>
              <Segmentado<Modalidade | "">
                rotulo="Modalidade da reunião"
                opcoes={[{ id: "online", rotulo: "Online" }, { id: "presencial", rotulo: "Presencial" }]}
                valor={estado.modalidade ?? ""} onChange={(v) => mudar({ modalidade: v || null })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="diag-participantes">Participantes</Label>
              <Textarea id="diag-participantes" rows={2} className="min-h-0 [field-sizing:content]" maxLength={500}
                placeholder="Nome e cargo de quem participou, da empresa e da Wise"
                value={estado.participantes ?? ""} onChange={(e) => mudar({ participantes: semTravessao(e.target.value) || null })} />
            </div>
          </section>

          <section className={cn(CLASSE_CARD, "space-y-3 p-4")} aria-labelledby="progresso-titulo">
            <h2 id="progresso-titulo" className="font-semibold">Quanto do essencial já foi respondido</h2>
            <div>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Essencial</span>
                <span className="font-semibold tabular-nums">{progresso.essenciaisFeitos} de {progresso.essenciais}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0}
                aria-valuemax={progresso.essenciais} aria-valuenow={progresso.essenciaisFeitos} aria-label="Itens essenciais respondidos">
                <div className="h-full rounded-full bg-menta-500 transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${progresso.essenciais ? (progresso.essenciaisFeitos / progresso.essenciais) * 100 : 0}%` }} />
              </div>
            </div>
            <dl className="space-y-1.5 text-sm">
              <LinhaProgresso rotulo="Perguntas respondidas" valor={`${progresso.respondidas} de ${progresso.perguntas}`} />
              {progresso.temMatriz && <LinhaProgresso rotulo="Matriz 5x5" valor={`${progresso.notas} de ${TOTAL_PERGUNTAS}`} ok={progresso.notas === TOTAL_PERGUNTAS} />}
              {pedidos.length > 0
                ? <LinhaProgresso rotulo="Dados conferidos" valor={`${pedidos.filter((p) => p.status === "recebido" || p.status === "nao_tem").length} de ${pedidos.length}`} />
                : progresso.itensDados > 0 && <LinhaProgresso rotulo="Dados recebidos" valor={`${progresso.dadosRecebidos} de ${progresso.itensDados}`} />}
              <LinhaProgresso rotulo="Transcrição" valor={estado.transcricao?.trim() ? "Colada" : "Falta"} ok={!!estado.transcricao?.trim()} />
            </dl>
            {progresso.faltando.length > 0 && (
              <div className="border-t border-white/10 pt-3">
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">Essenciais em aberto</p>
                <ul className="space-y-1">
                  {progresso.faltando.slice(0, 5).map((f) => (
                    <li key={f.id}>
                      <button type="button" onClick={() => irPara(f.bloco)} className="w-full rounded-[8px] px-2 py-1 text-left text-sm hover:bg-white/5">
                        {f.texto}
                      </button>
                    </li>
                  ))}
                  {progresso.faltando.length > 5 && <li className="px-2 text-xs text-muted-foreground">e mais {progresso.faltando.length - 5}</li>}
                </ul>
              </div>
            )}
          </section>
        </div>
      </aside>

      <div className="min-w-0 space-y-4 lg:order-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-4" aria-hidden />
            {roteiro.titulo}: {roteiro.blocos.length} blocos, {minutosParaHoras(totalBlocos)}
            {roteiro.duracao_min && roteiro.duracao_min !== totalBlocos ? ` de ${minutosParaHoras(roteiro.duracao_min)}` : ""}
          </p>
          <Button variant="ghost" size="sm" onClick={() => setAbertos(todosAbertos ? new Set() : new Set(roteiro.blocos.map((b) => b.id)))}>
            {todosAbertos ? "Recolher todos" : "Abrir todos"}
          </Button>
        </div>

        {roteiro.blocos.map((b, i) => (
          <Bloco key={b.id} bloco={b} numero={i + 1} aberto={abertos.has(b.id)} onAlternar={() => alternar(b.id)}>
            {b.tipo === "perguntas" && (
              <ol className="space-y-5">
                {b.perguntas.map((p) => (
                  <li key={p.id} className="space-y-1.5">
                    <Label htmlFor={`resp-${p.id}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug">
                      <span>{p.texto}</span>
                      {p.essencial && <SeloEssencial feito={!!estado.respostas[p.id]?.trim()} />}
                    </Label>
                    {(p.ajuda || p.origem.length > 0) && (
                      <p className="text-xs text-muted-foreground">
                        {p.ajuda}{p.ajuda && p.origem.length > 0 ? " " : ""}{p.origem.length > 0 && `Também vem de: ${p.origem.join(", ")}.`}
                      </p>
                    )}
                    {p.nota && <p className="text-xs text-muted-foreground">Nota do roteiro: {p.nota}</p>}
                    <Textarea id={`resp-${p.id}`} rows={2} className="min-h-[2.75rem] [field-sizing:content]" maxLength={4000}
                      placeholder="O que a empresa respondeu"
                      value={estado.respostas[p.id] ?? ""}
                      onChange={(e) => {
                        const respostas = { ...atual.current.respostas, [p.id]: semTravessao(e.target.value) };
                        if (!respostas[p.id]) delete respostas[p.id];
                        mudar({ respostas });
                      }} />
                  </li>
                ))}
                {!b.perguntas.length && <li className="text-sm text-muted-foreground">Este bloco não tem perguntas no roteiro.</li>}
              </ol>
            )}
            {b.tipo === "matriz" && (
              <MatrizEditor notas={estado.matriz} resultado={resultado}
                pilares={b.pilar ? [b.pilar] : undefined}
                mostrarResultado={!b.pilar || b.id === ultimaMatriz}
                notasCliente={b.pilar ? estado.matriz_cliente : undefined}
                onChangeCliente={b.pilar ? (k, n) => mudar({ matriz_cliente: { ...atual.current.matriz_cliente, [k]: n } }) : undefined}
                onChange={(k, n) => mudar({ matriz: { ...atual.current.matriz, [k]: n } })} />
            )}
            {b.tipo === "dados" && pedidos.length > 0 && <DadosNoPortal pedidos={pedidos} />}
            {b.tipo === "dados" && !pedidos.length && (
              <DadosRecebidos bloco={b} dados={estado.dados} grupo={grupo}
                onChange={(id, v) => {
                  const antes = atual.current.dados[id] ?? { status: "pendente" as StatusDado, nota: "" };
                  mudar({ dados: { ...atual.current.dados, [id]: { ...antes, ...v } } });
                }} />
            )}
          </Bloco>
        ))}

        <section className={cn(CLASSE_CARD, "space-y-2 p-4")} aria-labelledby="transcricao-titulo">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="transcricao-titulo" className="font-semibold">Transcrição</h2>
            {!!estado.transcricao?.trim() && <span className="text-xs tabular-nums text-muted-foreground">{contarPalavras(estado.transcricao)} palavras</span>}
          </div>
          <p className="text-sm text-muted-foreground">Cole o texto da transcrição da reunião (Read AI ou outra ferramenta). A IA usa para conferir as respostas antes do plano.</p>
          <Textarea aria-labelledby="transcricao-titulo" rows={8} className="max-h-[32rem] font-mono text-[13px]" maxLength={200000}
            placeholder="Cole aqui a transcrição"
            value={estado.transcricao ?? ""} onChange={(e) => mudar({ transcricao: e.target.value || null })} />
        </section>

        <section className={cn(CLASSE_CARD, "space-y-2 p-4")} aria-labelledby="observacoes-titulo">
          <h2 id="observacoes-titulo" className="font-semibold">Observações do consultor</h2>
          <p className="text-sm text-muted-foreground">O que você percebeu e não está nas respostas: clima, resistências, quem decide de verdade.</p>
          <Textarea aria-labelledby="observacoes-titulo" rows={4} className="[field-sizing:content] min-h-[6rem]" maxLength={8000}
            value={estado.observacoes ?? ""} onChange={(e) => mudar({ observacoes: semTravessao(e.target.value) || null })} />
        </section>
      </div>
    </div>
  );
}

function Bloco({ bloco: b, numero, aberto, onAlternar, children }: {
  bloco: BlocoRoteiro; numero: number; aberto: boolean; onAlternar: () => void; children: React.ReactNode;
}) {
  const essenciais = b.perguntas.filter((p) => p.essencial).length;
  const tipo = b.tipo === "matriz" ? (b.pilar ? "5 afirmações" : "Matriz 5x5") : b.tipo === "dados" ? "Dados a receber" : `${b.perguntas.length} ${b.perguntas.length === 1 ? "pergunta" : "perguntas"}`;
  return (
    <section id={`bloco-${b.id}`} className={cn(CLASSE_CARD, "scroll-mt-24")} aria-labelledby={`bloco-titulo-${b.id}`}>
      <button type="button" aria-expanded={aberto} aria-controls={`bloco-corpo-${b.id}`} onClick={onAlternar}
        className="pressionavel flex w-full items-start gap-3 rounded-[14px] p-4 text-left">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold tabular-nums">{numero}</span>
        <span className="min-w-0 flex-1">
          <span id={`bloco-titulo-${b.id}`} className="block font-semibold leading-snug">{b.titulo}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {b.minutos != null ? `${b.minutos} min` : "Depois da reunião"} · {tipo}{essenciais > 0 ? ` · ${essenciais} ${essenciais === 1 ? "essencial" : "essenciais"}` : ""}
          </span>
        </span>
        <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", aberto && "rotate-180")} aria-hidden />
      </button>
      {aberto && (
        <div id={`bloco-corpo-${b.id}`} className="space-y-4 border-t border-white/10 p-4">
          {b.objetivo && <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Objetivo:</span> {b.objetivo}</p>}
          {children}
        </div>
      )}
    </section>
  );
}

// Com a lista de dados pedidos (dados pedidos), este bloco só resume e leva para lá
function DadosNoPortal({ pedidos }: { pedidos: DadoPedido[] }) {
  const conferir = pedidos.filter((p) => p.status === "enviado" || p.status === "nao_tem").length;
  const faltam = pedidos.filter((p) => p.status === "pendente" || p.status === "ajustar").length;
  return (
    <div className="flex flex-col gap-3 rounded-[10px] bg-muted/60 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0">
        A lista de dados fica em Acesso ao portal e dados pedidos, e a empresa responde pelo portal.{" "}
        <span className="text-muted-foreground">{faltam} {faltam === 1 ? "falta" : "faltam"}, {conferir} para conferir.</span>
      </p>
      <Button asChild size="sm" variant="outline" className="shrink-0"><Link to="?aba=cliente">Ver os dados pedidos</Link></Button>
    </div>
  );
}

const OPCOES_DADO: { id: StatusDado; rotulo: string }[] = [
  { id: "pendente", rotulo: "Pendente" }, { id: "recebido", rotulo: "Recebido" }, { id: "nao_tem", rotulo: "Não tem" },
];

function DadosRecebidos({ bloco, dados, grupo, onChange }: {
  bloco: BlocoRoteiro; dados: Estado["dados"]; grupo: { nome: string | null; convite: string | null } | null | undefined;
  onChange: (id: string, v: { status?: StatusDado; nota?: string }) => void;
}) {
  return (
    <div className="space-y-4">
      <p className={cn("flex items-start gap-2 rounded-[10px] p-3 text-sm", grupo !== null ? "bg-muted/60" : "bg-warning/10")}>
        <Users className={cn("mt-0.5 size-4 shrink-0", grupo !== null ? "text-muted-foreground" : "text-warning")} aria-hidden />
        <span className="min-w-0">
          {grupo ? <>Os arquivos chegam pelo grupo {grupo.nome ? <strong className="font-medium">{grupo.nome}</strong> : "do WhatsApp"}. Marque o que já chegou.</>
            : grupo === undefined ? "Os arquivos chegam pelo grupo de WhatsApp do cliente. Marque o que já chegou."
            : "O lead ainda não tem grupo de WhatsApp ligado. Crie ou ligue o grupo na aba Resumo para receber os arquivos."}
          {grupo?.convite && (
            <a href={grupo.convite} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-1 font-medium underline underline-offset-2">
              Abrir o grupo<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only"> (abre em outra aba)</span>
            </a>
          )}
        </span>
      </p>
      <ul className="divide-y divide-white/10">
        {bloco.perguntas.map((p) => {
          const d = dados[p.id];
          const status = d?.status ?? "pendente";
          return (
            <li key={p.id} className="grid gap-2 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_18rem] md:items-start md:gap-4">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                  <span>{p.texto}</span>
                  {p.essencial && <SeloEssencial feito={status !== "pendente"} />}
                </p>
                {p.ajuda && <p className="mt-0.5 text-xs text-muted-foreground">{p.ajuda}</p>}
                <Input className="mt-2 h-9" aria-label={`Observação sobre ${p.texto}`} maxLength={300}
                  placeholder="Observação, por exemplo o período do arquivo"
                  value={d?.nota ?? ""} onChange={(e) => onChange(p.id, { status, nota: semTravessao(e.target.value) })} />
              </div>
              <Segmentado<StatusDado> rotulo={`Situação de ${p.texto}`} opcoes={OPCOES_DADO} valor={status}
                onChange={(v) => onChange(p.id, { status: v, nota: d?.nota ?? "" })} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SeloEssencial({ feito }: { feito: boolean }) {
  return feito ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-menta-400"><Check className="size-3.5" aria-hidden />Essencial</span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">Essencial</span>
  );
}

function LinhaProgresso({ rotulo, valor, ok }: { rotulo: string; valor: string; ok?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className={cn("flex items-center gap-1 tabular-nums", ok && "text-menta-400")}>{ok && <Check className="size-3.5" aria-hidden />}{valor}</dd>
    </div>
  );
}

function EstadoSalvamento({ estado, salvoEm, falha, aoTentar }: { estado: Salvamento; salvoEm: string | null; falha: string | null; aoTentar: () => void }) {
  if (estado === "salvando") return <span className="flex items-center gap-1 text-xs text-muted-foreground" role="status"><Loader2 className="size-3.5 animate-spin" aria-hidden />Salvando</span>;
  if (estado === "erro") {
    return (
      <span className="flex flex-col items-end gap-1 text-right text-xs text-destructive" role="alert">
        <span className="flex items-center gap-1"><CircleAlert className="size-3.5" aria-hidden />Não salvou</span>
        {falha && <span className="max-w-[12rem] text-muted-foreground">{falha}</span>}
        <button type="button" onClick={aoTentar} className="font-medium text-foreground underline underline-offset-2">Tentar de novo</button>
      </span>
    );
  }
  if (estado === "salvo") return <span className="flex items-center gap-1 text-xs text-muted-foreground" role="status"><Check className="size-3.5 text-menta-400" aria-hidden />Salvo</span>;
  return salvoEm ? <span className="text-xs text-muted-foreground">Salvo em {dataCurta(salvoEm)}</span> : <span className="text-xs text-muted-foreground">Ainda não iniciado</span>;
}

function contarPalavras(t: string) {
  return t.trim().split(/\s+/).filter(Boolean).length.toLocaleString("pt-BR");
}

function blocoCompleto(b: BlocoRoteiro, e: Estado) {
  if (b.tipo === "matriz") return b.pilar ? notasDoPilar(e.matriz, b.pilar) >= CRITERIOS.length : Object.keys(e.matriz).length >= TOTAL_PERGUNTAS;
  if (b.tipo === "dados") return b.perguntas.every((p) => (e.dados[p.id]?.status ?? "pendente") !== "pendente");
  return b.perguntas.every((p) => !!e.respostas[p.id]?.trim());
}
