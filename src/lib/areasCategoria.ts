// Áreas das categorias da Comunidade (06/12/2026). Cada categoria do banco aponta para uma destas áreas (coluna `area`)
// e pode ter um nome curto (`nome_curto`). A área é o primeiro nível do filtro; a categoria, o segundo.
export type AreaCategoria = { id: string; rotulo: string };

export const AREAS_CATEGORIA: AreaCategoria[] = [
  { id: "vendas", rotulo: "Vendas e atendimento" },
  { id: "tecnologia", rotulo: "Sistemas, dados e IA" },
  { id: "industria", rotulo: "Indústria e operação" },
  { id: "gestao", rotulo: "Gestão e pessoas" },
  { id: "financas", rotulo: "Finanças e jurídico" },
  { id: "internacional", rotulo: "Comércio exterior" },
  { id: "sustentabilidade", rotulo: "Sustentabilidade" },
  { id: "ecossistema", rotulo: "Entidades e ecossistema" },
  { id: "outros", rotulo: "Outros" },
];

export type InfoCategoria = { curto: string; area: string };

/** Nome curto e área de uma categoria; sem cadastro, o próprio nome na área Outros */
export function infoCategoria(mapa: Map<string, InfoCategoria> | undefined, nome: string): InfoCategoria {
  return mapa?.get(nome) ?? { curto: nome, area: "outros" };
}

export function rotuloArea(id: string): string {
  return AREAS_CATEGORIA.find((a) => a.id === id)?.rotulo ?? id;
}
