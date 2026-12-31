import { Check } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { SeloNivelParceiro } from "@/components/comum/Selos";
import { useMeuParceiro } from "@/components/portal/dados";
import { useMeuNivel, type MeuNivel } from "@/components/portal/dadosV2";
import { CaminhoSelect } from "@/components/portal/CaminhoSelect";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { nomeNivel } from "@/lib/rotulos";

// Regras do programa (28/11/2026): ficam no código, não no banco. O parceiro vê o próprio nível e as regras, em texto curto.
// Mudança de regra é feita pela Wise e publicada aqui. Regra de níveis de 23/12/2026: Aspirante com os termos, Select com a prova,
// Premium pelo diagnóstico feito de um indicado, Elite por 5 contratos da consultoria acompanhada e carteira de 50 no perfil (01/2027).
// O caminho até o próximo nível vem do banco (meu_nivel), com os requisitos vigentes.
const REGRAS: { titulo: string; itens: string[] }[] = [
  {
    titulo: "Como indicar",
    itens: [
      "Mande o seu link de afiliado, liberado no nível Select, ou registre a indicação no portal, com a empresa, a pessoa e a necessidade.",
      "A Wise confere se o cliente está no perfil e faz o primeiro contato em até 2 dias úteis.",
      "Você acompanha cada cliente em Clientes indicados, do diagnóstico aos resultados. Ele aceita isso antes de começar.",
      "Se a empresa já foi registrada por outra pessoa, o portal avisa na hora e mostra o WhatsApp do seu gerente de parcerias.",
      "Você pode indicar a sua própria empresa.",
    ],
  },
  {
    titulo: "O que o seu cliente recebe",
    itens: [
      "Reunião de diagnóstico de 2 horas, plano de ação de 6 meses e o portal pelo mesmo período. As tarefas ficam nos 3 primeiros meses.",
      "É sem custo dentro das 50 vagas de consultoria do programa. Cada unidade de uma empresa usa uma vaga, e só o diagnóstico feito conta.",
      "Depois das 50 vagas, o diagnóstico é pago. Quem já fez o seu continua sem pagar até o fim do plano.",
    ],
  },
  {
    titulo: "Níveis",
    itens: [
      "Aspirante: começa quando a sua empresa aceita os termos de serviço. Você já pode passar contatos para a Wise e está na Comunidade.",
      "Select: quando uma pessoa da empresa passa na prova, com 70% de acertos. Libera o link de afiliado e a página da sua empresa. As aulas ajudam na prova e são opcionais.",
      "Premium: quando um cliente indicado por você faz o diagnóstico com a Wise. Vale a reunião feita, não a marcada. A partir daí, a Wise indica a sua empresa aos clientes dela, e você pode entrar nas concorrências (RFP).",
      "Elite: quando 5 clientes indicados por você contratam a consultoria acompanhada e a sua carteira tem pelo menos 50 empresas no perfil da Wise. O programa Base Ativa é só do Elite.",
      "Contam as indicações para a Wise Makers. O nível sobe sozinho; descer de nível é uma decisão da Wise, conversada com você.",
    ],
  },
  {
    titulo: "Comissão",
    itens: [
      "Wise Makers: 6% do diagnóstico, quando for pago, 6% do projeto de escopo fechado (1 ou 2 meses) e 40% da primeira mensalidade do projeto contínuo. É igual em todos os níveis.",
      "Tríade: 40% da primeira parcela. Swallow: 6% do valor do projeto.",
      "A comissão sai depois que o pagamento do cliente compensar, na conta da sua empresa: com nota fiscal no Brasil, com fatura fora do Brasil.",
      "O diagnóstico sem custo e o acesso do cliente ao portal não geram comissão. O diagnóstico pago gera, mas não conta entre os 5 contratos do Elite.",
    ],
  },
  {
    titulo: "Quando a Wise apresenta um cliente a você",
    itens: [
      "A Wise apresenta o cliente num grupo de WhatsApp com você. A venda e a entrega são suas.",
      "Conte no portal como está a venda em até 5 dias úteis e a cada mudança: contato, reunião, proposta, fechamento ou perda.",
      "A Wise ganha o que a sua empresa preencheu no aceite dos termos. Você revê em Empresa, Termos de serviço.",
    ],
  },
  {
    titulo: "Proteção da indicação",
    itens: ["A indicação fica protegida por 180 dias desde a última interação. Nesse prazo, vale o primeiro registro."],
  },
  {
    titulo: "Compromissos",
    itens: [
      "Sem exclusividade e sem meta de indicação.",
      "A conta fica aberta: a Wise não encerra a parceria por falta de indicação. Para sair, basta avisar por escrito, sem multa.",
      "As condições completas estão nos termos de serviço, em Empresa.",
    ],
  },
];

const cartao = "rounded-[18px] border border-border bg-card p-5";

function Ponto() {
  return <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-menta-500" aria-hidden />;
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-muted/50 px-4 py-3 sm:block sm:p-4">
      <p className="min-w-12 shrink-0 text-2xl font-semibold tabular-nums leading-tight">{valor}</p>
      <p className="text-sm leading-snug text-muted-foreground sm:mt-1">{rotulo}</p>
    </div>
  );
}

// Onde o parceiro está e o que falta para o próximo nível, com os números da regra nova
function Caminho({ m }: { m: MeuNivel }) {
  const r = m.resultado;
  const faltante = m.acima ? Object.values(m.acima.grupos).flatMap((g) => g.faltante ?? []) : [];
  const proximo = m.acima ? nomeNivel("comercial", m.acima.nivel) : null;
  return (
    <div className="space-y-4">
      {r && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Numero rotulo="Clientes indicados que já fizeram o diagnóstico" valor={String(r.reunioes_wise)} />
          <Numero rotulo="Clientes indicados com a consultoria acompanhada" valor={String(r.contratos_wise)} />
          <Numero rotulo="Empresas da sua carteira no perfil da Wise" valor={r.carteira_perfil == null ? "A informar" : String(r.carteira_perfil)} />
        </div>
      )}
      {proximo ? (
        <div>
          <h3 className="text-base font-semibold">Para chegar ao {proximo}</h3>
          {faltante.length > 0 ? (
            <ul className="mt-2 space-y-2">
              {faltante.map((f) => <li key={f} className="flex gap-2 text-sm"><Ponto />{f}</li>)}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-2 text-sm"><Check className="h-4 w-4 text-menta-500" aria-hidden />
              Tudo cumprido. A subida aparece aqui em até um dia.</p>
          )}
          {m.acima?.nivel === "A" && (
            <p className="mt-2 text-sm text-muted-foreground">A carteira no perfil é informada por você e conferida pela Wise. Fale com o seu contato na Wise para atualizar.</p>
          )}
        </div>
      ) : (
        <p className="text-sm">Elite é o nível mais alto do programa e dá acesso ao Base Ativa.</p>
      )}
      {!!m.entregas?.length && (
        <div>
          <h3 className="text-base font-semibold">O que o seu nível inclui</h3>
          <ul className="mt-2 space-y-2">
            {m.entregas.map((e) => <li key={e} className="flex gap-2 text-sm"><Ponto />{e}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function Regras() {
  const q = useMeuParceiro();
  const p = q.data;
  const comercialAssinado = p?.tipo_parceria === "comercial" && !!p.data_assinatura;
  const n = useMeuNivel();
  const aspirante = comercialAssinado && !p?.select_desde;
  return (
    <div className="mx-auto max-w-2xl lg:mx-0 space-y-6">
      <Cabecalho titulo="Nível e regras" descricao="Em que nível a sua empresa está e o que falta para o próximo?" />
      <section className={cartao} aria-labelledby="seu-nivel">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="seu-nivel" className="text-sm font-normal text-muted-foreground">Seu nível</h2>
          {q.isLoading ? <Carregando /> : comercialAssinado
            ? <SeloNivelParceiro p={p!} className="text-sm" />
            : <span className="text-sm font-semibold">{p?.tipo_parceria === "comercial" ? "Começa com o aceite dos termos" : "Parceria institucional, sem nível"}</span>}
        </div>
        {q.isError && <div className="mt-4"><ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>}
        {comercialAssinado && !aspirante && (
          <div className="mt-5">
            {n.isLoading ? <Carregando texto="Carregando o seu caminho..." />
              : n.isError ? <ErroCarga erro={n.error} aoTentar={() => n.refetch()} />
              : n.data ? <Caminho m={n.data} /> : null}
          </div>
        )}
      </section>
      {aspirante && <CaminhoSelect parceiroId={p!.id} titulo="Falta para o Select" />}
      <section aria-labelledby="t-regras">
        <h2 id="t-regras" className="mb-2 px-1 text-[0.9375rem] font-semibold">Como funciona o programa</h2>
        <Dobras>
          {REGRAS.map((r) => (
            <Dobra key={r.titulo} titulo={r.titulo}>
              <ul className="space-y-2.5">{r.itens.map((i) => <li key={i} className="flex gap-2.5"><Ponto />{i}</li>)}</ul>
            </Dobra>
          ))}
        </Dobras>
      </section>
    </div>
  );
}
