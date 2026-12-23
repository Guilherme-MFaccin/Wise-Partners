// Endereços do WhatsApp, em um lugar só.

/** Só os dígitos, com o 55 do Brasil quando o número vier sem ele */
export function numeroWhatsApp(telefone: string | null | undefined) {
  const d = (telefone ?? "").replace(/\D/g, "");
  if (!d) return null;
  return /^\d{10,11}$/.test(d) ? `55${d}` : d;
}

/** WhatsApp de quem atende a empresa; sem telefone cadastrado, o e-mail */
export function linkDoContato(c: { telefone: string | null; email: string | null } | null | undefined, texto: string): string | undefined {
  const n = numeroWhatsApp(c?.telefone);
  if (n) return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
  return c?.email ? `mailto:${c.email}?subject=${encodeURIComponent("Wise Partners")}&body=${encodeURIComponent(texto)}` : undefined;
}

/** Abre o WhatsApp com o texto pronto, e a pessoa escolhe para quem mandar */
export const linkWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`;
