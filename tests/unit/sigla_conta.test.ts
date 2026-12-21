// Sigla da conta no cartão do quadro (22/12/2026): as 7 primeiras letras do nome que diferencia a conta.
import { describe, expect, it } from "vitest";
import { siglaConta } from "@/lib/hub/contas";

describe("siglaConta", () => {
  it("corta em 7 letras com ponto e mantém nomes curtos inteiros", () => {
    expect(siglaConta("Marialva Odonto Excellence")).toBe("Marialv.");
    expect(siglaConta("Sarandi Odonto Excellence")).toBe("Sarandi");
    expect(siglaConta("Mandaguaçu Odonto Excellence")).toBe("Mandagu.");
    expect(siglaConta("Odonto Excellence")).toBe("Odonto");
    expect(siglaConta("  Maringá  ")).toBe("Maringá");
  });
});
