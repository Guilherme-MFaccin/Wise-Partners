// CNPJ do cadastro: dígitos verificadores e razão social na BrasilAPI. Só o número do CNPJ sai daqui.
import { semTravessao } from "./texto.ts";

export const digitosCnpj = (v: unknown) => String(v ?? "").replace(/\D/g, "");

export function cnpjValido(v: unknown) {
  const c = digitosCnpj(v);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dv = (base: string) => {
    let peso = base.length - 7;
    const soma = [...base].reduce((t, d) => {
      const x = t + Number(d) * peso;
      peso = peso === 2 ? 9 : peso - 1;
      return x;
    }, 0);
    return soma % 11 < 2 ? 0 : 11 - (soma % 11);
  };
  const d1 = dv(c.slice(0, 12));
  return c.endsWith(`${d1}${dv(c.slice(0, 12) + d1)}`);
}

/** Razão social pública do CNPJ. Sem resposta em 5 segundos, ou com qualquer erro, devolve null e a pessoa digita. */
export async function razaoSocial(cnpj: string, buscar: typeof fetch = fetch): Promise<string | null> {
  try {
    const r = await buscar(`https://brasilapi.com.br/api/cnpj/v1/${digitosCnpj(cnpj)}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const nome = ((await r.json()) as { razao_social?: unknown }).razao_social;
    return typeof nome === "string" && nome.trim() ? semTravessao(nome).replace(/\s+/g, " ").trim().slice(0, 200) : null;
  } catch {
    return null;
  }
}
