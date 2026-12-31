// Migração 92 (23/12/2026): o parceiro comercial só é Select, e só recebe o link de afiliado, depois de aceitar os termos,
// e passar na prova do curso Como vender a Wise Makers. Desde a migração 95 (26/12/2026) as aulas são opcionais.
import { beforeAll, describe, expect, it } from "vitest";
import { DADOS_TERMO, P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const FRASE = "Aceito os termos de serviço";
const D1 = "00000000-0000-4000-a000-0000000000d3";
const D2 = "00000000-0000-4000-a000-0000000000d4";

async function pessoa(q: Q, id = D1, responsavel = true) {
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@delta.com.py`]);
  await q.sql(
    "insert into public.perfis (id, nome, email, papel, parceiro_id, is_responsavel_parceiro) values ($1, 'Diana Delta', $2, 'parceiro', $3, $4)",
    [id, `${id}@delta.com.py`, P.D, responsavel],
  );
  await q.sql("update public.parceiros set nivel = null where id = $1 and data_assinatura is null", [P.D]);
}
async function aceitar(q: Q, quem = D1) {
  await q.como(quem);
  const { v } = await q.um("select public.termos_vigentes()->>'versao' v");
  await q.um("select public.termos_aceitar($1, $2, $3::jsonb)", [v, FRASE, DADOS_TERMO]);
}
async function aulas(q: Q, quem = D1, quantas = 99) {
  await q.sistema();
  await q.sql(`insert into public.trilha_progresso (perfil_id, modulo_id)
    select $1, m.id from public.trilha_modulos m join public.trilhas t on t.id = m.trilha_id
     where t.chave = 'como_vender' order by m.ordem limit $2`, [quem, quantas]);
}
async function prova(q: Q, quem = D1, certas = true) {
  await q.sistema();
  const t = await q.um("select id from public.trilhas where chave = 'como_vender'");
  const ps = await q.sql("select p.id, g.correta, jsonb_array_length(to_jsonb(p.opcoes)) n from public.trilha_perguntas p join public.trilha_gabarito g on g.pergunta_id = p.id where p.trilha_id = $1", [t.id]);
  const r = Object.fromEntries(ps.map((x: any) => [x.id, certas ? x.correta : (x.correta + 1) % x.n]));
  await q.como(quem);
  return q.um("select public.corrigir_teste($1, $2::jsonb) r", [t.id, JSON.stringify(r)]);
}
const caminho = async (q: Q, quem = D1) => { await q.como(quem); return (await q.um("select public.caminho_select() c")).c; };
const link = `select public.garantir_link_cliente('${P.D}') l`;

describe("Caminho até o Select", () => {
  it("termos, curso e prova: só no fim vira Select, com o link e o aviso", () =>
    transacao(async (q) => {
      await pessoa(q);
      let c = await caminho(q);
      expect(c).toMatchObject({ aplica: true, select: false, termos: { feito: false }, curso: { feito: false, feitos: 0 }, prova: { feito: false } });
      expect(c.curso.total).toBeGreaterThan(0);
      await q.falha(link);

      await aceitar(q);
      c = await caminho(q);
      expect(c).toMatchObject({ select: false, termos: { feito: true }, curso: { feito: false }, prova: { feito: false } });
      expect(await q.falha(link)).toMatch(/passe na prova/);
      expect((await q.um("select public.acesso_comunidade()->>'nivel' n")).n).toBeNull();
      const m = (await q.um("select public.meu_nivel() m")).m;
      expect(m).toMatchObject({ assinado: true, select_desde: null });
      expect(m.acima.nivel).toBe("C");
      await q.sistema();
      expect(await q.sql("select 1 from public.links_cliente where parceiro_id = $1", [P.D])).toHaveLength(0);
      expect(await q.sql("select 1 from public.links_indicacao where parceiro_id = $1", [P.D])).toHaveLength(0);

      await aulas(q);
      c = await caminho(q);
      expect(c).toMatchObject({ select: false, curso: { feito: true }, prova: { feito: false } });
      expect(await q.falha(link)).toMatch(/passe na prova/);

      await prova(q);
      c = await caminho(q);
      expect(c).toMatchObject({ select: true, termos: { feito: true }, curso: { feito: true }, prova: { feito: true, por: "Diana Delta" } });
      expect((await q.um(link)).l).toMatch(/^[a-z0-9]{5,}$/);
      expect((await q.um("select public.acesso_comunidade()->>'nivel' n")).n).toBe("select");
      await q.sistema();
      const avisos = await q.sql("select usuario_id from public.notificacoes where tipo = 'select_liberado'");
      expect(avisos.map((a: any) => a.usuario_id)).toContain(D1);
      expect(avisos.length).toBeGreaterThan(1);
    }));

  it("a prova abre sem as aulas: passar basta para o Select", () =>
    transacao(async (q) => {
      await pessoa(q); await aceitar(q); await prova(q);
      const c = await caminho(q);
      expect(c).toMatchObject({ select: true, curso: { feitos: 0, opcional: true }, prova: { feito: true } });
    }));

  it("quem não passa na prova continua sem o link e vê a nota e quando pode tentar de novo", () =>
    transacao(async (q) => {
      await pessoa(q); await aceitar(q); await aulas(q); await prova(q, D1, false);
      const c = await caminho(q);
      expect(c.select).toBe(false);
      expect(c.prova).toMatchObject({ feito: false, ultima_nota: 0 });
      expect(new Date(c.prova.libera_em).getTime()).toBeGreaterThan(Date.now());
      expect(await q.falha(link)).toMatch(/passe na prova/);
    }));

  it("o certificado de uma pessoa vale para a empresa inteira; o link é o mesmo para todos", () =>
    transacao(async (q) => {
      await pessoa(q); await pessoa(q, D2, false);
      await aceitar(q); await aulas(q, D2); await prova(q, D2);
      const c = await caminho(q, D1);
      expect(c).toMatchObject({ select: true, curso: { feito: true, feitos: 0 }, prova: { feito: true } });
      const a = (await q.um(link)).l;
      await q.como(D2);
      expect((await q.um(link)).l).toBe(a);
    }));

  it("o parceiro não consegue se dar o Select nem ver o caminho de outra empresa", () =>
    transacao(async (q) => {
      await pessoa(q); await aceitar(q);
      await q.sql(`update public.parceiros set select_desde = now() where id = '${P.D}'`); // a RLS não deixa o parceiro alterar nada
      await q.falha("select public.conferir_select($1)", [P.D]);
      await q.falha("select public._criar_link_cliente($1)", [P.D]);
      await q.falha("select public.caminho_select($1)", [P.A]);
      await q.sistema();
      expect((await q.um("select select_desde from public.parceiros where id = $1", [P.D])).select_desde).toBeNull();
      await q.como(U.parcerias);
      expect((await q.um("select public.caminho_select($1) c", [P.D])).c).toMatchObject({ select: false, termos: { feito: true } });
      expect(await q.falha(link)).toMatch(/passe na prova/);
      // Nem o time da Wise libera editando a ficha: o Select vem do curso e da prova
      expect(await q.falha(`update public.parceiros set select_desde = now() where id = '${P.D}'`)).toMatch(/Select sai sozinho|permission/i);
    }));

  it("o nível não sobe antes do Select e é conferido na hora em que ele sai", () =>
    transacao(async (q) => {
      await pessoa(q); await aceitar(q);
      await q.sistema();
      expect((await q.um("select public.verificar_subida_nivel($1) v", [P.D])).v).toBeNull();
      expect((await q.um("select nivel from public.parceiros where id = $1", [P.D])).nivel).toBe("C");
      const cumpre = (await q.um("select public.cumpre_nivel($1, 'C') c", [P.D])).c;
      expect(cumpre.cumpre).toBe(false);
      expect(JSON.stringify(cumpre)).toMatch(/Passar na prova/);
    }));

  it("desativar o certificado depois não tira o Select nem o link", () =>
    transacao(async (q) => {
      await pessoa(q); await aceitar(q); await aulas(q); await prova(q);
      await q.sistema();
      await q.sql("update public.certificados set ativo = false where perfil_id = $1", [D1]);
      expect((await caminho(q)).select).toBe(true);
    }));
});
