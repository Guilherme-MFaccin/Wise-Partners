// Cliente do parceiro (13/12/2026): a empresa indicada por um parceiro, no diagnóstico gratuito, com conta no portal.
// Tipo de acesso, lista de dados pedidos (padrão do roteiro), envio pelo cliente, conferência da Wise, arquivos e jornada.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const CLIENTE = "00000000-0000-4000-a000-0000000000f1";
const OUTRO = "00000000-0000-4000-a000-0000000000f2";

const ROTEIRO = {
  versao: "x1", titulo: "Roteiro de teste",
  blocos: [
    { id: "b1", titulo: "Conversa", tipo: "perguntas", perguntas: [{ id: "1.1", texto: "Como vende hoje?" }] },
    { id: "b2", titulo: "Dados a receber", tipo: "dados", perguntas: [
      { id: "2.1", texto: "Histórico de vendas **mês a mês**", essencial: true, ajuda: "Últimos 2 anos." },
      { id: "2.2", texto: "Tabela de preços" },
    ] },
  ],
};

async function leadEmDados(q: Q) {
  await q.sistema();
  await q.sql("update public.roteiros_diagnostico set ativo = false where ativo");
  await q.sql("insert into public.roteiros_diagnostico (versao, titulo, conteudo, ativo) values ('x1', 'Teste', $1::jsonb, true)", [JSON.stringify(ROTEIRO)]);
  const cli = (await q.um("insert into public.clientes (razao_social) values ('Churrascaria Exemplo') returning id")).id as string;
  const lead = (await q.um(
    `insert into public.indicacoes (parceiro_id, empresa_grupo_id, cliente_id, sentido, etapa, origem, responsavel_id, data_reuniao)
     values ($1, (select id from public.empresas_grupo where codigo = 'wise'), $2, 'parceiro_para_grupo', 'reuniao', 'reuniao', $3, current_date) returning id`, [P.A, cli, U.consultor])).id as string;
  await q.sql("update public.indicacoes set etapa = 'dados' where id = $1", [lead]);
  return lead;
}

async function contaDoCliente(q: Q, lead: string, usuario = CLIENTE, email = "dono@churrascaria.com.br") {
  await q.como(U.consultor);
  const emp = (await q.um("select public.empresa_do_lead($1) e", [lead])).e as string;
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, $2)", [usuario, email]);
  await q.sql("insert into public.perfis (id, nome, email, papel, parceiro_id, ativo) values ($1, 'Dono', $2, 'parceiro', $3, true)", [usuario, email, emp]);
  return emp;
}

describe("Cliente do parceiro: conta e tipo de acesso", () => {
  it("a empresa do lead é cliente com parceiro de origem e a conta é do tipo cliente_parceiro", () =>
    transacao(async (q) => {
      const lead = await leadEmDados(q);
      const emp = await contaDoCliente(q, lead);
      expect(await q.um("select tipo_parceria, parceiro_origem_id from public.parceiros where id = $1", [emp]))
        .toEqual({ tipo_parceria: "cliente", parceiro_origem_id: P.A });
      expect((await q.um("select public.tipo_acesso(p) t from public.perfis p where id = $1", [CLIENTE])).t).toBe("cliente_parceiro");
      await q.como(U.admin);
      const c = await q.um("select tipo, detalhe from public.contas_para_ver_como() where perfil_id = $1", [CLIENTE]);
      expect(c).toEqual({ tipo: "cliente_parceiro", detalhe: "Indicada por Parceiro Alfa" });
      const acesso = (await q.um("select public.acesso_cliente_do_lead($1) a", [lead])).a;
      expect(acesso.empresa_id).toBe(emp);
      expect(acesso.contas.map((x: any) => x.email)).toEqual(["dono@churrascaria.com.br"]);
      await q.como(CLIENTE);
      expect((await q.um("select public.acesso_comunidade() a")).a).toMatchObject({ cliente_hub: true, jornada: true, indicar: false });
    }));

  it("só a equipe da Wise cria a empresa do lead e lê as contas", () =>
    transacao(async (q) => {
      const lead = await leadEmDados(q);
      await q.como(U.parceiroA);
      expect(await q.falha("select public.empresa_do_lead($1)", [lead])).toMatch(/equipe da Wise/);
      expect((await q.um("select public.acesso_cliente_do_lead($1) a", [lead])).a).toBeNull();
    }));
});

describe("Dados pedidos", () => {
  it("a lista padrão vem do bloco de dados do roteiro ativo, sem negrito, quando o lead chega em Coleta de dados", () =>
    transacao(async (q) => {
      const lead = await leadEmDados(q);
      const itens = await q.sql("select ordem, grupo, chave, titulo, ajuda, essencial, status from public.dados_pedidos where indicacao_id = $1 order by ordem", [lead]);
      expect(itens).toEqual([
        { ordem: 1, grupo: "Dados a receber", chave: "2.1", titulo: "Histórico de vendas mês a mês", ajuda: "Últimos 2 anos.", essencial: true, status: "pendente" },
        { ordem: 2, grupo: "Dados a receber", chave: "2.2", titulo: "Tabela de preços", ajuda: null, essencial: false, status: "pendente" },
      ]);
      // Voltar e entrar de novo em Coleta de dados não duplica
      await q.sql("update public.indicacoes set etapa = 'reuniao' where id = $1", [lead]);
      await q.sql("update public.indicacoes set etapa = 'dados' where id = $1", [lead]);
      expect((await q.um("select count(*)::int n from public.dados_pedidos where indicacao_id = $1", [lead])).n).toBe(2);
    }));

  it("o cliente lê só a lista do próprio lead, envia texto e arquivos da pasta do lead, e a Wise é avisada", () =>
    transacao(async (q) => {
      const lead = await leadEmDados(q);
      await contaDoCliente(q, lead);
      const outroLead = await (async () => {
        await q.sistema();
        const cli = (await q.um("insert into public.clientes (razao_social) values ('Outra Empresa') returning id")).id;
        const l = (await q.um(`insert into public.indicacoes (parceiro_id, empresa_grupo_id, cliente_id, sentido, etapa, origem) values ($1, (select id from public.empresas_grupo where codigo = 'wise'), $2, 'parceiro_para_grupo', 'dados', 'reuniao') returning id`, [P.B, cli])).id as string;
        return l;
      })();
      await q.sistema();
      const [i1, i2] = (await q.sql("select id from public.dados_pedidos where indicacao_id = $1 order by ordem", [lead])).map((r) => r.id as string);
      const deOutro = (await q.um("select id from public.dados_pedidos where indicacao_id = $1 limit 1", [outroLead])).id;

      await q.como(CLIENTE);
      expect((await q.sql("select id from public.dados_pedidos")).length).toBe(2);
      await q.sql("update public.dados_pedidos set status = 'recebido' where id = $1", [i1]);
      expect((await q.um("select status from public.dados_pedidos where id = $1", [i1])).status).toBe("pendente");
      expect(await q.falha("select public.dado_enviar($1, 'x')", [deOutro])).toMatch(/não encontrado/);
      expect(await q.falha("select public.dado_enviar($1, '  ')", [i1])).toMatch(/Escreva a resposta/);
      expect(await q.falha("select public.dado_enviar($1, null, $2::jsonb)", [i1, JSON.stringify([{ caminho: `${outroLead}/a.pdf`, nome: "a.pdf" }])]))
        .toMatch(/fora da pasta/);
      const d = await q.um("select * from public.dado_enviar($1, 'Segue o relatório', $2::jsonb)", [i1,
        JSON.stringify([{ caminho: `${lead}/${i1}/vendas.xlsx`, nome: "vendas.xlsx", tamanho: 1200, mime: "application/vnd.ms-excel" }])]);
      expect(d).toMatchObject({ status: "enviado", resposta: "Segue o relatório", enviado_por: CLIENTE });
      expect(d.arquivos).toEqual([{ caminho: `${lead}/${i1}/vendas.xlsx`, nome: "vendas.xlsx", tamanho: 1200, mime: "application/vnd.ms-excel" }]);
      expect(await q.falha("select public.dado_nao_tenho($1, '')", [i2])).toMatch(/por que não tem/);
      expect((await q.um("select status s from public.dado_nao_tenho($1, 'Não temos tabela formal')", [i2])).s).toBe("nao_tem");

      await q.sistema();
      const avisos = await q.sql("select tipo, usuario_id from public.notificacoes where usuario_id = $1 and tipo in ('dado_enviado', 'dados_completos') order by created_at, tipo", [U.consultor]);
      expect(avisos.map((a) => a.tipo).sort()).toEqual(["dado_enviado", "dado_enviado", "dados_completos"]);
      const hist = await q.sql("select tipo, titulo from public.oportunidade_historico where indicacao_id = $1 and tipo = 'documento' order by created_at", [lead]);
      expect(hist.map((h) => h.titulo)).toEqual(["Enviou pelo portal: Histórico de vendas mês a mês", "Disse que não tem pelo portal: Tabela de preços"]);
    }));

  it("a Wise confere: ajuste exige o que falta e avisa a empresa; item recebido não muda mais pelo cliente", () =>
    transacao(async (q) => {
      const lead = await leadEmDados(q);
      const emp = await contaDoCliente(q, lead);
      await q.sistema();
      const [i1] = (await q.sql("select id from public.dados_pedidos where indicacao_id = $1 order by ordem", [lead])).map((r) => r.id as string);
      await q.como(CLIENTE);
      await q.sql("select public.dado_enviar($1, 'Relatório parcial')", [i1]);
      expect(await q.falha("select public.dado_conferir($1, 'recebido')", [i1])).toMatch(/equipe da Wise/);
      await q.como(U.consultor);
      expect(await q.falha("select public.dado_conferir($1, 'ajustar', '')", [i1])).toMatch(/Diga o que falta/);
      expect((await q.um("select status s from public.dado_conferir($1, 'ajustar', 'Faltou 2025')", [i1])).s).toBe("ajustar");
      await q.sistema();
      expect((await q.um("select count(*)::int n from public.notificacoes n join public.perfis p on p.id = n.usuario_id where p.parceiro_id = $1 and n.tipo = 'dado_ajustar'", [emp])).n).toBe(1);
      await q.como(CLIENTE);
      expect((await q.um("select status s from public.dado_enviar($1, 'Agora com 2025')", [i1])).s).toBe("enviado");
      await q.como(U.consultor);
      await q.sql("select public.dado_conferir($1, 'recebido')", [i1]);
      await q.como(CLIENTE);
      expect(await q.falha("select public.dado_enviar($1, 'mudei')", [i1])).toMatch(/já conferiu/);
    }));

  it("arquivos: o cliente só lê e envia na pasta do próprio lead", () =>
    transacao(async (q) => {
      const lead = await leadEmDados(q);
      await contaDoCliente(q, lead);
      await q.como(CLIENTE);
      await q.sql("insert into storage.objects (bucket_id, name) values ('dados-clientes', $1)", [`${lead}/x/vendas.pdf`]);
      expect(await q.falha("insert into storage.objects (bucket_id, name) values ('dados-clientes', $1)", ["00000000-0000-4000-a000-000000000000/x.pdf"]))
        .toMatch(/row-level security/);
      expect((await q.sql("select name from storage.objects where bucket_id = 'dados-clientes'")).length).toBe(1);
      await q.como(U.parceiroA);
      expect((await q.sql("select name from storage.objects where bucket_id = 'dados-clientes'")).length).toBe(0);
      await q.como(U.consultor);
      expect((await q.sql("select name from storage.objects where bucket_id = 'dados-clientes'")).length).toBe(1);
    }));
});

describe("Jornada do cliente", () => {
  it("mostra o passo, as datas, quem cuida, quem indicou e a contagem dos dados", () =>
    transacao(async (q) => {
      const lead = await leadEmDados(q);
      await contaDoCliente(q, lead);
      await q.como(CLIENTE);
      const j = (await q.um("select public.minha_jornada() j")).j;
      expect(j).toMatchObject({
        indicacao_id: lead, passo: 2, situacao: "andamento",
        consultor: { nome: "Consultor Teste" }, parceiro: { nome: "Parceiro Alfa" },
        dados: { total: 2, pendentes: 2, ajustar: 0, enviados: 0, recebidos: 0 }, plano_publicado: false,
      });
      await q.sistema();
      await q.sql("update public.indicacoes set etapa = 'plano' where id = $1", [lead]);
      await q.como(CLIENTE);
      expect((await q.um("select public.minha_jornada() j")).j.passo).toBe(3);
      // Quem não é da empresa não vê jornada nenhuma
      await q.como(U.parceiroA);
      expect((await q.um("select public.minha_jornada() j")).j).toBeNull();
    }));
});
