import { useEffect, useId, useState, type ReactNode } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { ArrowUpRight, BadgePercent, HandCoins, MessageCircle, Pause, Play, Repeat, ShieldCheck, Sparkles, Timer } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DEPOIMENTOS, type Depoimento } from "@/components/landing/Blocos";
import { rotuloArea } from "@/lib/areasCategoria";
import type { EmpresaGrupo, ResumoComunidade } from "@/lib/landing";
import { percentualCase, reais, type Item, type ResumoCases, type Valores } from "@/lib/paginas";
import { cn } from "@/lib/utils";

// Seções da página /parceiros (17/12/2026), desenhadas a partir das 33 respostas do formulário de decisões.
// Fotos: as da própria Wise e as capas por área já usadas na Comunidade. Cada lista de fotos fica num lugar só (FOTOS_*),
// para trocar pelas fotos licenciadas definitivas sem mexer no desenho.

export const FOTOS_PUBLICO = ["/comunidade/_areas/tecnologia.jpg", "/comunidade/_areas/financas.jpg", "/comunidade/_areas/industria.jpg", "/comunidade/_areas/ecossistema.jpg"];
export const FOTOS_BENEFICIO = ["/comunidade/_areas/gestao.jpg", "/landing/aula-bant.webp", "/comunidade/_areas/vendas.jpg"];
const FOTOS_ABAS = { cliente: "/landing/portal-empresa.webp", parceiro: "/landing/equipe.webp" };

const lerGuardado = (chave: string) => {
  try { return localStorage.getItem(chave) === "1"; } catch { return false; }
};
const guardar = (chave: string, v: boolean) => {
  try { localStorage.setItem(chave, v ? "1" : "0"); } catch { /* sem armazenamento: vale só nesta visita */ }
};

// ---------------------------------------------------------------------------
// Fundo aurora: manchas menta que andam devagar; a opacidade cai com a rolagem (CSS). Botão discreto para pausar.
// ---------------------------------------------------------------------------
export function useAuroraPausada() {
  const [pausada, setPausada] = useState(() => lerGuardado("wp_aurora_pausada"));
  const alternar = () => setPausada((p) => { guardar("wp_aurora_pausada", !p); return !p; });
  return { pausada, alternar };
}

export function Aurora({ pausada }: { pausada: boolean }) {
  return <div className="aurora" data-pausado={pausada} aria-hidden><span /><span /><span /></div>;
}

export function BotaoPausa({ pausado, aoAlternar, rotulo, className }: { pausado: boolean; aoAlternar: () => void; rotulo: string; className?: string }) {
  return (
    <button type="button" onClick={aoAlternar} aria-pressed={pausado}
      className={cn("inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-xs text-neutro-300 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
      {pausado ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pause className="h-3.5 w-3.5" aria-hidden />}
      <span>{pausado ? `Retomar ${rotulo}` : `Pausar ${rotulo}`}</span>
    </button>
  );
}

// Cabeçalho no celular: some ao descer e volta ao subir (a barra de baixo, com o botão, continua)
export function useCabecalhoRecolhe() {
  const [estado, setEstado] = useState({ rolou: false, escondido: false });
  useEffect(() => {
    let ultimo = window.scrollY;
    let pedido = 0;
    const ver = () => {
      pedido = 0;
      const y = window.scrollY;
      const desceu = y > ultimo + 4;
      const subiu = y < ultimo - 4;
      setEstado((e) => {
        const escondido = y < 80 ? false : desceu ? true : subiu ? false : e.escondido;
        const rolou = y > 4;
        return escondido === e.escondido && rolou === e.rolou ? e : { rolou, escondido };
      });
      if (desceu || subiu) ultimo = y;
    };
    const aoRolar = () => { if (!pedido) pedido = requestAnimationFrame(ver); };
    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => { window.removeEventListener("scroll", aoRolar); if (pedido) cancelAnimationFrame(pedido); };
  }, []);
  return estado;
}

// Cabeçalho de seção: título de verdade (h2), sobretítulo e texto
export function CabecalhoSecao({ eyebrow, titulo, texto, id, centro }: { eyebrow?: string; titulo: string; texto?: string; id?: string; centro?: boolean }) {
  return (
    <div className={cn("revelar max-w-3xl", centro && "mx-auto text-center")}>
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.12em] text-menta-400">{eyebrow}</p>}
      <h2 id={id} className="mt-2 text-balance break-words text-[28px] font-semibold leading-tight sm:text-[36px]">{titulo}</h2>
      {texto && <p className={cn("mt-4 max-w-[64ch] text-base text-neutro-100", centro && "mx-auto")}>{texto}</p>}
    </div>
  );
}

export function Bloco({ id, children, className, rotulo }: { id?: string; children: ReactNode; className?: string; rotulo?: string }) {
  return (
    <section id={id} aria-labelledby={rotulo} className={cn("cv-auto mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24", className)}>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Números: um número só, grande e vazado
// ---------------------------------------------------------------------------
export function Numeros({ numero, texto }: { numero: string; texto: string }) {
  return (
    <section aria-label="Números" className="mx-auto w-full max-w-6xl px-4 pb-6 pt-4 sm:px-6">
      <div className="revelar flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:gap-6">
        <p className="numero-vazado font-display text-[88px] font-extrabold leading-[0.9] tracking-tight tabular-nums sm:text-[128px]" aria-hidden>{numero}</p>
        <p className="max-w-[34ch] pb-2 text-lg text-neutro-100 sm:text-xl"><span className="sr-only">{numero} </span>{texto}</p>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Para quem é: cartões que viram (foto e título na frente, explicação no verso)
// ---------------------------------------------------------------------------
function CartaoVirar({ item, foto, indice }: { item: Item; foto?: string; indice: number }) {
  const [virado, setVirado] = useState(false);
  const id = useId();
  return (
    <li className="cartao-virar relative h-[340px] min-w-0 sm:h-[360px]" data-virado={virado} style={{ ["--i" as string]: indice }}>
      <div className="faces">
        <div className="face frente flex flex-col overflow-hidden rounded-[18px] border border-white/10 bg-card">
          {foto && (
            <div className="relative h-[55%] overflow-hidden">
              <img src={foto} alt="" width={1200} height={400} loading="lazy" decoding="async" className="h-full w-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-t from-card via-card/10 to-transparent" aria-hidden />
            </div>
          )}
          <div className="flex flex-1 flex-col p-5">
            <h3 id={id} className="text-lg font-semibold leading-snug">{item.titulo}</h3>
            {item.destaque && <p className="mt-1 text-sm text-neutro-300">{item.destaque}</p>}
            <p className="mt-auto pt-3 text-xs text-neutro-300" aria-hidden>Toque para ver o que muda</p>
          </div>
        </div>
        <div className="face verso flex flex-col justify-between rounded-[18px] border border-menta-500/40 bg-card p-6">
          <span className="relative">
            <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-menta-400" aria-hidden>{item.titulo}</span>
            <span className="mt-4 block text-lg leading-snug text-foreground">{item.texto}</span>
          </span>
          <span className="block h-1 w-10 rounded-full bg-menta-500" aria-hidden />
        </div>
      </div>
      <button type="button" aria-pressed={virado} aria-describedby={id} onClick={() => setVirado((v) => !v)}
        className="absolute inset-0 z-10 rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="sr-only">{virado ? "Voltar à frente do cartão" : "Ver o que muda"}</span>
      </button>
    </li>
  );
}

export function CartoesPublico({ itens, fotos }: { itens: Item[]; fotos: string[] }) {
  return (
    <ul className="revelar-grupo mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {itens.map((x, i) => <CartaoVirar key={`${i}-${x.titulo}`} item={x} foto={fotos[i]} indice={i} />)}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Como funciona: dois caminhos em abas, cada um com os passos ligados por uma linha que enche ao rolar
// ---------------------------------------------------------------------------
function Passos({ itens }: { itens: Item[] }) {
  return (
    <ol className="linha-encher revelar-grupo grid gap-10 md:grid-cols-3 md:gap-8">
      {itens.map((p, i) => (
        <li key={`${i}-${p.titulo}`} className="relative grid grid-cols-[64px_1fr] gap-4 md:block" style={{ ["--i" as string]: i }}>
          <span className="numero-vazado relative z-[1] flex h-16 w-16 items-center justify-center rounded-full bg-background font-display text-[44px] font-extrabold leading-none tabular-nums" aria-hidden>{i + 1}</span>
          <div className="min-w-0 md:mt-5">
            <h3 className="text-lg font-semibold leading-snug"><span className="sr-only">Passo {i + 1}: </span>{p.titulo}</h3>
            {p.destaque && <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-menta-300"><Timer className="h-3.5 w-3.5" aria-hidden />{p.destaque}</p>}
            {p.texto && <p className="mt-2 max-w-[40ch] text-sm text-neutro-300">{p.texto}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

const ABA = "relative min-h-11 rounded-full px-4 text-sm font-medium text-neutro-300 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:bg-white/[0.12] data-[state=active]:text-foreground";

export function DoisCaminhos({ parceiro, grupo }: { parceiro: Item[]; grupo: Item[] }) {
  if (!grupo.length) return <div className="mt-12"><Passos itens={parceiro} /></div>;
  return (
    <TabsPrimitive.Root defaultValue="parceiro" className="mt-10">
      <TabsPrimitive.List aria-label="Escolha o seu caminho" className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1">
        <TabsPrimitive.Trigger value="parceiro" className={ABA}>Quero ser parceiro</TabsPrimitive.Trigger>
        <TabsPrimitive.Trigger value="grupo" className={ABA}>Sou cliente do grupo</TabsPrimitive.Trigger>
      </TabsPrimitive.List>
      <TabsPrimitive.Content value="parceiro" className="mt-12 focus-visible:outline-none"><Passos itens={parceiro} /></TabsPrimitive.Content>
      <TabsPrimitive.Content value="grupo" className="mt-12 focus-visible:outline-none"><Passos itens={grupo} /></TabsPrimitive.Content>
    </TabsPrimitive.Root>
  );
}

// ---------------------------------------------------------------------------
// Benefícios: três blocos com foto em preto e branco bem apagada, que some para o lado do texto
// ---------------------------------------------------------------------------
function Conversa() {
  return (
    <div className="space-y-3 rounded-[18px] border border-white/10 bg-background/70 p-5" aria-hidden>
      <p className="flex items-center gap-2 text-xs text-neutro-300"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</p>
      <p className="w-fit max-w-[85%] rounded-[14px] rounded-bl-[4px] bg-white/[0.08] px-4 py-2.5 text-sm">Gostei da proposta, mas o outro tá mais barato. Consegue um desconto?</p>
      <p className="ml-auto max-w-[85%] rounded-[14px] rounded-br-[4px] border border-white/10 px-4 py-2.5 text-sm text-neutro-300 line-through decoration-neutro-500">Vou ver o que consigo fazer no preço.</p>
      <p className="ml-auto max-w-[85%] rounded-[14px] rounded-br-[4px] border border-menta-500/40 bg-menta-500/10 px-4 py-2.5 text-sm">
        Melhor: fechando com a gente, o seu time ganha um diagnóstico comercial da Wise Makers e a direção para 6 meses. Sem custo.
      </p>
    </div>
  );
}

function Ganho() {
  return (
    <div className="grid grid-cols-2 gap-3" aria-hidden>
      <div className="rounded-[18px] border border-white/10 bg-background/70 p-5">
        <p className="font-display text-[44px] font-extrabold leading-none tabular-nums">6%</p>
        <p className="mt-2 text-sm text-neutro-100">do projeto de escopo fechado</p>
      </div>
      <div className="rounded-[18px] border border-menta-500/40 bg-menta-500/10 p-5">
        <p className="font-display text-[44px] font-extrabold leading-none tabular-nums text-menta-400">40%</p>
        <p className="mt-2 text-sm text-neutro-100">da primeira mensalidade do contínuo</p>
      </div>
    </div>
  );
}

const ICONES_BENEFICIO = [Repeat, Sparkles, BadgePercent];

export function Beneficios({ itens, fotos }: { itens: Item[]; fotos: string[] }) {
  return (
    <div className="mt-12 space-y-6">
      {itens.map((b, i) => {
        const Icone = ICONES_BENEFICIO[i] ?? Sparkles;
        const visual = i === 1 ? <Conversa /> : i === 2 ? <Ganho /> : null;
        const direita = i % 2 === 1; // a foto fica do lado oposto ao texto
        return (
          <article key={`${i}-${b.titulo}`} className="revelar relative isolate overflow-hidden rounded-[24px] border border-white/10 bg-card/60">
            {fotos[i] && (
              <>
                <img src={fotos[i]} alt="" loading="lazy" decoding="async" width={1200} height={400}
                  className={cn("absolute inset-y-0 -z-10 h-full w-full object-cover opacity-[0.14] grayscale md:w-[70%]", direita ? "left-0" : "right-0")} />
                <span aria-hidden className={cn("absolute inset-0 -z-10 from-background via-background/85 to-transparent",
                  direita ? "bg-gradient-to-l" : "bg-gradient-to-r")} />
              </>
            )}
            <div className={cn("grid items-center gap-8 p-6 sm:p-10 md:grid-cols-2 md:gap-12", direita && "md:[direction:rtl]")}>
              <div className="min-w-0 [direction:ltr]">
                <Icone className="h-6 w-6 text-menta-400" aria-hidden />
                <h3 className="mt-3 break-words text-[24px] font-semibold leading-snug sm:text-[30px]">{b.titulo}</h3>
                {b.texto && <p className="mt-3 max-w-[54ch] text-base text-neutro-100">{b.texto}</p>}
              </div>
              {visual && <div className="min-w-0 [direction:ltr]">{visual}</div>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// O que está incluído: duas abas com foto no seletor; no lado do cliente, o recibo
// ---------------------------------------------------------------------------
function Recibo({ valores, frase }: { valores: Valores; frase?: string }) {
  const linhas = [
    { titulo: "Reunião de diagnóstico e direção para 6 meses", valor: valores.diagnostico },
    { titulo: "Wise Hub, o portal da Wise", valor: valores.hub },
  ];
  return (
    <figure className="rounded-[18px] border border-white/10 bg-background/80 p-6">
      <figcaption className="text-xs font-semibold uppercase tracking-[0.12em] text-neutro-300">O recibo do seu cliente</figcaption>
      <ul className="mt-4 space-y-3">
        {linhas.map((l) => (
          <li key={l.titulo} className="flex items-baseline justify-between gap-4 border-b border-dashed border-white/10 pb-3 text-sm">
            <span className="text-neutro-100">{l.titulo}</span><span className="shrink-0 tabular-nums">{reais(l.valor)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-baseline justify-between gap-4 text-sm text-neutro-300">
        Valor de referência <span className="tabular-nums line-through decoration-neutro-500">{reais(valores.total)}</span>
      </p>
      <p className="mt-2 flex items-baseline justify-between gap-4">
        <span className="font-semibold">Para o seu cliente</span>
        <span className="font-display text-[44px] font-extrabold leading-none tabular-nums text-menta-400">R$&nbsp;0</span>
      </p>
      {frase && <p className="mt-5 border-t border-white/10 pt-4 text-base font-semibold leading-snug">{frase}</p>}
    </figure>
  );
}

function ListaEntregas({ itens, colunas }: { itens: Item[]; colunas: string }) {
  return (
    <ol className={cn("grid gap-x-8 gap-y-6", colunas)}>
      {itens.map((x, i) => (
        <li key={`${i}-${x.titulo}`} className="min-w-0 border-t border-white/10 pt-4">
          <span className="font-display text-sm font-bold tabular-nums text-menta-400" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
          <h3 className="mt-1 break-words font-semibold">{x.titulo}</h3>
          {x.texto && <p className="mt-1 text-sm text-neutro-300">{x.texto}</p>}
        </li>
      ))}
    </ol>
  );
}

const ABA_FOTO = "group relative isolate flex min-h-[88px] flex-1 items-end overflow-hidden rounded-[18px] border border-white/10 p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:border-menta-500/70 sm:min-h-[112px] sm:p-5";

export function Incluido({ cliente, parceiro, valores, frase }: { cliente: Item[]; parceiro: Item[]; valores: Valores; frase?: string }) {
  const aba = (valor: string, titulo: string, sub: string, foto: string) => (
    <TabsPrimitive.Trigger value={valor} className={ABA_FOTO}>
      <img src={foto} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-30 grayscale transition-opacity duration-200 group-data-[state=active]:opacity-50" />
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-neutro-1000/95 via-neutro-1000/75 to-neutro-1000/30" aria-hidden />
      <span>
        <span className="block text-base font-semibold text-puro sm:text-lg">{titulo}</span>
        <span className="block text-xs text-puro/80">{sub}</span>
      </span>
    </TabsPrimitive.Trigger>
  );
  return (
    <TabsPrimitive.Root defaultValue="cliente" className="mt-10">
      <TabsPrimitive.List aria-label="O que cada um recebe" className="flex gap-3">
        {aba("cliente", "Seu cliente recebe", `Vale ${reais(valores.total)}, sem custo`, FOTOS_ABAS.cliente)}
        {aba("parceiro", "Você recebe", "Link, Wise Hub e comissão", FOTOS_ABAS.parceiro)}
      </TabsPrimitive.List>
      <TabsPrimitive.Content value="cliente" className="mt-8 focus-visible:outline-none">
        <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-start">
          <ListaEntregas itens={cliente} colunas="sm:grid-cols-2" />
          <Recibo valores={valores} frase={frase} />
        </div>
      </TabsPrimitive.Content>
      <TabsPrimitive.Content value="parceiro" className="mt-8 focus-visible:outline-none">
        <ListaEntregas itens={parceiro} colunas="sm:grid-cols-2 lg:grid-cols-3" />
      </TabsPrimitive.Content>
    </TabsPrimitive.Root>
  );
}

// ---------------------------------------------------------------------------
// Jornada paga: o diagnóstico gratuito abre dois caminhos; em cada plano, o preço e quanto o parceiro recebe
// ---------------------------------------------------------------------------
export function JornadaPaga({ itens, valores, nota }: { itens: Item[]; valores: Valores; nota?: string }) {
  return (
    <div className="mt-12">
      <div className="revelar mx-auto flex w-fit max-w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-full border border-dashed border-menta-500/60 bg-background/80 px-5 py-3">
        <span className="font-semibold">Diagnóstico gratuito</span>
        <span className="text-sm text-neutro-300">vale <span className="tabular-nums line-through decoration-neutro-500">{reais(valores.total)}</span></span>
        <span className="font-display text-lg font-extrabold tabular-nums text-menta-400">R$&nbsp;0</span>
      </div>
      {/* Bifurcação: uma linha desce do diagnóstico e se abre para os dois formatos */}
      <div className="relative mx-auto hidden h-10 max-w-[calc(50%+2rem)] md:block" aria-hidden>
        <span className="absolute left-1/2 top-0 h-5 w-px bg-menta-500/50" />
        <span className="absolute inset-x-0 top-5 h-px bg-menta-500/50" />
        <span className="absolute left-0 top-5 h-5 w-px bg-menta-500/50" />
        <span className="absolute right-0 top-5 h-5 w-px bg-menta-500/50" />
      </div>
      <div className="mx-auto h-6 w-px bg-menta-500/50 md:hidden" aria-hidden />
      <div className="revelar-grupo grid gap-4 md:grid-cols-2">
        {itens.map((g, i) => (
          <article key={`${i}-${g.titulo}`} style={{ ["--i" as string]: i }}
            className={cn("flex min-w-0 flex-col rounded-[24px] border p-6 sm:p-8", i === 1 ? "border-menta-500/40 bg-menta-500/[0.06]" : "border-white/10 bg-card/70")}>
            <h3 className="text-[22px] font-semibold leading-snug">{g.titulo}</h3>
            {g.texto && <p className="mt-2 text-sm text-neutro-300">{g.texto}</p>}
            <ul className="mt-6 divide-y divide-white/10 border-y border-white/10">
              {(g.planos ?? []).map((p) => (
                <li key={p.titulo} className="grid grid-cols-[1fr_auto] items-end gap-x-4 gap-y-1 py-4">
                  <span className="text-sm text-neutro-100">{p.titulo}</span>
                  <span className="row-span-2 text-right">
                    <span className="block text-xs text-neutro-300">você recebe</span>
                    <span className="block font-display text-xl font-bold tabular-nums text-menta-400">{p.ganho}</span>
                  </span>
                  <span><span className="font-display text-[28px] font-bold leading-none tabular-nums">{p.preco}</span> <span className="text-sm text-neutro-300">{p.unidade}</span></span>
                </li>
              ))}
            </ul>
            {g.destaque && <p className="mt-4 flex items-center gap-2 text-sm font-medium"><HandCoins className="h-4 w-4 shrink-0 text-menta-400" aria-hidden />{g.destaque}</p>}
          </article>
        ))}
      </div>
      {nota && <p className="mt-6 text-center text-sm text-neutro-300">{nota}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Resultados: faixa de vídeos verticais pequenos, com o número grande embaixo; cases sem vídeo levam o logo
// ---------------------------------------------------------------------------
const LOGO_CASE: Record<string, number> = { fusion: 6, powerfit: 9, nicopel: 2 };
const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/grupo\s+/, "").trim();
const logoDoCase = (empresa: string) => {
  const k = Object.keys(LOGO_CASE).find((x) => normal(empresa).includes(x));
  return k ? `/landing/cliente-${String(LOGO_CASE[k]).padStart(2, "0")}.webp` : null;
};

type Peca = { empresa: string; numero: string; legenda: string; video?: Depoimento };

export function FaixaResultados({ cases }: { cases: ResumoCases }) {
  const [aberto, setAberto] = useState<Depoimento | null>(null);
  const pecas: Peca[] = DEPOIMENTOS.map((d) => ({ empresa: d.empresa, numero: d.numero, legenda: d.legenda, video: d }));
  for (const c of cases.itens) {
    const ja = pecas.some((p) => normal(p.empresa).includes(normal(c.empresa).split(" ")[0]) || normal(c.empresa).includes(normal(p.empresa).split(" ")[0]));
    if (!ja) pecas.push({ empresa: c.empresa, numero: percentualCase(Number(c.crescimento)), legenda: `de faturamento, ${c.periodo}` });
  }
  return (
    <>
      <ul className="revelar-grupo -mx-4 mt-10 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
        {pecas.map((p, i) => {
          const logo = logoDoCase(p.empresa);
          return (
            <li key={p.empresa} className="w-[44vw] max-w-[200px] shrink-0 snap-start lg:w-auto lg:max-w-none" style={{ ["--i" as string]: i }}>
              {p.video ? (
                <button type="button" onClick={() => setAberto(p.video!)} className="group relative block aspect-[9/16] w-full overflow-hidden rounded-[18px] border border-white/10 bg-neutro-1000 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <img src={p.video.capa} alt="" width={360} height={640} loading="lazy" decoding="async" className="h-full w-full object-cover object-[50%_25%] transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none" />
                  <span className="absolute inset-0 bg-gradient-to-t from-neutro-1000/70 via-transparent to-transparent" aria-hidden />
                  <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-puro text-neutro-1000 shadow-lg" aria-hidden>
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  </span>
                  <span className="sr-only">Assistir ao depoimento {p.video.caso?.nome ?? "da " + p.empresa}</span>
                </button>
              ) : (
                <div className="relative flex aspect-[9/16] w-full items-center justify-center overflow-hidden rounded-[18px] border border-white/10 bg-card">
                  {logo ? <img src={logo} alt="" width={424} height={424} loading="lazy" decoding="async" className="w-2/3 rounded-[14px]" />
                    : <span className="px-3 text-center font-display text-xl font-bold leading-tight text-neutro-300" aria-hidden>{p.empresa}</span>}
                </div>
              )}
              <p className="mt-3 font-display text-[30px] font-extrabold leading-none tabular-nums text-menta-400">{p.numero}</p>
              <h3 className="mt-1.5 text-sm font-semibold leading-snug">{p.empresa}</h3>
              <p className="text-xs text-neutro-300">{p.legenda}</p>
            </li>
          );
        })}
      </ul>
      <Dialog open={!!aberto} onOpenChange={(v) => !v && setAberto(null)}>
        <DialogContent className="w-[min(420px,calc(100vw-2rem))] max-w-none gap-0 overflow-hidden rounded-[18px] border-white/10 bg-neutro-1000 p-0">
          <div className="px-4 py-3 pr-12">
            <DialogTitle className="text-sm font-semibold">Depoimento {aberto?.empresa}</DialogTitle>
            <DialogDescription className="text-xs text-neutro-300">{aberto?.numero} {aberto?.legenda}</DialogDescription>
          </div>
          {aberto && (
            <iframe src={`https://www.youtube-nocookie.com/embed/${aberto.video}?autoplay=1&rel=0&playsinline=1`} title={`Depoimento ${aberto.empresa}`}
              className="aspect-[9/16] max-h-[80vh] w-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Empresas do grupo: o cartão inteiro leva ao site, com um detalhe de fundo na cor de cada empresa
// ---------------------------------------------------------------------------
const MARCA_GRUPO: Record<string, { site: string; logo: string; frase?: string; brilho: string; altura: string }> = {
  wise: { site: "https://wisemakers.com.br", logo: "/logo-wise-makers-clara.png", frase: "Estruturação comercial: processos, rotinas e gestão do time de vendas.",
    brilho: "bg-[radial-gradient(closest-side,rgb(var(--m-500,0_225_147)/0.28),transparent)]", altura: "h-10" },
  triade: { site: "https://grupotriadedigital.com", logo: "/landing/grupo/triade.png",     brilho: "bg-[radial-gradient(closest-side,rgb(var(--grupo-triade)/0.45),transparent)]", altura: "h-12" },
  swallow: { site: "https://swallowfilmes.com", logo: "/landing/grupo/swallow.png",     brilho: "bg-[radial-gradient(closest-side,rgb(var(--grupo-swallow)/0.4),transparent)]", altura: "h-7" },
};
const ORDEM_GRUPO = ["wise", "triade", "swallow"];

export function CartoesGrupo({ empresas }: { empresas: EmpresaGrupo[] }) {
  const lista = [...empresas].sort((a, b) => ORDEM_GRUPO.indexOf(a.codigo) - ORDEM_GRUPO.indexOf(b.codigo));
  return (
    <ul className="revelar-grupo mt-10 grid gap-4 md:grid-cols-3">
      {lista.map((e, i) => {
        const m = MARCA_GRUPO[e.codigo];
        const site = e.site ? (/^https?:/.test(e.site) ? e.site : `https://${e.site}`) : m?.site;
        const conteudo = (
          <>
            <span className={cn("pointer-events-none absolute -right-16 -top-16 -z-10 h-64 w-64 rounded-full", m?.brilho)} aria-hidden />
            <span className="flex h-14 items-center">
              {m ? <img src={m.logo} alt={e.nome} loading="lazy" decoding="async" className={cn("w-auto", m.altura)} /> : <span className="text-xl font-semibold">{e.nome}</span>}
            </span>
            <span className="mt-6 block text-base text-neutro-100">{m?.frase ?? e.descricao}</span>
            {site && <span className="mt-auto inline-flex items-center gap-1 pt-6 text-sm font-medium text-neutro-300 transition-colors group-hover:text-foreground">
              Conhecer o site<ArrowUpRight className="h-4 w-4" aria-hidden /><span className="sr-only"> da {e.nome} (abre em outra aba)</span></span>}
          </>
        );
        const classe = "group relative isolate flex h-full min-h-[240px] flex-col overflow-hidden rounded-[24px] border border-white/10 bg-card p-6 transition-colors";
        return (
          <li key={e.id} style={{ ["--i" as string]: i }} className="min-w-0">
            {site ? <a href={site} target="_blank" rel="noopener noreferrer" className={cn(classe, "hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>{conteudo}</a>
              : <div className={classe}>{conteudo}</div>}
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Catálogo: enquanto nenhuma empresa autorizou a marca, mostra as áreas e quantas empresas há em cada uma.
// Com marcas autorizadas, vira um mosaico de logos com filtro por área.
// ---------------------------------------------------------------------------
export function CatalogoAreas({ resumo, nota }: { resumo: ResumoComunidade | null | undefined; nota?: string }) {
  const [area, setArea] = useState<string | null>(null);
  const areas = resumo?.areas ?? [];
  const marcas = resumo?.marcas ?? [];
  const total = areas.reduce((s, a) => s + a.empresas, 0);
  const visiveis = marcas.filter((m) => !area || m.area === area);
  if (!areas.length) {
    return <p className="mt-10 rounded-[18px] border border-white/10 bg-card px-5 py-4 text-sm text-neutro-300">O catálogo está começando: as primeiras empresas estão em validação pela Wise.</p>;
  }
  return (
    <div className="mt-10">
      {marcas.length > 0 ? (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por área">
            {[{ area: null as string | null, rotulo: "Todas" }, ...areas.map((a) => ({ area: a.area as string | null, rotulo: rotuloArea(a.area) }))].map((a) => (
              <button key={a.rotulo} type="button" aria-pressed={area === a.area} onClick={() => setArea(a.area)}
                className="min-h-11 rounded-full border border-white/10 px-4 text-sm text-neutro-100 transition-colors hover:border-white/25 aria-pressed:border-menta-500/60 aria-pressed:bg-menta-500/10 aria-pressed:text-foreground">
                {a.rotulo}
              </button>
            ))}
          </div>
          <p role="status" className="mt-4 text-sm text-neutro-300">{visiveis.length} {visiveis.length === 1 ? "empresa" : "empresas"}</p>
          <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {visiveis.map((m) => (
              <li key={m.nome} className="flex aspect-square items-center justify-center rounded-[18px] border border-white/10 bg-card p-4">
                <img src={m.logo} alt={m.nome} loading="lazy" decoding="async" className="max-h-full w-auto rounded-[10px]" />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="text-sm text-neutro-300"><span className="font-display text-[28px] font-bold tabular-nums text-foreground">{total}</span> empresas no catálogo, em {areas.length} áreas</p>
          <ul className="revelar-grupo mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {areas.map((a, i) => (
              <li key={a.area} style={{ ["--i" as string]: i }} className="relative isolate min-h-[112px] overflow-hidden rounded-[18px] border border-white/10 bg-card p-4">
                <img src={`/comunidade/_areas/${a.area}.jpg`} alt="" loading="lazy" decoding="async" width={1200} height={400} className="absolute inset-0 -z-10 h-full w-full object-cover opacity-20 grayscale" />
                <span className="absolute inset-0 -z-10 bg-gradient-to-t from-card via-card/80 to-card/30" aria-hidden />
                <span className="block font-display text-[32px] font-bold leading-none tabular-nums">{a.empresas}</span>
                <span className="mt-2 block text-sm text-neutro-100">{rotuloArea(a.area)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {nota && <p className="mt-6 flex items-start gap-2 text-sm text-neutro-300"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{nota}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Evento: foto inteira, degradê de baixo para cima e o texto no terço de baixo
// ---------------------------------------------------------------------------
function comNumero(t: string) {
  const m = t.match(/\+?\d[\d.]*/);
  if (!m || m.index === undefined) return t;
  return <>{t.slice(0, m.index)}<span className="text-menta-500">{m[0]}</span>{t.slice(m.index + m[0].length)}</>;
}

export function FaixaEvento({ titulo, texto, acao }: { titulo: string; texto?: string; acao: ReactNode }) {
  return (
    <section aria-labelledby="evento-titulo" className="cv-auto relative isolate mt-8 overflow-hidden">
      <img src="/landing/evento.webp" width={1200} height={868} loading="lazy" decoding="async"
        alt="Equipe da Wise Makers com dezenas de profissionais de vendas de clientes num encontro presencial"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_35%]" />
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-neutro-1000/85 via-neutro-1000/55 to-transparent" aria-hidden />
      <div className="mx-auto flex min-h-[560px] max-w-6xl flex-col justify-end px-6 pb-12 pt-40 sm:min-h-[640px] sm:px-16 sm:pb-16">
        <h2 id="evento-titulo" className="max-w-[22ch] text-balance text-[28px] font-bold leading-[1.1] text-puro sm:text-[44px] lg:text-[52px]">{comNumero(titulo)}</h2>
        {texto && <p className="mt-4 max-w-[52ch] text-[17px] text-puro/80">{texto}</p>}
        <div className="mt-8">{acao}</div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Consentimento: Pixel e GA4 só carregam depois de "Aceitar"
// ---------------------------------------------------------------------------
const CHAVE_CONSENTIMENTO = "wp_consentimento";
export function lerConsentimento(): "aceito" | "recusado" | null {
  try {
    const v = localStorage.getItem(CHAVE_CONSENTIMENTO);
    return v === "aceito" || v === "recusado" ? v : null;
  } catch { return null; }
}

export function AvisoConsentimento({ aoAceitar, ativo }: { aoAceitar: () => void; ativo: boolean }) {
  const [escolha, setEscolha] = useState(lerConsentimento);
  if (!ativo || escolha) return null;
  const decidir = (v: "aceito" | "recusado") => {
    try { localStorage.setItem(CHAVE_CONSENTIMENTO, v); } catch { /* vale só nesta visita */ }
    setEscolha(v);
    if (v === "aceito") aoAceitar();
  };
  return (
    <div role="region" aria-label="Aviso de cookies"
      className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-[18px] border border-white/10 bg-popover p-4 sombra-flutuante sm:bottom-4 sm:left-4 sm:right-auto sm:mx-0">
      <p className="text-sm text-neutro-100">Usamos cookies de medição (Meta e Google) para saber de onde vêm os cadastros. Só com a sua permissão.</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => decidir("aceito")} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Aceitar</button>
        <button type="button" onClick={() => decidir("recusado")} className="min-h-11 rounded-full px-4 text-sm text-neutro-100 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Agora não</button>
      </div>
    </div>
  );
}
