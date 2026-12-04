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

type Robo = {
  ultimo_sinal: string | null; grupos_vistos: number | null; conexao: "aguardando_qr" | "conectado" | "desconectado" | null;
  conexao_em: string | null; qr: string | null; qr_em: string | null; numero: string | null;
};
const recente = (quando: string | null, ms: number) => !!quando && Date.now() - new Date(quando).getTime() < ms;
// 5544999990000 vira +55 44 99999-0000; outro formato fica como veio
function telefone(n: string) {
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(n);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : `+${n}`;
}

// Código QR desenhado no navegador a partir do texto que o robô mandou (a biblioteca só carrega quando precisa)
function CodigoQr({ valor }: { valor: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    import("qrcode").then((m) => m.toDataURL(valor, { margin: 1, width: 480, errorCorrectionLevel: "L" }))
      .then((u) => { if (vivo) setSrc(u); }).catch(() => { if (vivo) setSrc(null); });
    return () => { vivo = false; };
  }, [valor]);
  return (
    <div className={cn("grid size-56 shrink-0 place-items-center rounded-[14px] p-2", src ? "bg-puro" : "bg-muted/60")}>
      {src ? <img src={src} alt="Código QR para conectar o WhatsApp ao robô" className="size-full" /> : <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />}
    </div>
  );
}

// Conexão do robô com o WhatsApp: código QR para ler com o celular, ou o número conectado
function ConexaoWhatsApp({ robo, online }: { robo: Robo | null; online: boolean }) {
  if (!robo?.ultimo_sinal) {
    return <p className="mt-4 rounded-[14px] bg-muted/50 p-4 text-sm">Para começar, rode o instalador do robô no computador da Wise. Logo depois, o código para conectar o WhatsApp aparece aqui.</p>;
  }
  if (!online) {
    return <p className="mt-4 rounded-[14px] bg-muted/50 p-4 text-sm">O robô parou no computador da Wise. Confira se o computador está ligado e com internet: o robô volta sozinho.</p>;
  }
  if (robo.conexao === "conectado") {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        Conectado{robo.numero ? <> ao número <span className="font-medium text-foreground">{telefone(robo.numero)}</span></> : null}
        {robo.conexao_em ? ` desde ${dataHora(robo.conexao_em)}` : ""}. Para trocar de número, desconecte o aparelho "Wise Partners" no celular e um código novo aparece aqui.
      </p>
    );
  }
  const valido = !!robo.qr && recente(robo.qr_em, 70_000);
  return (
    <div className="mt-4 flex flex-col items-center gap-5 rounded-[14px] border border-white/10 bg-muted/30 p-4 sm:flex-row sm:items-start sm:p-5">
      {valido ? <CodigoQr valor={robo.qr!} /> : (
        <div className="grid size-56 shrink-0 place-items-center rounded-[14px] bg-muted/60 p-4 text-center text-sm text-muted-foreground">
          <span><Loader2 className="mx-auto mb-2 size-5 animate-spin" aria-hidden />Gerando um código novo</span>
        </div>
      )}
      <div className="min-w-0 text-sm">
        <p className="text-base font-semibold">Conecte o WhatsApp</p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>No celular, abra o WhatsApp.</li>
          <li>Toque em Configurações (iPhone) ou nos três pontos (Android) e em Aparelhos conectados.</li>
          <li>Toque em Conectar um aparelho e aponte a câmera para o código.</li>
        </ol>
        <p className="mt-3 text-muted-foreground">O código muda a cada poucos segundos e esta tela acompanha sozinha.</p>
      </div>
    </div>
  );
}

function WhatsApp() {
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const robo = useQuery({
    queryKey: ["conversas", "robo"],
    // Esperando a leitura do código: confere a cada 3 segundos, para o código novo e o "conectado" aparecerem logo
    refetchInterval: (q) => (q.state.data?.conexao === "conectado" ? 60_000 : 3_000),
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_robo" as any)
        .select("ultimo_sinal, grupos_vistos, conexao, conexao_em, qr, qr_em, numero").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data as unknown as Robo | null;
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
  const online = recente(robo.data?.ultimo_sinal ?? null, 20 * 60_000);
  const conectado = online && robo.data?.conexao === "conectado";
  // Quando o robô manda a lista de grupos (logo depois de conectar e a cada 10 minutos), a lista da tela se atualiza
  const gruposVistos = robo.data?.grupos_vistos ?? null;
  useEffect(() => { if (gruposVistos != null) qc.invalidateQueries({ queryKey: ["conversas", "grupos"] }); }, [gruposVistos, robo.data?.ultimo_sinal, qc]);
  // O instalador do robô abre /app/conversas#whatsapp: rola até o código QR
  useEffect(() => {
    if (window.location.hash === "#whatsapp" && robo.isSuccess) document.getElementById("whatsapp")?.scrollIntoView({ block: "start" });
  }, [robo.isSuccess]);
  const termo = busca.trim().toLowerCase();
  const lista = useMemo(() => (grupos.data ?? []).filter((g) => !termo || g.nome.toLowerCase().includes(termo)), [grupos.data, termo]);
  const ligados = (grupos.data ?? []).filter((g) => g.ativo).length;

  return (
    <section id="whatsapp" aria-labelledby="t-whats" className="scroll-mt-24 rounded-[18px] border border-white/10 bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="t-whats" className="text-lg font-semibold">WhatsApp</h3>
        {!robo.data?.ultimo_sinal ? <Pilula>Robô ainda não instalado</Pilula>
          : !online ? <Pilula tom="alerta">{`Robô parado desde ${haQuanto(robo.data.ultimo_sinal)}`}</Pilula>
          : conectado ? <Pilula tom="menta">Conectado</Pilula>
          : <Pilula tom="alerta">Esperando conectar</Pilula>}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        O robô roda no computador da Wise. Ele só envia o que a Gestão pede em Mensagens; sozinho, não responde ninguém. Ligue abaixo os grupos do programa: as mensagens dos outros grupos e das conversas particulares
        nunca saem do computador. Grupo com "| Wise Partners" no nome é ligado sozinho, com a empresa preenchida quando o nome bate. Quando a conversa de um grupo ligado para por 15 minutos, a IA lê e o grupo aparece em Para conferir; até você conferir, as mensagens novas entram no mesmo cartão.
      </p>
      {!robo.isLoading && !robo.error && <ConexaoWhatsApp robo={robo.data ?? null} online={online} />}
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
