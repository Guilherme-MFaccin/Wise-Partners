// Chamadas do questionário v2 (Diagnóstico 360 em autopreenchimento) à função de borda cliente-parceiro.
import type { Marca } from "@/lib/marca";
import { enviarCliente, sessaoVisita } from "@/lib/landing";
import type { Questionario, Respostas, Resposta } from "@shared/diagnostico360";

export type CarregadoV2 = {
  empresa: string; nome: string; email: string; whatsapp: string; faixa: string; caminho: "solo" | "lead";
  respostas: Respostas; etapa: string | null; versao: string; config: Questionario; concluido: boolean; conta: boolean;
  pesquisa: boolean | null; autoriza_parceiro: boolean; plano_id: string | null; codigo: string; iniciado: boolean;
  situacao_email: "nova" | "cliente" | "outra"; email_curto: string; whatsapp_curto: string; marca: Marca | null; resend: boolean;
};

export const carregarV2 = (id: string, chave: string) => enviarCliente<CarregadoV2>({ acao: "v2_carregar", id, chave });

export const salvarV2 = (id: string, chave: string, respostas: Record<string, Resposta>, etapa?: string | null, pesquisa?: boolean | null) =>
  enviarCliente<{ ok: true; em: string }>({ acao: "v2_salvar", id, chave, respostas, etapa: etapa ?? null, pesquisa: pesquisa ?? null });

export function eventoV2(id: string, chave: string, tipo: string, etapa?: string | null, segundos?: number) {
  void enviarCliente({ acao: "evento", id, chave, tipo, etapa: etapa ?? null, segundos: segundos == null ? null : Math.round(segundos), sessao: sessaoVisita() })
    .catch(() => {});
}

export const enviarCodigo = (id: string, chave: string) =>
  enviarCliente<{ ok: true; email: string | null; whatsapp: string | null }>({ acao: "enviar_codigo", id, chave });

export type Concluido = { ok: true; conta?: "criada" | "confirmar" | "existente"; email?: string; token_hash?: string | null; lead?: boolean };
export const concluirV2 = (id: string, chave: string, o: { codigo?: string; senha?: string }) =>
  enviarCliente<Concluido>({ acao: "v2_concluir", id, chave, ...o });

export const urlEnvio = (id: string, chave: string, item: string, nome: string) =>
  enviarCliente<{ caminho: string; token: string; url: string }>({ acao: "upload_url", id, chave, item, nome });

export const comparacao = (id: string, chave: string) =>
  enviarCliente<{ disponivel: boolean; n: number; pilares?: Record<string, number> }>({ acao: "comparacao", id, chave });

export type Reavaliacao = { id: string; respostas: Respostas; resultado: unknown; concluida_em: string | null; created_at: string };
export const reavaliacaoCarregar = (id: string, chave: string) =>
  enviarCliente<{ antes: unknown; respostas_antes: Respostas; reavaliacoes: Reavaliacao[] }>({ acao: "reavaliacao_carregar", id, chave });
export const reavaliacaoSalvar = (id: string, chave: string, respostas: Respostas, concluir = false) =>
  enviarCliente<{ id: string; respostas: Respostas; concluida: boolean }>({ acao: "reavaliacao_salvar", id, chave, respostas, concluir });

export const trocarEmailV2 = (id: string, chave: string, email: string) =>
  enviarCliente<{ situacao: "nova" | "cliente" | "outra"; email: string }>({ acao: "trocar_email", id, chave, email });
