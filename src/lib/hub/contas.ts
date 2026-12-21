// Sigla da conta no cartão do quadro (22/12/2026, migração 90): as 7 primeiras letras da primeira palavra do nome da conta,
// com ponto quando corta. "Marialva Odonto Excellence" vira "Marialv.", "Sarandi Odonto Excellence" fica "Sarandi".
export function siglaConta(nome: string) {
  const palavra = nome.trim().split(/\s+/)[0] ?? "";
  const letras = Array.from(palavra);
  return letras.length <= 7 ? palavra : `${letras.slice(0, 7).join("")}.`;
}
