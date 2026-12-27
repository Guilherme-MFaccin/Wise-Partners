import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ok } from "@/lib/erros";
import { hojeISO, nomeCurto } from "@/lib/formato";
import type { Acompanhamento, Cliente } from "@/components/app-parceiro/dados";
import { PASSOS_CLIENTE, fraseDoCliente, passoDoCliente, type PassoCliente } from "@/components/app-parceiro/jornada";

// Clientes indicados, do lado da Wise (01/2027, migração 109): o quadro do parceiro com os clientes de todos. A lista vem pronta do banco,
// na ordem de quem mais precisa de alguém. A regra da etapa é a mesma do parceiro, com uma diferença: o time vê o andamento de quem não
// quis mostrá-lo ao parceiro.

const texto = z.string().nullable();
const PASSOS = PASSOS_CLIENTE.map((p) => p.id) as [PassoCliente, ...PassoCliente[]];
const Cartao = z.object({
  id: z.string(), tipo: z.enum(["indicacao", "cadastro"]), cliente: z.string(), destino: z.string(), destino_codigo: z.string(),
  sentido: z.enum(["parceiro_para_grupo", "grupo_para_parceiro"]), pelo_link: z.boolean(), visivel: z.boolean(), etapa: texto,
  cadastro_situacao: z.enum(["cadastrado", "em_andamento", "concluido", "plano_gerado"]).nullable(), situacao: z.enum(["andamento", "fechado", "encerrado"]),
  indicado_em: z.string(), contato_em: texto, reuniao_em: texto, diagnostico_em: texto, proposta_em: texto, fechado_em: texto, etapa_desde: texto, ultima_em: texto,
  protecao_ate: texto, retomar_em: texto, aguarda_wise: z.boolean(), precisa: z.boolean(), passo: z.enum(PASSOS).nullable(), logo_caminho: texto,
  empresa_id: texto, contato_nome: texto, esperando: z.boolean(), parceiro_ve: z.boolean(),
  parceiro: z.object({ id: z.string(), nome: z.string(), logo: texto }),
  tarefa: z.object({ titulo: z.string(), prazo: texto, vencida: z.boolean() }).nullable(),
});
// Comissão não vem para esta lista: o time do grupo lê a tela e não vê valores
const SEM_COMISSAO = { comissao_valor: null, comissao_estado: null, comissao_pct: null, comissao_base: null, estimativa: false } as const;
export type ClienteDaWise = Required<z.infer<typeof Cartao>> & Cliente;
const montar = (c: z.infer<typeof Cartao>): ClienteDaWise => ({ ...c, ...SEM_COMISSAO, cliente: nomeCurto(c.cliente) }) as ClienteDaWise;

export function useClientesDaWise(ativo: boolean) {
  return useQuery({
    enabled: ativo, queryKey: ["oportunidades", "clientes"],
    queryFn: async () => z.array(Cartao).parse(ok(await supabase.rpc("clientes_da_wise" as any))).map(montar),
  });
}

/** Um cliente, com o acompanhamento do programa. Relê a cada 30 segundos, como na página do parceiro */
export function useClienteDaWise(id: string | undefined, ativo: boolean) {
  return useQuery({
    enabled: ativo && !!id, queryKey: ["oportunidade", id, "cliente"], refetchInterval: 30_000,
    queryFn: async () => {
      const r = ok<any>(await supabase.rpc("cliente_da_wise" as any, { p_id: id } as any));
      return r ? { ...montar(Cartao.parse(r)), acompanhamento: (r.acompanhamento ?? null) as Acompanhamento | null } : null;
    },
  });
}

/** A frase do cartão, na voz de quem é da Wise. No quadro vale a frase da etapa; fora dele, a da venda */
export function fraseDaWise(c: ClienteDaWise, hoje = hojeISO()): string {
  if (c.aguarda_wise) return "O parceiro contou uma novidade. Falta conferir";
  if (c.tipo === "cadastro") return c.passo === "primeiro_uso" || c.passo === "em_uso" || c.passo === "concluiu" ? passoDoCliente(c)!.frase : fraseDoCliente(c, hoje);
  if (c.passo && c.situacao !== "encerrado" && c.etapa !== "nutricao") return passoDoCliente(c)!.frase;
  if (c.precisa) return "O parceiro ainda não contou como está a venda";
  if (c.sentido === "grupo_para_parceiro" && c.etapa === "em_contato") return "Em conversa com o parceiro";
  return fraseDoCliente({ ...c, precisa: false, aguarda_wise: false }, hoje);
}

/** O que faz o cartão mudar de coluna. Quem calcula é o banco (_passo_do_programa); aqui está escrito o que registrar e onde */
export const COMO_ANDA: Record<PassoCliente, { ja: string; falta: string; passa: string }> = {
  indicado: { ja: "O parceiro indicou, ou o cliente se cadastrou pelo link dele.", falta: "A Wise chamar o cliente no WhatsApp.",
    passa: "Marque \"A Wise chamou o cliente\" na página dele. Quem veio pelo link ganha a página quando você toca em Atender cliente." },
  sem_resposta: { ja: "A Wise chamou o cliente.", falta: "O cliente responder. As tarefas lembram o dia de chamar de novo.",
    passa: "Sozinho, quando ele escrever na conversa ligada ao cartão. Ou marque \"O cliente respondeu\" na página dele." },
  reuniao: { ja: "O cliente respondeu.", falta: "Marcar e fazer a reunião de diagnóstico.",
    passa: "Sozinho, no dia seguinte à data da reunião. A data fica na página do cliente." },
  dados: { ja: "A reunião de diagnóstico aconteceu.", falta: "O cliente mandar os dados da empresa.",
    passa: "Marque \"Informações chegaram no grupo\" na página dele. Pedindo os dados pelo portal e com a venda em Coleta de dados, muda sozinho quando os essenciais chegarem." },
  diagnostico: { ja: "As informações chegaram.", falta: "Montar o diagnóstico e o plano de ação.",
    passa: "Publique o plano, na aba Plano da página dele. Ou marque \"Diagnóstico enviado no grupo\"." },
  apresentar: { ja: "O diagnóstico está pronto.", falta: "Fazer a reunião de resultados e treinamento.",
    passa: "Sozinho, no dia da apresentação do plano. A data fica na página do cliente." },
  primeiro_uso: { ja: "O cliente viu os resultados.", falta: "Ele abrir a primeira aula ou mexer em uma tarefa no portal.",
    passa: "Sozinho, assim que ele usar. Para isso ele precisa da conta (aba Cliente) e do plano publicado (aba Plano)." },
  em_uso: { ja: "O cliente já usa o portal.", falta: "Terminar as aulas e as tarefas do plano.", passa: "Sozinho, quando estiver tudo feito." },
  concluiu: { ja: "O cliente terminou as aulas e as tarefas.", falta: "Converse com ele sobre os resultados e sobre como continuar.", passa: "" },
};
export function ajudaDoPasso(id: PassoCliente): [string, string][] {
  const a = COMO_ANDA[id];
  const seguinte = PASSOS_CLIENTE[PASSOS_CLIENTE.findIndex((p) => p.id === id) + 1];
  return [["Já aconteceu", a.ja], [seguinte ? "Falta" : "E agora", a.falta], ...(seguinte ? [[`Vai para ${seguinte.titulo}`, a.passa] as [string, string]] : [])];
}
