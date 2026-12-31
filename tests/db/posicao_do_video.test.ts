// Migração 112 (31/12/2026): cada pessoa volta ao vídeo no segundo em que parou.
import { beforeAll, describe, expect, it } from "vitest";
import { prepararDados, transacao, U } from "./ajuda";

beforeAll(prepararDados);

const PESSOA = "00000000-0000-4000-a000-0000000000f1";
describe("Posição do vídeo", () => {
  it("guarda a posição de cada pessoa sem mexer em concluído nem em favorito", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("insert into auth.users (id, email) values ($1, 'f1@x.com.br')", [PESSOA]);
      await q.sql("insert into public.perfis (id, nome, email, papel, parceiro_id) select $1, 'Pessoa', 'f1@x.com.br', 'parceiro', id from public.parceiros limit 1", [PESSOA]);
      const { id } = await q.um("insert into public.formacao_conteudos (slug, tipo, titulo) values ('aula-posicao', 'aula', 'Aula') returning id");
      const ler = () => q.um("select segundos, duracao_seg, concluido_em is not null feito, favorito, assistido_em is not null quando from public.formacao_progresso where conteudo_id = $1 and perfil_id = auth.uid()", [id]);
      await q.como(PESSOA);
      await q.sql("select public.formacao_marcar($1, true, true)", [id]);
      await q.sql("select public.formacao_posicao($1, 750, 4278)", [id]);
      expect(await ler()).toEqual({ segundos: 750, duracao_seg: 4278, feito: true, favorito: true, quando: true });
      // Sem a duração, a que já se sabia continua; além do fim, fica no fim; negativo vira zero
      await q.sql("select public.formacao_posicao($1, 800)", [id]);
      expect(await ler()).toMatchObject({ segundos: 800, duracao_seg: 4278 });
      await q.sql("select public.formacao_posicao($1, 5000, 4278)", [id]);
      expect((await ler()).segundos).toBe(4278);
      await q.sql("select public.formacao_posicao($1, -3)", [id]);
      expect((await ler()).segundos).toBe(0);
      expect(await q.falha("select public.formacao_posicao($1, 90000)", [id])).toMatch(/inválida/);
      // A posição de uma pessoa não aparece para outra
      await q.como(U.parcerias);
      expect(await ler()).toBeUndefined();
      await q.como(null);
      expect(await q.falha("select public.formacao_posicao($1, 10)", [id])).toMatch(/permission denied/);
    }));
});
