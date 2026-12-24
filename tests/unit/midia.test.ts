import { describe, expect, it, vi } from "vitest";

// Só a regra interessa aqui: sem a conexão do banco, que procura o navegador
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/imagens", () => ({ urlImagemEmpresa: (c: string) => `https://arquivos/${c}` }));

import { abrirLink, arrumarLink, lerVideo } from "@/lib/midia";
import { PARTES } from "@/components/catalogo/dados";
import { tituloDaParte } from "@/components/catalogo/PaginaEmpresa";

const EU = "d0000000-0000-4000-a000-000000001004";

describe("vídeo da página", () => {
  it.each([
    ["https://www.youtube.com/watch?v=8YAQWHJV1cE", "YouTube", false], ["https://www.youtube.com/watch?app=desktop&v=8YAQWHJV1cE", "YouTube", false], ["https://youtu.be/8YAQWHJV1cE?si=x", "YouTube", false],
    ["https://youtube.com/shorts/8YAQWHJV1cE", "YouTube", true], ["https://vimeo.com/123456789/abc12", "Vimeo", false], ["https://www.instagram.com/reel/C1abcDEF/?igsh=x", "Instagram", true],
    ["https://www.instagram.com/empresa/reel/C1abcDEF/", "Instagram", true], ["https://www.tiktok.com/@empresa/video/7301234567890123456", "TikTok", true], [`${EU}/pagina-arquivo-1.mp4`, "arquivo", false],
  ])("lê %s", (url, onde, vertical) => expect(lerVideo(url)).toMatchObject({ onde, vertical }));
  it("não aceita o que não é vídeo", () => {
    for (const x of ["", null, "https://empresa.com.br/video", "javascript:alert(1)", "http://youtu.be/8YAQWHJV1cE"]) expect(lerVideo(x)).toBeNull();
  });
});

describe("link da página", () => {
  it("completa o endereço e recusa o que não é", () => {
    expect(arrumarLink("empresa.com.br/caso")).toBe("https://empresa.com.br/caso");
    expect(arrumarLink("caso novo")).toBeNull();
    expect(abrirLink("javascript:alert(1)")).toBeNull();
    expect(abrirLink(`${EU}/guia.pdf`)).toBe(`https://arquivos/${EU}/guia.pdf`);
  });
});

it("toda parte tem um título próprio, que não fala de um tipo só de empresa, e as três obrigatórias vêm no começo", () => {
  const titulos = PARTES.map((k) => tituloDaParte(k, "Empresa"));
  expect(titulos.every(Boolean)).toBe(true);
  expect(new Set(titulos).size).toBe(PARTES.length);
  expect(PARTES.slice(0, 4)).toEqual(["video", "para_quem", "solucoes", "beneficios"]);
});
