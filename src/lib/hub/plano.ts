// Conteúdo do plano (planos_empresa.conteudo), de 3 meses no padrão ou de 6 quando a consultoria pedir. O formato é o da seção 7 do prompt de planejamento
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
  aulas_sem_catalogo?: string;
};

type Hipotese = { texto: string; confirma?: string };
type TextoFonte = { texto: string; fonte?: string; hipotese?: boolean };

export type PlanoConteudo = {
  capa?: { titulo?: string; cliente?: string; parceiro?: string; assinatura?: string; metodologia?: string; data_reuniao?: string; data_entrega?: string; inicio_plano?: string; fim_plano?: string };
  como_ler?: string;
  sumario_executivo?: { texto?: string; tese?: string; estagio?: string; tres_maiores_riscos?: string[]; o_que_os_3_meses_resolvem?: string };
  tese?: {
    titulo?: string; paragrafos?: string[]; hipoteses?: Hipotese[];
    motor?: { elo: string; descricao?: string; valor?: number | null; valor_texto?: string; unidade?: string; nota?: string; fonte?: string; status?: string }[];
    receita_base?: { descricao?: string; valor_texto?: string };
    motor_rodape?: string;
    sensibilidade?: { elo: string; efeito_percentual?: number | null; efeito_receita?: number | null; destaque?: boolean }[];
    sensibilidade_titulo?: string; titulo_grafico_sensibilidade?: string; sensibilidade_leitura?: string;
    dinheiro_na_mesa_resumo?: string;
    dinheiro_na_mesa?: { vazamento: string; calculo?: string; valor?: number | null; valor_texto?: string; unidade?: string; fonte?: string; pendente?: boolean }[];
    capacidade?: string; qualidade_da_receita?: string; referencia_mercado?: string;
  };
  decisoes_criticas_resumo?: string;
  decisoes_criticas?: { decisao: string; quem_decide?: string; por_que_agora?: string; se_nao_decidir_em_30_dias?: string; evidencia?: string; fonte?: string }[];
  antes_do_recesso?: string[];
  antes_do_recesso_titulo?: string;
  gargalos?: {
    resumo?: string; leitura_arvore?: string;
    tabela?: { sintoma: string; causa_raiz?: string; categoria?: string; confianca?: string; evidencia?: string; fonte?: string }[];
    arvore?: {
      sintomas?: { id: string; texto: string }[];
      causas_intermediarias?: { id: string; texto: string; explica?: string[] }[];
      causas_raiz?: { id: string; texto: string; categoria?: string; confianca?: string; hipotese?: boolean; explica?: string[] }[];
    };
    analise_causas?: { causa_raiz: string; por_que_e_causa?: string; sintomas_que_explica?: string; se_tratar_so_sintomas?: string }[];
  };
  dito_x_dados?: {
    resumo?: string;
    divergencias?: { tema: string; versao_reuniao?: string; versao_dados?: string; leitura?: string; fontes?: string }[];
    hipoteses?: Hipotese[];
    passar_a_medir?: string[]; passar_a_medir_leitura?: string;
  };
  // Questionário v2 (18/12/2026): os 3 pontos que travam, a grade 5x5, a meta em escada e as hipóteses usadas
  tres_pontos?: { ordem: number; pilar: string; titulo: string; nota: number | null; angulo: string; sintoma: string; causa_provavel: string;
    numeros: string[]; consequencia: string; por_que: string }[];
  meta_escada?: { base_mensal: number; meta_anual: number | null; escada: { mes: string; valor: number }[]; total_escada: number;
    crescimento_mes: number; hipotese: boolean; leitura: string } | null;
  hipoteses?: string[];
  pilares?: { escala?: number; radar?: { pilar: string; nota: number }[]; frase_do_radar?: string; media?: number | null; estagio?: string; resumo?: string;
    grade?: { pilar: string; notas: { angulo: string; nota: number | null }[] }[]; angulos?: { angulo: string; nota: number | null }[];
    pilar_que_limita?: string; por_que_limita?: string;
    detalhe?: { pilar: string; nota: number; significado?: string; confianca?: string; justificativa?: TextoFonte[]; proximo_nivel?: string[];
      risco_atual?: string; blocos?: string[]; hipotese?: string | null }[] };
  prioridades_resumo?: string; prioridades_leitura?: string;
  prioridades?: { ordem: number; titulo: string; o_que_fazer?: string; causas_raiz?: string[]; impacto?: number; esforco?: number; risco_nao_fazer?: number;
    quando?: string; impacto_esperado?: string; se_nao_fizer?: string; justificativa_da_ordem?: string }[];
  arquitetura?: { titulo?: string; colunas?: { nome: string; itens: string[] }[]; dependencias?: { de: string; para: string; motivo?: string }[]; logica?: string };
  roteiro_resumo?: string;
  roteiro?: MesPlano[];
  depois_do_horizonte?: { frente: string; por_que_depois?: string }[];
  trilha_resumo?: string;
  trilha_aulas?: { ordem: number; codigo?: string; titulo: string; pilar?: string; quem_assiste?: string; mes?: number; minutos?: number; por_que_agora?: string; entregavel?: string; acao_ligada?: string }[];
  como_estudar?: string;
  trilha_proxima_etapa?: string[];
  sem_aula_no_catalogo?: string;
  indicadores?: { resumo?: string; leitura?: string; arvore?: { resultado?: string[]; conversao?: string[]; atividade?: string[] };
    tabela?: { indicador: string; formula?: string; linha_base?: number | null; linha_base_texto?: string; unidade?: string; fonte_linha_base?: string;
      meta_mes3?: number | null; meta_mes3_texto?: string; meta_mes6?: number | null; meta_mes6_texto?: string; frequencia?: string; fonte_dados?: string; responsavel?: string }[] };
  rituais_resumo?: string;
  rituais?: { nome: string; frequencia?: string; objetivo?: string; pauta?: string[]; duracao_min?: number; participantes?: string[]; indicadores?: string[]; entregavel?: string }[];
  alertas_resumo?: string;
  alertas?: { grupo?: string; risco: string; evidencia?: string; hipotese?: boolean; sinal_alerta?: string; resposta?: string; probabilidade?: string; impacto?: string }[];
  dados_ausentes?: { resumo?: string; tabela?: { dado: string; por_que_importa?: string; decisao_comprometida?: string; onde_buscar?: string; prazo_sugerido?: string }[];
    perguntas_proxima_conversa?: { pilar?: string; pergunta: string }[] };
  onde_trava?: { resumo?: string; frentes?: { frente: string; mes?: string; complexidade?: string; por_que_trava?: string }[]; proximos_passos?: string };
  acompanhamento?: { quando: string; gatilho?: string; acoes_ligadas?: string[]; mensagem: string }[];
  anexos?: { fontes?: { insumo: string; detalhe?: string; data?: string }[]; formulas_usadas?: { indicador: string; formula: string }[] };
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
  // 01/2027 (migração 105): quando começa, no cronograma, e o objetivo que ela move
  inicio?: string | null;
  objetivo_id?: string | null;
  prazo: string | null;
  esforco: "baixo" | "medio" | "alto" | null;
  horas: number | null;
  status: StatusTarefa;
  aula_codigo: string | null;
  conteudo_id: string | null;
  // 16/12/2026: escrita pela Wise (origem "wise") ou pela IA; com o trecho da aula a assistir quando houver
  sugestao: { passos: string[]; mensagem?: string | null; origem?: "wise" | "ia" | null; assistir?: string | null } | null;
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

/** Quantos meses o plano cobre: o maior mês do roteiro, ou 3 quando o roteiro ainda não existe */
export function mesesDoPlano(c?: PlanoConteudo | null) {
  const meses = (c?.roteiro ?? []).map((m) => m.mes).filter((m) => Number.isFinite(m));
  return meses.length ? Math.max(3, ...meses) : 3;
}
