// Comunidade como vitrine de parceiros (28/11/2026): quem aparece, o que o perfil mostra e o contato registrado pelo portal.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

describe("Comunidade: vitrine de parceiros", () => {
  it("mostra parceiros com contrato, com o perfil público e sem campos internos; quem não tem contrato fica de fora", () =>
    transacao(async (q) => {
      await q.como(U.parceiroB);
      const lista = await q.sql("select parceiro_id, nome, o_que_faz, nivel, propria from public.comunidade_parceiros()");
      const ids = lista.map((x: any) => x.parceiro_id);
      expect(ids).toContain(P.A);
      expect(ids).not.toContain(P.D);
      expect(lista.find((x: any) => x.parceiro_id === P.B)?.propria).toBe(true);
      expect(lista.find((x: any) => x.parceiro_id === P.A)?.o_que_faz).toBe("Parceiro Alfa implanta ERP para indústria.");
      const perfil = (await q.um(`select public.comunidade_parceiro('${P.A}') p`)).p;
      expect(perfil.nome).toBe("Parceiro Alfa");
      expect(perfil.pode_contatar).toBe(true);
      expect(JSON.stringify(perfil)).not.toContain("principais_concorrentes");
      expect((await q.um(`select public.comunidade_parceiro('${P.D}') p`)).p).toBeNull();
      await q.como(null);
      expect(await q.falha("select * from public.comunidade_parceiros()")).toBeTruthy();
    }));

  it("o contato pela página fica registrado com protocolo, avisa o parceiro e não repete no mesmo dia", () =>
    transacao(async (q) => {
      await q.como(U.parceiroB);
      const prot = (await q.um(`select public.pedir_contato_comunidade('${P.A}', 'Queremos um ERP') p`)).p as string;
      expect(prot).toMatch(/^WP-\d{4}-\d{5}$/);
      expect(await q.falha(`select public.pedir_contato_comunidade('${P.A}', 'De novo')`)).toMatch(/já falou/);
      expect(await q.falha(`select public.pedir_contato_comunidade('${P.B}', 'Eu mesmo')`)).toMatch(/própria empresa/);
      await q.sistema();
      const pedido = await q.um(`select solicitante_id, titulo_oferta, mensagem from public.pedidos_hub where protocolo = '${prot}'`);
      expect(pedido).toEqual({ solicitante_id: P.B, titulo_oferta: "Contato pela página na comunidade", mensagem: "Queremos um ERP" });
      expect((await q.um(`select count(*)::int n from public.notificacoes where tipo = 'pedido_hub' and mensagem like '%${prot}%'`)).n).toBeGreaterThan(0);
      await q.como(U.consultor);
      expect(await q.falha(`select public.pedir_contato_comunidade('${P.A}', 'Interno')`)).toMatch(/acesso da sua empresa/);
    }));
});
