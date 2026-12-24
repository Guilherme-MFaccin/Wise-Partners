// Sugestão de como fazer cada tarefa (migração 64). A IA interna escreve de 2 a 4 passos e, quando a tarefa envolve falar
// com alguém, uma mensagem pronta. Quem chama:
//   - o banco, quando uma tarefa nasce (gatilho com pg_net) e a rotina de 10 em 10 minutos, com o cabeçalho x-cron-secret;
//   - o painel da tarefa, para pedir outra sugestão ({ tarefa_id }), com o token de quem é do time.
// Chave: ANTHROPIC_API_KEY. Modelo: CLAUDE_MODEL (padrão claude-haiku-5-5, o mesmo das leituras de conversa).
import Anthropic from "npm:@anthropic-ai/sdk@1.8.0";
import { z } from "npm:zod@3";
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, doUsuario, ehRotina } from "../_shared/supabase.ts";

const MODELO = Deno.env.get("CLAUDE_MODEL") || "claude-haiku-5-5";
const TEM_RESERVA = /^claude-(opus-5-5|sonnet-5-5|fable-5)/.test(MODELO);
const LOTE = 15;
const AO_MESMO_TEMPO = 5;

const SISTEMA = `Você trabalha no Portal Wise Partners, da Wise Makers (consultoria de estruturação comercial de Maringá, PR).
O programa Wise Partners reúne empresas parceiras em dois sentidos: o parceiro indica clientes para a Wise fechar e recebe comissão,
e a Wise leva clientes do grupo para os parceiros. Parceiros comerciais viram Select, e recebem o link de afiliado, quando aceitam os termos de serviço
e passam na prova final, tudo no portal (as aulas do curso Como vender a Wise Makers são um apoio opcional);
os níveis seguintes são Premium e Elite. Parceiros institucionais (entidades, associações) divulgam a Wise sem comissão.
A Comunidade Wise Partners é a vitrine das empresas do programa.

No portal, o time da Wise usa: Tarefas; Cadastros (Fila, Funil, Base Ativa, Termos de serviço, Campanhas); Comunidade (Vitrine, Empresas);
a ficha de cada empresa (abas Resumo, Conversas com contatos e histórico, Termos e onboarding, Parceria); Oportunidades (Leads Wise, com as etapas
Agendar diagnóstico, Diagnóstico, Coleta de dados, Plano de ação, Proposta e Negociação e o grupo de WhatsApp de cada lead; RFP; Comissões); Conversas (Mensagens do WhatsApp, Possíveis clientes, Para conferir).

Sua tarefa: dizer, de forma prática, como a pessoa do time faz a tarefa recebida.
Regras obrigatórias:
- Português do Brasil, frases curtas e diretas, tratando a pessoa por você.
- Nunca use travessão nem meia-risca. Use vírgula, dois-pontos ou ponto.
- De 2 a 4 passos, na ordem em que se faz, cada um começando por um verbo no infinitivo ou no imperativo e com no máximo 180 caracteres.
- Use o contexto enviado (empresa, etapa, oportunidade, conversas recentes). Não invente fatos, nomes, valores, datas nem números.
- Quando o passo acontece no portal, diga onde (por exemplo: "na ficha da empresa, aba Conversas").
- Se a tarefa pede falar com alguém (mensagem, ligação, e-mail, follow-up), escreva em "mensagem" um texto curto e cordial,
  pronto para enviar pelo WhatsApp, começando por "Olá" (nunca "Oi"), sem saudação com nome inventado e sem promessas que o contexto não sustenta. Caso contrário, mensagem = null.`;

const ESQUEMA = {
  type: "object", additionalProperties: false, required: ["passos", "mensagem"],
  properties: {
    passos: { type: "array", items: { type: "string" } },
    mensagem: { anyOf: [{ type: "string" }, { type: "null" }] },
  },
};
const Resposta = z.object({ passos: z.array(z.string()).min(1), mensagem: z.string().nullable() });

const semTraco = (s: string) => s.replace(/\s*[\u2013\u2014]\s*/g, ", ").replace(/\s+/g, " ").trim();

type Contexto = { id: string; titulo: string } & Record<string, unknown>;

async function sugerir(cliente: Anthropic, t: Contexto, hoje: string) {
  const params = {
    model: MODELO,
    max_tokens: 2000,
    ...(TEM_RESERVA ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
    system: SISTEMA,
    output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
    messages: [{ role: "user", content: `Hoje é ${hoje}. Tarefa e contexto (JSON):\n${JSON.stringify(t)}\n\nComo fazer esta tarefa?` }],
  };
  const r = await cliente.beta.messages.create(params as unknown as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming);
  if (r.stop_reason === "refusal") throw new Error("recusa");
  const texto = r.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
  const v = Resposta.parse(JSON.parse(texto));
  const passos = v.passos.map(semTraco).filter(Boolean).slice(0, 4).map((p) => p.slice(0, 300));
  const mensagem = v.mensagem ? semTraco(v.mensagem).slice(0, 1200) || null : null;
  if (!passos.length) throw new Error("vazia");
  return { passos, mensagem, modelo: r.model };
}

function hojeBrasilia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    let tarefaId: string | null = null;
    if (!ehRotina(req)) {
      // Pedido do painel: só quem enxerga a tarefa (a regra da tabela decide) pode pedir outra sugestão
      const corpo = await req.json().catch(() => ({})) as { tarefa_id?: string };
      tarefaId = typeof corpo.tarefa_id === "string" && /^[0-9a-f-]{36}$/i.test(corpo.tarefa_id) ? corpo.tarefa_id : null;
      if (!tarefaId) return erro("Informe a tarefa.");
      const { data: u } = await doUsuario(req).auth.getUser();
      if (!u?.user) return erro("Não autenticado.", 401);
      const { data: vista } = await doUsuario(req).from("tarefas").select("id").eq("id", tarefaId).maybeSingle();
      if (!vista) return erro("Tarefa não encontrada ou sem acesso.", 403);
    }
    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!chave) return erro("A IA ainda não foi ligada: falta a chave ANTHROPIC_API_KEY nos segredos das Edge Functions do Supabase.", 503);

    const sb = admin();
    const { data, error } = await sb.rpc("tarefas_para_sugerir", { p_limite: tarefaId ? 1 : LOTE, p_tarefa: tarefaId });
    if (error) throw error;
    const tarefas = (data ?? []) as Contexto[];
    const cliente = new Anthropic({ apiKey: chave });
    const hoje = hojeBrasilia();

    let geradas = 0;
    const falhas: string[] = [];
    let ultima: { passos: string[]; mensagem: string | null } | null = null;
    for (let i = 0; i < tarefas.length; i += AO_MESMO_TEMPO) {
      await Promise.all(tarefas.slice(i, i + AO_MESMO_TEMPO).map(async (t) => {
        try {
          const s = await sugerir(cliente, t, hoje);
          const sugestao = { passos: s.passos, mensagem: s.mensagem };
          const { error: e } = await sb.from("tarefas").update({ sugestao, sugestao_em: new Date().toISOString() }).eq("id", t.id);
          if (e) throw e;
          geradas++;
          ultima = sugestao;
        } catch (e) {
          falhas.push(t.id);
          console.error("sugerir-tarefas", t.id, e instanceof Error ? e.message : String(e));
        }
      }));
    }
    if (tarefaId && !ultima) return erro("A IA não conseguiu sugerir agora. Tente de novo em alguns minutos.", 502);
    return json({ geradas, falhas: falhas.length, sugestao: tarefaId ? ultima : undefined });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return erro("Limite de uso da IA atingido. Tente de novo em alguns minutos.", 429);
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
