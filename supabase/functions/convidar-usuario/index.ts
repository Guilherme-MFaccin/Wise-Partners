// Criação de acesso (FR-001, FR-002, FR-007, FR-072). Quem pode dar acesso a quem:
// administrador cria qualquer papel; time de parcerias cria usuários de parceiro;
// a conta administradora de uma empresa parceira cria contas da própria empresa (27/12/2026); consultores e comercial criam o acesso de empresas
// clientes do grupo (Catálogo de parceiros, FO-19).
// O acesso é por e-mail e senha: a conta nasce com uma senha provisória, que quem criou repassa à pessoa.
// A senha nunca vai por e-mail; o portal pede a troca pela faixa de senha provisória.
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, perfilDaRequisicao, urlDoApp } from "../_shared/supabase.ts";
import { enviarEmail, layoutEmail, modeloEmail } from "../_shared/email.ts";

// Dois papéis internos desde 28/11/2026 (Gestão e Time do grupo) e o acesso de empresa; Financeiro é marcação
const PAPEIS = ["admin", "consultor", "parceiro"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const quem = await perfilDaRequisicao(req);
    if (!quem) return erro("Não autenticado.", 401);
    const b = await req.json();
    const email = String(b.email ?? "").trim().toLowerCase();
    const nome = String(b.nome ?? "").trim();
    const papel = String(b.papel ?? "");
    const parceiroId: string | null = b.parceiro_id ?? null;
    const responsavel = !!b.is_responsavel_parceiro;
    const diretor = !!b.is_diretor;
    const financeiro = !!b.is_financeiro;
    const senha = String(b.senha ?? "");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !nome) return erro("Informe nome e e-mail válidos.");
    if (senha.length < 6) return erro("A senha provisória precisa de pelo menos 6 caracteres.");
    if (!PAPEIS.includes(papel)) return erro("Papel inválido.");

    if (quem.papel === "admin") {
      // tudo permitido
    } else if (quem.papel === "parcerias") {
      if (papel !== "parceiro") return erro("O time de parcerias convida apenas usuários de parceiros.", 403);
      if (diretor || financeiro) return erro("Sem permissão.", 403);
    } else if ((quem.papel === "consultor" || quem.papel === "comercial") && papel === "parceiro" && parceiroId) {
      // Catálogo de parceiros (FO-19): consultores da Wise e a CS da Tríade criam o acesso das empresas clientes do grupo
      // Cliente do parceiro (13/12/2026): o time também cria o acesso da empresa indicada por um parceiro, no diagnóstico
      const { data: alvo } = await admin().from("parceiros").select("cliente_grupo, parceiro_origem_id").eq("id", parceiroId).maybeSingle();
      // Segue pela origem: a empresa continua em consultoria depois de virar parceira (migração 104)
      const clienteDoParceiro = !!alvo?.parceiro_origem_id;
      if (!alvo?.cliente_grupo && !clienteDoParceiro) return erro("O Time do grupo cria acesso só para empresas clientes do grupo ou indicadas por um parceiro.", 403);
      if (diretor || financeiro) return erro("Sem permissão.", 403);
    } else if (quem.papel === "parceiro" && quem.is_responsavel_parceiro && quem.parceiro_id) {
      // Uma conta por pessoa (27/12/2026): a administradora cria contas só da própria empresa, sem marcação nenhuma
      if (papel !== "parceiro" || parceiroId !== quem.parceiro_id || responsavel || diretor || financeiro) return erro("Você cria contas só da sua empresa.", 403);
      const { data: propria } = await admin().from("parceiros").select("tipo_parceria").eq("id", quem.parceiro_id).maybeSingle();
      if (propria?.tipo_parceria === "cliente") return erro("Sem permissão para convidar usuários.", 403);
      const { count } = await admin().from("perfis").select("id", { count: "exact", head: true }).eq("parceiro_id", quem.parceiro_id).eq("ativo", true);
      if ((count ?? 0) >= 30) return erro("A empresa já tem 30 contas ativas. Fale com a Wise para abrir mais.", 409);
    } else {
      return erro("Sem permissão para convidar usuários.", 403);
    }
    if (papel === "parceiro" && !parceiroId) return erro("Informe o parceiro do usuário.");
    if (papel !== "parceiro" && !b.empresa_grupo_id) return erro("Informe a empresa do grupo do usuário interno.");
    if (diretor && papel !== "admin") return erro("O Diretor precisa ter o papel de administrador.");

    const sb = admin();
    const { data: existente } = await sb.from("perfis").select("id, ativo, papel, parceiro_id").eq("email", email).maybeSingle();
    if (existente) {
      return erro(existente.ativo ? "Este e-mail já tem acesso ao portal." : "Este usuário existe e está desativado. Reative-o na lista de usuários.", 409);
    }

    // Uma empresa não assume um e-mail que já tem convite ou conta no portal por outro caminho
    if (quem.papel === "parceiro") {
      const { data: pendente } = await sb.from("convites").select("parceiro_id").eq("email", email).maybeSingle();
      const { data: contas } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if ((pendente && pendente.parceiro_id !== quem.parceiro_id) || contas?.users?.some((u) => (u.email ?? "").toLowerCase() === email)) {
        return erro("Este e-mail já é conhecido no portal. Fale com a Wise para liberar a conta.", 409);
      }
    }

    const convite = {
      email, nome, papel,
      empresa_grupo_id: papel === "parceiro" ? null : b.empresa_grupo_id,
      parceiro_id: papel === "parceiro" ? parceiroId : null,
      is_diretor: diretor, is_financeiro: papel !== "parceiro" && financeiro, is_responsavel_parceiro: papel === "parceiro" && responsavel,
      convidado_por: quem.id,
    };
    const up = await sb.from("convites").upsert(convite);
    if (up.error) return erro(up.error.message);
    await sb.from("historico").insert({
      tabela: "convites", parceiro_id: convite.parceiro_id, campo: "acesso concedido",
      valor_novo: `${email} (${papel})`, autor_id: quem.id,
    });

    const app = await urlDoApp(sb);
    const { data: lista } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const jaNoAuth = lista?.users?.find((u) => (u.email ?? "").toLowerCase() === email);

    if (jaNoAuth) {
      // Usuário do Auth sem perfil (ex.: removido antes): nova senha provisória e perfil a partir do convite
      const at = await sb.auth.admin.updateUserById(jaNoAuth.id, {
        password: senha, email_confirm: true, user_metadata: { senha_provisoria: true },
      });
      if (at.error) return erro(at.error.message);
      const ins = await sb.from("perfis").insert({
        id: jaNoAuth.id, nome, email, papel, empresa_grupo_id: convite.empresa_grupo_id, parceiro_id: convite.parceiro_id,
        is_diretor: convite.is_diretor, is_financeiro: convite.is_financeiro, is_responsavel_parceiro: convite.is_responsavel_parceiro,
      });
      if (ins.error) return erro(ins.error.message);
      await sb.from("convites").delete().eq("email", email);
    } else {
      // A conta nasce confirmada; o gatilho do banco cria o perfil a partir do convite
      const novo = await sb.auth.admin.createUser({
        email, password: senha, email_confirm: true, user_metadata: { senha_provisoria: true, nome },
      });
      if (novo.error) return erro(novo.error.message);
    }

    // Aviso por e-mail (só com o Resend configurado): diz que o acesso existe e onde entrar, sem a senha
    if (Deno.env.get("RESEND_API_KEY") && app) {
      const chave = papel === "parceiro" ? "convite_parceiro" : "convite_interno";
      const m = await modeloEmail(sb, chave, { nome });
      await enviarEmail(email, m.assunto, layoutEmail({
        titulo: m.assunto, paragrafos: m.corpo.split("\n\n"), botao: { texto: "Entrar no portal", url: `${app}/login` },
      }), `${m.corpo}\n\n${app}/login`);
    }
    return json({ ok: true, mensagem: `Acesso criado para ${email}.` });
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
