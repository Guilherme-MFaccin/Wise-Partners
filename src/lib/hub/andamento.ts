import { videoVisto } from "./video";
import type { StatusTarefa } from "./plano";

// Qual tarefa abre o Início (31/12/2026): a que está em Fazendo no quadro; com mais de uma, a que a pessoa mexeu ou assistiu por último.
// Sem nenhuma em Fazendo, a próxima do plano, para começar.
type T = { id: string; status: StatusTarefa; responsavel_perfil_id?: string | null; prazo?: string | null; ordem: number; updated_at?: string | null; conteudo_id?: string | null };
type Visto = { concluido_em: string | null; assistido_em?: string | null; segundos?: number | null; duracao_seg?: number | null };

const maior = (...x: (string | null | undefined)[]) => Math.max(0, ...x.map((v) => (v ? Date.parse(v) || 0 : 0)));

/** As tarefas da pessoa: as da conta dela e as da empresa toda */
export const minhasTarefas = <X extends Pick<T, "responsavel_perfil_id">>(tarefas: X[], eu: string | null | undefined) =>
  tarefas.filter((t) => !t.responsavel_perfil_id || t.responsavel_perfil_id === eu);

export function tarefaDoInicio<X extends T>(tarefas: X[], eu: string | null | undefined, vistoEm: (t: X) => string | null | undefined) {
  const minhas = minhasTarefas(tarefas, eu);
  const plano = (a: X, b: X) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999") || a.ordem - b.ordem;
  const fazendo = minhas.filter((t) => t.status === "fazendo")
    .sort((a, b) => maior(b.updated_at, vistoEm(b)) - maior(a.updated_at, vistoEm(a)) || plano(a, b));
  const proxima = fazendo.length ? null : minhas.filter((t) => t.status === "a_fazer").sort(plano)[0] ?? null;
  return { fazendo, proxima };
}

/** Numa tarefa com várias aulas: a que ficou no meio, depois a primeira que falta, depois a primeira */
export function aulaAtual<A extends { id: string }>(aulas: A[], progresso: Map<string, Visto>): A | null {
  const meio = aulas.filter((a) => { const p = progresso.get(a.id); return !!p?.segundos && !videoVisto(p); })
    .sort((a, b) => maior(progresso.get(b.id)?.assistido_em) - maior(progresso.get(a.id)?.assistido_em))[0];
  return meio ?? aulas.find((a) => !videoVisto(progresso.get(a.id))) ?? aulas[0] ?? null;
}
