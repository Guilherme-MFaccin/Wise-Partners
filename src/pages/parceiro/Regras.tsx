import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando } from "@/components/comum/Estados";
import { SeloNivel } from "@/components/comum/Selos";
import { useMeuParceiro } from "@/components/portal/dados";

// Regras do programa (28/11/2026): ficam no código, não no banco. O parceiro vê o próprio nível e as regras, em texto curto.
// Mudança de regra é feita pela Wise e publicada aqui.
const REGRAS: { titulo: string; itens: string[] }[] = [
  {
    titulo: "Como indicar",
    itens: [
      "Mande o seu link de afiliado ou registre a indicação no portal, com a empresa, a pessoa e a necessidade.",
      "A Wise confere se o cliente está no perfil e faz o primeiro contato em até 2 dias úteis.",
      "Você acompanha cada indicação em Minhas indicações.",
    ],
  },
  {
    titulo: "Níveis",
    itens: [
      "Select: a parceria começa aqui, com o aceite dos termos de serviço.",
      "Premium: quando um cliente seu, dentro do perfil, faz o diagnóstico com a Wise.",
      "Elite: quando um cliente trazido por você contrata uma empresa do Grupo Tríade.",
      "O nível sobe sozinho. Descer de nível é uma decisão da Wise, conversada com você.",
    ],
  },
  {
    titulo: "Comissão",
    itens: [
      "Wise Makers: 6% do mês 1 e do mês 2 da jornada e 40% da primeira mensalidade do contrato contínuo.",
      "Tríade: 40% da primeira parcela. Swallow: 6% do valor do projeto.",
      "A comissão sai depois que o pagamento do cliente compensar, na conta da sua empresa: com nota fiscal no Brasil, com fatura fora do Brasil.",
      "O diagnóstico gratuito e o Wise Hub não geram comissão.",
    ],
  },
  {
    titulo: "Quando a Wise apresenta um cliente a você",
    itens: [
      "A Wise apresenta o cliente num grupo de WhatsApp com você. A venda e a entrega são suas.",
      "Conte no portal como está a venda em até 5 dias úteis e a cada mudança: contato, reunião, proposta, fechamento ou perda.",
      "A comissão da Wise segue o programa de parceiros da sua empresa ou o percentual combinado por escrito antes da apresentação.",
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
      "Para sair, basta avisar com 30 dias, sem multa. Comissões já geradas continuam sendo pagas.",
      "As condições completas estão nos termos de serviço, em Minha parceria.",
    ],
  },
];

export default function Regras() {
  const q = useMeuParceiro();
  const p = q.data;
  return (
    <div className="space-y-6">
      <Cabecalho titulo="Regras" descricao="Em que nível a sua empresa está, e como funciona o programa?" />
      <section className="flex flex-wrap items-center gap-3 rounded-[18px] border border-white/10 bg-card p-5">
        <span className="text-sm text-muted-foreground">Seu nível</span>
        {q.isLoading ? <Carregando /> : p?.tipo_parceria === "comercial" && p.data_assinatura
          ? <SeloNivel tipo="comercial" nivel={p.nivel} className="text-sm" />
          : <span className="text-sm font-semibold">{p?.tipo_parceria === "comercial" ? "Começa com o aceite dos termos de serviço" : "Parceria institucional, sem nível"}</span>}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {REGRAS.map((r) => (
          <section key={r.titulo} className="rounded-[18px] border border-white/10 bg-card p-5">
            <h2 className="text-lg font-semibold">{r.titulo}</h2>
            <ul className="mt-3 space-y-2">
              {r.itens.map((i) => <li key={i} className="flex gap-2 text-sm"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-menta-500" aria-hidden />{i}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
