import { createContext, useContext, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { siglaConta } from "@/lib/hub/contas";
import type { Tarefa } from "./dados";

// Contas da empresa (22/12/2026, migração 90). Cada acesso (por exemplo, cada unidade de uma rede de clínicas) tem a sua
// sequência de tarefas. O cartão mostra a logo da conta e as 7 primeiras letras do nome que a diferencia
// ("Marialva Odonto Excellence" vira "Marialv."). Vale para todas as empresas, mesmo com uma conta só.
// Tarefa sem conta é da empresa toda e aparece com a conta principal.

const Conta = z.object({ id: z.string(), nome: z.string(), lideranca: z.boolean(), foto_caminho: z.string().nullable(), pessoa: z.string().nullable().optional() });
export type ContaEmpresa = z.infer<typeof Conta>;

export { siglaConta };

/** "Império Grill, Ana Souza": o nome da conta e quem usa, sem repetir quando são o mesmo */
export const nomeComPessoa = (c: { nome?: string; pessoa?: string | null }) => (c.pessoa && c.pessoa !== c.nome ? `${c.nome}, ${c.pessoa}` : c.nome ?? "");

export function useContasEmpresa() {
  const { perfil } = useAuth();
  return useQuery({
    queryKey: ["hub-empresa", "contas", perfil?.parceiro_id],
    enabled: !!perfil?.parceiro_id,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("contas_da_empresa" as never);
      // Sem a função no banco (migração 90 ainda não aplicada), o quadro segue sem a marca da conta
      if (error) return ["PGRST202", "42883"].includes(error.code ?? "") ? [] : Promise.reject(error);
      return z.array(Conta).parse(data ?? []);
    },
  });
}

type ContasCtx = { contas: ContaEmpresa[]; principal: ContaEmpresa | null; porId: Map<string, ContaEmpresa> };
const Contexto = createContext<ContasCtx>({ contas: [], principal: null, porId: new Map() });

export function ContasProvider({ children }: { children: React.ReactNode }) {
  const q = useContasEmpresa();
  const valor = useMemo<ContasCtx>(() => {
    const contas = q.data ?? [];
    return { contas, principal: contas.find((c) => c.lideranca) ?? contas[0] ?? null, porId: new Map(contas.map((c) => [c.id, c])) };
  }, [q.data]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useContas = () => useContext(Contexto);

/** Conta dona da tarefa; sem conta, a principal (a tarefa é da empresa toda). */
export function useContaDaTarefa(t: Pick<Tarefa, "responsavel_perfil_id">) {
  const { porId, principal } = useContas();
  return (t.responsavel_perfil_id ? porId.get(t.responsavel_perfil_id) : null) ?? principal;
}

export function SeloConta({ conta, className }: { conta: ContaEmpresa; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-foreground", className)} title={nomeComPessoa(conta)}>
      <AvatarEmpresa nome={conta.nome} caminho={conta.foto_caminho} tamanho="xs" />
      <span className="truncate">{siglaConta(conta.nome)}</span>
      <span className="sr-only">, conta {nomeComPessoa(conta)}</span>
    </span>
  );
}

/** Escolha da conta (filtro, detalhe e criação). "todas" só aparece quando `todas` vem preenchido. */
export function SeletorConta({ id, valor, aoMudar, todas, className, rotulo = "Conta" }: {
  id?: string; valor: string; aoMudar: (v: string) => void; todas?: string; className?: string; rotulo?: string;
}) {
  const { contas } = useContas();
  return (
    <Select value={valor} onValueChange={aoMudar}>
      <SelectTrigger id={id} aria-label={id ? undefined : rotulo} className={className}><SelectValue /></SelectTrigger>
      <SelectContent>
        {todas && <SelectItem value="todas">{todas}</SelectItem>}
        {contas.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            <span className="flex items-center gap-2">
              <AvatarEmpresa nome={c.nome} caminho={c.foto_caminho} tamanho="xs" />
              <span className="truncate">{nomeComPessoa(c)}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
