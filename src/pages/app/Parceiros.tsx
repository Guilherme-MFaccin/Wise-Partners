import { Navigate, Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Megaphone } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { SeloNivelParceiro } from "@/components/comum/Selos";
import { copiarTexto } from "@/components/kit/TextoPronto";
import { invalidarParceiro, nomePerfil, normalizar, perfisInternos, usePerfis } from "@/components/parceiros/dados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toastErro } from "@/lib/erros";
import { haQuanto, hojeISO } from "@/lib/formato";
import { FALTAS, TIPOS_LISTA, TIPO_NO_SINGULAR, faltasDe, listaEmTexto, tipoNaLista, type EmpresaLista, type Falta, type TipoLista } from "@/lib/listaEmpresas";
import { cn } from "@/lib/utils";

// Pergunta da tela: o que falta arrumar em cada empresa da Comunidade, e quem cuida dela?
// Lista (01/2027): a outra forma de ver a Vitrine. Aqui a Gestão define o responsável sem abrir a ficha e copia a lista para o Claude ou uma planilha.
const NINGUEM = "ninguem", TODOS = "todos";

function useEmpresas() {
  return useQuery({
    queryKey: ["parceiros", "lista-comunidade"],
    queryFn: async () => {
      const [e, p] = await Promise.all([
        supabase.from("parceiros").select("id, nome_fantasia, cidade, uf, tipo_parceria, cliente_grupo, nivel, select_desde, data_assinatura, etapa, responsavel_id, ultimo_contato, logo_caminho, parceiro_origem_id" as "*")
          .eq("demonstracao" as "id", false as never).order("nome_fantasia"),
        supabase.from("paginas_comunidade" as "parceiros").select("parceiro_id" as "id"),
      ]);
      if (e.error) throw e.error;
      if (p.error) throw p.error;
      const comPagina = new Set((p.data as unknown as { parceiro_id: string }[]).map((x) => x.parceiro_id));
      // Quem está em consultoria por indicação de um parceiro fica em Clientes, Consultoria
      return (e.data as unknown as (EmpresaLista & { parceiro_origem_id: string | null })[])
        .filter((x) => !(x.tipo_parceria === "cliente" && x.parceiro_origem_id)).map((x) => ({ ...x, pagina: comPagina.has(x.id) }));
    },
  });
}

export default function Lista() {
  const { isParcerias, perfil } = useAuth();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const q = useEmpresas();
  const perfis = usePerfis();
  const time = perfisInternos(perfis.data ?? []);
  const cuidar = useMutation({
    mutationFn: async ({ id, quem }: { id: string; quem: string | null }) => {
      const { error } = await supabase.from("parceiros").update({ responsavel_id: quem }).eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => { toast.success("Responsável definido."); invalidarParceiro(qc, id); },
    onError: (e) => toastErro(e),
  });
  // Links antigos: ?vista=funil leva ao quadro Novos parceiros, em Funis, ?vista=categorias à vitrine
  if (params.get("vista") === "funil") return <Navigate to="/app/candidatos/funil" replace />;
  if (params.get("vista") === "categorias") return <Navigate to="/app/comunidade" replace />;

  const mudar = (chave: string, v: string | null) => { const p = new URLSearchParams(params); if (v) p.set(chave, v); else p.delete(chave); setParams(p, { replace: true }); };
  const hoje = hojeISO();
  const todas = (q.data ?? []).map((e) => ({ ...e, tipo: tipoNaLista(e), faltas: faltasDe(e, hoje) }));
  const falta = params.get("falta") as Falta | null, tipo = params.get("tipo") as TipoLista | null;
  const quem = params.get("quem") ?? (params.get("meus") === "1" ? perfil?.id ?? null : null);
  const busca = params.get("busca") ?? "", termo = normalizar(busca);
  const doRecorte = todas.filter((e) => (!tipo || e.tipo === tipo) && (!quem || (quem === NINGUEM ? !e.responsavel_id : e.responsavel_id === quem)) && (!termo || normalizar(`${e.nome_fantasia} ${e.cidade ?? ""}`).includes(termo)));
  const vistas = doRecorte.filter((e) => !falta || e.faltas.includes(falta));
  const chip = (id: Falta | null, nome: string, n: number) => (
    <button key={nome} type="button" aria-pressed={falta === id} onClick={() => mudar("falta", id)}
      className={cn("pressionavel flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        falta === id ? "border-transparent bg-foreground text-background" : "border-border bg-card hover:bg-muted/60")}>
      {nome}<span className="tabular-nums opacity-70">{n}</span>
    </button>
  );
  async function copiar() {
    const texto = listaEmTexto([["Empresa", "Tipo", "Cidade", "Quem cuida", "Último contato", "O que falta"], ...vistas.map((e) => [
      e.nome_fantasia, TIPO_NO_SINGULAR[e.tipo], [e.cidade, e.uf].filter(Boolean).join(", "), nomePerfil(perfis.data, e.responsavel_id), e.ultimo_contato?.slice(0, 10) ?? "", e.faltas.map((f) => FALTAS[f].curto).join(", "),
    ])]);
    if (await copiarTexto(texto)) toast.success(`${vistas.length} ${vistas.length === 1 ? "empresa copiada" : "empresas copiadas"}. Cole no Claude ou em uma planilha.`);
  }

  return (
    <div>
      <Cabecalho titulo="Lista" descricao="O que falta arrumar em cada empresa da Comunidade, e quem cuida dela?"
        acoes={<>
          {isParcerias && <Button asChild variant="outline"><Link to="/app/comunicados"><Megaphone aria-hidden /> Enviar comunicado</Link></Button>}
          <Button variant="outline" onClick={() => void copiar()} disabled={!vistas.length}><Copy aria-hidden /> Copiar esta lista</Button>
        </>} />
      {q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} /> : q.isLoading ? <Carregando texto="Carregando as empresas" /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_14rem]">
            <Input type="search" value={busca} onChange={(e) => mudar("busca", e.target.value || null)} placeholder="Buscar empresa ou cidade" aria-label="Buscar empresa" className="min-h-11" />
            <Select value={tipo ?? TODOS} onValueChange={(v) => mudar("tipo", v === TODOS ? null : v)}>
              <SelectTrigger aria-label="Tipo de empresa" className="min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value={TODOS}>Todos os tipos</SelectItem>{Object.entries(TIPOS_LISTA).map(([v, n]) => <SelectItem key={v} value={v}>{n}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={quem ?? TODOS} onValueChange={(v) => { const p = new URLSearchParams(params); p.delete("meus"); if (v === TODOS) p.delete("quem"); else p.set("quem", v); setParams(p, { replace: true }); }}>
              <SelectTrigger aria-label="Quem cuida" className="min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todos os responsáveis</SelectItem><SelectItem value={NINGUEM}>Ninguém cuida</SelectItem>
                {time.map((p) => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div role="group" aria-label="O que falta" className="relative -mx-4 my-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            {chip(null, "Todas", doRecorte.length)}
            {(Object.keys(FALTAS) as Falta[]).map((f) => { const n = doRecorte.filter((e) => e.faltas.includes(f)).length; return n || falta === f ? chip(f, FALTAS[f].filtro, n) : null; })}
          </div>
          {!vistas.length ? <Vazio titulo="Nenhuma empresa aqui">{falta ? "Nada falta neste recorte." : "Mude a busca ou os filtros."}</Vazio> : (
            <ul className="sombra-cartao divide-y divide-border overflow-hidden rounded-[18px] border border-border bg-card">
              {vistas.map((e) => (
                <li key={e.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-3 md:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_13rem] md:gap-x-5">
                  <AvatarEmpresa nome={e.nome_fantasia} caminho={e.logo_caminho} className="rounded-[12px]" />
                  <div className="min-w-0">
                    <Link to={`/app/parceiros/${e.id}`} className="block break-words rounded-[6px] font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{e.nome_fantasia}</Link>
                    <p className="mt-0.5 text-sm text-muted-foreground">{[TIPO_NO_SINGULAR[e.tipo], [e.cidade, e.uf].filter(Boolean).join(", ")].filter(Boolean).join(". ")}</p>
                    {e.data_assinatura && <SeloNivelParceiro p={e} className="mt-1.5" />}
                  </div>
                  <div className="col-start-2 text-sm md:col-start-auto">
                    {e.faltas.filter((f) => f !== "contato").length > 0 && <p className="font-medium text-warning">Falta {e.faltas.filter((f) => f !== "contato").map((f) => FALTAS[f].curto).join(", ").replace(/, ([^,]*)$/, " e $1")}</p>}
                    <p className="text-muted-foreground">{e.ultimo_contato ? `Último contato ${haQuanto(e.ultimo_contato)}` : "Nenhum contato registrado"}</p>
                  </div>
                  <div className="col-start-2 md:col-start-auto">
                    {isParcerias ? (
                      <Select value={e.responsavel_id ?? NINGUEM} disabled={cuidar.isPending && cuidar.variables?.id === e.id} onValueChange={(v) => cuidar.mutate({ id: e.id, quem: v === NINGUEM ? null : v })}>
                        <SelectTrigger aria-label={`Quem cuida de ${e.nome_fantasia}`} className="min-h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NINGUEM}>Ninguém cuida</SelectItem>
                          {(perfis.data ?? []).filter((p) => time.includes(p) || p.id === e.responsavel_id).map((p) => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : <p className="text-sm text-muted-foreground">{nomePerfil(perfis.data, e.responsavel_id) || "Ninguém cuida"}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
