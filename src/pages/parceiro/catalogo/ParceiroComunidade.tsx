import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BadgePercent, CalendarCheck, CheckCircle2, ExternalLink, Loader2, Lock, MapPin, MessageSquare, ShieldCheck, Users } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AvatarEmpresa, DialogoPedido } from "@/components/catalogo/Componentes";
import { useComunidadeParceiro, usePedirContato, type OfertaPerfil, type OfertaCatalogo, type PerfilComunidade } from "@/components/catalogo/dados";
import { semTravessao } from "@/lib/formato";

// Página do parceiro na Comunidade (28/11/2026, respostas T1 e X2): quem é, o essencial para decidir, as soluções e o contato.
// "Fale com este parceiro" registra o contato como feito pela empresa logada, pelo portal, com protocolo (pedir_contato_comunidade).
const NIVEL: Record<string, string> = { elite: "Parceiro Elite", premium: "Parceiro Premium", select: "Parceiro Select" };

function Secao({ id, sobretitulo, titulo, children }: { id: string; sobretitulo: string; titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-[18px] border border-white/10 bg-card p-5 sm:p-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-menta-400">{sobretitulo}</p>
      <h2 id={id} className="mt-1 text-[1.375rem] font-semibold tracking-[-0.019em]">{titulo}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Fato({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  if (!valor) return null;
  return (
    <div className="min-w-0 rounded-[14px] border border-white/10 p-4">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{rotulo}</dt>
      <dd className="mt-1 whitespace-pre-line break-words text-sm">{valor}</dd>
    </div>
  );
}

function DialogoContato({ perfil, aberto, fechar }: { perfil: PerfilComunidade; aberto: boolean; fechar: () => void }) {
  const pedir = usePedirContato();
  const [mensagem, setMensagem] = useState("");
  const [protocolo, setProtocolo] = useState<string | null>(null);
  useEffect(() => { if (aberto) { setMensagem(""); setProtocolo(null); } }, [aberto]);
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="sm:max-w-lg">
        {protocolo ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-menta-400" aria-hidden />Contato enviado</DialogTitle>
              <DialogDescription>
                Protocolo <strong className="font-mono text-foreground">{protocolo}</strong>. A {perfil.nome} recebeu o seu contato e vai falar com você.
                Você acompanha em Comunidade, Pedidos.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter><Button onClick={fechar}>Fechar</Button></DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Fale com a {perfil.nome}</DialogTitle>
              <DialogDescription>Conte o que a sua empresa precisa. O contato fica registrado no portal.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="contato-msg">Mensagem (opcional)</Label>
              <Textarea id="contato-msg" rows={4} maxLength={1000} value={mensagem} onChange={(e) => setMensagem(e.target.value)} placeholder="O que você precisa e quando quer começar" />
            </div>
            <p className="text-xs text-muted-foreground">A {perfil.nome} recebe o seu nome, e-mail e telefone para falar com você. A Wise vê o contato.</p>
            <DialogFooter>
              <Button variant="ghost" onClick={fechar}>Cancelar</Button>
              <Button disabled={pedir.isPending}
                onClick={() => pedir.mutate({ parceiroId: perfil.parceiro_id, mensagem: semTravessao(mensagem.trim()) }, { onSuccess: setProtocolo })}>
                {pedir.isPending && <Loader2 className="animate-spin" aria-hidden />}Enviar contato
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CartaoSolucao({ o, liberada, aoPedir }: { o: OfertaPerfil; liberada: boolean; aoPedir: () => void }) {
  return (
    <li className="flex min-w-0 flex-col rounded-[14px] border border-white/10 p-4">
      <h3 className="break-words font-semibold">{o.titulo}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{o.descricao}</p>
      {o.para_quem && <p className="mt-2 text-xs text-muted-foreground"><span className="font-semibold">Para quem:</span> {o.para_quem}</p>}
      <div className="mt-3">
        {liberada && o.condicao ? (
          <p className="flex items-start gap-2 rounded-[10px] border border-menta-500/30 bg-menta-500/5 px-3 py-2 text-sm font-semibold text-menta-400">
            <BadgePercent className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span><span className="sr-only">Condição para membros: </span>{o.condicao}</span>
          </p>
        ) : (
          <p className="flex items-center gap-2 rounded-[10px] border border-white/10 bg-white/5 px-3 py-2 text-sm text-muted-foreground">
            <Lock className="h-4 w-4 shrink-0" aria-hidden />Condição exclusiva para clientes do grupo e parceiros Premium e Elite
          </p>
        )}
      </div>
      {liberada && o.condicao && <Button size="sm" variant="outline" className="mt-3 self-start" onClick={aoPedir}>Pedir esta condição</Button>}
    </li>
  );
}

export default function ParceiroComunidade() {
  const { id } = useParams();
  const q = useComunidadeParceiro(id);
  const [contato, setContato] = useState(false);
  const [pedindo, setPedindo] = useState<OfertaCatalogo | null>(null);
  const voltar = (
    <Link to="/parceiro/catalogo" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" aria-hidden />Voltar para a Comunidade
    </Link>
  );
  if (q.isLoading) return <div>{voltar}<Carregando /></div>;
  if (q.error) return <div>{voltar}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>;
  const p = q.data;
  if (!p) return <div>{voltar}<Vazio titulo="Parceiro não encontrado">Ele pode ter saído da comunidade.</Vazio></div>;

  const anos = p.ano_fundacao ? Math.max(0, new Date().getFullYear() - p.ano_fundacao) : null;
  const desde = new Date(`${p.desde}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const site = p.site && /^https?:\/\//i.test(p.site) ? p.site : p.site ? `https://${p.site}` : null;
  const paraOferta = (o: OfertaPerfil): OfertaCatalogo => ({
    oferta_id: o.oferta_id, titulo: o.titulo, descricao: o.descricao, para_quem: o.para_quem, condicao: o.condicao, como_usar: o.como_usar,
    validade: o.validade, parceiro_id: p.parceiro_id, empresa: p.nome, site: p.site, cliente_grupo: p.cliente_grupo, categoria: p.categorias[0] ?? null,
    categorias: p.categorias, propria: p.propria, liberada: p.condicoes_liberadas, logo_caminho: p.logo_caminho, cidade: p.cidade, uf: p.uf,
  });

  return (
    <div>
      {voltar}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start">
        <AvatarEmpresa nome={p.nome} caminho={p.logo_caminho} tamanho="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            {p.nivel && <Pilula tom={p.nivel === "elite" ? "menta" : undefined}>{NIVEL[p.nivel]}</Pilula>}
            {p.cliente_grupo && <Pilula tom="alerta">Cliente do Grupo Tríade</Pilula>}
            {p.propria && <Pilula tom="info">Sua empresa</Pilula>}
          </div>
          <Cabecalho titulo={p.nome} descricao={p.o_que_faz ?? p.categorias.join(", ")} />
        </div>
      </div>

      <ul className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="O que a Wise conferiu">
        <li className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-menta-400" aria-hidden />{p.nivel ? "Parceiro com contrato com a Wise" : "Empresa conferida pela Wise"}</li>
        <li className="flex items-center gap-1.5"><CalendarCheck className="h-4 w-4 text-menta-400" aria-hidden />No portal desde {desde}</li>
        {p.clientes_ativos ? <li className="flex items-center gap-1.5"><Users className="h-4 w-4 text-menta-400" aria-hidden />{p.clientes_ativos.toLocaleString("pt-BR")} clientes ativos</li> : null}
        {(p.cidade || p.uf) && <li className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-menta-400" aria-hidden />{[p.cidade, p.uf].filter(Boolean).join(", ")}</li>}
      </ul>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Secao id="t-quem" sobretitulo="Quem é" titulo={`Quem é a ${p.nome}`}>
            {p.o_que_faz ? <p className="text-[0.9375rem] leading-relaxed">{p.o_que_faz}</p> : <p className="text-sm text-muted-foreground">A empresa ainda não preencheu a apresentação.</p>}
            {p.diferenciais && <><h3 className="mt-5 font-semibold">Diferenciais</h3><p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{p.diferenciais}</p></>}
            {p.categorias.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-1.5">{p.categorias.map((c) => <Pilula key={c}>{c}</Pilula>)}</div>
            )}
          </Secao>

          <Secao id="t-essencial" sobretitulo="Resumo" titulo="O essencial para decidir">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Fato rotulo="Tempo de mercado" valor={anos !== null ? `${anos} ${anos === 1 ? "ano" : "anos"}, desde ${p.ano_fundacao}` : null} />
              <Fato rotulo="Atende" valor={p.para_quem} />
              <Fato rotulo="Porte de cliente" valor={p.porte_cliente} />
              <Fato rotulo="Segmentos" valor={p.segmentos} />
              <Fato rotulo="Regiões" valor={p.regioes} />
              <Fato rotulo="Modelo de cobrança" valor={p.modelo_cobranca} />
              <Fato rotulo="Certificações e selos" valor={p.certificacoes} />
            </dl>
            {![p.ano_fundacao, p.para_quem, p.porte_cliente, p.segmentos, p.regioes, p.modelo_cobranca, p.certificacoes].some(Boolean) && (
              <p className="text-sm text-muted-foreground">A empresa ainda não preencheu estes dados.</p>
            )}
          </Secao>

          <Secao id="t-solucoes" sobretitulo="O que este parceiro entrega" titulo="Soluções">
            {p.ofertas.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma oferta publicada ainda. Fale com a empresa para saber o que ela pode fazer pela sua.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {p.ofertas.map((o) => <CartaoSolucao key={o.oferta_id} o={o} liberada={p.condicoes_liberadas && !p.propria} aoPedir={() => setPedindo(paraOferta(o))} />)}
              </ul>
            )}
          </Secao>

          {p.cases && (
            <Secao id="t-cases" sobretitulo="Reputação" titulo="Cases">
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{p.cases}</p>
            </Secao>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section aria-labelledby="t-contato" className="rounded-[18px] border border-menta-500/30 bg-card p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-menta-400">Contato direto</p>
            <h2 id="t-contato" className="mt-1 text-lg font-semibold">Fale com este parceiro</h2>
            <p className="mt-1 text-sm text-muted-foreground">Receba uma proposta para a sua empresa. O contato fica registrado no portal.</p>
            {p.pode_contatar ? (
              <Button className="mt-4 w-full" onClick={() => setContato(true)}><MessageSquare aria-hidden />Falar com este parceiro</Button>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">{p.propria ? "Esta é a página da sua empresa na comunidade." : "O contato é feito pelo acesso de uma empresa."}</p>
            )}
            {site && (
              <Button asChild variant="outline" className="mt-2 w-full">
                <a href={site} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />Visitar o site</a>
              </Button>
            )}
          </section>
          {p.propria && (
            <Button asChild variant="outline" className="w-full"><Link to="/parceiro/ficha">Editar a minha página</Link></Button>
          )}
        </aside>
      </div>

      <DialogoContato perfil={p} aberto={contato} fechar={() => setContato(false)} />
      <DialogoPedido oferta={pedindo} fechar={() => setPedindo(null)} />
    </div>
  );
}
