import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { diaCurto } from "@/lib/formato";
import { ATIVACAO, diasTexto, plural, type DadosParceiros } from "./dados";
import { Barras, Heroi, Indicadores, LinhaNumero, Poucos, Secao, Variacao } from "./Partes";

// Parceiros: quem está pronto, quem indica, quem parou e quem está perto do Elite.
export function VisaoParceiros({ d, dias }: { d: DadosParceiros; dias: string }) {
  const total = d.ativacao.reduce((a, x) => a + x.n, 0);
  const parados = d.ativacao.find((x) => x.chave === "parou")?.n ?? 0;
  const semTermos = d.ativacao.find((x) => x.chave === "sem_termos")?.n ?? 0;
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Heroi className="lg:col-span-5" rotulo={`Parceiros que indicaram, ${dias}`} valor={d.indicaram.atual.toLocaleString("pt-BR")} lista="parceiros_indicaram">
        <Variacao par={d.indicaram} />
        <p className="text-[0.9375rem] leading-relaxed">Hoje, {plural(d.aptos, "empresa está apta", "empresas estão aptas")} a indicar: termos aceitos e prova feita.</p>
      </Heroi>
      <Indicadores className="lg:col-span-7" itens={[
        { rotulo: "Aptos a indicar hoje", valor: String(d.aptos), detalhe: `de ${plural(total, "empresa", "empresas")} no programa`, lista: "parceiros_aptos" },
        { rotulo: "Ficaram aptos no período", valor: String(d.aptos_periodo.atual), detalhe: <Variacao par={d.aptos_periodo} />, lista: "parceiros_aptos_periodo" },
        { rotulo: "Entraram no período", valor: String(d.entraram.atual), detalhe: <Variacao par={d.entraram} />, lista: "parceiros_entraram" },
        { rotulo: "Da aptidão à primeira indicação", valor: d.primeira.dias === null ? "Poucos casos" : diasTexto(d.primeira.dias), lista: "parceiros_primeira",
          detalhe: d.primeira.dias === null ? `${plural(d.primeira.casos, "caso", "casos")} até agora. A conta começa com 3.` : `tempo do meio, em ${plural(d.primeira.casos, "caso", "casos")}` },
      ]} />

      <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
      <Secao titulo={semTermos * 2 >= total && total > 0 ? `${semTermos} de ${total} empresas ainda não aceitaram os termos` : `${plural(d.ativacao.find((x) => x.chave === "indicando")?.n ?? 0, "empresa está indicando", "empresas estão indicando")} agora`} texto="Cada empresa do programa aparece em uma linha só, no ponto em que está hoje."
        tabela={{ cabecalho: ["Situação", "Empresas"], linhas: d.ativacao.map((a) => [ATIVACAO[a.chave].nome, a.n]) }}>
        <Barras itens={d.ativacao.map((a) => ({ chave: a.chave, nome: ATIVACAO[a.chave].nome, detalhe: ATIVACAO[a.chave].detalhe, n: a.n, lista: "parceiros_ativacao", item: a.chave, cor: a.chave === "indicando" ? "principal" : a.chave === "parou" ? "alerta" : "neutra" }))} />
      </Secao>
      <Secao titulo={d.ranking[0]?.indicou ? `${d.ranking[0].nome} é quem mais indicou em ${dias}` : "Quem mais indicou"} texto="Pela quantidade de clientes indicados no período. Contratos no período ficam ao lado.">
        {!d.ranking.length ? <Poucos>Nenhum parceiro indicou neste período. Escolha um período maior para ver quem já indicou.</Poucos> : (
          <GrupoLinhas>
            {d.ranking.map((p, i) => (
              <LinhaNumero key={p.id} to={`/app/parceiros/${p.id}`} titulo={p.nome} detalhe={p.nivel}
                frente={<span className="flex items-center gap-3"><span className="w-5 text-right text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span><AvatarEmpresa nome={p.nome} caminho={p.logo} tamanho="sm" /></span>}
                forte={plural(p.indicou, "indicação", "indicações")} fraco={p.fechou ? plural(p.fechou, "contrato", "contratos") : "sem contrato"} />
            ))}
          </GrupoLinhas>
        )}
      </Secao>
      </div>
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
      <Secao titulo="Empresas por nível" texto="Aspirante ainda não pode indicar pelo link." tabela={{ cabecalho: ["Nível", "Empresas"], linhas: d.niveis.map((x) => [x.nivel, x.n]) }}>
        <Barras itens={d.niveis.map((x) => ({ chave: x.nivel, nome: x.nivel, n: x.n, lista: "parceiros_nivel", item: x.nivel, cor: x.nivel === "Aspirante" ? "neutra" : "principal" }))} />
      </Secao>
        <Secao titulo={parados ? `${plural(parados, "parceiro parou", "parceiros pararam")} de indicar` : "Nenhum parceiro parou de indicar"} texto="Já indicaram e estão há 90 dias ou mais sem indicar de novo.">
          {!d.pararam.length ? <Poucos>Ninguém está há 90 dias ou mais sem indicar.</Poucos> : (
            <GrupoLinhas>
              {d.pararam.map((p) => (
                <Linha key={p.id} to={`/app/parceiros/${p.id}`} titulo={p.nome} detalhe={`Última em ${diaCurto(p.ultima)}, ${plural(p.indicacoes, "indicação", "indicações")} no total`} frente={<AvatarEmpresa nome={p.nome} caminho={p.logo} tamanho="sm" />} />
              ))}
            </GrupoLinhas>
          )}
        </Secao>
        <Secao titulo="Mais perto do Elite" texto={d.elite_meta.contratos ? `O Elite pede ${plural(d.elite_meta.contratos, "contrato", "contratos")} de indicados e ${d.elite_meta.carteira ?? 0} empresas no perfil na carteira.` : undefined}>
          {!d.elite.length || !d.elite_meta.contratos ? <Poucos>Ninguém tem ainda um contrato de indicado nem a carteira do Elite. Os primeiros aparecem aqui.</Poucos> : (
            <ul className="space-y-5">
              {d.elite.map((p) => (
                <li key={p.id}>
                  <p className="text-[0.9375rem] font-medium leading-snug">{p.nome}</p>
                  <div className="mt-2 grid grid-cols-2 gap-4">
                    <Meta nome="Contratos" valor={p.contratos} meta={d.elite_meta.contratos!} />
                    <Meta nome="Carteira" valor={p.carteira} meta={d.elite_meta.carteira ?? 0} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      </div>
    </div>
  );
}

function Meta({ nome, valor, meta }: { nome: string; valor: number | null; meta: number }) {
  return (
    <div>
      <p className="flex justify-between gap-2 text-[0.8125rem] text-muted-foreground"><span>{nome}</span><span className="tabular-nums text-foreground">{valor === null ? "não informada" : valor >= meta ? `${valor}, cumprida` : `${valor} de ${meta}`}</span></p>
      <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[hsl(var(--chart-1))]" style={{ width: `${Math.min(100, (100 * (valor ?? 0)) / Math.max(1, meta))}%` }} /></span>
    </div>
  );
}
