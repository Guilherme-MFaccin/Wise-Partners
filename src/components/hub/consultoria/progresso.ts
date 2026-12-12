import { TOTAL_PERGUNTAS } from "@/lib/diagnostico";
import type { ConteudoRoteiro, DiagnosticoLead } from "./dados";

// Conta o que o roteiro pede contra o que já foi registrado (é a mesma conta da conferência da IA, em versão simples)
export function calcularProgresso(roteiro: ConteudoRoteiro, e: Pick<DiagnosticoLead, "respostas" | "matriz" | "dados">) {
  let essenciais = 0, essenciaisFeitos = 0, perguntas = 0, respondidas = 0, itensDados = 0, dadosRecebidos = 0, temMatriz = false;
  const faltando: { id: string; texto: string; bloco: string }[] = [];
  const notas = Object.keys(e.matriz ?? {}).length;
  for (const b of roteiro.blocos) {
    if (b.tipo === "matriz") {
      temMatriz = true; essenciais++;
      if (notas >= TOTAL_PERGUNTAS) essenciaisFeitos++;
      else faltando.push({ id: `matriz-${b.id}`, texto: `Matriz 5x5 (${notas} de ${TOTAL_PERGUNTAS})`, bloco: b.id });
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
