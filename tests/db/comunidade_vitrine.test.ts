// Comunidade como vitrine de parceiros (28/11/2026): quem aparece, o que o perfil mostra e o contato registrado pelo portal.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

describe("Comunidade: vitrine de parceiros", () => {
  it("mostra toda empresa do portal, com o perfil público e sem campos internos; quem saiu do funil fica de fora", () =>
    transacao(async (q) => {
      await q.como(U.parceiroB);
      const lista = await q.sql("select parceiro_id, nome, o_que_faz, nivel, propria from public.comunidade_parceiros()");
      const ids = lista.map((x: any) => x.parceiro_id);
      expect(ids).toContain(P.A);
      // Desde 28/11/2026 toda empresa está na Comunidade, com ou sem contrato; quem saiu do funil, não
      expect(ids).toContain(P.D);
      expect(lista.find((x: any) => x.parceiro_id === P.B)?.propria).toBe(true);
      expect(lista.find((x: any) => x.parceiro_id === P.A)?.o_que_faz).toBe("Parceiro Alfa implanta ERP para indústria.");
      const perfil = (await q.um(`select public.comunidade_parceiro('${P.A}') p`)).p;
      expect(perfil.nome).toBe("Parceiro Alfa");
      expect(perfil.pode_contatar).toBe(true);
      expect(JSON.stringify(perfil)).not.toContain("principais_concorrentes");
      await q.sistema();
      await q.sql(`update public.parceiros set etapa = 'sem_interesse' where id = '${P.D}'`);
      await q.como(U.parceiroB);
      expect((await q.um(`select public.comunidade_parceiro('${P.D}') p`)).p).toBeNull();
      // Sem ficha nem página gerada, o texto vem da categoria e da cidade
      const e = (await q.um(`select public.comunidade_parceiro('${P.C}') p`)).p;
      expect(e.chamada).toBe("ERP");
      await q.como(null);
      expect(await q.falha("select * from public.comunidade_parceiros()")).toBeTruthy();
    }));

  it("o contato pela página fica registrado com protocolo, avisa o parceiro e não repete no mesmo dia", () =>
    transacao(async (q) => {
      await q.como(U.parceiroB);
      const prot = (await q.um(`select public.pedir_contato_comunidade('${P.A}', 'Queremos um ERP') p`)).p as string;
      expect(prot).toMatch(/^WP-\d{4}-\d{5}$/);
      // De novo no mesmo dia: abre a mesma conversa, sem outro registro
      expect((await q.um(`select public.pedir_contato_comunidade('${P.A}', 'De novo') p`)).p).toBe(prot);
      expect(await q.falha(`select public.pedir_contato_comunidade('${P.B}', 'Eu mesmo')`)).toMatch(/própria empresa/);
      await q.sistema();
      const pedido = await q.um(`select solicitante_id, titulo_oferta, mensagem from public.pedidos_hub where protocolo = '${prot}'`);
      expect(pedido).toEqual({ solicitante_id: P.B, titulo_oferta: "Interesse pela página na Comunidade", mensagem: "Queremos um ERP" });
      expect((await q.um(`select count(*)::int n from public.notificacoes where tipo = 'pedido_hub' and mensagem like '%${prot}%'`)).n).toBeGreaterThan(0);
      // Quem recebe é a Wise. A empresa procurada não é avisada nem vê o registro
      expect(await q.sql(`select 1 from public.notificacoes n join public.perfis f on f.id = n.usuario_id where n.mensagem like '%${prot}%' and f.parceiro_id is not null`)).toEqual([]);
      await q.como(U.parceiroA);
      expect(await q.sql(`select 1 from public.pedidos_hub where protocolo = '${prot}'`)).toEqual([]);
      await q.como(U.consultor);
      expect(await q.falha(`select public.pedir_contato_comunidade('${P.A}', 'Interno')`)).toMatch(/acesso da sua empresa/);
    }));

  it("a foto do WhatsApp só é pedida para conta sem foto escolhida pela pessoa", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(`update public.perfis set telefone = '(41) 99999-0101', foto_caminho = null where id = '${U.parceiroB}'`);
      const conta = () => q.um(`select numero from public.contas_para_foto() where perfil_id = '${U.parceiroB}'`);
      expect((await conta()).numero).toBe("5541999990101");
      await q.sql(`update public.perfis set foto_caminho = 'perfis/${U.parceiroB}/minha.jpg' where id = '${U.parceiroB}'`);
      expect(await conta()).toBeUndefined();
      await q.como(U.parceiroB);
      expect(await q.falha("select * from public.contas_para_foto()")).toMatch(/permission denied/);
    }));

  it("os contatos da empresa: gerente sempre, consultor só para cliente da Wise", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(`update public.parceiros set responsavel_id = '${U.consultor}', consultor_cliente_id = '${U.admin}', cliente_grupo = false where id = '${P.B}'`);
      await q.como(U.parceiroB);
      const antes = (await q.um("select public.meus_contatos_wise() c")).c;
      expect(antes.gerente.nome).toBeTruthy();
      expect(antes.consultor).toBeNull();
      await q.sistema();
      await q.sql(`update public.parceiros set cliente_grupo = true where id = '${P.B}'`);
      await q.como(U.parceiroB);
      const depois = (await q.um("select public.meus_contatos_wise() c")).c;
      expect(depois.gerente).toEqual(antes.gerente);
      expect(depois.consultor.nome).toBeTruthy();
      await q.como(U.consultor);
      expect(await q.falha("select public.meus_contatos_wise()")).toMatch(/Sem permissão/);
    }));

  it("a própria empresa ajusta a chamada e as soluções da página; outra empresa não", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      await q.sql(`select public.salvar_minha_pagina('ERP para a indústria', '[{"titulo": "Implantação", "descricao": "Em 90 dias"}]'::jsonb)`);
      const p = (await q.um(`select public.comunidade_parceiro('${P.A}') p`)).p;
      expect(p.chamada).toBe("ERP para a indústria");
      expect(p.solucoes).toMatchObject([{ titulo: "Implantação", descricao: "Em 90 dias" }]);
      await q.como(U.consultor);
      expect(await q.falha(`select public.salvar_minha_pagina('x', '[]'::jsonb)`)).toMatch(/própria empresa/);
    }));

  it("banner: a empresa grava só na própria pasta e a vitrine e a página devolvem o caminho", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      await q.um("select public.definir_banner_parceiro($1, $2)", [P.A, `${P.A}/banner.jpg`]);
      expect(await q.falha("select public.definir_banner_parceiro($1, $2)", [P.A, `${P.B}/banner.jpg`])).toMatch(/pasta da empresa/);
      expect(await q.falha("select public.definir_banner_parceiro($1, $2)", [P.B, `${P.B}/banner.jpg`])).toMatch(/permissão/);
      await q.como(U.parceiroB);
      const lista = await q.sql("select parceiro_id, banner_caminho from public.comunidade_parceiros()");
      expect(lista.find((x: any) => x.parceiro_id === P.A)?.banner_caminho).toBe(`${P.A}/banner.jpg`);
      expect(lista.find((x: any) => x.parceiro_id === P.B)?.banner_caminho).toBeNull();
      expect((await q.um(`select public.comunidade_parceiro('${P.A}') p`)).p.banner_caminho).toBe(`${P.A}/banner.jpg`);
      await q.como(U.parceiroA);
      await q.um("select public.definir_banner_parceiro($1, null)", [P.A]);
      await q.sistema();
      expect((await q.um("select banner_caminho from public.parceiros where id = $1", [P.A])).banner_caminho).toBeNull();
    }));
});
