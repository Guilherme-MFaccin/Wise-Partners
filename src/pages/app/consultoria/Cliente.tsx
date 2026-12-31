import { useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Segmentado } from "@/components/comum/Visoes";
import { Vazio } from "@/components/comum/Estados";
import { TIPO_PROJETO, useProjeto } from "@/components/carteira/dados";
import { Cadastro, DiagnosticoDoCliente, Numeros, Plano, Resumo, Reunioes, Tarefas } from "@/components/carteira/PartesDoCliente";
import { LogoCliente, SinalDoCliente, TelaDaCarteira } from "@/components/carteira/pecas";
import { useAuth } from "@/hooks/useAuth";
import { Voltar } from "./Passo";

// Um cliente da consultoria integral (31/12/2026, migração 115). Pergunta: "Como está este cliente e o que eu faço agora?". O Resumo responde; as
// outras partes são o trabalho: o plano, as tarefas dos dois lados, as reuniões, o diagnóstico, os números e o cadastro.
const PARTES = [{ id: "resumo", rotulo: "Resumo" }, { id: "plano", rotulo: "Plano" }, { id: "tarefas", rotulo: "Tarefas" }, { id: "reunioes", rotulo: "Reuniões" }, { id: "diagnostico", rotulo: "Diagnóstico" }, { id: "numeros", rotulo: "Números" }, { id: "cadastro", rotulo: "Cadastro" }] as const;
type Parte = (typeof PARTES)[number]["id"];

export default function Cliente() {
  const { id } = useParams();
  const { perfil } = useAuth();
  const q = useProjeto(id);
  const [params, setParams] = useSearchParams();
  const p = q.data;
  const partes = PARTES.filter((x) => p?.tipo !== "crm" || x.id !== "diagnostico");
  const parte: Parte = partes.find((x) => x.id === params.get("ver"))?.id ?? "resumo";
  const faixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = faixa.current?.querySelector<HTMLElement>("[role=tablist]"), a = f?.querySelector<HTMLElement>("[aria-selected=true]");
    if (f && a) f.scrollLeft = a.offsetLeft - f.offsetLeft - (f.clientWidth - a.offsetWidth) / 2;
  }, [parte, p?.id]);
  const Tela = { resumo: Resumo, plano: Plano, tarefas: Tarefas, reunioes: Reunioes, diagnostico: DiagnosticoDoCliente, numeros: Numeros, cadastro: Cadastro }[parte];
  return (
    <div>
      <Voltar to="/app/consultoria/clientes" rotulo="Clientes" />
      <div className="flex items-start gap-4">
        {p && <LogoCliente c={p} tamanho="lg" className="mt-1" />}
        <div className="min-w-0 flex-1">
          <TelaDaCarteira titulo={p?.empresa ?? "Cliente"} consulta={q} blocos={["h-14", "h-96"]} acoes={p && <SinalDoCliente sinal={p.sinal} />}
            descricao={p ? [TIPO_PROJETO[p.tipo], p.segmento, p.cidade, p.consultor && (p.consultor.id !== perfil?.id) ? `com ${p.consultor.nome}` : null].filter(Boolean).join(", ") : undefined}>
            {null}
          </TelaDaCarteira>
        </div>
      </div>
      {q.isSuccess && !p && <Vazio titulo="Cliente não encontrado">Ele pode estar na carteira de outro consultor. Volte à lista para ver os seus.</Vazio>}
      {p && <>
        <div ref={faixa} className="-mt-16 lg:mt-0"><Segmentado<Parte> rotulo="Partes do cliente" opcoes={partes.map((x) => ({ ...x }))} valor={parte} onChange={(v) => setParams(v === "resumo" ? {} : { ver: v }, { replace: true })}
          className="mb-6 max-w-full overflow-x-auto [scrollbar-width:none] sm:inline-flex sm:[&>button]:min-w-[6.25rem] [&>button]:min-h-10 [&>button]:shrink-0" /></div>
        <div className="pb-16 lg:pb-0"><Tela p={p} /></div>
      </>}
    </div>
  );
}
