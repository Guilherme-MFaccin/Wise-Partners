import { useEffect, useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { MODO_VER_COMO, supabase } from "@/integrations/supabase/client";
import { mensagemErroAcesso, problemaSenhaPessoal } from "@/lib/senha";
import { CamposNovaSenha } from "@/components/conta/CamposNovaSenha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Senha provisória (17/12/2026): quem entra com a senha que recebeu da Wise vê uma janela para criar a própria senha.
// "Agora não" fecha a janela e deixa uma faixa no topo lembrando da troca, com o botão para abrir a janela de novo.
// A janela volta a abrir sozinha no próximo login (uma vez por aba). A troca também fica sempre em Minha conta, Senha.
const ADIADA = "wp_senha_adiada";

function foiAdiada() {
  try { return sessionStorage.getItem(ADIADA) === "1"; } catch { return false; }
}

export function AvisoSenhaProvisoria() {
  const { session, perfil } = useAuth();
  const provisoria = !MODO_VER_COMO && !!session?.user.user_metadata?.senha_provisoria && !!perfil;
  const [aberta, setAberta] = useState(false);

  useEffect(() => {
    if (provisoria && !foiAdiada()) setAberta(true);
  }, [provisoria]);

  if (!provisoria) return null;

  function adiar() {
    try { sessionStorage.setItem(ADIADA, "1"); } catch { /* sem armazenamento */ }
    setAberta(false);
  }

  return (
    <>
      <div role="status" className="border-b border-warning/40 bg-warning/15 px-4 py-2 text-sm sm:px-6">
        <p className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 gap-y-1">
          <KeyRound className="h-4 w-4 shrink-0 text-warning" aria-hidden />
          <span>Você ainda está com a senha provisória.</span>
          <button type="button" onClick={() => setAberta(true)}
            className="min-h-8 font-semibold text-warning underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Trocar agora
          </button>
        </p>
      </div>
      <JanelaNovaSenha aberta={aberta} nome={perfil?.nome} aoAdiar={adiar} aoSalvar={() => setAberta(false)} />
    </>
  );
}

function JanelaNovaSenha({ aberta, nome, aoAdiar, aoSalvar }: { aberta: boolean; nome?: string | null; aoAdiar: () => void; aoSalvar: () => void }) {
  const [nova, setNova] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const problema = problemaSenhaPessoal(nova, confirmacao);
    if (problema) return setErro(problema);
    setErro(null);
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: nova, data: { senha_provisoria: false } });
    setSalvando(false);
    if (error) return setErro(mensagemErroAcesso(error.message));
    setNova(""); setConfirmacao("");
    await supabase.auth.refreshSession();
    toast.success("Senha nova salva. Use ela nos próximos acessos.");
    aoSalvar();
  }

  const primeiro = nome?.split(" ")[0];
  return (
    <Dialog open={aberta} onOpenChange={(v) => { if (!v) aoAdiar(); }}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={salvar} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-menta-400" aria-hidden /> Crie a sua senha</DialogTitle>
            <DialogDescription>
              {primeiro ? `${primeiro}, você` : "Você"} entrou com a senha provisória que recebeu da Wise. Escolha uma senha só sua para os próximos acessos.
            </DialogDescription>
          </DialogHeader>
          <CamposNovaSenha nova={nova} confirmacao={confirmacao} onNova={setNova} onConfirmacao={setConfirmacao} />
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={aoAdiar}>Agora não</Button>
            <Button type="submit" disabled={salvando || !nova || !confirmacao}>
              {salvando && <Loader2 className="animate-spin" />} Salvar senha
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
