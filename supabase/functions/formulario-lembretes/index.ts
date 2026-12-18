// Rotina de hora em hora do formulário do cliente do parceiro (pg_cron, cabeçalho x-cron-secret).
// 1. Lembretes: 24 h e 72 h sem mexer no diagnóstico (abre na etapa em que parou), dados prometidos para depois
//    (5 dias úteis) e reavaliação em 90 dias. Por e-mail (com o Resend configurado) e pelo WhatsApp da Wise.
// 2. Limpeza: arquivos do envio de dados com mais de 30 dias são apagados, só no caminho solo (sem consultoria).
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, ehRotina, urlDoApp } from "../_shared/supabase.ts";
import { avisar, linkDoFormulario, primeiroNome } from "../_shared/formulario.ts";

type Pendente = { id: string; chave: string; nome: string; email: string; whatsapp: string; empresa: string; parceiro_id: string; etapa: string | null; codigo: string; tipo: "24" | "72" | "dados" | "90" };

const TEXTOS: Record<Pendente["tipo"], { assunto: string; titulo: string; corpo: (n: string) => string; botao: string }> = {
  "24": { assunto: "Suas respostas estão salvas", titulo: "Continue de onde parou", botao: "Continuar o diagnóstico",
    corpo: (n) => `Olá, ${n}. As suas respostas do diagnóstico estão salvas. Faltam poucas etapas para ver o retrato da empresa e o plano de 90 dias.` },
  "72": { assunto: "Falta pouco para o seu plano de ação", titulo: "O plano de 90 dias está a poucas etapas", botao: "Terminar o diagnóstico",
    corpo: (n) => `Olá, ${n}. O diagnóstico da sua empresa está esperando por você, salvo na etapa em que parou. Leva poucos minutos para terminar.` },
  dados: { assunto: "Os dados que ficaram para depois", titulo: "Envie os dados quando puder", botao: "Enviar os dados",
    corpo: (n) => `Olá, ${n}. Alguns dados do diagnóstico ficaram para depois. Com eles, os números do plano ficam exatos. O envio é pelo mesmo link.` },
  "90": { assunto: "90 dias: hora de medir o avanço", titulo: "Hora da reavaliação", botao: "Fazer a reavaliação",
    corpo: (n) => `Olá, ${n}. Já se passaram 90 dias do diagnóstico. Responda de novo as 25 frases e os números principais para ver o antes e o depois.` },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!ehRotina(req)) return erro("Sem permissão.", 401);
  const sb = admin();
  const app = await urlDoApp(sb);
  const enviados: Record<string, number> = {};
  const { data } = await sb.rpc("formulario_lembretes_pendentes");
  for (const p of ((data ?? []) as Pendente[]).slice(0, 40)) {
    const t = TEXTOS[p.tipo];
    const extra = p.tipo === "dados" ? "&etapa=dados" : p.tipo === "90" ? "&reavaliar=1" : "";
    const url = linkDoFormulario(app, p.codigo, p.id, p.chave, extra);
    const n = primeiroNome(p.nome);
    try {
      await avisar(sb, {
        email: p.email, whatsapp: p.whatsapp, nome: p.nome, parceiro_id: p.parceiro_id,
        assunto: t.assunto, titulo: t.titulo, paragrafos: [t.corpo(n)], botao: { texto: t.botao, url },
        whats: `${t.corpo(n)} Aqui é a Wise Makers: ${url}`,
      });
    } catch (_e) { /* marca mesmo assim para não insistir a cada hora */ }
    await sb.rpc("formulario_lembrete_marcar", { p_id: p.id, p_tipo: p.tipo });
    enviados[p.tipo] = (enviados[p.tipo] ?? 0) + 1;
  }

  // Limpeza dos arquivos com mais de 30 dias (só caminho solo)
  let apagados = 0;
  const limite = Date.now() - 30 * 86_400_000;
  const { data: pastas } = await sb.storage.from("formulario-dados").list("", { limit: 1000 });
  for (const pasta of pastas ?? []) {
    if (!/^[0-9a-f-]{36}$/.test(pasta.name)) continue;
    const { data: cad } = await sb.from("cadastros_cliente").select("caminho").eq("id", pasta.name).maybeSingle();
    if (cad && cad.caminho !== "solo") continue;
    const { data: itens } = await sb.storage.from("formulario-dados").list(pasta.name, { limit: 100 });
    for (const item of itens ?? []) {
      const { data: arqs } = await sb.storage.from("formulario-dados").list(`${pasta.name}/${item.name}`, { limit: 100 });
      const velhos = (arqs ?? []).filter((a) => a.created_at && new Date(a.created_at).getTime() < limite).map((a) => `${pasta.name}/${item.name}/${a.name}`);
      if (velhos.length) {
        await sb.storage.from("formulario-dados").remove(velhos);
        apagados += velhos.length;
      }
    }
  }
  return json({ ok: true, enviados, apagados });
});
