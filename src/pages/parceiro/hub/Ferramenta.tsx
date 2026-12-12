import { useParams } from "react-router-dom";
import { calculadoraPorTipo } from "@/components/hub/ferramentas/calculadoras";
import { CalculadoraTela } from "@/components/hub/ferramentas/CalculadoraTela";
import { AutoavaliacaoTela } from "@/components/hub/ferramentas/AutoavaliacaoTela";

// Uma ferramenta pelo endereço: o slug é o tipo da calculadora (ex.: receita_base) ou o slug da autoavaliação rápida.
// A mesma tela serve à empresa (/parceiro/ferramentas/:slug) e ao time da Wise (/app/formacao/ferramentas/:slug).
// Pergunta da tela: a da calculadora ("Quanto a sua base inativa ainda pode gerar?") ou "Em que ponto a sua empresa está?".
export default function Ferramenta() {
  const { slug = "" } = useParams();
  const calc = calculadoraPorTipo(slug);
  if (calc) return <CalculadoraTela key={calc.tipo} calc={calc} />;
  return <AutoavaliacaoTela key={slug} slug={slug} />;
}
