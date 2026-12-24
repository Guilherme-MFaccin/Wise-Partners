import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, ExternalLink, EyeOff, FileText, Globe, Loader2, Lock, MapPin, MessageSquare, Play, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AvatarEmpresa, CapaEmpresa, DialogoPedido } from "@/components/catalogo/Componentes";
import { SuperficieMarca } from "@/components/catalogo/SuperficieMarca";
import {
  PARTES, useMapaCategorias, usePedirContato, type ConteudoPagina, type ListasPagina, type OfertaCatalogo, type OfertaPerfil, type Parte, type ParteOpcional, type PerfilComunidade,
} from "@/components/catalogo/dados";
import { EditarMidia, Midia, type EnviosMidia } from "@/components/kit/Midia";
import { TextoNoLugar, TrocarImagem } from "@/components/kit/NoLugar";
import { infoCategoria } from "@/lib/areasCategoria";
import { data as fmtData, moeda, semTravessao } from "@/lib/formato";
import { urlImagemEmpresa } from "@/lib/imagens";
import { abrirLink, lerVideo } from "@/lib/midia";
import { cn } from "@/lib/utils";

// Página da empresa na Comunidade (27/12/2026): o banner é só a faixa de cima, com o logo e o nome logo abaixo. O desenho é igual para todas;
// a empresa escolhe as partes, a ordem, os títulos e o conteúdo, com imagem, vídeo, reel ou link em cada item. Ela troca tudo no próprio
// lugar (Ficha.tsx passa `edicao`). Quem visita só vê o que está preenchido. Sem texto da empresa, vale o que o banco tem (_pagina).

export type Edicao = {
  salvar: (parte: Partial<ConteudoPagina>) => void;
  envios: EnviosMidia;
  trocarLogo: (f: File) => Promise<unknown>;
  trocarCapa: (f: File) => Promise<unknown>;
  ligar: (parte: ParteOpcional, ligada: boolean) => void;
  mover: (parte: Parte, para: -1 | 1) => void;
  etiquetas: ReactNode;
  oferta: ReactNode;
  temOferta: boolean;
};

/** O título de partida de cada parte. A empresa pode trocar. */
export const tituloDaParte = (k: Parte, nome: string): string => ({
  video: "Veja em vídeo", para_quem: "Para quem é", solucoes: "Soluções", beneficios: `Por que a ${nome}`, casos: "Resultados de clientes", depoimentos: "O que os clientes dizem",
  clientes: "Quem já é cliente", numeros: "Em números", oferta: "Oferta especial da Comunidade", planos: "Preços", passos: "Como funciona", fotos: "Galeria", equipe: "Quem vai atender você",
  livres: `Mais sobre a ${nome}`, materiais: "Materiais", perguntas: "Perguntas frequentes",
}[k]);
export const EXPLICA_PARTE: Record<ParteOpcional, string> = {
  video: "Um vídeo de apresentação", casos: "Histórias com número, foto, vídeo ou reel", depoimentos: "A fala do cliente, em texto ou vídeo", clientes: "Os logos de quem você atende",
  numeros: "Os seus números principais", oferta: "Uma condição só para a Comunidade", planos: "Planos e valores", passos: "O passo a passo do serviço", fotos: "Fotos, vídeos e reels",
  equipe: "Quem o cliente vai conhecer", livres: "Texto livre com imagem, vídeo e botão", materiais: "PDF, apresentação ou artigo", perguntas: "O que sempre perguntam",
};
/** Um item em branco de cada lista, para começar a escrever. */
export const NOVO: { [K in keyof ListasPagina]: ListasPagina[K][number] } = {
  solucoes: { titulo: "", descricao: null, imagem: null }, beneficios: { titulo: "", texto: null }, passos: { titulo: "", texto: null }, planos: { nome: "", preco: null, detalhe: null, itens: null },
  casos: { cliente: "", numero: null, resultado: null, imagem: null }, depoimentos: { texto: "", autor: null, cargo: null }, clientes: { nome: "", imagem: null }, fotos: { imagem: null, legenda: null },
  indicadores: { valor: "", rotulo: null }, equipe: { nome: "", cargo: null, imagem: null }, materiais: { titulo: "", descricao: null, link: null }, livres: { titulo: "", texto: null, imagem: null },
  perguntas: { pergunta: "", resposta: null },
};
export const OBRIGATORIAS: readonly Parte[] = ["para_quem", "solucoes", "beneficios"];
/** A ordem que a empresa escolheu; parte que ela nunca moveu entra na posição de partida. */
export function ordemDasPartes(salva: Parte[] | undefined): Parte[] {
  const r = (salva ?? []).filter((k) => PARTES.includes(k));
  PARTES.forEach((k, i) => {
    if (r.includes(k)) return;
    const antes = PARTES.slice(0, i).reverse().find((x) => r.includes(x));
    r.splice(antes ? r.indexOf(antes) + 1 : 0, 0, k);
  });
  return r;
}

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

const H2 = "text-balance font-display text-[1.625rem] font-bold leading-[1.12] tracking-[-0.024em] sm:text-[2.125rem]";
const H3 = "text-lg font-semibold leading-snug tracking-[-0.012em]";
const APOIO = "mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground";
const CAIXA = "rounded-[24px] border border-border bg-card";
const ICONE = "pressionavel grid size-9 [@media(pointer:coarse)]:size-11 place-items-center rounded-full border border-border bg-popover text-muted-foreground shadow-sm hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11";

function SaibaMais({ link, rotulo = "Saiba mais", sobre }: { link?: string | null; rotulo?: string; sobre: string }) {
  const url = abrirLink(link);
  return url ? <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-menta-400 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{rotulo}<ExternalLink className="size-4" aria-hidden /><span className="sr-only">, {sobre} (abre em outra aba)</span></a> : null;
}

/** Lista da página: cada item no seu lugar e, na edição, mudar a ordem, tirar e adicionar. */
function Itens<T extends object>({ itens, max, novo, rotulo, editar, emPe, mudar, className, children }: {
  itens: T[]; max: number; novo: T; rotulo: string; editar: boolean; emPe?: boolean; mudar: (l: T[]) => void; className: string; children: (x: T, trocar: (p: Partial<T>) => void, i: number) => ReactNode;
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
              <div className="absolute -right-1.5 -top-3.5 z-20 flex gap-1">
                {i > 0 && <button type="button" className={ICONE} aria-label={`Passar ${rotulo} ${i + 1} para antes`} onClick={() => mudar(itens.map((y, j) => (j === i - 1 ? itens[i] : j === i ? itens[i - 1] : y)))}>{emPe ? <ArrowUp className="size-4" aria-hidden /> : <ArrowLeft className="size-4" aria-hidden />}</button>}
                <button type="button" className={cn(ICONE, "hover:text-destructive")} aria-label={`Tirar ${rotulo} ${i + 1}`} onClick={() => mudar(itens.filter((_, j) => j !== i))}><Trash2 className="size-4" aria-hidden /></button>
              </div>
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

/** "R$ 490 por mês": o período sai menor, ao lado do valor. */
function Preco({ v }: { v: string }) {
  const m = v.match(/^(.*\d)\s*(\/.+|por .+)$/i);
  return m ? <>{m[1]} <span className="font-sans text-base font-medium tracking-normal text-muted-foreground">{m[2]}</span></> : <>{v}</>;
}

/** O ícone diz o que abre: vídeo, arquivo ou página. */
function IconeMaterial({ link }: { link: string | null }) {
  const I = lerVideo(link) ? Play : /\.pdf(\?|$)/i.test(link ?? "") ? FileText : Globe;
  return <I className="size-5" aria-hidden />;
}

const colunas = (n: number) => (n === 1 ? "" : n === 2 || n === 4 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3");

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

  const fatos = ([["Segmentos", p.segmentos], ["Porte", p.porte_cliente], ["Cobrança", p.modelo_cobranca], ["Certificações", p.certificacoes]] as [string, string | null][]).filter(([, v]) => v);
  const numeros = [
    ...p.indicadores.filter((x) => x.valor).map((x) => ({ valor: x.valor!, rotulo: x.rotulo ?? "" })),
    ...(anos ? [{ valor: String(anos), rotulo: anos === 1 ? "ano de mercado" : "anos de mercado" }] : []),
    ...(p.clientes_ativos ? [{ valor: p.clientes_ativos.toLocaleString("pt-BR"), rotulo: "clientes atendidos" }] : []),
  ].slice(0, 6);
  const tem: Record<Parte, boolean> = {
    para_quem: [p.para_quem, p.regioes].some((x) => x?.trim()) || fatos.length > 0, solucoes: p.solucoes.length > 0, beneficios: p.beneficios.length > 0, video: !!lerVideo(p.video),
    passos: p.passos.length > 0, oferta: edicao ? edicao.temOferta : p.ofertas.length > 0, planos: p.planos.length > 0, casos: p.casos.length > 0 || !!p.cases,
    depoimentos: p.depoimentos.some((d) => d.texto || d.video), clientes: p.clientes.length > 0, fotos: p.fotos.some((f) => f.imagem || f.video), numeros: numeros.length > 0,
    equipe: p.equipe.length > 0, livres: p.livres.length > 0, materiais: p.materiais.some((m) => m.link), perguntas: p.perguntas.length > 0,
  };
  const ligada = (k: Parte) => OBRIGATORIAS.includes(k) || (p.secoes[k as ParteOpcional] ?? tem[k]);
  const ordem = ordemDasPartes(p.ordem);
  const visiveis = ordem.filter((k) => ligada(k) && (e || tem[k]));
  const escondidas = ordem.filter((k) => !ligada(k)) as ParteOpcional[];
  const texto = (valor: string | null | undefined, max: number, rotulo: string, exemplo: string, aoSalvar: (v: string) => void, linhas?: boolean, className?: string) =>
    <TextoNoLugar valor={valor} editar={e} max={max} rotulo={rotulo} exemplo={exemplo} aoSalvar={aoSalvar} linhas={linhas} className={className} />;

  const conteudo: Record<Parte, () => ReactNode> = {
    video: () => {
      const v = lerVideo(p.video);
      return (
        <Midia video={p.video} titulo={`Vídeo da ${p.nome}`} className={cn("rounded-[24px]", v?.vertical ? "mx-auto aspect-[4/5] w-full max-w-md" : "aspect-video w-full")}>
          {edicao && <EditarMidia valor={{ video: p.video }} campos={["video"]} envios={edicao.envios} cheio={!p.video} rotulo="Vídeo de apresentação" className={p.video ? "absolute bottom-3 left-3" : undefined} aoSalvar={(x) => salvar({ video: x.video ?? null })} />}
        </Midia>
      );
    },
    para_quem: () => (
      <div className={cn("grid gap-7 p-6 sm:p-9", CAIXA, (e || p.regioes || fatos.length > 0) && "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-14")}>
        <div className="text-pretty text-xl font-medium leading-[1.4] tracking-[-0.012em] sm:text-2xl">
          {texto(p.para_quem, 400, "Para quem é", "Que empresas você atende e em que momento elas procuram você", (v) => salvar({ para_quem: v }), true)}
        </div>
        {(e || p.regioes || fatos.length > 0) && (
          <dl className="divide-y divide-border self-start text-[0.9375rem]">
            {(e || p.regioes) && <div className="pb-3"><dt className="text-muted-foreground">Onde atende</dt><dd className="mt-0.5 font-medium">{texto(p.regioes, 120, "Onde atende", "Cidades, estados ou todo o Brasil", (v) => salvar({ regioes: v }))}</dd></div>}
            {fatos.map(([r, v]) => <div key={r} className="py-3 last:pb-0"><dt className="text-muted-foreground">{r}</dt><dd className="mt-0.5 whitespace-pre-line break-words font-medium">{v}</dd></div>)}
          </dl>
        )}
      </div>
    ),
    solucoes: () => (
      <Itens itens={p.solucoes} max={9} rotulo="solução" editar={e} novo={NOVO.solucoes} mudar={(solucoes) => salvar({ solucoes })} className={cn("grid gap-5 sm:gap-6", colunas(p.solucoes.length))}>
        {(s, trocar, i) => (
          <div className={cn("flex h-full flex-col overflow-hidden", CAIXA)}>
            {(s.imagem || lerVideo(s.video) || e) && (
              <Midia imagem={s.imagem} video={s.video} titulo={s.titulo || `Solução ${i + 1}`} className={p.solucoes.length === 1 ? "aspect-[21/9]" : "aspect-[16/10]"}>
                {edicao && <EditarMidia valor={s} campos={["imagem", "video", "link"]} envios={edicao.envios} cheio={!s.imagem && !s.video} rotulo={`Solução ${i + 1}`} className={s.imagem || s.video ? "absolute bottom-3 left-3" : undefined} aoSalvar={trocar} />}
              </Midia>
            )}
            <div className="flex flex-1 flex-col items-start p-5 sm:p-6">
              <h3 className={cn(H3, "w-full")}>{texto(s.titulo, 80, `Nome da solução ${i + 1}`, "Nome do produto ou serviço", (titulo) => trocar({ titulo }))}</h3>
              <div className={cn(APOIO, "w-full")}>{texto(s.descricao, 300, `Descrição da solução ${i + 1}`, "O que ela resolve, em uma frase", (descricao) => trocar({ descricao }))}</div>
              <SaibaMais link={s.link} sobre={s.titulo} />
            </div>
          </div>
        )}
      </Itens>
    ),
    beneficios: () => (
      <div className={cn("px-6 py-2 sm:px-9 sm:py-4", CAIXA, e && "pb-6 pt-6")}>
        <Itens itens={p.beneficios} max={8} rotulo="benefício" editar={e} novo={NOVO.beneficios} mudar={(beneficios) => salvar({ beneficios })} className={cn("grid sm:gap-x-12", p.beneficios.length > 1 && "sm:grid-cols-2", e && "gap-y-4")}>
          {(b, trocar, i) => (
            <div className="flex h-full gap-4 py-4 sm:py-5">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-menta-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <h3 className={H3}>{texto(b.titulo, 80, `Benefício ${i + 1}`, "O que o cliente ganha", (titulo) => trocar({ titulo }))}</h3>
                {(e || b.texto) && <div className={APOIO}>{texto(b.texto, 200, `Detalhe do benefício ${i + 1}`, "Um detalhe que comprova (opcional)", (t) => trocar({ texto: t }))}</div>}
              </div>
            </div>
          )}
        </Itens>
      </div>
    ),
    casos: () => (
      <>
        {!p.casos.length && p.cases && <p className={cn("whitespace-pre-line p-6 text-[1.0625rem] leading-relaxed sm:p-9", CAIXA, e && "mb-5")}>{p.cases}</p>}
        <Itens itens={p.casos} max={9} rotulo="resultado" editar={e} novo={NOVO.casos} mudar={(casos) => salvar({ casos })} className={cn("grid gap-5 sm:gap-6", p.casos.length > 1 && "md:grid-cols-2", !e && p.casos.length > 1 && p.casos.length % 2 === 1 && "md:[&>li:first-child]:col-span-2")}>
          {(x, trocar, i) => {
            const largo = p.casos.length === 1 || (!e && i === 0 && p.casos.length % 2 === 1);
            const midia = !!(x.imagem || lerVideo(x.video));
            return (
              <div className={cn("grid h-full content-start overflow-hidden", CAIXA, largo && (midia || e) && "md:grid-cols-2 md:content-stretch")}>
                {(midia || e) && (
                  <Midia imagem={x.imagem} video={x.video} titulo={x.cliente || `Resultado ${i + 1}`} className={cn("aspect-[16/10]", largo && "md:aspect-auto md:min-h-80")}>
                    {edicao && <EditarMidia valor={x} campos={["imagem", "video", "link"]} envios={edicao.envios} cheio={!midia} rotulo={`Resultado ${i + 1}`} className={midia ? "absolute bottom-3 left-3" : undefined} aoSalvar={trocar} />}
                  </Midia>
                )}
                <div className={cn("p-5 sm:p-7", largo && "md:self-center md:p-9")}>
                  <div className="text-[0.9375rem] font-medium text-muted-foreground">{texto(x.cliente, 80, `Cliente do resultado ${i + 1}`, "Nome do cliente", (cliente) => trocar({ cliente }))}</div>
                  {(e || x.numero) && <div className={cn("mt-2 font-display font-bold leading-none tracking-[-0.035em] tabular-nums text-menta-400", largo ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl")}>{texto(x.numero, 20, `Número do resultado ${i + 1}`, "32%", (numero) => trocar({ numero }))}</div>}
                  <div className={cn("text-balance font-semibold leading-snug tracking-[-0.014em]", x.numero || e ? "mt-3 text-lg" : "mt-2 text-xl sm:text-2xl")}>{texto(x.resultado, 300, `Resultado ${i + 1}`, "O que mudou para o cliente", (resultado) => trocar({ resultado }))}</div>
                  {e ? <div className={cn(APOIO, "mt-3")}>{texto(x.detalhe, 800, `História do resultado ${i + 1}`, "A história completa (opcional)", (detalhe) => trocar({ detalhe }), true)}</div> : x.detalhe && (
                    <details className="group mt-3">
                      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[0.9375rem] font-semibold text-menta-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">Ler a história<Plus className="size-4 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" aria-hidden /></summary>
                      <p className="mt-1 whitespace-pre-line text-[0.9375rem] leading-relaxed text-muted-foreground">{x.detalhe}</p>
                    </details>
                  )}
                  <SaibaMais link={x.link} rotulo="Ver o caso completo" sobre={x.cliente ?? ""} />
                </div>
              </div>
            );
          }}
        </Itens>
      </>
    ),
    depoimentos: () => (
      <Itens itens={p.depoimentos} max={6} rotulo="depoimento" editar={e} novo={NOVO.depoimentos} mudar={(depoimentos) => salvar({ depoimentos })} className={cn("grid gap-5 sm:gap-6", colunas(p.depoimentos.length))}>
        {(x, trocar, i) => {
          const foto = urlImagemEmpresa(x.imagem);
          const comVideo = !!lerVideo(x.video);
          return (
            <figure className={cn("flex h-full flex-col overflow-hidden", CAIXA)}>
              {comVideo && <Midia imagem={x.imagem} video={x.video} titulo={`Depoimento de ${x.autor || "cliente"}`} className="aspect-[16/10]" />}
              <div className="flex flex-1 flex-col p-6 sm:p-7">
                {(e || x.texto) && <blockquote className={cn("text-pretty font-medium leading-[1.45] tracking-[-0.01em]", p.depoimentos.length === 1 ? "text-xl sm:text-2xl" : "text-lg")}>{texto(x.texto, 400, `Depoimento ${i + 1}`, "As palavras do cliente", (t) => trocar({ texto: t }))}</blockquote>}
                <figcaption className="mt-auto flex items-center gap-3 pt-6 text-[0.9375rem]">
                  {foto && !comVideo && <img src={foto} alt="" loading="lazy" className="size-12 shrink-0 rounded-full object-cover" />}
                  <span className="min-w-0 flex-1">
                    {texto(x.autor, 80, `Quem disse o depoimento ${i + 1}`, "Nome de quem disse", (autor) => trocar({ autor }), false, "font-semibold")}
                    {texto(x.cargo, 100, `Cargo e empresa do depoimento ${i + 1}`, "Cargo e empresa", (cargo) => trocar({ cargo }), false, cn("text-muted-foreground", e && "mt-2"))}
                  </span>
                </figcaption>
                {edicao && <EditarMidia valor={x} campos={["imagem", "video"]} envios={edicao.envios} rotulo={`Depoimento ${i + 1}`} className="mt-5 self-start" aoSalvar={trocar} />}
              </div>
            </figure>
          );
        }}
      </Itens>
    ),
    clientes: () => (
      <Itens itens={p.clientes} max={12} rotulo="cliente" editar={e} novo={NOVO.clientes} mudar={(clientes) => salvar({ clientes })} className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4", e && "gap-y-6")}>
        {(x, trocar, i) => {
          const url = abrirLink(x.link);
          const logo = urlImagemEmpresa(x.imagem);
          const quadro = logo ? <span className="grid h-24 place-items-center rounded-[18px] border border-border bg-puro p-4 sm:h-28"><img src={logo} alt={x.nome ?? ""} loading="lazy" className="max-h-full max-w-full object-contain" /></span>
            : <span className="grid h-24 place-items-center rounded-[18px] border border-border bg-card p-4 text-center font-semibold sm:h-28">{x.nome}</span>;
          return e ? (
            <div>
              <div className="relative h-24 overflow-hidden rounded-[18px] sm:h-28">
                {logo && quadro}
                <EditarMidia valor={x} campos={["imagem", "link"]} envios={edicao!.envios} cheio={!logo} rotulo={`Cliente ${i + 1}`} className={logo ? "absolute bottom-2 left-2" : undefined} aoSalvar={trocar} />
              </div>
              <div className="mt-2 text-center text-sm font-medium">{texto(x.nome, 60, `Nome do cliente ${i + 1}`, "Nome do cliente", (nome) => trocar({ nome }))}</div>
            </div>
          ) : url ? <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${x.nome || "Cliente"} (abre em outra aba)`} className="pressionavel block rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{quadro}</a> : quadro;
        }}
      </Itens>
    ),
    numeros: () => (
      <SuperficieMarca nome={p.nome} cores={p} className="p-6 sm:p-10">
        {e && (
          <>
            <Itens itens={p.indicadores} max={4} rotulo="número" editar novo={NOVO.indicadores} mudar={(indicadores) => salvar({ indicadores })} className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
              {(x, trocar, i) => (
                <div className="pr-16">
                  <div className="font-display text-4xl font-bold leading-none tracking-[-0.035em]">{texto(x.valor, 20, `Número ${i + 1}`, "120", (v) => trocar({ valor: v }))}</div>
                  <div className="mt-2 text-[0.9375rem] text-foreground/75">{texto(x.rotulo, 60, `O que o número ${i + 1} mede`, "projetos entregues", (rotulo) => trocar({ rotulo }))}</div>
                </div>
              )}
            </Itens>
            <dl className="mt-8 grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
              {([["ano_fundacao", p.ano_fundacao, "Ano de fundação"], ["clientes_ativos", p.clientes_ativos, "Clientes atendidos"]] as const).map(([k, v, r]) => (
                <div key={k}><dt className="text-[0.9375rem] text-foreground/75">{r}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{texto(v ? String(v) : null, 7, r, "0", (t) => salvar({ [k]: Number(t.replace(/\D/g, "")) || null }))}</dd></div>
              ))}
            </dl>
          </>
        )}
        {!e && (
          <dl className={cn("grid grid-cols-2 gap-x-6 gap-y-9", numeros.length === 1 && "grid-cols-1", numeros.length === 3 || numeros.length > 4 ? "lg:grid-cols-3" : numeros.length === 4 && "lg:grid-cols-4")}>
            {numeros.map((x) => (
              <div key={x.valor + x.rotulo} className="flex min-w-0 flex-col-reverse justify-end">
                <dt className="mt-2 text-[0.9375rem] leading-snug text-foreground/75 sm:text-[1.0625rem]">{x.rotulo}</dt>
                <dd className="break-words font-display text-4xl font-bold leading-none tracking-[-0.035em] tabular-nums sm:text-[3.25rem]">{x.valor}</dd>
              </div>
            ))}
          </dl>
        )}
      </SuperficieMarca>
    ),
    oferta: () => (edicao ? edicao.oferta : (
      <div className="space-y-5">
        {p.ofertas.map((o) => <CartaoOferta key={o.oferta_id} o={o} p={p} liberada={p.condicoes_liberadas} aoPedir={modo === "visitante" ? () => setPedindo(paraOferta(o)) : undefined} />)}
      </div>
    )),
    planos: () => (
      <Itens itens={p.planos} max={4} rotulo="plano" editar={e} novo={NOVO.planos} mudar={(planos) => salvar({ planos })} className={cn("grid gap-5 sm:gap-6", colunas(p.planos.length))}>
        {(x, trocar, i) => (
          <div className={cn("flex h-full flex-col items-start p-6 sm:p-7", CAIXA)}>
            <h3 className={cn(H3, "w-full")}>{texto(x.nome, 60, `Nome do plano ${i + 1}`, "Nome do plano", (nome) => trocar({ nome }))}</h3>
            {(e || x.preco) && <div className="mt-2 w-full font-display text-3xl font-bold leading-tight tracking-[-0.025em] tabular-nums">{e ? texto(x.preco, 60, `Preço do plano ${i + 1}`, "R$ 490 por mês", (preco) => trocar({ preco })) : <Preco v={x.preco!} />}</div>}
            {(e || x.detalhe) && <div className={cn(APOIO, "w-full")}>{texto(x.detalhe, 200, `Detalhe do plano ${i + 1}`, "Para quem é este plano", (detalhe) => trocar({ detalhe }))}</div>}
            {e ? <div className="mt-4 w-full text-[0.9375rem]">{texto(x.itens, 400, `O que o plano ${i + 1} inclui`, "O que inclui, um item por linha", (itens) => trocar({ itens }), true)}</div>
              : x.itens && <ul className="mt-5 w-full space-y-2.5 border-t border-border pt-5 text-[0.9375rem]">{x.itens.split("\n").filter((t) => t.trim()).map((t) => <li key={t} className="flex gap-2.5"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-menta-400" aria-hidden />{t}</li>)}</ul>}
            <SaibaMais link={x.link} sobre={x.nome ?? ""} />
            {edicao && <EditarMidia valor={x} campos={["link"]} envios={edicao.envios} rotulo={`Plano ${i + 1}`} className="mt-4" aoSalvar={trocar} />}
          </div>
        )}
      </Itens>
    ),
    passos: () => (
      <Itens itens={p.passos} max={6} rotulo="passo" editar={e} novo={NOVO.passos} mudar={(passos) => salvar({ passos })} className={cn("grid gap-5 sm:gap-6", p.passos.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : colunas(p.passos.length))}>
        {(x, trocar, i) => (
          <div className={cn("flex h-full gap-5 p-6 sm:block", CAIXA)}>
            <p className="w-7 shrink-0 font-display text-4xl font-bold leading-none tracking-[-0.03em] text-menta-400 tabular-nums" aria-hidden>{i + 1}</p>
            <div className="min-w-0 flex-1">
              <h3 className={cn(H3, "sm:mt-4")}>{texto(x.titulo, 80, `Passo ${i + 1}`, "O que acontece", (titulo) => trocar({ titulo }))}</h3>
              {(e || x.texto) && <div className={APOIO}>{texto(x.texto, 200, `Detalhe do passo ${i + 1}`, "Em uma frase", (t) => trocar({ texto: t }))}</div>}
            </div>
          </div>
        )}
      </Itens>
    ),
    fotos: () => (
      <Itens itens={e ? p.fotos : p.fotos.filter((x) => x.imagem || lerVideo(x.video))} max={12} rotulo="foto ou vídeo" editar={e} novo={NOVO.fotos} mudar={(fotos) => salvar({ fotos })}
        className={cn("grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3", p.fotos.length === 1 && "grid-cols-1 lg:grid-cols-1", !e && p.fotos.length >= 5 && "[&>li:first-child]:col-span-2 lg:[&>li:first-child]:row-span-2",
          // No celular são duas colunas: com número par, a última também ocupa a linha toda
          !e && p.fotos.length >= 5 && p.fotos.length % 2 === 0 && "[&>li:last-child]:col-span-2 lg:[&>li:last-child]:col-span-1", e && "gap-y-7")}>
        {(x, trocar, i) => (
          <figure className="flex h-full flex-col">
            <Midia imagem={x.imagem} video={x.video} ampliar titulo={x.legenda || `Imagem ${i + 1} da ${p.nome}`} className={cn("rounded-[18px]", p.fotos.length === 1 ? "aspect-[16/9]" : "aspect-[4/3]", !e && i === 0 && p.fotos.length >= 5 && "aspect-[16/10] lg:aspect-auto lg:flex-1",
              !e && i === p.fotos.length - 1 && p.fotos.length >= 5 && p.fotos.length % 2 === 0 && "aspect-[16/9] lg:aspect-[4/3]")}>
              {edicao && <EditarMidia valor={x} campos={["imagem", "video", "link"]} envios={edicao.envios} cheio={!x.imagem && !x.video} rotulo={`Item ${i + 1} da galeria`} className={x.imagem || x.video ? "absolute bottom-3 left-3" : undefined} aoSalvar={trocar} />}
            </Midia>
            {(e || x.legenda || x.link) && <figcaption className="mt-2 text-sm text-muted-foreground">
              {e || !abrirLink(x.link) ? texto(x.legenda, 100, `Legenda ${i + 1}`, "Legenda (opcional)", (legenda) => trocar({ legenda }))
                : <a href={abrirLink(x.link)!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 underline-offset-4 hover:underline">{x.legenda || "Abrir o link"}<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only"> (abre em outra aba)</span></a>}
            </figcaption>}
          </figure>
        )}
      </Itens>
    ),
    equipe: () => (
      <Itens itens={p.equipe} max={8} rotulo="pessoa" editar={e} novo={NOVO.equipe} mudar={(equipe) => salvar({ equipe })} className={cn("grid gap-4", p.equipe.length > 1 && "sm:grid-cols-2", p.equipe.length > 2 && "lg:grid-cols-3", e && "gap-y-6")}>
        {(x, trocar, i) => {
          const foto = urlImagemEmpresa(x.imagem);
          // Uma pessoa só: a foto cresce e o cartão ocupa a largura, em vez de metade da linha vazia
          if (!e && p.equipe.length === 1 && foto) return (
            <div className={cn("flex flex-col overflow-hidden sm:flex-row sm:items-center", CAIXA)}>
              <img src={foto} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover object-[50%_25%] sm:aspect-square sm:w-60 lg:w-72" />
              <div className="min-w-0 flex-1 p-6 sm:p-9">
                <h3 className="font-display text-2xl font-bold leading-tight tracking-[-0.022em] sm:text-3xl">{x.nome}</h3>
                {x.cargo && <p className="mt-2 max-w-md text-pretty text-lg leading-snug text-muted-foreground">{x.cargo}</p>}
                <SaibaMais link={x.link} rotulo="Ver o perfil" sobre={x.nome ?? ""} />
              </div>
            </div>
          );
          return (
            <div className={cn("h-full p-5", CAIXA)}>
              <div className="flex items-center gap-4">
                {foto ? <img src={foto} alt="" loading="lazy" className="size-16 shrink-0 rounded-full object-cover" /> : <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-muted font-display text-xl font-bold text-muted-foreground">{(x.nome || "?").charAt(0).toUpperCase()}</span>}
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold leading-snug">{texto(x.nome, 60, `Nome da pessoa ${i + 1}`, "Nome", (nome) => trocar({ nome }))}</h3>
                  <div className={cn("text-[0.9375rem] text-muted-foreground", e && "mt-2")}>{texto(x.cargo, 80, `O que a pessoa ${i + 1} faz`, "O que faz", (cargo) => trocar({ cargo }))}</div>
                </div>
              </div>
              {edicao ? <EditarMidia valor={x} campos={["imagem", "link"]} envios={edicao.envios} rotulo={`Pessoa ${i + 1}`} className="mt-4" aoSalvar={trocar} /> : <SaibaMais link={x.link} rotulo="Ver o perfil" sobre={x.nome ?? ""} />}
            </div>
          );
        }}
      </Itens>
    ),
    livres: () => (
      <Itens itens={p.livres} max={4} rotulo="bloco" emPe editar={e} novo={NOVO.livres} mudar={(livres) => salvar({ livres })} className="grid gap-5 sm:gap-6">
        {(x, trocar, i) => {
          const midia = !!(x.imagem || lerVideo(x.video));
          const url = abrirLink(x.link);
          return (
            <div className={cn("grid overflow-hidden", CAIXA, (midia || e) && "md:grid-cols-2")}>
              {(midia || e) && (
                <Midia imagem={x.imagem} video={x.video} titulo={x.titulo || `Bloco ${i + 1}`} className={cn("aspect-[16/10] md:aspect-auto md:min-h-72", i % 2 === 1 && "md:order-2")}>
                  {edicao && <EditarMidia valor={x} campos={["imagem", "video", "link"]} envios={edicao.envios} cheio={!midia} rotulo={`Bloco ${i + 1}`} className={midia ? "absolute bottom-3 left-3" : undefined} aoSalvar={trocar} />}
                </Midia>
              )}
              <div className="self-center p-6 sm:p-9">
                <h3 className="text-balance text-xl font-bold leading-snug tracking-[-0.018em] sm:text-2xl">{texto(x.titulo, 80, `Título do bloco ${i + 1}`, "Título", (titulo) => trocar({ titulo }))}</h3>
                <div className="mt-3 whitespace-pre-line text-base leading-relaxed text-muted-foreground">{texto(x.texto, 1200, `Texto do bloco ${i + 1}`, "Conte o que quiser: a sua história, o seu método, uma novidade", (t) => trocar({ texto: t }), true)}</div>
                {e && x.link && <div className="mt-4 inline-block min-w-40 rounded-full border border-border px-5 py-2.5 text-[0.9375rem] font-semibold">{texto(x.botao, 40, `Texto do botão do bloco ${i + 1}`, "Saiba mais", (botao) => trocar({ botao }))}</div>}
                {!e && url && <Button asChild variant="outline" size="lg" className="mt-5 h-12 px-6 text-base"><a href={url} target="_blank" rel="noopener noreferrer">{x.botao || "Saiba mais"}<ExternalLink aria-hidden /></a></Button>}
              </div>
            </div>
          );
        }}
      </Itens>
    ),
    materiais: () => (
      <div className={cn(CAIXA, e ? "p-6 sm:p-7" : "overflow-hidden")}>
        <Itens itens={e ? p.materiais : p.materiais.filter((x) => abrirLink(x.link))} max={8} rotulo="material" emPe editar={e} novo={NOVO.materiais} mudar={(materiais) => salvar({ materiais })} className={cn("divide-y divide-border", e && "space-y-2")}>
          {(x, trocar, i) => e ? (
            <div className="flex flex-wrap items-start gap-4 py-5 pr-20">
              <div className="min-w-48 flex-1">
                <h3 className={H3}>{texto(x.titulo, 80, `Nome do material ${i + 1}`, "Nome do material", (titulo) => trocar({ titulo }))}</h3>
                <div className={cn(APOIO, "mt-2")}>{texto(x.descricao, 200, `Descrição do material ${i + 1}`, "O que a pessoa encontra nele", (descricao) => trocar({ descricao }))}</div>
              </div>
              <EditarMidia pdf valor={x} campos={["link"]} envios={edicao!.envios} rotulo={`Material ${i + 1}`} aoSalvar={trocar} />
            </div>
          ) : (
            <a href={abrirLink(x.link)!} target="_blank" rel="noopener noreferrer" className="pressionavel flex min-h-20 items-center gap-4 px-5 py-4 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-7">
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-muted"><IconeMaterial link={x.link} /></span>
              <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{x.titulo || "Material"}</span>{x.descricao && <span className="mt-0.5 block text-[0.9375rem] leading-snug text-muted-foreground">{x.descricao}</span>}</span>
              <ExternalLink className="size-5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">(abre em outra aba)</span>
            </a>
          )}
        </Itens>
      </div>
    ),
    perguntas: () => (
      <div className={cn("px-5 sm:px-7", CAIXA, e && "py-5")}>
        <Itens itens={p.perguntas} max={10} rotulo="pergunta" emPe editar={e} novo={NOVO.perguntas} mudar={(perguntas) => salvar({ perguntas })} className="divide-y divide-border">
          {(x, trocar, i) => e ? (
            <div className="py-5 pr-20">
              <h3 className={H3}>{texto(x.pergunta, 140, `Pergunta ${i + 1}`, "O que os clientes sempre perguntam", (pergunta) => trocar({ pergunta }))}</h3>
              <div className={cn(APOIO, "mt-3")}>{texto(x.resposta, 500, `Resposta ${i + 1}`, "A resposta, direta", (resposta) => trocar({ resposta }), true)}</div>
            </div>
          ) : (
            <details className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1.0625rem] font-semibold leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                {x.pergunta}<Plus className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className="max-w-[68ch] whitespace-pre-line pb-5 text-base leading-relaxed text-muted-foreground">{x.resposta}</p>
            </details>
          )}
        </Itens>
      </div>
    ),
  };

  return (
    <article className="space-y-12 sm:space-y-16">
      <header className={cn("overflow-hidden !rounded-[28px]", CAIXA)}>
        <div className="relative">
          <CapaEmpresa key={p.banner_caminho} caminho={p.banner_caminho} area={(p.categorias[0] && infoCategoria(mapa, p.categorias[0]).area) || "outros"} className="h-28 sm:h-44 lg:h-52" />
          {edicao && <TrocarImagem rotulo="Trocar a capa" className="absolute right-3 top-3 sm:right-5 sm:top-5" aoEscolher={edicao.trocarCapa} />}
        </div>
        <div className="px-5 pb-7 sm:px-9 sm:pb-10">
          <div className="relative -mt-10 flex flex-wrap items-end justify-between gap-3 sm:-mt-14">
            <div className="flex items-end gap-3">
              <AvatarEmpresa nome={p.nome} caminho={p.logo_caminho} tamanho="lg" className="size-20 rounded-[22px] shadow-md ring-1 ring-border text-xl sm:size-28 sm:rounded-[28px]" />
              {edicao && <TrocarImagem rotulo="Trocar o logo" aoEscolher={edicao.trocarLogo} />}
            </div>
            <SeloNivelComunidade nivel={p.nivel} tipo={p.tipo} className="mb-1" />
          </div>
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12">
            <div className="min-w-0">
              <h1 className="text-balance break-words font-display text-[2rem] font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">{p.nome}</h1>
              <div className="mt-2 text-balance text-lg font-semibold leading-snug tracking-[-0.014em] sm:text-2xl">{texto(p.chamada, 120, "Chamada", "Em uma linha, o que a sua empresa resolve", (v) => salvar({ chamada: v }))}</div>
              <div className="mt-3 max-w-[66ch] text-[1.0625rem] leading-relaxed text-muted-foreground">{texto(p.o_que_faz, 600, "O que a empresa faz", "Quem é a sua empresa, em duas ou três frases", (v) => salvar({ o_que_faz: v }), true)}</div>
              {(lugar || p.cliente_grupo) && <p className="mt-4 flex items-center gap-1.5 text-[0.9375rem] text-muted-foreground"><MapPin className="size-4 shrink-0" aria-hidden />{lugar}{p.cliente_grupo && `${lugar ? ". " : ""}Cliente do Grupo Tríade`}</p>}
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row lg:w-64 lg:flex-col [&>*]:w-full sm:[&>*]:w-auto lg:[&>*]:w-full">
              {botaoFalar}
              {site && <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base"><a href={site} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />Visitar o site<span className="sr-only"> (abre em outra aba)</span></a></Button>}
            </div>
          </div>
          {edicao?.etiquetas}
        </div>
      </header>

      {visiveis.map((k, i) => {
        const padrao = tituloDaParte(k, p.nome);
        return (
            <section key={k} aria-labelledby={`parte-${k}`} id={k} className="scroll-mt-24">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 sm:mb-7">
                <h2 id={`parte-${k}`} className={cn(H2, e && "min-w-0 flex-1 basis-64")}>{e ? <TextoNoLugar valor={p.titulos[k] || padrao} editar max={60} rotulo={`Título da parte ${padrao}`} exemplo={padrao} aoSalvar={(v) => salvar({ titulos: { [k]: v === padrao ? null : v || null } })} /> : p.titulos[k] || padrao}</h2>
                {edicao && (
                  <div className="flex gap-1.5" role="group" aria-label={`Parte ${padrao}`}>
                    <button type="button" className={ICONE} disabled={i === 0} onClick={() => edicao.mover(k, -1)} aria-label={`Subir ${padrao}`}><ArrowUp className="size-4" aria-hidden /></button>
                    <button type="button" className={ICONE} disabled={i === visiveis.length - 1} onClick={() => edicao.mover(k, 1)} aria-label={`Descer ${padrao}`}><ArrowDown className="size-4" aria-hidden /></button>
                    {!OBRIGATORIAS.includes(k) && <button type="button" className={ICONE} onClick={() => edicao.ligar(k as ParteOpcional, false)} aria-label={`Esconder ${padrao}`}><EyeOff className="size-4" aria-hidden /></button>}
                  </div>
                )}
              </div>
              {conteudo[k]()}
            </section>
        );
      })}

      {edicao && escondidas.length > 0 && (
        <section aria-labelledby="mais-partes" className="rounded-[24px] border border-dashed border-foreground/25 p-5 sm:p-8">
          <h2 id="mais-partes" className="text-xl font-bold tracking-[-0.018em]">O que mais a sua página pode ter</h2>
          <ul className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {escondidas.map((k) => (
              <li key={k}>
                <button type="button" onClick={() => edicao.ligar(k, true)} className="pressionavel flex size-full min-h-16 items-center gap-3 rounded-[16px] border border-border bg-card px-4 py-3 text-left hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Plus className="size-5 shrink-0 text-menta-400" aria-hidden />
                  <span className="min-w-0"><span className="block font-semibold leading-snug">{p.titulos[k] || tituloDaParte(k, p.nome)}</span><span className="block text-sm leading-snug text-muted-foreground">{EXPLICA_PARTE[k]}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SuperficieMarca nome={p.nome} cores={p} className="px-6 py-9 sm:px-10 sm:py-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-balance font-display text-3xl font-bold leading-[1.08] tracking-[-0.028em] sm:text-4xl">Fale com a {p.nome}</h2>
            <p className="mt-2 max-w-[52ch] text-[1.0625rem] text-foreground/80">Conte o que a sua empresa precisa e receba uma proposta.</p>
          </div>
          <div className="shrink-0">{botaoFalar}</div>
        </div>
      </SuperficieMarca>

      {modo === "visitante" && <DialogoContato perfil={p} aberto={contato} fechar={() => setContato(false)} />}
      <DialogoPedido oferta={pedindo} fechar={() => setPedindo(null)} />
    </article>
  );
}
