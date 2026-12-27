import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { CadastroCompleto } from "@/components/config/DetalheCadastro";
import { Escolha } from "@/components/kit/Escolha";
import { TextoPronto } from "@/components/kit/TextoPronto";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { convidarUsuario } from "@/lib/convite";
import { toastErro } from "@/lib/erros";
import { gerarSenha } from "@/lib/senha";
import { numeroWhatsApp } from "@/lib/whatsapp";

export type Modo = "cliente" | "comunidade" | "parceiro";
export const modoDe = (c: Pick<CadastroCompleto, "cliente_grupo" | "interesses">): Modo => c.cliente_grupo ? "cliente"
  : (c.interesses ?? []).includes("ser_parceiro") || !(c.interesses ?? []).length ? "parceiro" : "comunidade";
const primeiroNome = (n: string) => n.trim().split(/\s+/)[0];

export function useEmpresasDoGrupo() {
  return useQuery({
    queryKey: ["empresas-grupo", "nomes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("empresas_grupo").select("id, nome").order("ordem");
      if (error) throw error;
      return (data ?? []) as { id: string; nome: string }[];
    },
  });
}

type Acesso = { nome: string; email: string; whatsapp: string; senha: string; parceiroId: string; modo: Modo; erro?: string; jaTinha?: boolean };
function mensagem(a: Acesso) {
  const depois = { parceiro: "Lá você aceita os termos e faz uma prova rápida (há seis aulas curtas para ajudar). Passou, o seu link para indicar sai na hora.",
    cliente: "A primeira tela é a Comunidade Wise Partners, com as empresas do ecossistema e o espaço da sua empresa.",
    comunidade: "Lá você conhece as empresas da Comunidade Wise Partners e monta a página da sua." }[a.modo];
  return `Olá, ${primeiroNome(a.nome)}! Seu acesso ao Portal Wise Partners está pronto. Entre em ${window.location.origin}/login com o e-mail ${a.email} e a senha provisória ${a.senha}. No primeiro acesso, o portal pede para você criar a sua senha. ${depois}`;
}

// Aprovar um cadastro da página: escolhe como a empresa entra, cria a conta com senha provisória e entrega a mensagem pronta
export function AprovarCadastro({ cadastro: c, fechar, aoAprovar }: { cadastro: CadastroCompleto | null; fechar: () => void; aoAprovar: () => void }) {
  const [acesso, setAcesso] = useState<Acesso | null>(null);
  return (
    <>
      {c && <Escolher key={c.id} c={c} fechar={fechar} aoCriar={(a) => { setAcesso(a); fechar(); aoAprovar(); }} />}
      <Dialog open={!!acesso} onOpenChange={(v) => !v && setAcesso(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto">
          {acesso && (<>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {!acesso.erro && <CheckCircle2 className="size-5 text-menta-400" aria-hidden />}
                {acesso.erro ? "Empresa adicionada, falta o acesso" : acesso.jaTinha ? "Parceiro aprovado" : "Acesso criado"}
              </DialogTitle>
              <DialogDescription>
                {acesso.erro ? `A conta não foi criada: ${acesso.erro} Crie em Usuários.`
                  : acesso.jaTinha ? "A empresa já entrava no portal. O mesmo login agora abre a área do parceiro. Avise pelo WhatsApp."
                  : "Mande a mensagem agora. A senha não fica guardada: se fechar sem copiar, gere outra em Usuários."}
              </DialogDescription>
            </DialogHeader>
            {!acesso.erro && !acesso.jaTinha && (
              <TextoPronto titulo="Mensagem pronta" texto={mensagem(acesso)} rotulo="Copiar mensagem" className="shadow-none">
                {numeroWhatsApp(acesso.whatsapp) && (
                  <Button asChild variant="outline" className="min-h-11 w-full">
                    <a href={`https://wa.me/${numeroWhatsApp(acesso.whatsapp)}?text=${encodeURIComponent(mensagem(acesso))}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Enviar pelo WhatsApp</a>
                  </Button>
                )}
              </TextoPronto>
            )}
            <DialogFooter><Button asChild variant="ghost"><Link to={`/app/parceiros/${acesso.parceiroId}`}>Abrir a ficha da empresa</Link></Button></DialogFooter>
          </>)}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Escolher({ c, fechar, aoCriar }: { c: CadastroCompleto; fechar: () => void; aoCriar: (a: Acesso) => void }) {
  const grupo = useEmpresasDoGrupo();
  const semTermo = !c.termo_versao;
  const [modo, setModo] = useState<Modo>(() => (modoDe(c) === "parceiro" && semTermo ? "comunidade" : modoDe(c)));
  const [empresaGrupo, setEmpresaGrupo] = useState(c.empresas_grupo?.[0] ?? "");
  const [criando, setCriando] = useState(false);

  async function criar() {
    setCriando(true);
    try {
      const { data, error } = modo === "parceiro" ? await supabase.rpc("aprovar_cadastro_landing", { p_id: c.id })
        : await supabase.rpc("aprovar_cadastro_comunidade" as any, { p_id: c.id, p_cliente_grupo: modo === "cliente", p_empresa_grupo: modo === "cliente" ? empresaGrupo : null });
      if (error) throw error;
      const r = data as unknown as { parceiro_id: string; ja_tem_acesso?: boolean };
      const base = { nome: c.nome, email: c.email, whatsapp: c.whatsapp, parceiroId: r.parceiro_id, modo };
      if (r.ja_tem_acesso) return aoCriar({ ...base, senha: "", jaTinha: true });
      const senha = gerarSenha();
      try {
        await convidarUsuario({ email: c.email, nome: c.nome, papel: "parceiro", parceiro_id: r.parceiro_id, is_responsavel_parceiro: true, senha });
        aoCriar({ ...base, senha });
      } catch (e) { aoCriar({ ...base, senha: "", erro: e instanceof Error ? e.message : String(e) }); }
    } catch (e) { toastErro(e); } finally { setCriando(false); }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !criando && fechar()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Como {c.empresa} entra?</DialogTitle>
          <DialogDescription>A conta de {c.nome} sai com uma senha provisória, para você mandar pelo WhatsApp.</DialogDescription>
        </DialogHeader>
        <Escolha rotulo="Como a empresa entra" valor={modo} aoMudar={(v) => setModo(v as Modo)} opcoes={[
          ...(semTermo ? [] : [{ valor: "parceiro", titulo: "Parceiro", detalhe: "Vai indicar clientes. Aceita os termos e faz a prova no portal." }]),
          { valor: "cliente", titulo: "Cliente da Wise", detalhe: "Entra como Aspirante: contrata na Comunidade desde já e pode indicar depois." },
          { valor: "comunidade", titulo: "Empresa da Comunidade", detalhe: "Só aparece na vitrine." },
        ]} />
        {modo === "cliente" && (
          <div className="space-y-1.5">
            <Label htmlFor="empresa-grupo">Cliente de qual empresa do grupo</Label>
            <Select value={empresaGrupo} onValueChange={setEmpresaGrupo}>
              <SelectTrigger id="empresa-grupo"><SelectValue placeholder="Escolha" /></SelectTrigger>
              <SelectContent>{(grupo.data ?? []).map((g) => <SelectItem key={g.id} value={g.id}>{g.nome}</SelectItem>)}</SelectContent>
            </Select>
            <p className="text-[0.8125rem] text-muted-foreground">Confirme o contrato ativo antes.</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={fechar} disabled={criando}>Voltar</Button>
          <Button onClick={criar} disabled={criando || (modo === "cliente" && !empresaGrupo)}>{criando && <Loader2 className="animate-spin" />} Criar o acesso</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
