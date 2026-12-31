import { data as dataCurta, hojeISO } from "@/lib/formato";

// Regras do acompanhamento (11/12/2026): check-in curto no grupo, no máximo uma mensagem por semana, de 6 a 10 no total.
export const MIN_MENSAGENS = 6;
export const MAX_MENSAGENS = 10;

export function avisosAcompanhamento(datas: (string | null | undefined)[]) {
  const avisos: string[] = [];
  const validas = datas.map((d) => (d ?? "").slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if (validas.length < datas.length) avisos.push("Há mensagem sem data. Sem data ela não é agendada.");
  if (validas.length < MIN_MENSAGENS) avisos.push(`${validas.length === 1 ? "É 1 mensagem" : `São ${validas.length} mensagens`}. O combinado é de ${MIN_MENSAGENS} a ${MAX_MENSAGENS} nos 3 meses de tarefas.`);
  if (validas.length > MAX_MENSAGENS) avisos.push(`São ${validas.length} mensagens. O máximo é ${MAX_MENSAGENS}.`);
  for (let i = 1; i < validas.length; i++) {
    const dias = (new Date(validas[i] + "T12:00:00").getTime() - new Date(validas[i - 1] + "T12:00:00").getTime()) / 86_400_000;
    if (dias < 7) avisos.push(`${dataCurta(validas[i - 1])} e ${dataCurta(validas[i])} ficam a menos de 7 dias. No máximo uma por semana.`);
  }
  const hoje = hojeISO();
  const passadas = validas.filter((d) => d < hoje).length;
  if (passadas) avisos.push(`${passadas} ${passadas === 1 ? "mensagem está" : "mensagens estão"} com data no passado.`);
  return avisos;
}
