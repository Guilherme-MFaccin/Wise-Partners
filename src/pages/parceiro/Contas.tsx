import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { MODO_VER_COMO, supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { FotoPessoa } from "@/components/hub/jornada/Consultor";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { CampoSenhaProvisoria, CredenciaisCriadas } from "@/components/usuarios/SenhaProvisoria";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { convidarUsuario, redefinirSenhaUsuario } from "@/lib/convite";
import { ok, toastErro } from "@/lib/erros";
import { data as fmtData } from "@/lib/formato";
import { gerarSenha, MINIMO_SENHA_PROVISORIA } from "@/lib/senha";

// Contas da empresa (27/12/2026): uma conta por pessoa. A administradora vê quantas indicações vieram de cada uma e cuida dos acessos.
type Conta = {
  id: string; nome: string; email: string; foto_caminho: string | null; ativo: boolean; admin: boolean; eu: boolean; ultimo_acesso: string | null; indicacoes: number; fechadas: number;
};
type Contas = { contas: Conta[]; da_empresa: number; total: number };

export default function ContasEmpresa() {
  const { perfil } = useAuth();
  const admin = !!perfil?.is_responsavel_parceiro;
  const [aberta, setAberta] = useState<Conta | null>(null);
  const [nova, setNova] = useState(false);
  const q = useQuery({
    enabled: admin, queryKey: ["empresa-contas", perfil?.parceiro_id],
    queryFn: async () => ok<any>(await supabase.rpc("empresa_contas" as any)) as unknown as Contas,
  });
  const cabecalho = (
    <Cabecalho titulo="Contas da empresa" descricao="Quem acessa o portal e quantas indicações cada pessoa fez?"
      acoes={admin && !MODO_VER_COMO ? <Button onClick={() => setNova(true)}><UserPlus aria-hidden /> Criar conta</Button> : undefined} />
  );
  if (!admin) return <div className="max-w-3xl">{cabecalho}<Vazio titulo="Só a conta administradora vê esta tela">Fale com quem administra a conta da sua empresa.</Vazio></div>;
  const d = q.data;
  return (
    <div className="max-w-3xl">
      {cabecalho}
      {q.isLoading ? <EsqueletoTela blocos={["h-24", "h-64"]} rotulo="Carregando as contas" /> : q.error || !d ? <ErroCarga erro={q.error ?? "Não carregou."} aoTentar={() => q.refetch()} /> : (
        <div className="space-y-6">
          <p className="text-[1.0625rem] text-muted-foreground">
            <span className="block font-display text-5xl font-bold leading-none tracking-[-0.035em] text-foreground tabular-nums">{d.total}</span>
            <span className="mt-2 block">{d.total === 1 ? "indicação da empresa" : "indicações da empresa"}{d.da_empresa > 0 && `, ${d.da_empresa} pelo link ou pela Wise`}</span>
          </p>
          <GrupoLinhas>
            {d.contas.map((c) => (
              <Linha key={c.id} onClick={() => setAberta(c)} className={c.ativo ? undefined : "opacity-60"}
                frente={<FotoPessoa nome={c.nome || c.email} caminho={c.foto_caminho} className="size-11 text-sm" />}
                titulo={`${c.nome || c.email}${c.eu ? " (você)" : ""}`}
                detalhe={[c.admin && "Administradora", !c.ativo && "Desativada", !c.eu && (c.ultimo_acesso ? `Entrou em ${fmtData(c.ultimo_acesso)}` : "Ainda não entrou")].filter(Boolean).join(". ")}
                direita={<span><b className="block text-xl font-bold leading-tight tabular-nums">{c.indicacoes}</b><span className="text-xs text-muted-foreground">{c.indicacoes === 1 ? "indicação" : "indicações"}</span></span>} />
            ))}
          </GrupoLinhas>
          {d.contas.length === 1 && <p className="text-sm text-muted-foreground">Cada pessoa da sua empresa entra com a própria conta. Assim você sabe quem indicou.</p>}
        </div>
      )}
      <DialogoConta conta={aberta} fechar={() => setAberta(null)} />
      <DialogoNova aberto={nova} fechar={() => setNova(false)} />
    </div>
  );
}

function DialogoConta({ conta: c, fechar }: { conta: Conta | null; fechar: () => void }) {
  const qc = useQueryClient();
  const { recarregarPerfil } = useAuth();
  const [senha, setSenha] = useState<string | null>(null);
  const [passar, setPassar] = useState(false);
  const sair = () => { setSenha(null); setPassar(false); fechar(); };
  const acao = useMutation({
    mutationFn: async (a: "principal" | "acesso" | "senha") => {
      if (a === "senha") { const s = gerarSenha(); await redefinirSenhaUsuario(c!.id, s); return s; }
      const { error } = a === "principal" ? await supabase.rpc("definir_conta_principal" as any, { p_perfil: c!.id })
        : await supabase.rpc("definir_acesso_usuario_parceiro", { p_perfil: c!.id, p_ativo: !c!.ativo });
      if (error) throw error;
      return null;
    },
    onSuccess: async (s, a) => {
      if (s) return setSenha(s);
      toast.success(a === "principal" ? `${c!.nome} administra a conta da empresa agora.` : c!.ativo ? "Conta desativada." : "Conta reativada.");
      sair();
      if (a === "principal") await recarregarPerfil();
      qc.invalidateQueries({ queryKey: ["empresa-contas"] });
    },
    onError: toastErro,
  });
  const podeMexer = c && !c.eu && !MODO_VER_COMO;
  return (
    <Dialog open={!!c} onOpenChange={(v) => !v && sair()}>
      <DialogContent className="sm:max-w-md">
        {c && (
          <>
            <DialogHeader>
              <DialogTitle>{c.nome || c.email}</DialogTitle>
              <DialogDescription className="break-all">{c.email}</DialogDescription>
            </DialogHeader>
            {senha ? <CredenciaisCriadas email={c.email} senha={senha} /> : passar ? (
              <p className="text-[0.9375rem]">Só uma conta administra a empresa. Depois de passar para {c.nome}, você deixa de ver esta tela e de mudar as cores da marca.</p>
            ) : (
              <dl className="grid grid-cols-2 gap-4 text-[0.9375rem]">
                <div><dt className="text-muted-foreground">Indicações</dt><dd className="text-2xl font-bold tabular-nums">{c.indicacoes}</dd></div>
                <div><dt className="text-muted-foreground">Fechadas</dt><dd className="text-2xl font-bold tabular-nums">{c.fechadas}</dd></div>
              </dl>
            )}
            <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
              {senha ? <Button onClick={sair}>Pronto</Button> : passar ? (
                <>
                  <Button disabled={acao.isPending} onClick={() => acao.mutate("principal")}>{acao.isPending && <Loader2 className="animate-spin" aria-hidden />}Passar a administração</Button>
                  <Button variant="ghost" onClick={() => setPassar(false)}>Voltar</Button>
                </>
              ) : podeMexer ? (
                <>
                  {c.ativo && <Button variant="outline" onClick={() => setPassar(true)}>Tornar administradora</Button>}
                  {c.ativo && <Button variant="outline" disabled={acao.isPending} onClick={() => acao.mutate("senha")}>Criar uma senha nova</Button>}
                  <Button variant="outline" disabled={acao.isPending} onClick={() => acao.mutate("acesso")}>{c.ativo ? "Desativar a conta" : "Reativar a conta"}</Button>
                </>
              ) : <Button variant="outline" onClick={sair}>Fechar</Button>}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DialogoNova({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const { perfil } = useAuth();
  const qc = useQueryClient();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState(gerarSenha);
  const [criado, setCriado] = useState(false);
  const sair = () => { setNome(""); setEmail(""); setSenha(gerarSenha()); setCriado(false); fechar(); };
  const criar = useMutation({
    mutationFn: () => convidarUsuario({ nome: nome.trim(), email: email.trim().toLowerCase(), papel: "parceiro", parceiro_id: perfil!.parceiro_id, senha }),
    onSuccess: () => { setCriado(true); qc.invalidateQueries({ queryKey: ["empresa-contas"] }); },
    onError: toastErro,
  });
  const valido = nome.trim().length > 2 && /^\S+@\S+\.\S+$/.test(email.trim()) && senha.length >= MINIMO_SENHA_PROVISORIA;
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && sair()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{criado ? "Conta criada" : "Criar conta"}</DialogTitle>
          <DialogDescription>{criado ? `${nome.trim()} já pode entrar no portal.` : "Uma conta para cada pessoa da sua empresa. Ela troca a senha quando entrar."}</DialogDescription>
        </DialogHeader>
        {criado ? <><CredenciaisCriadas email={email.trim().toLowerCase()} senha={senha} /><DialogFooter><Button onClick={sair}>Pronto</Button></DialogFooter></> : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valido) criar.mutate(); }}>
            <div className="space-y-1.5"><Label htmlFor="nc-nome">Nome</Label><Input id="nc-nome" value={nome} onChange={(e) => setNome(e.target.value)} className="h-11" /></div>
            <div className="space-y-1.5"><Label htmlFor="nc-email">E-mail</Label><Input id="nc-email" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" /></div>
            <CampoSenhaProvisoria id="nc-senha" valor={senha} onChange={setSenha} />
            <DialogFooter><Button type="submit" disabled={!valido || criar.isPending}>{criar.isPending && <Loader2 className="animate-spin" aria-hidden />}Criar conta</Button></DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
