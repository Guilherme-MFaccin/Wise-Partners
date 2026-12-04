// Lê um arquivo de contato importado no portal (transcrição em PDF, e-mail, print, Word ou texto) e devolve o registro para conferir.
// A leitura em si está em _shared/leitura.ts (a mesma da Read AI e do WhatsApp).
import Anthropic from "npm:@anthropic-ai/sdk@1.8.0";
import { z } from "npm:zod@3";
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, doUsuario, perfilDaRequisicao } from "../_shared/supabase.ts";
import { blocoDoContato, lerConversa, type Arquivo } from "../_shared/leitura.ts";

const PAPEIS = ["admin", "parcerias", "consultor", "comercial"];
const LIMITE_BASE64 = 22_000_000; // cerca de 16 MB de arquivo

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const perfil = await perfilDaRequisicao(req);
    if (!perfil) return erro("Não autenticado.", 401);
    if (!PAPEIS.includes(perfil.papel)) return erro("Seu acesso não registra contatos.", 403);
    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!chave) return erro("A leitura por IA ainda não foi ligada: falta a chave ANTHROPIC_API_KEY nos segredos das Edge Functions do Supabase.", 503);

    const corpo = await req.json() as { parceiro_id?: string | null; texto?: string | null; arquivo?: Arquivo | null };
    const arquivo = corpo.arquivo?.base64 ? corpo.arquivo : null;
    const texto = corpo.texto ? String(corpo.texto).slice(0, 400_000) : null;
    if (!arquivo && !texto?.trim()) return erro("Envie um arquivo ou cole o texto da conversa.");
    if (arquivo && arquivo.base64.length > LIMITE_BASE64) return erro("O arquivo passa de 16 MB.");
    if (arquivo && arquivo.mime !== "application/pdf" && !/^image\//.test(arquivo.mime)) return erro("Envie PDF ou imagem. Word e texto são lidos no navegador antes do envio.");

    // Leituras com o acesso de quem chamou: a regra das tabelas decide o que a IA pode ver
    const r = await lerConversa(doUsuario(req), chave, blocoDoContato(arquivo, texto), corpo.parceiro_id ?? null);
    if (r.precisaEscolher) return json({ precisa_escolher: true, identificacao: r.identificacao, uso: r.uso });

    // Registro da leitura (custo e auditoria), com a service_role porque a tabela não aceita escrita direta
    const { data: reg } = await admin().from("leituras_ia").insert({
      parceiro_id: r.parceiroId, autor_id: perfil.id, arquivo_nome: arquivo?.nome ?? null, modelo: r.uso.modelo,
      tokens_entrada: r.uso.entrada, tokens_saida: r.uso.saida, resultado: r.leitura, origem: "manual", estado: "rascunho",
    }).select("id").single();

    return json({ parceiro_id: r.parceiroId, identificacao: r.identificacao, leitura: r.leitura, leitura_id: reg?.id ?? null, etapa_atual: r.etapaAtual, uso: r.uso });
  } catch (e) {
    return erro(...mensagemDeErro(e));
  }
});

// Mensagem clara para cada falha comum da IA
function mensagemDeErro(e: unknown): [string, number] {
  if (e instanceof Anthropic.AuthenticationError) return ["A chave da IA foi recusada. Confira ANTHROPIC_API_KEY nos segredos do Supabase.", 502];
  if (e instanceof Anthropic.RateLimitError) return ["Limite de uso da IA atingido. Tente de novo em alguns minutos.", 429];
  if (e instanceof Anthropic.APIError) return [`A IA respondeu com erro ${e.status}. Tente de novo.`, 502];
  if (e instanceof z.ZodError) return ["A IA devolveu um resultado fora do formato. Tente de novo.", 502];
  return [e instanceof Error ? e.message : String(e), 500];
}
