import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { hojeISO, moedaCurta, moedaInteira } from "@/lib/formato";
import { PASSOS_CLIENTE } from "@/components/app-parceiro/jornada";

// Dados do BI da Gestão (01/2027, migração 108). As contas, as medianas e as porcentagens chegam prontas de resultados_bi, e a lista por
// trás de cada número vem de resultados_bi_lista com a mesma regra. O zod confere a forma; os tipos ficam escritos à mão porque o projeto
// não usa o modo estrito, e lá o z.infer deixa tudo opcional.

export type Visao = "geral" | "parceiros" | "clientes" | "rfp" | "dinheiro" | "time";
export const VISOES: { id: Visao; rotulo: string; pergunta: string }[] = [
  { id: "geral", rotulo: "Geral", pergunta: "Do parceiro que entra à comissão paga: onde o caminho anda e onde trava?" },
  { id: "parceiros", rotulo: "Parceiros", pergunta: "Quem está pronto para indicar, quem indica e quem parou?" },
  { id: "clientes", rotulo: "Clientes dos parceiros", pergunta: "Os clientes indicados avançam, usam o portal e vendem mais?" },
  { id: "rfp", rotulo: "RFP e Comunidade", pergunta: "Os clientes da Wise encontram na Comunidade quem precisam contratar?" },
  { id: "dinheiro", rotulo: "Dinheiro", pergunta: "Quanto os parceiros trouxeram e quanto o programa paga por isso?" },
  { id: "time", rotulo: "Time", pergunta: "Quem cuida de quê e o que está passando do prazo?" },
];

export const PERIODOS = [{ id: "30", rotulo: "30 dias" }, { id: "90", rotulo: "90 dias" }, { id: "180", rotulo: "6 meses" }, { id: "365", rotulo: "12 meses" }] as const;
export type Dias = (typeof PERIODOS)[number]["id"];
export function intervalo(dias: Dias) {
  const fim = hojeISO();
  const d = new Date(`${fim}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - Number(dias) + 1);
  return { inicio: d.toISOString().slice(0, 10), fim };
}

const n = z.coerce.number();
const nn = z.coerce.number().nullable();
const s = z.string();
const sn = z.string().nullable();
const par = z.object({ atual: n, anterior: n });
const mediana = z.object({ casos: n, dias: nn });
export type Par = { atual: number; anterior: number };
export type Mediana = { casos: number; dias: number | null };

const Geral = z.object({
  contratos: z.object({ atual: n, anterior: n, valor: n, sem_valor: n, na_mesa: n, fecharam: n, indicados: n, conversao: nn }),
  caminho: z.object({
    passos: z.array(z.object({ chave: s, lado: s, total: n, base: nn, taxa: nn, novos: n })), trava: sn, frase: s,
    saidas: z.object({ empresas: n, clientes_perdidos: n, clientes_pausa: n, indicou_antes: n }),
  }),
  serie: z.array(z.object({ mes: s, indicados: n, contratos: n })),
  lados: z.object({ aptos: n, indicando: n, clientes_abertos: n, clientes_parados: n, pedidos_abertos: n, fornecedores_esperando: n, a_pagar: n, a_pagar_n: n, vencidas: n, esperando: n }),
});
export type PassoCaminho = { chave: string; lado: "parceiro" | "cliente"; total: number; base: number | null; taxa: number | null; novos: number };
export type DadosGeral = {
  contratos: { atual: number; anterior: number; valor: number; sem_valor: number; na_mesa: number; fecharam: number; indicados: number; conversao: number | null };
  caminho: { passos: PassoCaminho[]; trava: string | null; frase: string; saidas: { empresas: number; clientes_perdidos: number; clientes_pausa: number; indicou_antes: number } };
  serie: { mes: string; indicados: number; contratos: number }[];
  lados: { aptos: number; indicando: number; clientes_abertos: number; clientes_parados: number; pedidos_abertos: number; fornecedores_esperando: number; a_pagar: number; a_pagar_n: number; vencidas: number; esperando: number };
};

const Parceiros = z.object({
  indicaram: par, aptos: n, aptos_periodo: par, entraram: par, primeira: mediana,
  ativacao: z.array(z.object({ chave: s, n })), niveis: z.array(z.object({ nivel: s, n })),
  ranking: z.array(z.object({ id: s, nome: s, logo: sn, nivel: s, indicou: n, fechou: n })),
  pararam: z.array(z.object({ id: s, nome: s, logo: sn, ultima: s, indicacoes: n })),
  elite: z.array(z.object({ id: s, nome: s, logo: sn, nivel: s, contratos: n, carteira: nn })), elite_meta: z.object({ contratos: nn, carteira: nn }),
});
export type DadosParceiros = {
  indicaram: Par; aptos: number; aptos_periodo: Par; entraram: Par; primeira: Mediana;
  ativacao: { chave: string; n: number }[]; niveis: { nivel: string; n: number }[];
  ranking: { id: string; nome: string; logo: string | null; nivel: string; indicou: number; fechou: number }[];
  pararam: { id: string; nome: string; logo: string | null; ultima: string; indicacoes: number }[];
  elite: { id: string; nome: string; logo: string | null; nivel: string; contratos: number; carteira: number | null }[]; elite_meta: { contratos: number | null; carteira: number | null };
};

const Clientes = z.object({
  abertos: n, parados: n, indicados: par, perdidos: n, pausa: n, passos: z.array(z.object({ chave: s, n, parados: n, dias: nn })),
  consultoria: z.object({ empresas: n, usaram: n, feitas: n, tarefas: n, vencidas: n, taxa: nn }),
  lista: z.array(z.object({ id: s, nome: s, logo: sn, parceiro: sn, inicio: sn, ultimo_uso: sn, feitas: n, tarefas: n, vencidas: n, antes: nn, depois: nn, variacao: nn })),
  vendas: z.object({ empresas: n, antes: nn, depois: nn, variacao: nn, so_antes: n }),
});
export type EmpresaConsultoria = { id: string; nome: string; logo: string | null; parceiro: string | null; inicio: string | null; ultimo_uso: string | null; feitas: number; tarefas: number; vencidas: number; antes: number | null; depois: number | null; variacao: number | null };
export type DadosClientes = {
  abertos: number; parados: number; indicados: Par; perdidos: number; pausa: number; passos: { chave: string; n: number; parados: number; dias: number | null }[];
  consultoria: { empresas: number; usaram: number; feitas: number; tarefas: number; vencidas: number; taxa: number | null };
  lista: EmpresaConsultoria[]; vendas: { empresas: number; antes: number | null; depois: number | null; variacao: number | null; so_antes: number };
};

const Rfp = z.object({
  abertos: n, compradores: n, novos: par, contratados: par, resposta: mediana, esperando: n, etapas: z.array(z.object({ chave: s, rotulo: s, n })),
  pedidos: z.array(z.object({ id: s, titulo: s, comprador: s, etapa: s, dias: n, fornecedores: n })),
  fornecedores: z.array(z.object({ id: s, nome: s, titulo: s, dias: n })),
  categorias: z.array(z.object({ nome: s, categoria_id: sn, pedidos: n, empresas: n })), sem_categoria: n, comunidade: z.object({ empresas: n, categorias: n }),
});
export type DadosRfp = {
  abertos: number; compradores: number; novos: Par; contratados: Par; resposta: Mediana; esperando: number; etapas: { chave: string; rotulo: string; n: number }[];
  pedidos: { id: string; titulo: string; comprador: string; etapa: string; dias: number; fornecedores: number }[];
  fornecedores: { id: string; nome: string; titulo: string; dias: number }[];
  categorias: { nome: string; categoria_id: string | null; pedidos: number; empresas: number }[]; sem_categoria: number; comunidade: { empresas: number; categorias: number };
};

const Dinheiro = z.object({
  contratos: z.object({ n, atual: n, anterior: n, sem_valor: n }), a_pagar: z.object({ valor: n, n }), paga: par, receber: z.object({ valor: n, n }),
  sobre_receita: z.object({ contratos: n, receita: n, comissao: n, taxa: nn }),
  serie: z.array(z.object({ mes: s, contratos: n, n, parceiro: n, time: n })), estados: z.array(z.object({ chave: s, parceiro: n, time: n, n })),
  ultimos: z.array(z.object({ id: s, cliente: s, parceiro: s, data: s, valor: nn })),
});
export type DadosDinheiro = {
  contratos: { n: number; atual: number; anterior: number; sem_valor: number }; a_pagar: { valor: number; n: number }; paga: Par; receber: { valor: number; n: number };
  sobre_receita: { contratos: number; receita: number; comissao: number; taxa: number | null };
  serie: { mes: string; contratos: number; n: number; parceiro: number; time: number }[]; estados: { chave: string; parceiro: number; time: number; n: number }[];
  ultimos: { id: string; cliente: string; parceiro: string; data: string; valor: number | null }[];
};

const Time = z.object({
  feitas: z.object({ no_prazo: n, com_atraso: n, taxa: nn, taxa_anterior: nn }), vencidas: n, abertas: n, esperando: n, contato: mediana, sem_contato: n, sem_dono: n,
  pessoas: z.array(z.object({ id: sn, nome: s, papel: sn, foto: sn, empresas: n, clientes: n, no_prazo: n, com_atraso: n, vencidas: n, abertas: n, esperando: n, contato: mediana })),
});
export type Pessoa = { id: string | null; nome: string; papel: string | null; foto: string | null; empresas: number; clientes: number; no_prazo: number; com_atraso: number; vencidas: number; abertas: number; esperando: number; contato: Mediana };
export type DadosTime = {
  feitas: { no_prazo: number; com_atraso: number; taxa: number | null; taxa_anterior: number | null }; vencidas: number; abertas: number; esperando: number; contato: Mediana; sem_contato: number; sem_dono: number; pessoas: Pessoa[];
};

type PorVisao = { geral: DadosGeral; parceiros: DadosParceiros; clientes: DadosClientes; rfp: DadosRfp; dinheiro: DadosDinheiro; time: DadosTime };
const FORMAS = { geral: Geral, parceiros: Parceiros, clientes: Clientes, rfp: Rfp, dinheiro: Dinheiro, time: Time };
const PeriodoBi = z.object({ inicio: s, fim: s, anterior_inicio: s, anterior_fim: s, programa_desde: sn, comparacao: z.enum(["completa", "parcial", "sem"]) });
export type PeriodoBi = { inicio: string; fim: string; anterior_inicio: string; anterior_fim: string; programa_desde: string | null; comparacao: "completa" | "parcial" | "sem" };
export type Resposta = { [V in Visao]: { visao: V; dados: PorVisao[V]; periodo: PeriodoBi; minimo: number } }[Visao];

export function useResultados(visao: Visao, dias: Dias, ligado: boolean) {
  const { inicio, fim } = intervalo(dias);
  return useQuery({
    queryKey: ["resultados-bi", visao, inicio, fim], enabled: ligado,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("resultados_bi" as any, { p_visao: visao, p_inicio: inicio, p_fim: fim });
      if (error) throw error;
      return z.object({ visao: z.literal(visao), minimo: n, periodo: PeriodoBi, dados: FORMAS[visao] as z.ZodTypeAny }).parse(data) as unknown as Resposta;
    },
  });
}

const LinhaLista = z.object({ id: s, titulo: s, detalhe: sn, quando: sn, valor: nn, link: s });
export type LinhaLista = { id: string; titulo: string; detalhe: string | null; quando: string | null; valor: number | null; link: string };
export function useLista(chave: string | null, item: string | null, dias: Dias) {
  const { inicio, fim } = intervalo(dias);
  return useQuery({
    queryKey: ["resultados-bi-lista", chave, item, inicio, fim], enabled: !!chave,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("resultados_bi_lista" as any, { p_chave: chave, p_inicio: inicio, p_fim: fim, p_item: item });
      if (error) throw error;
      return z.array(LinhaLista).parse(data ?? []) as unknown as LinhaLista[];
    },
  });
}

// Rótulos -----------------------------------------------------------------------------------------------------------------
export const CAMINHO: Record<string, { nome: string; lista: string }> = {
  entrou: { nome: "Entraram no programa", lista: "caminho_empresas" }, termos: { nome: "Aceitaram os termos", lista: "caminho_empresas" },
  apto: { nome: "Passaram na prova", lista: "caminho_empresas" }, indicou: { nome: "Já indicaram", lista: "caminho_empresas" },
  indicado: { nome: "Clientes indicados", lista: "caminho_clientes" }, reuniao: { nome: "Tiveram reunião", lista: "caminho_clientes" },
  diagnostico: { nome: "Receberam o diagnóstico", lista: "caminho_clientes" }, proposta: { nome: "Receberam a proposta", lista: "caminho_clientes" },
  contrato: { nome: "Fecharam contrato", lista: "caminho_clientes" }, comissao: { nome: "Comissão paga ao parceiro", lista: "caminho_clientes" },
};
export const ATIVACAO: Record<string, { nome: string; detalhe: string }> = {
  sem_termos: { nome: "Sem os termos", detalhe: "Em conversa, ainda não aceitaram" }, sem_prova: { nome: "Falta a prova", detalhe: "Termos aceitos, link fechado" },
  nunca_indicou: { nome: "Aptos, sem indicar", detalhe: "Podem indicar e nunca indicaram" }, parou: { nome: "Pararam de indicar", detalhe: "Última indicação há 90 dias ou mais" },
  indicando: { nome: "Indicando", detalhe: "Indicaram nos últimos 90 dias" },
};
export const ESTADOS: Record<string, { nome: string; detalhe: string }> = {
  aguardando_fechamento: { nome: "Se fechar", detalhe: "O cliente ainda não fechou. O valor só existe depois do contrato." },
  aguardando_compensacao: { nome: "A caminho", detalhe: "Contrato fechado. Falta o cliente pagar." },
  a_pagar: { nome: "Liberada", detalhe: "O cliente pagou. Falta a nota do parceiro." },
  nf_recebida: { nome: "Nota recebida", detalhe: "Pronta para o pagamento." },
  paga: { nome: "Paga", detalhe: "Já saiu, desde o começo do programa." },
};
export const nomeDoPasso = (k: string) => PASSOS_CLIENTE.find((p) => p.id === k)?.titulo ?? k;

const TITULOS: Record<string, string> = {
  contratos: "Contratos no período", clientes_abertos: "Clientes em andamento", clientes_parados: "Clientes parados há mais de 14 dias", clientes_na_mesa: "Clientes com proposta na mesa",
  clientes_indicados: "Clientes indicados no período", clientes_sem_contato: "Clientes sem o primeiro contato", clientes_dono: "Clientes desta pessoa",
  parceiros_aptos: "Parceiros aptos a indicar", parceiros_indicaram: "Parceiros que indicaram no período", parceiros_aptos_periodo: "Ficaram aptos no período", parceiros_primeira: "Da aptidão à primeira indicação",
  parceiros_entraram: "Entraram no programa no período", empresas_dono: "Empresas desta pessoa", empresas_consultoria: "Empresas em consultoria", empresas_usaram: "Usaram o portal nos últimos 30 dias",
  empresas_vencidas: "Empresas com tarefas vencidas", empresas_vendas: "Empresas com vendas de antes e depois", pedidos_abertos: "Pedidos de compra abertos", pedidos_novos: "Pedidos feitos no período",
  pedidos_contratados: "Pedidos contratados no período", pedidos_categoria: "Pedidos desta categoria", fornecedores_esperando: "Fornecedores que não responderam", fornecedores_resposta: "Tempo de resposta de cada fornecedor",
  comissoes_a_pagar: "Comissões a pagar", comissoes_pagas: "Comissões pagas no período", comissoes_receber: "Comissões a receber", tarefas_vencidas: "Tarefas vencidas", tarefas_abertas: "Tarefas abertas no prazo",
  tarefas_no_prazo: "Tarefas feitas no prazo", tarefas_com_atraso: "Tarefas feitas com atraso", conversas_esperando: "Conversas esperando resposta", primeiro_contato: "Tempo até o primeiro contato",
};
export function tituloDaLista(chave: string, item: string | null) {
  if (item && chave.startsWith("caminho_")) return CAMINHO[item]?.nome ?? "Lista";
  if (item && chave === "clientes_passo") return nomeDoPasso(item);
  if (item && chave === "parceiros_ativacao") return ATIVACAO[item]?.nome ?? "Lista";
  if (item && chave === "comissoes_estado") return `Comissões: ${(ESTADOS[item]?.nome ?? "").toLowerCase()}`;
  if (item && chave === "parceiros_nivel") return `Nível ${item}`;
  if (chave === "pedidos_categoria" && item === "sem") return "Pedidos sem categoria";
  if (chave === "pedidos_etapa") return "Pedidos nesta etapa";
  return TITULOS[chave] ?? "Lista";
}

// Quem abre a lista por trás de um número. A página guarda a escolha na URL.
export const AbrirLista = createContext<(chave: string, item?: string | null) => void>(() => {});
export const useAbrirLista = () => useContext(AbrirLista);
export const Comparar = createContext<{ comparacao: PeriodoBi["comparacao"]; antes: string }>({ comparacao: "completa", antes: "" });

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const mesCurto = (m: string) => MESES[Number(m.slice(5, 7)) - 1];
export const mesAno = (m: string) => `${mesCurto(m)} de ${m.slice(0, 4)}`;
export const plural = (q: number, um: string, varios: string) => `${q.toLocaleString("pt-BR")} ${q === 1 ? um : varios}`;
export const diasTexto = (d: number) => (d === 0 ? "menos de 1 dia" : d === 1 ? "1 dia" : `${d.toLocaleString("pt-BR")} dias`);
// Abaixo de 10 mil, o valor inteiro sem centavos; daí para cima, "R$ 81,9 mil"
export const dinheiro = (v: number) => (Math.abs(v) < 10000 ? moedaInteira(Math.round(v)) : moedaCurta(v));
