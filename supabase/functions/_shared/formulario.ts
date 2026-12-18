// Mensagens do formulário do cliente do parceiro: link de retomada, código de acesso e lembretes.
// Vão por e-mail (Resend, quando configurado) e por WhatsApp pelo robô da Wise (fila whatsapp_envios).
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { enviarEmail, layoutEmail } from "./email.ts";

export function linkDoFormulario(app: string, codigo: string | null | undefined, id: string, chave: string, extra = "") {
  return `${app}/c/${encodeURIComponent(codigo ?? "")}/plano?id=${id}&chave=${chave}${extra}`;
}

export function mascararEmail(e: string) {
  const [u, d] = e.split("@");
  if (!d) return "";
  return `${u.slice(0, 2)}${"*".repeat(Math.max(1, u.length - 2))}@${d}`;
}
export function mascararFone(f: string) {
  const n = f.replace(/\D/g, "");
  return n.length >= 4 ? `final ${n.slice(-4)}` : "";
}

export async function avisar(sb: SupabaseClient, o: {
  email?: string | null; whatsapp?: string | null; nome?: string | null; parceiro_id?: string | null;
  assunto: string; titulo: string; paragrafos: string[]; botao?: { texto: string; url: string }; whats: string;
}) {
  let email = false, whatsapp = false;
  if (o.email && Deno.env.get("RESEND_API_KEY")) {
    try {
      await enviarEmail(o.email, o.assunto, layoutEmail({ titulo: o.titulo, paragrafos: o.paragrafos, botao: o.botao }),
        [...o.paragrafos, o.botao ? `${o.botao.texto}: ${o.botao.url}` : ""].join("\n\n"));
      email = true;
    } catch (_e) { email = false; }
  }
  if (o.whatsapp) {
    const { data } = await sb.rpc("whatsapp_enviar_numero", { p_numero: o.whatsapp, p_nome: o.nome ?? "", p_texto: o.whats, p_parceiro: o.parceiro_id ?? null });
    whatsapp = !!data;
  }
  return { email, whatsapp };
}

export function primeiroNome(n?: string | null) {
  return String(n ?? "").trim().split(/\s+/)[0] || "tudo bem";
}
