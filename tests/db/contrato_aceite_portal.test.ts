// Migração 59 (05/12/2026): o parceiro deixa os dados, lê o contrato e assina no portal ("Li e concordo").
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const FRASE = "Li e concordo com os termos do contrato";
const HASH = "a".repeat(64);
const USUARIO_D = "00000000-0000-4000-a000-0000000000d1";

async function usuarioDe(q: Q, id: string, email: string, parceiro: string) {
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, email]);
  await q.sql(
    "insert into public.perfis (id, nome, email, papel, parceiro_id, is_responsavel_parceiro) values ($1, 'Diana Delta', $2, 'parceiro', $3, true)",
    [id, email, parceiro],
  );
}

const caminho = (parceiro: string, n = 1) => `${parceiro}/contratos/aceite-00000000-0000-4000-a000-00000000000${n}.pdf`;

describe("Contrato assinado no portal", () => {
  it("dados, contrato e aceite do contrato comercial", () =>
    transacao(async (q) => {
      await usuarioDe(q, USUARIO_D, "diana@delta.com", P.D);
      await q.como(USUARIO_D);

      const antes = (await q.um("select public.contrato_do_parceiro() c")).c;
      expect(antes).toMatchObject({ precisa: true, tipo: "comercial", empresa: "Parceiro Delta", aceite: null });
      expect(antes.sugestao).toMatchObject({ razao_social: "Parceiro Delta Ltda", carteira_icp: "10", categoria_prateleira: "ERP" });

      const base = {
        razao_social: "Delta Sistemas Ltda", cnpj: "12.345.678/0001-90", endereco: "Rua A, 10, Maringá/PR", carteira_icp: "30",
        comissao_modo: "percentual", comissao_parceiro_percentual: "10", comissao_parceiro_base: "primeira mensalidade",
        comissao_parceiro_condicao: "após o pagamento", exigencias_solucao: "Não há", responsavel_parceiro: "Diana",
      };
      const salvar = (d: object) => q.falha("select public.contrato_salvar_dados($1::jsonb)", [JSON.stringify(d)]);
      expect(await salvar({ ...base, cnpj: "123" })).toMatch(/CNPJ/);
      expect(await salvar({ ...base, carteira_icp: "muitos" })).toMatch(/carteira/);
      expect(await salvar({ ...base, comissao_parceiro_percentual: "dez" })).toMatch(/percentual/);
      expect(await salvar({ ...base, comissao_modo: "", exigencias_solucao: " " })).toMatch(/Preencha: comissão à Wise, exigências do instrumento\./);
      expect(await salvar({ ...base, comissao_modo: "outro" })).toMatch(/Escolha como/);

      // Campos da Wise vindos do parceiro são ignorados
      const r = (await q.um("select public.contrato_salvar_dados($1::jsonb) r", [JSON.stringify({ ...base, nivel: "A", responsavel_wise: "Eu mesmo" })])).r;
      expect(r.tipo).toBe("comercial");
      expect(r.falta_wise).toEqual([]);
      expect(r.dados).toMatchObject({ razao_social: "Delta Sistemas Ltda", categoria_prateleira: "ERP", responsavel_wise: "Parcerias Teste" });
      expect(r.dados.nivel).not.toBe("A");
      expect(r.dados.base_ativa_modo).toBe("nao_se_aplica");

      await q.sistema();
      const ficha = await q.um("select razao_social, cnpj, carteira_icp, data_assinatura from public.parceiros where id = $1", [P.D]);
      expect(ficha).toMatchObject({ razao_social: "Delta Sistemas Ltda", cnpj: "12345678000190", carteira_icp: 30, data_assinatura: null });
      await q.como(USUARIO_D);

      // O PDF: só na pasta da própria empresa, em contratos/aceite-*.pdf
      const aceitar = (quadro: string, cam: string, frase = FRASE) =>
        q.falha("select public.contrato_aceitar($1, $2, $3, 'portal-comercial', $4)", [quadro, cam, HASH, frase]);
      expect(await aceitar(r.quadro_id, caminho(P.D), "Concordo")).toMatch(/Li e concordo/);
      expect(await aceitar(r.quadro_id, caminho(P.D))).toMatch(/PDF do contrato/);
      expect(await aceitar(r.quadro_id, caminho(P.A))).toMatch(/inválido/);
      expect(await q.falha("insert into storage.objects (bucket_id, name) values ('documentos', $1)", [caminho(P.A)])).toBeTruthy();
      expect(await q.falha("insert into storage.objects (bucket_id, name) values ('documentos', $1)", [`${P.D}/outro.pdf`])).toBeTruthy();
      await q.sql("insert into storage.objects (bucket_id, name) values ('documentos', $1)", [caminho(P.D)]);
      const docx = caminho(P.D).replace(/\.pdf$/, ".docx");
      await q.sql("insert into storage.objects (bucket_id, name) values ('documentos', $1)", [docx]);
      // Antes do aceite, a empresa ainda não lê os arquivos
      expect(await q.sql("select name from storage.objects where name = $1", [docx])).toEqual([]);

      await q.sql("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-forwarded-for": "200.1.2.3, 10.0.0.1", "user-agent": "Navegador Teste" })]);
      const { id } = await q.um("select public.contrato_aceitar($1, $2, $3, 'portal-comercial', $4, $5) id", [r.quadro_id, caminho(P.D), HASH.toUpperCase(), FRASE, docx]);
      expect(id).toBeTruthy();
      expect(await q.sql("select name from storage.objects where name like $1 order by name", [`${P.D}/contratos/%`])).toEqual([{ name: docx }, { name: caminho(P.D) }]);

      // Assinou uma vez; depois disso, nem dados novos nem outro aceite
      expect(await aceitar(r.quadro_id, caminho(P.D))).toMatch(/já foi assinado/);
      expect(await salvar(base)).toMatch(/já foi assinado/);

      const depois = (await q.um("select public.contrato_do_parceiro() c")).c;
      expect(depois.aceite).toMatchObject({ id, nome: "Diana Delta", email: "diana@delta.com", caminho_pdf: caminho(P.D), hash_pdf: HASH, ip: "200.1.2.3", frase: FRASE, caminho_docx: docx });
      // O contrato aparece nos documentos da empresa
      const docs = await q.sql("select tipo, caminho from public.documentos where parceiro_id = $1", [P.D]);
      expect(docs).toEqual([{ tipo: "contrato_assinado", caminho: caminho(P.D) }]);

      await q.sistema();
      const a = await q.um("select navegador, modelo, dados from public.contratos_aceites where id = $1", [id]);
      expect(a).toMatchObject({ navegador: "Navegador Teste", modelo: "portal-comercial" });
      expect(a.dados.razao_social).toBe("Delta Sistemas Ltda");
      const p = await q.um("select etapa, data_assinatura is not null assinado from public.parceiros where id = $1", [P.D]);
      expect(p).toEqual({ etapa: "onboarding", assinado: true });
      expect((await q.um("select count(*)::int n from public.aprovacoes where parceiro_id = $1 and tipo = 'aceite_eletronico'", [P.D])).n).toBe(1);
      const n = await q.um("select titulo, link from public.notificacoes where usuario_id = $1 and tipo = 'contrato_aceito'", [U.parcerias]);
      expect(n).toMatchObject({ titulo: "Parceiro Delta assinou o contrato", link: `/app/parceiros/${P.D}?aba=contrato` });

      // Quem lê o aceite: a própria empresa e o time interno; outra empresa não
      await q.como(U.parceiroB);
      expect(await q.sql("select id from public.contratos_aceites")).toEqual([]);
      expect(await q.sql("select name from storage.objects where name = $1", [docx])).toEqual([]);
      // Empresa que já assinou fora do portal não assina de novo
      const b = (await q.um("select public.contrato_do_parceiro() c")).c;
      expect(b).toMatchObject({ precisa: false, aceite: null });
      expect(await q.falha("select public.contrato_salvar_dados($1::jsonb)", [JSON.stringify(base)])).toMatch(/já foi assinado/);
      await q.como(U.parcerias);
      expect(await q.sql("select id from public.contratos_aceites where parceiro_id = $1", [P.D])).toHaveLength(1);
    }));

  it("institucional espera a parte da Wise; dados mudados pedem nova leitura", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set tipo_parceria = 'institucional' where id = $1", [P.D]);
      await usuarioDe(q, USUARIO_D, "diana@delta.org", P.D);
      await q.como(USUARIO_D);
      const dados = {
        nome_instituicao: "Associação Delta", natureza_juridica: "privada", cnpj: "12345678000190", endereco: "Av. B, 1", representante: "Diana",
        perfil: "convocador", empresas_convocadas_icp: "40", contrapartidas_instituicao: "Divulgar aos associados", instrumento_modo: "sem",
        responsavel_instituicao: "Diana",
      };
      const salvar = (d: object) => q.falha("select public.contrato_salvar_dados($1::jsonb)", [JSON.stringify(d)]);
      expect(await salvar({ ...dados, empresas_convocadas_icp: "" })).toMatch(/estimativa/);
      expect(await salvar({ ...dados, natureza_juridica: "Associação" })).toMatch(/natureza/);
      expect(await salvar({ ...dados, instrumento_modo: "com" })).toMatch(/instrumento da instituição/);
      const r = (await q.um("select public.contrato_salvar_dados($1::jsonb) r", [JSON.stringify(dados)])).r;
      expect(r.tipo).toBe("institucional");
      expect(r.falta_wise).toEqual(["contrapartidas da Wise Makers", "calendário previsto"]);
      expect(r.dados).toMatchObject({ prazo_modo: "indeterminado", cadencia: "Mensal" });
      await q.sistema();
      const aviso = await q.um("select mensagem from public.notificacoes where usuario_id = $1 and tipo = 'contrato_dados'", [U.parcerias]);
      expect(aviso.mensagem).toMatch(/contrapartidas da Wise Makers, calendário previsto/);
      await q.como(USUARIO_D);

      await q.sql("insert into storage.objects (bucket_id, name) values ('documentos', $1)", [caminho(P.D)]);
      const aceitar = (quadro: string) => q.falha("select public.contrato_aceitar($1, $2, $3, null, $4)", [quadro, caminho(P.D), HASH, FRASE]);
      expect(await aceitar(r.quadro_id)).toMatch(/parte dela/);

      // A Gestão completa a parte dela: o Quadro anterior não vale mais
      await q.como(U.parcerias);
      await q.sql(
        "insert into public.quadros_identificacao (parceiro_id, tipo_contrato, dados, versao) values ($1, 'institucional', $2::jsonb, $3)",
        [P.D, JSON.stringify({ ...r.dados, contrapartidas_wise: "Palestra trimestral", calendario: "Março e setembro" }), 2],
      );
      await q.como(USUARIO_D);
      expect(await aceitar(r.quadro_id)).toMatch(/mudaram/);
      const c = (await q.um("select public.contrato_do_parceiro() c")).c;
      expect(c.falta_wise).toEqual([]);
      expect(c.quadro.versao).toBe(2);
      const { id } = await q.um("select public.contrato_aceitar($1, $2, $3, null, $4) id", [c.quadro.id, caminho(P.D), HASH, FRASE]);
      await q.sistema();
      expect((await q.um("select modelo, tipo_contrato from public.contratos_aceites where id = $1", [id]))).toEqual({ modelo: "portal-institucional", tipo_contrato: "institucional" });
    }));

  it("quem não é parceiro não usa", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      expect(await q.falha("select public.contrato_do_parceiro()")).toMatch(/empresa parceira/);
      expect(await q.falha("select public.contrato_salvar_dados('{}'::jsonb)")).toMatch(/empresa parceira/);
      await q.como(null);
      expect(await q.falha("select public.contrato_do_parceiro()")).toBeTruthy();
    }));
});
