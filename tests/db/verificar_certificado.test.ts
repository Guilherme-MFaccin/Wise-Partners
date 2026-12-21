// Migração 91 (22/12/2026): a verificação pública confere o certificado da trilha do parceiro e o da Formação.
import { beforeAll, describe, expect, it } from "vitest";
import { P, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

const PESSOA = "00000000-0000-4000-a000-0000000000c9";

describe("verificar_certificado", () => {
  it("confere o certificado do parceiro por código, para qualquer visitante, e esconde o desativado", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("insert into auth.users (id, email) values ($1, 'cert@parceiro.com.br')", [PESSOA]);
      await q.sql("insert into public.perfis (id, nome, email, papel, parceiro_id) values ($1, 'Pessoa Certificada', 'cert@parceiro.com.br', 'parceiro', $2)", [PESSOA, P.C]);
      const t = (await q.um("select id, titulo, versao from public.trilhas where chave = 'como_vender'"));
      const cod = (await q.um(
        "insert into public.certificados (perfil_id, parceiro_id, trilha_id, versao, nome_pessoa, titulo_trilha) values ($1, $2, $3, $4, 'Pessoa Certificada', $5) returning codigo",
        [PESSOA, P.C, t.id, t.versao, t.titulo],
      )).codigo as string;

      await q.como(null);
      expect((await q.um("select public.verificar_certificado($1) r", [` ${cod.toLowerCase()} `])).r).toMatchObject({
        origem: "parceiro", nome: "Pessoa Certificada", trilha: t.titulo, versao: t.versao,
      });
      expect((await q.um("select public.verificar_certificado('NAOEXISTE1') r")).r).toBeNull();

      await q.sistema();
      await q.sql("update public.certificados set ativo = false where codigo = $1", [cod]);
      await q.como(null);
      expect((await q.um("select public.verificar_certificado($1) r", [cod])).r).toBeNull();
    }));
});
