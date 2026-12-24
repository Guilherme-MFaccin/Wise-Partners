import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, ExternalLink, Loader2, Lock, MessageSquare, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { AvatarEmpresa, DialogoPedido } from "@/components/catalogo/Componentes";
import { SuperficieMarca } from "@/components/catalogo/SuperficieMarca";
import {
  useMapaCategorias, usePedirContato, type ConteudoPagina, type OfertaCatalogo, type OfertaPerfil, type ParteOpcional, type PerfilComunidade,
} from "@/components/catalogo/dados";
import { TextoNoLugar, TrocarImagem } from "@/components/kit/NoLugar";
import { Video } from "@/components/landing/Blocos";
import { infoCategoria } from "@/lib/areasCategoria";
import { data as fmtData, moeda, semTravessao } from "@/lib/formato";
import { urlImagemEmpresa } from "@/lib/imagens";
import { cn } from "@/lib/utils";

// Página da empresa na Comunidade (27/12/2026): uma landing page curta, igual para todas. A ordem não muda: quem é, para quem, soluções,
// benefícios, oferta especial e contato. A empresa troca textos, imagens e vídeo no próprio lugar (Ficha.tsx passa `edicao`) e liga ou
// desliga as partes opcionais. Quem visita só vê o que está preenchido. Sem texto da empresa, vale o que o banco tem (_pagina).

export type Edicao = {
  salvar: (parte: Partial<ConteudoPagina>) => void;
  imagem: (f: File, nome: string) => Promise<string>;
  trocarLogo: (f: File) => Promise<unknown>;
  trocarCapa: (f: File) => Promise<unknown>;
  ligar: (parte: ParteOpcional, ligada: boolean) => void;
  oferta: ReactNode;
  temOferta: boolean;
};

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

const H2 = "text-balance font-display text-[1.75rem] font-bold leading-[1.1] tracking-[-0.024em] sm:text-4xl";
const H3 = "text-lg font-semibold leading-snug tracking-[-0.012em]";
const APOIO = "mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground";

function Imagem({ caminho, className }: { caminho: string; className?: string }) {
  return <img src={urlImagemEmpresa(caminho)!} alt="" loading="lazy" decoding="async" className={cn("size-full object-cover", className)} />;
}

/** Uma parte da página. Na edição, as opcionais têm a chave de mostrar; desligada, vira uma linha no lugar dela. */
function Parte({ titulo, opcional, ligada, tem, edicao, children, semTitulo }: {
  titulo: string; opcional?: ParteOpcional; ligada?: boolean; tem: boolean; edicao?: Edicao; children: ReactNode; semTitulo?: boolean;
}) {
  if (!edicao) return tem && ligada !== false ? <section aria-label={semTitulo ? titulo : undefined}>{!semTitulo && <h2 className={cn(H2, "mb-6 sm:mb-8")}>{titulo}</h2>}{children}</section> : null;
  const chave = opcional && (
    <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 text-sm font-medium text-muted-foreground">
      {ligada ? "Aparece" : "Mostrar"}<Switch checked={!!ligada} onCheckedChange={(v) => edicao.ligar(opcional, v)} aria-label={`Mostrar a parte ${titulo}`} />
    </label>
  );
  if (opcional && !ligada) return <section className="!mt-3 flex items-center justify-between gap-4 rounded-[14px] border border-dashed border-border px-4 py-1.5"><h2 className="text-[0.9375rem] font-medium text-muted-foreground">{titulo}</h2>{chave}</section>;
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 sm:mb-8"><h2 className={H2}>{titulo}</h2>{chave}</div>
      {children}
    </section>
  );
}

/** Lista da página: cada item no seu lugar e, na edição, tirar e adicionar. */
function Itens<T>({ itens, max, novo, rotulo, editar, mudar, className, children }: {
  itens: T[]; max: number; novo: T; rotulo: string; editar: boolean; mudar: (l: T[]) => void; className: string; children: (x: T, trocar: (p: Partial<T>) => void, i: number) => ReactNode;
}) {
  // O envio de uma imagem demora: quando termina, troca só aquele item na lista de agora, sem desfazer o que a pessoa escreveu nesse meio tempo
  const atual = useRef(itens);
  atual.current = itens;
  return (
    <>
      <ul className={className}>
        {itens.map((x, i) => (
          <li key={i} className="relative min-w-0">
            {children(x, (p) => mudar(atual.current.map((y, j) => (j === i ? { ...y, ...p } : y))), i)}
            {editar && (
              <button type="button" onClick={() => mudar(itens.filter((_, j) => j !== i))} aria-label={`Tirar ${rotulo} ${i + 1}`}
                className="pressionavel absolute -right-2 -top-3 z-10 grid size-9 place-items-center rounded-full border border-border bg-popover text-muted-foreground shadow-sm hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11">
                <Trash2 className="size-4" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editar && itens.length < max && <Button variant="outline" className="mt-5" onClick={() => mudar([...itens, novo])}><Plus aria-hidden /> Adicionar {rotulo}</Button>}
    </>
  );
}

// Oferta especial como quem visita vê. `CartaoOferta` é a mesma peça da edição (Ficha.tsx).
export function CartaoOferta({ o, p, liberada, aoPedir }: { o: OfertaPerfil; p: PerfilComunidade; liberada: boolean; aoPedir?: () => void }) {
  return (
    <SuperficieMarca nome={p.nome} cores={p} className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-center">
      <div>
        <h3 className="text-balance font-display text-2xl font-bold leading-[1.12] tracking-[-0.022em] sm:text-[2rem]">{o.titulo}</h3>
        <p className="mt-3 max-w-[56ch] whitespace-pre-line text-[1.0625rem] leading-relaxed text-foreground/80">{o.descricao}</p>
        {o.para_quem && <p className="mt-3 text-[0.9375rem] text-foreground/70">Para {o.para_quem.charAt(0).toLowerCase() + o.para_quem.slice(1)}</p>}
      </div>
      <div>
        {liberada ? (
          <>
            {o.preco_por != null && (
              <p>
                {o.preco_de != null && <span className="block text-lg text-foreground/70">de <s className="tabular-nums">{moeda(o.preco_de)}</s> por</span>}
                <span className="block font-display text-5xl font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-6xl">{moeda(o.preco_por).replace(/,00$/, "")}</span>
              </p>
            )}
            {o.condicao && <p className={cn("text-lg font-semibold leading-snug", o.preco_por != null && "mt-3")}>{o.condicao}</p>}
          </>
        ) : <p className="flex items-start gap-2.5 text-[0.9375rem] text-foreground/80"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden />A condição aparece para clientes do grupo e parceiros Premium e Elite.</p>}
        {o.validade && <p className="mt-2 text-[0.9375rem] text-foreground/70">Válida até {fmtData(o.validade)}</p>}
        {aoPedir && liberada && <Button size="lg" className="mt-5 h-12 px-7 text-base" onClick={aoPedir}>Quero esta condição</Button>}
      </div>
    </SuperficieMarca>
  );
}

const temTexto = (...v: (string | null | undefined)[]) => v.some((x) => x?.trim());

// modo: "visitante" (empresa logada vendo outra), "propria" (a empresa vendo a própria página) ou "interno" (time da Wise)
export function PaginaEmpresa({ p, modo, edicao }: { p: PerfilComunidade; modo: "visitante" | "propria" | "interno"; edicao?: Edicao }) {
  const [contato, setContato] = useState(false);
  const mapa = useMapaCategorias().data;
  const [pedindo, setPedindo] = useState<OfertaCatalogo | null>(null);
  const e = !!edicao;
  const salvar = (parte: Partial<ConteudoPagina>) => edicao?.salvar(parte);
  const anos = p.ano_fundacao ? Math.max(0, new Date().getFullYear() - p.ano_fundacao) : null;
  const site = p.site && /^https?:\/\//i.test(p.site) ? p.site : p.site ? `https://${p.site}` : null;
  const lugar = [p.cidade, p.uf].filter(Boolean).join(", ");
  const paraOferta = (o: OfertaPerfil): OfertaCatalogo => ({
    oferta_id: o.oferta_id, titulo: o.titulo, descricao: o.descricao, para_quem: o.para_quem, condicao: o.condicao, como_usar: o.como_usar,
    validade: o.validade, parceiro_id: p.parceiro_id, empresa: p.nome, site: p.site, cliente_grupo: p.cliente_grupo, categoria: p.categorias[0] ?? null,
    categorias: p.categorias, propria: p.propria, liberada: p.condicoes_liberadas, logo_caminho: p.logo_caminho, cidade: p.cidade, uf: p.uf,
  });
  const falar = () => (modo === "visitante" && p.pode_contatar ? setContato(true) : toast.info(modo === "interno" ? "As empresas da Comunidade falam com ela por este botão." : "É por este botão que as outras empresas falam com você."));
  const botaoFalar = <Button size="lg" className="h-12 px-7 text-base" onClick={falar}><MessageSquare aria-hidden />Falar com a {p.nome}</Button>;

  const casos = p.casos.length > 0;
  const tem: Record<ParteOpcional, boolean> = {
    video: !!p.video, passos: p.passos.length > 0, oferta: edicao ? edicao.temOferta : p.ofertas.length > 0, planos: p.planos.length > 0, casos: casos || !!p.cases,
    depoimentos: p.depoimentos.some((d) => d.texto), fotos: p.fotos.some((f) => f.imagem), numeros: !!(p.ano_fundacao || p.clientes_ativos), perguntas: p.perguntas.length > 0,
  };
  const parte = (k: ParteOpcional) => ({ opcional: k, ligada: p.secoes[k] ?? tem[k], tem: tem[k], edicao });
  const fatos = ([["Segmentos", p.segmentos], ["Porte", p.porte_cliente], ["Cobrança", p.modelo_cobranca], ["Certificações", p.certificacoes]] as [string, string | null][]).filter(([, v]) => v);

  return (
    <article className="space-y-14 sm:space-y-20">
      <SuperficieMarca nome={p.nome} cores={p} imagem={p.banner_caminho} reserva={`/comunidade/_areas/${(p.categorias[0] && infoCategoria(mapa, p.categorias[0]).area) || "outros"}.jpg`}
        acao={edicao && <TrocarImagem rotulo="Trocar a capa" aoEscolher={edicao.trocarCapa} />}>
        <div className="flex max-w-2xl flex-col justify-center p-5 pb-8 sm:min-h-[27rem] sm:w-[62%] sm:p-10 lg:p-12">
          <div className="flex flex-wrap items-center gap-3">
            <AvatarEmpresa nome={p.nome} caminho={p.logo_caminho} tamanho="lg" className="size-16 rounded-[16px] sm:size-20 sm:rounded-[20px]" />
            {edicao && <TrocarImagem rotulo="Trocar o logo" aoEscolher={edicao.trocarLogo} />}
            {!edicao && <SeloNivelComunidade nivel={p.nivel} tipo={p.tipo} className={p.nivel === "elite" ? undefined : "bg-card text-foreground"} />}
          </div>
          <h1 className="mt-5 break-words font-display text-4xl font-bold leading-[1.02] tracking-[-0.03em] sm:text-5xl lg:text-6xl">{p.nome}</h1>
          <div className="mt-3 text-balance text-xl font-semibold leading-snug tracking-[-0.015em] sm:text-2xl">
            <TextoNoLugar valor={p.chamada} editar={e} max={120} rotulo="Chamada" exemplo="Em uma linha, o que a sua empresa resolve" aoSalvar={(v) => salvar({ chamada: v })} />
          </div>
          <div className="mt-3 text-[1.0625rem] leading-relaxed text-foreground/80">
            <TextoNoLugar valor={p.o_que_faz} editar={e} linhas max={600} rotulo="O que a empresa faz" exemplo="Quem é a sua empresa, em duas ou três frases" aoSalvar={(v) => salvar({ o_que_faz: v })} />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {botaoFalar}
            {site && <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base"><a href={site} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />Visitar o site</a></Button>}
          </div>
          {(lugar || p.cliente_grupo) && <p className="mt-5 text-sm text-foreground/70">{lugar}{p.cliente_grupo && `${lugar ? ". " : ""}Cliente do Grupo Tríade`}</p>}
        </div>
      </SuperficieMarca>

      <Parte titulo="Veja em vídeo" {...parte("video")}>
        {p.video && <Video url={p.video} />}
        {edicao && (
          <div className="mt-4 text-[0.9375rem]">
            <TextoNoLugar valor={p.video} editar max={220} rotulo="Link do vídeo" exemplo="Cole o link do vídeo no YouTube ou no Vimeo" aoSalvar={(v) => salvar({ video: v || null })} />
          </div>
        )}
      </Parte>

      <Parte titulo="Para quem é" tem={temTexto(p.para_quem, p.regioes) || fatos.length > 0} edicao={edicao}>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-14">
          <div className="text-pretty text-xl font-medium leading-[1.4] tracking-[-0.012em] sm:text-2xl">
            <TextoNoLugar valor={p.para_quem} editar={e} linhas max={400} rotulo="Para quem é" exemplo="Que empresas você atende e em que momento elas procuram você" aoSalvar={(v) => salvar({ para_quem: v })} />
          </div>
          <dl className="space-y-4 text-[0.9375rem]">
            {(e || p.regioes) && (
              <div><dt className="text-muted-foreground">Onde atende</dt><dd className="mt-0.5 font-medium">
                <TextoNoLugar valor={p.regioes} editar={e} max={120} rotulo="Onde atende" exemplo="Cidades, estados ou todo o Brasil" aoSalvar={(v) => salvar({ regioes: v })} /></dd></div>
            )}
            {fatos.map(([r, v]) => <div key={r}><dt className="text-muted-foreground">{r}</dt><dd className="mt-0.5 whitespace-pre-line break-words font-medium">{v}</dd></div>)}
          </dl>
        </div>
      </Parte>

      <Parte titulo="Soluções" tem={p.solucoes.length > 0} edicao={edicao}>
        <Itens itens={p.solucoes} max={6} rotulo="solução" editar={e} novo={{ titulo: "", descricao: null, imagem: null }} mudar={(solucoes) => salvar({ solucoes })}
          className={cn("grid gap-x-6 gap-y-10 sm:grid-cols-2", p.solucoes.length !== 2 && p.solucoes.length !== 4 && "xl:grid-cols-3")}>
          {(s, trocar, i) => (
            <div>
              {(s.imagem || e) && (
                <div className="relative mb-4 aspect-[16/10] overflow-hidden rounded-[18px] bg-muted">
                  {s.imagem && <Imagem caminho={s.imagem} />}
                  {edicao && <TrocarImagem cheio={!s.imagem} rotulo={s.imagem ? "Trocar" : "Pôr uma imagem"} className={s.imagem ? "absolute bottom-3 left-3" : undefined}
                    aoEscolher={async (f) => trocar({ imagem: await edicao.imagem(f, `solucao-${i + 1}`) })} />}
                </div>
              )}
              <h3 className={H3}><TextoNoLugar valor={s.titulo} editar={e} max={80} rotulo={`Nome da solução ${i + 1}`} exemplo="Nome do produto ou serviço" aoSalvar={(titulo) => trocar({ titulo })} /></h3>
              <div className={APOIO}><TextoNoLugar valor={s.descricao} editar={e} max={300} rotulo={`Descrição da solução ${i + 1}`} exemplo="O que ela resolve, em uma frase" aoSalvar={(descricao) => trocar({ descricao })} /></div>
            </div>
          )}
        </Itens>
      </Parte>

      <Parte titulo={`Por que a ${p.nome}`} tem={p.beneficios.length > 0} edicao={edicao}>
        <Itens itens={p.beneficios} max={6} rotulo="benefício" editar={e} novo={{ titulo: "", texto: null }} mudar={(beneficios) => salvar({ beneficios })} className="grid gap-x-10 sm:grid-cols-2">
          {(b, trocar, i) => (
            <div className="flex h-full gap-4 border-t border-border py-5">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-menta-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <h3 className={H3}><TextoNoLugar valor={b.titulo} editar={e} max={80} rotulo={`Benefício ${i + 1}`} exemplo="O que o cliente ganha" aoSalvar={(titulo) => trocar({ titulo })} /></h3>
                {(e || b.texto) && <div className={APOIO}><TextoNoLugar valor={b.texto} editar={e} max={200} rotulo={`Detalhe do benefício ${i + 1}`} exemplo="Um detalhe que comprova (opcional)" aoSalvar={(texto) => trocar({ texto })} /></div>}
              </div>
            </div>
          )}
        </Itens>
      </Parte>

      <Parte titulo="Como funciona" {...parte("passos")}>
        <Itens itens={p.passos} max={4} rotulo="passo" editar={e} novo={{ titulo: "", texto: null }} mudar={(passos) => salvar({ passos })} className={cn("grid gap-8 sm:grid-cols-2", p.passos.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
          {(x, trocar, i) => (
            <div>
              <p className="font-display text-4xl font-bold leading-none tracking-[-0.03em] text-muted-foreground tabular-nums" aria-hidden>{i + 1}</p>
              <h3 className={cn(H3, "mt-3")}><TextoNoLugar valor={x.titulo} editar={e} max={80} rotulo={`Passo ${i + 1}`} exemplo="O que acontece" aoSalvar={(titulo) => trocar({ titulo })} /></h3>
              {(e || x.texto) && <div className={APOIO}><TextoNoLugar valor={x.texto} editar={e} max={200} rotulo={`Detalhe do passo ${i + 1}`} exemplo="Em uma frase" aoSalvar={(texto) => trocar({ texto })} /></div>}
            </div>
          )}
        </Itens>
      </Parte>

      <Parte titulo="Oferta especial da Comunidade Wise Partners" {...parte("oferta")}>
        {edicao ? edicao.oferta : (
          <div className="space-y-5">
            {p.ofertas.map((o) => <CartaoOferta key={o.oferta_id} o={o} p={p} liberada={p.condicoes_liberadas} aoPedir={modo === "visitante" ? () => setPedindo(paraOferta(o)) : undefined} />)}
          </div>
        )}
      </Parte>

      <Parte titulo="Preços" {...parte("planos")}>
        <Itens itens={p.planos} max={3} rotulo="plano" editar={e} novo={{ nome: "", preco: null, detalhe: null, itens: null }} mudar={(planos) => salvar({ planos })} className={cn("grid gap-5", p.planos.length === 2 && "md:grid-cols-2", p.planos.length === 3 && "md:grid-cols-3")}>
          {(x, trocar, i) => (
            <div className="h-full rounded-[22px] border border-border bg-card p-6">
              <h3 className={H3}><TextoNoLugar valor={x.nome} editar={e} max={60} rotulo={`Nome do plano ${i + 1}`} exemplo="Nome do plano" aoSalvar={(nome) => trocar({ nome })} /></h3>
              {(e || x.preco) && <div className="mt-2 font-display text-3xl font-bold leading-tight tracking-[-0.025em] tabular-nums"><TextoNoLugar valor={x.preco} editar={e} max={60} rotulo={`Preço do plano ${i + 1}`} exemplo="R$ 490 por mês" aoSalvar={(preco) => trocar({ preco })} /></div>}
              {(e || x.detalhe) && <div className={APOIO}><TextoNoLugar valor={x.detalhe} editar={e} max={200} rotulo={`Detalhe do plano ${i + 1}`} exemplo="Para quem é este plano" aoSalvar={(detalhe) => trocar({ detalhe })} /></div>}
              {e ? <div className="mt-4 text-[0.9375rem]"><TextoNoLugar valor={x.itens} editar linhas max={400} rotulo={`O que o plano ${i + 1} inclui`} exemplo="O que inclui, um item por linha" aoSalvar={(itens) => trocar({ itens })} /></div>
                : x.itens && <ul className="mt-4 space-y-2 text-[0.9375rem]">{x.itens.split("\n").filter((t) => t.trim()).map((t) => <li key={t} className="flex gap-2.5"><CheckCircle2 className="mt-1 size-4 shrink-0 text-menta-400" aria-hidden />{t}</li>)}</ul>}
            </div>
          )}
        </Itens>
      </Parte>

      <Parte titulo="Resultados de clientes" {...parte("casos")}>
        {!casos && p.cases && <p className="mb-5 max-w-[68ch] whitespace-pre-line text-[1.0625rem] leading-relaxed">{p.cases}</p>}
        <Itens itens={p.casos} max={4} rotulo="resultado" editar={e} novo={{ cliente: "", resultado: null, imagem: null }} mudar={(l) => salvar({ casos: l })} className={cn("grid gap-6", p.casos.length > 1 && "md:grid-cols-2")}>
          {(x, trocar, i) => (
            <div className={cn("grid h-full overflow-hidden rounded-[22px] border border-border bg-card", (x.imagem || e) && "sm:grid-cols-[38%_minmax(0,1fr)]")}>
              {(x.imagem || e) && (
                <div className="relative aspect-[16/10] bg-muted sm:aspect-auto">
                  {x.imagem && <Imagem caminho={x.imagem} className="absolute inset-0" />}
                  {edicao && <TrocarImagem cheio={!x.imagem} rotulo={x.imagem ? "Trocar" : "Imagem"} className={x.imagem ? "absolute bottom-3 left-3" : "rounded-none"} aoEscolher={async (f) => trocar({ imagem: await edicao.imagem(f, `caso-${i + 1}`) })} />}
                </div>
              )}
              <div className="p-5 sm:p-6">
                <div className="text-lg font-semibold leading-snug tracking-[-0.012em]"><TextoNoLugar valor={x.resultado} editar={e} max={300} rotulo={`Resultado ${i + 1}`} exemplo="O que mudou para o cliente" aoSalvar={(resultado) => trocar({ resultado })} /></div>
                <div className="mt-3 text-[0.9375rem] text-muted-foreground"><TextoNoLugar valor={x.cliente} editar={e} max={80} rotulo={`Cliente do resultado ${i + 1}`} exemplo="Nome do cliente" aoSalvar={(cliente) => trocar({ cliente })} /></div>
              </div>
            </div>
          )}
        </Itens>
      </Parte>

      <Parte titulo="O que os clientes dizem" {...parte("depoimentos")}>
        <Itens itens={p.depoimentos} max={3} rotulo="depoimento" editar={e} novo={{ texto: "", autor: null, cargo: null }} mudar={(depoimentos) => salvar({ depoimentos })} className={cn("grid gap-8", p.depoimentos.length === 2 && "md:grid-cols-2", p.depoimentos.length === 3 && "lg:grid-cols-3")}>
          {(x, trocar, i) => (
            <figure>
              <blockquote className="max-w-[60ch] text-pretty text-xl font-medium leading-[1.4] tracking-[-0.012em]"><TextoNoLugar valor={x.texto} editar={e} max={400} rotulo={`Depoimento ${i + 1}`} exemplo="As palavras do cliente" aoSalvar={(texto) => trocar({ texto })} /></blockquote>
              <figcaption className="mt-4 text-[0.9375rem]">
                <TextoNoLugar className="font-semibold" valor={x.autor} editar={e} max={80} rotulo={`Quem disse o depoimento ${i + 1}`} exemplo="Nome de quem disse" aoSalvar={(autor) => trocar({ autor })} />
                <TextoNoLugar className={cn("text-muted-foreground", e && "mt-2")} valor={x.cargo} editar={e} max={100} rotulo={`Cargo e empresa do depoimento ${i + 1}`} exemplo="Cargo e empresa" aoSalvar={(cargo) => trocar({ cargo })} />
              </figcaption>
            </figure>
          )}
        </Itens>
      </Parte>

      <Parte titulo="Fotos" {...parte("fotos")}>
        <Itens itens={p.fotos} max={6} rotulo="foto" editar={e} novo={{ imagem: null, legenda: null }} mudar={(fotos) => salvar({ fotos })} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {(x, trocar, i) => (x.imagem || e) && (
            <figure>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-muted">
                {x.imagem && <Imagem caminho={x.imagem} />}
                {edicao && <TrocarImagem cheio={!x.imagem} rotulo={x.imagem ? "Trocar" : "Escolher a foto"} className={x.imagem ? "absolute bottom-3 left-3" : undefined} aoEscolher={async (f) => trocar({ imagem: await edicao.imagem(f, `foto-${i + 1}`) })} />}
              </div>
              {(e || x.legenda) && <figcaption className="mt-2 text-sm text-muted-foreground"><TextoNoLugar valor={x.legenda} editar={e} max={100} rotulo={`Legenda da foto ${i + 1}`} exemplo="Legenda (opcional)" aoSalvar={(legenda) => trocar({ legenda })} /></figcaption>}
            </figure>
          )}
        </Itens>
      </Parte>

      <Parte titulo="Em números" {...parte("numeros")}>
        <dl className="grid gap-8 sm:grid-cols-2">
          {([["ano_fundacao", e ? p.ano_fundacao : anos, e ? "Ano de fundação" : anos === 1 ? "ano de mercado" : "anos de mercado"], ["clientes_ativos", p.clientes_ativos, "clientes atendidos"]] as const).map(([k, v, r]) => (e || v) ? (
            <div key={k} className="flex flex-col-reverse justify-end">
              <dt className="mt-1 text-[1.0625rem] text-muted-foreground">{r}</dt>
              <dd className="font-display text-5xl font-bold leading-none tracking-[-0.035em] tabular-nums sm:text-6xl">
                {e ? <TextoNoLugar valor={v ? String(v) : null} editar max={7} rotulo={r} exemplo="0" aoSalvar={(t) => salvar({ [k]: Number(t.replace(/\D/g, "")) || null })} /> : v!.toLocaleString("pt-BR")}
              </dd>
            </div>
          ) : null)}
        </dl>
      </Parte>

      <Parte titulo="Perguntas frequentes" {...parte("perguntas")}>
        <Itens itens={p.perguntas} max={6} rotulo="pergunta" editar={e} novo={{ pergunta: "", resposta: null }} mudar={(perguntas) => salvar({ perguntas })} className="border-t border-border">
          {(x, trocar, i) => e ? (
            <div className="border-b border-border py-5">
              <h3 className={H3}><TextoNoLugar valor={x.pergunta} editar max={140} rotulo={`Pergunta ${i + 1}`} exemplo="O que os clientes sempre perguntam" aoSalvar={(pergunta) => trocar({ pergunta })} /></h3>
              <div className={cn(APOIO, "mt-3")}><TextoNoLugar valor={x.resposta} editar linhas max={500} rotulo={`Resposta ${i + 1}`} exemplo="A resposta, direta" aoSalvar={(resposta) => trocar({ resposta })} /></div>
            </div>
          ) : (
            <details className="group border-b border-border">
              <summary className={cn(H3, "flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden")}>
                {x.pergunta}<Plus className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className="max-w-[68ch] whitespace-pre-line pb-5 text-[0.9375rem] leading-relaxed text-muted-foreground">{x.resposta}</p>
            </details>
          )}
        </Itens>
      </Parte>

      <SuperficieMarca nome={p.nome} cores={p} className="px-6 py-10 sm:px-12 sm:py-14">
        <h2 className="max-w-[18ch] text-balance font-display text-3xl font-bold leading-[1.06] tracking-[-0.028em] sm:text-5xl">Fale com a {p.nome}</h2>
        <p className="mt-3 max-w-[52ch] text-[1.0625rem] text-foreground/80">Conte o que a sua empresa precisa e receba uma proposta. O contato fica registrado no portal.</p>
        <div className="mt-6">{botaoFalar}</div>
      </SuperficieMarca>

      {modo === "visitante" && <DialogoContato perfil={p} aberto={contato} fechar={() => setContato(false)} />}
      <DialogoPedido oferta={pedindo} fechar={() => setPedindo(null)} />
    </article>
  );
}
