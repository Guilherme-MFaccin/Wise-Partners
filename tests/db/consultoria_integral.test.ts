// Migração 115 (31/12/2026): consultoria integral. Carteira de cada consultor, método interno, plano, reuniões, tarefas, números e a área do cliente.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const METODO = `
  insert into public.metodo_pilares (n, nome, para_o_cliente) values (1, 'Pilar um', 'Direção'), (2, 'Pilar dois', 'Time');
  insert into public.metodo_passos (n, titulo, pilar, objetivo, para_o_cliente) values (1, 'Passo um', 1, 'Saber onde está', 'Entender a empresa'), (2, 'Passo dois', 2, 'Ter meta', 'Definir a meta');
  insert into public.metodo_aulas (codigo, fase, ordem, fase_nome, titulo, vimeo_id, segundos, resumo) values ('T1-01', 1, 1, 'Fase', 'Aula interna secreta', '1', 60, 'Resumo'), ('T1-02', 1, 2, 'Fase', 'Outra', '2', 60, 'Resumo');
  insert into public.metodo_passo_aulas values (1, 'T1-01', 0);
  insert into public.metodo_tarefas (passo, ordem, encontro, titulo, quem, momento, para_o_cliente, aulas) values
    (1, 1, 1, 'Separar os dados', 'cliente', 'antes', 'Mande os relatórios', '{T1-01}'), (1, 2, 1, 'Entrevistar o gestor', 'juntos', 'reuniao', null, '{T1-01}'),
    (1, 3, 1, 'Dar as notas', 'consultor', 'depois', null, '{T1-01}'), (1, 4, 2, 'Devolver o diagnóstico', 'juntos', 'reuniao', null, '{}');`;

// Consultor marcado, método de teste e um cliente na carteira
async function comCarteira(q: Q) {
  await q.sistema();
  await q.sql("update public.perfis set atende_consultoria = true where id in ($1, $2)", [U.consultor, U.consultor2]);
  await q.sql(METODO);
  await q.como(U.consultor);
  return (await q.um(`select public.carteira_criar('{"empresa": "Cliente de teste", "cadencia": "semanal", "contexto": "Vende por indicação \u2014 sem CRM"}') id`)).id as string;
}
const projeto = async (q: Q, id: string) => (await q.um("select public.carteira_projeto($1) j", [id])).j;

describe("Consultoria integral: quem vê", () => {
  it("cada consultor vê a própria carteira; a Diretoria vê todas; ninguém mais entra", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      expect((await q.um("select public.carteira_lista() j")).j.integral).toHaveLength(1);
      await q.como(U.consultor2);
      expect((await q.um("select public.carteira_lista() j")).j.integral).toHaveLength(0);
      expect(await projeto(q, id)).toBeNull();
      expect(await q.sql("select id from public.carteira_projetos")).toHaveLength(0);
      await q.falha("select public.carteira_marcar($1, '{\"quando\": \"2027-01-11T09:00\"}')", [id]);
      await q.falha("insert into public.carteira_tarefas (projeto_id, quem, titulo) values ($1, 'consultor', 'Invasão')", [id]);
      await q.como(U.diretor);
      expect((await q.um("select public.carteira_lista() j")).j.integral).toHaveLength(1);
      expect((await projeto(q, id)).empresa).toBe("Cliente de teste");
      for (const u of [U.financeiro, U.comercial, U.parcerias, U.parceiroA]) {
        await q.como(u);
        await q.falha("select public.carteira_lista()");
        await q.falha("select public.metodo_indice()");
        expect(await projeto(q, id)).toBeNull();
        expect(await q.sql("select * from public.metodo_aulas")).toHaveLength(0);
        expect(await q.sql("select * from public.carteira_projetos")).toHaveLength(0);
      }
      await q.como(null);
      await q.falha("select public.carteira_lista()");
      await q.falha("select * from public.metodo_aulas");
    }));

  it("só quem administra marca um consultor; parceiro nunca é consultor", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      expect(await q.falha("update public.perfis set atende_consultoria = true where id = $1 returning id", [U.consultor])).toBeTruthy();
      await q.sistema();
      await q.sql("update public.perfis set atende_consultoria = true where id = $1", [U.parceiroA]);
      expect((await q.um("select atende_consultoria a from public.perfis where id = $1", [U.parceiroA])).a).toBe(false);
    }));

  it("passar o cliente: quem cuida ou a Diretoria, e fica escrito", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      await q.falha("update public.carteira_projetos set consultor_id = $1 where id = $2", [U.consultor2, id]);
      await q.sql("select public.carteira_passar($1, $2, array[$3]::uuid[])", [id, U.consultor2, U.consultor]);
      expect((await projeto(q, id)).registros[0].texto).toContain("Cliente passou de");
      // De apoio, segue vendo, mas não passa adiante
      await q.falha("select public.carteira_passar($1, $2)", [id, U.consultor]);
      await q.como(U.diretor);
      await q.falha("select public.carteira_passar($1, $2)", [id, U.financeiro]);
      await q.sql("select public.carteira_passar($1, $2, '{}')", [id, U.consultor]);
      expect((await q.um("select public.carteira_consultores() j")).j.find((x: any) => x.id === U.consultor).ativos).toBe(1);
    }));
});

describe("Consultoria integral: o plano e as reuniões", () => {
  it("passo em andamento cria as tarefas do método, uma reunião para cada encontro, com prazos", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      expect((await projeto(q, id)).contexto).toBe("Vende por indicação, sem CRM");
      // Terça, 12/01, e na semana seguinte
      await q.sql(`select public.carteira_marcar($1, '{"quando": "2027-01-12T09:00", "vezes": 2}')`, [id]);
      await q.sql(`select public.carteira_passo($1, '{"n": 1, "situacao": "agora"}')`, [id]);
      let j = await projeto(q, id);
      expect(j.reunioes).toHaveLength(2);
      const t = (n: string) => j.tarefas_lista.find((x: any) => x.titulo === n);
      expect(t("Separar os dados").prazo).toBe("2027-01-11");
      expect(t("Entrevistar o gestor").prazo).toBe("2027-01-12");
      expect(t("Dar as notas").prazo).toBe("2027-01-18");
      expect(t("Devolver o diagnóstico").prazo).toBe("2027-01-19");
      expect(j.reunioes[0].pauta).toEqual(["Entrevistar o gestor"]);
      // De novo não repete
      await q.sql(`select public.carteira_passo($1, '{"n": 1, "situacao": "agora"}')`, [id]);
      // A reunião mudou de dia: o que ela puxa muda junto, menos o prazo mudado à mão
      await q.sql("update public.carteira_tarefas set prazo = '2027-01-08' where id = $1", [t("Separar os dados").id]);
      await q.sql("update public.carteira_reunioes set quando = '2027-01-14T09:00-03' where id = $1", [j.reunioes[0].id]);
      j = await projeto(q, id);
      expect(j.tarefas_lista).toHaveLength(4);
      expect(t("Separar os dados").prazo).toBe("2027-01-08");
      expect(t("Entrevistar o gestor").prazo).toBe("2027-01-14");
    }));

  it("sem reunião marcada, a tarefa espera; marcada, entra; o que não deu tempo vai para a próxima", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      await q.sql(`select public.carteira_passo($1, '{"n": 1, "situacao": "agora"}')`, [id]);
      let j = await projeto(q, id);
      expect(j.tarefas_lista.every((x: any) => x.prazo === null)).toBe(true);
      const r = (await q.um(`select public.carteira_marcar($1, '{"quando": "2027-01-12T09:00"}') id`, [id])).id;
      j = await projeto(q, id);
      const t = j.tarefas_lista.find((x: any) => x.titulo === "Entrevistar o gestor");
      expect(t.reuniao_id).toBe(r);
      await q.sql(`select public.carteira_marcar($1, '{"quando": "2027-01-19T09:00"}')`, [id]);
      await q.sql(`select public.carteira_concluir_reuniao($1, $2)`, [r, JSON.stringify({ resumo: "Vimos os números \u2014 falta o CRM", decisoes: ["Usar o CRM atual"], ficaram: [t.id],
        tarefas: [{ titulo: "Mandar a lista de vendedores", quem: "cliente", prazo: "2027-01-15" }, { titulo: "Escrever a regra", quem: "consultor" }] })]);
      j = await projeto(q, id);
      const depois = (n: string) => j.tarefas_lista.find((x: any) => x.titulo === n);
      expect(j.reunioes[0]).toMatchObject({ situacao: "realizada", resumo: "Vimos os números, falta o CRM" });
      expect(depois("Entrevistar o gestor").status).toBe("a_fazer");
      expect(depois("Mandar a lista de vendedores")).toMatchObject({ quem: "cliente", prazo: "2027-01-15" });
      expect(depois("Escrever a regra").prazo).toBe("2027-01-18");
      expect(j.registros.filter((x: any) => x.tipo === "decisao")).toHaveLength(1);
      expect(j.motivos).toContain("Falta mandar o resumo da reunião");
      const hoje = (await q.um("select public.carteira_hoje() j")).j;
      expect(hoje.fazer.map((x: any) => x.tipo)).toEqual(expect.arrayContaining(["diagnostico"]));
    }));

  it("o plano colado do Claude vira diagnóstico, passos, tarefas e números, sem travessão e sem repetir", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      const plano = { diagnostico: { resumo: "Vende bem \u2014 mede pouco", decisoes: ["Registrar tudo"], faltam: ["Vendas de 2025"], pilares: { "1": { nota: 1, sintoma: "Sem meta", evidencia: "Conversa de abertura" }, "2": { nota: 9 }, "77": { nota: 2 } } },
        passos: [{ n: 1, situacao: "agora", por_que: "Sem números não há plano", tarefas: [{ titulo: "Tarefa só deste cliente", quem: "cliente", prazo: "2027-01-20", aulas: ["T1-01", "NAO-EXISTE"] }] }, { n: 2 }, { titulo: "Passo próprio do cliente" }],
        numeros: [{ nome: "Faturamento", unidade: "R$", base: 100, meta: 150, principal: true }] };
      const r = (await q.um("select public.carteira_plano_colar($1, $2) j", [id, JSON.stringify(plano)])).j;
      expect(r).toEqual({ passos: 3, tarefas: 5, numeros: 1, pilares: 1 });
      const j = await projeto(q, id);
      expect(j.diagnosticos[0].resumo).toBe("Vende bem, mede pouco");
      expect(j.tarefas_lista.find((x: any) => x.titulo === "Tarefa só deste cliente").aulas).toEqual(["T1-01"]);
      expect(j.passo.titulo).toBe("Passo um");
      expect((await q.um("select public.carteira_plano_colar($1, $2) j", [id, JSON.stringify(plano)])).j).toMatchObject({ tarefas: 0, numeros: 0 });
      await q.falha("select public.carteira_plano_colar($1, '{\"outra\": 1}')", [id]);
    }));

  it("o número calcula quanto andou entre o começo e a meta", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      const n = (await q.um("insert into public.carteira_numeros (projeto_id, nome, base, meta, principal) values ($1, 'Vendas', 100, 200, true) returning id", [id])).id;
      await q.sql("insert into public.carteira_medicoes (numero_id, mes, valor) values ($1, '2026-11-01', 100), ($1, '2026-12-01', 150)", [n]);
      expect((await projeto(q, id)).numero).toMatchObject({ atual: 150, pct: 50, variacao: 50 });
      await q.como(U.consultor2);
      await q.falha("insert into public.carteira_medicoes (numero_id, mes, valor) values ($1, '2026-10-01', 1)", [n]);
    }));

  it("o recado da Diretoria só a Diretoria escreve, e o cliente nunca vê", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      await q.falha("insert into public.carteira_registros (projeto_id, tipo, texto) values ($1, 'diretoria', 'Falso')", [id]);
      await q.como(U.diretor);
      const g = await q.um("insert into public.carteira_registros (projeto_id, tipo, texto, cliente_ve) values ($1, 'diretoria', 'Rever o prazo', true) returning id, cliente_ve", [id]);
      expect(g.cliente_ve).toBe(false);
      await q.como(U.consultor);
      await q.falha("update public.carteira_registros set texto = 'Outro' where id = $1", [g.id]);
      await q.sql("update public.carteira_registros set resolvido_em = current_date where id = $1", [g.id]);
      expect((await projeto(q, id)).registros.find((x: any) => x.id === g.id).resolvido_em).toBeTruthy();
    }));
});

describe("Consultoria integral: a área do cliente", () => {
  it("vê o que é dele, sem o método, e só muda a própria tarefa", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      await q.como(U.parceiroA);
      expect((await q.um("select public.minha_consultoria_integral() j")).j).toBeNull();
      await q.como(U.consultor);
      await q.sql("select public.carteira_abrir_area($1, $2)", [id, P.A]);
      const r = (await q.um(`select public.carteira_marcar($1, '{"quando": "2027-01-12T09:00"}') id`, [id])).id;
      await q.sql(`select public.carteira_passo($1, '{"n": 1, "situacao": "agora"}')`, [id]);
      await q.sql("update public.carteira_reunioes set anotacoes = 'Anotação interna' where id = $1", [r]);
      await q.sql("insert into public.carteira_diagnosticos (projeto_id, notas, resumo) values ($1, '{\"1\": {\"nota\": 1, \"causa\": \"Causa interna\"}}', 'Resumo')", [id]);
      await q.como(U.parceiroA);
      let j = (await q.um("select public.minha_consultoria_integral() j")).j;
      expect(j.plano).toBeNull();
      expect(j.diagnostico).toBeNull();
      expect(j.tarefas.map((x: any) => x.titulo)).toEqual(["Separar os dados"]);
      expect(JSON.stringify(j)).not.toMatch(/interna|T1-01|Dar as notas/);
      await q.sql("select public.minha_tarefa_da_consultoria($1, 'feito', 'Enviei por e-mail')", [j.tarefas[0].id]);
      await q.falha("select public.carteira_projeto_x()");
      expect(await q.sql("select * from public.carteira_tarefas")).toHaveLength(0);
      await q.como(U.consultor);
      const interno = await projeto(q, id);
      expect(interno.tarefas_lista.find((x: any) => x.titulo === "Separar os dados")).toMatchObject({ status: "feito", recado_cliente: "Enviei por e-mail" });
      await q.sql("select public.carteira_publicar($1)", [id]);
      const minha = interno.tarefas_lista.find((x: any) => x.titulo === "Dar as notas").id;
      await q.como(U.parceiroA);
      j = (await q.um("select public.minha_consultoria_integral() j")).j;
      expect(j.plano.map((x: any) => x.titulo)).toEqual(["Entender a empresa"]);
      expect(j.diagnostico.pilares[0]).toMatchObject({ nome: "Direção", nota: 1 });
      expect(JSON.stringify(j)).not.toMatch(/Causa interna|Passo um/);
      await q.falha("select public.minha_tarefa_da_consultoria($1, 'feito')", [minha]);
      await q.como(U.parceiroB);
      expect((await q.um("select public.minha_consultoria_integral() j")).j).toBeNull();
      await q.falha("select public.minha_tarefa_da_consultoria($1, 'feito')", [j.tarefas[0].id]);
    }));

  it("o estudo é de cada um; a Diretoria acompanha", () =>
    transacao(async (q) => {
      await comCarteira(q);
      await q.sql(`select public.metodo_estudar('T1-01', '{"segundos": 30}')`);
      await q.sql(`select public.metodo_estudar('T1-01', '{"visto": true}')`);
      const a = (await q.um("select public.metodo_aula('T1-01') j")).j;
      expect(a).toMatchObject({ parou: 30, visto: true, proxima: "T1-02" });
      expect((await q.um("select public.metodo_passo(1) j")).j.tarefas).toHaveLength(4);
      await q.como(U.consultor2);
      expect(await q.sql("select * from public.metodo_estudo")).toHaveLength(0);
      await q.como(U.diretor);
      expect((await q.um("select public.carteira_consultores() j")).j.find((x: any) => x.id === U.consultor).aulas_vistas).toBe(1);
    }));
});

describe("Consultoria integral: tipos, adiamento, ajuda e medição", () => {
  it("o projeto de CRM não cobra diagnóstico; o contrato perto do fim aparece", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      expect((await projeto(q, id)).motivos.join()).toMatch(/diagnóstico/i);
      await q.sql("update public.carteira_projetos set tipo = 'crm', fim_previsto = public.hoje() + 20 where id = $1", [id]);
      const p = await projeto(q, id);
      expect(p.tipo).toBe("crm");
      expect(p.motivos.join()).not.toMatch(/diagnóstico/i);
      expect(p.motivos.join()).toMatch(/Contrato até/);
    }));

  it("adiar conta, e antecipar não", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      const t = (await q.um("insert into public.carteira_tarefas (projeto_id, quem, titulo, prazo) values ($1, 'consultor', 'Rever', public.hoje()) returning id", [id])).id;
      for (const n of [3, 6, 1]) await q.sql("update public.carteira_tarefas set prazo = public.hoje() + $2::int where id = $1", [t, n]);
      expect((await q.um("select adiada from public.carteira_tarefas where id = $1", [t])).adiada).toBe(2);
    }));

  it("o pedido de ajuda chega à Diretoria e some quando resolvido", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      await q.sql("insert into public.carteira_registros (projeto_id, tipo, texto) values ($1, 'ajuda', 'O cliente parou de responder')", [id]);
      const pedidos = async () => (await q.um("select public.carteira_consultores() j")).j.find((c: { id: string }) => c.id === U.consultor).ajuda ?? [];
      await q.como(U.diretor);
      expect(await pedidos()).toHaveLength(1);
      expect((await projeto(q, id)).motivos.join()).toMatch(/ajuda/);
      await q.sql("update public.carteira_registros set resolvido_em = now() where projeto_id = $1", [id]);
      expect(await pedidos()).toHaveLength(0);
    }));

  it("medir: um valor por mês, nunca do futuro, e só quem alcança o cliente", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      const n = (await q.um("insert into public.carteira_numeros (projeto_id, nome, unidade, base, meta) values ($1, 'Vendas', 'R$', 100, 200) returning id", [id])).id;
      for (const v of [110, 150]) await q.sql("select public.carteira_medir($1, public.hoje(), $2)", [n, v]);
      expect((await projeto(q, id)).numeros[0]).toMatchObject({ atual: 150, pct: 50 });
      await q.falha("select public.carteira_medir($1, (public.hoje() + interval '2 months')::date, 1)", [n]);
      await q.como(U.consultor2);
      await q.falha("select public.carteira_medir($1, public.hoje(), 1)", [n]);
    }));

  it("a conta que não é a principal faz as tarefas, mas não lê diagnóstico, reuniões nem números", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      await q.sql("select public.carteira_abrir_area($1, $2)", [id, P.A]);
      await q.sql("select public.carteira_plano_colar($1, $2)", [id, JSON.stringify({ diagnostico: { resumo: "Só do dono", pilares: { 1: { nota: 1 } } }, passos: [{ n: 1, situacao: "agora" }], numeros: [{ nome: "Vendas", unidade: "R$", base: 1, meta: 2 }] })]);
      await q.sql("select public.carteira_publicar($1, true)", [id]);
      const minha = async () => (await q.um("select public.minha_consultoria_integral() j")).j;
      await q.sistema();
      await q.sql("update public.perfis set is_responsavel_parceiro = true where id = $1", [U.parceiroA]);
      await q.como(U.parceiroA);
      expect((await q.um("select public.tem_consultoria_integral() t")).t).toBe(true);
      expect(await minha()).toMatchObject({ administra: true, diagnostico: { resumo: "Só do dono" } });
      await q.sistema();
      await q.sql("update public.perfis set is_responsavel_parceiro = false where id = $1", [U.parceiroA]);
      await q.como(U.parceiroA);
      const m = await minha();
      expect(m.administra).toBe(false);
      expect(m.diagnostico).toBeNull();
      expect(m.numeros).toHaveLength(0);
      expect(m.tarefas.length).toBeGreaterThan(0);
      await q.como(U.parceiroB);
      expect((await q.um("select public.tem_consultoria_integral() t")).t).toBe(false);
    }));

  it("a lista de contas mostra quem é consultor", () =>
    transacao(async (q) => {
      await comCarteira(q);
      await q.como(U.parcerias);
      expect((await q.um("select consultoria c from public.contas_do_portal() where perfil_id = $1", [U.consultor])).c).toBe(true);
    }));

  // Migração 116: o assunto da próxima reunião, a aula do Wise Hub que prepara e o pedido do cliente
  const HUB = async (q: Q) => {
    await q.sistema();
    const aula = async (slug: string, titulo: string, video: string | null, publicado = true) => (await q.um("insert into public.formacao_conteudos (slug, titulo, tipo, minutos, video_url, publicado) values ($1, $2, 'aula', 30, $3, $4) returning id", [slug, titulo, video, publicado])).id as string;
    const a = { rascunho: await aula("rascunho-t", "Ainda não publicada", "https://youtu.be/aaaaaaaaaaa", false), metodo: await aula("do-metodo-t", "Aula que é do método", "https://vimeo.com/1"), boa: await aula("boa-t", "Aula aberta", "https://vimeo.com/11"), outra: await aula("outra-t", "Outra aberta", "https://youtu.be/bbbbbbbbbbb"), texto: await aula("texto-t", "Sem vídeo", null) };
    await q.sql("insert into public.metodo_passo_previas (passo, conteudo_id, ordem) values (1, $1, 0), (1, $2, 1), (1, $3, 2), (1, $4, 3)", [a.rascunho, a.metodo, a.texto, a.boa]);
    return a;
  };
  it("a próxima reunião mostra ao cliente o assunto e uma aula publicada do Wise Hub, nunca uma do método", () =>
    transacao(async (q) => {
      const id = await comCarteira(q), aulas = await HUB(q);
      await q.como(U.consultor);
      await q.sql("select public.carteira_abrir_area($1, $2)", [id, P.A]);
      const r = (await q.um(`select public.carteira_marcar($1, jsonb_build_object('quando', to_char(now() + interval '7 days', 'YYYY-MM-DD"T"HH24:MI'))) id`, [id])).id;
      const r2 = (await q.um(`select public.carteira_marcar($1, jsonb_build_object('quando', to_char(now() + interval '21 days', 'YYYY-MM-DD"T"HH24:MI'))) id`, [id])).id;
      await q.sql(`select public.carteira_passo($1, '{"n": 1, "situacao": "agora"}')`, [id]);
      let v = (await q.um("select public.carteira_previa($1) j", [r])).j;
      expect(v).toMatchObject({ escolha: "etapa", assuntos: ["Entender a empresa"], previa: { id: aulas.boa } });
      const opcoes = v.opcoes.map((o: any) => o.id);
      expect(opcoes).toEqual(expect.arrayContaining([aulas.boa, aulas.outra]));
      for (const x of [aulas.rascunho, aulas.metodo, aulas.texto]) expect(opcoes).not.toContain(x);
      await q.como(U.parceiroA);
      const j = (await q.um("select public.minha_consultoria_integral() j")).j;
      expect(j.proxima).toMatchObject({ id: r, assuntos: ["Entender a empresa"], previa: { slug: "boa-t" }, levar: 1 });
      expect(j.depois.map((x: any) => x.id)).toEqual([r2]);
      expect(j.depois[0].assuntos).toEqual([]);
      expect(await q.sql("select * from public.metodo_passo_previas")).toHaveLength(0);
      await q.falha("select public.carteira_previa($1)", [r]);
      await q.falha("select public._previa_do_passo(1)");
      // O consultor troca a aula, ou não manda nenhuma. Uma aula do método, mesmo escolhida, nunca chega ao cliente
      const aula = async (campos: string, p: unknown[]) => {
        await q.como(U.consultor);
        await q.sql(`update public.carteira_reunioes set ${campos} where id = $1`, [r, ...p]);
        await q.como(U.parceiroA);
        return (await q.um("select public.minha_consultoria_integral() j")).j.proxima.previa?.slug ?? null;
      };
      expect(await aula("previa_id = $2", [aulas.outra])).toBe("outra-t");
      expect(await aula("previa_id = $2", [aulas.metodo])).toBe("boa-t");
      expect(await aula("previa_id = null, sem_previa = true", [])).toBeNull();
      await q.como(U.consultor2);
      await q.falha("select public.carteira_previa($1)", [r]);
      // Publicado o plano, cada etapa leva a própria aula
      await q.como(U.consultor);
      await q.sql("select public.carteira_publicar($1)", [id]);
      await q.como(U.parceiroA);
      expect((await q.um("select public.minha_consultoria_integral() j")).j.plano[0].previa.slug).toBe("boa-t");
    }));

  it("o cliente pede um assunto, o consultor vê no dia dele, e só quem pediu ou a conta principal apaga", () =>
    transacao(async (q) => {
      const id = await comCarteira(q);
      await q.sql("select public.carteira_abrir_area($1, $2)", [id, P.A]);
      const r = (await q.um(`select public.carteira_marcar($1, jsonb_build_object('quando', to_char(now() + interval '7 days', 'YYYY-MM-DD"T"HH24:MI'))) id`, [id])).id;
      await q.como(U.parceiroB);
      await q.falha("select public.meu_assunto_da_consultoria('Quero falar de preço')");
      await q.como(U.parceiroA);
      await q.falha("select public.meu_assunto_da_consultoria('  ')");
      const g = (await q.um("select public.meu_assunto_da_consultoria('Preço \u2014 e desconto') id")).id;
      const meus = (await q.um("select public.minha_consultoria_integral() j")).j.pedidos;
      expect(meus).toHaveLength(1);
      expect(meus[0]).toMatchObject({ id: g, meu: true });
      expect(meus[0].texto).not.toMatch(/[\u2013\u2014]/);
      await q.como(U.consultor);
      const fila = (await q.um("select public.carteira_hoje() j")).j.fazer.find((x: any) => x.tipo === "pedido");
      expect(fila).toMatchObject({ projeto: id, alvo: r });
      expect((await projeto(q, id)).registros.find((x: any) => x.id === g).tipo).toBe("pedido");
      await q.sql("update public.carteira_registros set resolvido_em = current_date where id = $1", [g]);
      expect((await q.um("select public.carteira_hoje() j")).j.fazer.some((x: any) => x.tipo === "pedido")).toBe(false);
      await q.como(U.parceiroA);
      await q.falha("select public.meu_assunto_apagar($1)", [g]);
      const outro = (await q.um("select public.meu_assunto_da_consultoria('Treinar o vendedor novo') id")).id;
      await q.como(U.parceiroB);
      await q.falha("select public.meu_assunto_apagar($1)", [outro]);
      await q.como(U.parceiroA);
      await q.sql("select public.meu_assunto_apagar($1)", [outro]);
      expect((await q.um("select public.minha_consultoria_integral() j")).j.pedidos).toHaveLength(0);
    }));
});
