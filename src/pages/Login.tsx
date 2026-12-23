import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { definirManterConectado, supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { emailDoLogin, mensagemErroAcesso } from "@/lib/senha";
import { Logo } from "@/components/comum/Logo";
import { CampoSenha } from "@/components/conta/CamposNovaSenha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

type Modo = "entrar" | "esqueci" | "enviado";

// Mesmo número de contato da página do portal
const AJUDA = `https://wa.me/5544998588389?text=${encodeURIComponent("Olá! Não estou conseguindo entrar no portal da Wise.")}`;

// Login com e-mail e senha (FR-002, alterado em 28/10/2026). Só entra quem recebeu acesso: o cadastro aberto
// está desligado no Supabase Auth. "Esqueci minha senha" envia um link para criar uma senha nova.
// 17/12/2026: a página mora em /login (o /entrar antigo leva para cá) e é a mesma para todos: parceiro, empresa cliente
// e time da Wise, sem a marca do parceiro. O e-mail ignora maiúsculas e espaços; a senha tenta de novo sem os espaços
// das pontas, que costumam vir junto quando a senha provisória é copiada do WhatsApp.
export default function Login() {
  const { session, perfil, carregando } = useAuth();
  const navigate = useNavigate();
  const [modo, setModo] = useState<Modo>("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  // Desmarcado: na próxima visita o portal pede o login de novo (o navegador pode preencher e-mail e senha)
  const [manter, setManter] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!carregando && session && perfil) return <Navigate to={perfil.papel === "parceiro" ? "/parceiro" : "/app"} replace />;

  const emailLimpo = email.trim().toLowerCase();
  // No campo de entrar vale também o usuário sem @ (vira o endereço interno da conta)
  const loginLimpo = emailDoLogin(email);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    definirManterConectado(manter);
    let { error } = await supabase.auth.signInWithPassword({ email: loginLimpo, password: senha });
    if (error && /invalid login credentials/i.test(error.message) && senha.trim() !== senha && senha.trim()) {
      ({ error } = await supabase.auth.signInWithPassword({ email: loginLimpo, password: senha.trim() }));
    }
    setEnviando(false);
    if (error) {
      setErro(mensagemErroAcesso(error.message));
      return;
    }
    navigate("/", { replace: true });
  }

  async function pedirNovaSenha(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(emailLimpo, { redirectTo: `${window.location.origin}/redefinir-senha` });
    setEnviando(false);
    // A resposta não diz se o e-mail tem acesso, para não revelar quem é usuário do portal
    if (error && /rate limit|too many|429/i.test(error.message)) {
      setErro(mensagemErroAcesso(error.message));
      return;
    }
    setModo("enviado");
  }

  function irPara(m: Modo) {
    setErro(null);
    setSenha("");
    setModo(m);
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Logo className="mx-auto h-9" />
          <p className="mt-3 text-sm text-muted-foreground">Portal Wise Partners</p>
        </div>
        <div className="rounded-[20px] border border-white/10 bg-card p-6">
          {modo === "enviado" ? (
            <div className="space-y-3 text-center">
              <Mail className="mx-auto h-10 w-10 text-menta-400" aria-hidden="true" />
              <h1 className="text-xl font-bold">Confira o seu e-mail</h1>
              <p className="text-sm text-muted-foreground">
                Se <strong className="text-foreground">{emailLimpo}</strong> tiver acesso ao portal, você vai receber um link para criar uma senha nova.
                Se ele não chegar em alguns minutos, peça uma senha provisória: o parceiro, ao responsável da empresa dele no portal ou à equipe
                da Wise pelo grupo de WhatsApp; o time da Wise, a um administrador.
              </p>
              <Button variant="ghost" onClick={() => irPara("entrar")}><ArrowLeft /> Voltar para o login</Button>
            </div>
          ) : modo === "esqueci" ? (
            <form onSubmit={pedirNovaSenha} className="space-y-4" noValidate>
              <div>
                <h1 className="text-xl font-bold">Criar uma senha nova</h1>
                <p className="mt-1 text-sm text-muted-foreground">Informe o e-mail de acesso. Enviamos um link para você criar uma senha nova.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}
              <Button type="submit" className="w-full" disabled={enviando || !/^\S+@\S+\.\S+$/.test(emailLimpo)}>
                {enviando && <Loader2 className="animate-spin" />} Enviar link
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => irPara("entrar")}><ArrowLeft /> Voltar para o login</Button>
            </form>
          ) : (
            <form onSubmit={entrar} className="space-y-4">
              <div>
                <h1 className="text-xl font-bold">Entrar</h1>
                <p className="mt-1 text-sm text-muted-foreground">Use o e-mail (ou o usuário) e a senha que você recebeu da Wise. Vale para parceiros, empresas e o time da Wise.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail ou usuário</Label>
                <Input id="email" name="email" type="text" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <CampoSenha id="senha" rotulo="Senha" valor={senha} onChange={setSenha} autoComplete="current-password" />
              <div className="flex items-center gap-2.5">
                <Checkbox id="manter" checked={manter} onCheckedChange={(v) => setManter(v === true)} />
                <Label htmlFor="manter" className="cursor-pointer text-sm font-normal">Manter conectado neste aparelho</Label>
              </div>
              {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}
              <Button type="submit" className="w-full" disabled={enviando || !emailLimpo || !senha}>
                {enviando && <Loader2 className="animate-spin" />} Entrar
              </Button>
              <button type="button" onClick={() => irPara("esqueci")}
                className="mx-auto block min-h-11 px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Esqueci minha senha
              </button>
            </form>
          )}
        </div>
        {/* Primeiro acesso, ajuda e quem ainda não tem acesso: a mesma orientação para todos */}
        <div className="mt-6 space-y-3 text-center text-sm leading-relaxed text-muted-foreground">
          <p>Recebeu uma senha provisória? Entre com ela. No primeiro acesso, o portal pede para você criar uma senha sua.</p>
          <p>Não consegue entrar? <a href={AJUDA} target="_blank" rel="noopener noreferrer" className="font-semibold text-menta-400 underline-offset-4 hover:underline">Fale com a Wise pelo WhatsApp</a></p>
          <p>Ainda não tem acesso? <Link to="/parceiros#cadastro" className="font-semibold text-menta-400 underline-offset-4 hover:underline">Cadastre a sua empresa</Link></p>
        </div>
      </div>
    </main>
  );
}
