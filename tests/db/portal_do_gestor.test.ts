// Migração 106 (01/2027): portal do gestor. Funil de cadastros, apagar o que foi engano, texto para o Claude, contas em uma lista e regras das tarefas.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

async function cadastro(q: Q, empresa: string, interesses: string[] = []) {
  await q.sistema();
  return (await q.um(`insert into public.cadastros_landing (nome, email, whatsapp, empresa, cnpj, interesses, privacidade_versao, status)
    values ('Rita', $2, '44999990000', $1, '11222333000181', $3, 'v1', 'fila') returning id`, [empresa, `${empresa.replace(/\W/g, "")}@x.com`, interesses])).id as string;
}
const funil = async (q: Q, u = U.parcerias) => { await q.como(u); return q.sql("select * from public.funil_entrada()"); };

describe("Funil de cadastros", () => {
  it("mostra o cadastro novo e a empresa com termos; só a Gestão vê", () =>
    transacao(async (q) => {
      const id = await cadastro(q, "Nova Empresa", ["ser_parceiro"]);
      const linhas = await funil(q);
      expect(linhas.find((l) => l.id === id)).toMatchObject({ tipo: "cadastro", nome: "Nova Empresa", modelo: "parceiro", pode_apagar: true });
      expect(linhas.find((l) => l.id === P.D)?.tipo).toBe("empresa");
      expect(await funil(q, U.parceiroA)).toEqual([]);
      await q.como(null);
      expect(await q.falha("select * from public.funil_entrada()")).toMatch(/permission/i);
    }));

  it("o cadastro sem interesse sai das colunas e continua guardado", () =>
    transacao(async (q) => {
      const id = await cadastro(q, "Sem Interesse Ltda");
      await q.sql("update public.cadastros_landing set status = 'descartado' where id = $1", [id]);
      expect((await funil(q)).find((l) => l.id === id)?.situacao).toBe("saiu");
    }));
});

// Migração 110: não existe cadastro só para a Comunidade. A página abre com os termos aceitos
describe("Funil sem o modelo Comunidade", () => {
  it("quem só quer comprar entra no quadro de Parceiros, e a aprovação cria a parceira que ainda vai aceitar os termos", () =>
    transacao(async (q) => {
      const id = await cadastro(q, "Quer Comprar", ["comprar"]);
      const linhas = await funil(q);
      expect(linhas.find((l) => l.id === id)).toMatchObject({ modelo: "parceiro", coluna: "chegou" });
      expect(linhas.filter((l) => l.modelo === "comunidade" || l.coluna === "pagina")).toEqual([]);
      const a = (await q.um("select public.aprovar_cadastro_landing($1) a", [id])).a as { parceiro_id: string };
      expect(await q.um("select tipo_parceria, cliente_grupo, data_assinatura from public.parceiros where id = $1", [a.parceiro_id])).toMatchObject({ tipo_parceria: "comercial", cliente_grupo: false, data_assinatura: null });
    }));

  it("página nova só com os termos aceitos; a que já existe continua editável", () =>
    transacao(async (q) => {
      const id = await cadastro(q, "Sem Termos");
      await q.como(U.parcerias);
      const parceiro = (await q.um("select public.aprovar_cadastro_landing($1) a", [id])).a.parceiro_id as string;
      expect(await q.falha("insert into public.paginas_comunidade (parceiro_id) values ($1)", [parceiro])).toMatch(/aceita os termos/);
      await q.sistema();
      await q.sql("update public.parceiros set data_assinatura = current_date where id = $1", [parceiro]);
      await q.como(U.parcerias);
      await q.sql("insert into public.paginas_comunidade (parceiro_id) values ($1)", [parceiro]);
      await q.sistema();
      await q.sql("update public.parceiros set data_assinatura = null where id = $1", [parceiro]);
      await q.como(U.parcerias);
      expect(await q.sql("update public.paginas_comunidade set atualizada_em = now() where parceiro_id = $1 returning 1", [parceiro])).toHaveLength(1);
    }));
});

// Migração 111: a empresa que um parceiro indicou é uma empresa da Comunidade, e a Consultoria mostra cada uma em uma leitura só
describe("Cliente do parceiro na Comunidade e na Consultoria", () => {
  const clienteDoParceiro = async (q: Q) => {
    await q.sistema();
    const origem = (await q.um("select id from public.parceiros where data_assinatura is not null limit 1")).id as string;
    const id = (await q.um("insert into public.parceiros (nome_fantasia, tipo_parceria, parceiro_origem_id) values ('Cliente Indicado', 'cliente', $1) returning id", [origem])).id as string;
    return { id, origem };
  };

  it("aparece na Comunidade e ganha a página sem aceitar os termos de parceiro", () =>
    transacao(async (q) => {
      const { id } = await clienteDoParceiro(q);
      expect((await q.um("select public.na_comunidade(p) ok from public.parceiros p where id = $1", [id])).ok).toBe(true);
      await q.como(U.parcerias);
      await q.sql("insert into public.paginas_comunidade (parceiro_id) values ($1)", [id]);
      expect(await q.sql("select 1 from public.paginas_comunidade where parceiro_id = $1", [id])).toHaveLength(1);
    }));

  it("consultoria_cliente responde mesmo sem plano e só para a equipe da Wise", () =>
    transacao(async (q) => {
      const { id } = await clienteDoParceiro(q);
      await q.como(U.parcerias);
      const c = (await q.um("select public.consultoria_cliente($1) c", [id])).c;
      expect(c).toMatchObject({ id, empresa: "Cliente Indicado", plano: null, plano_id: null, preparo: false, na_comunidade: true, pagina: false, agora: [], meses: [], metas: [], mensagens: 0 });
      expect((await q.um("select public.consultoria_cliente(gen_random_uuid()) c")).c).toBeNull();
      await q.como(U.parceiroA);
      expect(await q.falha("select public.consultoria_cliente($1)", [id])).toMatch(/Sem permissão/);
    }));
});

describe("Apagar", () => {
  it("apaga o cadastro de teste, guarda no histórico e recusa quem não é da Gestão", () =>
    transacao(async (q) => {
      const id = await cadastro(q, "Teste Ltda");
      await q.como(U.consultor);
      expect(await q.falha("select public.cadastro_apagar($1)", [id])).toMatch(/Só a Gestão/);
      await q.como(U.parcerias);
      await q.sql("select public.cadastro_apagar($1)", [id]);
      await q.sistema();
      expect(await q.sql("select 1 from public.cadastros_landing where id = $1", [id])).toHaveLength(0);
      expect((await q.um("select valor_anterior v from public.historico where registro_id = $1 and campo = 'apagado'", [id])).v).toBe("Teste Ltda");
    }));

  it("não apaga empresa com termos ou com clientes; apaga a que nunca começou", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      expect(await q.falha("select public.empresa_apagar($1)", [P.A])).toMatch(/aceitou os termos/);
      await q.sql("select public.empresa_apagar($1)", [P.D]);
      await q.sistema();
      expect(await q.sql("select 1 from public.parceiros where id = $1", [P.D])).toHaveLength(0);
      await q.como(U.parceiroA);
      expect(await q.falha("select public.empresa_apagar($1)", [P.B])).toMatch(/Só a Gestão/);
    }));
});

describe("Texto para o Claude e contas", () => {
  it("o resumo traz a empresa e não leva e-mail, telefone nem comissão", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const c = (await q.um("select public.contexto_para_claude($1) c", [P.A])).c;
      expect(c).toMatchObject({ empresa: "Parceiro Alfa", nivel: "Elite" });
      expect(JSON.stringify(c)).not.toMatch(/@|comiss|99999-0000/i);
      await q.como(U.parceiroA);
      expect(await q.falha("select public.contexto_para_claude($1)", [P.A])).toMatch(/Só a Gestão/);
    }));

  it("todas as contas em uma lista, com quem pode ser aberto no Ver como", () =>
    transacao(async (q) => {
      await q.como(U.admin);
      const l = await q.sql("select * from public.contas_do_portal()");
      expect(l.map((x) => x.perfil_id)).toEqual(expect.arrayContaining([U.parceiroA, U.consultor, U.inativo]));
      expect(l.find((x) => x.perfil_id === U.parceiroA).pode_ver_como).toBe(true);
      expect(l.find((x) => x.perfil_id === U.inativo).pode_ver_como).toBe(false);
      await q.como(U.parceiroA);
      expect(await q.sql("select * from public.contas_do_portal()")).toEqual([]);
    }));
});

describe("Regras das tarefas", () => {
  it("a rotina roda, nunca começa depois do prazo e não repete ao rodar de novo", () =>
    transacao(async (q) => {
      await q.sql("insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id) values ($1, 'Ligar', public.hoje() - 1, $2)", [P.A, U.inativo]);
      const conta = async () => (await q.um("select count(*)::int n from public.tarefas where origem = 'regra' and status not in ('feito', 'cancelada')")).n;
      await q.sql("select public.sincronizar_tarefas(true)");
      const antes = await conta();
      expect(antes).toBeGreaterThan(0);
      await q.sql("select public.sincronizar_tarefas(true)");
      expect(await conta()).toBe(antes);
      expect(await q.sql("select 1 from public.tarefas where inicio > prazo")).toHaveLength(0);
      expect(await q.sql("select 1 from public.tarefas t join public.perfis f on f.id = t.responsavel_id where t.origem = 'regra' and not f.ativo")).toHaveLength(0);
    }));

  it("concluir a tarefa conclui o próximo passo de onde ela veio", () =>
    transacao(async (q) => {
      const passo = (await q.um("insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id) values ($1, 'Ligar', public.hoje() - 1, $2) returning id", [P.A, U.parcerias])).id;
      await q.sql("select public.sincronizar_tarefas(true)");
      await q.sql("update public.tarefas set status = 'feito' where chave_regra = 'proximo_passo:' || $1", [passo]);
      expect((await q.um("select estado from public.proximos_passos where id = $1", [passo])).estado).toBe("feito");
    }));

  it("empresa de demonstração não vira tarefa do time", () =>
    transacao(async (q) => {
      await q.sql("update public.parceiros set demonstracao = true where id = $1", [P.B]);
      await q.sql("insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id) values ($1, 'Ligar', public.hoje() - 1, $2)", [P.B, U.parcerias]);
      await q.sql("select public.sincronizar_tarefas(true)");
      expect(await q.sql("select 1 from public.tarefas where parceiro_id = $1 and tipo = 'proximo_passo' and status <> 'cancelada'", [P.B])).toHaveLength(0);
    }));
});
