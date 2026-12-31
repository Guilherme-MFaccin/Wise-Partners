import type { PlanoConteudo } from "@/lib/hub/plano";
import type { SituacaoObjetivo } from "@/components/hub/projeto/dados";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok } from "@/lib/erros";
import { nomeCurto } from "@/lib/formato";
import type { PassoCliente } from "./jornada";

// Dados da área do parceiro como aplicativo (migração 94). O banco entrega cada tela pronta: o saldo, a lista única de clientes,
// a linha do tempo e o extrato. Nada é somado aqui.

export type Contato = { nome: string; email: string | null; telefone: string | null; foto: string | null } | null;

// Quanto uma indicação para a Wise rende, pela tabela de preços publicada e pelos percentuais em vigor
export type TabelaComissao = {
  projeto_1_mes: number; projeto_2_meses: number; continuo: number; continuo_semanal: number; pct_projeto: number; pct_continuo: number;
} | null;

export type EstadoComissao = "aguardando_fechamento" | "aguardando_compensacao" | "a_pagar" | "nf_recebida" | "paga" | "cancelada";

export type Cliente = {
  id: string;
  tipo: "indicacao" | "cadastro";
  cliente: string;
  destino: string;
  destino_codigo: string;
  sentido: "parceiro_para_grupo" | "grupo_para_parceiro";
  pelo_link: boolean;
  // Falso quando o cliente se cadastrou pelo link e não autorizou mostrar o andamento
  visivel: boolean;
  etapa: string | null;
  cadastro_situacao: "cadastrado" | "em_andamento" | "concluido" | "plano_gerado" | null;
  situacao: "andamento" | "fechado" | "encerrado";
  indicado_em: string;
  contato_em: string | null;
  reuniao_em: string | null;
  diagnostico_em: string | null;
  proposta_em: string | null;
  fechado_em: string | null;
  etapa_desde: string | null;
  ultima_em: string | null;
  protecao_ate: string | null;
  retomar_em: string | null;
  comissao_valor: number | null;
  comissao_estado: EstadoComissao | null;
  comissao_pct: number | null;
  comissao_base: string | null;
  estimativa: boolean;
  aguarda_wise: boolean;
  precisa: boolean;
  logo_caminho?: string | null;
  // Etapa do programa da Wise (migração 97). Nulo nas vendas que não seguem o programa
  passo?: PassoCliente | null;
};

// O que o parceiro acompanha do programa do cliente. O banco manda só percentuais, contagens e o título de cada tarefa
export type TarefaDoCliente = { titulo: string; status: "a_fazer" | "fazendo" | "feito"; atrasada: boolean; prazo: string | null; quantas: number };
export type Acompanhamento = {
  aulas: { total: number; vistas: number; abertas: number; pct: number | null };
  tarefas: { total: number; feitas: number; fazendo: number; atrasadas: number; pct: number | null; proximo_prazo: string | null };
  ultima_atividade: string | null;
  quadro: TarefaDoCliente[];
  // 01/2027 (migração 105): o projeto por fora. O crescimento só vem quando a empresa autoriza, e sempre em percentual
  projeto?: {
    inicio: string | null; fim: string | null; fase: "execucao" | "fechamento"; tempo: number | null;
    objetivos: { titulo: string; pct: number | null; situacao: SituacaoObjetivo; prazo: string | null }[];
    resultado: { variacao: number | null; meses: number | null; antes?: number | null; depois?: number | null } | null;
  } | null;
};

export type ClienteDetalhe = Cliente & { contato: Contato; tabela: TabelaComissao; valor_base: number | null; necessidade: string | null; acompanhamento?: Acompanhamento | null; plano?: "aberto" | "falta_acordo" | null };
/** O diagnóstico e o plano do cliente, liberados quando a empresa aceita o acordo da consultoria */
export type PlanoDoCliente = { cliente: string; situacao: "publicado" | "sem_plano" | "sem_acordo"; inicio?: string | null; fim?: string | null; conteudo?: PlanoConteudo };

export type Resumo = {
  liberado: number; falta_nota: number; aguardando: number; a_receber: number; recebido: number; abertos: number; estimativa_min: number | null; recebe_comissao: boolean;
};

export type Passo =
  | { chave: "contar"; id: string; cliente: string; mais: number }
  | { chave: "nota"; id: string; cliente: string; valor: number | null }
  | { chave: "mandar_link" }
  | { chave: "anuncio" }
  | { chave: "indicar"; andamento: number };

export type Movimento = {
  id: string; cliente: string; em: string; valor: number | null;
  chave: "cadastro" | "indicado" | "recebido" | "contato" | "reuniao" | "diagnostico" | "proposta" | "fechado" | "liberado" | "pago";
};

export type DadosInicio = {
  ganhos: Resumo; andamento: number; fechados: number; precisam: number; proximo: Passo; contato: Contato; tabela: TabelaComissao; movimentos: Movimento[];
};

export type ItemGanho = {
  id: string; cliente_id: string; cliente: string; destino: string; parcela: string | null; percentual: number | null; base: string | null;
  valor: number; estado: EstadoComissao; em: string | null;
};
export type DadosGanhos = { resumo: Resumo; tabela: TabelaComissao; contato: Contato; itens: ItemGanho[] };

const CHAVE = "app-parceiro";

type ComNome = { cliente: string };
const curto = <T extends ComNome>(x: T): T => ({ ...x, cliente: nomeCurto(x.cliente) });

function useTela<T>(nome: string, rpc: string, arrumar: (d: T) => T, args?: Record<string, unknown>, ativo = true, aCada?: number) {
  const { perfil } = useAuth();
  return useQuery({
    enabled: !!perfil?.parceiro_id && ativo, refetchInterval: aCada, refetchOnWindowFocus: aCada ? true : undefined,
    queryKey: [CHAVE, nome, perfil?.parceiro_id, args ?? null],
    queryFn: async () => arrumar(ok<any>(await supabase.rpc(rpc as any, args as any)) as T),
  });
}

export const useInicio = (ativo = true) => useTela<DadosInicio>("inicio", "parceiro_inicio",
  (d) => ({ ...d, proximo: "cliente" in d.proximo ? curto(d.proximo) : d.proximo, movimentos: d.movimentos.map(curto) }), undefined, ativo);
export const useClientes = () => useTela<{ clientes: Cliente[]; tabela: TabelaComissao }>("clientes", "parceiro_clientes",
  (d) => ({ ...d, clientes: d.clientes.map(curto) }));
// Relê sozinho a cada 30 segundos: o parceiro vê o cliente concluir uma tarefa com a página aberta
export const useCliente = (id: string | undefined) => useTela<ClienteDetalhe | null>("cliente", "parceiro_cliente", (d) => d && curto(d), { p_id: id }, !!id, 30_000);
export const usePlanoDoCliente = (id: string | undefined) => useTela<PlanoDoCliente | null>("plano-do-cliente", "cliente_plano", (d) => d, { p_id: id }, !!id);
export const useGanhos = () => useTela<DadosGanhos>("ganhos", "parceiro_ganhos", (d) => ({ ...d, itens: d.itens.map(curto) }));

/** Depois de registrar um cliente ou contar como está a venda, todas as telas do aplicativo se atualizam */
export function atualizarApp(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: [CHAVE] });
  qc.invalidateQueries({ queryKey: ["portal-meu-nivel"] });
}

/** O link de afiliado da empresa. O banco só entrega ao parceiro comercial que já é Select e às outras empresas que indicam */
export function useLinkAfiliado(ativo = true) {
  const { perfil } = useAuth();
  const pid = perfil?.parceiro_id ?? null;
  return useQuery({
    enabled: !!pid && ativo, queryKey: ["portal-link-cliente", pid], retry: false,
    queryFn: async () => `${window.location.origin}/c/${ok<any>(await supabase.rpc("garantir_link_cliente", { p_parceiro: pid }))}`,
  });
}
