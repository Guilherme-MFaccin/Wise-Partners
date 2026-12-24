// Migração 95 (26/12/2026): página da empresa editada no lugar e contas da empresa, com telefone e e-mail confirmados.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const salvar = "select public.salvar_pagina_comunidade($1::jsonb)";
const pagina = async (q: Q, id = P.A) => (await q.um("select public.comunidade_parceiro($1) p", [id])).p;

describe("Página da empresa na Comunidade", () => {
  it("cada parte é salva sozinha, sem apagar as outras, e sai sem travessão", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      await q.sql(salvar, [JSON.stringify({ chamada: "ERP " + String.fromCharCode(8212) + " para a indústria" })]);
      await q.sql(salvar, [JSON.stringify({ passos: [{ titulo: "Conversa" }, { titulo: " " }], secoes: { passos: true } })]);
      await q.sql(salvar, [JSON.stringify({ secoes: { planos: true }, planos: [{ nome: "Base", preco: "R$ 500 por mês" }] })]);
      const p = await pagina(q);
      expect(p.chamada).toBe("ERP, para a indústria");
      expect(p.passos).toEqual([{ titulo: "Conversa", texto: null }].map(({ titulo }) => ({ titulo })));
      expect(p.secoes).toEqual({ passos: true, planos: true });
      expect(p.planos[0]).toMatchObject({ nome: "Base", preco: "R$ 500 por mês" });
    }));

  it("recusa parte que não existe, texto longo, vídeo de outro site e imagem de outra empresa", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      expect(await q.falha(salvar, [JSON.stringify({ cor: "x" })])).toMatch(/não existe/);
      expect(await q.falha(salvar, [JSON.stringify({ chamada: "a".repeat(121) })])).toMatch(/120/);
      expect(await q.falha(salvar, [JSON.stringify({ video: "https://site.com/v.mp4" })])).toMatch(/YouTube/);
      expect(await q.falha(salvar, [JSON.stringify({ fotos: [{ imagem: `${P.B}/x.png` }] })])).toMatch(/pasta/);
      expect(await q.falha(salvar, [JSON.stringify({ secoes: { menu: true } })])).toMatch(/partes/);
      await q.como(U.consultor);
      expect(await q.falha(salvar, [JSON.stringify({ chamada: "x" })])).toMatch(/própria empresa/);
    }));

  it("oferta especial com preço de e por; o preço novo precisa ser menor", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      const ins = "insert into public.ofertas_hub (parceiro_id, titulo, descricao, condicao, preco_de, preco_por, validade, estado) values ($1, 'Implantação', 'Implantação do ERP completa', 'Só para a Comunidade', $2, $3, public.hoje() + 30, 'publicada')";
      expect(await q.falha(ins, [P.A, 100, 200])).toMatch(/ofertas_hub_precos/);
      await q.sql(ins, [P.A, 5000, 3500]);
      expect((await pagina(q)).ofertas[0]).toMatchObject({ preco_de: 5000, preco_por: 3500 });
    }));
});

describe("Contas da empresa", () => {
  it("a administradora vê quantas indicações vieram de cada conta e passa o papel adiante; as outras não", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.perfis set is_responsavel_parceiro = (id = $1) where parceiro_id = $2", [U.parceiroA, P.A]);
      await q.sql("update public.indicacoes set created_by = $1 where parceiro_id = $2 and sentido = 'parceiro_para_grupo'", [U.parceiroA2, P.A]);
      const n = (await q.um("select count(*)::int n from public.indicacoes where parceiro_id = $1 and sentido = 'parceiro_para_grupo'", [P.A])).n;
      await q.como(U.parceiroA);
      const r = (await q.um("select public.empresa_contas() r")).r;
      expect(r.contas[0]).toMatchObject({ id: U.parceiroA, admin: true, eu: true, indicacoes: 0 });
      expect(r.contas.find((c: any) => c.id === U.parceiroA2).indicacoes).toBe(n);
      expect(r.contas.reduce((s: number, c: any) => s + c.indicacoes, 0) + r.da_empresa).toBe(r.total);
      await q.sql("select public.definir_conta_principal($1)", [U.parceiroA2]);
      expect(await q.falha("select public.empresa_contas()")).toMatch(/administradora/);
      expect(await q.falha("select public.definir_conta_principal($1)", [U.parceiroA])).toMatch(/permissão/);
      await q.como(U.parceiroA2);
      expect((await q.um("select public.empresa_contas() r")).r.contas[0]).toMatchObject({ id: U.parceiroA2, admin: true });
      expect(await q.falha("select public.definir_conta_principal($1)", [U.parceiroB])).toMatch(/permissão/);
    }));

  it("a única conta da empresa nasce administradora; a segunda não", () =>
    transacao(async (q) => {
      await q.sistema();
      const nova = async (id: string) => {
        await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@d.com`]);
        await q.sql("insert into public.perfis (id, nome, email, papel, parceiro_id) values ($1, 'Pessoa', $2, 'parceiro', $3)", [id, `${id}@d.com`, P.D]);
        return (await q.um("select is_responsavel_parceiro r from public.perfis where id = $1", [id])).r;
      };
      expect(await nova("00000000-0000-4000-a000-0000000000e1")).toBe(true);
      expect(await nova("00000000-0000-4000-a000-0000000000e2")).toBe(false);
    }));

  it("telefone: o código vai pelo WhatsApp, errado conta tentativa, certo confirma, e trocar o número derruba a confirmação", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      expect(await q.falha("select public.telefone_pedir_codigo('123')")).toMatch(/DDD/);
      await q.sql("select public.telefone_pedir_codigo('(44) 99999-0000')");
      expect(await q.falha("select public.telefone_pedir_codigo('(44) 99999-0000')")).toMatch(/minuto/);
      await q.falha("select * from public.verificacoes_telefone");
      await q.sistema();
      const texto = (await q.um("select texto from public.whatsapp_envios order by created_at desc limit 1")).texto as string;
      const codigo = texto.match(/\d{6}/)![0];
      await q.como(U.parceiroA);
      expect((await q.um("select public.telefone_confirmar($1) r", [codigo === "000000" ? "111111" : "000000"])).r).toBe("errado");
      expect((await q.um("select public.telefone_confirmar($1) r", [codigo])).r).toBe("ok");
      expect((await q.um("select public.telefone_confirmar($1) r", [codigo])).r).toBe("expirado");
      expect(await q.um("select telefone, telefone_validado_em is not null v from public.perfis where id = $1", [U.parceiroA])).toMatchObject({ telefone: "5544999990000", v: true });
      expect(await q.falha("update public.perfis set email_validado_em = now() where id = $1", [U.parceiroA])).toMatch(/confirmação/);
      await q.sql("update public.perfis set telefone = '44988887777' where id = $1", [U.parceiroA]);
      expect((await q.um("select telefone_validado_em v from public.perfis where id = $1", [U.parceiroA])).v).toBeNull();
    }));

  it("e-mail: só confirma quem entrou pelo link mandado para ele", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      expect((await q.um("select public.email_confirmar() r")).r).toBe(false);
      await q.sql("select set_config('request.jwt.claims', json_build_object('sub', $1::text, 'role', 'authenticated', 'email', (select email from public.perfis where id = $1::uuid), 'amr', json_build_array(json_build_object('method', 'otp')))::text, true)", [U.parceiroA]);
      expect((await q.um("select public.email_confirmar() r")).r).toBe(true);
      await q.sistema();
      await q.sql("update auth.users set email = 'novo@araucaria.com' where id = $1", [U.parceiroA]);
      expect(await q.um("select email, email_validado_em v from public.perfis where id = $1", [U.parceiroA])).toMatchObject({ email: "novo@araucaria.com", v: null });
    }));
});
