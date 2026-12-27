import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { useAuth } from "@/hooks/useAuth";
import { ContasProvider } from "@/components/hub/empresa/contas";
import { donoDe, usePlanosEmpresa, useTarefasEmpresa } from "@/components/hub/empresa/dados";
import { DetalheTarefa, ListaDonos } from "@/components/hub/empresa/DetalheTarefa";
import { SemAcesso } from "@/components/hub/empresa/Partes";
import { PainelCronograma } from "@/components/hub/projeto/Cronograma";
import { SemPlanoDoProjeto } from "@/components/hub/projeto/SemPlanoDoProjeto";

// Cronograma da empresa (01/2027). Pergunta da tela: "O que vem primeiro e o que está atrasado?"
// Tocar numa barra abre a mesma folha da tarefa que existe em Tarefas (?tarefa=).
export default function Cronograma() {
  const { perfil } = useAuth();
  return (
    <>
      <Cabecalho titulo="Cronograma" descricao="O que vem primeiro e o que está atrasado?" />
      {perfil?.parceiro_id ? <ContasProvider><Conteudo /></ContasProvider> : <SemAcesso />}
    </>
  );
}

function Conteudo() {
  const [params, setParams] = useSearchParams();
  const tarefas = useTarefasEmpresa().data;
  const plano = usePlanosEmpresa().data?.publicado;
  const id = params.get("tarefa");
  const aberta = id ? tarefas?.find((t) => t.id === id) ?? null : null;
  const definir = (v: string | null) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set("tarefa", v); else n.delete("tarefa"); return n; }, { replace: true });
  const donos = useMemo(() => [...new Set((tarefas ?? []).map(donoDe).filter(Boolean) as string[])], [tarefas]);
  return (
    <>
      <PainelCronograma aoAbrir={definir} semPlano={<SemPlanoDoProjeto />} />
      <ListaDonos donos={donos} />
      <DetalheTarefa t={aberta} aberta={!!aberta} aoFechar={() => definir(null)} donos={donos} temaMes={(m) => plano?.conteudo?.roteiro?.find((r) => r.mes === m)?.tema} />
    </>
  );
}
