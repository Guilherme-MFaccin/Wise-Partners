import type { ReactNode } from "react";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Pilula } from "@/components/comum/Selos";
import { FAIXAS_FATURAMENTO } from "@/lib/diagnostico";
import { formatarCnpj } from "@/lib/formato";

// Tudo o que a empresa deixou no formulário da página do portal (29/11/2026): contato, empresa, perfil, origem e aceite.
export type CadastroCompleto = {
  id: string; created_at: string; empresa: string; nome: string; email: string; whatsapp: string; cargo: string | null; site: string | null;
  cnpj?: string | null; categoria_nome: string | null; clientes_ativos: number | null; segmento?: string | null; cidade?: string | null; uf?: string | null;
  faturamento?: string | null; vendedores?: number | null; cliente_grupo?: boolean; empresas_grupo?: string[]; interesses?: string[];
  como_conheceu?: string | null; referencia?: string | null; pagina?: string | null; origem?: string | null;
  utm_source?: string | null; utm_campaign: string | null; utm_content: string | null;
  termo_versao?: string | null; termo_uso_versao?: string | null; privacidade_versao?: string | null; aceite_em?: string | null;
};

const INTERESSE: Record<string, string> = {
  comprar: "Usar as condições das empresas", oferecer: "Oferecer condições", indicar: "Indicar a Wise",
  conhecer_consultoria: "Conhecer a consultoria", ser_parceiro: "Ser parceiro",
};
const dataHora = (s: string) => new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(".", "");
const foneWhats = (n: string) => { const d = n.replace(/\D/g, ""); return d.length === 10 || d.length === 11 ? `55${d}` : d; };

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-white/10 pt-3">
      <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">{titulo}</h3>
      <dl className="divide-y divide-white/5">{children}</dl>
    </section>
  );
}

export function DetalheCadastro({ c, grupo, fechar, acoes }: { c: CadastroCompleto | null; grupo: (ids?: string[]) => string; fechar: () => void; acoes?: ReactNode }) {
  return (
    <Sheet open={!!c} onOpenChange={(v) => !v && fechar()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {c && (
          <>
            <SheetHeader>
              <SheetTitle>{c.empresa}</SheetTitle>
              <SheetDescription>Cadastrou em {dataHora(c.created_at)}</SheetDescription>
            </SheetHeader>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`https://wa.me/${foneWhats(c.whatsapp)}`} target="_blank" rel="noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 px-3 text-sm hover:bg-white/5"><MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp</a>
              <a href={`tel:+${foneWhats(c.whatsapp)}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 px-3 text-sm hover:bg-white/5"><Phone className="h-4 w-4" aria-hidden /> Ligar</a>
              <a href={`mailto:${c.email}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 px-3 text-sm hover:bg-white/5"><Mail className="h-4 w-4" aria-hidden /> E-mail</a>
            </div>
            {acoes && <div className="mt-4 space-y-3 rounded-[14px] border border-white/10 p-3">{acoes}</div>}
            <div className="mt-5 space-y-4">
              <Grupo titulo="Contato">
                <Linha rotulo="Nome">{c.nome}</Linha>
                <Linha rotulo="Cargo">{c.cargo}</Linha>
                <Linha rotulo="WhatsApp"><span className="tabular-nums">{c.whatsapp}</span></Linha>
                <Linha rotulo="E-mail">{c.email}</Linha>
              </Grupo>
              <Grupo titulo="Empresa">
                <Linha rotulo="Nome">{c.empresa}</Linha>
                <Linha rotulo="CNPJ">{c.cnpj ? <span className="tabular-nums">{formatarCnpj(c.cnpj)}</span> : null}</Linha>
                <Linha rotulo="Site">{c.site ? <a className="text-menta-400 hover:underline" href={/^https?:\/\//.test(c.site) ? c.site : `https://${c.site}`} target="_blank" rel="noreferrer">{c.site}</a> : null}</Linha>
                <Linha rotulo="Segmento">{c.segmento}</Linha>
                <Linha rotulo="Categoria">{c.categoria_nome}</Linha>
                <Linha rotulo="Cidade">{[c.cidade, c.uf].filter(Boolean).join(", ")}</Linha>
                <Linha rotulo="Faturamento">{FAIXAS_FATURAMENTO.find((f) => f.valor === c.faturamento)?.rotulo ?? c.faturamento}</Linha>
                <Linha rotulo="Vendedores">{c.vendedores ?? null}</Linha>
                <Linha rotulo="Clientes ativos">{c.clientes_ativos ?? null}</Linha>
              </Grupo>
              <Grupo titulo="O que quer">
                <Linha rotulo="Cliente do grupo">{c.cliente_grupo ? <Pilula tom="alerta">Sim{grupo(c.empresas_grupo) ? `: ${grupo(c.empresas_grupo)}` : ""}</Pilula> : "Não"}</Linha>
                <Linha rotulo="Interesses">{(c.interesses ?? []).length ? (c.interesses ?? []).map((i) => INTERESSE[i] ?? i).join(", ") : null}</Linha>
                <Linha rotulo="Como conheceu">{c.como_conheceu}</Linha>
                <Linha rotulo="Quem indicou">{c.referencia}</Linha>
              </Grupo>
              <Grupo titulo="Origem">
                <Linha rotulo="Página">{c.origem === "comunidade" ? "Pela Comunidade" : c.pagina ?? "Página do portal"}</Linha>
                <Linha rotulo="Fonte">{c.utm_source}</Linha>
                <Linha rotulo="Campanha">{c.utm_campaign ?? "Sem campanha"}</Linha>
                <Linha rotulo="Anúncio">{c.utm_content ?? "Sem anúncio"}</Linha>
              </Grupo>
              <Grupo titulo="Aceite">
                <Linha rotulo="Aceitou em">{c.aceite_em ? dataHora(c.aceite_em) : null}</Linha>
                <Linha rotulo="Termo">{c.termo_uso_versao ?? c.termo_versao}</Linha>
                <Linha rotulo="Privacidade">{c.privacidade_versao}</Linha>
              </Grupo>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
