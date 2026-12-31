// Validações e utilitários da landing page dos parceiros
import { describe, expect, it, vi } from "vitest";
import { cnpjValido, fonteVideo, mascaraCnpj, mascaraTelefone } from "@/lib/landing";
import { fraseVagas } from "@/hooks/useVagas";
import { cnpjValido as cnpjValidoFuncao, razaoSocial } from "@shared/cnpj";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

describe("landing", () => {
  it("valida CNPJ pelos dígitos verificadores", () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11222333000181")).toBe(true);
    expect(cnpjValido("11.222.333/0001-82")).toBe(false);
    expect(cnpjValido("00.000.000/0000-00")).toBe(false);
    expect(cnpjValido("123")).toBe(false);
  });
  it("aplica máscaras de CNPJ e telefone", () => {
    expect(mascaraCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(mascaraTelefone("44999990000")).toBe("(44) 99999-0000");
    expect(mascaraTelefone("4433330000")).toBe("(44) 3333-0000");
  });
  it("reconhece YouTube, Vimeo e arquivo", () => {
    expect(fonteVideo("https://youtu.be/abcdefgh123")?.src).toContain("youtube-nocookie.com/embed/abcdefgh123");
    expect(fonteVideo("https://www.youtube.com/watch?v=abcdefgh123")?.tipo).toBe("iframe");
    expect(fonteVideo("https://www.youtube.com/watch?v=abcdefgh123")?.vertical).toBe(false);
    expect(fonteVideo("https://www.youtube.com/shorts/8ts8Mc5wjyI")).toMatchObject({ vertical: true, youtube: "8ts8Mc5wjyI", src: "https://www.youtube-nocookie.com/embed/8ts8Mc5wjyI?rel=0" });
    expect(fonteVideo("https://vimeo.com/123456")?.src).toBe("https://player.vimeo.com/video/123456");
    expect(fonteVideo("https://cdn.exemplo.com/video.mp4")?.tipo).toBe("arquivo");
    expect(fonteVideo("javascript:alert(1)")).toBeNull();
    expect(fonteVideo(null)).toBeNull();
  });
});

describe("vagas de consultoria", () => {
  it("usa os números do banco e, sem eles, sai sem número", () => {
    expect(fraseVagas({ total: 50, restam: 12, gratis: true })).toEqual({ frase: "Consultoria gratuita para as 50 primeiras empresas.", destaque: "Restam 12." });
    expect(fraseVagas({ total: 50, restam: 1, gratis: true }).destaque).toBe("Resta 1.");
    expect(fraseVagas(null)).toEqual({ frase: "Consultoria gratuita para as primeiras empresas.", destaque: null });
    expect(fraseVagas({ total: 50, restam: 0, gratis: false }).frase).toBe("As 50 vagas de consultoria sem custo já foram usadas. O consultor passa o valor na conversa.");
  });
});

describe("CNPJ na função do cadastro", () => {
  it("confere os dígitos igual à tela", () => {
    for (const c of ["11.222.333/0001-81", "11222333000181", "11.222.333/0001-82", "00.000.000/0000-00", "123", "00000000000191"]) expect(cnpjValidoFuncao(c), c).toBe(cnpjValido(c));
  });
  it("manda só o CNPJ para fora e devolve a razão social sem travessão", async () => {
    const pedidos: [string, RequestInit | undefined][] = [];
    const buscar = (async (u: string, o?: RequestInit) => { pedidos.push([u, o]); return new Response(JSON.stringify({ razao_social: "ALFA \u2013 COMERCIO  LTDA", qsa: [] })); }) as unknown as typeof fetch;
    const nome = await razaoSocial("11.222.333/0001-81", buscar);
    expect(nome).not.toMatch(/[\u2013\u2014]/);
    expect(nome).toMatch(/^ALFA.*COMERCIO LTDA$/);
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0][0]).toBe("https://brasilapi.com.br/api/cnpj/v1/11222333000181");
    expect(pedidos[0][1]?.body).toBeUndefined();
  });
  it("sem resposta, devolve null e a pessoa digita", async () => {
    expect(await razaoSocial("11222333000181", (async () => new Response("", { status: 404 })) as unknown as typeof fetch)).toBeNull();
    expect(await razaoSocial("11222333000181", (async () => { throw new Error("tempo"); }) as unknown as typeof fetch)).toBeNull();
  });
});
