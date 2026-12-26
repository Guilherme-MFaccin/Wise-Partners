import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle, Building2, Camera, ChevronLeft, History, Link2, Loader2, MoreHorizontal, Plus, Search, Sparkles, Sprout, Trash2, TriangleAlert, Users, Undo2, Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useSemBannerNoCelular } from "@/components/layout/TopoDaTela";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { FotoGrupo } from "@/components/mensagens/FotoGrupo";
import { ListaEmpresas } from "@/components/mensagens/PorEmpresa";
import { Segmentado } from "@/components/comum/Visoes";
import { ConvidarContatos, Convite, CriarGrupoDialog, useEmpresa, useFotoPadrao } from "@/components/mensagens/CriarGrupoDialog";
import { Bolha, hora, type Item } from "@/components/mensagens/Bolha";
import { Compositor } from "@/components/mensagens/Compositor";
import { ConexaoDialog, SeloRobo } from "@/components/mensagens/Conexao";
import { FaixaTriagem, OportunidadeDialog, ParticipantesDialog, ProspeccaoDialog, TirarDoPortal, useDesligarOportunidade, VincularDialog } from "@/components/mensagens/Organizar";
import { ETAPAS_INDICACAO, rotulo } from "@/lib/rotulos";
import {
  situacaoRobo, telefone, usePedirHistorico, useTrazerArquivo, versaoAoMenos, VERSAO_HISTORICO, useArquivos, useConversas, useEnviosRecentes, useFotos, useMensagensDoGrupo,
  useModoRapido, useNomesDoTime, usePedirConvite, useRoboMensagens, useTrocarFoto, type Conversa, type Envio, type SituacaoRobo,
} from "@/components/mensagens/dados";
import { cn } from "@/lib/utils";

// Mensagens (04/12/2026): a conversa dos grupos de WhatsApp do programa dentro do portal. A Gestão lê o que as empresas
// mandaram e o que saiu do número da Wise, responde, cria grupos (só com link de convite) e troca a foto do grupo.
// 05/12/2026: o centro da comunicação. Grupos e conversas particulares com os contatos das empresas, com imagens, vídeos,
// áudios, documentos e figurinhas; envio de arquivos e de áudio; filtros; triagem das conversas com números fora do portal;
// a conexão do robô (código QR) mora aqui.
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
  desconectado: "O robô está sem conexão com o WhatsApp. Abra a conexão e leia o código QR com o celular.",
  antigo: "O robô do computador da Wise está numa versão que só lê. Para enviar, instale a versão nova.",
};
function AvisoRobo({ situacao, aoAbrir }: { situacao: SituacaoRobo; aoAbrir: () => void }) {
  if (situacao === "pronto") return null;
  return (
    <div role="status" className="mb-4 flex flex-col gap-2 rounded-[14px] bg-warning/10 p-3 text-sm text-warning sm:flex-row sm:items-center sm:justify-between">
      <span className="flex items-start gap-2"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{AVISOS[situacao]}</span>
      <Button size="sm" variant="outline" className="shrink-0" onClick={aoAbrir}>Abrir a conexão</Button>
    </div>
  );
}

// Filtros da lista. "Programa": grupos e conversas ligadas a empresas (o dia a dia); triagem e possíveis parceiros à parte.
type Filtro = "programa" | "aguardando" | "grupos" | "pessoas" | "triagem" | "prospeccao";
const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: "programa", rotulo: "Programa" }, { id: "aguardando", rotulo: "Sem resposta" }, { id: "grupos", rotulo: "Grupos" },
  { id: "pessoas", rotulo: "Pessoas" }, { id: "triagem", rotulo: "Triagem" }, { id: "prospeccao", rotulo: "Possíveis parceiros" },
];
const doPrograma = (c: Conversa) => !c.situacao;
const passa: Record<Filtro, (c: Conversa) => boolean> = {
  programa: doPrograma,
  aguardando: (c) => doPrograma(c) && c.aguardando,
  grupos: (c) => c.tipo === "grupo" && c.situacao !== "cliente",
  pessoas: (c) => c.tipo === "pessoa" && doPrograma(c),
  triagem: (c) => c.situacao === "triagem",
  prospeccao: (c) => c.situacao === "prospeccao",
};
const CHAVE_FILTRO = "mensagens.filtro";
// 05/12/2026: a lista abre por conversa (as mais recentes) ou por empresa (escolhe a empresa, depois o grupo ou a conversa particular)
type Modo = "conversas" | "empresas";
const CHAVE_MODO = "mensagens.modo";
const lerModo = (): Modo => { try { return localStorage.getItem(CHAVE_MODO) === "empresas" ? "empresas" : "conversas"; } catch { return "conversas"; } };
const lerFiltro = (): Filtro => { try { const f = localStorage.getItem(CHAVE_FILTRO) as Filtro; return f && f in passa ? f : "programa"; } catch { return "programa"; } };
const ROTULO_TIPO: Record<string, string> = { imagem: "Imagem", video: "Vídeo", audio: "Áudio", documento: "Documento", figurinha: "Figurinha" };
const nomeConversa = (c: Conversa) => (c.tipo === "pessoa" ? c.contato_nome ?? c.nome : semSufixo(c.nome));

function ListaConversas({ conversas, fotos, envios, selecionado, aoEscolher, vistas, clientes = false }: {
  conversas: Conversa[]; fotos: Map<string, string | null> | undefined; envios: Envio[]; selecionado: string | null;
  aoEscolher: (jid: string) => void; vistas: Record<string, string>;
  /** 07/12/2026: aba Possíveis clientes, só as conversas ligadas a oportunidades de venda */
  clientes?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [filtroSalvo, setFiltroEstado] = useState<Filtro>(lerFiltro);
  const [soSemResposta, setSoSemResposta] = useState(false);
  const [modo, setModoEstado] = useState<Modo>(lerModo);
  const setFiltro = (f: Filtro) => { setFiltroEstado(f); try { localStorage.setItem(CHAVE_FILTRO, f); } catch { /* sem armazenamento */ } };
  const setModo = (m: Modo) => { setModoEstado(m); try { localStorage.setItem(CHAVE_MODO, m); } catch { /* sem armazenamento */ } };
  const termo = busca.trim().toLowerCase();
  const contagem = (f: Filtro) => conversas.filter(passa[f]).length;
  const filtro = filtroSalvo;
  const passaFiltro = clientes ? (c: Conversa) => c.situacao === "cliente" && (!soSemResposta || c.aguardando) : passa[filtro];
  const lista = conversas.filter((c) => passaFiltro(c) && (!termo || [c.nome, c.empresa, c.contato_nome, c.numero, c.nota, c.oportunidade_cliente].some((t) => (t ?? "").toLowerCase().includes(termo))));
  // Grupos pedidos no portal que ainda não existem (na fila, sendo criados ou que deram errado nas últimas 2 horas)
  const criando = !clientes && (filtro === "programa" || filtro === "grupos")
    ? envios.filter((e) => e.tipo === "criar_grupo" && (e.estado !== "feito") && (e.estado !== "erro" || Date.now() - new Date(e.created_at).getTime() < 2 * 3_600_000)) : [];
  const alternar = (
    <div className="px-3 pt-3">
      <Segmentado<Modo> rotulo="Ver a lista por" valor={modo} onChange={setModo}
        opcoes={[{ id: "conversas", rotulo: "Conversas" }, { id: "empresas", rotulo: "Empresas" }]} />
    </div>
  );
  if (modo === "empresas" && !clientes) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {alternar}
        <div className="pt-3" />
        <ListaEmpresas conversas={conversas} fotos={fotos} selecionado={selecionado} aoEscolher={aoEscolher} vistas={vistas} quando={quandoCurto} />
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!clientes && alternar}
      <div className="space-y-2 border-b p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={clientes ? "Buscar cliente ou número" : "Buscar nome, empresa ou número"} aria-label="Buscar conversa" className="pl-9" />
        </div>
        {clientes ? (
          <div role="tablist" aria-label="Filtrar conversas" className="flex gap-1.5">
            {[{ id: false, rotulo: "Todas" }, { id: true, rotulo: "Sem resposta" }].map((f) => (
              <button key={String(f.id)} type="button" role="tab" aria-selected={soSemResposta === f.id} onClick={() => setSoSemResposta(f.id)}
                className={cn("pressionavel flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-medium transition-colors",
                  soSemResposta === f.id ? "border-transparent bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
                {f.rotulo}{f.id && conversas.filter((c) => c.situacao === "cliente" && c.aguardando).length ? <span className="tabular-nums opacity-70">{conversas.filter((c) => c.situacao === "cliente" && c.aguardando).length}</span> : null}
              </button>
            ))}
          </div>
        ) : (
        <div role="tablist" aria-label="Filtrar conversas" className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none]">
          {FILTROS.map((f) => {
            const n = f.id === "triagem" || f.id === "prospeccao" || f.id === "aguardando" ? contagem(f.id) : null;
            if ((f.id === "triagem" || f.id === "prospeccao") && !n && filtro !== f.id) return null;
            return (
              <button key={f.id} type="button" role="tab" aria-selected={filtro === f.id} onClick={() => setFiltro(f.id)}
                className={cn("pressionavel flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-medium transition-colors",
                  filtro === f.id ? "border-transparent bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
                {f.rotulo}{n ? <span className="tabular-nums opacity-70">{n}</span> : null}
              </button>
            );
          })}
        </div>
        )}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Conversas">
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
        {lista.map((c) => {
          const novidade = !!c.ultima_em && !c.ultima_de_mim && (!vistas[c.jid] || vistas[c.jid] < c.ultima_em) && c.jid !== selecionado;
          const previa = c.ultima_texto
            ? `${c.tipo === "grupo" || c.ultima_de_mim ? `${c.ultima_de_mim ? "Você" : c.ultima_autor ?? "Alguém"}: ` : ""}${c.ultima_tipo && ROTULO_TIPO[c.ultima_tipo] && /^\[/.test(c.ultima_texto) ? c.ultima_texto.replace(/^\[[^\]]+\]\s*/, `${ROTULO_TIPO[c.ultima_tipo]} `) : c.ultima_texto}`
            : c.empresa ?? "Sem mensagens ainda";
          return (
            <li key={c.jid}>
              <button type="button" onClick={() => aoEscolher(c.jid)} aria-current={c.jid === selecionado ? "true" : undefined}
                className={cn("flex w-full items-center gap-3 px-3 py-3 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none",
                  c.jid === selecionado && "bg-muted")}>
                <FotoGrupo url={fotos?.get(c.jid)} nome={nomeConversa(c)} pessoa={c.tipo === "pessoa"} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={cn("flex min-w-0 items-center gap-1.5", novidade ? "font-semibold" : "font-medium")}>
                      {c.tipo === "grupo" && <Users className="size-3.5 shrink-0 text-muted-foreground" aria-label="Grupo" />}
                      <span className="truncate">{nomeConversa(c)}</span>
                    </span>
                    <span className={cn("shrink-0 text-xs tabular-nums", novidade ? "font-semibold text-menta-200" : "text-muted-foreground")}>{quandoCurto(c.ultima_em)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="line-clamp-1 min-w-0 flex-1 text-[0.8125rem] text-muted-foreground">
                      {c.situacao === "prospeccao" && c.nota ? c.nota : previa}
                    </span>
                    {novidade && <span className="size-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Mensagem nova</span></span>}
                  </span>
                  {c.situacao === "cliente" && c.oportunidade_cliente && (
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {c.oportunidade_cliente}{c.oportunidade_etapa ? ` · ${rotulo(ETAPAS_INDICACAO, c.oportunidade_etapa)}` : ""}
                    </span>
                  )}
                  {c.tipo === "pessoa" && c.situacao !== "cliente" && (c.empresa || c.situacao) && (
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {c.empresa ?? (c.situacao === "triagem" ? `${telefone(c.numero)} · fora do portal` : `${telefone(c.numero)} · possível parceiro`)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
        {!lista.length && !criando.length && (
          <li className="p-6 text-center text-sm text-muted-foreground">
            {termo ? `Nenhuma conversa com "${busca}".` : clientes ? (soSemResposta ? "Nenhum cliente esperando resposta da Wise." : "Nenhuma conversa com possível cliente. Em Mensagens, abra a conversa e escolha Possível cliente da Wise.")
              : filtro === "aguardando" ? "Nenhuma conversa esperando resposta da Wise." : "Nenhuma conversa aqui."}
          </li>
        )}
      </ul>
    </div>
  );
}

function ConviteDialog({ grupo, envios, aberto, onOpenChange, podeEnviar }: {
  grupo: Conversa; envios: Envio[]; aberto: boolean; onOpenChange: (v: boolean) => void; podeEnviar: boolean;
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
  grupo: Conversa; fotoAtual: string | null | undefined; envios: Envio[]; aberto: boolean; onOpenChange: (v: boolean) => void; podeEnviar: boolean;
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
  if (!podeHistorico) return null;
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


// Conversa sem mensagens no portal: o histórico recente vem ao reconectar o aparelho (código QR)
function SemMensagens({ aoAbrirConexao }: { aoAbrirConexao: () => void }) {
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div className="max-w-sm space-y-3">
        <History className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <p className="font-semibold">Ainda não há mensagens desta conversa no portal</p>
        <p className="text-sm text-muted-foreground">
          As novas entram sozinhas. Para trazer as dos últimos meses, reconecte o WhatsApp: o celular manda o histórico recente na hora em que o aparelho é conectado.
        </p>
        <Button variant="outline" onClick={aoAbrirConexao}>Abrir a conexão</Button>
      </div>
    </div>
  );
}

type Dialogo = "convite" | "foto" | "empresa" | "prospeccao" | "participantes" | "tirar" | "oportunidade" | null;

function ConversaAberta({ conversa, foto, envios, podeEnviar, podeHistorico, situacao, aoVoltar, aoAbrirConexao }: {
  conversa: Conversa; foto: string | null | undefined; envios: Envio[]; podeEnviar: boolean; podeHistorico: boolean; situacao: SituacaoRobo;
  aoVoltar: () => void; aoAbrirConexao: () => void;
}) {
  const mensagens = useMensagensDoGrupo(conversa.jid);
  const arquivos = useArquivos(mensagens.data);
  const trazerArquivo = useTrazerArquivo();
  const nomes = useNomesDoTime();
  const [texto, setTexto] = useState("");
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const rolagem = useRef<HTMLDivElement>(null);
  const noFim = useRef(true);
  const grupo = conversa.tipo === "grupo";
  const titulo = nomeConversa(conversa);
  const desligar = useDesligarOportunidade();

  const itens = useMemo<Item[]>(() => {
    const lista: Item[] = (mensagens.data ?? []).map((m) => ({ tipo: "mensagem" as const, m }));
    const ids = new Set((mensagens.data ?? []).map((m) => m.id));
    // Pedidos de mensagem desta conversa que ainda não chegaram como mensagem (ou deram errado)
    for (const e of envios) {
      if (e.tipo !== "mensagem" || e.grupo_jid !== conversa.jid) continue;
      if (e.estado === "feito" && (!e.mensagem_id || ids.has(e.mensagem_id) || Date.now() - new Date(e.feito_em ?? e.created_at).getTime() > 5 * 60_000)) continue;
      if (e.estado === "erro" && Date.now() - new Date(e.created_at).getTime() > 86_400_000) continue;
      lista.push({ tipo: "envio", e });
    }
    const quando = (i: Item) => (i.tipo === "mensagem" ? i.m.enviada_em : i.e.created_at);
    return lista.sort((a, b) => quando(a).localeCompare(quando(b)));
  }, [mensagens.data, envios, conversa.jid]);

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
  useEffect(() => { noFim.current = true; setTexto(""); }, [conversa.jid]);

  const subtitulo = grupo
    ? [conversa.empresa, conversa.participantes ? `${conversa.participantes} pessoas` : null].filter(Boolean).join(" · ") || "Grupo"
    : [telefone(conversa.numero), conversa.empresa].filter(Boolean).join(" · ");
  let diaAnterior = "";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b px-2 py-2 sm:px-3">
        <Button variant="ghost" size="icon" className="shrink-0 md:hidden" onClick={aoVoltar} aria-label="Voltar para as conversas"><ChevronLeft /></Button>
        <FotoGrupo url={foto} nome={titulo} tamanho="sm" pessoa={!grupo} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[0.9375rem] font-semibold">{titulo}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {conversa.situacao === "cliente" && conversa.indicacao_id
              ? <Link to={`/app/oportunidades/o/${conversa.indicacao_id}`} className="hover:text-foreground hover:underline">
                  Possível cliente: {conversa.oportunidade_cliente}{conversa.oportunidade_etapa ? ` · ${rotulo(ETAPAS_INDICACAO, conversa.oportunidade_etapa)}` : ""}
                </Link>
              : conversa.parceiro_id ? <Link to={`/app/parceiros/${conversa.parceiro_id}`} className="hover:text-foreground hover:underline">{subtitulo}</Link> : subtitulo}
          </p>
        </div>
        {grupo && <Button variant="ghost" size="sm" onClick={() => setDialogo("participantes")}><Users /><span className="hidden lg:inline">Pessoas</span><span className="sr-only lg:hidden">Quem está no grupo</span></Button>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Mais ações"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setDialogo("empresa")}><Building2 /> {conversa.parceiro_id ? "Trocar a empresa" : "Ligar a uma empresa"}</DropdownMenuItem>
            {grupo && <DropdownMenuItem onSelect={() => setDialogo("convite")}><Link2 /> Convite do grupo</DropdownMenuItem>}
            {grupo && <DropdownMenuItem onSelect={() => setDialogo("foto")}><Camera /> Foto do grupo</DropdownMenuItem>}
            {!grupo && !conversa.parceiro_id && conversa.situacao !== "cliente" && <DropdownMenuItem onSelect={() => setDialogo("prospeccao")}><Sprout /> Possível parceiro</DropdownMenuItem>}
            {conversa.situacao === "cliente" && conversa.indicacao_id
              ? <>
                  <DropdownMenuItem asChild><Link to={`/app/oportunidades/o/${conversa.indicacao_id}`}><Sparkles /> Abrir a oportunidade</Link></DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDialogo("oportunidade")}><Sparkles /> Trocar a oportunidade</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => desligar(conversa.jid)}><Undo2 /> Tirar de Possíveis clientes</DropdownMenuItem>
                </>
              : !conversa.parceiro_id && <DropdownMenuItem onSelect={() => setDialogo("oportunidade")}><Sparkles /> Possível cliente da Wise</DropdownMenuItem>}
            {conversa.parceiro_id && <DropdownMenuItem asChild><Link to={`/app/parceiros/${conversa.parceiro_id}`}><Building2 /> Abrir a ficha da empresa</Link></DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setDialogo("tirar")} className="text-destructive focus:text-destructive"><Trash2 /> {grupo ? "Tirar do portal" : "É pessoal: tirar do portal"}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <FaixaTriagem conversa={conversa} aoLigar={() => setDialogo("empresa")} aoProspectar={() => setDialogo("prospeccao")} aoTirar={aoVoltar} />
      <div ref={rolagem} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
        onScroll={(e) => { const el = e.currentTarget; noFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        role="log" aria-live="polite" aria-label={`Mensagens de ${titulo}`}>
        {mensagens.isLoading ? <Carregando texto="Carregando a conversa" />
          : mensagens.error ? <ErroCarga erro={mensagens.error} aoTentar={() => mensagens.refetch()} />
          : !itens.length ? <SemMensagens aoAbrirConexao={aoAbrirConexao} />
          : (
            <>
            <Anteriores jid={conversa.jid} envios={envios} podeHistorico={podeHistorico} />
            {arquivos.error && <p role="alert" className="mb-3 text-center text-xs text-destructive">Os arquivos não carregaram agora. Eles voltam sozinhos em seguida.</p>}
            <ol className="space-y-2">
              {itens.map((i) => {
                const quando = i.tipo === "mensagem" ? i.m.enviada_em : i.e.created_at;
                const d = dia(quando);
                const separador = d !== diaAnterior;
                diaAnterior = d;
                return (
                  <li key={i.tipo === "mensagem" ? i.m.id : i.e.id}>
                    {separador && <p className="my-3 text-center text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{d}</p>}
                    <Bolha item={i} nomes={nomes.data} grupo={grupo} aoReenviar={setTexto} aoTrazerArquivo={podeHistorico ? trazerArquivo.mutateAsync : undefined}
                      url={i.tipo === "mensagem" && i.m.midia_caminho ? (arquivos.data ? arquivos.data.get(i.m.midia_caminho) ?? null : arquivos.error ? null : undefined) : undefined} />
                  </li>
                );
              })}
            </ol>
            </>
          )}
      </div>
      <Compositor jid={conversa.jid} podeEnviar={podeEnviar} situacao={situacao} texto={texto} setTexto={setTexto} destino={grupo ? "o grupo" : titulo.split(" ")[0]} />
      {grupo && <ConviteDialog grupo={conversa} envios={envios} aberto={dialogo === "convite"} onOpenChange={(v) => setDialogo(v ? "convite" : null)} podeEnviar={podeEnviar} />}
      {grupo && <FotoDialog grupo={conversa} fotoAtual={foto} envios={envios} aberto={dialogo === "foto"} onOpenChange={(v) => setDialogo(v ? "foto" : null)} podeEnviar={podeEnviar} />}
      {grupo && <ParticipantesDialog conversa={conversa} aberto={dialogo === "participantes"} onOpenChange={(v) => setDialogo(v ? "participantes" : null)} />}
      <VincularDialog conversa={conversa} aberto={dialogo === "empresa"} onOpenChange={(v) => setDialogo(v ? "empresa" : null)} />
      <ProspeccaoDialog conversa={conversa} aberto={dialogo === "prospeccao"} onOpenChange={(v) => setDialogo(v ? "prospeccao" : null)} />
      <OportunidadeDialog conversa={conversa} aberto={dialogo === "oportunidade"} onOpenChange={(v) => setDialogo(v ? "oportunidade" : null)} />
      <TirarDoPortal conversa={conversa} aoTirar={aoVoltar} aberto={dialogo === "tirar"} onOpenChange={(v) => setDialogo(v ? "tirar" : null)} />
    </div>
  );
}

export default function Mensagens({ clientes = false }: { clientes?: boolean }) {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const selecionado = params.get("g");
  const [criarAberto, setCriarAberto] = useState(false);
  const [conexaoAberta, setConexaoAberta] = useState(params.get("conexao") === "1");
  const [vistas, setVistas] = useState(lerVistas);
  const robo = useRoboMensagens();
  const conversas = useConversas();
  const envios = useEnviosRecentes();
  const fotos = useFotos((conversas.data ?? []).filter((c) => c.tipo === "grupo"));
  useModoRapido(isParcerias);
  const situacao = situacaoRobo(robo.data);
  const podeEnviar = situacao === "pronto";
  const podeHistorico = podeEnviar && versaoAoMenos(robo.data?.versao, VERSAO_HISTORICO);
  const conversa = (conversas.data ?? []).find((g) => g.jid === selecionado) ?? null;

  // Abrir uma conversa marca a última mensagem dela como vista
  const ultimaDaConversa = conversa?.ultima_em ?? null;
  useEffect(() => {
    if (!selecionado || !ultimaDaConversa) return;
    gravarVista(selecionado, ultimaDaConversa);
    setVistas((v) => ({ ...v, [selecionado]: ultimaDaConversa }));
  }, [selecionado, ultimaDaConversa]);

  const escolher = (jid: string) => setParams({ g: jid });
  const voltar = () => setParams({}, { replace: false });
  const abrirConexao = (v: boolean) => {
    setConexaoAberta(v);
    if (!v && params.get("conexao")) { const p = new URLSearchParams(params); p.delete("conexao"); setParams(p, { replace: true }); }
  };

  useSemBannerNoCelular(!!conversa);
  const tituloPagina = clientes ? "Possíveis clientes" : "Mensagens";
  if (!isParcerias) return <div><Cabecalho titulo={tituloPagina} /><Vazio titulo="Sem permissão">Só a Gestão vê e responde as mensagens.</Vazio></div>;
  return (
    <div>
      {/* No celular, com uma conversa aberta, ela ocupa a tela (o cabeçalho e o aviso voltam ao sair dela) */}
      <div className={cn(conversa && "hidden md:block")}>
        <Cabecalho titulo={tituloPagina}
          descricao={clientes
            ? "Com que clientes trazidos pelos parceiros a Wise está conversando para vender, e o que falta responder?"
            : "Quem das empresas falou com a Wise, e o que a Wise precisa responder?"}
          acoes={<>
            <Button variant="outline" onClick={() => abrirConexao(true)} aria-label="Conexão com o WhatsApp">
              <Wifi /><span className="hidden sm:inline">Conexão</span>{robo.data !== undefined && <span className="hidden sm:inline"><SeloRobo robo={robo.data} /></span>}
            </Button>
            <Button onClick={() => setCriarAberto(true)}><Plus /> Criar grupo</Button>
          </>} />
        {!robo.isLoading && !robo.error && <AvisoRobo situacao={situacao} aoAbrir={() => abrirConexao(true)} />}
      </div>
      {conversas.isLoading ? <Carregando texto="Carregando as conversas" />
        : conversas.error ? <ErroCarga erro={conversas.error} aoTentar={() => conversas.refetch()} />
        : !conversas.data?.length && !(envios.data ?? []).some((e) => e.tipo === "criar_grupo" && e.estado !== "feito") ? (
          <Vazio titulo="Nenhuma conversa ainda">
            Assim que o robô se conectar, os grupos com "| Wise Partners" no nome e as conversas com os contatos das empresas aparecem aqui.
            Você também pode criar um grupo novo.
          </Vazio>
        ) : (
          <div className={cn("grid grid-cols-1 overflow-hidden rounded-[18px] border bg-card shadow-[var(--sombra-cartao)] md:h-[calc(100dvh-15rem)] md:min-h-[28rem] md:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)]",
            conversa ? "h-[calc(100dvh-9.5rem-var(--barra-app))] min-h-[22rem]" : "h-[calc(100dvh-17rem-var(--barra-app))] min-h-[22rem]")}>
            <div className={cn("min-h-0 min-w-0 flex-col md:flex md:border-r", conversa ? "hidden" : "flex")}>
              <ListaConversas conversas={conversas.data ?? []} fotos={fotos.data} envios={envios.data ?? []} selecionado={selecionado} aoEscolher={escolher} vistas={vistas} clientes={clientes} />
            </div>
            <div className={cn("min-h-0 min-w-0 flex-col", conversa ? "flex" : "hidden md:flex")}>
              {conversa ? (
                <ConversaAberta key={conversa.jid} conversa={conversa} foto={fotos.data?.get(conversa.jid)} envios={envios.data ?? []} podeEnviar={podeEnviar}
                  podeHistorico={podeHistorico} situacao={situacao} aoVoltar={voltar} aoAbrirConexao={() => abrirConexao(true)} />
              ) : (
                <div className="grid flex-1 place-items-center p-8 text-center text-sm text-muted-foreground">
                  <p className="max-w-xs">Escolha uma conversa para ver as mensagens e responder.</p>
                </div>
              )}
            </div>
          </div>
        )}
      <CriarGrupoDialog aberto={criarAberto} onOpenChange={setCriarAberto} podeEnviar={podeEnviar} aoCriado={(jid) => setParams({ g: jid })} />
      <ConexaoDialog aberto={conexaoAberta} onOpenChange={abrirConexao} />
    </div>
  );
}
