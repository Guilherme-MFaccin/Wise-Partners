import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { docxParaPdf, type DadosQuadro, type TipoContrato } from "@/lib/contrato";

// Contrato assinado pelo parceiro no portal (05/12/2026, migração 59).
// O parceiro deixa os dados da empresa, lê o contrato montado com eles e marca "Li e concordo com os termos do contrato".

export const FRASE_ACEITE = "Li e concordo com os termos do contrato";

export type AceiteContrato = {
  id: string; nome: string; email: string; aceito_em: string; caminho_pdf: string; caminho_docx: string | null;
  hash_pdf: string; dados: DadosQuadro; tipo: TipoContrato; frase: string; ip: string | null;
};
export type ContratoDoParceiro = {
  precisa: boolean;
  tipo: TipoContrato;
  empresa: string;
  sugestao: DadosQuadro;
  quadro: { id: string; versao: number; dados: DadosQuadro; em: string } | null;
  falta_wise: string[];
  aceite: AceiteContrato | null;
};

export const CHAVE_CONTRATO = ["contrato-parceiro"];

export function useContratoParceiro(ativo = true) {
  return useQuery({
    queryKey: CHAVE_CONTRATO,
    enabled: ativo,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("contrato_do_parceiro" as any);
      if (error) throw error;
      return data as unknown as ContratoDoParceiro;
    },
  });
}

// O que o parceiro preenche, na linguagem dele. Os mesmos campos que o servidor confere (_contrato_falta_parceiro).
export type CampoParceiro = {
  chave: string; rotulo: string; ajuda?: string; tipo: "texto" | "numero" | "longo" | "opcao";
  opcoes?: { valor: string; rotulo: string; detalhe?: string }[];
  visivel?: (d: DadosQuadro) => boolean;
  largo?: boolean; autoComplete?: string; inputMode?: "numeric" | "decimal";
};
export type GrupoCampos = { titulo: string; descricao?: string; campos: CampoParceiro[] };

export const CAMPOS_PARCEIRO: Record<TipoContrato, GrupoCampos[]> = {
  comercial: [
    {
      titulo: "Sua empresa",
      descricao: "Como a empresa aparece no contrato.",
      campos: [
        { chave: "razao_social", rotulo: "Razão social", tipo: "texto", largo: true, autoComplete: "organization" },
        { chave: "cnpj", rotulo: "CNPJ", tipo: "texto", inputMode: "numeric", ajuda: "Os 14 números, com ou sem pontos" },
        { chave: "categoria_prateleira", rotulo: "Categoria na Comunidade", tipo: "texto", ajuda: "Ex.: ERP, CRM, BI" },
        { chave: "endereco", rotulo: "Endereço da sede", tipo: "texto", largo: true, autoComplete: "street-address" },
        { chave: "responsavel_parceiro", rotulo: "Quem cuida da parceria na sua empresa", tipo: "texto", autoComplete: "name" },
        { chave: "carteira_icp", rotulo: "Clientes da sua carteira no perfil da Wise", tipo: "numero", inputMode: "numeric",
          ajuda: "Indústrias e empresas que a Wise atende. O número define o nível de entrada da parceria." },
      ],
    },
    {
      titulo: "Comissão que a sua empresa paga à Wise",
      descricao: "Quando a Wise indica um cliente que fecha com vocês.",
      campos: [
        { chave: "comissao_modo", rotulo: "Como a comissão é paga", tipo: "opcao", largo: true, opcoes: [
          { valor: "instrumento", rotulo: "Pelo programa de parceiros da minha empresa", detalhe: "A regra que vocês já usam com outros parceiros" },
          { valor: "percentual", rotulo: "Por um percentual combinado aqui", detalhe: "Vocês informam o percentual, a base e quando pagam" },
        ] },
        { chave: "instrumento_parceiro", rotulo: "Programa de parceiros", tipo: "texto", largo: true,
          ajuda: "Nome do programa e a comissão que ele paga", visivel: (d) => d.comissao_modo === "instrumento" },
        { chave: "comissao_parceiro_percentual", rotulo: "Percentual (%)", tipo: "numero", inputMode: "decimal", visivel: (d) => d.comissao_modo === "percentual" },
        { chave: "comissao_parceiro_base", rotulo: "Base de cálculo", tipo: "texto", ajuda: "Ex.: primeira mensalidade", visivel: (d) => d.comissao_modo === "percentual" },
        { chave: "comissao_parceiro_condicao", rotulo: "Quando paga", tipo: "texto", largo: true,
          ajuda: "Ex.: após a compensação do primeiro pagamento", visivel: (d) => d.comissao_modo === "percentual" },
        { chave: "exigencias_solucao", rotulo: "O programa de vocês exige algo da Wise?", tipo: "longo", largo: true,
          ajuda: "Ex.: cadastro prévio, CNAE. Escreva \"Não há\" quando não houver." },
      ],
    },
  ],
  institucional: [
    {
      titulo: "Sua instituição",
      descricao: "Como a instituição aparece no contrato.",
      campos: [
        { chave: "nome_instituicao", rotulo: "Nome da instituição", tipo: "texto", largo: true, autoComplete: "organization" },
        { chave: "natureza_juridica", rotulo: "Natureza jurídica", tipo: "opcao", largo: true, opcoes: [
          { valor: "privada", rotulo: "Privada" }, { valor: "publica", rotulo: "Pública" }, { valor: "paraestatal", rotulo: "Paraestatal" },
        ] },
        { chave: "cnpj", rotulo: "CNPJ", tipo: "texto", inputMode: "numeric", ajuda: "Os 14 números, com ou sem pontos" },
        { chave: "representante", rotulo: "Representante legal", tipo: "texto", autoComplete: "name" },
        { chave: "endereco", rotulo: "Endereço da sede", tipo: "texto", largo: true, autoComplete: "street-address" },
        { chave: "responsavel_instituicao", rotulo: "Quem cuida da parceria na instituição", tipo: "texto", autoComplete: "name" },
      ],
    },
    {
      titulo: "A cooperação",
      campos: [
        { chave: "perfil", rotulo: "Perfil da instituição", tipo: "opcao", largo: true, opcoes: [
          { valor: "ecossistema", rotulo: "Ecossistema", detalhe: "Reúne empresas de um setor ou região" },
          { valor: "convocador", rotulo: "Convocador", detalhe: "Chama as empresas para eventos e programas" },
          { valor: "viveiro", rotulo: "Viveiro", detalhe: "Incuba ou acelera empresas" },
          { valor: "vitrine", rotulo: "Vitrine", detalhe: "Divulga soluções para o público dela" },
        ] },
        { chave: "empresas_convocadas_icp", rotulo: "Empresas que a instituição pode convocar no perfil da Wise", tipo: "numero", inputMode: "numeric", largo: true,
          ajuda: "Uma estimativa: indústrias e empresas que a Wise atende" },
        { chave: "contrapartidas_instituicao", rotulo: "O que a instituição oferece na parceria", tipo: "longo", largo: true,
          ajuda: "Ex.: divulgar aos associados, ceder espaço para encontros" },
        { chave: "instrumento_modo", rotulo: "A instituição tem regra própria para parcerias?", tipo: "opcao", largo: true, opcoes: [
          { valor: "sem", rotulo: "Não há" }, { valor: "com", rotulo: "Há regra ou instrumento próprio" },
        ] },
        { chave: "instrumento_instituicao", rotulo: "Qual é a regra ou instrumento", tipo: "texto", largo: true, visivel: (d) => d.instrumento_modo === "com" },
      ],
    },
  ],
};

export const camposDoParceiro = (tipo: TipoContrato) => CAMPOS_PARCEIRO[tipo].flatMap((g) => g.campos);

// O que ainda está vazio (os campos visíveis são todos obrigatórios)
export function faltaParceiro(tipo: TipoContrato, d: DadosQuadro) {
  return camposDoParceiro(tipo).filter((c) => (!c.visivel || c.visivel(d)) && String(d[c.chave] ?? "").trim() === "");
}

export function useSalvarDadosContrato() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dados: DadosQuadro) => {
      const { data, error } = await supabase.rpc("contrato_salvar_dados" as any, { p_dados: dados });
      if (error) throw error;
      return data as unknown as { quadro_id: string; tipo: TipoContrato; dados: DadosQuadro; falta_wise: string[] };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_CONTRATO }),
  });
}

async function sha256(bytes: Uint8Array) {
  const h = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const TIPO_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Li e concordo: gera o PDF com o registro do aceite, grava o PDF e o Word na pasta da empresa e registra o aceite.
export async function assinarContrato(o: {
  parceiroId: string; quadroId: string; docx: Uint8Array; modelo: string; nome: string; email: string; empresa: string; quando: string;
}) {
  const pdf = await docxParaPdf(o.docx, { aceite: { nome: o.nome, email: o.email, empresa: o.empresa, quando: o.quando, frase: FRASE_ACEITE } });
  const hash = await sha256(pdf);
  const base = `${o.parceiroId}/contratos/aceite-${crypto.randomUUID()}`;
  const up = await supabase.storage.from("documentos").upload(`${base}.pdf`, new Blob([pdf], { type: "application/pdf" }), { contentType: "application/pdf" });
  if (up.error) throw up.error;
  // O Word é o mesmo texto, para a tela mostrar o contrato como foi aceito; se não subir, o aceite segue só com o PDF
  const upDocx = await supabase.storage.from("documentos").upload(`${base}.docx`, new Blob([o.docx], { type: TIPO_DOCX }), { contentType: TIPO_DOCX });
  const { data, error } = await supabase.rpc("contrato_aceitar" as any, {
    p_quadro: o.quadroId, p_caminho_pdf: `${base}.pdf`, p_hash: hash, p_modelo: o.modelo, p_frase: FRASE_ACEITE,
    p_caminho_docx: upDocx.error ? null : `${base}.docx`,
  });
  if (error) throw error;
  return data as unknown as string;
}
