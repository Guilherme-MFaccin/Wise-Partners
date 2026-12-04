import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, MessageCircle, RefreshCw, Search, Video, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { ParceiroBusca } from "@/components/comum/ParceiroBusca";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RegistroContatoDialog, type ConversaPendente } from "@/components/contato/RegistroContatoDialog";
import { toastErro } from "@/lib/erros";
import { dataHora, haQuanto } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Conversas (04/12/2026): o que chegou sozinho para a IA ler e a Gestão conferir. Reuniões da Read AI (Meet e gravações pelo
// app de celular) e mensagens novas dos grupos de WhatsApp ligados. Só entra conversa do programa; o resto é descartado na chegada.
type Pendente = ConversaPendente & { origem: "readai" | "whatsapp" | "manual"; estado: "pendente" | "solicitacao"; empresa: string | null; created_at: string };
// Linha "Participantes: ..." que a função da Read AI escreve no começo do texto
const participantesDe = (texto: string | null) => /^Participantes: (.+)$/m.exec(texto ?? "")?.[1] ?? null;
type Grupo = { jid: string; nome: string; participantes: number | null; parceiro_id: string | null; ativo: boolean; visto_em: string; lido_ate: string | null };

function usePendentes() {
  return useQuery({
    queryKey: ["conversas", "pendentes"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("conversas_pendentes" as any);
      if (error) throw error;
      return (data ?? []) as Pendente[];
    },
  });
}

function useDescartar(mensagem: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("leituras_ia").update({ estado: "descartada" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(mensagem); qc.invalidateQueries({ queryKey: ["conversas"] }); },
    onError: toastErro,
  });
}

// Reuniões da Read AI que o portal não reconheceu como do programa: a Gestão decide. Recusar apaga a transcrição.
function Solicitacoes({ aoAceitar }: { aoAceitar: (c: Pendente) => void }) {
  const q = usePendentes();
  const recusar = useDescartar("Reunião recusada. A transcrição foi apagada.");
  const lista = (q.data ?? []).filter((c) => c.estado === "solicitacao");
  if (q.isLoading || q.error || !lista.length) return null;
  return (
    <section aria-labelledby="t-decidir">
      <h2 id="t-decidir" className="text-[1.375rem] font-semibold tracking-[-0.019em]">Reuniões para decidir</h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">
        Reuniões da Read AI que o portal não reconheceu como do programa. Aceite a que for, para conferir e salvar na ficha; recuse a que não for,
        e a transcrição é apagada. Sem decisão, elas saem sozinhas em 30 dias.
      </p>
      <ul className="space-y-2">
        {lista.map((c) => (
          <li key={c.id} className="flex flex-col gap-3 rounded-[14px] border border-white/10 bg-card p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">{c.titulo ?? "Reunião"}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{c.ocorrida_em ? dataHora(c.ocorrida_em) : haQuanto(c.created_at)}</p>
              {participantesDe(c.texto) && <p className="mt-0.5 break-words text-sm text-muted-foreground">Com {participantesDe(c.texto)}</p>}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => aoAceitar(c)}>É do programa</Button>
              <Button size="sm" variant="ghost" disabled={recusar.isPending} onClick={() => recusar.mutate(c.id)}><X /> Não é</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Pendentes({ aoAbrir }: { aoAbrir: (c: Pendente) => void }) {
  const q = usePendentes();
  const descartar = useDescartar("Conversa descartada.");
  const lista = (q.data ?? []).filter((c) => c.estado === "pendente");
  if (q.isLoading) return <Carregando />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  if (!lista.length) return <Vazio titulo="Nada para conferir">Quando uma reunião da Read AI ou um grupo de WhatsApp ligado tiver conversa nova do programa, ela aparece aqui já lida pela IA.</Vazio>;
  return (
    <ul className="space-y-3">
      {lista.map((c) => (
        <li key={c.id} className="flex flex-col gap-3 rounded-[14px] border border-white/10 bg-card p-4 sm:flex-row sm:items-center">
          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", c.origem === "whatsapp" ? "bg-menta-500/15 text-menta-400" : "bg-white/10 text-foreground")} aria-hidden>
            {c.origem === "whatsapp" ? <MessageCircle className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words font-semibold">{c.titulo ?? "Conversa"}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {c.origem === "whatsapp" ? "WhatsApp" : "Read AI"} · {c.ocorrida_em ? dataHora(c.ocorrida_em) : haQuanto(c.created_at)} · {c.empresa ?? "empresa a definir"}
            </p>
            {c.resultado?.leitura?.resumo && <p className="mt-1 line-clamp-2 text-sm">{c.resultado.leitura.resumo}</p>}
            {!c.resultado?.leitura && <Pilula tom="alerta" className="mt-1">{c.resultado?.erro ? "A IA não conseguiu ler" : "A IA ainda não leu"}</Pilula>}
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => aoAbrir(c)}>Conferir</Button>
            <Button size="sm" variant="ghost" disabled={descartar.isPending} onClick={() => descartar.mutate(c.id)}><X /> Descartar</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ReadAi() {
  const q = useQuery({
    queryKey: ["conversas", "readai"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leituras_ia").select("created_at").eq("origem", "readai").order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      return data?.[0]?.created_at as string | undefined;
    },
  });
  return (
    <section aria-labelledby="t-readai" className="rounded-[18px] border border-white/10 bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="t-readai" className="text-lg font-semibold">Read AI</h3>
        {q.data ? <Pilula tom="menta">Última reunião: {haQuanto(q.data)}</Pilula> : <Pilula>Nenhuma reunião recebida ainda</Pilula>}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Toda reunião do Meet e gravação presencial pelo app da Read AI chega aqui. A que o portal reconhece como do programa (algum participante é
        contato de uma empresa do portal, tem e-mail do domínio dela, ou tem "Wise Partners" ou "[WP]" no título) já vem lida pela IA em Para conferir.
        As outras ficam em Reuniões para decidir, sem a IA ler, até você aceitar ou recusar.
      </p>
    </section>
  );
}

function WhatsApp() {
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const robo = useQuery({
    queryKey: ["conversas", "robo"], refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_robo" as any).select("ultimo_sinal, grupos_vistos").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data as { ultimo_sinal: string | null; grupos_vistos: number | null } | null;
    },
  });
  const grupos = useQuery({
    queryKey: ["conversas", "grupos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_grupos" as any).select("*").order("ativo", { ascending: false }).order("nome");
      if (error) throw error;
      return (data ?? []) as unknown as Grupo[];
    },
  });
  const mudar = useMutation({
    mutationFn: async (v: { jid: string; dados: Partial<Pick<Grupo, "ativo" | "parceiro_id">> }) => {
      const { error } = await supabase.from("whatsapp_grupos" as any).update(v.dados).eq("jid", v.jid);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["conversas", "grupos"] }),
    onError: toastErro,
  });
  const ler = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("whatsapp-ler", { body: {} });
      if (error) throw error;
      return data as { lidos: { grupo: string; mensagens: number }[] };
    },
    onSuccess: (r) => {
      toast.success(r.lidos.length ? `${r.lidos.length} grupo(s) lidos. Confira em Para conferir.` : "Nenhuma mensagem nova nos grupos ligados.");
      qc.invalidateQueries({ queryKey: ["conversas"] });
    },
    onError: toastErro,
  });
  const online = !!robo.data?.ultimo_sinal && Date.now() - new Date(robo.data.ultimo_sinal).getTime() < 20 * 60_000;
  const termo = busca.trim().toLowerCase();
  const lista = useMemo(() => (grupos.data ?? []).filter((g) => !termo || g.nome.toLowerCase().includes(termo)), [grupos.data, termo]);
  const ligados = (grupos.data ?? []).filter((g) => g.ativo).length;

  return (
    <section aria-labelledby="t-whats" className="rounded-[18px] border border-white/10 bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="t-whats" className="text-lg font-semibold">WhatsApp</h3>
        {robo.data?.ultimo_sinal
          ? <Pilula tom={online ? "menta" : "alerta"}>{online ? "Robô ligado" : `Robô parado desde ${haQuanto(robo.data.ultimo_sinal)}`}</Pilula>
          : <Pilula>Robô ainda não conectado</Pilula>}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        O robô roda no computador da Wise e só lê. Ligue abaixo os grupos do programa: as mensagens dos outros grupos e das conversas particulares
        nunca saem do computador. Quando a conversa de um grupo ligado para por 15 minutos, a IA lê e o grupo aparece em Para conferir; até você conferir, as mensagens novas entram no mesmo cartão.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar grupo" aria-label="Buscar grupo" className="pl-9" />
        </div>
        <Button variant="outline" disabled={ler.isPending || !ligados} onClick={() => ler.mutate()}>
          {ler.isPending ? <Loader2 className="animate-spin" /> : <RefreshCw />} Ler mensagens novas agora
        </Button>
      </div>
      {grupos.isLoading ? <Carregando /> : grupos.error ? <ErroCarga erro={grupos.error} aoTentar={() => grupos.refetch()} /> : !grupos.data?.length ? (
        <p className="mt-4 text-sm text-muted-foreground">Os grupos aparecem aqui assim que o robô se conectar pela primeira vez.</p>
      ) : (
        <ul className="mt-4 divide-y divide-white/5">
          {lista.map((g) => (
            <li key={g.jid} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                <Switch checked={g.ativo} onCheckedChange={(v) => mudar.mutate({ jid: g.jid, dados: { ativo: v } })} aria-label={`Ler o grupo ${g.nome}`} />
                <span className="min-w-0">
                  <span className="block break-words font-medium">{g.nome}</span>
                  <span className="block text-xs text-muted-foreground">
                    {g.participantes ? `${g.participantes} pessoas` : "Grupo"}{g.ativo && g.lido_ate ? ` · lido até ${dataHora(g.lido_ate)}` : ""}
                  </span>
                </span>
              </label>
              {g.ativo && (
                <div className="sm:w-64">
                  <ParceiroBusca valor={g.parceiro_id} onChange={(v) => mudar.mutate({ jid: g.jid, dados: { parceiro_id: v } })} placeholder="Empresa do grupo (opcional)" />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Conversas() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const pendentes = usePendentes();
  const [aberta, setAberta] = useState<Pendente | null>(null);
  // Link da tarefa (?id=) abre a conversa direto
  useEffect(() => {
    const id = params.get("id");
    if (id && pendentes.data) {
      const c = pendentes.data.find((x) => x.id === id);
      if (c) setAberta(c);
    }
  }, [params, pendentes.data]);
  const fechar = () => { setAberta(null); if (params.get("id")) setParams({}, { replace: true }); };

  if (!isParcerias) return <div><Cabecalho titulo="Conversas" /><Vazio titulo="Sem permissão">Só a Gestão confere as conversas.</Vazio></div>;
  return (
    <div className="space-y-8">
      <Cabecalho titulo="Conversas" descricao="Que reuniões e mensagens do programa chegaram, e o que a IA tirou de cada uma para a ficha?" />
      <Solicitacoes aoAceitar={setAberta} />
      <section aria-labelledby="t-conferir">
        <h2 id="t-conferir" className="mb-3 text-[1.375rem] font-semibold tracking-[-0.019em]">Para conferir</h2>
        <Pendentes aoAbrir={setAberta} />
      </section>
      <section aria-labelledby="t-conexoes" className="space-y-4">
        <h2 id="t-conexoes" className="text-[1.375rem] font-semibold tracking-[-0.019em]">De onde chegam</h2>
        <ReadAi />
        <WhatsApp />
      </section>
      <RegistroContatoDialog aberto={!!aberta} onOpenChange={(v) => !v && fechar()} parceiroIdInicial={aberta?.parceiro_id ?? null} conversa={aberta} />
    </div>
  );
}
