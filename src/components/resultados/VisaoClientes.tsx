import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { GrupoLinhas } from "@/components/kit/Lista";
import { diaCurto, moedaInteira, numeroBr } from "@/lib/formato";
import { diasTexto, nomeDoPasso, plural, type DadosClientes, type EmpresaConsultoria } from "./dados";
import { Barras, Heroi, Indicadores, Legenda, LinhaNumero, Poucos, Secao, Variacao } from "./Partes";

// Clientes dos parceiros: os nove passos, quem está parado, o uso do portal e as vendas antes e depois da consultoria.
const sinal = (v: number) => `${v > 0 ? "+" : v < 0 ? "-" : ""}${numeroBr(Math.abs(v))}%`;

export function VisaoClientes({ d }: { d: DadosClientes }) {
  const c = d.consultoria;
  const cheio = d.passos.filter((p) => p.chave !== "concluiu").reduce((a, b) => (b.n > a.n ? b : a), d.passos[0]);
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Heroi className="lg:col-span-5" rotulo="Clientes em andamento hoje" valor={d.abertos.toLocaleString("pt-BR")} lista="clientes_abertos">
        <p className="text-[0.9375rem] leading-relaxed">{d.parados ? `${plural(d.parados, "está parado", "estão parados")} há mais de 14 dias.` : "Nenhum está parado há mais de 14 dias."}</p>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
          {d.perdidos || d.pausa ? `Fora desta conta: ${plural(d.perdidos, "cliente que não seguiu", "clientes que não seguiram")} e ${plural(d.pausa, "em pausa", "em pausa")}.` : "Ninguém desistiu até agora."}
        </p>
      </Heroi>
      <Indicadores className="lg:col-span-7" itens={[
        { rotulo: "Indicados no período", valor: String(d.indicados.atual), detalhe: <Variacao par={d.indicados} />, lista: "clientes_indicados" },
        { rotulo: "Parados há mais de 14 dias", valor: String(d.parados), detalhe: "sem nenhum passo novo", lista: "clientes_parados", alerta: d.parados > 0 },
        { rotulo: "Empresas em consultoria", valor: String(c.empresas), detalhe: c.empresas ? `${c.usaram} de ${c.empresas} usaram o portal em 30 dias` : "nenhum plano publicado", lista: "empresas_consultoria" },
        { rotulo: "Tarefas do plano feitas", valor: c.tarefas ? (c.taxa !== null ? `${c.taxa}%` : `${c.feitas} de ${c.tarefas}`) : "Sem tarefas", detalhe: c.vencidas ? `${plural(c.vencidas, "tarefa vencida", "tarefas vencidas")}` : "nenhuma vencida", lista: c.vencidas ? "empresas_vencidas" : "empresas_consultoria", alerta: c.vencidas > 0 },
      ]} />

      <Secao className="lg:col-span-7" titulo={cheio?.n ? `A maior parte está em ${nomeDoPasso(cheio.chave)}: ${plural(cheio.n, "cliente", "clientes")}` : "Os nove passos do cliente"} texto="Do primeiro contato ao fim da formação. O tempo parado conta desde o último passo do cliente."
        tabela={{ cabecalho: ["Passo", "Clientes", "Parados", "Dias parado"], linhas: d.passos.map((p) => [nomeDoPasso(p.chave), p.n, p.parados, p.dias ?? "Sem dado"]) }}>
        <Legenda itens={[{ nome: "Andando", cor: "--chart-1" }, { nome: "Parados há mais de 14 dias", cor: "--chart-3" }]} />
        <Barras itens={d.passos.map((p) => ({ chave: p.chave, nome: nomeDoPasso(p.chave), n: p.n, parte: p.parados, lista: "clientes_passo", item: p.chave,
          detalhe: p.n >= 3 && (p.dias ?? 0) > 0 && p.chave !== "concluiu" ? `Metade está aqui há ${diasTexto(p.dias!)} ou mais${p.parados ? `. ${plural(p.parados, "parado", "parados")}` : ""}` : p.parados ? plural(p.parados, "parado", "parados") : undefined }))} />
      </Secao>

      <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
        <Vendas v={d.vendas} />
        <Secao titulo="Uso do portal na consultoria" texto="Usar é abrir uma aula ou mexer em uma tarefa. Só entrar não conta.">
          {!d.lista.length ? <Poucos>Nenhuma empresa tem o plano publicado. Assim que o primeiro for publicado, o uso aparece aqui.</Poucos> : (
            <GrupoLinhas>{d.lista.map((e) => <Empresa key={e.id} e={e} />)}</GrupoLinhas>
          )}
        </Secao>
      </div>
    </div>
  );
}

function Empresa({ e }: { e: EmpresaConsultoria }) {
  return (
    <LinhaNumero to={`/app/parceiros/${e.id}`} titulo={e.nome} frente={<AvatarEmpresa nome={e.nome} caminho={e.logo} tamanho="sm" />}
      detalhe={<>{e.ultimo_uso ? `Usou ${diaCurto(e.ultimo_uso)}` : "Ainda não usou"}{e.parceiro ? `, veio de ${e.parceiro}` : ""}</>}
      forte={`${e.feitas} de ${e.tarefas} tarefas`} fraco={e.vencidas ? plural(e.vencidas, "vencida", "vencidas") : "em dia"} />
  );
}

function Vendas({ v }: { v: DadosClientes["vendas"] }) {
  if (!v.empresas || v.antes === null || v.depois === null) {
    return (
      <Secao titulo="Vendas antes e depois da consultoria">
        <Poucos>{v.so_antes ? `${plural(v.so_antes, "empresa mandou", "empresas mandaram")} as vendas de antes. Falta um mês fechado depois do início do plano para comparar.` : "Nenhuma empresa mandou as vendas de antes e de depois. Quando a primeira mandar, a soma aparece aqui."}</Poucos>
      </Secao>
    );
  }
  return (
    <Secao titulo={v.variacao === null ? "Vendas antes e depois" : v.variacao > 0 ? `As vendas subiram ${numeroBr(v.variacao)}% com a consultoria` : v.variacao < 0 ? `As vendas caíram ${numeroBr(Math.abs(v.variacao))}% com a consultoria` : "As vendas ficaram iguais com a consultoria"}
      texto={v.empresas === 1 ? "Vendas médias por mês de uma empresa só. Ainda é cedo para falar pelo programa." : `Soma das vendas médias por mês de ${v.empresas} empresas.`}
      tabela={{ cabecalho: ["Período", "Vendas por mês"], linhas: [["Antes do plano", moedaInteira(Math.round(v.antes))], ["Com o plano", moedaInteira(Math.round(v.depois))], ["Diferença", v.variacao === null ? "Sem dado" : sinal(v.variacao)]] }}>
      <Barras itens={[
        { chave: "antes", nome: "Antes do plano", n: v.antes, valor: moedaInteira(Math.round(v.antes)), cor: "neutra", lista: "empresas_vendas" },
        { chave: "depois", nome: "Com o plano", n: v.depois, valor: moedaInteira(Math.round(v.depois)), lista: "empresas_vendas" },
      ]} />
    </Secao>
  );
}
