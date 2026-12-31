// Migração 113 (31/12/2026): as 50 vagas, o acordo da consultoria e o termo da pesquisa, o diagnóstico concluído, o plano colado,
// o fim dos 6 meses, a escolha da Comunidade, o CNPJ já cadastrado e a Base de parceiros.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, concluirDiagnostico, matriz5x5, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const DONA = "00000000-0000-4000-a000-0000000000f1";
const COLEGA = "00000000-0000-4000-a000-0000000000f2";
const CNPJ = "11222333000181";

const vagas = async (q: Q) => { await q.como(null); return (await q.um("select public.vagas_publico() v")).v; };
const painel = async (q: Q) => { await q.como(U.parcerias); return (await q.um("select public.vagas_painel() v")).v; };
const linha = async (q: Q, id: string) => (await painel(q)).lista.find((x: any) => x.indicacao_id === id);
const comecar = async (q: Q) => { await q.como(U.parcerias); await q.um("select public.oferta_comecar('CAAE 1234')"); };
// Muda a oferta direto, para não precisar de 50 diagnósticos nem esperar os dias passarem
const oferta = async (q: Q, valor: object) => { await q.sistema(); await q.sql("update public.configuracoes set valor = valor || $1::jsonb where chave = 'oferta_consultoria'", [JSON.stringify(valor)]); };
const dia = async (q: Q, expr: string) => (await q.um(`select (${expr})::date::text d`)).d as string;
const responder = async (q: Q, id: string, tipo: string, aceitou: boolean) => { await q.como(U.consultor); await q.um("select public.acordo_na_reuniao($1, $2, $3, 'Marta Reis')", [id, tipo, aceitou]); };

async function indicar(q: Q, nome: string, cnpj: string | null = null, parceiro = P.A) {
  await q.sistema();
  const wise = (await q.um("select id from public.empresas_grupo where codigo = 'wise'")).id;
  await q.como(U.parcerias);
  return (await q.um("select public.registrar_indicacao($1::jsonb) id", [JSON.stringify({ sentido: "parceiro_para_grupo", parceiro_id: parceiro, empresa_grupo_id: wise,
    cliente_razao_social: nome, cliente_cnpj: cnpj, origem: "reuniao", responsavel_id: U.consultor })])).id as string;
}
async function mudar(q: Q, id: string, campos: string) { await q.sistema(); await q.sql(`update public.indicacoes set ${campos} where id = $1`, [id]); }

const PLANO = { roteiro: [{ mes: 1, tema: "Base", frentes: [{ nome: "Funil", acoes: [{ id: "A1", titulo: "Desenhar o funil" }] }] }] };
async function colar(q: Q, id: string, conteudo: unknown = PLANO) {
  await q.como(U.consultor);
  return (await q.um("select public.plano_colar($1, $2::jsonb) id", [id, JSON.stringify(conteudo)])).id as string;
}
async function pessoa(q: Q, id: string, empresa: string, administra: boolean) {
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@empresa.com.br`]);
  await q.sql("insert into public.perfis (id, nome, pessoa_nome, email, papel, parceiro_id, is_responsavel_parceiro) values ($1, 'Empresa', 'Lia Prado', $2, 'parceiro', $3, $4)",
    [id, `${id}@empresa.com.br`, empresa, administra]);
}
// Empresa indicada pelo Alfa com o plano no ar, a pessoa que administra e uma colega
async function naConsultoria(q: Q, nome = "Clínica Exemplo") {
  const lead = await indicar(q, nome);
  await concluirDiagnostico(q, lead);
  const plano = await colar(q, lead);
  const emp = (await q.um("select public.publicar_plano($1) e", [plano])).e as string;
  await pessoa(q, DONA, emp, true);
  await pessoa(q, COLEGA, emp, false);
  return { lead, emp, plano };
}
const ate = async (q: Q, emp: string, expr: string) => { await q.sistema(); await q.sql(`update public.parceiros set consultoria_ate = ${expr} where id = $1`, [emp]); };
const minha = async (q: Q, u = DONA) => { await q.como(u); return (await q.um("select public.minha_consultoria() c")).c; };

async function cadastrar(q: Q, extra: Record<string, unknown> = {}, parceiro = P.A) {
  await q.sistema();
  const codigo = (await q.um("select public.garantir_link_cliente($1) c", [parceiro])).c;
  return (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) r", [JSON.stringify({ codigo, nome: "Rita Souza", email: "rita@padaria.com.br", whatsapp: "(44) 97777-0000",
    empresa: "Padaria Exemplo", cnpj: CNPJ, faturamento_faixa: "300k_500k", vendedores: "3", aceite_privacidade: true, aceite_acordo: true, ...extra })])).r as { id: string; chave: string; caminho: string };
}

describe("As 50 vagas", () => {
  it("antes da aprovação da pesquisa todo diagnóstico é piloto e nenhuma vaga é gasta", () =>
    transacao(async (q) => {
      expect(await vagas(q)).toEqual({ total: 50, restam: 50, gratis: true });
      const id = await indicar(q, "Piloto Ltda");
      expect((await linha(q, id))).toMatchObject({ situacao: "fila", prazo: await dia(q, "public.dia_util_mais(public.hoje(), 10)") });
      await responder(q, id, "pesquisa", true);
      await concluirDiagnostico(q, id);
      expect(await linha(q, id)).toMatchObject({ situacao: "piloto", pesquisa: false, pesquisa_resposta: "sim" });
      expect(await vagas(q)).toEqual({ total: 50, restam: 50, gratis: true });
      expect(await painel(q)).toMatchObject({ valendo: false, valendo_desde: null, parecer: null, usadas: 0, pode_comecar: true });
    }));

  it("só a Gestão começa a contagem, uma vez, com o parecer e sem data no passado", () =>
    transacao(async (q) => {
      for (const u of [U.consultor, U.parceiroA]) { await q.como(u); expect(await q.falha("select public.oferta_comecar('CAAE 1234')")).toMatch(/Sem permissão/); }
      await q.como(null);
      expect(await q.falha("select public.vagas_painel()")).toMatch(/permission denied|Sem permissão/);
      await q.como(U.parceiroA);
      expect(await q.falha("select public.vagas_painel()")).toMatch(/Sem permissão/);
      await q.como(U.parcerias);
      expect(await q.falha("select public.oferta_comecar(' ')")).toMatch(/número do parecer/);
      expect(await q.falha("select public.oferta_comecar('CAAE 1234', public.hoje() - 1)")).toMatch(/hoje ou depois/);
      // Data marcada para depois: ainda é piloto
      expect((await q.um("select public.oferta_comecar('CAAE 1234', public.hoje() + 5) v")).v).toMatchObject({ valendo: false, parecer: "CAAE 1234" });
      expect(await q.falha("select public.oferta_comecar('CAAE 1234')")).toMatch(/já começou/);
    }));

  it("depois de começar, só gasta vaga o diagnóstico concluído com a pesquisa aceita", () =>
    transacao(async (q) => {
      const antiga = await indicar(q, "Aceitou Antes Ltda");
      await responder(q, antiga, "pesquisa", true);
      await comecar(q);
      const [sim, nao, calada] = [await indicar(q, "Sim Ltda"), await indicar(q, "Não Ltda"), await indicar(q, "Sem Resposta Ltda")];
      await responder(q, sim, "pesquisa", true);
      expect(await vagas(q)).toMatchObject({ restam: 50 });
      await responder(q, nao, "pesquisa", false);
      for (const id of [sim, nao, calada, antiga]) await concluirDiagnostico(q, id);
      expect(await linha(q, sim)).toMatchObject({ situacao: "usada", pesquisa: true, pesquisa_resposta: "sim" });
      expect(await linha(q, nao)).toMatchObject({ situacao: "sem_pesquisa", pesquisa: false, pesquisa_resposta: "nao" });
      expect(await linha(q, calada)).toMatchObject({ situacao: "sem_pesquisa", pesquisa_resposta: null });
      // Aceite dado antes da aprovação não entra na amostra; dito de novo agora, entra
      expect(await linha(q, antiga)).toMatchObject({ situacao: "sem_pesquisa", pesquisa: false, pesquisa_resposta: "sim" });
      expect(await vagas(q)).toEqual({ total: 50, restam: 49, gratis: true });
      expect(await painel(q)).toMatchObject({ usadas: 1, sem_pesquisa: 3 });
      await responder(q, antiga, "pesquisa", true);
      expect(await vagas(q)).toMatchObject({ restam: 48 });
      // Quem sai da pesquisa sai da amostra
      await responder(q, sim, "pesquisa", false);
      expect(await vagas(q)).toMatchObject({ restam: 49 });
    }));

  it("etapa mudada sem concluir o diagnóstico não gasta vaga e aparece como falta concluir", () =>
    transacao(async (q) => {
      await comecar(q);
      const id = await indicar(q, "Sem Matriz Ltda");
      await responder(q, id, "pesquisa", true);
      await mudar(q, id, "etapa = 'dados'");
      expect(await linha(q, id)).toMatchObject({ situacao: "a_concluir" });
      expect(await vagas(q)).toMatchObject({ restam: 50 });
    }));

  it("com 5 vagas ou menos, reunião marcada reserva; a que não aconteceu devolve", () =>
    transacao(async (q) => {
      await comecar(q);
      const [marcada, usada, outra] = [await indicar(q, "Marcada Ltda"), await indicar(q, "Usada Ltda"), await indicar(q, "Outra Ltda")];
      await mudar(q, marcada, "data_reuniao = public.hoje() + 2");
      await oferta(q, { total: 7 });
      for (const id of [usada, outra]) await responder(q, id, "pesquisa", true);
      await concluirDiagnostico(q, usada);
      // Restam 6: ainda não reserva
      expect(await vagas(q)).toEqual({ total: 7, restam: 6, gratis: true });
      await concluirDiagnostico(q, outra);
      // Restariam 5, e uma está marcada
      expect(await vagas(q)).toEqual({ total: 7, restam: 4, gratis: true });
      expect(await painel(q)).toMatchObject({ usadas: 2, marcadas: 1, reservadas: 1 });
      // A reunião passou e ninguém concluiu: a vaga volta
      await mudar(q, marcada, "data_reuniao = public.hoje() - 1");
      expect(await linha(q, marcada)).toMatchObject({ situacao: "a_concluir" });
      expect(await vagas(q)).toMatchObject({ restam: 5 });
      // Remarcou, reserva de novo; perdeu, sai da lista
      await mudar(q, marcada, "data_reuniao = public.hoje() + 1");
      expect(await vagas(q)).toMatchObject({ restam: 4 });
      await mudar(q, marcada, "etapa = 'perdida', motivo_perda = 'Desistiu'");
      expect(await vagas(q)).toMatchObject({ restam: 5 });
      expect(await linha(q, marcada)).toBeUndefined();
    }));

  it("perder a venda depois do diagnóstico não devolve a vaga nem cancela o plano e as mensagens", () =>
    transacao(async (q) => {
      await comecar(q);
      const id = await indicar(q, "Perdida Ltda");
      await responder(q, id, "pesquisa", true);
      await concluirDiagnostico(q, id);
      const pl = await colar(q, id, { ...PLANO, acompanhamento: [{ quando: await dia(q, "public.hoje() + 7"), mensagem: "Como foi a semana?" }] });
      const emp = (await q.um("select public.publicar_plano($1) e", [pl])).e;
      await mudar(q, id, "etapa = 'perdida', motivo_perda = 'Sem orçamento'");
      expect(await linha(q, id)).toMatchObject({ situacao: "usada", virou_venda: false });
      expect(await vagas(q)).toMatchObject({ restam: 49 });
      await q.sistema();
      expect((await q.um("select situacao from public.planos_empresa where id = $1", [pl])).situacao).toBe("publicado");
      expect((await q.um("select situacao from public.acompanhamentos where indicacao_id = $1", [id])).situacao).toBe("pendente");
      expect((await q.um("select consultoria_ate > public.hoje() v from public.parceiros where id = $1", [emp])).v).toBe(true);
    }));

  it("sem vaga livre o diagnóstico deixa de ser sem custo, e todo cadastro vira conversa com o consultor", () =>
    transacao(async (q) => {
      await comecar(q);
      const id = await indicar(q, "Última Ltda");
      await responder(q, id, "pesquisa", true);
      await oferta(q, { total: 1 });
      const antes = await cadastrar(q, { vendedores: "1" });
      expect(antes.caminho).toBe("solo");
      await concluirDiagnostico(q, id);
      expect(await vagas(q)).toEqual({ total: 1, restam: 0, gratis: false });
      const depois = await cadastrar(q, { vendedores: "1", email: "outra@loja.com.br", cnpj: "22333444000181", empresa: "Loja Exemplo" });
      expect(depois).toMatchObject({ caminho: "lead" });
      expect((await q.um("select count(*)::int n from public.indicacoes where cadastro_id = $1", [depois.id])).n).toBe(1);
    }));

  it("sem reunião em 10 dias úteis o pedido perde o prazo, e o gerente pode dar outro", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Demorada Ltda");
      await mudar(q, id, "vaga_pedida_em = public.hoje() - 40");
      // Antes de começar, e nos 10 primeiros dias úteis da contagem, ninguém perde a vez
      expect(await linha(q, id)).toMatchObject({ situacao: "fila" });
      await comecar(q);
      expect(await linha(q, id)).toMatchObject({ situacao: "fila" });
      await oferta(q, { valendo_desde: await dia(q, "public.hoje() - 40") });
      expect(await linha(q, id)).toMatchObject({ situacao: "prazo_vencido", prazo: await dia(q, "public.dia_util_mais(public.hoje() - 40, 10)") });
      await q.como(U.parceiroA);
      expect(await q.falha("select public.vaga_novo_prazo($1)", [id])).toMatch(/Sem permissão/);
      await q.como(U.consultor);
      await q.sql("select public.vaga_novo_prazo($1)", [id]);
      expect(await linha(q, id)).toMatchObject({ situacao: "fila", prazo: await dia(q, "public.dia_util_mais(public.hoje(), 10)") });
    }));

  it("cada unidade tem o próprio pedido, o próprio acordo e a própria vaga", () =>
    transacao(async (q) => {
      await comecar(q);
      const matriz = await indicar(q, "Rede Exemplo");
      await responder(q, matriz, "pesquisa", true);
      await concluirDiagnostico(q, matriz);
      await q.como(U.consultor);
      const a = (await q.um("select public.unidade_adicionar($1, 'Londrina') id", [matriz])).id as string;
      const b = (await q.um("select public.unidade_adicionar($1, $2, '22333444000181') id", [matriz, `Curitiba ${String.fromCharCode(8212)} Centro`])).id as string;
      expect(await q.falha("select public.unidade_adicionar($1, ' ')", [matriz])).toMatch(/nome da unidade/);
      await q.sistema();
      expect(await q.sql("select i.unidade, i.unidade_de, i.parceiro_id, i.etapa, c.razao_social from public.indicacoes i join public.clientes c on c.id = i.cliente_id where i.id = any($1::uuid[]) order by i.unidade desc", [[a, b]])).toEqual([
        { unidade: "Londrina", unidade_de: matriz, parceiro_id: P.A, etapa: "em_contato", razao_social: "Rede Exemplo, Londrina" },
        { unidade: "Curitiba , Centro", unidade_de: matriz, parceiro_id: P.A, etapa: "em_contato", razao_social: "Rede Exemplo, Curitiba , Centro" },
      ]);
      await q.como(U.consultor);
      expect((await q.um("select public.acordo_do_lead($1) a", [a])).a.consultoria?.aceitou ?? null).toBeNull();
      await responder(q, a, "pesquisa", true);
      await concluirDiagnostico(q, a);
      expect(await vagas(q)).toMatchObject({ restam: 48 });
      await q.como(U.parceiroA);
      expect(await q.falha("select public.unidade_adicionar($1, 'Maringá')", [matriz])).toMatch(/Sem permissão/);
    }));

  it("unidade adicionada pelo cartão de outra unidade continua ligada à empresa principal", () =>
    transacao(async (q) => {
      const matriz = await indicar(q, "Rede Exemplo");
      await q.como(U.consultor);
      const a = (await q.um("select public.unidade_adicionar($1, 'Londrina') id", [matriz])).id;
      const b = (await q.um("select public.unidade_adicionar($1, 'Maringá') id", [a])).id;
      await q.sistema();
      expect(await q.um("select i.unidade_de, c.razao_social from public.indicacoes i join public.clientes c on c.id = i.cliente_id where i.id = $1", [b]))
        .toEqual({ unidade_de: matriz, razao_social: "Rede Exemplo, Maringá" });
    }));
});

describe("Acordo da consultoria e termo da pesquisa", () => {
  it("os textos são públicos, sem travessão, e dizem se a pesquisa já foi aprovada", () =>
    transacao(async (q) => {
      const textos = async () => { await q.como(null); return (await q.um("select public.acordo_textos() t")).t; };
      const t = await textos();
      expect(t.consultoria).toMatchObject({ versao: 1, titulo: "Acordo da consultoria" });
      expect(t.pesquisa).toMatchObject({ versao: 1, aprovada: false, parecer: null });
      expect(JSON.stringify(t)).not.toMatch(/[\u2013\u2014]|\{responsaveis\}/);
      expect(t.consultoria.texto).toContain("Quem indicou acompanha tudo");
      await q.sistema();
      await q.sql(`update public.configuracoes set valor = '{"pesquisador": "Ana Lima", "contatos": "ana@exemplo.com"}' where chave = 'pesquisa_dados'`);
      await comecar(q);
      const v = await textos();
      expect(v.pesquisa).toMatchObject({ aprovada: true, parecer: "CAAE 1234" });
      expect(v.pesquisa.texto).toContain("Pesquisador: Ana Lima. Contato: ana@exemplo.com.");
    }));

  it("pela página: o acordo vale para o pedido do consultor, e a pesquisa só é gravada quando a pessoa responde", () =>
    transacao(async (q) => {
      const a = await cadastrar(q, { aceite_pesquisa: false });
      const b = await cadastrar(q, { email: "b@loja.com.br", cnpj: "22333444000181", empresa: "Loja Exemplo" });
      const lead = async (id: string) => (await q.um("select id from public.indicacoes where cadastro_id = $1", [id])).id;
      const [la, lb] = [await lead(a.id), await lead(b.id)];
      await q.como(U.consultor);
      const ra = (await q.um("select public.acordo_do_lead($1) r", [la])).r;
      expect(ra.consultoria).toMatchObject({ aceitou: true, meio: "pagina", fase: "piloto", nome: "Rita Souza", por: null });
      expect(ra.pesquisa).toMatchObject({ aceitou: false, meio: "pagina" });
      expect(ra.concluido_em).toBeNull();
      const rb = (await q.um("select public.acordo_do_lead($1) r", [lb])).r;
      expect(rb.consultoria.aceitou).toBe(true);
      expect(rb.pesquisa?.aceitou ?? null).toBeNull();
      await q.como(U.parceiroA);
      expect(await q.falha("select public.acordo_do_lead($1)", [la])).toMatch(/Sem permissão/);
      expect(await q.sql("select 1 from public.acordos_respostas")).toEqual([]);
    }));

  it("quem aceitou na página e fez o diagnóstico sozinho não precisa aceitar de novo no portal", () =>
    transacao(async (q) => {
      const c = await cadastrar(q, { vendedores: "1", aceite_pesquisa: true });
      expect(c.caminho).toBe("solo");
      await q.sql("select public.formulario_cliente_salvar($1, $2, 10, $3::jsonb)", [c.id, c.chave, JSON.stringify({ matriz: matriz5x5() })]);
      const emp = (await q.um("select public.concluir_formulario_cliente($1, $2) r", [c.id, c.chave])).r.empresa_id;
      await pessoa(q, DONA, emp, true);
      await q.como(DONA);
      expect((await q.um("select public.acordo_do_cliente() a")).a).toMatchObject({ precisa: false, aceito_por: "Rita Souza", pesquisa: { aceitou: true } });
    }));

  it("no portal: só quem administra responde, a pesquisa é à parte e pode mudar", () =>
    transacao(async (q) => {
      await q.sistema();
      const emp = (await q.um("insert into public.parceiros (nome_fantasia, tipo_parceria, parceiro_origem_id) values ('Empresa do Alfa', 'cliente', $1) returning id", [P.A])).id;
      await pessoa(q, DONA, emp, true);
      await pessoa(q, COLEGA, emp, false);
      const responde = (c: boolean | null, p: boolean | null) => q.um("select public.acordo_responder($1, $2) a", [c, p]);
      await q.como(COLEGA);
      expect((await q.um("select public.acordo_do_cliente() a")).a).toMatchObject({ precisa: true, administra: false, quem_indicou: "Parceiro Alfa", pesquisa: null });
      expect(await q.falha("select public.acordo_responder(true, true)")).toMatch(/administrador/);
      await q.como(DONA);
      expect(await q.falha("select public.acordo_responder(false, true)")).toMatch(/preciso aceitar o acordo/);
      expect((await responde(true, false)).a).toMatchObject({ precisa: false, administra: true, aceito_por: "Lia Prado", pesquisa: { aceitou: false, fase: "piloto" } });
      // Repetir a resposta não grava outra; mudar a da pesquisa não mexe no acordo
      await responde(true, false);
      expect((await responde(null, true)).a).toMatchObject({ precisa: false, pesquisa: { aceitou: true } });
      await q.sistema();
      expect(await q.sql("select tipo, aceitou, meio, perfil_id from public.acordos_respostas where empresa_id = $1 order by created_at", [emp])).toEqual([
        { tipo: "consultoria", aceitou: true, meio: "portal", perfil_id: DONA }, { tipo: "pesquisa", aceitou: false, meio: "portal", perfil_id: DONA },
        { tipo: "pesquisa", aceitou: true, meio: "portal", perfil_id: DONA },
      ]);
      // Quem não é empresa atendida não tem acordo para responder
      await q.como(U.parceiroA);
      expect((await q.um("select public.acordo_do_cliente() a")).a).toBeNull();
      expect(await q.falha("select public.acordo_responder(true, true)")).toMatch(/empresa atendida/);
    }));

  it("na reunião: quem conduz registra o que a pessoa disse, com o nome dela", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Reunião Ltda");
      await q.como(U.consultor);
      const registra = (tipo: string, aceitou: boolean | null, nome: string) => ["select public.acordo_na_reuniao($1, $2, $3, $4) a", [id, tipo, aceitou, nome]] as [string, any[]];
      expect(await q.falha(...registra("consultoria", true, " "))).toMatch(/nome de quem respondeu/);
      expect(await q.falha(...registra("outro", true, "Marta"))).toMatch(/o que a pessoa respondeu/);
      expect(await q.falha(...registra("consultoria", null, "Marta"))).toMatch(/o que a pessoa respondeu/);
      const a = (await q.um(...registra("consultoria", true, "Marta Reis"))).a;
      expect(a.consultoria).toMatchObject({ aceitou: true, meio: "reuniao", nome: "Marta Reis", por: "Consultor Teste" });
      expect(a.pesquisa?.aceitou ?? null).toBeNull();
      await q.como(U.parceiroA);
      expect(await q.falha(...registra("consultoria", true, "Marta Reis"))).toMatch(/Sem permissão/);
    }));
});

describe("Diagnóstico concluído e plano colado", () => {
  it("concluir pede o acordo aceito e as 25 notas, leva para a coleta de dados e congela a matriz", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Matriz Ltda");
      await q.como(U.parceiroA);
      expect(await q.falha("select public.diagnostico_concluir($1)", [id])).toMatch(/Sem permissão/);
      await responder(q, id, "consultoria", false);
      expect(await q.falha("select public.diagnostico_concluir($1)", [id])).toMatch(/Falta o aceite/);
      await responder(q, id, "consultoria", true);
      expect(await q.falha("select public.diagnostico_concluir($1)", [id])).toMatch(/0 de 25/);
      await q.sql("insert into public.diagnosticos_lead (indicacao_id, matriz) values ($1, $2::jsonb)", [id, JSON.stringify({ "identidade.dados": 2, "identidade.pessoas": 4, "demanda.dados": 1 })]);
      expect(await q.falha("select public.diagnostico_concluir($1)", [id])).toMatch(/3 de 25/);
      await q.sql("update public.diagnosticos_lead set matriz = $2::jsonb where indicacao_id = $1", [id, JSON.stringify(matriz5x5())]);
      await q.sql("select public.diagnostico_concluir($1)", [id]);
      expect(await q.um("select etapa, data_reuniao = public.hoje() hoje from public.indicacoes where id = $1", [id])).toEqual({ etapa: "dados", hoje: true });
      expect(await q.um("select concluido_por, realizado_em = public.hoje() hoje from public.diagnosticos_lead where indicacao_id = $1", [id])).toEqual({ concluido_por: U.consultor, hoje: true });
      expect(await q.falha("update public.diagnosticos_lead set matriz = $2::jsonb where indicacao_id = $1", [id, JSON.stringify(matriz5x5(() => 5))])).toMatch(/não mudam mais/);
      // O resto do cartão continua aberto, e concluir de novo não faz nada
      await q.sql("update public.diagnosticos_lead set observacoes = 'Time de 4 pessoas' where indicacao_id = $1", [id]);
      expect((await q.um("select observacoes from public.diagnosticos_lead where indicacao_id = $1", [id])).observacoes).toBe("Time de 4 pessoas");
      await mudar(q, id, "etapa = 'plano'");
      await q.como(U.consultor);
      await q.sql("select public.diagnostico_concluir($1)", [id]);
      expect((await q.um("select etapa from public.indicacoes where id = $1", [id])).etapa).toBe("plano");
    }));

  it("o plano colado entra como rascunho, sem travessão, e só publica depois do diagnóstico", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Colado Ltda");
      await q.como(U.consultor);
      for (const ruim of [{}, { roteiro: [] }, { roteiro: "texto" }, []]) expect(await q.falha("select public.plano_colar($1, $2::jsonb)", [id, JSON.stringify(ruim)])).toMatch(/roteiro dos meses/);
      const primeiro = await colar(q, id);
      const plano = await colar(q, id, { ...PLANO, sumario_executivo: { tese: `Vender ${String.fromCharCode(8212)} com método` } });
      expect(await q.sql("select id, situacao, origem, feito_por from public.planos_empresa where indicacao_id = $1 order by situacao", [id])).toEqual([
        { id: primeiro, situacao: "arquivado", origem: "consultoria", feito_por: "consultor" }, { id: plano, situacao: "rascunho", origem: "consultoria", feito_por: "consultor" }]);
      expect((await q.um("select conteudo::text c from public.planos_empresa where id = $1", [plano])).c).not.toMatch(/[\u2013\u2014]/);
      expect(await q.falha("select public.publicar_plano($1)", [plano])).toMatch(/Conclua o diagnóstico/);
      await concluirDiagnostico(q, id);
      await q.como(U.consultor);
      const emp = (await q.um("select public.publicar_plano($1) e", [plano])).e;
      // 6 meses de acesso, guardados na empresa e não na conta de cada pessoa
      expect((await q.um("select consultoria_ate::text a from public.parceiros where id = $1", [emp])).a).toBe(await dia(q, "public.hoje() + interval '6 months'"));
      expect((await q.sql("select titulo from public.tarefas_empresa where plano_id = $1", [plano]))).toEqual([{ titulo: "Desenhar o funil" }]);
      await q.como(U.parceiroA);
      expect(await q.falha("select public.plano_colar($1, $2::jsonb)", [id, JSON.stringify(PLANO)])).toMatch(/Sem permissão/);
    }));

  it("o parceiro indica a própria empresa e recebe o plano, sem deixar de ser parceiro", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set cnpj = $2 where id = $1", [P.A, CNPJ]);
      const wise = (await q.um("select id from public.empresas_grupo where codigo = 'wise'")).id;
      await q.como(U.parceiroA);
      const id = (await q.um("select public.registrar_indicacao($1::jsonb) id", [JSON.stringify({ empresa_grupo_id: wise, cliente_razao_social: "Parceiro Alfa Ltda", cliente_cnpj: CNPJ })])).id;
      await concluirDiagnostico(q, id);
      const plano = await colar(q, id);
      expect((await q.um("select public.publicar_plano($1) e", [plano])).e).toBe(P.A);
      await q.como(U.parceiroA);
      expect(await q.sql("select id from public.planos_empresa")).toEqual([{ id: plano }]);
      expect((await q.um("select public.acesso_comunidade() a")).a).toMatchObject({ parceiro_programa: true, tem_plano: true });
    }));
});

describe("Fim da consultoria", () => {
  it("avisa quando está perto, mostra o resumo e, depois do fim, a conta fecha menos a tela de encerramento", () =>
    transacao(async (q) => {
      const { emp } = await naConsultoria(q);
      let c = await minha(q);
      expect(c).toMatchObject({ empresa: "Clínica Exemplo", encerrada: false, perto: false, parceira: false, resumo: null });
      expect(c.dias).toBeGreaterThan(180);
      await ate(q, emp, "public.hoje() + 30");
      expect(await minha(q)).toMatchObject({ dias: 30, perto: true, encerrada: false, resumo: { tarefas: { total: 1, feitas: 0 } } });
      // O último dia ainda vale
      await ate(q, emp, "public.hoje()");
      expect(await minha(q)).toMatchObject({ dias: 0, perto: true, encerrada: false });
      expect((await q.um("select public.parceiro_atual() p")).p).toBe(emp);
      await ate(q, emp, "public.hoje() - 1");
      c = await minha(q);
      expect(c).toMatchObject({ dias: -1, perto: false, encerrada: true, gerente: { nome: "Parcerias Teste" } });
      expect((await q.um("select public.parceiro_atual() p")).p).toBeNull();
      expect(await q.sql("select 1 from public.tarefas_empresa")).toEqual([]);
      // Quem virou parceiro continua no portal
      await q.sistema();
      await q.sql("update public.parceiros set data_assinatura = public.hoje() where id = $1", [emp]);
      expect(await minha(q)).toMatchObject({ encerrada: true, parceira: true });
      expect((await q.um("select public.parceiro_atual() p")).p).toBe(emp);
      // E quem não é empresa atendida não tem consultoria
      expect(await minha(q, U.parceiroA)).toBeNull();
    }));

  it("prorrogar reabre a conta; só a Wise, e nunca para trás", () =>
    transacao(async (q) => {
      const { emp } = await naConsultoria(q);
      await ate(q, emp, "public.hoje() - 5");
      await q.como(DONA);
      expect(await q.falha("select public.consultoria_prorrogar($1, public.hoje() + 90)", [emp])).toMatch(/Sem permissão/);
      await q.como(U.consultor);
      expect(await q.falha("select public.consultoria_prorrogar($1, public.hoje() - 1)", [emp])).toMatch(/hoje ou um dia depois/);
      expect(await q.falha("select public.consultoria_prorrogar($1, public.hoje() + 90)", [P.B])).toMatch(/não encontrada/);
      await q.sql("select public.consultoria_prorrogar($1, public.hoje() + 90)", [emp]);
      expect(await minha(q)).toMatchObject({ dias: 90, encerrada: false });
      expect((await q.um("select public.parceiro_atual() p")).p).toBe(emp);
    }));

  it("30 dias antes, uma tarefa só de fechamento para o gerente e o aviso para a empresa", () =>
    transacao(async (q) => {
      const { emp, lead } = await naConsultoria(q);
      const rodar = async () => { await q.sistema(); return (await q.um("select public.consultoria_rotina() n")).n; };
      expect(await rodar()).toBe(0);
      await ate(q, emp, "public.hoje() + 30");
      expect(await rodar()).toBe(1);
      expect(await rodar()).toBe(0);
      expect(await q.sql("select titulo, responsavel_id, indicacao_id, link from public.tarefas where tipo = 'continuidade'")).toEqual([
        { titulo: "Fazer a reunião de fechamento com Clínica Exemplo", responsavel_id: U.parcerias, indicacao_id: lead, link: `/app/hub/empresas/${emp}` }]);
      expect((await q.sql("select usuario_id from public.notificacoes where tipo = 'consultoria_fim'")).map((x: any) => x.usuario_id).sort()).toEqual([DONA, COLEGA].sort());
    }));

  it("a consultoria acompanhada vendida leva o acesso até o fim do contrato; o plano avulso não, e nada encurta", () =>
    transacao(async (q) => {
      const { emp, lead } = await naConsultoria(q);
      const fim = async () => { await q.sistema(); return (await q.um("select consultoria_ate::text a from public.parceiros where id = $1", [emp])).a; };
      const seisMeses = await fim();
      await mudar(q, lead, "produto = 'plano', etapa = 'fechada', valor_base = 5000, prazo_meses = 12");
      expect(await fim()).toBe(seisMeses);
      await mudar(q, lead, "produto = 'acompanhada'");
      expect(await fim()).toBe(await dia(q, "public.hoje() + interval '12 months'"));
      await mudar(q, lead, "prazo_meses = 2");
      expect(await fim()).toBe(await dia(q, "public.hoje() + interval '12 months'"));
    }));
});

describe("A empresa escolhe se aparece na Comunidade", () => {
  const minhaCom = async (q: Q, u: string) => { await q.como(u); return (await q.um("select public.minha_comunidade() c")).c; };
  const naVitrine = async (q: Q, id: string) => { await q.como(U.parceiroB); return (await q.sql("select parceiro_id from public.comunidade_parceiros()")).some((x: any) => x.parceiro_id === id); };

  it("a resposta é de quem administra, vale na hora e pode mudar", () =>
    transacao(async (q) => {
      expect(await minhaCom(q, U.parceiroA2)).toMatchObject({ aparece: true, respondido: false, administra: false, id: P.A });
      expect(await q.falha("select public.comunidade_escolher(false)")).toMatch(/administrador/);
      await q.como(U.parceiroA);
      expect(await q.falha("select public.comunidade_escolher(null)")).toMatch(/Escolha/);
      expect((await q.um("select public.comunidade_escolher(false) c")).c).toMatchObject({ aparece: false, respondido: true, administra: true });
      expect(await naVitrine(q, P.A)).toBe(false);
      expect((await q.um("select public.comunidade_parceiro($1) p", [P.A])).p).toBeNull();
      expect(await q.falha("select public.pedir_contato_comunidade($1)", [P.A])).toMatch(/não está mais na comunidade/);
      await q.sistema();
      expect((await q.sql("select usuario_id from public.notificacoes where tipo = 'comunidade' and mensagem like 'Parceiro Alfa%'")).map((x: any) => x.usuario_id)).toEqual([U.parcerias]);
      await q.como(U.parceiroA);
      await q.um("select public.comunidade_escolher(true)");
      expect(await naVitrine(q, P.A)).toBe(true);
    }));

  it("quem escolheu não aparecer também sai da página pública", () =>
    transacao(async (q) => {
      const nomes = async () => { await q.sistema(); return (await q.um("select public.resumo_comunidade() r")).r.empresas.map((e: any) => e.nome); };
      expect(await nomes()).toContain("Parceiro Alfa");
      await q.como(U.parceiroA);
      await q.um("select public.comunidade_escolher(false)");
      expect(await nomes()).not.toContain("Parceiro Alfa");
    }));

  it("resposta que chegou por conversa é registrada pela Gestão, com o nome de quem disse", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      expect(await q.falha("select public.comunidade_registrar_aceite($1, true, 'Bia')", [P.B])).toMatch(/Sem permissão/);
      await q.como(U.parcerias);
      expect(await q.falha("select public.comunidade_registrar_aceite($1, true, ' ')", [P.B])).toMatch(/nome de quem respondeu/);
      await q.sql("select public.comunidade_registrar_aceite($1, true, 'Bia Nunes')", [P.B]);
      expect(await minhaCom(q, U.parceiroB)).toMatchObject({ aparece: true, respondido: true });
    }));

  it("o interesse em uma empresa vira uma tarefa para o gerente responder no dia útil seguinte", () =>
    transacao(async (q) => {
      await q.como(U.parceiroB);
      const prot = (await q.um("select public.pedir_contato_comunidade($1, 'Queremos um ERP') p", [P.A])).p;
      await q.um("select public.pedir_contato_comunidade($1, 'De novo')", [P.A]);
      await q.sistema();
      const t = await q.sql("select titulo, descricao, prioridade, responsavel_id, parceiro_id, prazo::text, chave_regra from public.tarefas where tipo = 'interesse'");
      expect(t).toEqual([{ titulo: "Responder Parceiro Beta, que quer falar com Parceiro Alfa", descricao: expect.stringContaining("Mensagem: Queremos um ERP"), prioridade: "alta",
        responsavel_id: U.parcerias, parceiro_id: P.B, prazo: await dia(q, "public.dia_util_mais(public.hoje(), 1)"), chave_regra: `interesse:${prot}` }]);
      await q.sql("update public.parceiros set demonstracao = true where id = $1", [P.D]);
      await pessoa(q, DONA, P.D, true);
      await q.como(DONA);
      await q.um("select public.pedir_contato_comunidade($1)", [P.A]);
      await q.sistema();
      expect((await q.um("select count(*)::int n from public.tarefas where tipo = 'interesse'")).n).toBe(1);
    }));
});

describe("Diagnóstico que a empresa faz sozinha", () => {
  const PILARES = ["identidade", "demanda", "conversao", "expansao", "governanca"], ANGULOS = ["estrategia", "processo", "dados", "tecnologia", "pessoas"];
  it("cai em Plano de ação com as respostas prontas, sem usar vaga, e o plano pode ser publicado", () =>
    transacao(async (q) => {
      const c = await cadastrar(q, { faturamento_faixa: "ate_100k", vendedores: "1" });
      expect(c.caminho).toBe("solo");
      const matriz = Object.fromEntries(PILARES.flatMap((p) => ANGULOS.map((a) => [`matriz.${p}.${a}`, { v: p === "demanda" && a === "dados" ? 0 : 2 }])));
      await q.sql("select public.formulario_v2_salvar($1, $2, $3::jsonb, null, null, null)", [c.id, c.chave, JSON.stringify({ ...matriz, e4_canais: { v: ["loja", "telefone"], outro: "Feira" }, i4_igual: { v: "nao" }, x3: { v: 45 } })]);
      const f = (await q.um("select public.formulario_v2_concluir($1, $2) r", [c.id, c.chave])).r;
      const i = await q.um("select id, etapa, empresa_id from public.indicacoes where cadastro_id = $1", [c.id]);
      expect(i).toMatchObject({ etapa: "plano", empresa_id: f.empresa_id });
      const d = await q.um("select respostas, matriz, matriz_resultado, concluido_em from public.diagnosticos_lead where indicacao_id = $1", [i.id]);
      expect(d.respostas["1.4"]).toContain("Loja física; Telefone, Feira");
      expect(d.respostas["2.4"]).toContain("Não");
      expect(d.respostas["5.3"]).toContain("45");
      expect(Object.keys(d.matriz)).toHaveLength(24);
      expect(d.matriz_resultado).toMatchObject({ media: 2, nao_sei: 1 });
      expect(d.concluido_em).not.toBeNull();
      expect(await q.sql("select 1 from public._vagas() where indicacao_id = $1", [i.id])).toEqual([]);
      expect((await q.sql("select titulo from public.tarefas where indicacao_id = $1 and status not in ('feito', 'cancelada')", [i.id])).map((x) => x.titulo)).toEqual(["Montar e apresentar o plano de Padaria Exemplo"]);
      expect((await q.um("select count(*)::int n from public.notificacoes where titulo = 'Escreva o plano de Padaria Exemplo'")).n).toBeGreaterThan(0);
      expect(JSON.stringify(await q.sql("select mensagem from public.notificacoes"))).not.toContain("90 dias");
      await q.como(U.parcerias);
      const plano = (await q.um("select public.plano_colar($1, $2::jsonb) p", [i.id, JSON.stringify({ roteiro: [{ mes: 1, tema: "Registro", frentes: [] }] })])).p;
      await q.sistema();
      expect((await q.um("select public._publicar_plano($1, $2) e", [plano, U.parcerias])).e).toBe(f.empresa_id);
    }));

  it("a empresa do próprio parceiro entra pelo link dele, e pelo de outro não", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set cnpj = $2 where id = $1", [P.A, CNPJ]);
      const meu = (await q.um("select public.garantir_link_cliente($1) c", [P.A])).c;
      expect((await q.um("select public.cnpj_situacao($1, $2) s", [CNPJ, meu])).s).toEqual({ valido: true, cadastrada: false });
      expect((await q.um("select public.cnpj_situacao($1) s", [CNPJ])).s.cadastrada).toBe(true);
      expect((await cadastrar(q)).id).toBeTruthy();
    }));
});

describe("CNPJ que já tem cadastro", () => {
  it("a página fica sabendo antes de enviar, com quem falar, e nada além disso", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.perfis set telefone = '(44) 99123-4567' where id = $1", [U.parcerias]);
      await q.sql("update public.parceiros set cnpj = $2 where id = $1", [P.B, CNPJ]);
      const situacao = async (c: string | null) => { await q.sistema(); return (await q.um("select public.cnpj_situacao($1) s", [c])).s; };
      for (const ruim of [null, "", "123"]) expect(await situacao(ruim)).toEqual({ valido: false });
      expect(await situacao("22.333.444/0001-81")).toEqual({ valido: true, cadastrada: false });
      const s = await situacao("11.222.333/0001-81");
      expect(s).toEqual({ valido: true, cadastrada: true, gerente: "Parcerias", whatsapp: expect.stringMatching(/44991234567$/), mensagem: expect.stringContaining("Fale com Parcerias, gerente de parcerias") });
      expect(JSON.stringify(s)).not.toContain("Beta");
    }));

  it("cadastro com nome, e-mail ou telefone parecido entra, e o gerente recebe um aviso para conferir", () =>
    transacao(async (q) => {
      await cadastrar(q);
      const avisos = async () => (await q.um("select count(*)::int n from public.notificacoes where tipo = 'cadastro_parecido'")).n;
      const antes = await avisos();
      await cadastrar(q, { email: "nova@diferente.com.br", whatsapp: "(41) 3333-2222", cnpj: "22333444000181", empresa: "Totalmente Outra" });
      expect(await avisos()).toBe(antes);
      await cadastrar(q, { email: "rita2@padaria.com.br", whatsapp: "(44) 97777-0000", cnpj: "33444555000181", empresa: "Confeitaria Exemplo" });
      expect(await avisos()).toBe(antes + 1);
    }));
});

describe("Base de parceiros", () => {
  const base = async (q: Q, u = U.parcerias) => { await q.como(u); return (await q.um("select public.base_parceiros() b")).b; };
  const deles = async (q: Q) => Object.fromEntries((await base(q)).parceiros.map((x: any) => [x.id, x]));
  const conversas = async (q: Q) => { await q.sistema(); return q.sql("select parceiro_id, prazo::text, titulo, status, checklist, descricao from public.tarefas where tipo = 'contato_base' order by prazo, created_at"); };

  it("cada parceiro cai em um segmento, pela venda, pela indicação e pelo último contato", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set ultimo_contato = public.hoje() - 20 where id = $1", [P.D]);
      const { emp } = await naConsultoria(q);
      const l = await deles(q);
      expect(l[P.A]).toMatchObject({ segmento: "vendeu", termos: true });
      expect(l[P.C]).toMatchObject({ segmento: "pronto", dias: 0 });
      expect(l[P.D]).toMatchObject({ segmento: "parado", dias: 20, termos: false });
      expect(l[emp].segmento).toBe("consultoria_parada");
      await q.sistema();
      await q.sql("update public.parceiros set ultimo_contato = public.hoje() - 3 where id = any($1::uuid[])", [[P.D, emp]]);
      // C indicou uma vez, E indicou faz tempo
      await indicar(q, "Do Gama Ltda", null, P.C);
      const velha = await indicar(q, "Do Épsilon Ltda", null, P.E);
      await mudar(q, velha, "data = public.hoje() - 200");
      const d = await deles(q);
      expect([d[P.C].segmento, d[P.D].segmento, d[P.E].segmento, d[emp].segmento]).toEqual(["indicou", "conversa", "esfriou", "consultoria"]);
      await indicar(q, "Do Gama Dois Ltda", null, P.C);
      const b = await base(q);
      expect(b.parceiros.find((x: any) => x.id === P.C).segmento).toBe("frequente");
      expect(b.segmentos.reduce((s: number, x: any) => s + x.total, 0)).toBe(b.total);
      expect(b.total).toBe(b.parceiros.length);
      await q.como(U.parceiroA);
      expect(await q.falha("select public.base_parceiros()")).toMatch(/Sem permissão/);
    }));

  it("planejar marca uma conversa por parceiro, com limite por dia, só em dia útil e sem repetir", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      expect(await q.falha("select public.base_planejar(public.hoje(), 2)")).toMatch(/Sem permissão/);
      await q.como(U.parcerias);
      expect(await q.falha("select public.base_planejar(public.hoje() - 1, 2)")).toMatch(/hoje ou um dia depois/);
      expect(await q.falha("select public.base_planejar(public.hoje(), 0)")).toMatch(/1 a 30/);
      const total = (await base(q)).total;
      expect((await q.um("select public.base_planejar(public.hoje() + 1, 2) n")).n).toBe(total);
      expect((await q.um("select public.base_planejar(public.hoje() + 1, 2) n")).n).toBe(0);
      const c = await conversas(q);
      expect(new Set(c.map((x: any) => x.parceiro_id)).size).toBe(total);
      const porDia = c.reduce((a: any, x: any) => ({ ...a, [x.prazo]: (a[x.prazo] ?? 0) + 1 }), {});
      for (const [d, n] of Object.entries(porDia)) {
        expect(n).toBeLessThanOrEqual(2);
        expect((await q.um("select public.is_dia_util($1::date) u", [d])).u).toBe(true);
      }
      // Quem já vendeu vem antes; sem termos aceitos, a conversa pede o aceite e a página
      expect([P.A, P.B]).toContain(c[0].parceiro_id);
      expect(c.find((x: any) => x.parceiro_id === P.D).checklist.map((x: any) => x.texto)).toContain("Mandar o acesso e pedir o aceite dos termos no portal");
      expect((await base(q)).sem_data).toBe(0);
    }));

  it("planejar só um segmento deixa os outros como estão", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      expect((await q.um("select public.base_planejar(public.hoje(), 5, array['pronto']) n")).n).toBe(2);
      expect((await conversas(q)).map((x: any) => x.parceiro_id).sort()).toEqual([P.C, P.E].sort());
    }));

  it("a rotina só começa depois do primeiro plano e marca quem passou da cadência", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set ultimo_contato = public.hoje() - 60 where id = $1", [P.C]);
      expect((await q.um("select public.base_rotina() n")).n).toBe(0);
      await q.como(U.parcerias);
      await q.um("select public.base_planejar(public.hoje(), 5, array['vendeu'])");
      await q.sistema();
      expect((await q.um("select public.base_rotina() n")).n).toBe(1);
      expect((await conversas(q)).filter((x: any) => x.parceiro_id === P.C)).toHaveLength(1);
      expect((await q.um("select public.base_rotina() n")).n).toBe(0);
    }));

  it("conversa feita vale como último contato e fecha os passos vencidos; a fechada pelo sistema não", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set ultimo_contato = public.hoje() - 60 where id = any($1::uuid[])", [[P.C, P.E]]);
      await q.sql("insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id) select x, 'Mandar o contrato', public.hoje() - 2, $2 from unnest($1::uuid[]) x", [[P.C, P.E], U.parcerias]);
      await q.sql("insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id) values ($1, 'Visita', public.hoje() + 9, $2)", [P.D, U.parcerias]);
      await q.como(U.parcerias);
      await q.um("select public.base_planejar(public.hoje(), 30)");
      const c = await conversas(q);
      const lista = (id: string) => c.find((x: any) => x.parceiro_id === id).checklist.map((x: any) => x.texto);
      expect(lista(P.C)).toContain("Pendente de antes: Mandar o contrato");
      expect(lista(P.D).join()).not.toContain("Visita");
      await q.como(U.parcerias);
      await q.sql("update public.tarefas set status = 'feito' where tipo = 'contato_base' and parceiro_id = any($1::uuid[])", [[P.C, P.D]]);
      await q.sistema();
      await q.sql("update public.tarefas set status = 'feito', resolvida_pela_regra = true where tipo = 'contato_base' and parceiro_id = $1", [P.E]);
      const l = await deles(q);
      expect([l[P.C].dias, l[P.E].dias]).toEqual([0, 60]);
      await q.sistema();
      expect((await q.sql("select estado from public.proximos_passos where parceiro_id = $1 and descricao = 'Mandar o contrato'", [P.C]))).toEqual([{ estado: "feito" }]);
      expect((await q.um("select estado from public.proximos_passos where parceiro_id = $1 and descricao = 'Visita'", [P.D])).estado).toBe("aberto");
      expect((await q.sql("select estado from public.proximos_passos where parceiro_id = $1 and descricao = 'Mandar o contrato'", [P.E]))[0].estado).not.toBe("feito");
    }));
});
