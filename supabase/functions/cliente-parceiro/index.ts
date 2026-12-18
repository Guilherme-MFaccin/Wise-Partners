// Página do cliente do parceiro (/c/:codigo, ou /c/:apelido com o nome do parceiro) e formulário guiado (/c/:codigo/plano). Sem login.
// Desde 11/12/2026 a página é white label: mostra a logo, as cores e o banner do parceiro que mandou o link.
// GET ?codigo=: se o link vale, marca do parceiro, vídeo, IDs de medição, conteúdo editável, valores, perfil da reunião e cases.
// POST {acao:"cadastro"}: formulário simples (empresa, responsável, e-mail, WhatsApp, vendedores e faturamento médio).
//   No perfil (a partir de R$ 130 mil por mês) vira lead no funil da Wise, que chama a pessoa no WhatsApp.
//   Fora do perfil devolve id e chave para o formulário guiado.
// POST {acao:"formulario_carregar" | "formulario_salvar"}: o formulário guiado, passo a passo, com id e chave.
// POST {acao:"verificar_email" | "trocar_email"}: o passo Acesso confere se o e-mail é novo, de cliente de parceiro ou de outra conta.
// POST {acao:"concluir"}: cria a empresa e a conta (e-mail e senha). Cliente de parceiro com conta entra com a senha e o
//   diagnóstico vai para a empresa dela; e-mail de outra conta do portal não conclui (18/12/2026). Com o Resend configurado, a conta só entra depois
//   da confirmação pelo e-mail; sem ele, a conta já nasce confirmada. Depois pede o plano de 3 meses (gerar-plano, modo solo).
// POST {acao:"diagnostico"}: Matriz 5x5 do fluxo antigo (cadastros feitos antes de 11/12/2026).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, urlDoApp } from "../_shared/supabase.ts";
import { excedeuLimite, ipDe } from "../_shared/limite.ts";
import { enviarEmail, layoutEmail } from "../_shared/email.ts";
import { COLUNAS_CLIENTE, icp, valores } from "../_shared/paginas.ts";

const SEM_CACHE = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };
const URL_BASE = Deno.env.get("SUPABASE_URL")!;

function texto(v: unknown, max: number) {
  return String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}

// O link aceita o código (/c/dpqyk0qcql) ou o apelido com o nome do parceiro (/c/pluggmehub), desde 18/12/2026.
// Os dois só têm letras e números; o resto é descartado antes de entrar no filtro.
function limparCodigo(v: unknown) {
  return String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
}

// O cadastro sempre grava o código do link, nunca o apelido
async function codigoDoLink(sb: SupabaseClient, v: unknown) {
  const c = limparCodigo(v);
  if (!c) return "";
  const { data } = await sb.from("links_cliente").select("codigo").or(`codigo.eq.${c},apelido.eq.${c}`).maybeSingle();
  return (data?.codigo as string | undefined) ?? c;
}

const MSG_OUTRA_CONTA = "Este e-mail já está cadastrado no portal numa conta que não é de cliente de parceiro. Use outro e-mail para receber o diagnóstico.";

async function situacaoDoEmail(sb: SupabaseClient, email: string) {
  const { data } = await sb.rpc("situacao_email_cliente", { p_email: email });
  return ((data as { situacao?: string })?.situacao ?? "nova") as "nova" | "cliente" | "outra";
}

// Confere a senha de uma conta que já existe sem deixar sessão aberta no servidor (sai só desta sessão)
async function senhaConfere(email: string, senha: string) {
  const c = createClient(URL_BASE, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password: senha });
  if (error || !data.session) return false;
  await c.auth.signOut({ scope: "local" }).catch(() => {});
  return true;
}

function imagem(caminho: string | null | undefined) {
  if (!caminho) return null;
  if (caminho.startsWith("/")) return caminho;
  return `${URL_BASE}/storage/v1/object/public/logos/${caminho.split("/").map(encodeURIComponent).join("/")}`;
}

// Marca que a página e o formulário mostram: nome, logo, banner, cores, logo para fundo escuro, fonte dos títulos e ícone da aba (18/12/2026)
async function marcaDoParceiro(sb: SupabaseClient, id: string | null | undefined) {
  if (!id) return null;
  const { data: p } = await sb.from("parceiros")
    .select("nome_fantasia, logo_caminho, banner_caminho, cor_principal, cor_destaque, cor_fundo, logo_negativo_caminho, fonte_titulos, fonte_titulos_caminho, icone_caminho")
    .eq("id", id).maybeSingle();
  if (!p) return null;
  return {
    nome: p.nome_fantasia as string, logo_url: imagem(p.logo_caminho), banner_url: imagem(p.banner_caminho),
    cor_principal: (p.cor_principal as string | null) ?? null, cor_destaque: (p.cor_destaque as string | null) ?? null,
    cor_fundo: (p.cor_fundo as string | null) ?? null, logo_negativo_url: imagem(p.logo_negativo_caminho),
    fonte_titulos: (p.fonte_titulos as string | null) ?? null, fonte_titulos_url: imagem(p.fonte_titulos_caminho),
    icone_url: imagem(p.icone_caminho),
  };
}

function limparErro(m: string) {
  return m.replace(/^.*?: /, "");
}

type Rt = { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } };
function emSegundoPlano(p: Promise<unknown>) {
  const rt = (globalThis as Rt).EdgeRuntime;
  if (rt) rt.waitUntil(p);
  else p.catch(() => {});
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const ip = ipDe(req);
  const sb = admin();
  try {
    if (req.method === "GET") {
      if (excedeuLimite(`lcl:${ip}`, 60)) return erro("Muitas requisições. Tente de novo em instantes.", 429);
      const codigo = limparCodigo(new URL(req.url).searchParams.get("codigo"));
      const [{ data: cfg }, { data: med }, { data: link }, { data: cases }] = await Promise.all([
        sb.from("config_landing_cliente").select(`publicada, video_url, video_formato, conteudo, ${COLUNAS_CLIENTE}`).eq("id", 1).maybeSingle(),
        sb.from("config_landing").select("pixel_meta_id, ga4_id, privacidade_versao").eq("id", 1).maybeSingle(),
        codigo ? sb.from("links_cliente").select("parceiro_id, ativo, liberado_sem_contrato").or(`codigo.eq.${codigo},apelido.eq.${codigo}`).maybeSingle()
          : Promise.resolve({ data: null }),
        sb.rpc("resumo_cases"),
      ]);
      let linkValido = false;
      if (link?.ativo) {
        const { data: p } = await sb.from("parceiros").select("data_encerramento").eq("id", link.parceiro_id).maybeSingle();
        const { data: assinado } = await sb.rpc("parceiro_assinado", { p_id: link.parceiro_id });
        linkValido = !!p && (!!assinado || !!link.liberado_sem_contrato) && !p.data_encerramento;
      }
      return json({
        publicada: !!cfg?.publicada, link_valido: linkValido, video_url: cfg?.video_url ?? null, video_formato: cfg?.video_formato ?? "auto",
        pixel_meta_id: med?.pixel_meta_id ?? null, ga4_id: med?.ga4_id ?? null, privacidade_versao: med?.privacidade_versao ?? null,
        conteudo: cfg?.conteudo ?? {}, valores: valores(cfg), icp: icp(cfg), cases: cases ?? null,
        marca: linkValido ? await marcaDoParceiro(sb, link?.parceiro_id) : null,
      }, 200, SEM_CACHE);
    }
    if (req.method !== "POST") return erro("Método não aceito.", 405);
    const b = await req.json().catch(() => ({}));
    const id = texto(b?.id, 40);
    const chave = texto(b?.chave, 80);

    if (b?.acao === "formulario_carregar") {
      if (excedeuLimite(`lcf:${ip}`, 120)) return erro("Muitas requisições. Tente de novo em instantes.", 429);
      const { data, error } = await sb.rpc("formulario_cliente_carregar", { p_id: id, p_chave: chave });
      if (error) return erro(limparErro(error.message), 404);
      const { parceiro_id, ...resto } = (data ?? {}) as Record<string, unknown>;
      return json({ ...resto, marca: await marcaDoParceiro(sb, parceiro_id as string) }, 200, SEM_CACHE);
    }

    if (b?.acao === "formulario_salvar") {
      if (excedeuLimite(`lcs:${ip}`, 240)) return erro("Muitas requisições. Tente de novo em instantes.", 429);
      const passo = Number.isInteger(b?.passo) ? Math.max(0, Math.min(20, b.passo as number)) : 0;
      const dados = b?.dados && typeof b.dados === "object" && !Array.isArray(b.dados) ? b.dados : {};
      const { data, error } = await sb.rpc("formulario_cliente_salvar", { p_id: id, p_chave: chave, p_passo: passo, p_dados: dados });
      if (error) return erro(limparErro(error.message));
      return json(data, 200, SEM_CACHE);
    }

    // O passo "Acesso" confere o e-mail antes de pedir a senha (18/12/2026): nova conta, cliente de parceiro que já tem
    // conta (entra com a senha) ou outra conta do portal (precisa de outro e-mail)
    if (b?.acao === "verificar_email") {
      if (excedeuLimite(`lcv:${ip}`, 60, 3_600_000)) return erro("Muitas tentativas a partir desta conexão. Tente de novo mais tarde.", 429);
      const { data: cad, error: e1 } = await sb.rpc("formulario_cliente_carregar", { p_id: id, p_chave: chave });
      if (e1) return erro(limparErro(e1.message), 404);
      const email = String((cad as { email?: string })?.email ?? "").toLowerCase();
      return json({ situacao: await situacaoDoEmail(sb, email), email }, 200, SEM_CACHE);
    }

    if (b?.acao === "trocar_email") {
      if (excedeuLimite(`lcv:${ip}`, 60, 3_600_000)) return erro("Muitas tentativas a partir desta conexão. Tente de novo mais tarde.", 429);
      const { data, error } = await sb.rpc("formulario_cliente_trocar_email", { p_id: id, p_chave: chave, p_email: texto(b?.email, 160) });
      if (error) return erro(limparErro(error.message));
      const r = data as { situacao: string; email: string };
      return json({ situacao: r.situacao, email: r.email }, 200, SEM_CACHE);
    }

    if (b?.acao === "concluir") {
      if (excedeuLimite(`lck:${ip}`, 10, 3_600_000)) return erro("Muitas tentativas a partir desta conexão. Tente de novo mais tarde.", 429);
      const senha = String(b?.senha ?? "");
      // Confere a chave antes de criar qualquer coisa
      const { data: cad, error: e1 } = await sb.rpc("formulario_cliente_carregar", { p_id: id, p_chave: chave });
      if (e1) return erro(limparErro(e1.message), 404);
      const email = String((cad as { email?: string })?.email ?? "").toLowerCase();
      const nome = String((cad as { nome?: string })?.nome ?? "");
      const jaConcluido = !!(cad as { concluido?: boolean })?.concluido;

      // E-mail de outra conta do portal (gestão, time, parceiro, empresa, login sem perfil): nada é criado
      const { data: sit } = await sb.rpc("situacao_email_cliente", { p_email: email });
      const situacao = (sit as { situacao?: string })?.situacao ?? "nova";
      if (!jaConcluido && situacao === "outra") return erro(MSG_OUTRA_CONTA, 409);

      let conta: "criada" | "confirmar" | "existente" = "criada";
      if (situacao === "cliente") {
        // Cliente de parceiro que já tem conta: a senha dela confirma que é a dona do e-mail, e o diagnóstico novo
        // vai para a empresa dessa conta
        if (!senha || senha.length > 72 || !(await senhaConfere(email, senha))) return erro("Senha incorreta. Confira e tente de novo.", 401);
        const { error: e2 } = await sb.rpc("concluir_formulario_cliente", {
          p_id: id, p_chave: chave, p_empresa: (sit as { empresa_id?: string }).empresa_id ?? null,
        });
        if (e2) return erro(limparErro(e2.message));
        conta = "existente";
      } else {
        if (senha.length < 8 || senha.length > 72) return erro("A senha precisa ter de 8 a 72 caracteres.");
        const { data: fim, error: e2 } = await sb.rpc("concluir_formulario_cliente", { p_id: id, p_chave: chave });
        if (e2) return erro(limparErro(e2.message));
        const empresaId = (fim as { empresa_id: string }).empresa_id;
        if (jaConcluido) return json({ ok: true, conta: "existente", email }, 200, SEM_CACHE);

        const up = await sb.from("convites").upsert({
          email, nome, papel: "parceiro", parceiro_id: empresaId, is_responsavel_parceiro: true,
        });
        if (up.error) return erro(up.error.message, 500);
        const comEmail = !!Deno.env.get("RESEND_API_KEY");
        const novo = await sb.auth.admin.createUser({ email, password: senha, email_confirm: !comEmail, user_metadata: { nome } });
        if (novo.error) return erro(novo.error.message, 500);
        if (comEmail) {
          conta = "confirmar";
          const app = await urlDoApp(sb);
          let link = await sb.auth.admin.generateLink({ type: "signup", email, password: senha, options: { redirectTo: `${app}/parceiro` } });
          if (link.error) link = await sb.auth.admin.generateLink({ type: "magiclink", email, options: { redirectTo: `${app}/parceiro` } });
          const url = link.data?.properties?.action_link;
          const u = link.data?.user?.id ?? novo.data.user?.id;
          if (!url) {
            // Sem link de confirmação: libera a conta para não travar a pessoa
            if (u) await sb.auth.admin.updateUserById(u, { email_confirm: true });
            conta = "criada";
          } else {
            try {
              await enviarEmail(email, "Confirme o seu e-mail para ver o plano de ação", layoutEmail({
                titulo: "Falta só confirmar o e-mail",
                paragrafos: [
                  `Olá, ${nome.split(" ")[0] || "tudo bem"}. O plano de ação de 3 meses da sua empresa está sendo preparado.`,
                  "Confirme o e-mail no botão abaixo. Depois é só entrar no portal com este e-mail e a senha que você criou.",
                ],
                botao: { texto: "Confirmar e-mail", url },
              }), `Confirme o seu e-mail: ${url}`);
            } catch (_e) {
              if (u) await sb.auth.admin.updateUserById(u, { email_confirm: true });
              conta = "criada";
            }
          }
        }
      }

      // O plano de 3 meses é gerado em segundo plano; a área da empresa mostra "preparando" até ficar pronto
      const segredo = Deno.env.get("CRON_SECRET");
      if (segredo) {
        emSegundoPlano(fetch(`${URL_BASE}/functions/v1/gerar-plano`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-cron-secret": segredo, Authorization: `Bearer ${Deno.env.get("SUPABASE_ANON_KEY")}` },
          body: JSON.stringify({ modo: "solo", cadastro_id: id }),
        }).then((r) => r.text()));
      }
      return json({ ok: true, conta, email }, 200, SEM_CACHE);
    }

    if (b?.acao === "diagnostico") {
      if (excedeuLimite(`lcd:${ip}`, 20, 3_600_000)) return erro("Muitas tentativas a partir desta conexão. Tente de novo mais tarde.", 429);
      const resp: Record<string, number> = {};
      for (const [k, v] of Object.entries(b?.respostas ?? {})) {
        if (/^[a-z]{4,12}\.[a-z]{4,12}$/.test(k) && Number.isInteger(v)) resp[k] = v as number;
      }
      const { data, error } = await sb.rpc("registrar_diagnostico_cliente", { p_id: id, p_chave: chave, p_respostas: resp });
      if (error) return erro(limparErro(error.message));
      return json(data, 200, SEM_CACHE);
    }

    if (excedeuLimite(`lcc:${ip}`, 8, 3_600_000)) return erro("Muitas tentativas a partir desta conexão. Tente de novo mais tarde.", 429);
    if (texto(b?.website, 200)) return json({ icp: false, id: null }); // campo oculto preenchido: robô
    const dados = {
      codigo: texto(b?.codigo, 40), nome: texto(b?.nome, 120), email: texto(b?.email, 160).toLowerCase(), whatsapp: texto(b?.whatsapp, 40),
      empresa: texto(b?.empresa, 160), cnpj: texto(b?.cnpj, 20), cargo: texto(b?.cargo, 120), faturamento_faixa: texto(b?.faturamento_faixa, 20),
      vendedores: /^\d{1,6}$/.test(String(b?.vendedores ?? "")) ? String(b.vendedores) : "", segmento: texto(b?.segmento, 120),
      desafio: texto(b?.desafio, 600), autoriza_parceiro: b?.autoriza_parceiro === true, aceite_privacidade: b?.aceite_privacidade === true,
      utm_source: texto(b?.utm_source, 120), utm_medium: texto(b?.utm_medium, 120), utm_campaign: texto(b?.utm_campaign, 120),
      utm_content: texto(b?.utm_content, 120), utm_term: texto(b?.utm_term, 120), referencia: texto(b?.referencia, 300),
    };
    dados.codigo = await codigoDoLink(sb, dados.codigo);
    const { data, error } = await sb.rpc("cadastrar_cliente_parceiro", { p: dados });
    if (error) return erro(limparErro(error.message));
    const { parceiro: _parceiro, ...resposta } = (data ?? {}) as Record<string, unknown>;
    return json(resposta, 200, SEM_CACHE);
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
