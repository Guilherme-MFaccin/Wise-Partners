import { useId, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronDown, Loader2, Lock, MessageCircle, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { BannerDaTela } from "@/components/layout/TopoDaTela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { useAuth } from "@/hooks/useAuth";
import { data, haQuanto, hojeISO, semTravessao } from "@/lib/formato";
import type { StatusTarefa } from "@/lib/hub/plano";
import { numeroWhatsApp } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import { EsqueletoCartoes } from "@/components/hub/empresa/Partes";
import { ContasProvider, useContas } from "@/components/hub/empresa/contas";
import { diaMes, donoDe, useAtualizarTarefa, useDadosEmpresa, useTarefasEmpresa, type Tarefa } from "@/components/hub/empresa/dados";
import { DetalheTarefa, ListaDonos } from "@/components/hub/empresa/DetalheTarefa";
import { QuadroTarefas } from "@/components/hub/empresa/QuadroTarefas";
import { SemPermissaoEquipe, useDefinirPessoa, useEquipeEmpresa, type EquipeEmpresa, type PessoaEquipe } from "@/components/hub/empresa/equipe";

// Equipe (21/12/2026, migração 89; quadro por conta em 22/12/2026, migração 90). Só a conta principal da empresa vê esta tela.
// Pergunta da tela: "Quem cuida de quê nas tarefas da empresa?"
// 26/12/2026: a aba é para acompanhar as contas quando mais de uma pessoa trabalha ao mesmo tempo. Cada conta é de uma pessoa
// (migração 100: o nome da conta é o da empresa ou da unidade, e a pessoa vem junto; sem ela, a linha pede o nome). O quadro de
// tarefas de cada conta fica fechado e abre ao toque (?conta= abre direto).
// Estados: carregando (esqueleto), erro (tentar de novo), sem permissão (conta que não é a principal), vazio (só a principal
// tem acesso), parcial (tarefas concluídas antes de 21/12 não guardam quem concluiu: aviso com a contagem).

const cartao = "sombra-cartao rounded-[20px] border border-border bg-card";

export default function Equipe() {
  return <ContasProvider><EquipeDaEmpresa /></ContasProvider>;
}

function EquipeDaEmpresa() {
  const { perfil } = useAuth();
  const q = useEquipeEmpresa();
  const dadosQ = useDadosEmpresa();
  const [params, setParams] = useSearchParams();
  const cabecalho = <Cabecalho titulo="Equipe" descricao="Quem cuida de quê nas tarefas da empresa?" />;

  if (!perfil?.parceiro_id || !perfil.is_responsavel_parceiro || q.error instanceof SemPermissaoEquipe) return <>{cabecalho}<SemPermissao /></>;
  if (q.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (q.error) return <>{cabecalho}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></>;
  const e = q.data;
  if (!e) return <>{cabecalho}<SemPermissao /></>;

  const aberta = params.get("conta");
  const definir = (mudancas: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(mudancas)) { if (v == null) p.delete(k); else p.set(k, v); }
    setParams(p, { replace: true });
  };
  const empresa = dadosQ.data?.nome ?? "empresa";
  const whats = numeroWhatsApp(dadosQ.data?.consultor?.telefone);
  const pedido = `Olá! Aqui é da ${empresa}. Quero criar uma conta no portal para outra pessoa da equipe. Nome e e-mail:`;

  return (
    <div className="space-y-8">
      <div>
        {cabecalho}
        <BannerDaTela foto="/banners/equipe.webp" id="equipe-banner" titulo="Uma conta para cada pessoa" acao={whats ? undefined : { rotulo: "Ver a equipe", to: "#tela" }}
          texto="Se mais gente da empresa vai cuidar das tarefas durante a consultoria, cada pessoa entra com a própria conta. Aqui você acompanha todas.">
          {whats && (
            <a href={`https://wa.me/${whats}?text=${encodeURIComponent(pedido)}`} target="_blank" rel="noopener noreferrer"
              className="pressionavel mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-puro/15 px-5 text-[0.9375rem] font-semibold backdrop-blur-md transition-colors hover:bg-puro/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-puro">
              <MessageCircle className="size-4" aria-hidden />Pedir mais uma conta<span className="sr-only"> (abre o WhatsApp em outra aba)</span>
            </a>
          )}
        </BannerDaTela>
      </div>
      <Contas e={e} aberta={aberta} tarefa={params.get("tarefa")}
        alternar={(id) => definir({ conta: aberta === id ? null : id, tarefa: null })} abrirTarefa={(id) => definir({ tarefa: id })} />
    </div>
  );
}

// ------------------------------------------------------------------ as contas, uma por linha
const COLUNAS: { chave: "atrasadas" | "a_fazer" | "fazendo" | "feitas"; rotulo: string }[] = [
  { chave: "a_fazer", rotulo: "A fazer" }, { chave: "fazendo", rotulo: "Fazendo" }, { chave: "feitas", rotulo: "Feitas" }, { chave: "atrasadas", rotulo: "Atrasadas" },
];

function Contas({ e, aberta, tarefa, alternar, abrirTarefa }: { e: EquipeEmpresa; aberta: string | null; tarefa: string | null; alternar: (id: string) => void; abrirTarefa: (id: string | null) => void }) {
  const { feitas_sem_autor, sem_conta } = e.plano;
  const so = e.pessoas.length <= 1;
  return (
    <section aria-labelledby="contas-titulo" className="space-y-4">
      <div>
        <h2 id="contas-titulo" className="font-display text-[1.5rem] font-bold leading-tight tracking-[-0.022em]">{so ? "A conta da empresa" : `As ${e.pessoas.length} contas da empresa`}</h2>
        <p className="mt-1.5 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          {so ? "Por enquanto só esta conta tem acesso, então as tarefas dela são as mesmas da aba Tarefas." : "Toque em Ver tarefas para abrir o quadro de uma conta."}
        </p>
      </div>
      <ul className="space-y-3">
        {e.pessoas.map((p) => <LinhaConta key={p.id} p={p} aberta={p.id === aberta} alternar={() => alternar(p.id)} tarefa={tarefa} abrirTarefa={abrirTarefa} />)}
      </ul>
      {(sem_conta > 0 && !so || feitas_sem_autor > 0) && (
        <div className="space-y-1 px-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
          {sem_conta > 0 && !so && <p>{sem_conta === 1 ? "1 tarefa é" : `${sem_conta} tarefas são`} da empresa toda e {sem_conta === 1 ? "aparece" : "aparecem"} com a conta principal.</p>}
          {feitas_sem_autor > 0 && (
            <p>{feitas_sem_autor === 1 ? "1 tarefa foi concluída" : `${feitas_sem_autor} tarefas foram concluídas`} antes de as contas serem separadas e não {feitas_sem_autor === 1 ? "mostra" : "mostram"} quem concluiu.</p>
          )}
        </div>
      )}
    </section>
  );
}

function LinhaConta({ p, aberta, alternar, tarefa, abrirTarefa }: { p: PessoaEquipe; aberta: boolean; alternar: () => void; tarefa: string | null; abrirTarefa: (id: string | null) => void }) {
  const [editando, setEditando] = useState(false);
  const idPainel = useId();
  const falta = p.pessoa === null; // undefined: o banco ainda não informa a pessoa
  const pessoa = p.pessoa ?? p.nome;
  // Conta criada com o nome da própria pessoa não repete o nome embaixo
  const conta = [pessoa !== p.nome || falta ? `Conta ${p.nome}` : null, p.cargo, p.lideranca ? "conta principal" : null].filter(Boolean).join(", ");
  return (
    <li className={cn(cartao, "overflow-hidden")}>
      <div className="grid gap-4 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-center lg:gap-8">
        <div className="flex min-w-0 items-center gap-3.5">
          <AvatarEmpresa nome={p.nome} caminho={p.foto_caminho} tamanho="md" />
          <div className="min-w-0">
            <h3 className="break-words text-[1.0625rem] font-semibold leading-snug">{falta ? p.nome : pessoa}{p.voce && <span className="font-normal text-muted-foreground"> (você)</span>}</h3>
            {(conta || p.email) && <p className="mt-0.5 break-words text-sm text-muted-foreground first-letter:uppercase">{conta || p.email}</p>}
            {p.pessoa !== undefined && !falta && !editando && (
              <button type="button" onClick={() => setEditando(true)} className="inline-flex min-h-11 items-center rounded-[6px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8">
                Trocar a pessoa<span className="sr-only"> da conta {p.nome}</span>
              </button>
            )}
          </div>
        </div>
        <dl className="grid grid-cols-4 gap-2 lg:w-[20rem]">
          {COLUNAS.map((c) => {
            const v = p.tarefas[c.chave];
            return (
              <div key={c.chave} className="flex min-w-0 flex-col-reverse">
                <dt className="truncate text-xs text-muted-foreground">{c.rotulo}</dt>
                <dd className={cn("text-xl font-semibold leading-tight tabular-nums", c.chave === "atrasadas" && v > 0 ? "text-warning" : v === 0 && "text-muted-foreground")}>{v}</dd>
              </div>
            );
          })}
        </dl>
        <Button type="button" variant="outline" className="h-11 rounded-full px-5" onClick={alternar} aria-expanded={aberta} aria-controls={idPainel}>
          {aberta ? "Fechar" : "Ver tarefas"}<span className="sr-only"> de {pessoa}</span>
          <ChevronDown className={cn("transition-transform duration-200 motion-reduce:transition-none", aberta && "rotate-180")} aria-hidden />
        </Button>
      </div>
      {(falta || editando) && <QuemUsa p={p} aoFechar={editando ? () => setEditando(false) : undefined} />}
      <div id={idPainel} hidden={!aberta}>
        {aberta && <PainelConta p={p} aberta={tarefa} abrir={abrirTarefa} fechar={() => abrirTarefa(null)} />}
      </div>
    </li>
  );
}

// Toda conta é de uma pessoa: enquanto falta o nome, a linha pede
function QuemUsa({ p, aoFechar }: { p: PessoaEquipe; aoFechar?: () => void }) {
  const id = useId();
  const definir = useDefinirPessoa();
  const [nome, setNome] = useState(p.pessoa ?? "");
  const [cargo, setCargo] = useState(p.cargo ?? "");
  const curto = nome.trim().length < 2;
  const salvar = (ev: FormEvent) => {
    ev.preventDefault();
    if (curto) return;
    definir.mutate({ conta: p.id, nome, cargo }, { onSuccess: () => { toast.success("Pronto, a conta tem o nome da pessoa."); aoFechar?.(); } });
  };
  return (
    <form onSubmit={salvar} className="border-t border-border bg-primary/[0.07] p-5 sm:p-6">
      <p className="flex items-center gap-2 font-semibold"><UserRound className="size-5 text-menta-400" aria-hidden />Quem usa esta conta?</p>
      <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">Cada conta é de uma pessoa. Assim todo mundo sabe quem está com cada tarefa.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-1.5"><Label htmlFor={`${id}-n`}>Nome e sobrenome</Label><Input id={`${id}-n`} value={nome} maxLength={80} autoComplete="off" autoFocus={!!aoFechar} onChange={(e) => setNome(semTravessao(e.target.value))} className="h-11" /></div>
        <div className="space-y-1.5"><Label htmlFor={`${id}-c`}>Cargo (opcional)</Label><Input id={`${id}-c`} value={cargo} maxLength={60} autoComplete="off" onChange={(e) => setCargo(semTravessao(e.target.value))} className="h-11" /></div>
        <div className="flex gap-2">
          <Button type="submit" className="h-11 rounded-full px-6" disabled={curto || definir.isPending}>{definir.isPending && <Loader2 className="animate-spin" aria-hidden />}Salvar</Button>
          {aoFechar && <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={aoFechar}>Cancelar</Button>}
        </div>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ a conta aberta: quadro, próxima e estudo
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
    <div className="space-y-5 border-t border-border bg-muted/40 p-4 sm:p-6">
      <div className="flex flex-col gap-1 text-sm sm:flex-row sm:justify-between sm:gap-6">
        <p>
          {atrasadas > 0
            ? <span className="font-medium text-warning">{atrasadas === 1 ? "1 tarefa atrasada" : `${atrasadas} tarefas atrasadas`}. </span>
            : <span className="text-muted-foreground">Nada atrasado. </span>}
          {semana > 0 && <span>{semana === 1 ? "1 vence" : `${semana} vencem`} nos próximos 7 dias. </span>}
          {proxima && <span className="text-muted-foreground">Próxima: <span className="text-foreground">{proxima.titulo}</span>{proxima.prazo ? `, até ${diaMes(proxima.prazo)}` : ""}.</span>}
        </p>
        <p className="shrink-0 text-muted-foreground">{p.ultimo_acesso ? `Entrou ${haQuanto(p.ultimo_acesso)}` : "Ainda não entrou"}. <span className={acesso.perigo ? "text-destructive" : undefined}>{acesso.texto}</span></p>
      </div>

      {tarefasQ.isLoading ? <EsqueletoCartoes linhas={3} className="[&>div]:h-16" />
        : tarefasQ.error ? <ErroCarga erro={tarefasQ.error} aoTentar={() => tarefasQ.refetch()} />
        : daConta.length === 0 ? (
          <p className="rounded-[18px] border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Esta conta ainda não tem tarefas.</p>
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
    </div>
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
    <section className="flex flex-col items-start gap-3 rounded-[20px] border border-dashed border-border p-6">
      <Lock className="h-5 w-5 text-muted-foreground" aria-hidden />
      <h2 className="font-semibold">A Equipe é da conta principal da empresa</h2>
      <p className="max-w-[60ch] text-sm text-muted-foreground">Aqui a conta principal acompanha as tarefas e o estudo de cada conta. As suas tarefas e aulas continuam nas abas do menu.</p>
      <Button asChild variant="outline" size="sm"><Link to="/parceiro">Voltar ao início</Link></Button>
    </section>
  );
}
