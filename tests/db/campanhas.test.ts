// Páginas por campanha e medição própria (28/11/2026): visita registrada pela página pública, tempo e cliques que só crescem,
// cadastro ligado à página de origem e métricas só para a Gestão.
import { beforeAll, describe, expect, it } from "vitest";
import { U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const visita = async (q: Q, pagina: string, sessao: string, origem: Record<string, string> = {}) =>
  (await q.um(`select public.registrar_visita($1, $2, $3::jsonb) id`, [pagina, sessao, JSON.stringify(origem)])).id as string;

function corpo(extra: Record<string, unknown> = {}) {
  return JSON.stringify({
    nome: "Lia Prado", cargo: "Sócia", email: "lia@sistemagestao.com.br", whatsapp: "44977776666", empresa: "Sistema Gestão",
    cnpj: "24.680.135/0001-02", aceite_uso: true, aceite_privacidade: true, interesses: ["comprar"],
    utm_campaign: "parceiros-crm-erp", utm_content: "video-1", ...extra,
  });
}

describe("Medição das páginas públicas", () => {
  it("o visitante anônimo registra a visita; a mesma sessão em 30 minutos conta uma vez só", () =>
    transacao(async (q) => {
      await q.como(null);
      const a = await visita(q, "parceiros-crm-erp", "sessaoTeste01", { utm_campaign: "parceiros-crm-erp", utm_content: "video-1" });
      const b = await visita(q, "parceiros-crm-erp", "sessaoTeste01");
      expect(b).toBe(a);
      const c = await visita(q, "parceiros", "sessaoTeste01");
      expect(c).not.toBe(a);
      expect(await q.falha(`select public.registrar_visita('nao-existe', 'sessaoTeste01')`)).toContain("Página não encontrada");
      expect(await q.falha(`select public.registrar_visita('parceiros', 'x')`)).toContain("Sessão inválida");
      // O anônimo não lê as visitas
      expect(await q.sql(`select * from public.visitas_pagina`)).toEqual([]);
    }));

  it("tempo e cliques só crescem, com teto, e só a mesma sessão atualiza", () =>
    transacao(async (q) => {
      await q.como(null);
      const id = await visita(q, "parceiros", "sessaoTeste02");
      await q.sql(`select public.atualizar_visita($1, 'sessaoTeste02', 40, 1)`, [id]);
      await q.sql(`select public.atualizar_visita($1, 'sessaoTeste02', 10, 0)`, [id]);
      await q.sql(`select public.atualizar_visita($1, 'outraSessao99', 900, 9)`, [id]);
      await q.sql(`select public.atualizar_visita($1, 'sessaoTeste02', 99999, 999)`, [id]);
      await q.sistema();
      expect(await q.um(`select segundos, cliques from public.visitas_pagina where id = $1`, [id])).toEqual({ segundos: 3600, cliques: 50 });
    }));

  it("o cadastro guarda a página de origem e entra na conversão da página e do anúncio; só a Gestão vê as métricas", () =>
    transacao(async (q) => {
      await q.como(null);
      const v1 = await visita(q, "parceiros-crm-erp", "sessaoTeste03", { utm_campaign: "parceiros-crm-erp", utm_content: "video-1" });
      await visita(q, "parceiros-crm-erp", "sessaoTeste04", { utm_campaign: "parceiros-crm-erp", utm_content: "video-1" });
      await q.sql(`select public.atualizar_visita($1, 'sessaoTeste03', 80, 2)`, [v1]);
      await q.sistema();
      const r = (await q.um(`select public.entrar_fila_pagina($1::jsonb) r`, [corpo({ pagina: "parceiros-crm-erp" })])).r;
      expect((await q.um(`select pagina from public.cadastros_landing where id = $1`, [r.cadastro_id])).pagina).toBe("parceiros-crm-erp");
      // Página desconhecida cai na geral
      const r2 = (await q.um(`select public.entrar_fila_pagina($1::jsonb) r`, [corpo({ pagina: "nao-existe", email: "ana@outra.com.br", cnpj: "35.791.468/0001-03" })])).r;
      expect((await q.um(`select pagina from public.cadastros_landing where id = $1`, [r2.cadastro_id])).pagina).toBe("parceiros");

      await q.como(U.consultor);
      expect(await q.falha(`select * from public.metricas_paginas(30)`)).toContain("Sem permissão");
      await q.como(U.parcerias);
      const p = await q.um(`select * from public.metricas_paginas(30) where slug = 'parceiros-crm-erp'`);
      expect(p).toMatchObject({ acessos: "2", visitantes: "2", tempo_medio: 80, visitas_com_clique: "1", cadastros: "1" });
      expect(Number(p.conversao)).toBe(50);
      const a = await q.um(`select * from public.metricas_campanhas(30) where pagina = 'parceiros-crm-erp' and anuncio = 'video-1'`);
      expect(a).toMatchObject({ campanha: "parceiros-crm-erp", acessos: "2", cadastros: "1" });
    }));
});
