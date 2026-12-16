import { ExternalLink } from "lucide-react";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { urlImagemEmpresa } from "@/lib/imagens";
import { cn } from "@/lib/utils";
import type { MarcaAtual } from "./dados";

// Parceria em evidência (16/12/2026): a empresa que chegou por um parceiro vê, no Início e em Minha empresa, quem é esse
// parceiro, o que ele faz e por que ele trabalha junto com a Wise. O texto do parceiro vem da página dele na Comunidade
// (migração 75); o da Wise é fixo. Sem marca de parceiro (empresa que veio direto), nada aparece.

const TEXTO_WISE = "Aceleradora comercial: faz o diagnóstico, monta o plano de 3 meses e acompanha a execução com consultor e aulas.";

function hrefSite(site?: string | null) {
  if (!site) return null;
  const s = site.trim();
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

/** Os dois logos lado a lado, para cabeçalhos e capas */
export function DuplaDeLogos({ marca, className }: { marca: NonNullable<MarcaAtual>; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <AvatarEmpresa nome={marca.nome} caminho={marca.logo_caminho} tamanho="md" className="rounded-[12px]" />
      <span className="text-lg font-light text-muted-foreground" aria-hidden>+</span>
      <span className="flex h-11 items-center rounded-[12px] border border-border bg-card px-3">
        <Logo className="h-5" />
      </span>
    </span>
  );
}

/** Selo do cabeçalho das telas: os dois nomes, com o logo do parceiro */
export function SeloParceria({ marca, className }: { marca: MarcaAtual | undefined; className?: string }) {
  if (!marca) return null;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-3 text-xs", className)}>
      <AvatarEmpresa nome={marca.nome} caminho={marca.logo_caminho} tamanho="sm" className="rounded-full" />
      <span className="truncate"><span className="font-semibold">{marca.nome}</span><span className="text-muted-foreground"> e </span><span className="font-semibold">Wise Makers</span></span>
    </span>
  );
}

/**
 * Cartão da parceria. Compacto no Início (os dois papéis e o site); detalhado em Minha empresa (o que o parceiro faz,
 * para quem e as soluções).
 */
export function CartaoParceria({ marca, detalhado = false, className }: { marca: MarcaAtual | undefined; detalhado?: boolean; className?: string }) {
  if (!marca) return null;
  const site = hrefSite(marca.site);
  const banner = urlImagemEmpresa(marca.banner_caminho);
  const solucoes = (marca.solucoes ?? []).filter((s) => s?.titulo).slice(0, 6);
  const titulo = `${marca.nome} e Wise Makers`;

  return (
    <section aria-labelledby="parceria-titulo" className={cn("sombra-cartao overflow-hidden rounded-[14px] border border-border bg-card", className)}>
      <div className={cn("relative flex items-center px-5", detalhado ? "h-28 sm:px-6" : "h-24")}>
        {banner
          ? <img src={banner} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
          : <span aria-hidden className="absolute inset-0 bg-primary/15" />}
        <DuplaDeLogos marca={marca} className="relative rounded-[16px] bg-card p-1.5 pr-2 shadow-sm" />
      </div>

      <div className={cn("space-y-4 p-5", detalhado && "sm:p-6")}>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Uma parceria</p>
          <h2 id="parceria-titulo" className="mt-0.5 text-[1.0625rem] font-semibold leading-snug">{titulo}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            A {marca.nome} trouxe a sua empresa para a Wise Makers. Uma cuida da ferramenta, a outra do processo comercial, e as duas trabalham no mesmo plano.
          </p>
        </div>

        <dl className={cn("grid gap-3", detalhado && "md:grid-cols-2")}>
          <div className="rounded-[10px] bg-muted/60 p-3">
            <dt className="flex items-center gap-2 text-sm font-semibold">
              <AvatarEmpresa nome={marca.nome} caminho={marca.logo_caminho} tamanho="xs" className="rounded-[5px]" />{marca.nome}
            </dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{marca.chamada || "Parceira da Wise Makers que indicou a sua empresa."}</dd>
          </div>
          <div className="rounded-[10px] bg-muted/60 p-3">
            <dt className="flex items-center gap-2 text-sm font-semibold"><Logo className="h-4" /><span className="sr-only">Wise Makers</span></dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{TEXTO_WISE}</dd>
          </div>
        </dl>

        {detalhado && marca.o_que_faz && (
          <div className="space-y-2 border-t border-border pt-4">
            <h3 className="text-sm font-semibold">O que a {marca.nome} faz</h3>
            <p className="max-w-[75ch] text-sm leading-relaxed text-muted-foreground">{marca.o_que_faz}</p>
            {marca.para_quem && <p className="max-w-[75ch] text-sm leading-relaxed"><span className="text-muted-foreground">Para quem: </span>{marca.para_quem}</p>}
          </div>
        )}

        {detalhado && solucoes.length > 0 && (
          <ul className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {solucoes.map((s) => (
              <li key={s.titulo} className="min-w-0">
                <p className="text-sm font-medium">{s.titulo}</p>
                {s.descricao && <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">{s.descricao}</p>}
              </li>
            ))}
          </ul>
        )}

        {site && (
          <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
            <a href={site} target="_blank" rel="noopener noreferrer">Conhecer a {marca.nome}<ExternalLink aria-hidden /></a>
          </Button>
        )}
      </div>
    </section>
  );
}
