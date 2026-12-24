// Migração 96 (27/12/2026) e 98: quadros de clientes e de RFP, etiquetas da empresa e página com vídeos e links, na mesma estrutura para todas.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const salvar = "select public.salvar_pagina_comunidade($1::jsonb)";
const pagina = async (q: Q, id = P.A) => (await q.um("select public.comunidade_parceiro($1) p", [id])).p;

describe("Página da empresa com mídia", () => {
  it("aceita YouTube, Vimeo, Instagram, TikTok e arquivo da própria pasta; recusa o resto", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      const bons = ["https://youtu.be/8YAQWHJV1cE", "https://www.youtube.com/shorts/8YAQWHJV1cE", "https://vimeo.com/12345678", "https://www.instagram.com/reel/C0abcDEF12/",
        "https://www.instagram.com/litoral.crm/reel/C0abcDEF12/?igsh=1", "https://www.tiktok.com/@litoral/video/7301234567890123456", `${P.A}/video-1.mp4`];
      await q.sql(salvar, [JSON.stringify({ casos: bons.map((video, i) => ({ cliente: `C${i}`, video })) })]);
      expect((await pagina(q)).casos.map((c: any) => c.video)).toEqual(bons);
      for (const video of ["https://site.com/v.mp4", `${P.B}/v.mp4`, `${P.A}/../${P.B}/v.mp4`, "javascript:alert(1)", "https://www.instagram.com/litoral.crm/"]) {
        expect(await q.falha(salvar, [JSON.stringify({ casos: [{ video }] })])).toMatch(/YouTube/);
      }
      expect(await q.falha(salvar, [JSON.stringify({ materiais: [{ titulo: "x", link: "javascript:alert(1)" }] })])).toMatch(/link/);
      await q.sql(salvar, [JSON.stringify({ fotos: [{ imagem: `/comunidade/${P.A}/foto.webp` }, { imagem: `${P.A}/foto.webp` }] })]);
      expect((await pagina(q)).fotos).toHaveLength(2);
      for (const imagem of [`/comunidade/${P.B}/foto.webp`, `/comunidade/${P.A}/../${P.B}/foto.webp`, `${P.B}/foto.webp`, "https://site.com/f.webp"])
        expect(await q.falha(salvar, [JSON.stringify({ fotos: [{ imagem }] })])).toMatch(/pasta da empresa/);
      await q.sql(salvar, [JSON.stringify({ materiais: [{ titulo: "Guia", link: `${P.A}/guia-1.pdf` }, { titulo: "Site", link: "https://site.com/x" }] })]);
    }));

  it("título e ordem das partes são iguais para todas: não dá para trocar, só esconder as opcionais", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      expect(await q.falha(salvar, [JSON.stringify({ titulos: { casos: "Quem já usa" } })])).toMatch(/mesmos para todas/);
      expect(await q.falha(salvar, [JSON.stringify({ ordem: ["casos", "solucoes"] })])).toMatch(/mesmos para todas/);
      await q.sql(salvar, [JSON.stringify({ atuacao: [{ nome: "Paraguai" }, { nome: "WhatsApp", imagem: `${P.A}/w.webp` }], secoes: { atuacao: true, casos: false } })]);
      const p = await pagina(q);
      expect(p.atuacao.map((x: any) => x.nome)).toEqual(["Paraguai", "WhatsApp"]);
      expect(p.secoes).toMatchObject({ atuacao: true, casos: false });
      expect(p.titulos).toEqual({});
      expect(await q.falha(salvar, [JSON.stringify({ secoes: { solucoes: false } })])).toMatch(/partes da página/);
    }));
});

describe("Etiquetas da empresa", () => {
  it("a empresa fica em várias categorias ao mesmo tempo, guarda a principal e não fica sem nenhuma", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      const antes = (await pagina(q)).categorias as string[];
      const lista = [...new Set([...antes, "ERP", "CRM / força de vendas"])];
      await q.sql(salvar, [JSON.stringify({ etiquetas: lista })]);
      const p = await pagina(q);
      expect([...p.categorias].sort()).toEqual([...lista].sort());
      if (antes.length) expect(p.categorias[0]).toBe(antes[0]);
      const eu = (await q.sql("select categorias, propria from public.comunidade_parceiros() where propria"))[0] as any;
      expect(eu.categorias).toContain("ERP");
      expect(await q.falha(salvar, [JSON.stringify({ etiquetas: [] })])).toMatch(/pelo menos uma/);
      expect(await q.falha(salvar, [JSON.stringify({ etiquetas: ["Inventada"] })])).toMatch(/não existe/);
    }));

  it("a própria empresa aparece no catálogo dela mesmo fora da comunidade; para as outras, não", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set data_encerramento = public.hoje() where id = $1", [P.A]);
      const ve = async () => (await q.sql("select 1 from public.comunidade_parceiros() where parceiro_id = $1", [P.A])).length;
      await q.como(U.parceiroB);
      expect(await ve()).toBe(0);
      expect(await pagina(q)).toBeNull();
      await q.como(U.parceiroA);
      if ((await q.um("select public.parceiro_atual() v")).v) expect(await ve()).toBe(1);
    }));
});

describe("Quadros do parceiro", () => {
  it("cada cliente da lista traz o logo só quando o andamento é visível", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      const { clientes } = (await q.um("select public.parceiro_clientes() r")).r;
      expect(clientes.length).toBeGreaterThan(0);
      for (const c of clientes) { expect(c).toHaveProperty("logo_caminho"); if (!c.visivel) expect(c.logo_caminho).toBeNull(); }
    }));

  it("a proposta fica no dia da apresentação, mesmo que o cartão já tenha passado por Proposta e voltado", () =>
    transacao(async (q) => {
      await q.sistema();
      const cli = (await q.um("insert into public.clientes (razao_social) values ('Cliente Vai e Volta') returning id")).id;
      const id = (await q.um(`insert into public.indicacoes (parceiro_id, empresa_grupo_id, cliente_id, sentido, etapa, origem)
        values ($1, (select id from public.empresas_grupo where codigo = 'wise'), $2, 'parceiro_para_grupo', 'dados', 'reuniao') returning id`, [P.A, cli])).id;
      const proposta = async () => (await q.um("select proposta_em::text d from public._carteira_parceiro($1) where id = $2", [P.A, id])).d;
      expect(await proposta()).toBeNull();
      await q.sql("update public.indicacoes set etapa = 'proposta' where id = $1", [id]);
      const hoje = (await q.um("select public.hoje()::text d")).d;
      expect(await proposta()).toBe(hoje);
      await q.sql("update public.indicacoes set devolutiva_em = public.hoje() - 3 where id = $1", [id]);
      expect(await proposta()).toBe((await q.um("select (public.hoje() - 3)::text d")).d);
    }));

  it("RFP: instalado e pago têm data própria, pago escolhe o fornecedor e só quem gere registra", () =>
    transacao(async (q) => {
      await q.sistema();
      const wise = (await q.um("select id from public.empresas_grupo where codigo = 'wise'")).id;
      await q.sql("update public.parceiros set processo_venda = 'sistema' where id = $1", [P.A]);
      const ped = (await q.um("insert into public.pedidos_rfp (cliente_nome, consultor_id, empresa_grupo_id, necessidade, estado) values ('Cliente X', $1, $2, 'CRM', 'publicado') returning id", [U.consultor, wise])).id;
      const pt = (await q.um("insert into public.rfp_participantes (pedido_id, parceiro_id, nome, convite_em, ordem) values ($1, $2, 'A', public.hoje() - 30, 1) returning id", [ped, P.A])).id;
      const registrar = "select public.rfp_registrar_andamento($1, $2, now() - interval '1 day')";
      await q.como(U.parceiroA);
      expect(await q.falha(registrar, [pt, "instalado"])).toMatch(/registram/);
      await q.como(U.consultor);
      await q.sql(registrar, [pt, "instalado"]);
      const meu = async () => { await q.como(U.parceiroA); return (await q.um("select public.rfp_do_portal() r")).r.como_fornecedor.find((x: any) => x.id === ped).minha; };
      expect(await meu()).toMatchObject({ situacao: "convidado", pago_em: null });
      expect((await meu()).instalado_em).toBeTruthy();
      await q.como(U.consultor);
      await q.sql(registrar, [pt, "pago"]);
      expect(await meu()).toMatchObject({ situacao: "escolhido" });
      expect((await meu()).pago_em).toBeTruthy();
    }));
});
