import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { AdicionarBaseAtiva, PropostasBaseAtiva } from "@/components/base-ativa/Propostas";
import { supabase } from "@/integrations/supabase/client";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { CicloCard, type Ciclo } from "@/components/base-ativa/CicloCard";
import { FilaItem, type ItemFila } from "@/components/base-ativa/FilaItem";

// Base Ativa (28/11/2026, resposta G10): lista simples. Quem está em ciclo, com o encontro atual e o próximo, e quem aguarda
// para começar. Sem fila automática por prioridade nem suspensão automática: a ordem quem decide é a Gestão.
// 30/11/2026: entra também quem recebeu a proposta e ainda não fechou (Proposta feita), adicionado à mão pela Gestão.
export default function BaseAtiva() {
  const { isParcerias } = useAuth();
  const [adicionar, setAdicionar] = useState(false);
  const aguardando = useQuery({
    queryKey: ["base-ativa", "fila"],
    queryFn: async () => {
      const { data, error } = await supabase.from("v_fila_base_ativa").select("*").order("posicao");
      if (error) throw error;
      return (data ?? []) as ItemFila[];
    },
  });
  const ciclos = useQuery({
    queryKey: ["base-ativa", "ciclos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ciclos_base_ativa")
        .select("*, parceiro:parceiros(id, nome_fantasia), encontros:base_ativa_encontros(*)")
        .in("estado", ["em_ciclo", "suspenso"])
        .order("inicio", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Ciclo[];
    },
  });

  return (
    <div>
      <Cabecalho titulo="Base Ativa"
        descricao="Quem está em ciclo, quem aguarda para começar e quem recebeu a proposta? Entrega do nível Elite: 12 semanas, 6 encontros e o evento final."
        acoes={isParcerias ? <Button onClick={() => setAdicionar(true)}><Plus /> Adicionar empresa</Button> : undefined} />

      <section aria-labelledby="t-ciclo">
        <h2 id="t-ciclo" className="mb-3 text-[1.375rem] font-semibold tracking-[-0.019em]">Em ciclo</h2>
        {ciclos.isLoading && <Carregando />}
        {ciclos.error && <ErroCarga erro={ciclos.error} aoTentar={() => ciclos.refetch()} />}
        {ciclos.isSuccess && (ciclos.data.length === 0
          ? <Vazio titulo="Nenhum parceiro em ciclo agora" />
          : <ul className="space-y-3">{ciclos.data.map((c) => <CicloCard key={c.id} ciclo={c} />)}</ul>)}
      </section>

      <section aria-labelledby="t-aguardando" className="mt-10">
        <h2 id="t-aguardando" className="mb-3 text-[1.375rem] font-semibold tracking-[-0.019em]">Aguardando início</h2>
        {aguardando.isLoading && <Carregando />}
        {aguardando.error && <ErroCarga erro={aguardando.error} aoTentar={() => aguardando.refetch()} />}
        {aguardando.isSuccess && (aguardando.data.length === 0
          ? <Vazio titulo="Ninguém aguardando">Parceiros Elite aparecem aqui ao chegar ao onboarding, e quem fechou a proposta passa para cá.</Vazio>
          : <ul className="space-y-3">{aguardando.data.map((f) => <FilaItem key={f.ciclo_id} item={f} />)}</ul>)}
      </section>

      <section aria-labelledby="t-proposta" className="mt-10">
        <h2 id="t-proposta" className="mb-3 text-[1.375rem] font-semibold tracking-[-0.019em]">Proposta feita</h2>
        <PropostasBaseAtiva podeEditar={isParcerias} />
      </section>
      <AdicionarBaseAtiva aberto={adicionar} fechar={() => setAdicionar(false)} />
    </div>
  );
}
