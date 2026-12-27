import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { copiarTexto } from "@/components/kit/TextoPronto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { hojeISO } from "@/lib/formato";
import { ONDE_ANUNCIA, linkAnuncio, type Onde } from "@/lib/linkAnuncio";
import { cn } from "@/lib/utils";

// Pergunta da tela: de onde estão vindo os cadastros, e quantos viraram parceiros?
// Três blocos (01/2027): as páginas com o caminho abriu, clicou, cadastrou; o link pronto para um anúncio; e o que os cadastros viraram.
type Pagina = {
  slug: string; nome: string; campanha: string | null; caminho: string; publicada: boolean; acessos: number; visitas_com_clique: number; cadastros: number; conversao: number | null;
};
type Anuncio = { pagina: string; campanha: string | null; anuncio: string | null; acessos: number; cadastros: number; conversao: number | null };
type Origem = { origem: string; campanha: string; cadastros: number; em_conversa: number; aprovados: number; descartados: number; ativados: number };
const PERIODOS = [7, 30, 90];
const num = (v: number) => v.toLocaleString("pt-BR");
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

function useLista<T>(chave: string, funcao: string, args: Record<string, unknown>, ligado: boolean) {
  return useQuery({
    queryKey: [chave, args], enabled: ligado,
    queryFn: async () => { const { data, error } = await supabase.rpc(funcao as any, args as any); if (error) throw error; return (data ?? []) as T[]; },
  });
}

/** O caminho em números: cada passo com a sua barra, sempre sobre o primeiro */
function Caminho({ passos }: { passos: [string, number][] }) {
  const base = passos[0][1];
  return (
    <dl className="mt-4 grid grid-cols-3 gap-3">
      {passos.map(([nome, n], i) => (
        <div key={nome} className="flex min-w-0 flex-col">
          <dt className="flex-1 text-[0.8125rem] leading-snug text-muted-foreground">{nome}</dt>
          <dd className="mt-0.5 text-xl font-semibold tabular-nums tracking-[-0.02em]">{num(n)}</dd>
          <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]">
            <span className={cn("block h-full rounded-full", i === passos.length - 1 ? "bg-menta-500" : "bg-foreground/40")} style={{ width: base ? `${Math.max(n ? 3 : 0, Math.min(100, (100 * n) / base))}%` : 0 }} />
          </div>
        </div>
      ))}
    </dl>
  );
}
const Bloco = ({ id, titulo, texto, children }: { id: string; titulo: string; texto: string; children: ReactNode }) => (
  <section aria-labelledby={id} className="mt-10 first:mt-0">
    <h2 id={id} className="text-[1.375rem] font-semibold tracking-[-0.019em]">{titulo}</h2>
    <p className="mb-4 mt-1 max-w-[62ch] text-[0.9375rem] text-muted-foreground">{texto}</p>
    {children}
  </section>
);
const CARTAO = "sombra-cartao rounded-[18px] border border-border bg-card";

const copiarLink = async (t: string) => { if (await copiarTexto(t)) toast.success("Link copiado."); };

function CriarLink({ paginas }: { paginas: Pagina[] }) {
  const abertas = paginas.filter((p) => p.publicada && !p.caminho.includes(":"));
  const [pagina, setPagina] = useState(abertas[0]?.slug ?? "");
  const [onde, setOnde] = useState<Onde>("meta");
  const [campanha, setCampanha] = useState("");
  const [anuncio, setAnuncio] = useState("");
  const p = abertas.find((x) => x.slug === pagina) ?? abertas[0];
  if (!p) return <Vazio titulo="Nenhuma página no ar">Quando houver uma página no ar, o link do anúncio é montado aqui.</Vazio>;
  const link = linkAnuncio(`${window.location.origin}${p.caminho}`, onde, campanha, anuncio);
  return (
    <div className={cn(CARTAO, "overflow-hidden")}>
      <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="l-pagina">Página</Label>
          <Select value={p.slug} onValueChange={setPagina}><SelectTrigger id="l-pagina" className="min-h-11"><SelectValue /></SelectTrigger><SelectContent>{abertas.map((x) => <SelectItem key={x.slug} value={x.slug}>{x.nome}</SelectItem>)}</SelectContent></Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="l-onde">Onde vai aparecer</Label>
          <Select value={onde} onValueChange={(v) => setOnde(v as Onde)}><SelectTrigger id="l-onde" className="min-h-11"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(ONDE_ANUNCIA).map(([v, n]) => <SelectItem key={v} value={v}>{n}</SelectItem>)}</SelectContent></Select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="l-campanha">Nome da campanha</Label><Input id="l-campanha" className="min-h-11" value={campanha} onChange={(e) => setCampanha(e.target.value)} placeholder="Consultorias de Maringá" /></div>
        <div className="space-y-1.5"><Label htmlFor="l-anuncio">Nome do anúncio, se houver</Label><Input id="l-anuncio" className="min-h-11" value={anuncio} onChange={(e) => setAnuncio(e.target.value)} placeholder="Vídeo 1" /></div>
      </div>
      <div className="flex flex-col gap-3 border-t border-border bg-muted/40 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className={cn("min-w-0 break-all text-sm", link ? "font-medium" : "text-muted-foreground")} aria-live="polite">{link ?? "Escreva o nome da campanha e o link aparece aqui."}</p>
        <Button className="min-h-11 shrink-0" disabled={!link} onClick={() => link && void copiarLink(link)}><Copy aria-hidden /> Copiar o link</Button>
      </div>
    </div>
  );
}

export default function Campanhas() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const dias = PERIODOS.find((d) => String(d) === params.get("dias")) ?? 30;
  const fim = hojeISO(), inicio = new Date(Date.parse(fim) - dias * 86_400_000).toISOString().slice(0, 10);
  const paginas = useLista<Pagina>("metricas-paginas", "metricas_paginas", { p_dias: dias }, isParcerias);
  const anuncios = useLista<Anuncio>("metricas-campanhas", "metricas_campanhas", { p_dias: dias }, isParcerias);
  const origens = useLista<Origem>("candidatos-origem", "candidatos_por_origem", { p_inicio: inicio, p_fim: fim }, isParcerias);
  if (!isParcerias) return <div><Cabecalho titulo="Campanhas" /><Vazio titulo="Sem permissão">Só a Gestão vê as campanhas.</Vazio></div>;

  const deAnuncio = (anuncios.data ?? []).filter((a) => a.campanha || a.anuncio);
  return (
    <div>
      <Cabecalho titulo="Campanhas" descricao="De onde estão vindo os cadastros, e quantos viraram parceiros?"
        acoes={
          <div role="group" aria-label="Período" className="flex gap-1 rounded-full bg-foreground/[0.06] p-1">
            {PERIODOS.map((d) => (
              <button key={d} type="button" aria-pressed={dias === d} onClick={() => { const p = new URLSearchParams(params); if (d === 30) p.delete("dias"); else p.set("dias", String(d)); setParams(p, { replace: true }); }}
                className={cn("pressionavel min-h-10 rounded-full px-4 text-sm font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", dias === d && "bg-card text-foreground shadow-sm")}>{d} dias</button>
            ))}
          </div>
        } />

      <Bloco id="t-paginas" titulo="Páginas" texto="Quantas pessoas abriram cada página, quantas tocaram no botão e quantas se cadastraram.">
        {paginas.error ? <ErroCarga erro={paginas.error} aoTentar={() => paginas.refetch()} /> : paginas.isLoading ? <Carregando texto="Carregando as páginas" /> : !paginas.data?.length ? <Vazio titulo="Nenhuma página no ar" /> : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {paginas.data.map((p) => {
              const doParceiro = p.caminho.includes(":"), link = `${window.location.origin}${p.caminho}`;
              return (
                <li key={p.slug} className={cn(CARTAO, "min-w-0 p-5")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words text-[1.0625rem] font-semibold leading-snug tracking-[-0.012em]">{p.nome}</h3>
                      <p className={cn("mt-0.5 text-sm", p.publicada ? "text-muted-foreground" : "font-medium text-warning")}>{!p.publicada ? "Fora do ar" : doParceiro ? "Cada parceiro tem o próprio link" : p.conversao ? `${pct(p.conversao)} de quem abre se cadastra` : "No ar"}</p>
                    </div>
                    {!doParceiro && (
                      <div className="flex shrink-0">
                        <Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label={`Copiar o link de ${p.nome}`} onClick={() => void copiarLink(link)}><Copy aria-hidden /></Button>
                        <Button asChild variant="ghost" size="icon" className="size-11 rounded-full"><a href={p.caminho} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${p.nome} em outra aba`}><ExternalLink aria-hidden /></a></Button>
                      </div>
                    )}
                  </div>
                  {p.cadastros > p.acessos && <p className="mt-3 text-sm text-muted-foreground">Nem todos os acessos desta página foram medidos no período.</p>}
                  <Caminho passos={[["Abriram", p.acessos], ["Tocaram no botão", p.visitas_com_clique], ["Se cadastraram", p.cadastros]]} />
                </li>
              );
            })}
          </ul>
        )}
      </Bloco>

      {paginas.data && (
        <Bloco id="t-link" titulo="Link para um anúncio" texto="Use um link destes em cada anúncio, post ou convite. É assim que o portal sabe de onde a pessoa veio.">
          <CriarLink paginas={paginas.data} />
        </Bloco>
      )}

      <Bloco id="t-anuncios" titulo="Anúncios" texto="Só aparecem aqui os acessos que vieram por um link montado acima.">
        {anuncios.error ? <ErroCarga erro={anuncios.error} aoTentar={() => anuncios.refetch()} /> : anuncios.isLoading ? <Carregando texto="Carregando os anúncios" /> : !deAnuncio.length ? <Vazio titulo="Nenhum acesso por anúncio neste período" /> : (
          <ul className={cn(CARTAO, "divide-y divide-border")}>
            {deAnuncio.map((a) => (
              <li key={`${a.pagina}-${a.campanha}-${a.anuncio}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-3.5">
                <p className="min-w-0 break-words font-semibold">{a.campanha ?? "Sem campanha"}{a.anuncio && <span className="block text-sm font-normal text-muted-foreground">{a.anuncio}</span>}</p>
                <p className="text-sm tabular-nums text-muted-foreground"><strong className="font-semibold text-foreground">{num(a.cadastros)}</strong> {a.cadastros === 1 ? "cadastro" : "cadastros"} de {num(a.acessos)} {a.acessos === 1 ? "acesso" : "acessos"}{a.conversao ? `, ${pct(a.conversao)}` : ""}</p>
              </li>
            ))}
          </ul>
        )}
      </Bloco>

      <Bloco id="t-virou" titulo="O que os cadastros viraram" texto="De cada origem, quantos conversaram com a Wise, quantos receberam o acesso e quantos já são parceiros ativos.">
        {origens.error ? <ErroCarga erro={origens.error} aoTentar={() => origens.refetch()} /> : origens.isLoading ? <Carregando texto="Carregando as origens" /> : !origens.data?.length ? <Vazio titulo="Nenhum cadastro neste período" /> : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {origens.data.map((o) => (
              <li key={o.origem + o.campanha} className={cn(CARTAO, "p-5")}>
                <h3 className="break-words font-semibold">{ONDE_ANUNCIA[o.origem.toLowerCase() as Onde] ?? (/^org[aâ]nico$/i.test(o.origem) ? "Sem anúncio" : o.origem)}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{o.campanha === "(sem campanha)" ? "Sem campanha" : o.campanha}{o.descartados ? `. ${num(o.descartados)} sem interesse` : ""}</p>
                <Caminho passos={[["Cadastros", o.cadastros], ["Receberam acesso", o.aprovados], ["Parceiros ativos", o.ativados]]} />
              </li>
            ))}
          </ul>
        )}
      </Bloco>
    </div>
  );
}
