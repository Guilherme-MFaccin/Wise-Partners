// Cronograma do plano (01/2027): a conta das datas, sem tela. Usada pelo Gantt da empresa e da Wise.
export type TarefaNoTempo = { id: string; status: string; inicio: string | null; prazo: string | null; depende: string[]; pode: boolean };
export type MudancaData = { id: string; inicio: string; prazo: string };
const somar = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dias = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** As tarefas que dependem da que mudou e agora começariam antes de ela terminar: cada uma anda o que for preciso, e as seguintes junto */
export function empurrar(tarefas: TarefaNoTempo[], id: string, fim: string): MudancaData[] {
  const datas = new Map(tarefas.map((t) => [t.id, { inicio: t.inicio, prazo: t.prazo }]));
  datas.set(id, { inicio: datas.get(id)?.inicio ?? null, prazo: fim });
  const saida = new Map<string, MudancaData>();
  const fila = [id];
  for (let volta = 0; fila.length && volta < 500; volta++) {
    const atual = fila.shift()!, f = datas.get(atual)!.prazo;
    if (!f) continue;
    for (const t of tarefas) {
      const d = datas.get(t.id)!;
      if (!t.depende.includes(atual) || t.status === "feito" || !t.pode || t.id === id || !d.prazo) continue;
      const falta = dias(d.inicio ?? d.prazo, somar(f, 1));
      if (falta <= 0) continue;
      const m = { id: t.id, inicio: somar(d.inicio ?? d.prazo, falta), prazo: somar(d.prazo, falta) };
      datas.set(t.id, m); saida.set(t.id, m); fila.push(t.id);
    }
  }
  return [...saida.values()];
}
