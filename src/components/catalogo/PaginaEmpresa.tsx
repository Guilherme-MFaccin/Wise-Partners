import { useEffect, useState, type ReactNode } from "react";
import { BadgePercent, CalendarCheck, CheckCircle2, ExternalLink, Loader2, Lock, MapPin, MessageSquare, ShieldCheck, Users } from "lucide-react";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AvatarEmpresa, CapaEmpresa, DialogoPedido } from "@/components/catalogo/Componentes";
import { useMapaCategorias, usePedirContato, type OfertaCatalogo, type OfertaPerfil, type PerfilComunidade } from "@/components/catalogo/dados";
import { infoCategoria } from "@/lib/areasCategoria";
import { semTravessao } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Página padronizada de cada empresa da Comunidade (28/11/2026), no modelo de hub de soluções: quem é, o essencial para decidir,
// soluções, ofertas especiais e o contato. A mesma página aparece na Comunidade, na Minha página da empresa e na vitrine do time.
// O texto vem do banco (_pagina): ficha da empresa, página gerada pela Wise a partir do site público ou o texto padrão.

export function SeloNivelComunidade({ nivel, tipo, className }: { nivel: string | null; tipo?: string; className?: string }) {
  const rotulo = nivel === "elite" ? "Parceiro Elite" : nivel === "premium" ? "Parceiro Premium" : nivel === "select" ? "Parceiro Select"
    : tipo === "institucional" ? "Entidade parceira" : tipo === "cliente" ? "Empresa da comunidade" : "Parceiro";
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
      nivel === "elite" ? "bg-menta-500 text-primary-foreground" : nivel ? "bg-menta-500/15 text-menta-400" : "bg-white/10 text-muted-foreground", className)}>
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />{rotulo}
    </span>
  );
}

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

export function CartaoOfertaEspecial({ o, liberada, aoPedir }: { o: Pick<OfertaPerfil, "titulo" | "descricao" | "para_quem" | "condicao">; liberada: boolean; aoPedir?: () => void }) {
  return (
    <div className="flex h-full min-w-0 flex-col rounded-[14px] border border-menta-500/30 bg-menta-500/[0.04] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-menta-400">Oferta especial</p>
      <h3 className="mt-1 break-words font-semibold">{o.titulo || "Nome da oferta"}</h3>
      <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{o.descricao || "Descrição curta da oferta."}</p>
      {o.para_quem && <p className="mt-2 text-xs text-muted-foreground"><span className="font-semibold">Para quem:</span> {o.para_quem}</p>}
      <div className="mt-3">
        {liberada && o.condicao ? (
          <p className="flex items-start gap-2 rounded-[10px] bg-menta-500/10 px-3 py-2 text-sm font-semibold text-menta-400">
            <BadgePercent className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span><span className="sr-only">Condição para membros: </span>{o.condicao}</span>
          </p>
        ) : (
          <p className="flex items-center gap-2 rounded-[10px] bg-white/5 px-3 py-2 text-sm text-muted-foreground">
            <Lock className="h-4 w-4 shrink-0" aria-hidden />Condição para clientes do grupo e parceiros Premium e Elite
          </p>
        )}
      </div>
      {aoPedir && liberada && o.condicao && <Button size="sm" variant="outline" className="mt-3 self-start" onClick={aoPedir}>Pedir esta condição</Button>}
    </div>
  );
}

// modo: "visitante" (empresa logada vendo outra), "propria" (a empresa vendo a própria página) ou "interno" (time da Wise)
export function PaginaEmpresa({ p, modo, lateral }: { p: PerfilComunidade; modo: "visitante" | "propria" | "interno"; lateral?: ReactNode }) {
  const [contato, setContato] = useState(false);
  const mapa = useMapaCategorias().data;
  const [pedindo, setPedindo] = useState<OfertaCatalogo | null>(null);
  const anos = p.ano_fundacao ? Math.max(0, new Date().getFullYear() - p.ano_fundacao) : null;
  const desde = new Date(`${p.desde}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const site = p.site && /^https?:\/\//i.test(p.site) ? p.site : p.site ? `https://${p.site}` : null;
  const lugar = [p.cidade, p.uf].filter(Boolean).join(", ");
  const paraOferta = (o: OfertaPerfil): OfertaCatalogo => ({
    oferta_id: o.oferta_id, titulo: o.titulo, descricao: o.descricao, para_quem: o.para_quem, condicao: o.condicao, como_usar: o.como_usar,
    validade: o.validade, parceiro_id: p.parceiro_id, empresa: p.nome, site: p.site, cliente_grupo: p.cliente_grupo, categoria: p.categorias[0] ?? null,
    categorias: p.categorias, propria: p.propria, liberada: p.condicoes_liberadas, logo_caminho: p.logo_caminho, cidade: p.cidade, uf: p.uf,
  });
  const fatos: [string, string | null][] = [
    ["Tempo de mercado", anos !== null ? `${anos} ${anos === 1 ? "ano" : "anos"}, desde ${p.ano_fundacao}` : null],
    ["Atende", p.para_quem], ["Segmentos", p.segmentos], ["Regiões", p.regioes], ["Porte de cliente", p.porte_cliente],
    ["Modelo de cobrança", p.modelo_cobranca], ["Certificações e selos", p.certificacoes],
  ];

  return (
    <div>
      <CapaEmpresa caminho={p.banner_caminho} area={p.categorias[0] ? infoCategoria(mapa, p.categorias[0]).area : null} className="h-32 rounded-[22px] sm:h-44 lg:h-52" />
      <header className="mb-5 flex flex-col gap-3 px-1 sm:px-6">
        <AvatarEmpresa nome={p.nome} caminho={p.logo_caminho} tamanho="lg" className="relative -mt-9 h-[4.5rem] w-[4.5rem] rounded-[16px] shadow-sm ring-4 ring-background sm:-mt-12 sm:h-24 sm:w-24 sm:rounded-[20px]" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <SeloNivelComunidade nivel={p.nivel} tipo={p.tipo} />
            {p.cliente_grupo && <Pilula tom="alerta">Cliente do Grupo Tríade</Pilula>}
          </div>
          <h1 className="mt-2 break-words text-[1.75rem] font-bold leading-[1.1] tracking-[-0.024em] sm:text-[2.125rem]">{p.nome}</h1>
          {p.chamada && <p className="mt-2 max-w-[68ch] text-[1.0625rem] text-muted-foreground">{p.chamada}</p>}
        </div>
      </header>

      <ul className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Sobre a empresa no portal">
        <li className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-menta-400" aria-hidden />{p.nivel ? "Parceiro com contrato com a Wise" : "Empresa conferida pela Wise"}</li>
        <li className="flex items-center gap-1.5"><CalendarCheck className="h-4 w-4 text-menta-400" aria-hidden />No portal desde {desde}</li>
        {p.clientes_ativos ? <li className="flex items-center gap-1.5"><Users className="h-4 w-4 text-menta-400" aria-hidden />{p.clientes_ativos.toLocaleString("pt-BR")} clientes</li> : null}
        {lugar && <li className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-menta-400" aria-hidden />{lugar}</li>}
      </ul>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Secao id="t-quem" sobretitulo="Quem é" titulo={`Quem é a ${p.nome}`}>
            <p className="text-[0.9375rem] leading-relaxed">{p.o_que_faz}</p>
            {p.diferenciais && (
              <>
                <h3 className="mt-5 font-semibold">Diferenciais</h3>
                <ul className="mt-2 space-y-1.5">
                  {p.diferenciais.split("\n").filter(Boolean).map((d) => (
                    <li key={d} className="flex gap-2 text-sm text-muted-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-menta-400" aria-hidden />{d}</li>
                  ))}
                </ul>
              </>
            )}
            {p.categorias.length > 0 && <div className="mt-5 flex flex-wrap gap-1.5">{p.categorias.map((c) => <Pilula key={c}>{infoCategoria(mapa, c).curto}</Pilula>)}</div>}
          </Secao>

          {fatos.some(([, v]) => v) && (
            <Secao id="t-essencial" sobretitulo="Resumo" titulo="O essencial para decidir">
              <dl className="grid gap-3 sm:grid-cols-2">{fatos.map(([r, v]) => <Fato key={r} rotulo={r} valor={v} />)}</dl>
            </Secao>
          )}

          <Secao id="t-solucoes" sobretitulo="O que esta empresa entrega" titulo="Soluções">
            {p.solucoes.length === 0 && p.ofertas.length === 0 ? (
              <p className="text-sm text-muted-foreground">{modo === "propria" ? "Conte aqui o que a sua empresa vende: use Ajustar a página." : "Fale com a empresa para saber o que ela pode fazer pela sua."}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {p.ofertas.map((o) => (
                  <li key={o.oferta_id}><CartaoOfertaEspecial o={o} liberada={p.condicoes_liberadas && !p.propria} aoPedir={modo === "visitante" ? () => setPedindo(paraOferta(o)) : undefined} /></li>
                ))}
                {p.solucoes.map((s) => (
                  <li key={s.titulo} className="min-w-0 rounded-[14px] border border-white/10 p-4">
                    <h3 className="break-words font-semibold">{s.titulo}</h3>
                    {s.descricao && <p className="mt-1 text-sm text-muted-foreground">{s.descricao}</p>}
                  </li>
                ))}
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
          {lateral ?? (
            <section aria-labelledby="t-contato" className="rounded-[18px] border border-menta-500/30 bg-card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-menta-400">Contato direto</p>
              <h2 id="t-contato" className="mt-1 text-lg font-semibold">Fale com esta empresa</h2>
              <p className="mt-1 text-sm text-muted-foreground">Receba uma proposta para a sua empresa. O contato fica registrado no portal.</p>
              {modo === "visitante" && p.pode_contatar ? (
                <Button className="mt-4 w-full" onClick={() => setContato(true)}><MessageSquare aria-hidden />Falar com esta empresa</Button>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">O cliente fala com a empresa por aqui, com o acesso dele ao portal.</p>
              )}
              {site && (
                <Button asChild variant="outline" className="mt-2 w-full">
                  <a href={site} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />Visitar o site</a>
                </Button>
              )}
            </section>
          )}
        </aside>
      </div>

      {modo === "visitante" && <DialogoContato perfil={p} aberto={contato} fechar={() => setContato(false)} />}
      <DialogoPedido oferta={pedindo} fechar={() => setPedindo(null)} />
    </div>
  );
}
