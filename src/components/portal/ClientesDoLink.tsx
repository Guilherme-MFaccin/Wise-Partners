import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ok } from "@/lib/erros";
import { data } from "@/lib/formato";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { cn } from "@/lib/utils";

// Clientes que chegaram pelo link do parceiro (questionário v2, 18/12/2026). O parceiro sempre sabe que houve o cadastro;
// a etapa e a situação só aparecem quando o cliente autorizou no cadastro. Respostas nunca aparecem aqui.

type ClienteLink = {
  id: string; empresa: string; nome: string; cadastro_em: string; autoriza: boolean; lead: boolean;
  situacao: "cadastrado" | "em_andamento" | "concluido" | "plano_gerado" | null;
  etapa: string | null; ultima_atividade: string | null;
};

const SITUACAO: Record<string, { texto: string; tom: string }> = {
  cadastrado: { texto: "Cadastrado, ainda não começou", tom: "border-white/15 text-muted-foreground" },
  em_andamento: { texto: "Respondendo o diagnóstico", tom: "border-warning/40 text-warning" },
  concluido: { texto: "Diagnóstico concluído", tom: "border-menta-500/40 text-menta-400" },
  plano_gerado: { texto: "Plano de 90 dias pronto", tom: "border-menta-500/40 bg-menta-500/10 text-menta-400" },
};

const ETAPA: Record<string, string> = {
  combinados: "Combinados", numeros1: "Sua empresa em números", numeros2: "Sua empresa em números",
  identidade: "Identidade e posicionamento", demanda: "Demanda e aquisição", conversao: "Conversão e experiência",
  expansao: "Expansão e retenção", governanca: "Governança e integração", dados: "Envio de dados", fechamento: "Próximos passos",
};

export function ClientesDoLink() {
  const q = useQuery({
    queryKey: ["parceiro-clientes-link"],
    queryFn: async () => (ok<unknown>(await supabase.rpc("parceiro_clientes_link" as never)) ?? []) as ClienteLink[],
  });
  if (q.isLoading) return <Carregando />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const lista = q.data ?? [];
  if (!lista.length) return <Vazio titulo="Ninguém se cadastrou pelo seu link ainda">Copie o link em Indicar e mande para os seus clientes.</Vazio>;
  return (
    <ul className="grid gap-3">
      {lista.map((c) => {
        const s = c.situacao ? SITUACAO[c.situacao] : null;
        return (
          <li key={c.id} className="rounded-[14px] border border-white/10 bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{c.empresa || "Empresa sem nome"}</p>
                <p className="text-sm text-muted-foreground">{c.nome}, cadastro em {data(c.cadastro_em)}</p>
              </div>
              {s && <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-medium", s.tom)}>{s.texto}</span>}
            </div>
            {!c.autoriza ? (
              <p className="mt-2 text-sm text-muted-foreground">O cliente preferiu não mostrar o andamento. A Wise Makers acompanha e avisa quando houver novidade.</p>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {c.lead ? "Faturamento acima de R$ 300 mil: um consultor da Wise conversa com a empresa. " : ""}
                {c.situacao === "em_andamento" && c.etapa ? `Parou em ${ETAPA[c.etapa] ?? c.etapa}. ` : ""}
                {c.ultima_atividade ? `Última atividade em ${data(c.ultima_atividade)}.` : ""}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
