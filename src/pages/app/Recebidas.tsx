import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Plus, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { DetalheIndicacao } from "@/components/indicacoes/DetalheIndicacao";
import { NovaIndicacaoDialog } from "@/components/indicacoes/NovaIndicacaoDialog";
import { data as dataCurta } from "@/lib/formato";
import { ETAPAS_INDICACAO, rotulo } from "@/lib/rotulos";
import { cn } from "@/lib/utils";

// Recebidas (05/12/2026): o primeiro motivo do programa. O que os parceiros trazem para a Wise, num lugar só: quem se cadastrou
// pelo link do parceiro (segue em Diagnósticos) e as indicações do parceiro para o grupo registradas pela Wise (antes não
// apareciam em lista nenhuma). O banco junta as duas origens na visão oportunidades_recebidas.

type Recebida = {
  tipo: "link" | "indicacao"; id: string; parceiro_id: string; parceiro: string; empresa: string; contato: string | null;
  data: string; etapa: string; aderente_icp: boolean | null; detalhe: string | null; aberta: boolean; created_at: string;
};
type Filtro = "abertas" | "link" | "indicacao" | "todas";

const ETAPAS_LINK: Record<string, string> = {
  cadastrado: "Cadastrado", agenda_liberada: "Agenda enviada", reuniao_agendada: "Reunião marcada", reuniao_feita: "Reunião feita",
  diagnostico_feito: "Plano enviado", descartado: "Descartado",
};
const PODEM_REGISTRAR = ["admin", "parcerias", "consultor", "comercial"];

export default function Recebidas() {
  const { perfil } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [filtro, setFiltro] = useState<Filtro>("abertas");
  const [busca, setBusca] = useState("");
  const [nova, setNova] = useState(false);
  const detalheId = params.get("id");

  const consulta = useQuery({
    queryKey: ["oportunidades-recebidas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("oportunidades_recebidas" as any).select("*")
        .order("data", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return (data ?? []) as unknown as Recebida[];
    },
  });

  const todas = useMemo(() => consulta.data ?? [], [consulta.data]);
  const termo = busca.trim().toLowerCase();
  const lista = todas.filter((r) =>
    (filtro === "todas" || (filtro === "abertas" ? r.aberta : r.tipo === filtro))
    && (!termo || [r.empresa, r.parceiro, r.contato].some((t) => (t ?? "").toLowerCase().includes(termo))));
  const conta = (f: (r: Recebida) => boolean) => todas.filter(f).length;

  const abrir = (r: Recebida) => {
    if (r.tipo === "link") navigate(`/app/diagnosticos?id=${r.id}`);
    else setParams({ id: r.id });
  };
  const podeRegistrar = !!perfil && PODEM_REGISTRAR.includes(perfil.papel);

  return (
    <div>
      <Cabecalho
        titulo="Recebidas"
        descricao="O que os parceiros trouxeram para a Wise, e o que ainda está em aberto?"
        acoes={podeRegistrar && <Button onClick={() => setNova(true)}><Plus /> Registrar indicação</Button>}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Chips<Filtro> rotulo="Mostrar" valor={filtro} onChange={setFiltro} opcoes={[
          { id: "abertas", rotulo: "Em aberto", n: consulta.data ? conta((r) => r.aberta) : undefined },
          { id: "link", rotulo: "Pelo link", n: consulta.data ? conta((r) => r.tipo === "link") : undefined },
          { id: "indicacao", rotulo: "Indicações", n: consulta.data ? conta((r) => r.tipo === "indicacao") : undefined },
          { id: "todas", rotulo: "Todas" },
        ]} />
        <label className="relative block sm:w-72">
          <span className="sr-only">Buscar empresa, parceiro ou contato</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Empresa, parceiro ou contato" className="pl-9" />
        </label>
      </div>

      {consulta.isLoading ? <Carregando />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : !todas.length ? (
          <Vazio titulo="Nenhuma oportunidade recebida ainda">
            Quando alguém se cadastrar pelo link de um parceiro, ou quando a Wise registrar uma indicação que um parceiro fez, ela aparece aqui.
          </Vazio>
        ) : !lista.length ? (
          <Vazio titulo={termo ? `Nada com "${busca.trim()}"` : "Nada neste filtro"}>
            {filtro === "abertas" ? "Todas as oportunidades recebidas já foram concluídas ou descartadas." : "Troque o filtro para ver as outras."}
          </Vazio>
        ) : (
          <ul className={cn(CLASSE_CARD, "divide-y overflow-hidden p-0")}>
            {lista.map((r) => (
              <li key={`${r.tipo}:${r.id}`}>
                <button type="button" onClick={() => abrir(r)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate font-medium">{r.empresa}</span>
                      <Pilula tom={r.tipo === "link" ? "info" : "menta"}>{r.tipo === "link" ? "Pelo link" : "Indicação"}</Pilula>
                      {r.aderente_icp === true && <Pilula tom="menta">ICP</Pilula>}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                      {[r.contato, `de ${r.parceiro}`, dataCurta(r.data)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <Pilula tom={!r.aberta ? (r.etapa === "fechada" || r.etapa === "diagnostico_feito" ? "menta" : "neutro") : "alerta"} className="hidden sm:inline-flex">
                    {r.tipo === "link" ? ETAPAS_LINK[r.etapa] ?? r.etapa : rotulo(ETAPAS_INDICACAO, r.etapa)}
                  </Pilula>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

      <p className="mt-4 text-sm text-muted-foreground">
        Quem se cadastrou pelo link segue em <Link to="/app/diagnosticos" className="font-medium text-foreground underline underline-offset-2">Diagnósticos</Link>.
        O que a Wise indica aos parceiros fica em <Link to="/app/indicacoes" className="font-medium text-foreground underline underline-offset-2">Enviadas</Link>.
      </p>

      {podeRegistrar && (
        <NovaIndicacaoDialog aberto={nova} onOpenChange={setNova} sentidoFixo="parceiro_para_grupo" empresaInicial={perfil?.empresa_grupo_id ?? null}
          onCriada={(id) => { consulta.refetch(); setParams({ id }); }} />
      )}
      <DetalheIndicacao id={detalheId} onOpenChange={(a) => { if (!a) setParams({}, { replace: true }); }} />
    </div>
  );
}
