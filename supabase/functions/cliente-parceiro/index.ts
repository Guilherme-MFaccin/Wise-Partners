// Página do cliente do parceiro (/c/:codigo, ou /c/:apelido com o nome do parceiro) e formulário guiado (/c/:codigo/plano). Sem login.
// Desde 11/12/2026 a página é white label: mostra a logo, as cores e o banner do parceiro que mandou o link.
// GET ?codigo=: se o link vale, marca do parceiro, vídeo, IDs de medição, conteúdo editável, valores, perfil da reunião e cases.
// POST {acao:"cnpj"}: confere o CNPJ (31/12/2026). Já cadastrado, devolve o gerente e o WhatsApp dele; novo, a razão social pela BrasilAPI.
//   A página de parceiros usa a mesma ação.
// POST {acao:"cadastro"}: formulário simples (CNPJ, empresa, responsável, e-mail, WhatsApp, vendedores e faturamento médio), com o
//   acordo da consultoria (obrigatório) e a resposta da pesquisa (opcional).
//   No perfil, ou quando as vagas sem custo acabaram, vira lead no funil da Wise, que chama a pessoa no WhatsApp.
//   Fora do perfil devolve id e chave para o formulário guiado.
// POST {acao:"formulario_carregar" | "formulario_salvar"}: o formulário guiado, passo a passo, com id e chave.
// POST {acao:"verificar_email" | "trocar_email"}: o passo Acesso confere se o e-mail é novo, de cliente de parceiro ou de outra conta.
// POST {acao:"concluir"}: cria a empresa e a conta (e-mail e senha). Cliente de parceiro com conta entra com a senha e o
//   diagnóstico vai para a empresa dela; e-mail de outra conta do portal não conclui (18/12/2026). Com o Resend configurado, a conta só entra depois
//   da confirmação pelo e-mail; sem ele, a conta já nasce confirmada. O plano só é pedido à função gerar-plano com a chave
//   plano_com_ia ligada em configuracoes; desligada, quem prepara o plano é a Wise.
// POST {acao:"diagnostico"}: Matriz 5x5 do fluxo antigo (cadastros feitos antes de 11/12/2026).
// Versão 2 (18/12/2026, Diagnóstico 360 em autopreenchimento): cadastro de 5 campos com e-mail único; e-mail que já existe
//   recebe o link de retomada por e-mail e WhatsApp. Ações v2: retomar, v2_carregar, v2_salvar, evento, enviar_codigo,
//   v2_concluir (código de 6 números ou senha), upload_url, comparacao.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, urlDoApp } from "../_shared/supabase.ts";
import { excedeuLimite, ipDe } from "../_shared/limite.ts";
import { enviarEmail, layoutEmail } from "../_shared/email.ts";
import { COLUNAS_CLIENTE, icp, valores } from "../_shared/paginas.ts";
import { cnpjValido, digitosCnpj, razaoSocial } from "../_shared/cnpj.ts";
import { avisar, linkDoFormulario, mascararEmail, mascararFone, primeiroNome } from "../_shared/formulario.ts";
import { metaEscada, miniRetrato, retrato, revisoes, tresPontos, type Questionario, type Respostas } from "../_shared/diagnostico360.ts";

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

// Chave plano_com_ia (31/12/2026): só com ela ligada o plano nasce sozinho depois do formulário
async function planoAutomatico(sb: SupabaseClient) {
  const { data } = await sb.from("configuracoes").select("valor").eq("chave", "plano_com_ia").maybeSingle();
  return data?.valor === true;
}

// O que acontece com o plano depois do formulário, sem prometer prazo
const fraseDoPlano = (automatico: boolean) => automatico
  ? "O plano de ação da sua empresa está sendo preparado e aparece no portal quando ficar pronto."
  : "Recebemos o seu diagnóstico. A Wise Makers prepara o plano de ação, e ele aparece no portal quando ficar pronto.";

type Rt = { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } };
function emSegundoPlano(p: Promise<unknown>) {
  const rt = (globalThis as Rt).EdgeRuntime;
  if (rt) rt.waitUntil(p);
  else p.catch(() => {});
}

// Pede o plano em segundo plano; a área da empresa mostra "preparando" até ficar pronto
function pedirPlano(id: string) {
  const segredo = Deno.env.get("CRON_SECRET");
  if (!segredo) return;
  emSegundoPlano(fetch(`${URL_BASE}/functions/v1/gerar-plano`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cron-secret": segredo, Authorization: `Bearer ${Deno.env.get("SUPABASE_ANON_KEY")}` },
    body: JSON.stringify({ modo: "solo", cadastro_id: id }),
  }).then((r) => r.text()));
}

async function hashIp(ip: string) {
  const dados = new TextEncoder().encode(`${ip}:${Deno.env.get("CRON_SECRET") ?? "wise"}`);
  const h = await crypto.subtle.digest("SHA-256", dados);
  return Array.from(new Uint8Array(h)).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function cadastroValido(sb: SupabaseClient, id: string, chave: string) {
  if (!/^[0-9a-f-]{36}$/.test(id) || !chave) return null;
  const { data } = await sb.from("cadastros_cliente").select("id, caminho, parceiro_id, formulario_concluido_em").eq("id", id).eq("chave", chave)
    .in("caminho", ["solo", "lead"]).maybeSingle();
  return data;
}

type Carregado = {
  empresa: string; nome: string; email: string; whatsapp: string; faixa: string; caminho: string; respostas: Respostas;
  config: Questionario; concluido: boolean; conta: boolean; parceiro_id: string; codigo: string; etapa: string | null; plano_id: string | null;
};

// Resumo que a Wise e o parceiro leem: notas, três pontos, sem respostas abertas
function resumoResultado(c: Carregado) {
  const rv = revisoes(c.config, c.respostas);
  const ret = retrato(c.config, c.respostas);
  return {
    geral: ret.geral, respondidas: ret.respondidas, nao_sei: ret.naoSei, mais_fraco: ret.maisFraco,
    pilares: ret.pilares.map((p) => ({ chave: p.chave, media: p.media })), angulos: ret.angulos.map((a) => ({ chave: a.chave, media: a.media })),
    revisoes: rv.length,
    tres_pontos: ret.respondidas >= 25 ? tresPontos(c.config, c.respostas, c.faixa).map((p) => ({ pilar: p.pilar, angulo: p.angulo, nota: p.nota })) : [],
    mini: miniRetrato(c.respostas, c.faixa), escada: ret.respondidas >= 25 ? metaEscada(c.respostas, c.faixa)?.crescimento_mes ?? null : null,
  };
}

async function mandarRetomada(sb: SupabaseClient, r: { id: string; chave: string; nome: string; email: string; whatsapp: string; codigo: string; concluido: boolean; conta: boolean }, parceiro: string | null) {
  const app = await urlDoApp(sb);
  const url = r.conta ? `${app}/login` : linkDoFormulario(app, r.codigo, r.id, r.chave);
  const nome = primeiroNome(r.nome);
  return await avisar(sb, {
    email: r.email, whatsapp: r.whatsapp, nome: r.nome, parceiro_id: parceiro,
    assunto: r.conta ? "Seu acesso ao portal" : "Continue o seu diagnóstico de onde parou",
    titulo: r.conta ? "O seu diagnóstico está concluído" : "Continue de onde parou",
    paragrafos: r.conta
      ? [`Olá, ${nome}. O diagnóstico da sua empresa já foi concluído. Entre no portal com este e-mail. O plano de ação fica lá quando estiver pronto.`]
      : [`Olá, ${nome}. As suas respostas estão salvas. O link abaixo abre o diagnóstico exatamente na etapa em que você parou.`],
    botao: { texto: r.conta ? "Entrar no portal" : "Continuar o diagnóstico", url },
    whats: r.conta
      ? `Olá, ${nome}. Aqui é a Wise Makers. O diagnóstico da sua empresa já está concluído. Entre no portal com o seu e-mail: ${url}`
      : `Olá, ${nome}. Aqui é a Wise Makers. As suas respostas do diagnóstico estão salvas. Continue de onde parou por este link: ${url}`,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const ip = ipDe(req);
  const sb = admin();
  try {
    if (req.method === "GET") {
      if (excedeuLimite(`lcl:${ip}`, 60)) return erro("Muitas requisições. Tente de novo em instantes.", 429);
      const params = new URL(req.url).searchParams;
      const codigo = limparCodigo(params.get("codigo"));
      const [{ data: cfg }, { data: med }, { data: link }, { data: cases }] = await Promise.all([
        sb.from("config_landing_cliente").select(`publicada, video_url, video_formato, conteudo, agenda_url, ${COLUNAS_CLIENTE}`).eq("id", 1).maybeSingle(),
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
      const sessao = texto(params.get("sessao"), 64);
      if (linkValido && sessao) {
        emSegundoPlano(Promise.resolve(sb.rpc("formulario_evento", { p: { tipo: "visita", codigo: await codigoDoLink(sb, codigo), sessao } })));
      }
      return json({
        publicada: !!cfg?.publicada, link_valido: linkValido, agenda_url: cfg?.agenda_url ?? null, video_url: cfg?.video_url ?? null, video_formato: cfg?.video_formato ?? "auto",
        pixel_meta_id: med?.pixel_meta_id ?? null, ga4_id: med?.ga4_id ?? null, privacidade_versao: med?.privacidade_versao ?? null,
        conteudo: cfg?.conteudo ?? {}, valores: valores(cfg), icp: icp(cfg), cases: cases ?? null,
        marca: linkValido ? await marcaDoParceiro(sb, link?.parceiro_id) : null,
      }, 200, SEM_CACHE);
    }
    if (req.method !== "POST") return erro("Método não aceito.", 405);
    const b = await req.json().catch(() => ({}));
    const id = texto(b?.id, 40);
    const chave = texto(b?.chave, 80);

    if (b?.acao === "cnpj") {
      if (excedeuLimite(`lcn:${ip}`, 30, 3_600_000)) return erro("Muitas consultas a partir desta conexão. Tente de novo mais tarde.", 429);
      const cnpj = digitosCnpj(texto(b?.cnpj, 20));
      if (!cnpjValido(cnpj)) return json({ valido: false }, 200, SEM_CACHE);
      const { data, error } = await sb.rpc("cnpj_situacao", { p_cnpj: cnpj, p_codigo: texto(b?.codigo, 60) || null });
      if (error) return erro(limparErro(error.message), 500);
      const s = data as { valido: boolean; cadastrada?: boolean };
      if (!s.valido || s.cadastrada) return json(s, 200, SEM_CACHE);
      return json({ ...s, razao_social: await razaoSocial(cnpj) }, 200, SEM_CACHE);
    }

    // ------------------------------------------------------------------ versão 2
    if (b?.acao === "retomar") {
      if (excedeuLimite(`lcr:${ip}`, 6, 3_600_000)) return erro("Muitas tentativas a partir desta conexão. Tente de novo mais tarde.", 429);
      const email = texto(b?.email, 160).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return erro("Confira o e-mail.");
      const { data } = await sb.rpc("formulario_retomar", { p_email: email, p_codigo: await codigoDoLink(sb, b?.codigo) });
      const r = data as { id: string; chave: string; nome: string; email: string; whatsapp: string; codigo: string; concluido: boolean; conta: boolean } | null;
      if (!r) return json({ ok: true, encontrado: false }, 200, SEM_CACHE);
      const envio = await mandarRetomada(sb, r, null);
      return json({ ok: true, encontrado: true, email: envio.email ? mascararEmail(r.email) : null, whatsapp: envio.whatsapp ? mascararFone(r.whatsapp) : null }, 200, SEM_CACHE);
    }

    if (b?.acao === "v2_carregar") {
      if (excedeuLimite(`lcf:${ip}`, 120)) return erro("Muitas requisições. Tente de novo em instantes.", 429);
      const { data, error } = await sb.rpc("formulario_v2_carregar", { p_id: id, p_chave: chave });
      if (error) return erro(limparErro(error.message), 404);
      const { parceiro_id, ...resto } = (data ?? {}) as Record<string, unknown>;
      const [situacao, plano_automatico] = await Promise.all([situacaoDoEmail(sb, String(resto.email ?? "")), planoAutomatico(sb)]);
      return json({ ...resto, situacao_email: situacao, plano_automatico, email_curto: mascararEmail(String(resto.email ?? "")), whatsapp_curto: mascararFone(String(resto.whatsapp ?? "")),
        marca: await marcaDoParceiro(sb, parceiro_id as string), resend: !!Deno.env.get("RESEND_API_KEY") }, 200, SEM_CACHE);
    }

    if (b?.acao === "v2_salvar") {
      if (excedeuLimite(`lcs:${ip}`, 400)) return erro("Muitas requisições. Tente de novo em instantes.", 429);
      const resp = b?.respostas && typeof b.respostas === "object" && !Array.isArray(b.respostas) ? b.respostas as Record<string, unknown> : {};
      const limpas: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(resp)) {
        if (/^[a-z0-9_.]{1,60}$/.test(k) && v && typeof v === "object" && !Array.isArray(v)) limpas[k] = v;
      }
      const etapa = texto(b?.etapa, 40) || null;
      const { error } = await sb.rpc("formulario_v2_salvar", { p_id: id, p_chave: chave, p_respostas: limpas, p_etapa: etapa, p_resultado: null, p_pesquisa: null });
      if (error) return erro(limparErro(error.message));
      if (Object.keys(limpas).some((k) => k.startsWith("matriz.") || k.startsWith("e2_") || k === "f4")) {
        const { data } = await sb.rpc("formulario_v2_carregar", { p_id: id, p_chave: chave });
        if (data) {
          try {
            await sb.rpc("formulario_v2_salvar", { p_id: id, p_chave: chave, p_respostas: {}, p_etapa: null, p_resultado: resumoResultado(data as Carregado), p_pesquisa: null });
          } catch (_e) { /* o resumo é refeito no próximo salvamento */ }
        }
      }
      return json({ ok: true, em: new Date().toISOString() }, 200, SEM_CACHE);
    }

    if (b?.acao === "evento") {
      if (excedeuLimite(`lce:${ip}`, 300)) return json({ ok: true });
      const tipo = texto(b?.tipo, 20);
      if (!["etapa_inicio", "etapa_fim", "pulou", "previa", "abandono", "agenda", "adiantar", "acesso"].includes(tipo)) return json({ ok: true });
      const seg = Number.isInteger(b?.segundos) ? Math.max(0, Math.min(86400, b.segundos as number)) : null;
      await sb.rpc("formulario_evento", { p: { tipo, id: id || null, chave: chave || null, codigo: id ? null : await codigoDoLink(sb, b?.codigo),
        etapa: texto(b?.etapa, 40) || null, segundos: seg, sessao: texto(b?.sessao, 64) || null } });
      return json({ ok: true }, 200, SEM_CACHE);
    }

    if (b?.acao === "enviar_codigo") {
      if (excedeuLimite(`lco:${ip}`, 8, 3_600_000)) return erro("Muitos códigos pedidos a partir desta conexão. Tente de novo mais tarde.", 429);
      const { data: cad, error: e1 } = await sb.rpc("formulario_v2_carregar", { p_id: id, p_chave: chave });
      if (e1) return erro(limparErro(e1.message), 404);
      const c = cad as Carregado;
      if ((await situacaoDoEmail(sb, c.email)) === "outra") return erro(MSG_OUTRA_CONTA, 409);
      const { data: codigo, error: e2 } = await sb.rpc("formulario_codigo_gerar", { p_id: id, p_chave: chave });
      if (e2) return erro(limparErro(e2.message));
      const nome = primeiroNome(c.nome);
      const envio = await avisar(sb, {
        email: c.email, whatsapp: c.whatsapp, nome: c.nome, parceiro_id: c.parceiro_id,
        assunto: `Seu código de acesso: ${codigo}`, titulo: `Seu código: ${codigo}`,
        paragrafos: [`Olá, ${nome}. Use o código ${codigo} para entrar no portal da Wise Makers. Ele vale por 15 minutos.`, "Se não foi você que pediu, ignore esta mensagem."],
        whats: `Olá, ${nome}. Seu código de acesso ao portal da Wise Makers é ${codigo}. Ele vale por 15 minutos.`,
      });
      return json({ ok: true, email: envio.email ? mascararEmail(c.email) : null, whatsapp: envio.whatsapp ? mascararFone(c.whatsapp) : null }, 200, SEM_CACHE);
    }

    if (b?.acao === "v2_concluir") {
      if (excedeuLimite(`lck:${ip}`, 12, 3_600_000)) return erro("Muitas tentativas a partir desta conexão. Tente de novo mais tarde.", 429);
      const senha = String(b?.senha ?? "");
      const codigo = texto(b?.codigo, 6);
      const { data: cad, error: e1 } = await sb.rpc("formulario_v2_carregar", { p_id: id, p_chave: chave });
      if (e1) return erro(limparErro(e1.message), 404);
      const c = cad as Carregado;
      const resumo = resumoResultado(c);
      if (c.caminho === "lead") {
        const { error } = await sb.rpc("formulario_v2_concluir", { p_id: id, p_chave: chave, p_empresa: null, p_resultado: resumo });
        if (error) return erro(limparErro(error.message));
        return json({ ok: true, lead: true }, 200, SEM_CACHE);
      }
      const email = c.email.toLowerCase();
      const { data: sit } = await sb.rpc("situacao_email_cliente", { p_email: email });
      const situacao = (sit as { situacao?: string })?.situacao ?? "nova";
      if (situacao === "outra") return erro(MSG_OUTRA_CONTA, 409);

      // Quem é a pessoa: o código enviado ao e-mail e ao WhatsApp, ou a senha
      let porCodigo = false;
      if (codigo) {
        const { data: ok, error } = await sb.rpc("formulario_codigo_conferir", { p_id: id, p_chave: chave, p_codigo: codigo });
        if (error) return erro(limparErro(error.message));
        if (!ok) return erro("Código incorreto. Confira e tente de novo.", 401);
        porCodigo = true;
      } else if (situacao === "cliente") {
        if (!senha || senha.length > 72 || !(await senhaConfere(email, senha))) return erro("Senha incorreta. Confira e tente de novo.", 401);
      } else if (!c.conta && (senha.length < 8 || senha.length > 72)) {
        return erro("A senha precisa ter de 8 a 72 caracteres.");
      } else if (c.conta) {
        return erro("Entre com o código ou com a senha da conta.", 401);
      }

      const { data: fim, error: e2 } = await sb.rpc("formulario_v2_concluir", {
        p_id: id, p_chave: chave, p_empresa: situacao === "cliente" ? (sit as { empresa_id?: string }).empresa_id ?? null : null, p_resultado: resumo,
      });
      if (e2) return erro(limparErro(e2.message));
      const f = fim as { empresa_id: string; ja_existia: boolean };
      const automatico = await planoAutomatico(sb);
      let conta: "criada" | "confirmar" | "existente" = situacao === "cliente" || f.ja_existia ? "existente" : "criada";

      if (conta === "criada") {
        const up = await sb.from("convites").upsert({ email, nome: c.nome, papel: "parceiro", parceiro_id: f.empresa_id, is_responsavel_parceiro: true });
        if (up.error) return erro(up.error.message, 500);
        const comEmail = !!Deno.env.get("RESEND_API_KEY") && !porCodigo;
        const senhaConta = senha || crypto.randomUUID() + crypto.randomUUID();
        const novo = await sb.auth.admin.createUser({ email, password: senhaConta, email_confirm: !comEmail, user_metadata: { nome: c.nome } });
        if (novo.error) return erro(novo.error.message, 500);
        if (comEmail) {
          const app = await urlDoApp(sb);
          const link = await sb.auth.admin.generateLink({ type: "magiclink", email, options: { redirectTo: `${app}/parceiro` } });
          const url = link.data?.properties?.action_link;
          if (url) {
            try {
              await enviarEmail(email, "Confirme o seu e-mail para entrar no portal", layoutEmail({
                titulo: "Falta só confirmar o e-mail",
                paragrafos: [`Olá, ${primeiroNome(c.nome)}. ${fraseDoPlano(automatico)}`, "Confirme o e-mail no botão abaixo para entrar no portal."],
                botao: { texto: "Confirmar e-mail", url },
              }), `Confirme o seu e-mail: ${url}`);
              conta = "confirmar";
            } catch (_e) {
              if (novo.data.user?.id) await sb.auth.admin.updateUserById(novo.data.user.id, { email_confirm: true });
            }
          } else if (novo.data.user?.id) await sb.auth.admin.updateUserById(novo.data.user.id, { email_confirm: true });
        }
      }

      // Entrar sem senha: um link mágico gerado aqui vira sessão no navegador (verifyOtp com o token_hash)
      let token_hash: string | null = null;
      if (porCodigo) {
        const link = await sb.auth.admin.generateLink({ type: "magiclink", email });
        token_hash = (link.data?.properties as { hashed_token?: string } | undefined)?.hashed_token ?? null;
      }

      if (!c.concluido && automatico) pedirPlano(id);
      await sb.rpc("formulario_evento", { p: { tipo: "acesso", id, chave } });
      return json({ ok: true, conta, email, token_hash }, 200, SEM_CACHE);
    }

    if (b?.acao === "upload_url") {
      if (excedeuLimite(`lcu:${ip}`, 60, 3_600_000)) return erro("Muitos envios a partir desta conexão. Tente de novo mais tarde.", 429);
      const cad = await cadastroValido(sb, id, chave);
      if (!cad) return erro("Link inválido ou vencido.", 404);
      const item = texto(b?.item, 40).replace(/[^a-z0-9_]/g, "");
      const nome = texto(b?.nome, 120).normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80) || "arquivo";
      if (!/^dados_[a-z0-9_]+$/.test(item)) return erro("Item inválido.");
      const caminho = `${id}/${item}/${Date.now()}-${nome}`;
      const { data, error } = await sb.storage.from("formulario-dados").createSignedUploadUrl(caminho);
      if (error) return erro(error.message, 500);
      return json({ caminho, token: data.token, url: data.signedUrl }, 200, SEM_CACHE);
    }

    if (b?.acao === "comparacao") {
      const { data, error } = await sb.rpc("formulario_comparacao", { p_id: id, p_chave: chave });
      if (error) return erro(limparErro(error.message), 404);
      return json(data, 200, SEM_CACHE);
    }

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
      const automatico = await planoAutomatico(sb);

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
              await enviarEmail(email, "Confirme o seu e-mail para entrar no portal", layoutEmail({
                titulo: "Falta só confirmar o e-mail",
                paragrafos: [
                  `Olá, ${primeiroNome(nome)}. ${fraseDoPlano(automatico)}`,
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

      if (automatico) pedirPlano(id);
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
    // Campo armadilha (escondido de pessoas e de leitores de tela): preenchido, é robô. Responde como sucesso e não grava nada.
    if (texto(b?.website, 200) || texto(b?.empresa_site, 200)) return json({ ok: true, id: null });
    const dados = {
      codigo: texto(b?.codigo, 40), nome: texto(b?.nome, 120), email: texto(b?.email, 160).toLowerCase(), whatsapp: texto(b?.whatsapp, 40),
      empresa: texto(b?.empresa, 160), cnpj: digitosCnpj(texto(b?.cnpj, 20)), razao_social: texto(b?.razao_social, 200), cargo: texto(b?.cargo, 120), faturamento_faixa: texto(b?.faturamento_faixa, 20),
      vendedores: /^\d{1,4}$/.test(String(b?.vendedores ?? "")) ? String(b.vendedores) : "", segmento: texto(b?.segmento, 120),
      desafio: texto(b?.desafio, 600), aceite_acordo: b?.aceite_acordo === true, aceite_pesquisa: b?.aceite_pesquisa === true, aceite_privacidade: b?.aceite_privacidade === true,
      utm_source: texto(b?.utm_source, 120), utm_medium: texto(b?.utm_medium, 120), utm_campaign: texto(b?.utm_campaign, 120),
      utm_content: texto(b?.utm_content, 120), utm_term: texto(b?.utm_term, 120), referencia: texto(b?.referencia, 300),
    };
    if (!cnpjValido(dados.cnpj)) return erro("Confira o CNPJ da empresa.");
    dados.codigo = await codigoDoLink(sb, dados.codigo);
    const { data, error } = await sb.rpc("cadastrar_cliente_parceiro", { p: { ...dados, ip_hash: await hashIp(ip) } });
    if (error) return erro(limparErro(error.message), error.code === "23505" ? 409 : 400);
    const { parceiro: _parceiro, ...resposta } = (data ?? {}) as Record<string, unknown>;
    if (resposta.existente) {
      // E-mail que já tem cadastro: o link de retomada vai para o e-mail e o WhatsApp dele, nunca para a tela
      const { data: r } = await sb.rpc("formulario_retomar", { p_email: dados.email, p_codigo: dados.codigo });
      const envio = r ? await mandarRetomada(sb, r as Parameters<typeof mandarRetomada>[1], null) : { email: false, whatsapp: false };
      const rr = (r ?? {}) as { email?: string; whatsapp?: string };
      return json({ existente: true, email: envio.email ? mascararEmail(rr.email ?? "") : null, whatsapp: envio.whatsapp ? mascararFone(rr.whatsapp ?? "") : null }, 200, SEM_CACHE);
    }
    return json(resposta, 200, SEM_CACHE);
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
