import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { Partes } from "@/components/kit/Partes";
import { usePlanoDoCliente } from "@/components/app-parceiro/dados";
import { CorpoDoPlano, PARTES_PLANO, visaoDaUrl } from "@/components/hub/empresa/CorpoDoPlano";
import { mesAtual } from "@/components/hub/empresa/dados";
import { temRelatorio } from "@/components/hub/empresa/RelatorioPlano";
import { mesesDoPlano } from "@/lib/hub/plano";
import { data } from "@/lib/formato";

// O diagnóstico e o plano do cliente, vistos por quem o indicou (31/12/2026, migração 113). O acordo da consultoria diz que o parceiro
// acompanha tudo; enquanto a empresa não aceita, a tela só avisa. É leitura: quem muda o plano é a Wise.
// Pergunta da tela: "O que a Wise encontrou e o que a empresa vai fazer?"
export default function PlanoDoCliente() {
  const { id } = useParams();
  const q = usePlanoDoCliente(id);
  const [params, setParams] = useSearchParams();
  const c = q.data?.conteudo;
  const completo = !!c && temRelatorio(c);
  const ver = completo ? visaoDaUrl(params.get("ver")) : "plano";
  const cliente = q.data?.cliente ?? "o cliente";
  return (
    <div className="space-y-6">
      <Cabecalho titulo={q.data ? `Plano: ${cliente}` : "Plano do cliente"} descricao="O que a Wise encontrou e o que a empresa vai fazer?" />
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <Link to={`/parceiro/clientes/${id}`} className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-medium text-menta-400 underline-offset-4 hover:underline"><ArrowLeft className="size-4" aria-hidden />Voltar para {cliente}</Link>
        {q.data?.inicio && q.data.fim && <p className="text-[0.9375rem] text-muted-foreground">De {data(q.data.inicio)} a {data(q.data.fim)}</p>}
      </div>
      {q.isLoading ? <EsqueletoTela blocos={["h-24", "h-64", "h-64"]} rotulo="Carregando o plano" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : !q.data ? <Vazio titulo="Cliente não encontrado">Ele pode ter saído da sua lista.</Vazio>
        : q.data.situacao === "sem_acordo" ? <Vazio titulo={`Falta o aceite da ${cliente}`}>A empresa aceita o acordo da consultoria no próximo acesso ao portal. Depois disso, o diagnóstico e o plano aparecem aqui.</Vazio>
        : !c ? <Vazio titulo="O plano ainda não saiu">Ele aparece aqui assim que a Wise publicar, depois da reunião de diagnóstico.</Vazio>
        : (
          <>
            {completo && <Partes opcoes={PARTES_PLANO} valor={ver} rotulo="Partes do plano"
              onChange={(v) => setParams((p) => { const n = new URLSearchParams(p); if (v === "plano") n.delete("ver"); else n.set("ver", v); return n; }, { replace: true })} />}
            <CorpoDoPlano c={c} ver={ver} atual={mesAtual(q.data.inicio ?? null, undefined, mesesDoPlano(c))} />
          </>
        )}
    </div>
  );
}
