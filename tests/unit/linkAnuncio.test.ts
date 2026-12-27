import { describe, expect, it } from "vitest";
import { linkAnuncio } from "@/lib/linkAnuncio";

describe("Link de anúncio", () => {
  it("transforma nomes comuns no endereço que o portal reconhece", () => {
    expect(linkAnuncio("https://x.com/parceiros", "meta", "Consultorias de Maringá", "Vídeo 1")).toBe("https://x.com/parceiros?utm_source=meta&utm_campaign=consultorias-de-maringa&utm_content=video-1");
    expect(linkAnuncio("https://x.com/parceiros", "evento", "Feira", "")).toBe("https://x.com/parceiros?utm_source=evento&utm_campaign=feira");
    expect(linkAnuncio("https://x.com/parceiros", "meta", "  !", "a")).toBeNull();
  });
});
