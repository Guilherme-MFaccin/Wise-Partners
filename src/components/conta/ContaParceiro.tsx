import { useEffect, useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BadgeCheck, Camera, KeyRound, Loader2, LogOut, Mail, Phone, UserRound, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { MODO_VER_COMO, supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { SeletorAparencia } from "@/components/comum/Aparencia";
import { FotoPessoa, telefoneLegivel } from "@/components/hub/jornada/Consultor";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { TrocarSenha } from "@/components/conta/TrocarSenha";
import { useMeuParceiro } from "@/components/portal/dados";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toastErro } from "@/lib/erros";
import { mensagemErroAcesso } from "@/lib/senha";

// Minha conta de quem é de uma empresa parceira (27/12/2026): cada dado é uma linha que abre o que dá para mudar. E-mail confirma por um
// link; telefone, por um código no WhatsApp. No Ver como, nada muda: a conta é de outra pessoa.
type Aberto = "nome" | "email" | "telefone" | "senha" | null;

function Validado({ sim }: { sim: boolean }) {
  return sim ? <span className="inline-flex items-center gap-1.5 text-sm font-medium text-menta-400"><BadgeCheck className="size-4" aria-hidden />Validado</span>
    : <span className="inline-flex rounded-full bg-muted px-3 py-1.5 text-sm font-semibold">Validar</span>;
}

export function ContaParceiro() {
  const { perfil, recarregarPerfil, sair } = useAuth();
  const navigate = useNavigate();
  const { data: empresa } = useMeuParceiro();
  const [params, setParams] = useSearchParams();
  const [aberto, setAberto] = useState<Aberto>(() => (window.location.hash === "#senha" ? "senha" : null));

  // Voltou pelo link que foi para o e-mail
  const voltou = params.get("email") === "confirmar";
  const perfilId = perfil?.id;
  useEffect(() => {
    if (!voltou || !perfilId || MODO_VER_COMO) return;
    setParams({}, { replace: true });
    supabase.rpc("email_confirmar" as any).then(async ({ data, error }) => {
      if (error) return toastErro(error);
      await recarregarPerfil();
      if (data) toast.success("E-mail validado.");
      else toast.error("Este link não vale mais. Peça outro em E-mail.");
    });
  }, [voltou, perfilId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!perfil) return null;
  const fechar = () => setAberto(null);
  const abrir = (a: Aberto) => () => (MODO_VER_COMO ? toast.info("Você está vendo o portal como outra pessoa. A conta dela não muda por aqui.") : setAberto(a));

  return (
    <div className="max-w-2xl">
      <Cabecalho titulo="Minha conta" descricao="Os seus dados estão certos e validados?" />
      <div className="space-y-6">
        <Foto />
        <GrupoLinhas titulo="Seus dados">
          <Linha icone={UserRound} titulo="Nome" detalhe={perfil.nome} onClick={abrir("nome")} />
          <Linha icone={Mail} titulo="E-mail" detalhe={<span className="break-all">{perfil.email}</span>} direita={<Validado sim={!!perfil.email_validado_em} />} onClick={abrir("email")} />
          <Linha icone={Phone} titulo="Telefone" detalhe={perfil.telefone ? telefoneLegivel(perfil.telefone) : "Sem telefone"} direita={<Validado sim={!!perfil.telefone && !!perfil.telefone_validado_em} />} onClick={abrir("telefone")} />
          <Linha icone={KeyRound} titulo="Senha" detalhe="Trocar a senha de acesso" onClick={abrir("senha")} />
        </GrupoLinhas>
        {perfil.is_responsavel_parceiro && empresa?.tipo_parceria !== "cliente" && (!empresa?.parceiro_origem_id || !!empresa.select_desde) && (
          <GrupoLinhas titulo="A sua empresa">
            <Linha icone={UsersRound} titulo="Contas da minha empresa" detalhe="Você administra. Veja quantas indicações vieram de cada pessoa" to="/parceiro/contas" />
          </GrupoLinhas>
        )}
        <section aria-labelledby="t-aparencia">
          <h2 id="t-aparencia" className="mb-2 px-1 text-[0.9375rem] font-semibold">Aparência</h2>
          <SeletorAparencia className="w-full sm:w-auto" />
        </section>
        <Button variant="outline" onClick={async () => { await sair(); navigate("/login"); }}><LogOut aria-hidden /> Sair</Button>
      </div>

      <Dialogo aberto={aberto === "nome"} fechar={fechar} titulo="Nome" texto="É como a Wise e os seus clientes veem você."><FormNome pronto={fechar} /></Dialogo>
      <Dialogo aberto={aberto === "email"} fechar={fechar} titulo="E-mail" texto="É com ele que você entra no portal."><FormEmail /></Dialogo>
      <Dialogo aberto={aberto === "telefone"} fechar={fechar} titulo="Telefone" texto="A Wise manda um código no seu WhatsApp."><FormTelefone pronto={fechar} /></Dialogo>
      <Dialogo aberto={aberto === "senha"} fechar={fechar} titulo="Senha" texto="Use uma senha só sua, que você não usa em outro lugar."><div className="[&>form]:border-0 [&>form]:bg-transparent [&>form]:p-0 [&>form>div:first-child]:sr-only"><TrocarSenha /></div></Dialogo>
    </div>
  );
}

function Dialogo({ aberto, fechar, titulo, texto, children }: { aberto: boolean; fechar: () => void; titulo: string; texto: string; children: ReactNode }) {
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{titulo}</DialogTitle><DialogDescription>{texto}</DialogDescription></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function Foto() {
  const { perfil, recarregarPerfil } = useAuth();
  const { data: empresa } = useMeuParceiro();
  const enviar = useMutation({
    mutationFn: async (f: File) => {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error("Escolha uma imagem JPG, PNG ou WebP.");
      if (f.size > 5 * 1024 * 1024) throw new Error("A foto passa de 5 MB. Escolha uma menor.");
      const caminho = `perfis/${perfil!.id}/${Date.now()}.${f.type.split("/")[1].replace("jpeg", "jpg")}`;
      const up = await supabase.storage.from("logos").upload(caminho, f, { contentType: f.type });
      if (up.error) throw up.error;
      const { error } = await supabase.from("perfis").update({ foto_caminho: caminho } as never).eq("id", perfil!.id);
      if (error) throw error;
    },
    onSuccess: async () => { await recarregarPerfil(); toast.success("Foto atualizada."); },
    onError: toastErro,
  });
  return (
    <section aria-label="Você" className="flex flex-wrap items-center gap-4 sm:gap-5">
      {/* Sem foto própria, vale o logo da empresa */}
      <FotoPessoa key={perfil!.foto_caminho ?? empresa?.logo_caminho ?? "sem"} nome={perfil!.nome || perfil!.email} caminho={perfil!.foto_caminho ?? empresa?.logo_caminho}
        className={perfil!.foto_caminho ? "size-20 sm:size-24" : "size-20 bg-puro object-contain p-1.5 text-2xl text-neutral-900 sm:size-24"} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="break-words font-display text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-3xl">{perfil!.nome}</p>
        {empresa && <p className="mt-0.5 break-words text-[1.0625rem] text-muted-foreground">{empresa.nome_fantasia}</p>}
      </div>
      {!MODO_VER_COMO && (
        <Button variant="outline" asChild>
          <label className="cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
            {enviar.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />}{perfil!.foto_caminho ? "Trocar a foto" : "Pôr uma foto"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={enviar.isPending} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) enviar.mutate(f); }} />
          </label>
        </Button>
      )}
    </section>
  );
}

function FormNome({ pronto }: { pronto: () => void }) {
  const { perfil, recarregarPerfil } = useAuth();
  const [nome, setNome] = useState(perfil!.nome ?? "");
  const salvar = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("perfis").update({ nome: nome.trim() }).eq("id", perfil!.id); if (error) throw error; },
    onSuccess: async () => { await recarregarPerfil(); toast.success("Nome salvo."); pronto(); },
    onError: toastErro,
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) salvar.mutate(); }}>
      <div className="space-y-1.5"><Label htmlFor="mc-nome">Nome completo</Label><Input id="mc-nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} className="h-11" /></div>
      <DialogFooter><Button type="submit" disabled={!nome.trim() || nome.trim() === perfil!.nome || salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" aria-hidden />}Salvar</Button></DialogFooter>
    </form>
  );
}

function FormEmail() {
  const { perfil } = useAuth();
  const [email, setEmail] = useState(perfil!.email);
  const [enviado, setEnviado] = useState<string | null>(null);
  const novo = email.trim().toLowerCase();
  const mudou = novo !== perfil!.email.toLowerCase();
  const pedir = useMutation({
    mutationFn: async () => {
      const volta = `${window.location.origin}/parceiro/conta?email=confirmar`;
      const { error } = mudou ? await supabase.auth.updateUser({ email: novo }, { emailRedirectTo: volta })
        : await supabase.auth.signInWithOtp({ email: novo, options: { shouldCreateUser: false, emailRedirectTo: volta } });
      if (error) throw new Error(mensagemErroAcesso(error.message));
    },
    onSuccess: () => setEnviado(novo),
    onError: toastErro,
  });
  if (enviado) return (
    <p role="status" className="text-[0.9375rem] leading-relaxed">
      Abra o link que foi para <b className="break-all">{enviado}</b> neste mesmo navegador. {mudou ? "Até lá, o seu acesso continua com o e-mail atual. Se chegar um aviso no e-mail atual também, confirme nos dois." : "Ele mostra que o e-mail é seu."} Se não chegar em alguns minutos, olhe o spam.
    </p>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (/^\S+@\S+\.\S+$/.test(novo)) pedir.mutate(); }}>
      <div className="space-y-1.5"><Label htmlFor="mc-email">E-mail</Label><Input id="mc-email" type="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" /></div>
      <DialogFooter>
        {!mudou && perfil!.email_validado_em ? <Validado sim /> : (
          <Button type="submit" disabled={pedir.isPending || !/^\S+@\S+\.\S+$/.test(novo)}>{pedir.isPending && <Loader2 className="animate-spin" aria-hidden />}{mudou ? "Trocar e validar por e-mail" : "Validar por e-mail"}</Button>
        )}
      </DialogFooter>
    </form>
  );
}

const ERRO_CODIGO: Record<string, string> = {
  errado: "O código não confere. Olhe a última mensagem.", expirado: "O código venceu. Peça outro.", tentativas: "Foram muitas tentativas. Peça outro código.",
};
function FormTelefone({ pronto }: { pronto: () => void }) {
  const { perfil, recarregarPerfil } = useAuth();
  const [tel, setTel] = useState(perfil!.telefone ? telefoneLegivel(perfil!.telefone) : "");
  const [mandado, setMandado] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const digitos = tel.replace(/\D/g, "");
  const pedir = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("telefone_pedir_codigo" as any, { p_telefone: digitos }); if (error) throw error; },
    onSuccess: () => { setMandado(true); setCodigo(""); setErro(null); },
    onError: toastErro,
  });
  const confirmar = useMutation({
    mutationFn: async (c: string) => { const { data, error } = await supabase.rpc("telefone_confirmar" as any, { p_codigo: c }); if (error) throw error; return data as unknown as string; },
    onSuccess: async (r) => {
      if (r !== "ok") { setErro(ERRO_CODIGO[r] ?? "Não deu para confirmar."); setCodigo(""); return; }
      await recarregarPerfil(); toast.success("Telefone validado."); pronto();
    },
    onError: toastErro,
  });
  if (mandado) return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (codigo.length === 6) confirmar.mutate(codigo); }}>
      <div className="space-y-1.5">
        <Label htmlFor="mc-cod">Código que chegou no WhatsApp de {tel}</Label>
        <Input id="mc-cod" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} aria-invalid={!!erro} aria-describedby={erro ? "mc-cod-erro" : undefined}
          onChange={(e) => { const c = e.target.value.replace(/\D/g, ""); setCodigo(c); setErro(null); if (c.length === 6) confirmar.mutate(c); }} className="h-14 text-center text-2xl font-semibold tabular-nums tracking-[0.3em]" />
        {erro && <p id="mc-cod-erro" role="alert" className="text-sm text-destructive">{erro}</p>}
      </div>
      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={() => { setMandado(false); setErro(null); }}>Voltar e pedir outro</Button>
        <Button type="submit" disabled={codigo.length !== 6 || confirmar.isPending}>{confirmar.isPending && <Loader2 className="animate-spin" aria-hidden />}Validar</Button>
      </DialogFooter>
    </form>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (digitos.length >= 10) pedir.mutate(); }}>
      <div className="space-y-1.5"><Label htmlFor="mc-tel">Celular com DDD</Label><Input id="mc-tel" type="tel" inputMode="tel" autoComplete="tel-national" value={tel} onChange={(e) => setTel(e.target.value)} className="h-11" /></div>
      <DialogFooter><Button type="submit" disabled={digitos.length < 10 || pedir.isPending}>{pedir.isPending && <Loader2 className="animate-spin" aria-hidden />}Receber o código</Button></DialogFooter>
    </form>
  );
}
