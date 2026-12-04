import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ParceiroBusca } from "@/components/comum/ParceiroBusca";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { gerarFotoPadrao } from "./fotoPadrao";
import { linkWhatsApp, textoConvite, useContatosDaEmpresa, useCriarGrupo, useEnviosRecentes } from "./dados";

export type Empresa = { id: string; nome_fantasia: string; logo_caminho: string | null };
export function useEmpresa(id: string | null) {
  return useQuery({
    queryKey: ["mensagens", "empresa", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("parceiros").select("id, nome_fantasia, logo_caminho").eq("id", id!).maybeSingle();
      if (error) throw error;
      return data as Empresa | null;
    },
  });
}

// Pré-visualização da foto padrão, refeita quando muda a empresa ou o nome
export function useFotoPadrao(empresa: string, logoCaminho: string | null | undefined, ligado = true) {
  const [foto, setFoto] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    if (!ligado || !empresa.trim()) { setFoto(null); return; }
    let vivo = true;
    let url: string | null = null;
    const t = window.setTimeout(() => {
      gerarFotoPadrao({ empresa, logoCaminho }).then((blob) => {
        if (!vivo) return;
        url = URL.createObjectURL(blob);
        setFoto({ blob, url });
      }).catch(() => vivo && setFoto(null));
    }, 250);
    return () => { vivo = false; window.clearTimeout(t); if (url) URL.revokeObjectURL(url); };
  }, [empresa, logoCaminho, ligado]);
  return foto;
}

// Link de convite com botão de copiar
export function Convite({ link }: { link: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-[12px] bg-muted/60 p-2 pl-3">
      <span className="min-w-0 flex-1 truncate font-mono text-[0.8125rem]">{link}</span>
      <Button size="sm" variant="outline" onClick={() => {
        void navigator.clipboard.writeText(link).then(() => { setCopiado(true); toast.success("Link de convite copiado."); window.setTimeout(() => setCopiado(false), 1600); });
      }}>
        {copiado ? <Check /> : <Copy />} {copiado ? "Copiado" : "Copiar"}
      </Button>
    </div>
  );
}

// Convite para cada contato da empresa, pelo WhatsApp de quem está no portal (ninguém é adicionado ao grupo sem querer)
export function ConvidarContatos({ parceiroId, empresa, link }: { parceiroId: string | null; empresa: string | null; link: string }) {
  const contatos = useContatosDaEmpresa(parceiroId);
  if (!parceiroId) return <p className="text-sm text-muted-foreground">Copie o link e mande para as pessoas da empresa. Elas entram quando tocarem nele.</p>;
  if (contatos.isLoading) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden /> Buscando os contatos da empresa</p>;
  if (contatos.error) return <p className="text-sm text-muted-foreground">Não consegui buscar os contatos agora. Copie o link e mande para as pessoas da empresa.</p>;
  if (!contatos.data?.length) return <p className="text-sm text-muted-foreground">A ficha da empresa não tem contato com WhatsApp. Copie o link e mande para as pessoas da empresa.</p>;
  return (
    <div>
      <p className="text-sm text-muted-foreground">Mande o convite pelo seu WhatsApp. A mensagem já vai escrita; é só tocar em enviar.</p>
      <ul className="mt-2 divide-y divide-border rounded-[12px] border">
        {contatos.data.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="min-w-0 truncate text-sm font-medium">{c.nome}</span>
            <Button asChild size="sm" variant="outline">
              <a href={linkWhatsApp(c.numero, textoConvite(c.nome, empresa, link))} target="_blank" rel="noreferrer">
                <ExternalLink /> Mandar convite
              </a>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CriarGrupoDialog({ aberto, onOpenChange, podeEnviar, aoCriado }: {
  aberto: boolean; onOpenChange: (v: boolean) => void; podeEnviar: boolean; aoCriado?: (jid: string) => void;
}) {
  const [parceiro, setParceiro] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [nomeMexido, setNomeMexido] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [descricaoMexida, setDescricaoMexida] = useState(false);
  const [usarFoto, setUsarFoto] = useState(true);
  const [time, setTime] = useState("");
  const [envioId, setEnvioId] = useState<string | null>(null);
  const empresa = useEmpresa(parceiro);
  const criar = useCriarGrupo();
  const envios = useEnviosRecentes();
  const envio = envioId ? envios.data?.find((e) => e.id === envioId) ?? null : null;
  const nomeEmpresa = empresa.data?.nome_fantasia ?? null;
  const foto = useFotoPadrao(nomeEmpresa ?? nome.replace(/\s*\|\s*wise\s+partners\s*$/i, ""), empresa.data?.logo_caminho, aberto && usarFoto && !envioId);

  // Empresa escolhida: o nome e a descrição seguem o padrão, enquanto a pessoa não escreveu os dela
  useEffect(() => {
    if (!nomeEmpresa) return;
    if (!nomeMexido) setNome(`${nomeEmpresa} | Wise Partners`);
    if (!descricaoMexida) setDescricao(`Grupo da ${nomeEmpresa} com a Wise Makers no programa Wise Partners.`);
  }, [nomeEmpresa, nomeMexido, descricaoMexida]);

  const limpar = () => {
    setParceiro(null); setNome(""); setNomeMexido(false); setDescricao(""); setDescricaoMexida(false); setUsarFoto(true); setTime(""); setEnvioId(null);
  };
  const fechar = (v: boolean) => { onOpenChange(v); if (!v) window.setTimeout(limpar, 200); };
  const numeros = useMemo(() => time.split(/[,;\n]/).map((n) => n.replace(/\D/g, "")).filter(Boolean), [time]);
  const numeroRuim = numeros.some((n) => n.length < 10 || n.length > 15);
  const nomeOk = nome.trim().length >= 3 && nome.trim().length <= 100;

  const enviar = () => {
    criar.mutate(
      { nome: nome.trim(), parceiro, descricao: descricao.trim(), imagem: usarFoto ? foto?.blob ?? null : null, participantes: numeros },
      { onSuccess: (id) => setEnvioId(id) },
    );
  };

  // Grupo criado: avisa a tela uma vez só (para ela abrir a conversa do grupo novo)
  const avisado = useRef<string | null>(null);
  const jidCriado = envio?.estado === "feito" ? (envio.resultado?.jid as string | undefined) : undefined;
  useEffect(() => {
    if (!jidCriado || avisado.current === jidCriado) return;
    avisado.current = jidCriado;
    aoCriado?.(jidCriado);
  }, [jidCriado, aoCriado]);

  return (
    <Dialog open={aberto} onOpenChange={fechar}>
      <DialogContent className="max-h-[100dvh] max-w-lg overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Criar grupo no WhatsApp</DialogTitle>
          <DialogDescription>
            O grupo é criado só com o número da Wise. As pessoas da empresa entram pelo link de convite: ninguém é adicionado sem querer, o que
            diminui o risco de o WhatsApp bloquear o número.
          </DialogDescription>
        </DialogHeader>

        {!envioId ? (
          <form id="form-criar-grupo" className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (nomeOk && !numeroRuim) enviar(); }}>
            <div className="space-y-1.5">
              <Label>Empresa</Label>
              <ParceiroBusca valor={parceiro} onChange={setParceiro} placeholder="Escolha a empresa (opcional)" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cg-nome">Nome do grupo</Label>
              <Input id="cg-nome" value={nome} maxLength={100} onChange={(e) => { setNome(e.target.value); setNomeMexido(true); }} placeholder="Empresa | Wise Partners" />
              <p className="text-xs text-muted-foreground">Com "| Wise Partners" no fim, o portal reconhece o grupo como do programa.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cg-descricao">Descrição</Label>
              <Textarea id="cg-descricao" value={descricao} maxLength={2000} rows={3} onChange={(e) => { setDescricao(e.target.value); setDescricaoMexida(true); }} />
            </div>
            <div className="flex items-start gap-4 rounded-[14px] bg-muted/50 p-3">
              {usarFoto ? (
                foto ? <img src={foto.url} alt="Foto padrão do grupo" className="size-20 shrink-0 rounded-full" />
                  : <span className="grid size-20 shrink-0 place-items-center rounded-full bg-muted"><Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden /></span>
              ) : null}
              <label className="flex flex-1 cursor-pointer items-start justify-between gap-3">
                <span>
                  <span className="block text-sm font-medium">Foto padrão do programa</span>
                  <span className="block text-xs text-muted-foreground">Feita com o logo da empresa. No WhatsApp, aparece em círculo.</span>
                </span>
                <Switch checked={usarFoto} onCheckedChange={setUsarFoto} aria-label="Usar a foto padrão do programa" />
              </label>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cg-time">Time da Wise que entra direto (opcional)</Label>
              <Input id="cg-time" value={time} onChange={(e) => setTime(e.target.value)} inputMode="tel" placeholder="5544999990000, 5544988887777" aria-invalid={numeroRuim} />
              <p className={numeroRuim ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                {numeroRuim ? "Algum número está incompleto. Use DDI e DDD, por exemplo 5544999990000."
                  : "Até 5 números, com DDI e DDD. Só gente do time: as empresas entram pelo convite."}
              </p>
            </div>
            {!podeEnviar && (
              <p className="flex items-start gap-2 rounded-[12px] bg-warning/10 p-3 text-sm text-warning">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> O robô precisa estar conectado, na versão 1.2 ou mais nova, para criar o grupo.
              </p>
            )}
          </form>
        ) : (
          <div className="space-y-4" aria-live="polite">
            {!envio || envio.estado === "pendente" || envio.estado === "enviando" ? (
              <div className="flex items-center gap-3 rounded-[14px] bg-muted/50 p-4 text-sm">
                <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" aria-hidden />
                <span>{envio?.estado === "enviando" ? "O robô está criando o grupo no WhatsApp." : "Pedido na fila. O robô pega em poucos segundos."}</span>
              </div>
            ) : envio.estado === "erro" ? (
              <div role="alert" className="rounded-[14px] bg-destructive/10 p-4 text-sm">
                <p className="font-semibold text-destructive">O grupo não foi criado</p>
                <p className="mt-1">{envio.erro}</p>
              </div>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold"><Check className="size-4 text-menta-300" aria-hidden /> Grupo criado: {envio.resultado?.nome ?? nome}</p>
                {Array.isArray(envio.resultado?.avisos) && envio.resultado!.avisos.length > 0 && (
                  <p className="rounded-[12px] bg-warning/10 p-3 text-sm text-warning">Faltou: {envio.resultado!.avisos.join("; ")}.</p>
                )}
                {envio.resultado?.convite ? (
                  <>
                    <Convite link={envio.resultado.convite} />
                    <ConvidarContatos parceiroId={parceiro} empresa={nomeEmpresa} link={envio.resultado.convite} />
                  </>
                ) : <p className="text-sm text-muted-foreground">O WhatsApp não devolveu o link de convite. Peça de novo na conversa do grupo, em Convite.</p>}
              </>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {!envioId ? (
            <>
              <Button variant="outline" onClick={() => fechar(false)}>Cancelar</Button>
              <Button type="submit" form="form-criar-grupo" disabled={!podeEnviar || !nomeOk || numeroRuim || criar.isPending || (usarFoto && !foto && !!nome.trim())}>
                {criar.isPending && <Loader2 className="animate-spin" />} Criar grupo
              </Button>
            </>
          ) : envio?.estado === "erro" ? (
            <>
              <Button variant="outline" onClick={() => fechar(false)}>Fechar</Button>
              <Button onClick={() => setEnvioId(null)}>Revisar e tentar de novo</Button>
            </>
          ) : (
            <Button onClick={() => fechar(false)}>{envio?.estado === "feito" ? "Concluir" : "Fechar e acompanhar depois"}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
