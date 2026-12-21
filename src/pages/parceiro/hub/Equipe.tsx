import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { useAuth } from "@/hooks/useAuth";
import { data, haQuanto, hojeISO } from "@/lib/formato";
import type { StatusTarefa } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import { EsqueletoCartoes } from "@/components/hub/empresa/Partes";
import { ContasProvider, siglaConta, useContas } from "@/components/hub/empresa/contas";
import { diaMes, donoDe, useAtualizarTarefa, useTarefasEmpresa, type Tarefa } from "@/components/hub/empresa/dados";
import { DetalheTarefa, ListaDonos } from "@/components/hub/empresa/DetalheTarefa";
import { QuadroTarefas } from "@/components/hub/empresa/QuadroTarefas";
import { SemPermissaoEquipe, useEquipeEmpresa, type EquipeEmpresa, type PessoaEquipe } from "@/components/hub/empresa/equipe";

// Equipe (21/12/2026, migração 89; quadro por conta em 22/12/2026, migração 90). Só a conta principal da empresa vê esta tela.
// Pergunta da tela: "Como anda cada conta da empresa nas tarefas e no estudo?"
// Em cima, as contas lado a lado (atrasadas, a fazer, fazendo, feitas, aulas); ao escolher uma (?conta=), o quadro dela,
// a próxima tarefa e o que estudou. A conta principal também muda o andamento por aqui.
// Estados: carregando (esqueleto), erro (tentar de novo), sem permissão (conta que não é a principal), vazio (só a principal
// tem acesso), parcial (tarefas concluídas antes de 21/12 não guardam quem concluiu: aviso com a contagem).

const cartao = "sombra-cartao rounded-[14px] border border-border bg-card";

export default function Equipe() {
  return <ContasProvider><EquipeDaEmpresa /></ContasProvider>;
}

function EquipeDaEmpresa() {
  const { perfil } = useAuth();
  const q = useEquipeEmpresa();
  const [params, setParams] = useSearchParams();
  const cabecalho = <Cabecalho titulo="Equipe" descricao="Como anda cada conta da empresa nas tarefas e no estudo?" />;

  if (!perfil?.parceiro_id || !perfil.is_responsavel_parceiro || q.error instanceof SemPermissaoEquipe) return <>{cabecalho}<SemPermissao /></>;
  if (q.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (q.error) return <>{cabecalho}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></>;
  const e = q.data;
  if (!e) return <>{cabecalho}<SemPermissao /></>;

  // Conta aberta: a da URL ou a primeira que não é você (a principal costuma querer ver as unidades)
  const pedida = params.get("conta");
  const escolhida = e.pessoas.find((p) => p.id === pedida) ?? e.pessoas.find((p) => !p.voce) ?? e.pessoas[0];
  const definir = (mudancas: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(mudancas)) { if (v == null) p.delete(k); else p.set(k, v); }
    setParams(p, { replace: true });
  };

  return (
    <div className="space-y-5">
      {cabecalho}
      {e.pessoas.length <= 1 && (
        <p className="rounded-[14px] border border-dashed border-border p-5 text-sm text-muted-foreground">
          Por enquanto só você tem acesso. Quando a Wise criar as contas das unidades, as tarefas e o estudo de cada uma aparecem aqui.
        </p>
      )}
      <Contas e={e} escolhida={escolhida?.id} escolher={(id) => {
        definir({ conta: id, tarefa: null });
        // No celular o quadro fica abaixo da lista: leva a pessoa até ele
        if (window.innerWidth < 768) {
          const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          requestAnimationFrame(() => document.getElementById("conta-titulo")?.scrollIntoView({ block: "start", behavior: suave ? "smooth" : "auto" }));
        }
      }} />
      {escolhida && <PainelConta p={escolhida} aberta={params.get("tarefa")} abrir={(id) => definir({ tarefa: id })} fechar={() => definir({ tarefa: null })} />}
    </div>
  );
}

// ------------------------------------------------------------------ contas lado a lado
const COLUNAS: { chave: "atrasadas" | "a_fazer" | "fazendo" | "feitas"; rotulo: string }[] = [
  { chave: "atrasadas", rotulo: "Atrasadas" }, { chave: "a_fazer", rotulo: "A fazer" }, { chave: "fazendo", rotulo: "Fazendo" }, { chave: "feitas", rotulo: "Feitas" },
];

function Contas({ e, escolhida, escolher }: { e: EquipeEmpresa; escolhida?: string; escolher: (id: string) => void }) {
  const { feitas_sem_autor, sem_conta } = e.plano;
  return (
    <section aria-labelledby="contas-titulo" className={cn(cartao, "overflow-hidden")}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pb-2 pt-5 sm:px-6">
        <h2 id="contas-titulo" className="text-[1.0625rem] font-semibold">Contas</h2>
        <p className="text-xs text-muted-foreground">Escolha uma conta para ver o quadro dela</p>
      </div>
      {/* Cabeçalho das colunas, só onde cabe numa linha */}
      <div aria-hidden className="hidden grid-cols-[minmax(0,1fr)_repeat(5,4.5rem)] gap-2 px-6 pb-1 text-xs text-muted-foreground md:grid">
        <span>Conta</span>
        {COLUNAS.map((c) => <span key={c.chave} className="text-right">{c.rotulo}</span>)}
        <span className="text-right">Aulas</span>
      </div>
      <ul className="divide-y divide-border border-t border-border">
        {e.pessoas.map((p) => {
          const ativa = p.id === escolhida;
          return (
            <li key={p.id}>
              <button type="button" onClick={() => escolher(p.id)} aria-pressed={ativa}
                className={cn("pressionavel grid w-full grid-cols-4 items-center gap-x-2 gap-y-2 px-5 py-3 text-left outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6 md:grid-cols-[minmax(0,1fr)_repeat(5,4.5rem)]",
                  ativa && "bg-primary/[0.07] hover:bg-primary/10")}>
                <span className="col-span-4 flex min-w-0 items-center gap-2.5 md:col-span-1">
                  <AvatarEmpresa nome={p.nome} caminho={p.foto_caminho} tamanho="sm" />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate text-sm font-semibold">{p.nome}</span>
                      {p.lideranca && <Pilula tom="menta">Principal</Pilula>}
                      {p.voce && <Pilula>Você</Pilula>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{siglaConta(p.nome)} no quadro</span>
                  </span>
                </span>
                {COLUNAS.map((c) => (
                  <Numero key={c.chave} rotulo={c.rotulo} valor={p.tarefas[c.chave]} destaque={c.chave === "atrasadas" && p.tarefas.atrasadas > 0} />
                ))}
                <Numero rotulo="Aulas" valor={p.aulas_concluidas} className="hidden md:block" />
              </button>
            </li>
          );
        })}
      </ul>
      {(sem_conta > 0 || feitas_sem_autor > 0) && (
        <div className="space-y-1 border-t border-border px-5 py-3 text-xs text-muted-foreground sm:px-6">
          {sem_conta > 0 && <p>{sem_conta === 1 ? "1 tarefa é" : `${sem_conta} tarefas são`} da empresa toda e {sem_conta === 1 ? "aparece" : "aparecem"} com a conta principal.</p>}
          {feitas_sem_autor > 0 && (
            <p>{feitas_sem_autor === 1 ? "1 tarefa foi concluída" : `${feitas_sem_autor} tarefas foram concluídas`} antes de as contas serem separadas e não {feitas_sem_autor === 1 ? "mostra" : "mostram"} quem concluiu.</p>
          )}
        </div>
      )}
    </section>
  );
}

function Numero({ rotulo, valor, destaque, className }: { rotulo: string; valor: number; destaque?: boolean; className?: string }) {
  return (
    <span className={cn("min-w-0 md:text-right", className)}>
      <span className="block text-[0.6875rem] text-muted-foreground md:sr-only">{rotulo}</span>
      <span className={cn("block text-lg font-semibold tabular-nums leading-tight", destaque ? "text-warning" : valor === 0 && "text-muted-foreground")}>{valor}</span>
    </span>
  );
}

// ------------------------------------------------------------------ a conta escolhida: quadro, próxima e estudo
function situacaoAcesso(ate: string | null) {
  if (!ate) return { texto: "Acesso sem prazo", perigo: false };
  if (ate < hojeISO()) return { texto: `Acesso terminou em ${data(ate)}`, perigo: true };
  return { texto: `Acesso até ${data(ate)}`, perigo: false };
}

function PainelConta({ p, aberta, abrir, fechar }: { p: PessoaEquipe; aberta: string | null; abrir: (id: string) => void; fechar: () => void }) {
  const { principal } = useContas();
  const tarefasQ = useTarefasEmpresa();
  const mudar = useAtualizarTarefa();
  const todas = useMemo(() => tarefasQ.data ?? [], [tarefasQ.data]);
  // Tarefa sem conta é da empresa toda e entra no quadro da conta principal
  const daConta = useMemo(() => todas.filter((t) => (t.responsavel_perfil_id ?? principal?.id) === p.id), [todas, principal?.id, p.id]);
  const donos = useMemo(() => [...new Set(todas.map(donoDe).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")), [todas]);
  const acesso = situacaoAcesso(p.acesso_ate);
  const tarefaAberta = aberta ? todas.find((t) => t.id === aberta) ?? null : null;
  const { atrasadas, semana, proxima } = p.tarefas;

  function mudarStatus(t: Tarefa, s: StatusTarefa) {
    mudar.mutate({ id: t.id, mudanca: { status: s } });
    if (s === "feito") toast.success("Tarefa concluída.", { action: { label: "Desfazer", onClick: () => mudar.mutate({ id: t.id, mudanca: { status: t.status } }) } });
  }

  return (
    <section aria-labelledby="conta-titulo" className="space-y-4">
      <div className={cn(cartao, "flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6")}>
        <div className="flex min-w-0 items-center gap-3">
          <AvatarEmpresa nome={p.nome} caminho={p.foto_caminho} tamanho="md" />
          <div className="min-w-0">
            <h2 id="conta-titulo" className="break-words text-[1.0625rem] font-semibold">{p.nome}</h2>
            {p.email && <p className="break-all text-sm text-muted-foreground">{p.email}</p>}
          </div>
        </div>
        <div className="text-sm sm:text-right">
          <p className={acesso.perigo ? "text-destructive" : "text-muted-foreground"}>{acesso.texto}</p>
          <p className="text-muted-foreground">{p.ultimo_acesso ? `Entrou ${haQuanto(p.ultimo_acesso)}` : "Ainda não entrou"}</p>
        </div>
        <p className="w-full text-sm">
          {atrasadas > 0
            ? <span className="font-medium text-warning">{atrasadas === 1 ? "1 tarefa atrasada" : `${atrasadas} tarefas atrasadas`}. </span>
            : <span className="text-muted-foreground">Nada atrasado. </span>}
          {semana > 0 && <span>{semana === 1 ? "1 vence" : `${semana} vencem`} nos próximos 7 dias. </span>}
          {proxima && <span className="text-muted-foreground">Próxima: <span className="text-foreground">{proxima.titulo}</span>{proxima.prazo ? `, até ${diaMes(proxima.prazo)}` : ""}.</span>}
        </p>
      </div>

      {tarefasQ.isLoading ? <EsqueletoCartoes linhas={3} className="[&>div]:h-16" />
        : tarefasQ.error ? <ErroCarga erro={tarefasQ.error} aoTentar={() => tarefasQ.refetch()} />
        : daConta.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Esta conta ainda não tem tarefas.</p>
        ) : <QuadroTarefas tarefas={daConta} abrir={abrir} mudarStatus={mudarStatus} mostrarConta={false} />}

      <div className={cn(cartao, "grid gap-5 p-5 sm:p-6 md:grid-cols-2")}>
        <Bloco titulo="Estudo" numero={p.aulas_concluidas} rotuloNumero={p.aulas_concluidas === 1 ? "aula concluída" : "aulas concluídas"}
          extra={p.aulas_abertas > p.aulas_concluidas ? `${p.aulas_abertas - p.aulas_concluidas} em andamento` : null}
          vazio="Nenhuma aula aberta ainda.">
          {p.aulas_recentes.map((a) => (
            <li key={a.slug} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words">{a.titulo}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{a.concluida ? `concluída ${data(a.quando)}` : `aberta ${data(a.quando)}`}</span>
            </li>
          ))}
        </Bloco>
        <Bloco titulo="Concluídas por esta conta" numero={p.tarefas_feitas} rotuloNumero={p.tarefas_feitas === 1 ? "tarefa" : "tarefas"}
          vazio="Nenhuma tarefa concluída ainda.">
          {p.tarefas_recentes.map((t, i) => (
            <li key={`${t.titulo}-${i}`} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words">{t.titulo}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{data(t.quando)}</span>
            </li>
          ))}
        </Bloco>
      </div>

      <ListaDonos donos={donos} />
      <DetalheTarefa t={tarefaAberta} aberta={!!tarefaAberta} aoFechar={fechar} donos={donos} />
    </section>
  );
}

function Bloco({ titulo, numero, rotuloNumero, extra, vazio, children }: {
  titulo: string; numero: number; rotuloNumero: string; extra?: string | null; vazio: string; children: React.ReactNode;
}) {
  const temItens = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <section className="min-w-0 space-y-2">
      <h3 className="text-xs font-medium text-muted-foreground">{titulo}</h3>
      <p className="text-sm">
        <span className="text-xl font-semibold tabular-nums">{numero}</span> {rotuloNumero}
        {extra && <span className="text-muted-foreground">, {extra}</span>}
      </p>
      {temItens ? <ul className="space-y-1.5 text-sm">{children}</ul> : <p className="text-sm text-muted-foreground">{vazio}</p>}
    </section>
  );
}

function SemPermissao() {
  return (
    <section className="flex flex-col items-start gap-3 rounded-[14px] border border-dashed border-border p-6">
      <Lock className="h-5 w-5 text-muted-foreground" aria-hidden />
      <h2 className="font-semibold">A Equipe é da conta principal da empresa</h2>
      <p className="max-w-[60ch] text-sm text-muted-foreground">Aqui a conta principal acompanha as tarefas e o estudo de cada conta. As suas tarefas e aulas continuam em Tarefas e Formação.</p>
      <Button asChild variant="outline" size="sm"><Link to="/parceiro">Voltar ao início</Link></Button>
    </section>
  );
}
