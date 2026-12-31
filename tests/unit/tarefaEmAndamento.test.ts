import { describe, expect, it } from "vitest";
import { aulaAtual, tarefaDoInicio } from "@/lib/hub/andamento";
import { anotaNaMao, comInicio, inicioDoVideo, lerAviso, lerTempo, origemDoVideo, tempoEscrito, videoVisto } from "@/lib/hub/video";

const t = (id: string, status: "a_fazer" | "fazendo" | "feito", x: object = {}) => ({ id, status, ordem: 1, prazo: null, updated_at: "2027-01-01T10:00:00Z", conteudo_id: null, responsavel_perfil_id: null, ...x });

describe("a tarefa que abre o Início", () => {
  it("vem da coluna Fazendo, mesmo com outra vencendo antes", () => {
    const r = tarefaDoInicio([t("a", "a_fazer", { prazo: "2027-01-02" }), t("b", "fazendo", { prazo: "2027-02-01" })], "eu", () => null);
    expect(r.fazendo.map((x) => x.id)).toEqual(["b"]);
    expect(r.proxima).toBeNull();
  });
  it("com várias em Fazendo, a primeira é a que a pessoa assistiu ou mexeu por último", () => {
    const lista = [t("a", "fazendo", { updated_at: "2027-01-05T10:00:00Z" }), t("b", "fazendo", { conteudo_id: "v" }), t("c", "fazendo")];
    expect(tarefaDoInicio(lista, "eu", (x) => (x.id === "b" ? "2027-01-06T10:00:00Z" : null)).fazendo.map((x) => x.id)).toEqual(["b", "a", "c"]);
  });
  it("sem nenhuma em Fazendo, oferece a próxima por prazo; tudo feito, nada", () => {
    expect(tarefaDoInicio([t("a", "a_fazer"), t("b", "a_fazer", { prazo: "2027-01-06" })], "eu", () => null).proxima?.id).toBe("b");
    expect(tarefaDoInicio([t("a", "feito")], "eu", () => null)).toEqual({ fazendo: [], proxima: null });
  });
  it("a tarefa de outra conta da empresa não é a minha", () => {
    const r = tarefaDoInicio([t("a", "fazendo", { responsavel_perfil_id: "outra" }), t("b", "a_fazer", { responsavel_perfil_id: "eu" })], "eu", () => null);
    expect([r.fazendo.length, r.proxima?.id]).toEqual([0, "b"]);
  });
  it("tarefa com várias aulas: a que ficou no meio, depois a que falta", () => {
    const aulas = [{ id: "1" }, { id: "2" }, { id: "3" }];
    const p = (x: object) => ({ concluido_em: null, ...x });
    expect(aulaAtual(aulas, new Map())?.id).toBe("1");
    expect(aulaAtual(aulas, new Map([["1", p({ concluido_em: "2027-01-01" })]]))?.id).toBe("2");
    expect(aulaAtual(aulas, new Map([["3", p({ segundos: 40, duracao_seg: 900, assistido_em: "2027-01-02" })]]))?.id).toBe("3");
    expect(aulaAtual([], new Map())).toBeNull();
  });
});

describe("a posição do vídeo", () => {
  it("cada player abre no segundo certo", () => {
    expect(comInicio("https://www.youtube-nocookie.com/embed/abc", 90.7, "https://portal.com")).toBe("https://www.youtube-nocookie.com/embed/abc?enablejsapi=1&rel=0&playsinline=1&origin=https%3A%2F%2Fportal.com&start=90");
    expect(comInicio("https://player.vimeo.com/video/1?h=x", 90)).toBe("https://player.vimeo.com/video/1?h=x#t=90s");
    expect(comInicio("https://drive.google.com/file/d/a/preview", 90)).toBe("https://drive.google.com/file/d/a/preview?t=90");
    expect(comInicio("https://www.instagram.com/p/a/embed/", 90)).toBe("https://www.instagram.com/p/a/embed/");
    expect(comInicio("https://player.vimeo.com/video/1", 0)).toBe("https://player.vimeo.com/video/1");
  });
  it("só o Drive e o Loom pedem o minuto à pessoa", () => {
    expect(["https://drive.google.com/x", "https://www.loom.com/embed/a", "https://player.vimeo.com/video/1", "https://www.youtube-nocookie.com/embed/a", "https://www.instagram.com/p/a/embed/", "nada"].map((x) => anotaNaMao(origemDoVideo(x)))).toEqual([true, true, false, false, false, false]);
    expect(origemDoVideo("https://youtube.com.falso.com/embed/a")).toBe("outro");
  });
  it("entende o que o Vimeo e o YouTube contam", () => {
    expect(lerAviso("vimeo", '{"event":"playProgress","data":{"seconds":96.03,"percent":0.04,"duration":2373.167}}')).toEqual({ tipo: "tocando", segundos: 96.03, duracao: 2373.167 });
    expect(lerAviso("vimeo", { event: "pause", data: { seconds: 5, duration: 10 } })).toMatchObject({ tipo: "pausa", segundos: 5 });
    expect(lerAviso("youtube", '{"event":"infoDelivery","info":{"playerState":1,"currentTime":12.5,"duration":4278}}')).toEqual({ tipo: "tocando", segundos: 12.5, duracao: 4278 });
    expect(lerAviso("youtube", '{"event":"infoDelivery","info":{"currentTime":13}}')).toEqual({ tipo: "tempo", segundos: 13, duracao: null });
    expect(lerAviso("youtube", '{"event":"infoDelivery","info":{"playerState":-1,"currentTime":0}}')).toBeNull();
    expect(lerAviso("youtube", "isto não é json")).toBeNull();
  });
  it("escreve e lê o tempo como o player mostra", () => {
    expect([750, 3850, 9].map(tempoEscrito)).toEqual(["12:30", "1:04:10", "0:09"]);
    expect(["12:30", "1:04:10", "12", " 0:09 "].map(lerTempo)).toEqual([750, 3850, 720, 9]);
    expect(["", "12:75", "abc", "1:2:3:4", "99:00:00"].map(lerTempo)).toEqual([null, null, null, null, null]);
  });
  it("visto até o fim volta ao começo", () => {
    expect(inicioDoVideo({ segundos: 300, duracao_seg: 600 })).toBe(300);
    expect(inicioDoVideo({ segundos: 598, duracao_seg: 600 })).toBe(0);
    expect(inicioDoVideo({ segundos: 300, duracao_seg: null })).toBe(300);
    expect([videoVisto({ segundos: 598, duracao_seg: 600 }), videoVisto({ segundos: 300, duracao_seg: 600 }), videoVisto({ concluido_em: "x" }), videoVisto(null)]).toEqual([true, false, true, false]);
  });
});
