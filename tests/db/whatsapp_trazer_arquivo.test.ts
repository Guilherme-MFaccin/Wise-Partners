// Migração 58 (05/12/2026): tentar de novo o arquivo que o robô não trouxe, pedindo ao celular as mensagens em volta dele.
import { beforeAll, describe, expect, it } from "vitest";
import { U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

const JID = "554499001122@s.whatsapp.net";

describe("Tentar de novo o arquivo", () => {
  it("só a Gestão; só arquivo que falhou; parte da mensagem seguinte; um pedido aberto por conversa", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("insert into public.whatsapp_grupos (jid, tipo, nome, numero, ativo) values ($1, 'pessoa', 'Ana', '554499001122', true)", [JID]);
      await q.sql(`insert into public.whatsapp_mensagens (id, grupo_jid, autor, de_mim, tipo, texto, enviada_em, midia_estado) values
        ('${JID}:AUDIO', $1, 'Ana', false, 'audio', '[áudio]', '2026-11-10T10:00:00Z', 'falhou'),
        ('${JID}:FOTO', $1, 'Ana', false, 'imagem', '[imagem]', '2026-11-10T10:01:00Z', 'ok'),
        ('${JID}:DEPOIS', $1, 'Eu', true, 'texto', 'recebi', '2026-11-10T10:05:00Z', null),
        ('${JID}:ULTIMO', $1, 'Ana', false, 'video', '[vídeo]', '2026-11-11T09:00:00Z', 'falhou')`, [JID]);
      await q.como(U.consultor);
      expect(await q.falha(`select public.whatsapp_trazer_arquivo('${JID}:AUDIO')`)).toBeTruthy();
      await q.como(U.parcerias);
      // Arquivo que já está no portal não é pedido de novo
      expect(await q.falha(`select public.whatsapp_trazer_arquivo('${JID}:FOTO')`)).toBeTruthy();
      // Sem mensagem depois, não há ponto de partida
      expect(await q.falha(`select public.whatsapp_trazer_arquivo('${JID}:ULTIMO')`)).toBeTruthy();
      const { id } = await q.um(`select public.whatsapp_trazer_arquivo('${JID}:AUDIO') id`);
      const e = await q.um("select tipo, grupo_jid, estado, dados from public.whatsapp_envios where id = $1", [id]);
      expect(e).toMatchObject({ tipo: "historico", grupo_jid: JID, estado: "pendente", dados: { id: "FOTO", de_mim: false, quantas: 50, arquivo: `${JID}:AUDIO` } });
      expect(Number(e.dados.ts)).toBe(Date.parse("2026-11-10T10:01:00Z"));
      // Pedir de novo enquanto o robô não atendeu devolve o mesmo pedido
      expect((await q.um(`select public.whatsapp_trazer_arquivo('${JID}:AUDIO') id`)).id).toBe(id);
    }));
});
