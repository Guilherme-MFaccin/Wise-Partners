// Logo automática da empresa cliente (22/12/2026). Quando a Wise cria o acesso de uma empresa, esta função procura a logo
// no site dela (o site do cadastro ou, sem ele, o domínio do e-mail corporativo das contas) e guarda no bucket público
// "logos": a logo (imagem com "logo" no topo da página) e o ícone quadrado (apple-touch-icon ou o maior ícone).
// Só preenche o que está vazio, a menos que venha "forcar". O gatilho da migração 90 leva a logo para a foto das contas.
// Só o time da Wise chama. Nada é inventado: sem site, ou sem imagem achada, devolve "nao_achou" e a tela pede o envio.
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, perfilDaRequisicao } from "../_shared/supabase.ts";

const INTERNOS = ["admin", "parcerias", "consultor", "comercial"];
// Domínios de e-mail pessoal: não são site de empresa
const PESSOAIS = /(^|\.)(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|bol|uol|terra|ig|globo|protonmail|aol|zoho)\.(com|com\.br|net|br)$/i;
const AGENTE = "Mozilla/5.0 (compatible; PortalWisePartners/1.0; +https://partners.wisemakers.com.br)";
const LIMITE = 3 * 1024 * 1024;
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg", "image/x-icon": "ico", "image/vnd.microsoft.icon": "ico", "image/gif": "gif" };

function normalizarSite(s: string) {
  const t = s.trim();
  if (!t) return null;
  try { return new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`).origin; } catch { return null; }
}

async function buscar(url: string, ms = 10_000) {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { headers: { "User-Agent": AGENTE, Accept: "text/html,image/*;q=0.9,*/*;q=0.5" }, redirect: "follow", signal: ctl.signal }); }
  finally { clearTimeout(id); }
}

const atributo = (tag: string, nome: string) => tag.match(new RegExp(`\\b${nome}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(2).find((v) => v != null) ?? null;

// Candidatos em ordem de preferência
function candidatos(html: string, base: string) {
  const abs = (u: string | null) => { if (!u || u.startsWith("data:")) return null; try { return new URL(u, base).href; } catch { return null; } };
  const logos: string[] = [];
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const texto = [atributo(tag, "src"), atributo(tag, "alt"), atributo(tag, "class"), atributo(tag, "id"), atributo(tag, "data-src")].join(" ");
    if (/logo|marca|brand/i.test(texto)) {
      const u = abs(atributo(tag, "data-src") ?? atributo(tag, "src") ?? atributo(tag, "srcset")?.split(/\s+/)[0] ?? null);
      if (u) logos.push(u);
    }
  }
  const icones: { url: string; lado: number }[] = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = (atributo(tag, "rel") ?? "").toLowerCase();
    if (!/icon/.test(rel)) continue;
    const u = abs(atributo(tag, "href"));
    if (!u) continue;
    const lado = Number((atributo(tag, "sizes") ?? "").split("x")[0]) || (rel.includes("apple-touch") ? 180 : 32);
    icones.push({ url: u, lado });
  }
  icones.sort((a, b) => b.lado - a.lado);
  return { logos: [...new Set(logos)], icones: icones.filter((i) => i.lado >= 64).map((i) => i.url) };
}

async function baixar(url: string) {
  try {
    const r = await buscar(url);
    if (!r.ok) return null;
    const tipo = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!EXT[tipo]) return null;
    const corpo = new Uint8Array(await r.arrayBuffer());
    if (corpo.byteLength < 200 || corpo.byteLength > LIMITE) return null;
    return { corpo, tipo, ext: EXT[tipo] };
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const quem = await perfilDaRequisicao(req);
    if (!quem) return erro("Não autenticado.", 401);
    if (!INTERNOS.includes(quem.papel)) return erro("Só o time da Wise busca a logo.", 403);
    const b = await req.json().catch(() => ({}));
    const parceiroId = String(b.parceiro_id ?? "");
    const forcar = !!b.forcar;
    if (!/^[0-9a-f-]{36}$/i.test(parceiroId)) return erro("Informe a empresa.");

    const db = admin();
    const { data: emp } = await db.from("parceiros").select("id, site, logo_caminho, icone_caminho").eq("id", parceiroId).maybeSingle();
    if (!emp) return erro("Empresa não encontrada.", 404);
    if (emp.logo_caminho && emp.icone_caminho && !forcar) return json({ ok: true, situacao: "ja_tinha" });

    // Site: o do cadastro, o pedido na chamada ou o domínio do e-mail corporativo das contas e convites
    let site = normalizarSite(String(b.site ?? "")) ?? normalizarSite(emp.site ?? "");
    if (!site) {
      const [{ data: contas }, { data: convites }] = await Promise.all([
        db.from("perfis").select("email").eq("parceiro_id", parceiroId),
        db.from("convites").select("email").eq("parceiro_id", parceiroId),
      ]);
      const dominio = [...(contas ?? []), ...(convites ?? [])].map((c) => String(c.email ?? "").split("@")[1]?.toLowerCase())
        .find((d) => d && !PESSOAIS.test(d) && !d.endsWith("wisemakers.com.br"));
      site = dominio ? normalizarSite(dominio) : null;
    }
    if (!site) return json({ ok: true, situacao: "sem_site" });

    let pagina: Response;
    try { pagina = await buscar(site); } catch { return json({ ok: true, situacao: "site_fora", site }); }
    if (!pagina.ok) return json({ ok: true, situacao: "site_fora", site });
    const html = (await pagina.text()).slice(0, 600_000);
    const { logos, icones } = candidatos(html, pagina.url || site);

    const mudar: Record<string, string> = {};
    const guardar = async (lista: string[], nome: string) => {
      for (const u of lista.slice(0, 4)) {
        const img = await baixar(u);
        if (!img) continue;
        const caminho = `empresas/${parceiroId}/${nome}-site.${img.ext}`;
        const up = await db.storage.from("logos").upload(caminho, img.corpo, { contentType: img.tipo, upsert: true });
        if (!up.error) return caminho;
      }
      return null;
    };
    if (!emp.logo_caminho || forcar) {
      const c = await guardar(logos.length ? logos : icones, "logo");
      if (c) mudar.logo_caminho = c;
    }
    if (!emp.icone_caminho || forcar) {
      const c = await guardar(icones, "icone");
      if (c) mudar.icone_caminho = c;
    }
    if (!emp.site) mudar.site = new URL(site).host;
    if (Object.keys(mudar).length) {
      const at = await db.from("parceiros").update(mudar).eq("id", parceiroId);
      if (at.error) return erro(at.error.message, 500);
    }
    const achou = !!(mudar.logo_caminho || mudar.icone_caminho);
    return json({ ok: true, situacao: achou ? "achou" : "nao_achou", site, logo: mudar.logo_caminho ?? emp.logo_caminho, icone: mudar.icone_caminho ?? emp.icone_caminho });
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
