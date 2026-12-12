import { useLocation } from "react-router-dom";

// Endereços da Formação e das Ferramentas (antigo Wise Hub). As mesmas telas servem à empresa (/parceiro) e ao time da Wise (/app/formacao).
export function rotasHub(interno: boolean) {
  const aulas = interno ? "/app/formacao/aulas" : "/parceiro/formacao";
  const ferramentas = interno ? "/app/formacao/ferramentas" : "/parceiro/ferramentas";
  return {
    interno,
    aulas,
    conteudo: (slug: string) => `${aulas}/${slug}`,
    trilha: (slug: string) => `${aulas}/trilha/${slug}`,
    metodo: interno ? "/app/formacao/metodo" : "/parceiro/formacao/metodo",
    ferramentas,
    ferramenta: (slug: string) => `${ferramentas}/${slug}`,
    plano: "/parceiro/plano",
    tarefas: "/parceiro/tarefas",
    empresa: "/parceiro/empresa",
  };
}

export function useRotasHub() {
  return rotasHub(useLocation().pathname.startsWith("/app"));
}
