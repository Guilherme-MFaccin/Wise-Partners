import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, CircleAlert, ExternalLink, Loader2, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mensagemErro } from "@/lib/erros";
import { data as dataCurta, minutosParaHoras, semTravessao } from "@/lib/formato";
import { TOTAL_PERGUNTAS, type ResultadoMatriz } from "@/lib/diagnostico";
import { cn } from "@/lib/utils";
import {
  gravarDiagnostico, minutosDoRoteiro, useDiagnosticoLead, useRoteiroDoDiagnostico,
  type BlocoRoteiro, type CamposDiagnostico, type ConteudoRoteiro, type DiagnosticoLead, type Modalidade, type StatusDado,
} from "./dados";
import { useAcordoDoLead, useConcluirDiagnostico } from "./acordo";
import { MatrizEditor } from "./Matriz";
import { PassoAcordo } from "./PassoAcordo";
import { Link } from "react-router-dom";
import { useDadosPedidos, type DadoPedido } from "@/components/hub/jornada/dados";
import { calcularProgresso, notasMarcadas, semAceiteRepetido } from "./progresso";

// A reunião de diagnóstico, na ordem em que acontece (01/2027): ler o acordo, convidar para a pesquisa, conversar pelo roteiro ativo, marcar as
// 25 notas da Matriz 5x5 e concluir. Depois vem o que ajuda a escrever o plano: transcrição e observações. Tudo salva sozinho, pouco depois de
// parar de digitar. Concluído o diagnóstico, as notas não mudam mais.

type Estado = Required<Pick<DiagnosticoLead, "respostas" | "matriz" | "dados">> &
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
  const conversa = useMemo(() => roteiro.data && semAceiteRepetido(roteiro.data.conteudo), [roteiro.data]);

  if (diag.isLoading || roteiro.isLoading) return <Carregando texto="Carregando o diagnóstico" />;
  if (diag.error) return <ErroCarga erro={diag.error} aoTentar={() => diag.refetch()} />;
  if (roteiro.error) return <ErroCarga erro={roteiro.error} aoTentar={() => roteiro.refetch()} />;
  if (!roteiro.data || !conversa) {
    return (
      <Vazio titulo="Nenhum roteiro ativo">
        O gerente escolhe o roteiro em Consultoria, Roteiro. Sem ele não dá para registrar a reunião.
      </Vazio>
    );
  }
  return <Formulario key={indicacaoId} indicacaoId={indicacaoId} inicial={diag.data ?? null} roteiro={conversa}
    versao={roteiro.data.versao} dataReuniao={dataReuniao} grupo={grupo} />;
}

function Formulario({ indicacaoId, inicial, roteiro, versao, dataReuniao, grupo }: {
  indicacaoId: string; inicial: DiagnosticoLead | null; roteiro: ConteudoRoteiro; versao: string;
  dataReuniao: string | null; grupo: { nome: string | null; convite: string | null } | null | undefined;
}) {
  const qc = useQueryClient();
  const [estado, setEstado] = useState<Estado>(() => ({
    respostas: inicial?.respostas ?? {}, matriz: inicial?.matriz ?? {}, dados: inicial?.dados ?? {},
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
  const conversas = useMemo(() => roteiro.blocos.filter((b) => b.tipo !== "matriz"), [roteiro]);
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set());
  const alternar = (id: string) => setAbertos((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });

  const acordoQ = useAcordoDoLead(indicacaoId);
  const acordo = acordoQ.data;
  const concluir = useConcluirDiagnostico(indicacaoId);
  const concluidoEm = inicial?.concluido_em ?? acordo?.concluido_em ?? null;
  const notas = notasMarcadas(estado.matriz), faltam = TOTAL_PERGUNTAS - notas;
  const motivo = !acordo ? "Carregando a resposta do acordo." : !acordo.consultoria.aceitou
    ? (acordo.consultoria.aceitou === false ? "A empresa não aceitou o acordo. Sem ele, o diagnóstico não é concluído." : "Falta registrar o aceite do acordo, no passo 1.")
    : faltam ? `${faltam === 1 ? "Falta 1 nota" : `Faltam ${faltam} notas`} no passo 4.` : null;
  async function fechar() {
    // As últimas notas podem estar na fila: grava antes de concluir
    gravar();
    await fila.current;
    if (Object.keys(pendentes.current).length) return;
    concluir.mutate(undefined, { onSuccess: () => toast.success("Diagnóstico concluído. O próximo passo é o plano.") });
  }
  const erroDoAcordo = acordoQ.error ? <ErroCarga erro={acordoQ.error} aoTentar={() => acordoQ.refetch()} /> : <p className="text-sm text-muted-foreground" role="status">Carregando o texto</p>;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 space-y-5">
        <Passo n={1} titulo="Leia o acordo em voz alta" detalhe="Sem o sim da empresa, o diagnóstico não começa." feito={!!acordo?.consultoria.aceitou}>
          {acordo ? <PassoAcordo indicacaoId={indicacaoId} tipo="consultoria" acordo={acordo} pergunta="A empresa aceita?" depoisDoNao="Combine com quem indicou antes de seguir." /> : erroDoAcordo}
        </Passo>
        <Passo n={2} titulo="Leia o convite da pesquisa" detalhe="É opcional. O sim ou o não mudam nada na consultoria." feito={acordo != null && acordo.pesquisa.aceitou !== null}>
          {acordo ? <PassoAcordo indicacaoId={indicacaoId} tipo="pesquisa" acordo={acordo} pergunta="A empresa quer participar?" sugestao={acordo.consultoria.nome} depoisDoNao="Tudo bem. Siga a reunião do mesmo jeito." /> : erroDoAcordo}
        </Passo>

        <Passo n={3} titulo="Converse sobre a empresa" feito={progresso.perguntas > 0 && progresso.respondidas === progresso.perguntas}
          detalhe={`Siga os blocos e anote o que ouvir. ${progresso.respondidas} de ${progresso.perguntas} perguntas anotadas.`}>
          <ol className="divide-y divide-border overflow-hidden rounded-[14px] border border-border">
            {conversas.map((b) => (
              <Bloco key={b.id} bloco={b} feitas={b.tipo === "perguntas" ? b.perguntas.filter((p) => estado.respostas[p.id]?.trim()).length : undefined} aberto={abertos.has(b.id)} onAlternar={() => alternar(b.id)}>
                {b.tipo === "perguntas" && (
                  <ol className="space-y-5">
                    {b.perguntas.map((p) => (
                      <li key={p.id} className="space-y-1.5">
                        <Label htmlFor={`resp-${p.id}`} className="block text-[0.9375rem] leading-snug">{p.texto}</Label>
                        {p.ajuda && <p className="text-[0.8125rem] leading-snug text-muted-foreground">{p.ajuda}</p>}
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
          </ol>
        </Passo>

        <Passo n={4} titulo="Marque as 25 notas" feito={!faltam} detalhe={concluidoEm ? "Diagnóstico concluído. As notas não mudam mais." : "Leia cada frase, peça um exemplo e marque a nota pelo que a empresa mostrou."}>
          <MatrizEditor notas={estado.matriz} resultado={resultado} desabilitado={!!concluidoEm} notasCliente={inicial?.matriz_cliente}
            onChange={(k, n) => mudar({ matriz: { ...atual.current.matriz, [k]: n } })} />
        </Passo>

        <Passo n={5} titulo={concluidoEm ? "Diagnóstico concluído" : "Conclua o diagnóstico"} feito={!!concluidoEm}
          detalhe={concluidoEm ? `Concluído em ${dataCurta(concluidoEm)}. O próximo passo é o plano de ação.` : "As notas ficam guardadas como estão, e o cliente passa para a etapa dos dados."}>
          {concluidoEm ? <Button asChild className="h-12 w-full sm:w-auto sm:px-6"><Link to="?aba=plano">Ir para o plano</Link></Button> : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              <Button className="h-12 w-full text-base sm:w-auto sm:px-8" disabled={!!motivo || concluir.isPending || salvamento === "erro"} aria-describedby={motivo ? "motivo-concluir" : undefined} onClick={fechar}>
                {concluir.isPending && <Loader2 className="animate-spin" aria-hidden />} Concluir o diagnóstico
              </Button>
              {motivo && <p id="motivo-concluir" className="text-sm text-muted-foreground">{motivo}</p>}
            </div>
          )}
        </Passo>

        <h2 className="px-1 pt-3 text-lg font-semibold tracking-[-0.012em]">Para escrever o plano</h2>
        <section className={cn(CLASSE_CARD, "space-y-2 p-4 sm:p-5")} aria-labelledby="transcricao-titulo">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="transcricao-titulo" className="font-semibold">Transcrição</h3>
            {!!estado.transcricao?.trim() && <span className="text-xs tabular-nums text-muted-foreground">{contarPalavras(estado.transcricao)} palavras</span>}
          </div>
          <p className="text-sm text-muted-foreground">Cole a transcrição da reunião. Ela entra no texto que você leva ao Claude para escrever o plano.</p>
          <Textarea aria-labelledby="transcricao-titulo" rows={6} className="max-h-[32rem]" maxLength={200000}
            placeholder="Cole aqui a transcrição"
            value={estado.transcricao ?? ""} onChange={(e) => mudar({ transcricao: e.target.value || null })} />
        </section>
        <section className={cn(CLASSE_CARD, "space-y-2 p-4 sm:p-5")} aria-labelledby="observacoes-titulo">
          <h3 id="observacoes-titulo" className="font-semibold">Observações do consultor</h3>
          <p className="text-sm text-muted-foreground">O que você percebeu e não está nas respostas: clima, resistências, quem decide de verdade.</p>
          <Textarea aria-labelledby="observacoes-titulo" rows={4} className="[field-sizing:content] min-h-[6rem]" maxLength={8000}
            value={estado.observacoes ?? ""} onChange={(e) => mudar({ observacoes: semTravessao(e.target.value) || null })} />
        </section>
      </div>

      <aside className="min-w-0">
        <section className={cn(CLASSE_CARD, "space-y-4 p-4 sm:p-5 lg:sticky lg:top-20")} aria-labelledby="reuniao-titulo">
          <header className="flex items-start justify-between gap-2">
            <h2 id="reuniao-titulo" className="font-semibold">Reunião</h2>
            <EstadoSalvamento estado={salvamento} salvoEm={salvoEm} />
          </header>
          <p className="text-sm text-muted-foreground">Reserve cerca de {minutosParaHoras(roteiro.duracao_min ?? minutosDoRoteiro(roteiro))}.</p>
          <div className="space-y-1.5">
            <Label htmlFor="diag-data">Data</Label>
            <Input id="diag-data" type="date" value={(estado.realizado_em ?? "").slice(0, 10)} onChange={(e) => mudar({ realizado_em: e.target.value || null })} />
            {!estado.realizado_em && dataReuniao && <p className="text-xs text-muted-foreground">Marcada para {dataCurta(dataReuniao)}.</p>}
          </div>
          <div className="space-y-1.5">
            <span className="text-sm font-medium" id="diag-modalidade">Como foi</span>
            <Segmentado<Modalidade | "">
              rotulo="Como foi a reunião"
              opcoes={[{ id: "online", rotulo: "Online" }, { id: "presencial", rotulo: "Presencial" }]}
              valor={estado.modalidade ?? ""} onChange={(v) => mudar({ modalidade: v || null })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="diag-participantes">Quem participou</Label>
            <Textarea id="diag-participantes" rows={2} className="min-h-0 [field-sizing:content]" maxLength={500}
              placeholder="Nome e cargo de cada um"
              value={estado.participantes ?? ""} onChange={(e) => mudar({ participantes: semTravessao(e.target.value) || null })} />
          </div>
        </section>
      </aside>

      {salvamento === "erro" && (
        <div role="alert" className="sombra-flutuante sticky bottom-[calc(var(--barra-app,0px)+1rem)] z-10 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-destructive/50 bg-card/90 p-3 backdrop-blur-xl lg:col-span-2">
          <p className="flex min-w-0 items-start gap-2 text-sm"><CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden /><span><strong className="font-semibold">O que você escreveu ainda não foi salvo.</strong> {falha}</span></p>
          <Button className="h-11" onClick={gravar}>Tentar de novo</Button>
        </div>
      )}
    </div>
  );
}

// Um passo da reunião: o número, o que fazer e, quando já foi feito, o certo no lugar do número
function Passo({ n, titulo, detalhe, feito, children }: { n: number; titulo: string; detalhe: string; feito: boolean; children: React.ReactNode }) {
  return (
    <section className="sombra-cartao rounded-[22px] border border-border bg-card p-5 sm:p-7" aria-labelledby={`passo-${n}`}>
      <header className="mb-5 flex items-start gap-3.5">
        <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums", feito ? "bg-primary text-primary-foreground" : "bg-muted")}>{feito ? <Check className="size-4" strokeWidth={3} /> : n}</span>
        <div className="min-w-0">
          <h2 id={`passo-${n}`} className="text-balance text-xl font-semibold leading-8 tracking-[-0.018em]"><span className="sr-only">Passo {n}{feito ? ", feito" : ""}: </span>{titulo}</h2>
          <p className="mt-0.5 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{detalhe}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

function Bloco({ bloco: b, feitas, aberto, onAlternar, children }: {
  bloco: BlocoRoteiro; feitas?: number; aberto: boolean; onAlternar: () => void; children: React.ReactNode;
}) {
  const n = b.perguntas.length;
  return (
    <li>
      <h3>
        <button type="button" aria-expanded={aberto} aria-controls={`bloco-corpo-${b.id}`} onClick={onAlternar}
          className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-100 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-medium leading-snug">{b.titulo}</span>
            <span className="mt-0.5 block text-[0.8125rem] tabular-nums leading-snug text-muted-foreground">
              {[b.minutos != null ? `${b.minutos} min` : "Depois da reunião", feitas != null && `${feitas} de ${n} anotadas`].filter(Boolean).join(", ")}
            </span>
          </span>
          {feitas != null && n > 0 && feitas === n && <Check className="size-4 shrink-0 text-menta-400" aria-hidden />}
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", aberto && "rotate-180")} aria-hidden />
        </button>
      </h3>
      {aberto && (
        <div id={`bloco-corpo-${b.id}`} className="space-y-4 border-t border-border px-4 py-5">
          {b.objetivo && <p className="text-sm leading-relaxed text-muted-foreground">{b.objetivo}</p>}
          {children}
        </div>
      )}
    </li>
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
            : "O lead ainda não tem grupo de WhatsApp ligado. Crie ou ligue o grupo no cartão do cliente para receber os arquivos."}
          {grupo?.convite && (
            <a href={grupo.convite} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-1 font-medium underline underline-offset-2">
              Abrir o grupo<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only"> (abre em outra aba)</span>
            </a>
          )}
        </span>
      </p>
      <ul className="divide-y divide-border">
        {bloco.perguntas.map((p) => {
          const d = dados[p.id];
          const status = d?.status ?? "pendente";
          return (
            <li key={p.id} className="grid gap-2 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_18rem] md:items-start md:gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{p.texto}</p>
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

function EstadoSalvamento({ estado, salvoEm }: { estado: Salvamento; salvoEm: string | null }) {
  const classe = "flex items-center gap-1 text-xs text-muted-foreground";
  if (estado === "salvando") return <span className={classe} role="status"><Loader2 className="size-3.5 animate-spin" aria-hidden />Salvando</span>;
  if (estado === "erro") return <span className="flex items-center gap-1 text-xs text-destructive"><CircleAlert className="size-3.5" aria-hidden />Não salvou</span>;
  if (estado === "salvo") return <span className={classe} role="status"><Check className="size-3.5 text-menta-400" aria-hidden />Salvo</span>;
  return <span className="text-xs text-muted-foreground">{salvoEm ? `Salvo em ${dataCurta(salvoEm)}` : "Salva sozinho"}</span>;
}

function contarPalavras(t: string) {
  return t.trim().split(/\s+/).filter(Boolean).length.toLocaleString("pt-BR");
}
