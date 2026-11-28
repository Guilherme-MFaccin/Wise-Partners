import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { hojeISO } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Cadastros, Campanhas (28/11/2026, respostas P1, P4 e P5): cada página pública com o seu link e o que ela traz.
// A edição dos textos saiu do portal (é feita pelo Claude). O gasto com anúncios entra quando a conta do Meta for conectada (P3).

type Pagina = {
  slug: string; nome: string; campanha: string | null; caminho: string; publicada: boolean; acessos: number; visitantes: number;
  tempo_medio: number; cliques: number; visitas_com_clique: number; cadastros: number; conversao: number | null;
};
type Anuncio = {
  pagina: string; campanha: string | null; anuncio: string | null; acessos: number; tempo_medio: number; visitas_com_clique: number;
  cadastros: number; conversao: number | null; ultimo_acesso: string | null;
};
type Origem = { origem: string; campanha: string; cadastros: number; em_conversa: number; aprovados: number; descartados: number; ativados: number };

const PERIODOS = [{ dias: 7, rotulo: "7 dias" }, { dias: 30, rotulo: "30 dias" }, { dias: 90, rotulo: "90 dias" }];

const num = (v: number) => v.toLocaleString("pt-BR");
const pct = (v: number | null) => (v == null ? "" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const fracao = (a: number, b: number) => (b > 0 ? pct(Math.round((1000 * a) / b) / 10) : "");
function tempo(s: number) {
  if (!s) return "";
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
}

function BotaoCopiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Button variant="ghost" size="sm" aria-label={ok ? "Link copiado" : "Copiar link"}
      onClick={() => navigator.clipboard?.writeText(texto).then(() => { setOk(true); setTimeout(() => setOk(false), 1600); }).catch(() => {})}>
      {ok ? <Check className="h-4 w-4 text-menta-400" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      <span className="sr-only sm:not-sr-only">{ok ? "Copiado" : "Copiar"}</span>
    </Button>
  );
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{valor || "0"}</dd>
      {detalhe && <dd className="text-xs text-muted-foreground">{detalhe}</dd>}
    </div>
  );
}

function CartaoPagina({ p }: { p: Pagina }) {
  const porParceiro = p.caminho.includes(":");
  const link = `${window.location.origin}${p.caminho}`;
  return (
    <li className="min-w-0 rounded-[14px] border border-white/10 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-[1.0625rem] font-semibold">{p.nome}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {p.campanha ? `Campanha: ${p.campanha}` : porParceiro ? "Um link por parceiro" : "Página geral"}
            {" · "}
            <span className={p.publicada ? "text-menta-400" : "text-warning"}>{p.publicada ? "No ar" : "Fora do ar"}</span>
          </p>
        </div>
        {!porParceiro && (
          <div className="flex shrink-0 items-center gap-1">
            <BotaoCopiar texto={link} />
            <Button asChild variant="ghost" size="sm">
              <a href={p.caminho} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${p.nome}`}>
                <ExternalLink className="h-4 w-4" aria-hidden /><span className="sr-only sm:not-sr-only">Abrir</span>
              </a>
            </Button>
          </div>
        )}
      </div>
      <p className="mt-2 break-all font-mono text-xs text-muted-foreground">{porParceiro ? `${window.location.origin}/c/código-do-parceiro` : link}</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
        <Numero rotulo="Acessos" valor={num(p.acessos)} detalhe={p.visitantes !== p.acessos ? `${num(p.visitantes)} pessoas` : undefined} />
        <Numero rotulo="Tempo médio" valor={tempo(p.tempo_medio)} />
        <Numero rotulo="Cliques no cadastro" valor={num(p.visitas_com_clique)} detalhe={fracao(p.visitas_com_clique, p.acessos) && `${fracao(p.visitas_com_clique, p.acessos)} dos acessos`} />
        <Numero rotulo="Cadastros" valor={num(p.cadastros)} />
        <Numero rotulo="Conversão" valor={pct(p.conversao)} detalhe="cadastros por acesso" />
      </dl>
    </li>
  );
}

export default function Campanhas() {
  const { isParcerias } = useAuth();
  const [dias, setDias] = useState(30);
  const fim = hojeISO();
  const inicio = new Date(Date.parse(fim) - dias * 86_400_000).toISOString().slice(0, 10);

  const paginas = useQuery({
    queryKey: ["metricas-paginas", dias], enabled: isParcerias,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("metricas_paginas" as any, { p_dias: dias });
      if (error) throw error;
      return (data ?? []) as Pagina[];
    },
  });
  const anuncios = useQuery({
    queryKey: ["metricas-campanhas", dias], enabled: isParcerias,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("metricas_campanhas" as any, { p_dias: dias });
      if (error) throw error;
      return (data ?? []) as Anuncio[];
    },
  });
  const origens = useQuery({
    queryKey: ["candidatos-origem", dias], enabled: isParcerias,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("candidatos_por_origem" as any, { p_inicio: inicio, p_fim: fim });
      if (error) throw error;
      return (data ?? []) as Origem[];
    },
  });
  const conta = useQuery({
    queryKey: ["meta-conta-anuncios"], enabled: isParcerias,
    queryFn: async () => {
      const { data } = await supabase.from("config_landing").select("meta_conta_anuncios" as any).eq("id", 1).maybeSingle();
      return ((data as any)?.meta_conta_anuncios as string | null) ?? null;
    },
  });

  if (!isParcerias) {
    return (<div><Cabecalho titulo="Campanhas" /><Vazio titulo="Sem permissão">Só a Gestão vê as campanhas e as páginas.</Vazio></div>);
  }

  const nomePagina = new Map((paginas.data ?? []).map((p) => [p.slug, p.nome]));
  const gerenciador = conta.data ? `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${conta.data}` : "https://adsmanager.facebook.com/adsmanager/manage/campaigns";
  const linhasAnuncio = (anuncios.data ?? []).filter((a) => a.campanha || a.anuncio);
  const semUtm = (anuncios.data ?? []).filter((a) => !a.campanha && !a.anuncio).reduce((t, a) => t + a.acessos, 0);

  return (
    <div>
      <Cabecalho titulo="Campanhas"
        descricao="Quais páginas e anúncios estão trazendo cadastros? Cada página tem o seu link, com acessos, tempo na página, cliques no botão de cadastro e conversão."
        acoes={
          <div role="radiogroup" aria-label="Período" className="flex gap-1 rounded-[10px] border border-white/10 bg-card p-1">
            {PERIODOS.map((p) => (
              <button key={p.dias} type="button" role="radio" aria-checked={dias === p.dias} onClick={() => setDias(p.dias)}
                className={cn("min-h-9 rounded-[8px] px-3 text-sm font-medium text-muted-foreground hover:text-foreground", dias === p.dias && "bg-white/10 text-foreground")}>{p.rotulo}</button>
            ))}
          </div>
        } />

      <section aria-labelledby="t-paginas">
        <h2 id="t-paginas" className="mb-3 text-[1.375rem] font-semibold tracking-[-0.019em]">Páginas</h2>
        {paginas.isLoading && <Carregando />}
        {paginas.error && <ErroCarga erro={paginas.error} aoTentar={() => paginas.refetch()} />}
        {paginas.isSuccess && paginas.data.length === 0 && <Vazio titulo="Nenhuma página cadastrada">As páginas públicas aparecem aqui assim que forem criadas.</Vazio>}
        {paginas.isSuccess && paginas.data.length > 0 && (
          <ul className="grid gap-3 xl:grid-cols-2">{paginas.data.map((p) => <CartaoPagina key={p.slug} p={p} />)}</ul>
        )}
      </section>

      <section aria-labelledby="t-anuncios" className="mt-10">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="t-anuncios" className="text-[1.375rem] font-semibold tracking-[-0.019em]">Anúncios</h2>
            <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground">Pelo link de cada anúncio: utm_campaign é a campanha e utm_content é o anúncio.</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <a href={gerenciador} target="_blank" rel="noopener noreferrer"><Megaphone className="h-4 w-4" aria-hidden />Abrir o Gerenciador de Anúncios</a>
          </Button>
        </div>
        {anuncios.isLoading && <Carregando />}
        {anuncios.error && <ErroCarga erro={anuncios.error} aoTentar={() => anuncios.refetch()} />}
        {anuncios.isSuccess && linhasAnuncio.length === 0 && (
          <Vazio titulo="Nenhum acesso vindo de anúncio no período">
            Coloque no link do anúncio algo como ?utm_source=meta&utm_campaign=parceiros-crm-erp&utm_content=video-1 para cada anúncio aparecer aqui.
          </Vazio>
        )}
        {linhasAnuncio.length > 0 && (
          <div className="overflow-x-auto rounded-[14px] border border-white/10 bg-card">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">Acessos, cliques e cadastros por campanha e anúncio no período</caption>
              <thead className="border-b border-white/10 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Campanha e anúncio</th>
                  <th scope="col" className="px-4 py-3 font-medium">Página</th>
                  {["Acessos", "Tempo médio", "Cliques", "Cadastros", "Conversão"].map((h) => <th key={h} scope="col" className="px-4 py-3 text-right font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {linhasAnuncio.map((a) => (
                  <tr key={`${a.pagina}-${a.campanha}-${a.anuncio}`}>
                    <th scope="row" className="px-4 py-3 font-semibold">
                      <span className="block break-words">{a.campanha ?? "Sem campanha"}</span>
                      <span className="block break-words text-xs font-normal text-muted-foreground">{a.anuncio ?? "Sem anúncio"}</span>
                    </th>
                    <td className="px-4 py-3 text-muted-foreground">{nomePagina.get(a.pagina) ?? a.pagina}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{num(a.acessos)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{tempo(a.tempo_medio)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{num(a.visitas_com_clique)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{num(a.cadastros)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{pct(a.conversao)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {semUtm > 0 && <p className="mt-2 text-xs text-muted-foreground">Mais {num(semUtm)} acessos sem campanha no link (busca, indicação ou link direto).</p>}

        <div className="mt-4 rounded-[14px] border border-dashed border-white/15 p-4 text-sm">
          <p className="font-semibold">Gasto e custo por cadastro: falta conectar a conta de anúncios do Meta</p>
          <p className="mt-1 text-muted-foreground">
            Com a conexão, o portal lê todo dia o gasto, as impressões e os cliques de cada anúncio e mostra o custo por cadastro e por parceiro ativo.
            Para conectar: no Business Manager, criar um usuário do sistema com acesso de leitura à conta de anúncios e passar o token e o número da conta.
          </p>
        </div>
      </section>

      <section aria-labelledby="t-funil" className="mt-10">
        <h2 id="t-funil" className="text-[1.375rem] font-semibold tracking-[-0.019em]">Do cadastro ao parceiro ativo</h2>
        <p className="mb-3 mt-1 max-w-[68ch] text-sm text-muted-foreground">O que aconteceu com os cadastros de cada origem: quantos a Wise já conversou, aprovou e quantos viraram parceiro ativo.</p>
        {origens.isLoading && <Carregando />}
        {origens.error && <ErroCarga erro={origens.error} aoTentar={() => origens.refetch()} />}
        {origens.isSuccess && origens.data.length === 0 && <Vazio titulo="Nenhum cadastro no período">Quando alguém se cadastrar por uma das páginas, a origem aparece aqui.</Vazio>}
        {origens.isSuccess && origens.data.length > 0 && (
          <div className="overflow-x-auto rounded-[14px] border border-white/10 bg-card">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Cadastros por origem e campanha no período, do cadastro ao parceiro ativo</caption>
              <thead className="border-b border-white/10 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Origem</th>
                  <th scope="col" className="px-4 py-3 font-medium">Campanha</th>
                  {["Cadastros", "Em conversa", "Aprovados", "Descartados", "Ativados"].map((h) => <th key={h} scope="col" className="px-4 py-3 text-right font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {origens.data.map((l) => (
                  <tr key={l.origem + l.campanha}>
                    <th scope="row" className="px-4 py-3 font-semibold">{l.origem}</th>
                    <td className="px-4 py-3 text-muted-foreground">{l.campanha}</td>
                    {[l.cadastros, l.em_conversa, l.aprovados, l.descartados, l.ativados].map((v, i) => <td key={i} className="px-4 py-3 text-right tabular-nums">{num(v)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
