// Conteúdo do plano de 3 meses (planos_empresa.conteudo). O formato é o da seção 7 do prompt de planejamento
// (guardado no banco, em prompts_ia); o plano por regras (empresa fora do perfil, sem IA) usa as mesmas chaves.
// Toda chave pode faltar num plano antigo ou editado: a tela trata cada uma como opcional.

export type Acao = {
  id: string;
  titulo: string;
  o_que_produzir?: string;
  responsavel_cargo?: string;
  prazo?: string;
  esforco?: "baixo" | "medio" | "alto";
  horas_estimadas?: number | null;
  criterio_pronto?: string;
  aula?: string | null;
  sem_aula_no_catalogo?: boolean;
  pilar?: string;
  prioridade?: number;
  depende_de?: string[];
};

export type MesPlano = {
  mes: number;
  inicio?: string;
  fim?: string;
  tema?: string;
  objetivo_de_negocio?: string;
  frentes: { nome: string; acoes: Acao[] }[];
  ritual?: string;
  indicadores_saida?: string[];
  ponto_verificacao?: { condicoes?: string[]; se_nao_atingir?: string };
  sinais_alerta?: string[];
  complexidade?: { nivel?: string; motivo?: string };
};

export type PlanoConteudo = {
  capa?: { titulo?: string; cliente?: string; parceiro?: string; assinatura?: string; metodologia?: string; inicio_plano?: string; fim_plano?: string };
  como_ler?: string;
  sumario_executivo?: { texto?: string; tese?: string; estagio?: string; tres_maiores_riscos?: string[]; o_que_os_3_meses_resolvem?: string };
  tese?: { paragrafos?: string[]; dinheiro_na_mesa?: { vazamento: string; calculo?: string; valor?: number | null; unidade?: string; fonte?: string; pendente?: boolean }[] };
  decisoes_criticas?: { decisao: string; quem_decide?: string; por_que_agora?: string; se_nao_decidir_em_30_dias?: string }[];
  gargalos?: { tabela?: { sintoma: string; causa_raiz?: string; categoria?: string; confianca?: string; evidencia?: string }[];
    arvore?: { causas_raiz?: { id: string; texto: string; confianca?: string; hipotese?: boolean }[] } };
  pilares?: { radar?: { pilar: string; nota: number }[]; frase_do_radar?: string; media?: number | null; estagio?: string; pilar_que_limita?: string;
    detalhe?: { pilar: string; nota: number; significado?: string; proximo_nivel?: string[]; risco_atual?: string }[] };
  prioridades?: { ordem: number; titulo: string; o_que_fazer?: string; impacto_esperado?: string; se_nao_fizer?: string; justificativa_da_ordem?: string }[];
  roteiro?: MesPlano[];
  depois_do_horizonte?: { frente: string; por_que_depois?: string }[];
  trilha_aulas?: { ordem: number; codigo?: string; titulo: string; quem_assiste?: string; mes?: number; por_que_agora?: string; entregavel?: string; acao_ligada?: string }[];
  como_estudar?: string;
  indicadores?: { tabela?: { indicador: string; formula?: string; linha_base?: number | null; unidade?: string; meta_mes3?: number | null; frequencia?: string; responsavel?: string }[] };
  rituais?: { nome: string; frequencia?: string; objetivo?: string; pauta?: string[]; duracao_min?: number; participantes?: string[] }[];
  alertas?: { grupo?: string; risco: string; sinal_alerta?: string; resposta?: string; probabilidade?: string; impacto?: string }[];
  dados_ausentes?: { tabela?: { dado: string; por_que_importa?: string; onde_buscar?: string }[] };
  onde_trava?: { frentes?: { frente: string; complexidade?: string; por_que_trava?: string }[]; proximos_passos?: string };
  acompanhamento?: { quando: string; gatilho?: string; acoes_ligadas?: string[]; mensagem: string }[];
  resumo_consultor?: { tese?: string; decisoes?: string[]; dados_ausentes_que_mais_pesam?: string[]; pontos_para_a_segunda_reuniao?: string[] };
};

export type Conferencia = {
  pode_produzir: boolean;
  faltando_obrigatorio: string[];
  dados_ausentes: { bloco?: string; dado: string; efeito?: string }[];
  perguntas_ao_consultor: string[];
};

export type SituacaoPlano = "gerando" | "rascunho" | "publicado" | "arquivado" | "erro";

export type PlanoEmpresa = {
  id: string;
  parceiro_id: string | null;
  indicacao_id: string | null;
  cadastro_id: string | null;
  origem: "solo" | "consultoria";
  situacao: SituacaoPlano;
  etapa_ia: "conferencia" | "plano" | null;
  conferencia: Conferencia | null;
  conteudo: PlanoConteudo | null;
  feito_por: "ia" | "regras" | "consultor" | null;
  erro: string | null;
  inicio: string | null;
  fim: string | null;
  gerado_em: string | null;
  publicado_em: string | null;
  created_at: string;
  updated_at: string;
};

export type StatusTarefa = "a_fazer" | "fazendo" | "feito";
export type TarefaEmpresa = {
  id: string;
  plano_id: string | null;
  parceiro_id: string;
  acao_id: string | null;
  mes: number | null;
  frente: string | null;
  titulo: string;
  o_que_produzir: string | null;
  criterio_pronto: string | null;
  responsavel_cargo: string | null;
  responsavel_nome: string | null;
  responsavel_perfil_id: string | null;
  prazo: string | null;
  esforco: "baixo" | "medio" | "alto" | null;
  horas: number | null;
  status: StatusTarefa;
  aula_codigo: string | null;
  conteudo_id: string | null;
  sugestao: { passos: string[]; mensagem?: string | null } | null;
  sugestao_em: string | null;
  concluida_em: string | null;
  ordem: number;
  created_at: string;
};

export const ROTULO_STATUS: Record<StatusTarefa, string> = { a_fazer: "A fazer", fazendo: "Fazendo", feito: "Feito" };
export const ROTULO_ESFORCO = { baixo: "Esforço baixo", medio: "Esforço médio", alto: "Esforço alto" } as const;

export type Acompanhamento = {
  id: string;
  plano_id: string;
  indicacao_id: string | null;
  quando: string;
  gatilho: string | null;
  acoes_ligadas: string[];
  mensagem: string;
  situacao: "pendente" | "enviada" | "pulada";
  tarefa_id: string | null;
  enviada_em: string | null;
};
