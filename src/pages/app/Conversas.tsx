import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MessageCircle, Video, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { RegistroContatoDialog, type ConversaPendente } from "@/components/contato/RegistroContatoDialog";
import { toastErro } from "@/lib/erros";
import { dataHora, haQuanto } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Para conferir (04/12/2026, antes Conversas): o que chegou sozinho para a IA ler e a Gestão conferir. 05/12/2026: a lista de
// grupos e a conexão do robô saíram daqui e foram para Mensagens. Reuniões da Read AI (Meet e gravações pelo
// app de celular) e mensagens novas dos grupos de WhatsApp ligados. Só entra conversa do programa; o resto é descartado na chegada.
type Pendente = ConversaPendente & { origem: "readai" | "whatsapp" | "manual"; estado: "pendente" | "solicitacao"; empresa: string | null; created_at: string };
// Linha "Participantes: ..." que a função da Read AI escreve no começo do texto
const participantesDe = (texto: string | null) => /^Participantes: (.+)$/m.exec(texto ?? "")?.[1] ?? null;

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
    onSuccess: () => { toast.success(mensagem); qc.invalidateQueries({ queryKey: ["conversas"] }); qc.invalidateQueries({ queryKey: ["tarefas-lista"] }); },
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

// O WhatsApp (05/12/2026) mora em Mensagens: conversas, conexão do robô e o que entra no portal
function WhatsApp() {
  return (
    <section aria-labelledby="t-whats" className="rounded-[18px] border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="t-whats" className="text-lg font-semibold">WhatsApp</h3>
        <Button asChild size="sm" variant="outline"><Link to="/app/mensagens?conexao=1">Abrir a conexão</Link></Button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Grupos com "| Wise Partners" no nome e conversas com os contatos das empresas entram em Mensagens. Quando uma delas, ligada a uma empresa, para
        por 15 minutos, a IA lê e ela aparece aqui para conferir.
      </p>
    </section>
  );
}

export default function Conversas() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const pendentes = usePendentes();
  const navegar = useNavigate();
  const [aberta, setAberta] = useState<Pendente | null>(null);
  // Instalador antigo do robô abre /app/conversas#whatsapp: a conexão agora mora em Mensagens
  useEffect(() => { if (window.location.hash === "#whatsapp") navegar("/app/mensagens?conexao=1", { replace: true }); }, [navegar]);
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
      <Cabecalho titulo="Para conferir" descricao="Que reuniões e conversas com as empresas a IA já leu, e o que vai para a ficha de cada uma?" />
      <section aria-label="Para conferir">
        <Pendentes aoAbrir={setAberta} />
      </section>
      <Solicitacoes aoAceitar={setAberta} />
      <section aria-labelledby="t-conexoes" className="space-y-4">
        <h2 id="t-conexoes" className="text-[1.375rem] font-semibold tracking-[-0.019em]">De onde chegam</h2>
        <ReadAi />
        <WhatsApp />
      </section>
      <RegistroContatoDialog aberto={!!aberta} onOpenChange={(v) => !v && fechar()} parceiroIdInicial={aberta?.parceiro_id ?? null} conversa={aberta} />
    </div>
  );
}
