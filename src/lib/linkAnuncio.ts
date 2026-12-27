// Link de anúncio (01/2027): o portal reconhece a campanha e o anúncio pelo que vai no fim do endereço. Aqui a pessoa escreve nomes comuns.
export const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
export const ONDE_ANUNCIA = { meta: "Instagram ou Facebook", google: "Google", linkedin: "LinkedIn", whatsapp: "WhatsApp", email: "E-mail", evento: "Evento ou impresso" } as const;
export type Onde = keyof typeof ONDE_ANUNCIA;
export function linkAnuncio(base: string, onde: Onde, campanha: string, anuncio: string): string | null {
  const c = semAcento(campanha), a = semAcento(anuncio);
  if (!c) return null;
  const u = new URL(base);
  u.searchParams.set("utm_source", onde);
  u.searchParams.set("utm_campaign", c);
  if (a) u.searchParams.set("utm_content", a);
  return u.toString();
}
