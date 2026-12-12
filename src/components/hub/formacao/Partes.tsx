import { Link } from "react-router-dom";
import {
  BookOpen, Check, ClipboardList, FileSpreadsheet, FileText, Lightbulb, Lock, Package, PlayCircle, Route, Star, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Pilula } from "@/components/comum/Selos";
import { duracao, rotuloTipo, urlCapa, type Conteudo, type Progresso, type Trilha } from "./dados";

const ICONE_TIPO: Record<string, LucideIcon> = {
  aula: PlayCircle, case: BookOpen, playbook: ClipboardList, planilha: FileSpreadsheet, template: FileText, insight: Lightbulb, material: Package,
};
export function iconeTipo(tipo: string): LucideIcon {
  return ICONE_TIPO[tipo] ?? FileText;
}

// Capa do conteúdo: a imagem enviada, ou o ícone do tipo e o código sobre a superfície neutra
export function CapaConteudo({ c, className }: { c: Pick<Conteudo, "tipo" | "codigo" | "capa_caminho" | "capa_url" | "titulo">; className?: string }) {
  const src = urlCapa(c);
  const Icone = iconeTipo(c.tipo);
  return (
    <div className={cn("relative aspect-video overflow-hidden rounded-[10px] bg-muted", className)}>
      {src ? (
        <img src={src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground" aria-hidden>
          <Icone className="h-7 w-7" strokeWidth={1.5} />
          {c.codigo && <span className="text-xs font-semibold tabular-nums tracking-wide">{c.codigo}</span>}
        </div>
      )}
    </div>
  );
}

export function BarraProgresso({ feitos, total, rotulo, className }: { feitos: number; total: number; rotulo: string; className?: string }) {
  const pct = total ? Math.round((feitos / total) * 100) : 0;
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={total} aria-valuenow={feitos} aria-valuetext={`${feitos} de ${total}`}
      className={cn("h-1.5 overflow-hidden rounded-full bg-white/10", className)}>
      <div className="h-full rounded-full bg-menta-500 transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function BotaoFavorito({ ativo, onClick, className, flutuante }: { ativo: boolean; onClick: () => void; className?: string; flutuante?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo} aria-label={ativo ? "Tirar dos favoritos" : "Favoritar"}
      title={ativo ? "Tirar dos favoritos" : "Favoritar"}
      className={cn("pressionavel flex h-9 w-9 items-center justify-center rounded-full text-foreground [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11",
        flutuante ? "material-barra borda-material border" : "hover:bg-white/[0.06]", className)}>
      <Star className={cn("h-[1.05rem] w-[1.05rem]", ativo && "fill-current")} aria-hidden />
    </button>
  );
}

export function SeloConcluido({ className }: { className?: string }) {
  return (
    <Pilula tom="menta" className={cn("gap-1", className)}>
      <Check className="h-3 w-3" strokeWidth={3} aria-hidden /> Concluído
    </Pilula>
  );
}

// Linha de informação: tipo, duração e nível, separados por ponto médio
export function MetaConteudo({ c, className }: { c: Pick<Conteudo, "tipo" | "minutos" | "tema">; className?: string }) {
  const partes = [rotuloTipo(c.tipo), duracao(c.minutos), c.tema].filter(Boolean);
  return <p className={cn("text-xs font-medium text-muted-foreground", className)}>{partes.join(" · ")}</p>;
}

// Cartão do catálogo. No celular vira linha (capa pequena à esquerda); do tablet em diante, cartão com capa em cima.
// O título é o link e cobre o cartão inteiro; o favorito fica por cima, como botão à parte.
export function CartaoConteudo({ c, para, progresso, onFavoritar, compacto }: {
  c: Conteudo; para: string; progresso?: Progresso; onFavoritar?: () => void; compacto?: boolean;
}) {
  const concluido = !!progresso?.concluido_em;
  return (
    <article className={cn("group relative flex gap-3 rounded-[14px] border border-white/10 bg-card p-2.5 sombra-cartao transition-colors hover:border-white/20",
      !compacto && "sm:flex-col sm:gap-0 sm:p-0")}>
      <div className={cn("relative w-28 shrink-0 sm:w-32", !compacto && "sm:w-full")}>
        <CapaConteudo c={c} className={cn(!compacto && "sm:rounded-b-none sm:rounded-t-[13px]")} />
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col gap-1 py-0.5", onFavoritar && "pr-9", !compacto && "sm:p-4")}>
        <MetaConteudo c={c} />
        <h3 className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug">
          <Link to={para} className="rounded-[4px] after:absolute after:inset-0 after:rounded-[14px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {c.titulo}
          </Link>
        </h3>
        {c.subtitulo && !compacto && <p className="line-clamp-2 hidden text-[0.8125rem] leading-snug text-muted-foreground sm:block">{c.subtitulo}</p>}
        {concluido && <SeloConcluido className="mt-1 self-start" />}
      </div>
      {onFavoritar && (
        <BotaoFavorito ativo={!!progresso?.favorito} onClick={onFavoritar}
          className={cn("absolute right-1.5 top-1.5 z-10", !compacto && "sm:right-2 sm:top-2 sm:material-barra sm:border sm:borda-material")} />
      )}
    </article>
  );
}

export function CartaoTrilha({ t, para, feitos, total, certificado }: { t: Trilha; para: string; feitos: number; total: number; certificado: boolean }) {
  const completa = total > 0 && feitos === total;
  return (
    <article className="relative flex flex-col gap-3 rounded-[14px] border border-white/10 bg-card p-4 sombra-cartao transition-colors hover:border-white/20 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-menta-500/15 text-menta-400" aria-hidden>
          <Route className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[0.9375rem] font-semibold leading-snug">
            <Link to={para} className="after:absolute after:inset-0 after:rounded-[14px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">{t.titulo}</Link>
          </h3>
          {t.descricao && <p className="mt-0.5 line-clamp-2 text-[0.8125rem] leading-snug text-muted-foreground">{t.descricao}</p>}
        </div>
      </div>
      <div className="mt-auto space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium tabular-nums text-muted-foreground">{feitos} de {total} concluídos</span>
          {certificado ? <Pilula tom="menta">Certificado emitido</Pilula> : completa && t.certificado ? <span className="font-semibold text-menta-400">Certificado liberado</span> : null}
        </div>
        <BarraProgresso feitos={feitos} total={total} rotulo={`Progresso na trilha ${t.titulo}`} />
      </div>
    </article>
  );
}

export function SemPermissao({ titulo = "Sem acesso a esta área", children }: { titulo?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[14px] border border-white/10 bg-card p-8 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-muted-foreground" aria-hidden><Lock className="h-5 w-5" /></span>
      <p className="font-semibold">{titulo}</p>
      {children && <div className="max-w-[52ch] text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

// Texto do conteúdo: parágrafos separados por linha em branco, "## " vira subtítulo e linhas com "- " viram lista
export function TextoConteudo({ texto, className }: { texto: string; className?: string }) {
  const blocos = texto.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={cn("max-w-[68ch] space-y-3 text-[0.9375rem] leading-relaxed", className)}>
      {blocos.map((b, i) => {
        if (b.startsWith("## ")) return <h2 key={i} className="pt-2 text-[1.0625rem] font-semibold">{b.slice(3)}</h2>;
        const linhas = b.split("\n");
        if (linhas.every((l) => /^[-*] /.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5 marker:text-muted-foreground">
              {linhas.map((l, j) => <li key={j}>{l.slice(2)}</li>)}
            </ul>
          );
        }
        return <p key={i} className="whitespace-pre-line">{b}</p>;
      })}
    </div>
  );
}

// Esqueletos com o desenho real dos cartões
export function EsqueletoCartoes({ n = 6 }: { n?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Carregando conteúdos">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="flex gap-3 rounded-[14px] border border-white/10 bg-card p-2.5 sm:flex-col sm:gap-0 sm:p-0">
          <div className="aspect-video w-28 shrink-0 animate-pulse rounded-[10px] bg-muted sm:w-full sm:rounded-b-none" />
          <div className="flex-1 space-y-2 py-1 sm:p-4">
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EsqueletoLinhas({ n = 4 }: { n?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: n }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-[14px] bg-muted" />)}
    </div>
  );
}
