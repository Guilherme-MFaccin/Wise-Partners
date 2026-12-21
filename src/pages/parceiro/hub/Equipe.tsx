import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { data, haQuanto, hojeISO } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EsqueletoCartoes } from "@/components/hub/empresa/Partes";
import { SemPermissaoEquipe, useEquipeEmpresa, type EquipeEmpresa, type PessoaEquipe } from "@/components/hub/empresa/equipe";

// Equipe (21/12/2026, migração 89). Só a liderança da empresa (o acesso responsável) vê esta tela.
// Pergunta da tela: "O que cada pessoa da empresa já estudou e fez no plano?"
// Estados: carregando (esqueleto), erro (tentar de novo), sem permissão (acesso que não é a liderança), vazio (só a liderança
// tem acesso), parcial (tarefas concluídas antes de 21/12 não guardam quem concluiu: aviso com a contagem).

const cartao = "sombra-cartao rounded-[14px] border border-border bg-card p-5 sm:p-6";

export default function Equipe() {
  const { perfil } = useAuth();
  const q = useEquipeEmpresa();
  const cabecalho = <Cabecalho titulo="Equipe" descricao="O que cada pessoa da empresa já estudou e fez no plano?" />;

  if (!perfil?.parceiro_id || !perfil.is_responsavel_parceiro || q.error instanceof SemPermissaoEquipe) return <>{cabecalho}<SemPermissao /></>;
  if (q.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (q.error) return <>{cabecalho}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></>;
  const e = q.data;
  if (!e) return <>{cabecalho}<SemPermissao /></>;
  const outras = e.pessoas.filter((p) => !p.voce);

  return (
    <div className="space-y-5">
      {cabecalho}
      <ResumoPlano e={e} />
      {outras.length === 0 && (
        <p className="rounded-[14px] border border-dashed border-border p-5 text-sm text-muted-foreground">
          Por enquanto só você tem acesso. Quando a Wise criar os acessos das outras pessoas, o estudo e as tarefas de cada uma aparecem aqui.
        </p>
      )}
      <ul className="space-y-4" aria-label="Pessoas com acesso">
        {[...outras, ...e.pessoas.filter((p) => p.voce)].map((p) => <CartaoPessoa key={p.id} p={p} />)}
      </ul>
    </div>
  );
}

function ResumoPlano({ e }: { e: EquipeEmpresa }) {
  const { total, feitas, atrasadas, feitas_sem_autor } = e.plano;
  if (total === 0) {
    return <p className="text-sm text-muted-foreground">O plano ainda não tem tarefas publicadas. O estudo das aulas já aparece por pessoa.</p>;
  }
  return (
    <section aria-labelledby="plano-titulo" className={cn(cartao, "space-y-3")}>
      <h2 id="plano-titulo" className="text-[1.0625rem] font-semibold">Plano da empresa</h2>
      <dl className="grid grid-cols-3 gap-3">
        <Numero rotulo="Tarefas" valor={total} />
        <Numero rotulo="Concluídas" valor={feitas} />
        <Numero rotulo="Atrasadas" valor={atrasadas} destaque={atrasadas > 0} />
      </dl>
      {feitas_sem_autor > 0 && (
        <p className="text-xs text-muted-foreground">
          {feitas_sem_autor === 1 ? "1 tarefa foi concluída" : `${feitas_sem_autor} tarefas foram concluídas`} antes de os acessos serem separados e não {feitas_sem_autor === 1 ? "mostra" : "mostram"} quem concluiu.
        </p>
      )}
      <Button asChild variant="outline" size="sm"><Link to="/parceiro/tarefas">Ver as tarefas</Link></Button>
    </section>
  );
}

function Numero({ rotulo, valor, destaque }: { rotulo: string; valor: number; destaque?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={cn("text-2xl font-semibold tabular-nums leading-tight", destaque && "text-warning")}>{valor}</dd>
    </div>
  );
}

function situacaoAcesso(ate: string | null) {
  if (!ate) return { texto: "Acesso sem prazo", tom: "neutro" as const };
  if (ate < hojeISO()) return { texto: `Acesso terminou em ${data(ate)}`, tom: "perigo" as const };
  return { texto: `Acesso até ${data(ate)}`, tom: "neutro" as const };
}

function CartaoPessoa({ p }: { p: PessoaEquipe }) {
  const acesso = situacaoAcesso(p.acesso_ate);
  return (
    <li className={cn(cartao, "space-y-5")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 text-[1.0625rem] font-semibold">
            <span className="break-words">{p.nome}</span>
            {p.lideranca && <Pilula tom="menta">Liderança</Pilula>}
            {p.voce && <Pilula>Você</Pilula>}
          </h2>
          {p.email && <p className="mt-0.5 break-all text-sm text-muted-foreground">{p.email}</p>}
        </div>
        <div className="text-left text-sm sm:text-right">
          <p className={cn(acesso.tom === "perigo" ? "text-destructive" : "text-muted-foreground")}>{acesso.texto}</p>
          <p className="text-muted-foreground">{p.ultimo_acesso ? `Entrou ${haQuanto(p.ultimo_acesso)}` : "Ainda não entrou"}</p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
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
        <Bloco titulo="Execução" numero={p.tarefas_feitas} rotuloNumero={p.tarefas_feitas === 1 ? "tarefa concluída" : "tarefas concluídas"}
          vazio="Nenhuma tarefa do plano concluída ainda.">
          {p.tarefas_recentes.map((t, i) => (
            <li key={`${t.titulo}-${i}`} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words">{t.titulo}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{data(t.quando)}</span>
            </li>
          ))}
        </Bloco>
      </div>
    </li>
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
      <h2 className="font-semibold">A Equipe é da liderança da empresa</h2>
      <p className="max-w-[60ch] text-sm text-muted-foreground">Aqui a liderança acompanha o estudo e as tarefas de cada acesso. As suas tarefas e aulas continuam em Tarefas e Formação.</p>
      <Button asChild variant="outline" size="sm"><Link to="/parceiro">Voltar ao início</Link></Button>
    </section>
  );
}
