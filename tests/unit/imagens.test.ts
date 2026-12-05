// Logo e banner das empresas: arquivo do site (caminho com "/") ou balde público "logos" (05/12/2026).
import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: (b: string) => ({ getPublicUrl: (c: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/${b}/${c}` } }) }) } },
}));
import { urlImagemEmpresa } from "@/lib/imagens";

describe("urlImagemEmpresa", () => {
  it("usa o arquivo do site quando o caminho começa com barra", () => {
    expect(urlImagemEmpresa("/comunidade/abc/banner.jpg")).toBe("/comunidade/abc/banner.jpg");
  });
  it("usa o balde logos para o que a empresa sobe pelo portal", () => {
    expect(urlImagemEmpresa("abc/logo.png")).toBe("https://x.supabase.co/storage/v1/object/public/logos/abc/logo.png");
  });
  it("sem caminho, sem endereço", () => {
    expect(urlImagemEmpresa(null)).toBeNull();
    expect(urlImagemEmpresa("")).toBeNull();
  });
});
