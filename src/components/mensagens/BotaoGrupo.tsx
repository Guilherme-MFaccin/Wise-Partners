import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ExternalLink, Link2, Loader2, MessageCircle, Search, TriangleAlert, Unlink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toastErro } from "@/lib/erros";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { Convite } from "./CriarGrupoDialog";
import { linkWhatsApp, situacaoRobo, telefone, useEnviosRecentes, useLigarOportunidade, useRoboMensagens, useTodasConversas } from "./dados";

// Atalho para o grupo de WhatsApp de um lead, de um pedido de RFP ou de uma empresa, direto do cartão do funil.
// "Abrir a conversa" leva às Mensagens do portal em outra aba (para ler e responder pelo robô); "Abrir no WhatsApp"
// usa o link de convite do grupo, que abre o grupo no aplicativo de quem já está nele.

export type GrupoAtalho = { jid: string; nome: string | null; convite?: string | null; tipo?: "grupo" | "pessoa"; rotulo?: string };
export const linkConversa = (jid: string) => `/app/mensagens?g=${encodeURIComponent(jid)}`;

export function BotaoGrupo({ grupos, rotulo = "Grupo", className, extras }: {
  grupos: GrupoAtalho[]; rotulo?: string; className?: string;
  /** Ações a mais no menu (ex.: trocar o grupo do lead) */
  extras?: { rotulo: string; aoEscolher: () => void }[];
}) {
  const { cuidaDaRotina } = useAuth();
  if (!grupos.length || !cuidaDaRotina) return null;
  const [primeiro] = grupos;
  const temMenu = grupos.length > 1 || grupos.some((g) => g.convite) || !!extras?.length;
  const nome = (g: GrupoAtalho) => g.rotulo ?? g.nome ?? (g.tipo === "pessoa" ? "Conversa particular" : "Grupo");
  return (
    // O cartão é arrastável: o toque no botão não pode começar o arrasto
    <div className={cn("flex min-w-0 items-stretch", className)} onPointerDown={(e) => e.stopPropagation()}>
      <Button asChild size="sm" variant="outline" className={cn("h-8 min-w-0 flex-1 justify-start gap-1.5 px-2.5 text-xs", temMenu && "rounded-r-none border-r-0")}>
        <a href={linkConversa(primeiro.jid)} target="_blank" rel="noreferrer" draggable={false}
          aria-label={`Abrir a conversa ${nome(primeiro)} em outra aba`} title={nome(primeiro)}>
          <MessageCircle className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span className="truncate">{rotulo}</span>
        </a>
      </Button>
      {temMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" className="h-8 rounded-l-none px-2" aria-label="Mais opções do grupo de WhatsApp">
              <ChevronDown className="size-3.5" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            {grupos.map((g, i) => (
              <div key={g.jid}>
                {i > 0 && <DropdownMenuSeparator />}
                <DropdownMenuLabel className="truncate text-xs font-semibold">{nome(g)}</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <a href={linkConversa(g.jid)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Abrir a conversa no portal</a>
                </DropdownMenuItem>
                {g.convite && (
                  <DropdownMenuItem asChild>
                    <a href={g.convite} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /> Abrir no WhatsApp</a>
                  </DropdownMenuItem>
                )}
              </div>
            ))}
            {!!extras?.length && <DropdownMenuSeparator />}
            {extras?.map((x) => <DropdownMenuItem key={x.rotulo} onSelect={x.aoEscolher}><Link2 aria-hidden /> {x.rotulo}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

// Grupos de WhatsApp ativos de várias empresas de uma vez (cartões do RFP e do funil de parceiros). Só a Gestão vê.
export function useGruposDasEmpresas(parceiroIds: (string | null | undefined)[], ligado: boolean) {
  const ids = useMemo(() => [...new Set(parceiroIds.filter((x): x is string => !!x))].sort(), [parceiroIds]);
  return useQuery({
    queryKey: ["mensagens", "grupos-das-empresas", ids],
    enabled: ligado && ids.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_grupos" as any)
        .select("jid, nome, convite, tipo, parceiro_id").in("parceiro_id", ids).eq("tipo", "grupo").eq("ativo", true).order("nome").limit(500);
      if (error) throw error;
      const mapa = new Map<string, GrupoAtalho[]>();
      for (const g of (data ?? []) as any[]) {
        const lista = mapa.get(g.parceiro_id) ?? [];
        lista.push({ jid: g.jid, nome: g.nome, convite: g.convite, tipo: g.tipo });
        mapa.set(g.parceiro_id, lista);
      }
      return mapa;
    },
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Grupo do lead: ligar uma conversa que o robô já vê ou criar o grupo novo, que já nasce ligado ao lead
// ---------------------------------------------------------------------------------------------------------------
export type LeadDoGrupo = {
  id: string;
  cliente: { razao_social: string; contato_nome: string | null; telefone: string | null } | null;
  grupos: GrupoAtalho[];
};

function useAposLigar() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["oportunidades"] });
    qc.invalidateQueries({ queryKey: ["oportunidade"] });
    qc.invalidateQueries({ queryKey: ["tarefas-lista"] });
  };
}

function useCriarGrupoLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { indicacao: string; nome: string; descricao: string; participantes: string[] }) => {
      const { data, error } = await supabase.rpc("whatsapp_criar_grupo_lead" as any, {
        p_indicacao: v.indicacao, p_nome: v.nome, p_descricao: v.descricao, p_foto_caminho: null, p_participantes: v.participantes,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mensagens", "envios"] }),
    onError: toastErro,
  });
}

const numeroBR = (t: string | null | undefined) => {
  const d = String(t ?? "").replace(/\D/g, "");
  if (d.length < 10) return null;
  return d.length <= 11 ? `55${d}` : d;
};

export function GrupoDoLeadDialog({ lead, aberto, onOpenChange }: { lead: LeadDoGrupo; aberto: boolean; onOpenChange: (v: boolean) => void }) {
  const cliente = lead.cliente?.razao_social ?? "o cliente";
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[100dvh] max-w-lg overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Grupo de WhatsApp de {cliente}</DialogTitle>
          <DialogDescription>
            É no grupo que o cliente manda os dados e recebe o plano de ação. Com o grupo ligado, toda mensagem nova dele vira a tarefa de
            responder, e o lead parado há mais de 5 dias vira a tarefa de puxar a conversa.
          </DialogDescription>
        </DialogHeader>
        {aberto && <ConteudoGrupoDoLead lead={lead} aoFechar={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ConteudoGrupoDoLead({ lead, aoFechar }: { lead: LeadDoGrupo; aoFechar: () => void }) {
  const [aba, setAba] = useState(lead.grupos.length ? "ligar" : "criar");
  const desligar = useLigarOportunidade();
  const apos = useAposLigar();
  return (
    <div className="space-y-4">
      {lead.grupos.length > 0 && (
        <section aria-label="Conversas ligadas a este lead">
          <h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">Ligadas a este lead</h3>
          <ul className="divide-y divide-border rounded-[12px] border">
            {lead.grupos.map((g) => (
              <li key={g.jid} className="flex items-center justify-between gap-2 px-3 py-2">
                <a href={linkConversa(g.jid)} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 text-sm font-medium hover:underline">
                  <MessageCircle className="size-4 shrink-0 text-primary" aria-hidden /><span className="truncate">{g.nome ?? "Conversa"}</span>
                </a>
                <Button size="sm" variant="ghost" disabled={desligar.isPending}
                  onClick={() => desligar.mutate({ jid: g.jid, indicacao: null }, { onSuccess: () => { apos(); toast.success("Conversa desligada do lead."); } })}>
                  <Unlink /> Desligar
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Tabs value={aba} onValueChange={setAba}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="ligar">Escolher uma conversa</TabsTrigger>
          <TabsTrigger value="criar">Criar o grupo</TabsTrigger>
        </TabsList>
        <TabsContent value="ligar" className="mt-4"><LigarConversa lead={lead} aoFechar={aoFechar} /></TabsContent>
        <TabsContent value="criar" className="mt-4"><CriarGrupoLead lead={lead} /></TabsContent>
      </Tabs>
    </div>
  );
}

function LigarConversa({ lead, aoFechar }: { lead: LeadDoGrupo; aoFechar: () => void }) {
  const todas = useTodasConversas(true);
  const ligar = useLigarOportunidade();
  const apos = useAposLigar();
  const [busca, setBusca] = useState(lead.cliente?.razao_social?.split(" ")[0] ?? "");
  const ja = new Set(lead.grupos.map((g) => g.jid));
  const termo = busca.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const achadas = (todas.data ?? [])
    .filter((c) => !ja.has(c.jid))
    .filter((c) => !termo || `${c.nome ?? ""} ${c.numero ?? ""}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(termo))
    .sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === "grupo" ? -1 : 1))
    .slice(0, 30);
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="gl-busca">Nome do grupo ou número</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="gl-busca" value={busca} onChange={(e) => setBusca(e.target.value)} className="pl-9" placeholder="Ex.: Império, Odonto, 5544..." />
        </div>
      </div>
      {todas.isLoading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden /> Buscando as conversas</p>
      ) : todas.error ? (
        <p role="alert" className="text-sm text-destructive">Não consegui buscar as conversas agora. Tente de novo em instantes.</p>
      ) : !achadas.length ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma conversa com esse nome. Se o grupo ainda não existe, crie na outra aba. Se existe e não aparece, procure pelo celular em Mensagens.
        </p>
      ) : (
        <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-[12px] border">
          {achadas.map((c) => (
            <li key={c.jid} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{c.nome || telefone(c.numero) || "Sem nome"}</span>
                <span className="block text-xs text-muted-foreground">
                  {c.tipo === "grupo" ? "Grupo" : `Conversa particular${c.numero ? `, ${telefone(c.numero)}` : ""}`}
                  {c.situacao === "cliente" ? ". Ligada a outro lead" : ""}
                </span>
              </span>
              <Button size="sm" variant="outline" disabled={ligar.isPending}
                onClick={() => ligar.mutate({ jid: c.jid, indicacao: lead.id }, {
                  onSuccess: () => { apos(); toast.success(`${c.nome ?? "Conversa"} ligada a ${lead.cliente?.razao_social ?? "o lead"}.`); aoFechar(); },
                })}>
                <Link2 /> Ligar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CriarGrupoLead({ lead }: { lead: LeadDoGrupo }) {
  const cliente = lead.cliente?.razao_social ?? "Cliente";
  const [nome, setNome] = useState(`${cliente} | Wise Makers`.slice(0, 100));
  const [descricao, setDescricao] = useState(`Grupo da ${cliente} com a Wise Makers para o Diagnóstico Comercial 360: dados, plano de ação e próximos passos.`);
  const [time, setTime] = useState("");
  const [envioId, setEnvioId] = useState<string | null>(null);
  const robo = useRoboMensagens();
  const podeEnviar = situacaoRobo(robo.data) === "pronto";
  const criar = useCriarGrupoLead();
  const envios = useEnviosRecentes();
  const apos = useAposLigar();
  const envio = envioId ? envios.data?.find((e) => e.id === envioId) ?? null : null;
  const numeros = useMemo(() => time.split(/[,;\n]/).map((n) => n.replace(/\D/g, "")).filter(Boolean), [time]);
  const numeroRuim = numeros.some((n) => n.length < 10 || n.length > 15) || numeros.length > 5;
  const nomeOk = nome.trim().length >= 3 && nome.trim().length <= 100;

  // Grupo criado: o banco já ligou ao lead; a tela do funil se atualiza uma vez
  const avisado = useRef<string | null>(null);
  useEffect(() => {
    if (envio?.estado !== "feito" || avisado.current === envio.id) return;
    avisado.current = envio.id;
    apos();
  }, [envio, apos]);

  if (envioId) {
    const link = envio?.resultado?.convite as string | undefined;
    const contato = lead.cliente?.contato_nome ?? null;
    const numero = numeroBR(lead.cliente?.telefone);
    return (
      <div className="space-y-4" aria-live="polite">
        {!envio || envio.estado === "pendente" || envio.estado === "enviando" ? (
          <div className="flex items-center gap-3 rounded-[14px] bg-muted/50 p-4 text-sm">
            <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" aria-hidden />
            <span>{envio?.estado === "enviando" ? "O robô está criando o grupo no WhatsApp." : "Pedido na fila. O robô pega em poucos segundos."}</span>
          </div>
        ) : envio.estado === "erro" ? (
          <div role="alert" className="rounded-[14px] bg-destructive/10 p-4 text-sm">
            <p className="font-semibold text-destructive">O grupo não foi criado</p>
            <p className="mt-1 text-muted-foreground">{envio.erro ?? "O robô não contou o motivo."}</p>
            <Button className="mt-3" size="sm" variant="outline" onClick={() => setEnvioId(null)}>Tentar de novo</Button>
          </div>
        ) : (
          <>
            <p className="rounded-[14px] bg-primary/10 p-4 text-sm">
              <span className="font-semibold">Grupo criado e ligado ao lead.</span> A tarefa de criar o grupo foi fechada. Agora convide {contato ?? "o cliente"}.
            </p>
            {link ? (
              <>
                <Convite link={link} />
                {numero && (
                  <Button asChild variant="outline" className="w-full">
                    <a href={linkWhatsApp(numero, `Olá, ${(contato ?? "tudo bem").split(" ")[0]}! Criamos o grupo da ${cliente} com a Wise Makers para seguirmos com o diagnóstico por lá. Para entrar, é só tocar no link: ${link}`)}
                      target="_blank" rel="noreferrer">
                      <ExternalLink /> Mandar o convite para {contato?.split(" ")[0] ?? telefone(numero)}
                    </a>
                  </Button>
                )}
              </>
            ) : <p className="text-sm text-muted-foreground">O WhatsApp não devolveu o link de convite. Peça o link na conversa do grupo, em Mensagens.</p>}
          </>
        )}
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (!nomeOk || numeroRuim || !podeEnviar) return;
      criar.mutate({ indicacao: lead.id, nome: nome.trim(), descricao: descricao.trim(), participantes: numeros }, { onSuccess: setEnvioId });
    }}>
      <div className="space-y-1.5">
        <Label htmlFor="gl-nome">Nome do grupo</Label>
        <Input id="gl-nome" value={nome} maxLength={100} onChange={(e) => setNome(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="gl-descricao">Descrição</Label>
        <Textarea id="gl-descricao" value={descricao} maxLength={2000} rows={3} onChange={(e) => setDescricao(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="gl-time">Time da Wise que entra direto (opcional)</Label>
        <Input id="gl-time" value={time} onChange={(e) => setTime(e.target.value)} inputMode="tel" placeholder="5544999990000, 5544988887777" aria-invalid={numeroRuim} />
        <p className={numeroRuim ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
          {numeroRuim ? "Até 5 números, com DDI e DDD, por exemplo 5544999990000." : "O cliente entra pelo convite, que você manda pelo seu WhatsApp depois de criar."}
        </p>
      </div>
      {!podeEnviar && (
        <p className="flex items-start gap-2 rounded-[12px] bg-warning/10 p-3 text-sm text-warning">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> O robô precisa estar conectado, na versão 1.2 ou mais nova, para criar o grupo.
        </p>
      )}
      <DialogFooter>
        <Button type="submit" disabled={!nomeOk || numeroRuim || !podeEnviar || criar.isPending}>
          {criar.isPending && <Loader2 className="animate-spin" />} Criar o grupo
        </Button>
      </DialogFooter>
    </form>
  );
}
