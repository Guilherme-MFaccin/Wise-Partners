import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import type { PropsFigura } from "./figuras/pecas";
import { Caminho180, DepoisDoFormulario, DoisGanhos, GrupoWhatsApp, LetrasMcp, OndeLink, OQueFaz } from "./figuras/wise";
import { AlemDoTamanho, AntesDoLink, ConversaServico, EmpresaMenor, PerfilIdeal, UsoBaixo } from "./figuras/clientes";
import { ComissaoContinuo, ComissaoPontual, Elite, Protecao, SelectPremium } from "./figuras/ganhos";

// A figura de cada pergunta da prova, pela chave guardada em trilha_perguntas.figura.
// Ela mostra a situação da pergunta e a alternativa marcada, igual para qualquer uma: nunca indica qual está certa.
export const FIGURAS: Record<string, { alt: string; Figura: (p: PropsFigura) => ReactElement }> = {
  "o-que-faz": { alt: "Foto de um evento da Wise Makers com a frase A Wise Makers e um espaço para completar.", Figura: OQueFaz },
  mcp: { alt: "As letras M, C e P em três cartões, cada uma com um espaço para o significado.", Figura: LetrasMcp },
  "dois-ganhos": { alt: "Você, o seu cliente e a Wise Makers ligados por uma linha, com dois presentes embaixo: ganho 1 e ganho 2.", Figura: DoisGanhos },
  "perfil-ideal": { alt: "Gráfico com as quatro empresas das alternativas. Distribuidora: 350 mil por mês, só o dono vende. Indústria: 400 mil, 3 vendedores, sem CRM nem metas. Fábrica: 120 mil, 4 vendedores, com CRM e metas. Loja: 500 mil, 5 vendedores, varejo com ticket baixo.", Figura: PerfilIdeal },
  "empresa-menor": { alt: "Uma loja pequena ao lado de uma régua, abaixo da linha do perfil do cliente ideal, e uma placa que pergunta o que fazer.", Figura: EmpresaMenor },
  "alem-do-tamanho": { alt: "Crachá do cliente ideal com faturamento e vendedores já marcados e um espaço para a pergunta: e o que mais?", Figura: AlemDoTamanho },
  "uso-baixo": { alt: "Gráfico em que o uso da sua ferramenta cai do começo até hoje, seguido de um espaço para o seu próximo passo.", Figura: UsoBaixo },
  "conversa-servico": { alt: "Conversa em que o cliente diz que o serviço do mês ficou ótimo e a sua resposta está em branco.", Figura: ConversaServico },
  "onde-link": { alt: "Quatro lugares em volta de um símbolo de link: Comunidade no portal, site da Wise, Indicar no portal e grupo de WhatsApp.", Figura: OndeLink },
  "antes-do-link": { alt: "Três passos em linha: apareceu a oportunidade, um passo em branco e mandar o link.", Figura: AntesDoLink },
  "depois-do-formulario": { alt: "Formulário enviado pelo cliente e, ao lado, a lista do que a Wise faz, com o passo 1 em branco.", Figura: DepoisDoFormulario },
  "caminho-180": { alt: "Estrada que sai de uma empresa de 180 mil reais por mês, passa por uma parada em branco e chega ao plano de ação.", Figura: Caminho180 },
  "grupo-whatsapp": { alt: "Celular com o grupo de WhatsApp do cliente, do consultor e de você, com uma mensagem em branco.", Figura: GrupoWhatsApp },
  protecao: { alt: "Escudo com o prazo da proteção em branco e uma linha do tempo com envio do link, cadastro, primeira reunião e última interação.", Figura: Protecao },
  "comissao-pontual": { alt: "Contrato de um projeto pontual de 14 mil reais e um recibo com o valor que você recebe em branco.", Figura: ComissaoPontual },
  "comissao-continuo": { alt: "Doze meses de contrato em que o cliente paga 4 mil reais por mês e, embaixo, os meses da sua comissão em branco.", Figura: ComissaoContinuo },
  "select-premium": { alt: "Dois degraus, Select e Premium, com um espaço em branco entre eles para o que faz subir.", Figura: SelectPremium },
  elite: { alt: "Nível Elite com espaço para dois requisitos e um benefício.", Figura: Elite },
};

export function FiguraDaPergunta({ chave, escolhida, className }: { chave: string | null | undefined; escolhida: string | null; className?: string }) {
  const f = chave && Object.prototype.hasOwnProperty.call(FIGURAS, chave) ? FIGURAS[chave] : null;
  if (!f) return null;
  return <div role="img" aria-label={f.alt} className={cn("select-none [container:figura/inline-size]", className)}><f.Figura escolhida={escolhida} /></div>;
}
