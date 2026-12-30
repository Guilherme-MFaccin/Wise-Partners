import { COLUNAS_BASE_ATIVA, PASSOS, type IdPasso } from "@/lib/baseAtiva";
import type { EtapaGuia, ProcessoGuia, Toque } from "./tipos";

// Base Ativa: o método está em src/lib/baseAtiva.ts (pauta, entregas e mensagem de cada passo). Aqui entram o tempo, a passagem e os contatos.
const DOIS = { texto: "2 semanas até o próximo encontro", base: "regra" as const, alerta: 21 };
const entre = (antes: string): Toque[] => [
  { dia: 0, quando: "No mesmo dia", canal: "grupo", faz: "Escreva o que ficou combinado, com nome e data." },
  { dia: 5, quando: "Na semana seguinte", canal: "whatsapp", faz: antes },
  { dia: 9, quando: "Na véspera do próximo", canal: "whatsapp", faz: "Confirme o horário e o que trazer." },
];
const D: Record<IdPasso, Pick<EtapaGuia, "segue" | "tempo" | "sequencia"> & Partial<EtapaGuia>> = {
  proposta: { segue: { pct: 60, base: "inicial" }, tempo: { texto: "Resposta em até 10 dias úteis", base: "inicial", alerta: 14 }, quem: "Gerente de parcerias",
    sequencia: [{ dia: 2, quando: "2 dias úteis", canal: "whatsapp", faz: "Pergunte o que acharam e que dúvida ficou." }, { dia: 5, quando: "5 dias úteis", canal: "ligacao", faz: "Fale do tempo que o programa pede e de quem conduziria." }, { dia: 10, quando: "10 dias úteis", canal: "whatsapp", faz: "Combine uma data para a resposta." }],
    semResposta: "Tire do quadro e volte a oferecer na próxima conversa de acompanhamento." },
  fila: { segue: { pct: 90, base: "inicial" }, tempo: { texto: "Primeiro encontro marcado em até 10 dias úteis", base: "inicial", alerta: 14 },
    sequencia: [{ dia: 1, quando: "1 dia útil", canal: "whatsapp", faz: "Peça o nome de quem vai conduzir e as horas por semana." }, { dia: 5, quando: "5 dias úteis", canal: "ligacao", faz: "Marque os seis encontros de uma vez." }] },
  e1: { segue: { pct: 95, base: "inicial" }, tempo: DOIS, sequencia: entre("Pergunte se a separação em A, B e C já começou.") },
  e2: { segue: { pct: 95, base: "inicial" }, tempo: DOIS, sequencia: entre("Peça as ideias de nome para o canal.") },
  e3: { segue: { pct: 90, base: "inicial" }, tempo: DOIS, sequencia: entre("Pergunte quantas pessoas aceitaram o convite.") },
  e4: { segue: { pct: 90, base: "inicial" }, tempo: DOIS, sequencia: entre("Confira se o primeiro conteúdo saiu.") },
  e5: { segue: { pct: 95, base: "inicial" }, tempo: DOIS, sequencia: entre("Pergunte se o lugar está confirmado e se os convites saíram.") },
  e6: { segue: { pct: 95, base: "inicial" }, tempo: { texto: "Até o dia do evento", base: "regra", alerta: 21 }, sequencia: entre("Peça o número de inscritos. A meta é passar de 10 presentes.") },
  evento: { segue: { pct: 90, base: "inicial" }, tempo: { texto: "Registrar no dia seguinte", base: "inicial" },
    sequencia: [{ dia: 0, quando: "Um dia antes", canal: "grupo", faz: "Último lembrete aos inscritos e conferência do lugar." }, { dia: 1, quando: "No dia seguinte", canal: "grupo", faz: "Agradeça, conte os presentes e mande o próximo passo." }] },
  concluido: { tempo: { texto: "Um encontro de 45 minutos por mês", base: "regra" },
    sequencia: [{ dia: 20, quando: "Uma vez por mês", canal: "reuniao", faz: "Veja o que foi enviado, quem entrou e o próximo mês." }, { dia: 60, quando: "A cada 6 meses", canal: "reuniao", faz: "Revise o programa inteiro com o parceiro." }] },
};
export const etapaBaseAtiva = (id: IdPasso): EtapaGuia => {
  const p = PASSOS[id], i = COLUNAS_BASE_ATIVA.indexOf(id), seguinte = COLUNAS_BASE_ATIVA[i + 1];
  return {
    id, titulo: p.titulo, chegou: `${p.frase}.`, falta: p.objetivo, passa: seguinte && (p.entregas.length ? "o que precisa sair pronto estiver marcado" : undefined),
    quem: "A Wise conduz, o parceiro executa", precisa: [...p.pauta, ...(p.entregas.length ? [`Sair com isto pronto: ${p.entregas.map((e) => e.titulo.charAt(0).toLowerCase() + e.titulo.slice(1)).join(", ")}.`] : [])], mensagem: `Olá, [nome]! Tudo bem? ${p.recado.charAt(0).toUpperCase()}${p.recado.slice(1)}${p.preparar ? ` Para aproveitar bem, traga ${p.preparar}.` : ""}`, ...D[id],
  };
};
export const BASE_ATIVA: ProcessoGuia = {
  id: "base-ativa", nome: "Base Ativa", grupo: "Funis", foto: "plano",
  pergunta: "Como um parceiro volta a falar com os clientes que já tem?",
  resumo: "Um programa de 12 semanas, com seis encontros de uma hora, em que a Wise ajuda o parceiro a separar a base, criar um canal próprio e fechar com um evento.",
  comeca: "A empresa recebe a proposta ou chega ao nível Elite", termina: "O evento acontece e o canal segue vivo",
  onde: { rotulo: "Abrir o Base Ativa", to: "/app/base-ativa" },
  regras: ["A lista de clientes fica com o parceiro. A Wise recebe só totais.", "Quem define o que é um cliente A é o parceiro.", "Cada ciclo é individual: nunca dois parceiros no mesmo encontro.", "Pede de 2 a 4 horas por semana de uma pessoa do parceiro.", "Passou de 16 semanas, o ciclo travou: ligue para quem decide."],
  modelos: [{ id: "ciclo", nome: "O ciclo", etapas: COLUNAS_BASE_ATIVA.map(etapaBaseAtiva) }],
};
