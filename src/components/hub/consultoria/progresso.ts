import { CRITERIOS, PILARES, TOTAL_PERGUNTAS, chaveResposta, nomePilar } from "@/lib/diagnostico";
import type { ConteudoRoteiro, DiagnosticoLead } from "./dados";

/** O acordo e o convite da pesquisa têm passo próprio na reunião: a pergunta do roteiro que repete o aceite sai da conversa */
export function semAceiteRepetido(roteiro: ConteudoRoteiro): ConteudoRoteiro {
  return { ...roteiro, blocos: roteiro.blocos.map((b) => ({ ...b, perguntas: b.perguntas.filter((p) => !(/pesquisa/i.test(p.texto) && /aceite|termo/i.test(p.texto))) })) };
}

/** Quantas das 25 notas estão marcadas, de 1 a 5 */
export const notasMarcadas = (matriz: Record<string, number> | undefined) => PILARES.reduce((s, p) => s + notasDoPilar(matriz, p.chave), 0);

// Conta o que o roteiro pede contra o que já foi registrado (é a mesma conta da conferência da IA, em versão simples)
export function calcularProgresso(roteiro: ConteudoRoteiro, e: Pick<DiagnosticoLead, "respostas" | "matriz" | "dados">) {
  let essenciais = 0, essenciaisFeitos = 0, perguntas = 0, respondidas = 0, itensDados = 0, dadosRecebidos = 0, temMatriz = false;
  const faltando: { id: string; texto: string; bloco: string }[] = [];
  const notas = notasMarcadas(e.matriz);
  for (const b of roteiro.blocos) {
    if (b.tipo === "matriz") {
      temMatriz = true; essenciais++;
      // Roteiro v3: com pilar, o bloco fecha com as 5 notas oficiais daquele pilar
      const feitas = b.pilar ? notasDoPilar(e.matriz, b.pilar) : notas;
      const total = b.pilar ? CRITERIOS.length : TOTAL_PERGUNTAS;
      if (feitas >= total) essenciaisFeitos++;
      else faltando.push({ id: `matriz-${b.id}`, texto: `Matriz 5x5${b.pilar ? `: ${nomePilar(b.pilar)}` : ""} (${feitas} de ${total})`, bloco: b.id });
      continue;
    }
    for (const p of b.perguntas) {
      const feito = b.tipo === "dados" ? (e.dados?.[p.id]?.status ?? "pendente") !== "pendente" : !!e.respostas?.[p.id]?.trim();
      if (b.tipo === "dados") { itensDados++; if (e.dados?.[p.id]?.status === "recebido") dadosRecebidos++; }
      else { perguntas++; if (feito) respondidas++; }
      if (p.essencial) {
        essenciais++;
        if (feito) essenciaisFeitos++; else faltando.push({ id: p.id, texto: p.texto, bloco: b.id });
      }
    }
  }
  return { essenciais, essenciaisFeitos, perguntas, respondidas, itensDados, dadosRecebidos, temMatriz, notas, faltando };
}

export function notasDoPilar(matriz: Record<string, number> | undefined, pilar: string) {
  return CRITERIOS.filter((c) => { const n = matriz?.[chaveResposta(pilar as never, c.chave)]; return typeof n === "number" && n >= 1 && n <= 5; }).length;
}
