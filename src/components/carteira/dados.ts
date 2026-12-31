import { useCallback, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ok, toastErro } from "@/lib/erros";
import { temCarteira } from "@/lib/navegacao";
import { useAuth } from "@/hooks/useAuth";

// Consultoria integral (31/12/2026, migração 115): a carteira do consultor. O banco entrega cada tela pronta, em uma leitura. O método (passos,
// tarefas-modelo e aulas) só existe no banco, para quem é consultor: nada dele pode ser escrito aqui no código, que qualquer pessoa consegue baixar.

const num = z.coerce.number();
const numNulo = z.union([z.number(), z.string()]).nullable().transform((v) => (v === null || v === "" ? null : Number(v)));
const texto = z.string().nullable();
const lista = z.array(z.string()).nullish().transform((v) => v ?? []);

export const QUEM = { consultor: "Consultor", cliente: "Cliente", juntos: "Juntos" } as const;
export const MOMENTO = { antes: "Preparar", reuniao: "Na reunião", depois: "Depois" } as const;
export const SITUACAO_PASSO = { agora: "Agora", depois: "Depois", feito: "Feito", fora: "Fora do plano" } as const;
export const SITUACAO_PROJETO = { ativo: "Ativo", preparacao: "Em preparação", pausado: "Pausado", encerrado: "Encerrado" } as const;
export const TIPO_PROJETO = { consultoria: "Consultoria", crm: "Implantação de CRM" } as const;
export const ORIGEM_NUMERO = { declarado: "Dito pelo cliente", apurado: "Tirado de sistema ou planilha", estimado: "Estimativa" } as const;
export const CADENCIA = { semanal: "Toda semana", quinzenal: "A cada 15 dias", mensal: "Uma vez por mês" } as const;
export const FORMATO = { escopo_fechado: "Escopo fechado", continuo: "Contínuo" } as const;
export const TIPO_REUNIAO = { abertura: "Abertura", diagnostico: "Diagnóstico", plano: "Apresentação do plano", sessao: "Reunião de trabalho", balanco: "Balanço", encerramento: "Encerramento" } as const;
export const NOTA = ["Não existe", "Muito fraco", "Existe em parte", "Funciona"] as const;
export const SINAL = { parado: { rotulo: "Parado", tom: "perigo" }, atencao: { rotulo: "Pede atenção", tom: "alerta" }, em_dia: { rotulo: "Em dia", tom: "menta" }, preparacao: { rotulo: "Em preparação", tom: "info" }, pausado: { rotulo: "Pausado", tom: "neutro" }, encerrado: { rotulo: "Encerrado", tom: "neutro" } } as const;

const Pessoa = z.object({ id: z.string(), nome: z.string(), foto: texto }).nullable();
const Numero = z.object({
  id: z.string(), nome: z.string(), unidade: z.string(), direcao: z.enum(["subir", "descer"]), base: numNulo, meta: numNulo, meta_ate: texto, fonte: texto.optional(), origem: z.enum(["declarado", "apurado", "estimado"]).nullish(), principal: z.boolean(), cliente_ve: z.boolean().optional(),
  cliente_preenche: z.boolean(), atual: numNulo, medido_em: texto, variacao: numNulo, pct: numNulo, medir: z.boolean(), serie: z.array(z.object({ mes: z.string(), valor: num })).optional().transform((v) => v ?? []),
});
export type Numero = z.infer<typeof Numero>;
export const ListaNumeros = z.array(Numero);

const Resumo = z.object({
  id: z.string(), criado_em: texto, empresa: z.string(), logo: texto, logo_url: texto, parceiro_id: texto, consultor: Pessoa, apoio: z.boolean().nullable(), situacao: z.enum(["preparacao", "ativo", "pausado", "encerrado"]), tipo: z.enum(["consultoria", "crm"]), fim_previsto: texto,
  formato: z.enum(["escopo_fechado", "continuo"]).nullable(), cadencia: z.enum(["semanal", "quinzenal", "mensal"]).nullable(), segmento: texto, cidade: texto, inicio: texto,
  proxima: z.object({ id: z.string(), quando: z.string(), tipo: z.string(), titulo: texto }).nullable(), ultima: texto, reunioes_feitas: num, passo: z.object({ id: z.string(), titulo: z.string(), fim: texto }).nullable(),
  passos: z.object({ total: num, feitos: num, pct: numNulo }), tarefas: z.object({ minhas: num, minhas_atrasadas: num, dele: num, dele_atrasadas: num, feitas: num, total: num }), numero: Numero.nullable(), nota: numNulo, motivos: z.array(z.string()),
  sinal: z.enum(["parado", "atencao", "em_dia", "preparacao", "pausado", "encerrado"]),
});
export type ResumoCliente = z.infer<typeof Resumo>;
const DeParceiro = z.object({ id: z.string(), empresa: z.string(), logo: texto, parceiro: z.string(), consultor: Pessoa, fim: texto, tarefas: z.object({ total: num, feitas: num, atrasadas: num }) });
export type ClienteDeParceiro = z.infer<typeof DeParceiro>;
const Carteira = z.object({ integral: z.array(Resumo), de_parceiros: z.array(DeParceiro) });

const DoDia = z.object({ projeto: z.string(), empresa: z.string(), logo: texto, logo_url: texto, consultor: z.string() });
const Hoje = z.object({
  hoje: z.string(), clientes: num,
  reunioes: z.array(DoDia.extend({ id: z.string(), quando: z.string(), minutos: num, tipo: z.string(), titulo: texto, local: texto, dia: z.string(), preparo: z.object({ total: num, feitas: num }), pauta: z.boolean() })),
  fazer: z.array(DoDia.extend({ tipo: z.enum(["registrar", "resumo", "tarefa", "cobrar", "pedido", "marcar", "diagnostico", "plano", "medir"]), alvo: texto, titulo: z.string(), quando: texto, atrasada: z.boolean() })),
});
export type Hoje = z.infer<typeof Hoje>;

const Tarefa = z.object({
  id: z.string(), passo_id: texto, reuniao_id: texto, quem: z.enum(["consultor", "cliente", "juntos"]), momento: z.enum(["antes", "reuniao", "depois"]).nullable(), encontro: num.nullable(), titulo: z.string(), como_fazer: lista, para_o_cliente: texto,
  entregavel: texto, aulas: lista, responsavel: texto, prazo: texto, prazo_auto: z.boolean(), adiada: num, status: z.enum(["a_fazer", "fazendo", "feito"]), recado_cliente: texto, notas: texto, link: texto, ordem: num, concluida_em: texto, atrasada: z.boolean(),
});
export type Tarefa = z.infer<typeof Tarefa>;
const Reuniao = z.object({
  id: z.string(), tipo: z.enum(["abertura", "diagnostico", "plano", "sessao", "balanco", "encerramento"]), titulo: texto, quando: z.string(), minutos: num, local: texto, situacao: z.enum(["marcada", "realizada", "cancelada"]), pauta: lista, anotacoes: texto,
  participantes: texto, resumo: texto, decisoes: lista, gravacao_url: texto, resumo_enviado_em: texto,
});
export type Reuniao = z.infer<typeof Reuniao>;
const Passo = z.object({
  id: z.string(), n: num.nullable(), titulo: z.string(), pilar: num.nullable(), para_o_cliente: texto, situacao: z.enum(["depois", "agora", "feito", "fora"]), por_que: texto, inicio: texto, fim: texto, concluido_em: texto, ordem: num,
  tarefas: z.object({ total: num, feitas: num }),
});
export type PassoDoPlano = z.infer<typeof Passo>;
const NotaPilar = z.object({ nota: num.nullish(), sintoma: texto.optional(), causa: texto.optional(), evidencia: texto.optional(), hipotese: z.boolean().optional() });
export type NotaPilar = z.infer<typeof NotaPilar>;
const Diagnostico = z.object({ id: z.string(), data: z.string(), notas: z.record(NotaPilar), resumo: texto, decisoes: lista, alertas: lista, faltam: lista, publicado_em: texto });
export type Diagnostico = z.infer<typeof Diagnostico>;
const Registro = z.object({ id: z.string(), reuniao_id: texto, tipo: z.enum(["decisao", "problema", "documento", "nota", "diretoria", "ajuda", "pedido"]), texto: z.string(), url: texto, data: z.string(), resolvido_em: texto, cliente_ve: z.boolean(), autor: texto, created_at: z.string() });
export type Registro = z.infer<typeof Registro>;
const Contato = z.object({ nome: z.string().default(""), cargo: z.string().nullish(), telefone: z.string().nullish(), email: z.string().nullish() });
export type Contato = z.infer<typeof Contato>;
const Projeto = Resumo.extend({
  hoje: z.string(), meu: z.boolean(), objetivo: texto, contexto: texto, site: texto, pessoas: z.array(Contato), link_reuniao: texto, pasta_url: texto, encerrado_em: texto, situacao_motivo: texto, plano_publicado_em: texto,
  apoios: z.array(z.object({ id: z.string(), nome: z.string() })), tem_acesso: z.boolean(), passos_lista: z.array(Passo), tarefas_lista: z.array(Tarefa), reunioes: z.array(Reuniao), diagnosticos: z.array(Diagnostico), numeros: ListaNumeros, registros: z.array(Registro),
  pilares: z.array(z.object({ n: num, nome: z.string(), para_o_cliente: z.string() })),
});
export type Projeto = z.infer<typeof Projeto>;

const Material = z.object({ nome: z.string(), url: z.string(), tipo: z.string().nullish(), para_que: z.string().nullish() });
export type Material = z.infer<typeof Material>;
const materiais = z.array(Material).nullish().transform((v) => v ?? []);
const Indice = z.object({
  pilares: z.array(z.object({ n: num, nome: z.string(), para_o_cliente: z.string(), o_que_e: texto })),
  passos: z.array(z.object({ n: num, titulo: z.string(), pilar: num, objetivo: z.string(), aulas: num, vistas: num })),
  aulas: z.array(z.object({ codigo: z.string(), fase: num, fase_nome: z.string(), ordem: num, titulo: z.string(), segundos: num, resumo: z.string(), parou: numNulo, visto: z.boolean() })),
});
export type IndiceMetodo = z.infer<typeof Indice>;
const PassoMetodo = z.object({
  n: num, titulo: z.string(), pilar: num, pilar_nome: z.string(), objetivo: z.string(), para_o_cliente: z.string(),
  conteudo: z.object({ por_que: texto.optional(), pronto_quando: lista, pauta: lista, perguntas: lista, indicadores: lista, riscos: lista, materiais }),
  tarefas: z.array(z.object({ id: z.string(), encontro: num, titulo: z.string(), quem: z.enum(["consultor", "cliente", "juntos"]), momento: z.enum(["antes", "reuniao", "depois"]), como_fazer: lista, entregavel: texto, para_o_cliente: texto, aulas: lista, sugestao: z.boolean() })),
  aulas: z.array(z.object({ codigo: z.string(), titulo: z.string(), segundos: num, resumo: z.string(), visto: z.boolean() })), depende: z.array(z.object({ n: num, titulo: z.string() })), clientes: z.array(z.object({ id: z.string(), empresa: z.string() })),
});
export type PassoMetodo = z.infer<typeof PassoMetodo>;
const Aula = z.object({
  codigo: z.string(), fase: num, fase_nome: z.string(), ordem: num, titulo: z.string(), vimeo_id: z.string(), vimeo_h: texto, segundos: num, resumo: z.string(), parou: numNulo, visto: z.boolean(), nota: texto, anterior: texto, proxima: texto,
  conteudo: z.object({ quando_usar: texto.optional(), ideias: lista, faca: lista, perguntas: lista, entregaveis: lista, ferramentas: lista, erros: lista, numeros: z.array(z.object({ regra: z.string(), trecho: z.string().nullish() })).nullish().transform((v) => v ?? []), materiais }),
  passos: z.array(z.object({ n: num, titulo: z.string() })),
});
export type Aula = z.infer<typeof Aula>;
const Consultor = z.object({
  id: z.string(), nome: z.string(), foto: texto, eu: z.boolean(), ativos: num.optional(), sinais: z.record(num).optional(), reunioes_30: num.optional(), atrasadas: num.optional(), aulas_vistas: num.optional(), aulas: num.optional(), ultima_aula: texto.optional(),
  ajuda: z.array(z.object({ id: z.string(), projeto: z.string(), empresa: z.string(), texto: z.string(), data: z.string() })).optional(),
});
export type Consultor = z.infer<typeof Consultor>;

export const CHAVE = "carteira";
const ler = async <T extends z.ZodTypeAny>(esquema: T, funcao: string, args?: object): Promise<z.output<T>> => esquema.parse(ok<unknown>(await supabase.rpc(funcao as never, args as never)));
export const chamar = async (funcao: string, args?: object) => ok<any>(await supabase.rpc(funcao as never, args as never));

/** Só o consultor da Wise e a Diretoria */
export const usePodeCarteira = () => { const { perfil } = useAuth(); return temCarteira(perfil); };
export const useCarteira = () => { const pode = usePodeCarteira(); return useQuery({ queryKey: [CHAVE, "lista"], enabled: pode, queryFn: () => ler(Carteira, "carteira_lista") }); };
export const useHoje = (consultor?: string) => { const pode = usePodeCarteira(); return useQuery({ queryKey: [CHAVE, "hoje", consultor ?? ""], enabled: pode, queryFn: () => ler(Hoje, "carteira_hoje", { p_consultor: consultor ?? null }) }); };
export const useProjeto = (id: string | undefined) => { const pode = usePodeCarteira(); return useQuery({ queryKey: [CHAVE, "projeto", id], enabled: pode && !!id, queryFn: () => ler(Projeto.nullable(), "carteira_projeto", { p_projeto: id }) }); };
const PreviaDaReuniao = z.object({ assuntos: lista, previa: z.object({ id: z.string(), titulo: z.string(), minutos: num.nullable() }).nullable(), escolha: z.enum(["etapa", "escolhida", "nenhuma"]), opcoes: z.array(z.object({ id: z.string(), titulo: z.string(), minutos: num.nullable() })) });
/** O assunto e a aula do Wise Hub que o cliente vê antes de uma reunião (migração 116) */
export const usePrevia = (reuniao: string) => { const pode = usePodeCarteira(); return useQuery({ queryKey: [CHAVE, "previa", reuniao], enabled: pode, queryFn: () => ler(PreviaDaReuniao, "carteira_previa", { p_reuniao: reuniao }) }); };
export const useMetodo = (ativo = true) => { const pode = usePodeCarteira(); return useQuery({ queryKey: [CHAVE, "metodo"], enabled: pode && ativo, staleTime: 5 * 60_000, queryFn: () => ler(Indice, "metodo_indice") }); };
export const usePasso = (n: number | null | undefined) => { const pode = usePodeCarteira(); return useQuery({ queryKey: [CHAVE, "metodo", "passo", n], enabled: pode && !!n, queryFn: () => ler(PassoMetodo.nullable(), "metodo_passo", { p_n: n }) }); };
export const useAula = (codigo: string | undefined) => { const pode = usePodeCarteira(); return useQuery({ queryKey: [CHAVE, "metodo", "aula", codigo], enabled: pode && !!codigo, queryFn: () => ler(Aula.nullable(), "metodo_aula", { p_codigo: codigo }) }); };
export const useConsultores = (ativo = true) => { const pode = usePodeCarteira(); return useQuery({ queryKey: [CHAVE, "consultores"], enabled: pode && ativo, queryFn: () => ler(z.array(Consultor), "carteira_consultores") }); };

/** Toda gravação da carteira: roda, atualiza as telas e avisa se deu errado */
export function useGravar<A = void>(fazer: (a: A) => Promise<unknown>, depois?: () => void) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fazer, onSuccess: () => { void qc.invalidateQueries({ queryKey: [CHAVE] }); depois?.(); }, onError: toastErro });
}
type Tabela = "carteira_projetos" | "carteira_tarefas" | "carteira_reunioes" | "carteira_numeros" | "carteira_registros" | "carteira_diagnosticos" | "carteira_passos";
/** Muda uma linha. Se nada mudou, a linha não é da pessoa: avisa em vez de fingir que gravou */
export async function mudar(tabela: Tabela, id: string, campos: object) {
  const linhas = ok<{ id: string }[]>(await supabase.from(tabela as never).update(campos as never).eq("id", id).select("id"));
  if (!linhas?.length) throw new Error("Não foi possível salvar: este item não está mais disponível para você.");
}
export async function criar(tabela: Tabela, campos: object) { ok(await supabase.from(tabela as never).insert(campos as never)); }
export async function apagar(tabela: Tabela, id: string) { ok(await supabase.from(tabela as never).delete().eq("id", id)); }

/** Guarda até onde a pessoa viu a aula, de 10 em 10 segundos, ao pausar e ao sair */
export function useGuardarAula(codigo: string | undefined) {
  const qc = useQueryClient();
  const agora = useRef<{ s: number; guardado: number } | null>(null);
  const descarregar = useCallback(() => {
    const a = agora.current;
    if (!codigo || !a || a.s === a.guardado) return;
    a.guardado = a.s;
    void supabase.rpc("metodo_estudar" as never, { p_codigo: codigo, p: { segundos: a.s } } as never);
  }, [codigo]);
  useEffect(() => {
    agora.current = null;
    window.addEventListener("pagehide", descarregar);
    return () => { window.removeEventListener("pagehide", descarregar); descarregar(); };
  }, [descarregar]);
  return {
    aoAvancar: useCallback((segundos: number, _d: number | null, ja?: boolean) => {
      const s = Math.floor(segundos);
      agora.current ??= { s, guardado: 0 };
      agora.current.s = s;
      if (ja || Math.abs(s - agora.current.guardado) >= 10) descarregar();
    }, [descarregar]),
    aoTerminar: useCallback(() => {
      if (codigo) void supabase.rpc("metodo_estudar" as never, { p_codigo: codigo, p: { visto: true } } as never).then(() => qc.invalidateQueries({ queryKey: [CHAVE, "metodo"] }));
    }, [codigo, qc]),
  };
}
