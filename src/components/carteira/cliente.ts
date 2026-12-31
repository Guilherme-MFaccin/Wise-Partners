import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ok, toastErro } from "@/lib/erros";

// A consultoria integral do lado do cliente (migração 115). As funções do banco já deixam de fora tudo o que é interno do consultor.
const num = z.coerce.number();
const numNulo = z.union([z.number(), z.string()]).nullable().transform((v) => (v === null || v === "" ? null : Number(v)));
const texto = z.string().nullable();
const lista = z.array(z.string()).nullish().transform((v) => v ?? []);
// A aula do Wise Hub que prepara a empresa para um assunto (migração 116). Nunca é uma aula do método
export const Previa = z.object({ id: z.string(), slug: z.string(), titulo: z.string(), minutos: num.nullable(), capa: texto, capa_url: texto });
export type Previa = z.infer<typeof Previa>;
const Minha = z.object({
  hoje: z.string(), empresa: z.string(), situacao: z.enum(["ativo", "pausado", "encerrado"]), inicio: texto, objetivo: texto, cadencia: texto, administra: z.boolean(),
  consultor: z.object({ nome: z.string(), email: texto, telefone: texto, foto: texto }).nullable(),
  proxima: z.object({ quando: z.string(), minutos: num, titulo: texto, tipo: z.string(), pauta: lista, local: texto, id: z.string().optional(), assuntos: lista, previa: Previa.nullish(), levar: num.default(0) }).nullable(),
  depois: z.array(z.object({ id: z.string(), quando: z.string(), tipo: z.string(), titulo: texto, assuntos: lista })).default([]),
  pedidos: z.array(z.object({ id: z.string(), texto: z.string(), meu: z.boolean() })).default([]),
  tarefas: z.array(z.object({ id: z.string(), titulo: z.string(), texto, responsavel: texto, prazo: texto, status: z.enum(["a_fazer", "fazendo", "feito"]), juntos: z.boolean(), entregavel: texto, link: texto, recado: texto, concluida_em: texto, atrasada: z.boolean() })),
  plano: z.array(z.object({ id: z.string(), titulo: z.string(), situacao: z.enum(["agora", "depois", "feito"]), inicio: texto, fim: texto, concluido_em: texto, previa: Previa.nullish() })).nullable(),
  diagnostico: z.object({ data: z.string(), resumo: texto, decisoes: lista, primeiro: texto, pilares: z.array(z.object({ nome: z.string(), nota: num.nullable(), antes: num.nullable(), sintoma: texto })).nullable().transform((v) => v ?? []) }).nullable(),
  reunioes: z.array(z.object({ id: z.string(), quando: z.string(), titulo: texto, tipo: z.string(), resumo: texto, decisoes: lista })),
  numeros: z.array(z.object({ id: z.string(), nome: z.string(), unidade: z.string(), direcao: z.enum(["subir", "descer"]), base: numNulo, meta: numNulo, meta_ate: texto, principal: z.boolean(), cliente_preenche: z.boolean(), atual: numNulo, medido_em: texto, variacao: numNulo, pct: numNulo, medir: z.boolean(), serie: z.array(z.object({ mes: z.string(), valor: num })) })),
  documentos: z.array(z.object({ id: z.string(), texto: z.string(), url: texto, data: z.string() })),
});
export type MinhaConsultoria = z.infer<typeof Minha>;
export type MinhaTarefa = MinhaConsultoria["tarefas"][number];

const CHAVE = "minha-consultoria-integral";
export const useTemConsultoria = (ativo = true) => useQuery({ queryKey: [CHAVE, "tem"], enabled: ativo, staleTime: 5 * 60_000, queryFn: async () => {
  // Site novo com o banco ainda sem a migração 115: o menu segue como estava
  const { data, error } = await supabase.rpc("tem_consultoria_integral" as never);
  return error ? false : !!data;
} });
export const useMinhaIntegral = () => useQuery({ queryKey: [CHAVE], queryFn: async () => Minha.nullable().parse(ok<unknown>(await supabase.rpc("minha_consultoria_integral" as never))) });
export function useMinhaGravacao<A>(funcao: string, args: (a: A) => object, depois?: () => void) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (a: A) => ok(await supabase.rpc(funcao as never, args(a) as never)), onSuccess: () => { void qc.invalidateQueries({ queryKey: [CHAVE] }); depois?.(); }, onError: toastErro });
}
