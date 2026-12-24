import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Eye, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Etiquetas } from "@/components/catalogo/Etiquetas";
import { NOVO, ordemDasPartes, PaginaEmpresa, type Edicao } from "@/components/catalogo/PaginaEmpresa";
import { SuperficieMarca } from "@/components/catalogo/SuperficieMarca";
import {
  useApagarOferta, useMinhaPagina, useOfertas, useSalvarOferta, useSalvarPagina, type ConteudoPagina, type ListasPagina, type Oferta, type Parte, type PerfilComunidade,
} from "@/components/catalogo/dados";
import { enviarArquivoEmpresa, enviarImagemEmpresa } from "@/lib/enviarImagem";
import { semTravessao } from "@/lib/formato";

// Página na Comunidade (27/12/2026): a empresa edita em cima da própria página. Cada texto salva quando a pessoa sai dele e as imagens
// salvam ao escolher. O desenho é o mesmo para todas; a empresa escolhe as partes, a ordem, os títulos e o que entra em cada uma.

const PEDIDAS: [string, (p: PerfilComunidade) => boolean][] = [
  ["chamada", (p) => !!p.chamada], ["o que a empresa faz", (p) => !!p.o_que_faz], ["para quem é", (p) => !!p.para_quem],
  ["soluções", (p) => p.solucoes.some((s) => s.titulo)], ["benefícios", (p) => p.beneficios.some((b) => b.titulo)],
];

const LISTAS = Object.keys(NOVO) as (keyof ListasPagina)[];

export default function MinhaPagina() {
  const { perfil } = useAuth();
  const pid = perfil?.parceiro_id ?? null;
  const q = useMinhaPagina(pid);
  const titulo = <Cabecalho titulo="Página na Comunidade" descricao="Como as outras empresas veem a sua?" />;
  if (!pid) return <div>{titulo}<Vazio titulo="Sem empresa vinculada">Este acesso não está ligado a uma empresa.</Vazio></div>;
  if (q.isLoading) return <div>{titulo}<Carregando /></div>;
  if (q.error) return <div>{titulo}<ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>;
  if (!q.data) return <div>{titulo}<Vazio titulo="A sua página ainda não está na Comunidade">Ela aparece assim que a Wise liberar o seu acesso.</Vazio></div>;
  return <Editor key={pid} pid={pid} inicial={q.data} />;
}

function Editor({ pid, inicial }: { pid: string; inicial: PerfilComunidade }) {
  const qc = useQueryClient();
  const [p, setP] = useState(inicial);
  const [vendo, setVendo] = useState(false);
  const salvar = useSalvarPagina();
  const salvarOferta = useSalvarOferta();
  const ofertasQ = useOfertas({ parceiroId: pid });
  const ofertas = ofertasQ.data ?? [];
  const noAr = ofertas.filter((o) => o.estado === "publicada");
  const falta = PEDIDAS.filter(([, ok]) => !ok(p)).map(([n]) => n);

  function mudar(parte: Partial<ConteudoPagina>) {
    const antes = p;
    setP((x) => ({ ...x, ...parte, secoes: { ...x.secoes, ...parte.secoes }, titulos: { ...x.titulos, ...parte.titulos } }));
    salvar.mutate(parte, { onError: () => setP(antes) });
  }
  // A lista em que se escreve cada parte
  const listaDe = (k: Parte) => (k === "numeros" ? "indicadores" : k in NOVO ? (k as keyof ListasPagina) : null);
  // Troca com a parte vizinha que está aparecendo, pulando as escondidas
  function mover(k: Parte, para: -1 | 1) {
    const ordem = ordemDasPartes(p.ordem);
    const aparecem = [...document.querySelectorAll<HTMLElement>("article > section[id]")].map((s) => s.id as Parte);
    const vizinha = aparecem[aparecem.indexOf(k) + para];
    if (!vizinha) return;
    const nova = ordem.filter((x) => x !== k);
    nova.splice(nova.indexOf(vizinha) + (para > 0 ? 1 : 0), 0, k);
    mudar({ ordem: nova });
    requestAnimationFrame(() => document.getElementById(k)?.scrollIntoView({ block: "start" }));
  }
  async function trocar(funcao: "definir_logo_parceiro" | "definir_banner_parceiro", campo: "logo_caminho" | "banner_caminho", f: File) {
    const caminho = await enviarImagemEmpresa(pid, f, campo === "logo_caminho" ? "logo" : "banner", campo === "logo_caminho" ? 600 : 1800);
    const { error } = await supabase.rpc(funcao as any, { p_parceiro: pid, p_caminho: caminho });
    if (error) throw error;
    setP((x) => ({ ...x, [campo]: caminho }));
    qc.invalidateQueries({ queryKey: ["portal-parceiro"] });
    qc.invalidateQueries({ queryKey: ["comunidade"], refetchType: "none" });
    toast.success(campo === "logo_caminho" ? "Logo atualizado." : "Capa atualizada.");
  }

  const edicao: Edicao = {
    salvar: mudar,
    envios: { imagem: (f) => enviarImagemEmpresa(pid, f, "pagina"), arquivo: (f) => enviarArquivoEmpresa(pid, f) },
    mover,
    etiquetas: <Etiquetas atuais={p.categorias} aoSalvar={(etiquetas) => {
      const antes = p.categorias;
      setP((x) => ({ ...x, categorias: etiquetas }));
      salvar.mutate({ etiquetas }, { onError: () => setP((x) => ({ ...x, categorias: antes })) });
    }} />,
    trocarLogo: (f) => trocar("definir_logo_parceiro", "logo_caminho", f),
    trocarCapa: (f) => trocar("definir_banner_parceiro", "banner_caminho", f),
    ligar: (parte, ligada) => {
      mudar({ secoes: { [parte]: ligada } });
      const lista = listaDe(parte);
      if (ligada && lista) setP((x) => (x[lista].length ? x : { ...x, [lista]: [NOVO[lista]] }));
      if (ligada) requestAnimationFrame(() => document.getElementById(parte)?.scrollIntoView({ block: "start" }));
      // Desligar a oferta tira a condição do ar também na lista da Comunidade; ligar traz de volta
      if (parte === "oferta") for (const o of ofertas) if (o.estado === (ligada ? "pausada" : "publicada")) salvarOferta.mutate({ id: o.id, dados: { estado: ligada ? "publicada" : "pausada" } });
    },
    temOferta: noAr.length > 0,
    oferta: ofertasQ.isLoading ? <Carregando /> : ofertasQ.error ? <ErroCarga erro={ofertasQ.error} aoTentar={() => ofertasQ.refetch()} />
      : <div className="space-y-5">{(ofertas.length ? ofertas : [null]).map((o) => <EditorOferta key={o?.id ?? "nova"} o={o} p={p} />)}</div>,
  };
  // Quem visita não vê item em branco nem a oferta que ainda não foi publicada
  const cheios = Object.fromEntries(LISTAS.map((k) => [k, (p[k] as Record<string, unknown>[]).filter((x) => Object.values(x).some(Boolean))])) as Pick<PerfilComunidade, (typeof LISTAS)[number]>;
  const comoVeem: PerfilComunidade = { ...p, ...cheios, ofertas: noAr.filter((o) => !o.validade || o.validade >= new Date().toISOString().slice(0, 10)).map((o) => ({ ...o, oferta_id: o.id })), condicoes_liberadas: true };

  return (
    <div>
      <Cabecalho titulo="Página na Comunidade" descricao={vendo ? "É assim que as outras empresas veem a sua." : "Como as outras empresas veem a sua? Toque em um texto ou em uma imagem para trocar."} />
      <div className="sticky top-[calc(var(--topo-app,0px)+0.75rem)] z-30 mb-5 flex w-fit max-w-full items-center gap-3 rounded-full border border-border bg-popover/95 py-1.5 pl-1.5 pr-5 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-popover/80">
        <Button size="sm" variant={vendo ? "default" : "outline"} className="h-10 rounded-full pointer-coarse:h-11" onClick={() => { setVendo((v) => !v); }}>{vendo ? <Pencil aria-hidden /> : <Eye aria-hidden />}{vendo ? "Editar" : "Ver como visitante"}</Button>
        <p role="status" className="min-w-0 truncate text-sm text-muted-foreground">
          {salvar.isPending || salvarOferta.isPending ? <span className="flex items-center gap-1.5"><Loader2 className="size-4 animate-spin" aria-hidden />Salvando</span>
            : falta.length ? `Falta: ${falta.join(", ")}` : <span className="flex items-center gap-1.5"><Check className="size-4 text-menta-400" aria-hidden />Tudo salvo</span>}
        </p>
      </div>
      <PaginaEmpresa p={vendo ? comoVeem : p} modo="propria" edicao={vendo ? undefined : edicao} />
    </div>
  );
}

const dinheiro = (v: number | null | undefined) => (v == null ? "" : v.toLocaleString("pt-BR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }));
const valor = (t: string) => { const l = t.replace(/[^\d,.]/g, ""); if (!l) return null; const n = Number(l.includes(",") ? l.replace(/\./g, "").replace(",", ".") : l.replace(/\.(?=\d{3}(\D|$))/g, "")); return Number.isFinite(n) ? n : null; };

// A oferta é uma condição combinada com quem pede: por isso ela só vai ao ar quando a empresa toca em publicar, e não a cada letra.
function EditorOferta({ o, p }: { o: Oferta | null; p: PerfilComunidade }) {
  const salvar = useSalvarOferta();
  const apagar = useApagarOferta();
  const de = () => ({ titulo: o?.titulo ?? "", descricao: o?.descricao ?? "", condicao: o?.condicao ?? "", preco_de: dinheiro(o?.preco_de), preco_por: dinheiro(o?.preco_por), validade: o?.validade ?? "" });
  const [f, setF] = useState(de);
  const [tentou, setTentou] = useState(false);
  useEffect(() => { setF(de()); setTentou(false); }, [o?.id, o?.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps
  const mudou = JSON.stringify(f) !== JSON.stringify(de()) || (o && o.estado !== "publicada");
  const [pDe, pPor] = [valor(f.preco_de), valor(f.preco_por)];
  const erro = f.titulo.trim().length < 3 ? "Dê um nome à oferta." : f.descricao.trim().length < 10 ? "Explique a oferta em uma frase." : f.condicao.trim().length < 3 ? "Diga a condição de quem é da Comunidade."
    : pDe != null && pPor == null ? "Informe o preço com a oferta." : pDe != null && pPor != null && pPor >= pDe ? "O preço da oferta precisa ser menor que o normal." : null;
  const campo = (k: keyof typeof f, rotulo: string, extra: Record<string, unknown> = {}) => (
    <div className="min-w-0">
      <Label htmlFor={`of-${o?.id ?? "nova"}-${k}`} className="mb-1.5 block">{rotulo}</Label>
      <Input id={`of-${o?.id ?? "nova"}-${k}`} value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} className="h-11" {...extra} />
    </div>
  );
  function publicar() {
    setTentou(true);
    if (erro) return;
    const t = (v: string) => semTravessao(v.trim());
    salvar.mutate({ id: o?.id, dados: { parceiro_id: p.parceiro_id, titulo: t(f.titulo), descricao: t(f.descricao), condicao: t(f.condicao), preco_de: pDe, preco_por: pPor, validade: f.validade || null, estado: "publicada" } },
      { onSuccess: () => toast.success("Oferta no ar.") });
  }
  return (
    <SuperficieMarca nome={p.nome} cores={p} className="p-5 sm:p-8">
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
        <div className="space-y-4">
          {campo("titulo", "O que é", { maxLength: 80, placeholder: "Implantação do sistema" })}
          <div>
            <Label htmlFor={`of-${o?.id ?? "nova"}-d`} className="mb-1.5 block">O que está incluído</Label>
            <Textarea id={`of-${o?.id ?? "nova"}-d`} rows={3} maxLength={300} value={f.descricao} onChange={(e) => setF((x) => ({ ...x, descricao: e.target.value }))} placeholder="Em uma ou duas frases" />
          </div>
        </div>
        <div className="space-y-4">
          {campo("condicao", "Condição para a Comunidade", { maxLength: 120, placeholder: "20% de desconto nos 6 primeiros meses" })}
          <div className="grid grid-cols-2 gap-3">
            {campo("preco_de", "Preço de (R$)", { inputMode: "decimal", placeholder: "Opcional" })}
            {campo("preco_por", "Preço por (R$)", { inputMode: "decimal", placeholder: "Opcional" })}
          </div>
          {campo("validade", "Válida até", { type: "date" })}
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button disabled={!mudou || salvar.isPending} onClick={publicar}>{salvar.isPending && <Loader2 className="animate-spin" aria-hidden />}{mudou ? (o?.estado === "publicada" ? "Salvar a oferta" : "Publicar a oferta") : "No ar"}</Button>
        {o && <Button variant="ghost" disabled={apagar.isPending} onClick={() => apagar.mutate(o.id)}><Trash2 aria-hidden /> Apagar</Button>}
        {tentou && erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        {o?.estado === "recusada" && o.motivo_recusa && <p className="text-sm text-destructive">A Wise tirou do ar: {o.motivo_recusa}</p>}
      </div>
    </SuperficieMarca>
  );
}
