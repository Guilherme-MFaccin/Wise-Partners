import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { cnpjValido, enviarCliente, somenteDigitos } from "@/lib/landing";

// Confere o CNPJ assim que os 14 dígitos estão completos: diz se a empresa já tem cadastro e traz a razão social.
// Usado no cadastro da página do cliente e no da página de parceiros (a mesma ação da função cliente-parceiro).
export const EsquemaCnpj = z.object({
  valido: z.boolean(), cadastrada: z.boolean().optional(), razao_social: z.string().nullish(), gerente: z.string().nullish(), whatsapp: z.string().nullish(),
});
export type EmpresaCadastrada = Pick<z.infer<typeof EsquemaCnpj>, "gerente" | "whatsapp">;

/** `codigo` é o do link do parceiro: a empresa dele mesmo pode seguir. `preencher` recebe a razão social encontrada; quem digitou outra coisa no campo não perde o que escreveu. */
export function useConferirCnpj(cnpj: string, preencher: (trocar: (atual: string) => string) => void, codigo?: string) {
  const digitos = somenteDigitos(cnpj);
  const completo = digitos.length === 14;
  const valido = cnpjValido(digitos);
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["cnpj-situacao", digitos, codigo ?? null], enabled: valido, retry: 1, staleTime: 5 * 60_000,
    queryFn: async () => EsquemaCnpj.parse(await enviarCliente<unknown>({ acao: "cnpj", cnpj: digitos, codigo })),
  });
  const razao = data?.valido && !data.cadastrada ? data.razao_social ?? "" : null;
  const automatica = useRef("");
  useEffect(() => {
    if (razao === null) return;
    const anterior = automatica.current;
    automatica.current = razao;
    preencher((atual) => (!atual.trim() || atual === anterior ? razao : atual));
  }, [razao, digitos]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    completo, valido: valido && data?.valido !== false, conferindo: valido && isFetching,
    cadastrada: valido && data?.valido && data.cadastrada ? { gerente: data.gerente, whatsapp: data.whatsapp } as EmpresaCadastrada : null,
    /** A conferência acabou e a razão social não veio: a pessoa escreve. */
    semRazao: valido && !isFetching && (isError || razao === ""),
    conferir: refetch,
  };
}
