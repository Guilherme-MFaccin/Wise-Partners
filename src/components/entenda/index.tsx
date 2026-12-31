import type { Publico, Tela } from "@/lib/telas";
import { CONSULTORIA } from "./consultoria";
import { EMPRESAS } from "./gestorEmpresas";
import { NEGOCIO } from "./gestorNegocio";
import { ROTINA } from "./gestorRotina";
import { EMPRESA } from "./parceiroEmpresa";
import { INDICAR } from "./parceiroIndicar";
import { NomeDaTela, type Explicacao } from "./pecas";
import { PROJETO } from "./projeto";

// Todas as explicações, pelo nome que a tela usa em src/lib/telas.ts (campo explica). Carregadas só quando alguém toca em "Entenda esta tela".
export const EXPLICACOES: Record<string, Explicacao> = { ...PROJETO, ...INDICAR, ...EMPRESA, ...ROTINA, ...EMPRESAS, ...NEGOCIO, ...CONSULTORIA };

export default function CorpoDaExplicacao({ tela, publico }: { tela: Tela; publico: Publico }) {
  const { Corpo, largura } = EXPLICACOES[tela.explica];
  return <NomeDaTela.Provider value={tela.nome}><div data-largura={largura} className="min-w-0 max-sm:[&>*:last-child]:pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"><Corpo publico={publico} /></div></NomeDaTela.Provider>;
}
