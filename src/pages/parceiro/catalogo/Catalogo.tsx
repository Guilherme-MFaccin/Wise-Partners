import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Clock, Info, Lock, Search, ShieldAlert, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Pilula } from "@/components/comum/Selos";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AvatarEmpresa, CapaEmpresa, DialogoParceria } from "@/components/catalogo/Componentes";
import { SeloNivelComunidade } from "@/components/catalogo/PaginaEmpresa";
import { useAcessoHub, useComunidadeParceiros, useMapaCategorias, type ParceiroComunidade } from "@/components/catalogo/dados";
import { AREAS_CATEGORIA, infoCategoria, rotuloArea, type InfoCategoria } from "@/lib/areasCategoria";

// Comunidade Wise Partners (28/11/2026, respostas T1 e X2): vitrine de parceiros no modelo de hub de soluções.
// A empresa busca pelo que precisa, começa pela dor ou filtra por categoria, nível e selo, abre a página do parceiro e fala
// com o gerente de parcerias ou com o consultor da Wise (o interesse fica registrado). O consultor manda o link já filtrado: ?categoria=, ?dor= ou ?busca=.
const PERGUNTA = "Quem resolve o gargalo da sua empresa, e com que condição especial?";

// Comece pela dor: cada dor leva às categorias que costumam resolvê-la
export const DORES: { id: string; rotulo: string; categorias: string[] }[] = [
  { id: "vender", rotulo: "Preciso vender mais", categorias: ["CRM / força de vendas", "Design e tecnologia digital", "Consultoria de gestão"] },
  { id: "processos", rotulo: "Minha gestão e meus processos travam", categorias: ["ERP", "BPM / automação / IA", "Consultoria de gestão"] },
  { id: "caixa", rotulo: "Meu caixa e minha margem apertam", categorias: ["Contabilidade consultiva", "Crédito, fomento e incentivos fiscais", "Jurídico e tributário", "Eficiência energética"] },
  { id: "fabrica", rotulo: "Minha fábrica precisa produzir melhor", categorias: ["MES / PCP / Indústria 4.0", "Automação industrial e integradores", "Software de gestão da manutenção", "Consultoria de gestão da manutenção", "Metrologia, qualidade e laboratório"] },
  { id: "time", rotulo: "Meu time precisa de estrutura", categorias: ["Recrutamento e RH", "SST (saúde e segurança do trabalho)"] },
  { id: "dados", rotulo: "Dados, IA e segurança", categorias: ["Dados / predição (produtos)", "Consultoria de implementação de data science e IA (serviço)", "Infraestrutura / datacenter", "Segurança da informação"] },
  { id: "fora", rotulo: "Quero vender para fora", categorias: ["Comércio exterior e logística internacional"] },
];

// Tipo de empresa e, para parceiros com contrato, o nível
export const TIPOS_COMUNIDADE: { id: string; rotulo: string }[] = [
  { id: "comercial", rotulo: "Parceiros" }, { id: "cliente", rotulo: "Empresas da comunidade" }, { id: "institucional", rotulo: "Entidades" },
];
export const NIVEIS_COMUNIDADE: { id: string; rotulo: string }[] = [
  { id: "elite", rotulo: "Parceiro Elite" }, { id: "premium", rotulo: "Parceiro Premium" }, { id: "select", rotulo: "Parceiro Select" },
];

const CHAVE_FILTROS = "wise.comunidade.filtros";
const lerGuardado = () => { try { return localStorage.getItem(CHAVE_FILTROS); } catch { return null; } };
const guardar = (v: string) => { try { localStorage.setItem(CHAVE_FILTROS, v); } catch { /* sem armazenamento, vale só nesta visita */ } };

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function EsqueletoCatalogo() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Carregando o catálogo">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-[18px] border border-white/10 bg-card motion-safe:animate-pulse">
          <div className="h-24 bg-white/5" />
          <div className="space-y-3 px-5 pb-5">
            <div className="-mt-7 h-14 w-14 rounded-[10px] bg-white/10 ring-[3px] ring-card" />
            <div className="h-5 w-3/4 rounded bg-white/10" />
            <div className="h-4 w-full rounded bg-white/5" />
            <div className="h-4 w-5/6 rounded bg-white/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

// O que falta para usar as condições, conforme a situação da empresa (acesso_comunidade)
function AvisoAcesso({ aoPedirParceria }: { aoPedirParceria: () => void }) {
  const { data: a } = useAcessoHub();
  if (!a || a.ver) return null;
  const caixa = "mb-5 flex flex-col gap-3 rounded-[14px] border p-4 sm:flex-row sm:items-start sm:p-5";
  if (a.vinculo_cliente === "a_confirmar") {
    return (
      <section className={`${caixa} border-warning/30 bg-warning/5`}>
        <Clock className="h-5 w-5 shrink-0 text-warning" aria-hidden />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">Estamos confirmando que a sua empresa é cliente {a.empresas_grupo?.length ? `da ${a.empresas_grupo.join(" e da ")}` : "do Grupo Tríade"}</p>
          <p className="mt-1 text-neutro-300">A Wise confirma em até 2 dias úteis e avisa você aqui. Depois disso, as condições, os pedidos e o seu link de indicação aparecem.</p>
        </div>
      </section>
    );
  }
  if (a.vinculo_cliente === "nao_confirmado") {
    return (
      <section className={`${caixa} border-white/10 bg-card`}>
        <ShieldAlert className="h-5 w-5 shrink-0 text-neutro-300" aria-hidden />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">Não confirmamos o vínculo de cliente do grupo</p>
          {a.vinculo_motivo && <p className="mt-1 text-neutro-300">{a.vinculo_motivo}</p>}
          <p className="mt-1 text-neutro-300">Se a sua empresa é cliente, fale com o seu consultor ou com a CS da empresa do grupo para revisar.</p>
        </div>
      </section>
    );
  }
  if (a.parceiroPrograma) {
    return (
      <section className={`${caixa} border-white/10 bg-card`}>
        <Lock className="h-5 w-5 shrink-0 text-neutro-300" aria-hidden />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">As condições abrem no nível Premium</p>
          <p className="mt-1 text-neutro-300">Sua empresa passa a Premium quando um cliente indicado por você faz a primeira reunião com a Wise. Até lá, você vê as empresas e as ofertas.</p>
        </div>
        <Button asChild size="sm" variant="outline" className="sm:ml-auto"><Link to="/parceiro/indicar">Indicar um cliente</Link></Button>
      </section>
    );
  }
  const naFila = !!a.pedido_parceria && ["fila", "contatado", "reuniao_marcada"].includes(a.pedido_parceria);
  return (
    <section className={`${caixa} border-white/10 bg-card`}>
      <Info className="h-5 w-5 shrink-0 text-neutro-300" aria-hidden />
      <div className="min-w-0 text-sm">
        <p className="font-semibold">Você vê as empresas e o que cada uma oferece</p>
        <p className="mt-1 text-neutro-300">
          As condições especiais são para clientes do Grupo Tríade e para parceiros Premium e Elite.
          {naFila ? " O seu pedido para ser parceiro já está com a Wise, que fala com você pelo WhatsApp." : ""}
        </p>
      </div>
      {!naFila && <Button size="sm" variant="outline" className="sm:ml-auto" onClick={aoPedirParceria}>Quero ser parceiro</Button>}
    </section>
  );
}

function CartaoParceiro({ p, base, mapa }: { p: ParceiroComunidade; base: string; mapa?: Map<string, InfoCategoria> }) {
  const anos = p.ano_fundacao ? Math.max(0, new Date().getFullYear() - p.ano_fundacao) : null;
  return (
    <li className="flex min-w-0">
      <Link to={`${base}/${p.parceiro_id}`}
        className="pressionavel group flex w-full min-w-0 flex-row items-center gap-3 overflow-hidden rounded-[18px] border border-white/10 bg-card p-4 transition-colors hover:border-menta-500/40 md:flex-col md:items-stretch md:gap-0 md:p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <CapaEmpresa caminho={p.banner_caminho} area={p.categoria ? infoCategoria(mapa, p.categoria).area : null} className="hidden h-24 shrink-0 md:block" />
        {/* No celular a empresa é uma linha: logo, nome e o que faz. O cartão completo fica do tablet para cima */}
        <AvatarEmpresa nome={p.nome} caminho={p.logo_caminho} tamanho="md" className="md:hidden" />
        <div className="flex min-w-0 flex-1 flex-col md:px-5 md:pb-5">
          <div className="-mt-7 hidden items-end justify-between gap-3 md:flex">
            <AvatarEmpresa nome={p.nome} caminho={p.logo_caminho} tamanho="lg" className="relative shadow-sm ring-[3px] ring-card" />
            <SeloNivelComunidade nivel={p.nivel} tipo={p.tipo} />
          </div>
          {p.categoria && <p className="order-2 mt-0.5 text-[0.8125rem] text-muted-foreground md:order-none md:mt-4">{infoCategoria(mapa, p.categoria).curto}</p>}
          <h3 className="break-words text-base md:mt-1 md:text-[1.1875rem] font-semibold leading-snug tracking-[-0.014em]">{p.nome}</h3>
          {p.chamada && p.chamada !== p.categoria && <p className="mt-0.5 hidden text-sm text-muted-foreground md:line-clamp-2">{p.chamada}</p>}
          {(p.cliente_grupo || p.ofertas > 0 || p.propria) && (
            <div className="order-3 mt-2 flex flex-wrap gap-1.5 md:order-none">
              {p.propria && <Pilula tom="info">Sua empresa</Pilula>}
              {p.cliente_grupo && <Pilula tom="alerta">Cliente do Grupo Tríade</Pilula>}
              {p.ofertas > 0 && <Pilula tom="menta">Ofertas especiais</Pilula>}
            </div>
          )}
          {p.o_que_faz && <p className="mt-3 hidden text-sm text-muted-foreground md:line-clamp-3">{p.o_que_faz}</p>}
          <dl className="mt-auto hidden gap-1 pt-4 text-xs md:grid">
            {anos !== null && <div className="flex gap-2"><dt className="font-semibold uppercase tracking-[0.06em] text-muted-foreground">Mercado</dt><dd>{anos === 0 ? "Desde este ano" : `${anos} ${anos === 1 ? "ano" : "anos"}`}</dd></div>}
            {p.clientes_ativos ? <div className="flex gap-2"><dt className="font-semibold uppercase tracking-[0.06em] text-muted-foreground">Clientes</dt><dd>{p.clientes_ativos.toLocaleString("pt-BR")} ativos</dd></div> : null}
            {(p.cidade || p.uf) && <div className="flex gap-2"><dt className="font-semibold uppercase tracking-[0.06em] text-muted-foreground">Base</dt><dd>{[p.cidade, p.uf].filter(Boolean).join(", ")}</dd></div>}
          </dl>
          <span className="mt-4 hidden items-center gap-1 self-end text-sm font-semibold text-menta-400 md:inline-flex">{p.propria ? "Ver como as outras empresas veem" : "Ver parceiro"}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></span>
        </div>
      </Link>
    </li>
  );
}

// Contagens facetadas (30/11/2026): cada número conta as empresas que aparecem se você clicar ali, respeitando os outros filtros já
// ligados. Antes cada número contava a base inteira e o resultado parecia não bater ("Parceiros 29" e só 2 na tela).
type Faceta = "tipo" | "nivel" | "categoria" | "selo";
// Categorias em dois níveis (06/12/2026): primeiro as áreas, curtas e poucas; ao escolher uma área, as categorias dela aparecem
// logo abaixo, com o nome curto. Os números seguem a mesma regra das outras facetas.
function Filtros({ contar, tipo, setTipo, nivel, setNivel, area, categoria, setArea, setCategoria, selo, setSelo, mapa }: {
  contar: (ignorar: Faceta) => ParceiroComunidade[]; tipo: string; setTipo: (v: string) => void; nivel: string; setNivel: (v: string) => void;
  area: string; categoria: string; setArea: (v: string) => void; setCategoria: (v: string) => void; selo: string; setSelo: (v: string) => void;
  mapa?: Map<string, InfoCategoria>;
}) {
  const semCategoria = contar("categoria");
  const areaAberta = area || (categoria ? infoCategoria(mapa, categoria).area : "");
  const { porArea, subcategorias } = useMemo(() => {
    const areas = new Map<string, number>();
    const subs = new Map<string, number>();
    for (const p of semCategoria) {
      for (const a of new Set(p.categorias.map((c) => infoCategoria(mapa, c).area))) areas.set(a, (areas.get(a) ?? 0) + 1);
      for (const c of new Set(p.categorias)) if (infoCategoria(mapa, c).area === areaAberta) subs.set(c, (subs.get(c) ?? 0) + 1);
    }
    const lista = [...subs.entries()].sort((a, b) => infoCategoria(mapa, a[0]).curto.localeCompare(infoCategoria(mapa, b[0]).curto, "pt-BR"));
    return { porArea: areas, subcategorias: lista };
  }, [semCategoria, mapa, areaAberta]);
  const areas = AREAS_CATEGORIA.filter((a) => (porArea.get(a.id) ?? 0) > 0 || a.id === areaAberta);
  const semTipo = contar("tipo");
  const semNivel = contar("nivel");
  const semSelo = contar("selo");
  const porNivel = (id: string) => semNivel.filter((p) => p.nivel === id).length;
  const porTipo = (id: string) => semTipo.filter((p) => p.tipo === id).length;
  const opcao = (ativo: boolean, rotulo: string, n: number | null, aoClicar: () => void) => (
    <button type="button" onClick={aoClicar} aria-pressed={ativo}
      className={cn("pressionavel flex min-h-9 [@media(pointer:coarse)]:min-h-11 w-full items-center justify-between gap-2 rounded-[10px] px-3 text-left text-sm hover:bg-white/5",
        ativo ? "bg-menta-500/10 font-semibold text-foreground" : "text-muted-foreground")}>
      <span className="min-w-0 break-words">{rotulo}</span>
      {n !== null && <span className="shrink-0 tabular-nums text-xs">{n}</span>}
    </button>
  );
  const tipos = TIPOS_COMUNIDADE.filter((t) => porTipo(t.id) > 0 || tipo === t.id);
  const niveis = NIVEIS_COMUNIDADE.filter((n) => porNivel(n.id) > 0 || nivel === n.id);
  const ofertas = semSelo.filter((p) => p.ofertas > 0).length;
  const clientes = semSelo.filter((p) => p.cliente_grupo).length;
  return (
    <div className="space-y-5">
      <section aria-labelledby="f-tipo" className="rounded-[14px] border border-white/10 bg-card p-3">
        <h2 id="f-tipo" className="px-1 pb-2 text-sm font-semibold">Tipo de empresa</h2>
        {opcao(!tipo, "Todos os tipos", semTipo.length, () => setTipo(""))}
        {tipos.map((t) => <div key={t.id}>{opcao(tipo === t.id, t.rotulo, porTipo(t.id), () => setTipo(tipo === t.id ? "" : t.id))}</div>)}
      </section>
      {niveis.length > 0 && <section aria-labelledby="f-nivel" className="rounded-[14px] border border-white/10 bg-card p-3">
        <h2 id="f-nivel" className="px-1 pb-2 text-sm font-semibold">Nível do parceiro com contrato</h2>
        {niveis.map((n) => <div key={n.id}>{opcao(nivel === n.id, n.rotulo, porNivel(n.id), () => setNivel(nivel === n.id ? "" : n.id))}</div>)}
      </section>}
      <section aria-labelledby="f-cat" className="rounded-[14px] border border-white/10 bg-card p-3">
        <h2 id="f-cat" className="px-1 pb-2 text-sm font-semibold">Área</h2>
        {opcao(!areaAberta, "Todas as áreas", semCategoria.length, () => setArea(""))}
        {areas.map((a) => (
          <div key={a.id}>
            {opcao(areaAberta === a.id && !categoria, a.rotulo, porArea.get(a.id) ?? 0, () => setArea(areaAberta === a.id && !categoria ? "" : a.id))}
            {areaAberta === a.id && subcategorias.length > 1 && (
              <div role="group" aria-label={`Categorias de ${a.rotulo}`} className="mb-1 ml-3 border-l border-white/10 pl-2">
                {subcategorias.map(([c, n]) => <div key={c}>{opcao(categoria === c, infoCategoria(mapa, c).curto, n, () => setCategoria(categoria === c ? "" : c))}</div>)}
              </div>
            )}
          </div>
        ))}
      </section>
      {(ofertas > 0 || clientes > 0 || selo) && <section aria-labelledby="f-selo" className="rounded-[14px] border border-white/10 bg-card p-3">
        <h2 id="f-selo" className="px-1 pb-2 text-sm font-semibold">Selos</h2>
        {(ofertas > 0 || selo === "condicoes") && opcao(selo === "condicoes", "Ofertas especiais", ofertas, () => setSelo(selo === "condicoes" ? "" : "condicoes"))}
        {(clientes > 0 || selo === "cliente") && opcao(selo === "cliente", "Cliente do Grupo Tríade", clientes, () => setSelo(selo === "cliente" ? "" : "cliente"))}
      </section>}
    </div>
  );
}

// `interno`: a mesma vitrine para o time da Wise (/app/comunidade), com as ações do time no cabeçalho
export default function Catalogo({ interno = false, acoes }: { interno?: boolean; acoes?: ReactNode }) {
  const acesso = useAcessoHub();
  const lista = useComunidadeParceiros(interno || !!acesso.data);
  const base = interno ? "/app/comunidade" : "/parceiro/catalogo";
  const [params, setParams] = useSearchParams();
  const [parceria, setParceria] = useState(false);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  // No computador, os filtros recolhem para sobrar só a lista. A escolha fica guardada no aparelho.
  const [mostraFiltros, setMostraFiltros] = useState(() => lerGuardado() !== "0");
  const alternarFiltros = () => setMostraFiltros((v) => { guardar(v ? "0" : "1"); return !v; });
  const [quantas, setQuantas] = useState(12);
  const busca = params.get("busca") ?? "";
  const categoria = params.get("categoria") ?? "";
  const area = params.get("area") ?? "";
  const mapa = useMapaCategorias().data;
  const dor = params.get("dor") ?? "";
  const nivel = params.get("nivel") ?? "";
  const tipo = params.get("tipo") ?? "";
  const selo = params.get("selo") ?? "";
  const mudar = (k: string, v: string) => setParams((atual) => {
    const n = new URLSearchParams(atual);
    if (v) n.set(k, v); else n.delete(k);
    if (k === "dor" && v) { n.delete("categoria"); n.delete("area"); }
    if ((k === "categoria" || k === "area") && v) n.delete("dor");
    if (k === "area") n.delete("categoria");
    return n;
  }, { replace: true });

  const parceiros = useMemo(() => lista.data ?? [], [lista.data]);
  const termo = semAcento(busca.trim());
  const categoriasDor = DORES.find((d) => d.id === dor)?.categorias ?? null;
  const combina = (p: ParceiroComunidade, ignorar?: Faceta) =>
    (ignorar === "categoria" || ((!area || p.categorias.some((c) => infoCategoria(mapa, c).area === area))
      && (!categoria || p.categorias.includes(categoria))))
    && (!categoriasDor || p.categorias.some((c) => categoriasDor.includes(c)))
    && (ignorar === "tipo" || !tipo || p.tipo === tipo)
    && (ignorar === "nivel" || !nivel || p.nivel === nivel)
    && (ignorar === "selo" || !selo || (selo === "condicoes" ? p.ofertas > 0 : p.cliente_grupo))
    && (!termo || semAcento(`${p.nome} ${p.chamada ?? ""} ${p.o_que_faz ?? ""} ${p.para_quem ?? ""} ${p.categorias.join(" ")} ${p.categorias.map((c) => infoCategoria(mapa, c).curto).join(" ")} ${p.busca ?? ""}`).includes(termo));
  // A própria empresa vem primeiro: é por aqui que ela se vê como as outras a veem
  const visiveis = parceiros.filter((p) => combina(p)).sort((a, b) => Number(b.propria) - Number(a.propria));
  const contar = (ignorar: Faceta) => parceiros.filter((p) => combina(p, ignorar));
  // Filtros ligados, em linguagem simples, cada um com o seu botão de tirar
  const ativos: { k: string; rotulo: string }[] = [
    busca && { k: "busca", rotulo: `Busca: ${busca}` },
    dor && { k: "dor", rotulo: DORES.find((d) => d.id === dor)?.rotulo ?? dor },
    tipo && { k: "tipo", rotulo: TIPOS_COMUNIDADE.find((t) => t.id === tipo)?.rotulo ?? tipo },
    nivel && { k: "nivel", rotulo: NIVEIS_COMUNIDADE.find((n) => n.id === nivel)?.rotulo ?? nivel },
    area && !categoria && { k: "area", rotulo: rotuloArea(area) },
    categoria && { k: "categoria", rotulo: infoCategoria(mapa, categoria).curto },
    selo && { k: "selo", rotulo: selo === "condicoes" ? "Ofertas especiais" : "Cliente do Grupo Tríade" },
  ].filter(Boolean) as { k: string; rotulo: string }[];

  const cab = <Cabecalho titulo="Comunidade" descricao={interno ? "Que empresas da comunidade você pode apresentar a um cliente, e o que cada uma faz?" : PERGUNTA} acoes={acoes} />;
  if (!interno && acesso.isLoading) return <div>{cab}<EsqueletoCatalogo /></div>;
  if (!interno && acesso.error) return <div>{cab}<ErroCarga erro={acesso.error} aoTentar={() => acesso.refetch()} /></div>;
  if (!interno && !acesso.data?.empresa) {
    return <div>{cab}<Vazio titulo="Sem empresa vinculada">O seu usuário não está ligado a uma empresa da comunidade. Fale com a Wise para revisar o acesso.</Vazio></div>;
  }

  const filtros = <Filtros contar={contar} tipo={tipo} setTipo={(v) => mudar("tipo", v)} nivel={nivel} setNivel={(v) => mudar("nivel", v)} area={area} categoria={categoria}
    setArea={(v) => mudar("area", v)} setCategoria={(v) => { mudar("categoria", v); if (v) setFiltrosAbertos(false); }} selo={selo} setSelo={(v) => mudar("selo", v)} mapa={mapa} />;

  const dores = (nasFolhas: boolean) => (
    <>
      <p className="mb-2 text-sm font-semibold">Comece pela sua dor</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Comece pela sua dor">
        {DORES.map((d) => (
          <button key={d.id} type="button" aria-pressed={dor === d.id} onClick={() => { mudar("dor", dor === d.id ? "" : d.id); if (nasFolhas) setFiltrosAbertos(false); }}
            className={cn("pressionavel min-h-9 [@media(pointer:coarse)]:min-h-11 rounded-full border px-4 text-sm", dor === d.id ? "border-menta-500 bg-menta-500/10 font-semibold text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
            {d.rotulo}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <div>
      {cab}
      {!interno && <AvisoAcesso aoPedirParceria={() => setParceria(true)} />}

      <section aria-label="Busca" className="mb-6 rounded-[22px] border border-border bg-card p-3 sm:p-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" value={busca} onChange={(e) => mudar("busca", e.target.value)} placeholder="Busque soluções ou empresas"
              aria-label="Buscar na comunidade" className="h-12 rounded-full pl-12 text-base" />
          </div>
          <Button variant="outline" className="hidden h-12 shrink-0 rounded-full px-5 lg:inline-flex" onClick={alternarFiltros} aria-expanded={mostraFiltros} aria-controls="filtros-comunidade">
            <SlidersHorizontal aria-hidden />{mostraFiltros ? "Recolher filtros" : "Mostrar filtros"}
          </Button>
          <Sheet open={filtrosAbertos} onOpenChange={setFiltrosAbertos}>
            <SheetTrigger asChild><Button variant="outline" size="icon" className="size-12 shrink-0 rounded-full lg:hidden" aria-label="Filtros"><SlidersHorizontal className="size-5" aria-hidden /></Button></SheetTrigger>
            <SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto p-4">
              <SheetTitle className="mb-4">Filtros</SheetTitle>
              <div className="mb-5">{dores(true)}</div>
              {filtros}
            </SheetContent>
          </Sheet>
        </div>
        {mostraFiltros && <div className="mt-4 hidden px-1 lg:block">{dores(false)}</div>}
      </section>

      <div className={cn("grid gap-6", mostraFiltros && "lg:grid-cols-[260px_minmax(0,1fr)]")}>
        <aside id="filtros-comunidade" className={cn("hidden", mostraFiltros && "lg:block")} aria-label="Filtros">{filtros}</aside>
        <div className="min-w-0">
          <h2 className="sr-only">Empresas</h2>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            {lista.isSuccess && (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                <span className="tabular-nums">{visiveis.length}</span> de <span className="tabular-nums">{parceiros.length}</span> {parceiros.length === 1 ? "empresa" : "empresas"}
              </p>
            )}
            {ativos.map((f) => (
              <button key={f.k} type="button" onClick={() => mudar(f.k, "")} aria-label={`Tirar o filtro ${f.rotulo}`}
                className="pressionavel inline-flex min-h-8 [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 rounded-full border border-menta-500/40 bg-menta-500/10 px-3 text-sm">
                {f.rotulo}<X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ))}
            {ativos.length > 1 && <Button variant="ghost" size="sm" onClick={() => setParams({}, { replace: true })}>Limpar tudo</Button>}
          </div>

          {lista.isLoading && <EsqueletoCatalogo />}
          {lista.error && <ErroCarga erro={lista.error} aoTentar={() => lista.refetch()} />}
          {lista.isSuccess && visiveis.length === 0 && (
            <Vazio titulo={parceiros.length ? "Nenhuma empresa com esta busca" : "A comunidade está começando"}>
              {parceiros.length ? (
                <span className="flex flex-col items-center gap-3">Mude a busca ou os filtros.
                  <Button size="sm" variant="outline" onClick={() => setParams({}, { replace: true })}>Limpar filtros</Button></span>
              ) : "Os parceiros aparecem aqui depois do contrato com a Wise. Volte em breve."}
            </Vazio>
          )}
          {lista.isSuccess && visiveis.length > 0 && (
            <>
              <ul className={cn("grid gap-2.5 md:grid-cols-2 md:gap-4", mostraFiltros ? "2xl:grid-cols-3" : "lg:grid-cols-3")}>{visiveis.slice(0, quantas).map((p) => <CartaoParceiro key={p.parceiro_id} p={p} base={base} mapa={mapa} />)}</ul>
              {visiveis.length > quantas && <Button variant="outline" size="lg" className="mx-auto mt-6 flex" onClick={() => setQuantas((n) => n + 12)}>Mostrar mais</Button>}
            </>
          )}
        </div>
      </div>

      <DialogoParceria aberto={parceria} fechar={() => setParceria(false)} />
    </div>
  );
}
