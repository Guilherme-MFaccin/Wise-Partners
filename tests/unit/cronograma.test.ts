// Cronograma (01/2027): ao mudar um prazo, só anda quem depende da tarefa e começaria antes da hora.
import { describe, expect, it } from "vitest";
import { empurrar, type TarefaNoTempo } from "@/lib/hub/cronograma";

const t = (id: string, inicio: string, prazo: string, depende: string[] = [], extra: Partial<TarefaNoTempo> = {}): TarefaNoTempo => ({
  id, status: "a_fazer", inicio, prazo, depende, pode: true, ...extra });

describe("empurrar", () => {
  it("anda em cadeia, com a mesma duração", () => {
    const l = [t("a", "2027-01-01", "2027-01-05"), t("b", "2027-01-06", "2027-01-08", ["a"]), t("c", "2027-01-09", "2027-01-10", ["b"]), t("d", "2027-02-01", "2027-02-03", ["a"])];
    expect(empurrar(l, "a", "2027-01-07")).toEqual([{ id: "b", inicio: "2027-01-08", prazo: "2027-01-10" }, { id: "c", inicio: "2027-01-11", prazo: "2027-01-12" }]);
  });
  it("não mexe em tarefa feita, sem permissão ou quando há folga, e não trava em círculo", () => {
    expect(empurrar([t("a", "2027-01-01", "2027-01-05"), t("b", "2027-01-06", "2027-01-08", ["a"], { status: "feito" }), t("c", "2027-01-06", "2027-01-08", ["a"], { pode: false })], "a", "2027-01-20")).toEqual([]);
    expect(empurrar([t("a", "2027-01-01", "2027-01-05"), t("b", "2027-01-20", "2027-01-22", ["a"])], "a", "2027-01-10")).toEqual([]);
    expect(empurrar([t("a", "2027-01-01", "2027-01-05", ["b"]), t("b", "2027-01-06", "2027-01-08", ["a"])], "a", "2027-01-07").length).toBe(1);
  });
});
