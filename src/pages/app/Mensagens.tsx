import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowUp, Camera, ChevronLeft, Clock, History, Link2, Loader2, Plus, RefreshCw, Search, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FotoGrupo } from "@/components/mensagens/FotoGrupo";
import { ConvidarContatos, Convite, CriarGrupoDialog, useEmpresa, useFotoPadrao } from "@/components/mensagens/CriarGrupoDialog";
import {
  situacaoRobo, usePedirHistorico, useReconectar, versaoAoMenos, VERSAO_HISTORICO, useEnviarMensagem, useEnviosRecentes, useFotos, useGruposMensagens, useMensagensDoGrupo, useModoRapido, useNomesDoTime,
  usePedirConvite, useRoboMensagens, useTrocarFoto, type Envio, type GrupoMensagens, type Mensagem, type SituacaoRobo,
} from "@/components/mensagens/dados";
import { cn } from "@/lib/utils";

// Mensagens (04/12/2026): a conversa dos grupos de WhatsApp do programa dentro do portal. A Gestão lê o que as empresas
// mandaram e o que saiu do número da Wise, responde, cria grupos (só com link de convite) e troca a foto do grupo.

const hora = (d: string) => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
function dia(d: string) {
  const data = new Date(d);
  const hoje = new Date();
  const ontem = new Date(); ontem.setDate(hoje.getDate() - 1);
  if (data.toDateString() === hoje.toDateString()) return "Hoje";
  if (data.toDateString() === ontem.toDateString()) return "Ontem";
  return data.toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(data.getFullYear() !== hoje.getFullYear() ? { year: "numeric" } : {}) });
}
function quandoCurto(d: string | null) {
  if (!d) return "";
  const data = new Date(d);
  if (data.toDateString() === new Date().toDateString()) return hora(d);
  const r = dia(d);
  return r === "Ontem" ? r : data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
const semSufixo = (nome: string) => nome.replace(/\s*\|\s*wise\s+partners\s*$/i, "");

// Última mensagem vista em cada grupo, só neste navegador (marca os grupos com novidade)
const CHAVE_VISTAS = "mensagens.vistas";
function lerVistas(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(CHAVE_VISTAS) || "{}"); } catch { return {}; }
}
function gravarVista(jid: string, quando: string) {
  try { localStorage.setItem(CHAVE_VISTAS, JSON.stringify({ ...lerVistas(), [jid]: quando })); } catch { /* sem armazenamento */ }
}

const AVISOS: Record<Exclude<SituacaoRobo, "pronto">, string> = {
  sem_robo: "O robô do WhatsApp ainda não foi instalado no computador da Wise. Sem ele, nada chega nem sai.",
  parado: "O robô parou no computador da Wise. As mensagens novas chegam e os envios saem quando ele voltar: confira se o computador está ligado e com internet.",
  desconectado: "O robô está sem conexão com o WhatsApp. Leia o código QR em Conversas para conectar de novo.",
  antigo: "O robô do computador da Wise está numa versão que só lê. Para enviar e criar grupos, instale a versão 1.2.",
};
function AvisoRobo({ situacao }: { situacao: SituacaoRobo }) {
  if (situacao === "pronto") return null;
  return (
    <div role="status" className="mb-4 flex flex-col gap-2 rounded-[14px] bg-warning/10 p-3 text-sm text-warning sm:flex-row sm:items-center sm:justify-between">
      <span className="flex items-start gap-2"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{AVISOS[situacao]}</span>
      <Button asChild size="sm" variant="outline" className="shrink-0"><Link to="/app/conversas#whatsapp">Ver o robô</Link></Button>
    </div>
  );
}

function ListaGrupos({ grupos, fotos, envios, selecionado, aoEscolher, vistas }: {
  grupos: GrupoMensagens[]; fotos: Map<string, string | null> | undefined; envios: Envio[]; selecionado: string | null;
  aoEscolher: (jid: string) => void; vistas: Record<string, string>;
}) {
  const [busca, setBusca] = useState("");
  const termo = busca.trim().toLowerCase();
  const lista = grupos.filter((g) => !termo || g.nome.toLowerCase().includes(termo) || (g.empresa ?? "").toLowerCase().includes(termo));
  // Grupos pedidos no portal que ainda não existem (na fila, sendo criados ou que deram errado nas últimas 2 horas)
  const criando = envios.filter((e) => e.tipo === "criar_grupo" && (e.estado !== "feito") && (e.estado !== "erro" || Date.now() - new Date(e.created_at).getTime() < 2 * 3_600_000));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar grupo ou empresa" aria-label="Buscar grupo ou empresa" className="pl-9" />
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Grupos">
        {criando.map((e) => (
          <li key={e.id} className="flex items-center gap-3 px-3 py-3">
            <FotoGrupo nome={e.dados?.nome ?? "Grupo"} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{e.dados?.nome ?? "Grupo novo"}</span>
              <span className={cn("flex items-center gap-1 text-xs", e.estado === "erro" ? "text-destructive" : "text-muted-foreground")}>
                {e.estado === "erro" ? <><AlertCircle className="size-3" aria-hidden /> Não foi criado: {e.erro}</>
                  : <><Loader2 className="size-3 animate-spin" aria-hidden /> {e.estado === "enviando" ? "Criando no WhatsApp" : "Na fila para criar"}</>}
              </span>
            </span>
          </li>
        ))}
        {lista.map((g) => {
          const novidade = !!g.ultima_em && !g.ultima_de_mim && (!vistas[g.jid] || vistas[g.jid] < g.ultima_em) && g.jid !== selecionado;
          return (
            <li key={g.jid}>
              <button type="button" onClick={() => aoEscolher(g.jid)} aria-current={g.jid === selecionado ? "true" : undefined}
                className={cn("flex w-full items-center gap-3 px-3 py-3 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none",
                  g.jid === selecionado && "bg-muted")}>
                <FotoGrupo url={fotos?.get(g.jid)} nome={g.nome} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate", novidade ? "font-semibold" : "font-medium")}>{semSufixo(g.nome)}</span>
                    <span className={cn("shrink-0 text-xs tabular-nums", novidade ? "font-semibold text-menta-200" : "text-muted-foreground")}>{quandoCurto(g.ultima_em)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="line-clamp-1 min-w-0 flex-1 text-[0.8125rem] text-muted-foreground">
                      {g.ultima_texto ? <>{g.ultima_de_mim ? "Você" : g.ultima_autor ?? "Alguém"}: {g.ultima_texto}</> : g.empresa ?? "Sem mensagens ainda"}
                    </span>
                    {novidade && <span className="size-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Mensagem nova</span></span>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {!lista.length && !criando.length && <li className="p-6 text-center text-sm text-muted-foreground">Nenhum grupo com "{busca}".</li>}
      </ul>
    </div>
  );
}

// Um item da conversa: mensagem guardada ou pedido de envio que ainda não virou mensagem
type Item = { tipo: "mensagem"; m: Mensagem } | { tipo: "envio"; e: Envio };

function Bolha({ item, nomes, aoReenviar }: { item: Item; nomes: Map<string, string> | undefined; aoReenviar: (texto: string) => void }) {
  if (item.tipo === "envio") {
    const e = item.e;
    const erro = e.estado === "erro";
    return (
      <div className="flex flex-col items-end">
        <div className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-[6px] px-3.5 py-2 text-[0.9375rem] leading-snug sm:max-w-[70%]",
          erro ? "border border-destructive/50 bg-destructive/10" : "bg-primary/60 text-primary-foreground")}>{e.texto}</div>
        <span className={cn("mt-1 flex items-center gap-1 text-[0.6875rem]", erro ? "text-destructive" : "text-muted-foreground")}>
          {erro ? (
            <>
              <AlertCircle className="size-3" aria-hidden /> Não saiu: {e.erro}.
              <button type="button" className="font-semibold underline underline-offset-2" onClick={() => aoReenviar(e.texto ?? "")}>Tentar de novo</button>
            </>
          ) : e.estado === "feito" ? <>Enviada, chegando aqui</>
            : <><Clock className="size-3" aria-hidden /> {e.estado === "enviando" ? "Enviando" : "Na fila"}</>}
        </span>
      </div>
    );
  }
  const m = item.m;
  if (m.de_mim) {
    const quem = m.enviada_por ? `${nomes?.get(m.enviada_por) ?? "alguém do time"} pelo portal` : "Você, pelo WhatsApp";
    return (
      <div className="flex flex-col items-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-[6px] bg-primary px-3.5 py-2 text-[0.9375rem] leading-snug text-primary-foreground sm:max-w-[70%]">{m.texto}</div>
        <span className="mt-1 text-[0.6875rem] text-muted-foreground">{quem} · {hora(m.enviada_em)}</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start">
      <div className="max-w-[85%] rounded-[18px] rounded-bl-[6px] bg-muted px-3.5 py-2 sm:max-w-[70%]">
        <p className="text-xs font-semibold text-menta-200">{m.autor ?? (m.autor_numero ? `+${m.autor_numero}` : "Alguém")}</p>
        <p className={cn("whitespace-pre-wrap break-words text-[0.9375rem] leading-snug", m.tipo !== "texto" && "italic text-muted-foreground")}>{m.texto}</p>
      </div>
      <span className="mt-1 text-[0.6875rem] text-muted-foreground">{hora(m.enviada_em)}</span>
    </div>
  );
}

function Compositor({ jid, podeEnviar, situacao, texto, setTexto }: {
  jid: string; podeEnviar: boolean; situacao: SituacaoRobo; texto: string; setTexto: (t: string) => void;
}) {
  const enviar = useEnviarMensagem();
  const campo = useRef<HTMLTextAreaElement>(null);
  // O campo cresce com o texto, até umas seis linhas
  useLayoutEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [texto]);
  const mandar = () => {
    const t = texto.trim();
    if (!t || enviar.isPending) return;
    enviar.mutate({ jid, texto: t }, { onSuccess: () => { setTexto(""); campo.current?.focus(); } });
  };
  if (!podeEnviar) {
    return (
      <p className="border-t p-3 text-center text-sm text-muted-foreground">
        {situacao === "antigo" ? "Para responder daqui, instale a versão 1.2 do robô." : "Para responder daqui, o robô precisa estar ligado e conectado."}
      </p>
    );
  }
  return (
    <form className="flex items-end gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); mandar(); }}>
      <label htmlFor="msg-texto" className="sr-only">Mensagem</label>
      <textarea id="msg-texto" ref={campo} rows={1} value={texto} maxLength={4000} onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); } }}
        placeholder="Mensagem para o grupo"
        className="min-h-10 flex-1 resize-none rounded-[20px] border border-input bg-background px-4 py-2 text-[0.9375rem] leading-snug placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      <Button type="submit" size="icon" className="size-10 shrink-0 rounded-full" disabled={!texto.trim() || enviar.isPending} aria-label="Enviar">
        {enviar.isPending ? <Loader2 className="animate-spin" /> : <ArrowUp />}
      </Button>
    </form>
  );
}

function ConviteDialog({ grupo, envios, aberto, onOpenChange, podeEnviar }: {
  grupo: GrupoMensagens; envios: Envio[]; aberto: boolean; onOpenChange: (v: boolean) => void; podeEnviar: boolean;
}) {
  const pedir = usePedirConvite();
  const ultimo = [...envios].reverse().find((e) => e.tipo === "convite" && e.grupo_jid === grupo.jid);
  const esperando = ultimo && (ultimo.estado === "pendente" || ultimo.estado === "enviando");
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[100dvh] max-w-lg overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Convite do grupo</DialogTitle>
          <DialogDescription>Quem tocar no link entra no grupo. Mande para as pessoas da empresa, em vez de adicionar cada uma.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {grupo.convite ? <Convite link={grupo.convite} /> : <p className="text-sm text-muted-foreground">O portal ainda não tem o link deste grupo.</p>}
          {esperando && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden /> Buscando o link no WhatsApp</p>}
          {ultimo?.estado === "erro" && <p role="alert" className="text-sm text-destructive">Não deu para buscar o link: {ultimo.erro}</p>}
          {grupo.convite && <ConvidarContatos parceiroId={grupo.parceiro_id} empresa={grupo.empresa} link={grupo.convite} />}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" disabled={!podeEnviar || pedir.isPending || !!esperando} onClick={() => pedir.mutate(grupo.jid)}>
            {pedir.isPending ? <Loader2 className="animate-spin" /> : <Link2 />} {grupo.convite ? "Buscar o link de novo" : "Buscar o link"}
          </Button>
          <Button onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FotoDialog({ grupo, fotoAtual, envios, aberto, onOpenChange, podeEnviar }: {
  grupo: GrupoMensagens; fotoAtual: string | null | undefined; envios: Envio[]; aberto: boolean; onOpenChange: (v: boolean) => void; podeEnviar: boolean;
}) {
  const empresa = useEmpresa(grupo.parceiro_id);
  const nova = useFotoPadrao(empresa.data?.nome_fantasia ?? grupo.empresa ?? semSufixo(grupo.nome), empresa.data?.logo_caminho, aberto && !empresa.isLoading);
  const trocar = useTrocarFoto();
  const ultimo = [...envios].reverse().find((e) => e.tipo === "foto_grupo" && e.grupo_jid === grupo.jid);
  const esperando = ultimo && (ultimo.estado === "pendente" || ultimo.estado === "enviando");
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[100dvh] max-w-lg overflow-y-auto sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Foto do grupo</DialogTitle>
          <DialogDescription>Troque a foto atual pela foto padrão do programa, feita com o logo da empresa.</DialogDescription>
        </DialogHeader>
        <div className="flex items-start justify-center gap-6 sm:gap-10">
          <figure className="text-center">
            <FotoGrupo url={fotoAtual} nome={grupo.nome} className="size-28" />
            <figcaption className="mt-2 text-xs text-muted-foreground">Agora</figcaption>
          </figure>
          <figure className="text-center">
            {nova ? <img src={nova.url} alt="Foto padrão do programa para este grupo" className="size-28 rounded-full" />
              : <span className="grid size-28 place-items-center rounded-full bg-muted"><Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden /></span>}
            <figcaption className="mt-2 text-xs text-muted-foreground">Padrão do programa</figcaption>
          </figure>
        </div>
        {esperando && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden /> O robô está trocando a foto</p>}
        {ultimo?.estado === "erro" && <p role="alert" className="text-sm text-destructive">A foto não foi trocada: {ultimo.erro}</p>}
        {ultimo?.estado === "feito" && Date.now() - new Date(ultimo.feito_em ?? ultimo.created_at).getTime() < 10 * 60_000 && (
          <p className="text-sm text-muted-foreground">Foto trocada. A nova aparece aqui na próxima volta do robô, em até 10 minutos.</p>
        )}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          <Button disabled={!podeEnviar || !nova || trocar.isPending || !!esperando}
            onClick={() => nova && trocar.mutate({ jid: grupo.jid, imagem: nova.blob }, { onSuccess: () => toast.success("Pedido feito. O robô troca a foto em poucos segundos.") })}>
            {trocar.isPending ? <Loader2 className="animate-spin" /> : <Camera />} Usar a foto padrão
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Mensagens anteriores: pede ao celular as 50 de antes da mais antiga que o portal tem (o celular precisa estar com internet)
function Anteriores({ jid, envios, podeHistorico }: { jid: string; envios: Envio[]; podeHistorico: boolean }) {
  const pedir = usePedirHistorico();
  const ultimo = [...envios].reverse().find((e) => e.tipo === "historico" && e.grupo_jid === jid);
  const esperando = !!ultimo && (ultimo.estado === "pendente" || ultimo.estado === "enviando");
  const recemPedido = !!ultimo && ultimo.estado === "feito" && Date.now() - new Date(ultimo.feito_em ?? ultimo.created_at).getTime() < 90_000;
  if (!podeHistorico) return <p className="mb-3 text-center text-xs text-muted-foreground">Para buscar mensagens anteriores, o robô precisa estar conectado, na versão 1.3.</p>;
  return (
    <div className="mb-3 flex flex-col items-center gap-1 text-center">
      <Button variant="outline" size="sm" className="rounded-full" disabled={pedir.isPending || esperando || recemPedido} onClick={() => pedir.mutate(jid)}>
        {pedir.isPending || esperando || recemPedido ? <Loader2 className="animate-spin" /> : <History />} Carregar mensagens anteriores
      </Button>
      {(esperando || recemPedido) && <span className="text-xs text-muted-foreground" aria-live="polite">Pedindo ao celular. Elas aparecem aqui em alguns segundos.</span>}
      {ultimo?.estado === "erro" && <span role="alert" className="text-xs text-destructive">Não deu para buscar: {ultimo.erro}</span>}
    </div>
  );
}

// Grupo ainda sem mensagens no portal: o histórico recente só vem ao conectar o aparelho de novo (código QR)
function ReconectarHistorico({ podeHistorico }: { podeHistorico: boolean }) {
  const reconectar = useReconectar();
  const navegar = useNavigate();
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div className="max-w-sm space-y-3">
        <History className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <p className="font-semibold">Ainda não há mensagens deste grupo no portal</p>
        <p className="text-sm text-muted-foreground">
          As novas entram sozinhas. Para trazer as conversas dos últimos meses de todos os grupos ligados, reconecte o WhatsApp: o celular manda o
          histórico recente na hora em que o aparelho é conectado.
        </p>
        {podeHistorico ? (
          <AlertDialog>
            <AlertDialogTrigger asChild><Button variant="outline"><RefreshCw /> Reconectar e trazer o histórico</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reconectar o WhatsApp?</AlertDialogTitle>
                <AlertDialogDescription>
                  O robô desconecta o aparelho "Wise Partners" e um código QR novo aparece em Conversas. Leia com o celular, como na primeira vez.
                  Ao conectar, o celular manda as conversas recentes e o portal guarda as dos grupos ligados, até 120 dias. Enquanto isso, nada é
                  enviado nem recebido pelo portal.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Agora não</AlertDialogCancel>
                <AlertDialogAction disabled={reconectar.isPending}
                  onClick={() => reconectar.mutate(undefined, { onSuccess: () => { toast.success("Pedido feito. Em alguns segundos o código QR aparece aqui."); navegar("/app/conversas#whatsapp"); } })}>
                  Reconectar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : <p className="text-xs text-muted-foreground">Para isso, o robô precisa estar conectado, na versão 1.3.</p>}
      </div>
    </div>
  );
}

function Conversa({ grupo, foto, envios, podeEnviar, podeHistorico, situacao, aoVoltar }: {
  grupo: GrupoMensagens; foto: string | null | undefined; envios: Envio[]; podeEnviar: boolean; podeHistorico: boolean; situacao: SituacaoRobo; aoVoltar: () => void;
}) {
  const mensagens = useMensagensDoGrupo(grupo.jid);
  const nomes = useNomesDoTime();
  const [texto, setTexto] = useState("");
  const [dialogo, setDialogo] = useState<"convite" | "foto" | null>(null);
  const rolagem = useRef<HTMLDivElement>(null);
  const noFim = useRef(true);

  const itens = useMemo<Item[]>(() => {
    const lista: Item[] = (mensagens.data ?? []).map((m) => ({ tipo: "mensagem" as const, m }));
    const ids = new Set((mensagens.data ?? []).map((m) => m.id));
    // Pedidos de mensagem deste grupo que ainda não chegaram como mensagem (ou deram errado)
    for (const e of envios) {
      if (e.tipo !== "mensagem" || e.grupo_jid !== grupo.jid) continue;
      if (e.estado === "feito" && (!e.mensagem_id || ids.has(e.mensagem_id) || Date.now() - new Date(e.feito_em ?? e.created_at).getTime() > 5 * 60_000)) continue;
      if (e.estado === "erro" && Date.now() - new Date(e.created_at).getTime() > 86_400_000) continue;
      lista.push({ tipo: "envio", e });
    }
    const quando = (i: Item) => (i.tipo === "mensagem" ? i.m.enviada_em : i.e.created_at);
    return lista.sort((a, b) => quando(a).localeCompare(quando(b)));
  }, [mensagens.data, envios, grupo.jid]);

  // Acompanha o fim da conversa quando chega mensagem nova, a não ser que a pessoa tenha subido para ler. Quando entram
  // mensagens anteriores no alto, mantém no lugar o que a pessoa estava lendo.
  const primeira = itens[0] ? (itens[0].tipo === "mensagem" ? itens[0].m.id : itens[0].e.id) : null;
  const antes = useRef<{ primeira: string | null; altura: number }>({ primeira: null, altura: 0 });
  useLayoutEffect(() => {
    const el = rolagem.current;
    if (!el) return;
    if (noFim.current) el.scrollTop = el.scrollHeight;
    else if (antes.current.primeira && primeira !== antes.current.primeira) el.scrollTop += el.scrollHeight - antes.current.altura;
    antes.current = { primeira, altura: el.scrollHeight };
  }, [itens.length, primeira]);
  useEffect(() => { noFim.current = true; setTexto(""); }, [grupo.jid]);

  let diaAnterior = "";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b px-2 py-2 sm:px-3">
        <Button variant="ghost" size="icon" className="shrink-0 md:hidden" onClick={aoVoltar} aria-label="Voltar para os grupos"><ChevronLeft /></Button>
        <FotoGrupo url={foto} nome={grupo.nome} tamanho="sm" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[0.9375rem] font-semibold">{grupo.nome}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {[grupo.empresa, grupo.participantes ? `${grupo.participantes} pessoas` : null].filter(Boolean).join(" · ") || "Grupo do programa"}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setDialogo("convite")}><Link2 /><span className="hidden sm:inline">Convite</span><span className="sr-only sm:hidden">Convite</span></Button>
        <Button variant="ghost" size="sm" onClick={() => setDialogo("foto")}><Camera /><span className="hidden sm:inline">Foto</span><span className="sr-only sm:hidden">Foto do grupo</span></Button>
      </header>
      <div ref={rolagem} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
        onScroll={(e) => { const el = e.currentTarget; noFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        role="log" aria-live="polite" aria-label={`Mensagens de ${grupo.nome}`}>
        {mensagens.isLoading ? <Carregando texto="Carregando a conversa" />
          : mensagens.error ? <ErroCarga erro={mensagens.error} aoTentar={() => mensagens.refetch()} />
          : !itens.length ? <ReconectarHistorico podeHistorico={podeHistorico} />
          : (
            <>
            <Anteriores jid={grupo.jid} envios={envios} podeHistorico={podeHistorico} />
            <ol className="space-y-2">
              {itens.map((i) => {
                const quando = i.tipo === "mensagem" ? i.m.enviada_em : i.e.created_at;
                const d = dia(quando);
                const separador = d !== diaAnterior;
                diaAnterior = d;
                return (
                  <li key={i.tipo === "mensagem" ? i.m.id : i.e.id}>
                    {separador && <p className="my-3 text-center text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{d}</p>}
                    <Bolha item={i} nomes={nomes.data} aoReenviar={setTexto} />
                  </li>
                );
              })}
            </ol>
            </>
          )}
      </div>
      <Compositor jid={grupo.jid} podeEnviar={podeEnviar} situacao={situacao} texto={texto} setTexto={setTexto} />
      <ConviteDialog grupo={grupo} envios={envios} aberto={dialogo === "convite"} onOpenChange={(v) => setDialogo(v ? "convite" : null)} podeEnviar={podeEnviar} />
      <FotoDialog grupo={grupo} fotoAtual={foto} envios={envios} aberto={dialogo === "foto"} onOpenChange={(v) => setDialogo(v ? "foto" : null)} podeEnviar={podeEnviar} />
    </div>
  );
}

export default function Mensagens() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const selecionado = params.get("g");
  const [criarAberto, setCriarAberto] = useState(false);
  const [vistas, setVistas] = useState(lerVistas);
  const robo = useRoboMensagens();
  const grupos = useGruposMensagens();
  const envios = useEnviosRecentes();
  const fotos = useFotos(grupos.data ?? []);
  useModoRapido(isParcerias);
  const situacao = situacaoRobo(robo.data);
  const podeEnviar = situacao === "pronto";
  const podeHistorico = podeEnviar && versaoAoMenos(robo.data?.versao, VERSAO_HISTORICO);
  const grupo = (grupos.data ?? []).find((g) => g.jid === selecionado) ?? null;

  // Abrir um grupo marca a última mensagem dele como vista
  const ultimaDoGrupo = grupo?.ultima_em ?? null;
  useEffect(() => {
    if (!selecionado || !ultimaDoGrupo) return;
    gravarVista(selecionado, ultimaDoGrupo);
    setVistas((v) => ({ ...v, [selecionado]: ultimaDoGrupo }));
  }, [selecionado, ultimaDoGrupo]);

  const escolher = (jid: string) => setParams({ g: jid });
  const voltar = () => setParams({}, { replace: false });

  if (!isParcerias) return <div><Cabecalho titulo="Mensagens" /><Vazio titulo="Sem permissão">Só a Gestão vê e responde as mensagens dos grupos.</Vazio></div>;
  return (
    <div>
      {/* No celular, com um grupo aberto, a conversa ocupa a tela (o cabeçalho e o aviso voltam ao sair do grupo) */}
      <div className={cn(grupo && "hidden md:block")}>
        <Cabecalho titulo="Mensagens" descricao="O que as empresas falaram nos grupos do programa, e o que a Wise precisa responder?"
          acoes={<Button onClick={() => setCriarAberto(true)}><Plus /> Criar grupo</Button>} />
        {!robo.isLoading && !robo.error && <AvisoRobo situacao={situacao} />}
      </div>
      {grupos.isLoading ? <Carregando texto="Carregando os grupos" />
        : grupos.error ? <ErroCarga erro={grupos.error} aoTentar={() => grupos.refetch()} />
        : !grupos.data?.length && !(envios.data ?? []).some((e) => e.tipo === "criar_grupo" && e.estado !== "feito") ? (
          <Vazio titulo="Nenhum grupo ligado ainda">
            Ligue os grupos do programa em <Link to="/app/conversas#whatsapp" className="font-medium text-foreground underline underline-offset-2">Conversas</Link>,
            ou crie um grupo novo. Grupo com "| Wise Partners" no nome é ligado sozinho.
          </Vazio>
        ) : (
          <div className={cn("grid grid-cols-1 overflow-hidden rounded-[18px] border bg-card shadow-[var(--sombra-cartao)] md:h-[calc(100dvh-15rem)] md:min-h-[28rem] md:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]",
            grupo ? "h-[calc(100dvh-9.5rem)] min-h-[22rem]" : "h-[calc(100dvh-17rem)] min-h-[22rem]")}>
            <div className={cn("min-h-0 min-w-0 flex-col md:flex md:border-r", grupo ? "hidden" : "flex")}>
              <ListaGrupos grupos={grupos.data ?? []} fotos={fotos.data} envios={envios.data ?? []} selecionado={selecionado} aoEscolher={escolher} vistas={vistas} />
            </div>
            <div className={cn("min-h-0 min-w-0 flex-col", grupo ? "flex" : "hidden md:flex")}>
              {grupo ? (
                <Conversa key={grupo.jid} grupo={grupo} foto={fotos.data?.get(grupo.jid)} envios={envios.data ?? []} podeEnviar={podeEnviar} podeHistorico={podeHistorico} situacao={situacao} aoVoltar={voltar} />
              ) : (
                <div className="grid flex-1 place-items-center p-8 text-center text-sm text-muted-foreground">
                  <p className="max-w-xs">Escolha um grupo para ver a conversa e responder.</p>
                </div>
              )}
            </div>
          </div>
        )}
      <CriarGrupoDialog aberto={criarAberto} onOpenChange={setCriarAberto} podeEnviar={podeEnviar} aoCriado={(jid) => setParams({ g: jid })} />
    </div>
  );
}
