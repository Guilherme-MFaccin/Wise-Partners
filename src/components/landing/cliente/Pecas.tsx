import { useState, type ReactNode } from "react";
import { Check, Globe, MessageCircle, Play, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CLIENTES, DEPOIMENTOS, LinkCaso, type Depoimento } from "@/components/landing/Blocos";
import { CRITERIOS, PILARES } from "@/lib/diagnostico";
import { percentualCase, reais, type Item, type LinkPergunta, type Pergunta, type ResumoCases, type Valores } from "@/lib/paginas";

// Peças da página do cliente do parceiro (/c/:codigo), no desenho de 09/12/2026 (skills hallmark e unslop sobre
// apple-design e a marca Wise). Só esta página usa estas peças: a página de parceiros segue com Blocos e Secoes.
// Grade: um contêiner de 1312 px (1440 menos 64 de cada lado) com 12 colunas de 32 px de intervalo.

export const CAIXA = "mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-16";
export const GRADE = "lg:grid lg:grid-cols-12 lg:gap-x-8";

// Cabeça de seção: o título nas colunas 4 a 11 e, à esquerda, o rótulo editável do portal como nota de margem
// (no computador). No celular a nota de margem sai, porque o título já diz o mesmo.
export function Cabeca({ id, rotulo, titulo, texto, className }: { id?: string; rotulo?: string; titulo: string; texto?: string; className?: string }) {
  return (
    <div className={cn(GRADE, className)}>
      <div className="min-w-0 lg:col-span-8 lg:col-start-4 lg:row-start-1">
        <h2 id={id} className="max-w-[22ch] break-words font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[40px] lg:text-[48px]">
          {titulo}
        </h2>
        {texto && <p className="mt-5 max-w-[60ch] text-[17px] leading-[1.6] text-neutro-300 lg:text-[19px]">{texto}</p>}
      </div>
      {rotulo && (
        <p className="hidden min-w-0 border-t border-menta-500/50 pt-3 text-[15px] leading-snug text-neutro-300 lg:col-span-3 lg:col-start-1 lg:row-start-1 lg:mt-2 lg:block">
          {rotulo}
        </p>
      )}
    </div>
  );
}

// Logos de clientes da Wise Makers, parados, em duas linhas de 12 no computador
export function MuralClientes({ titulo }: { titulo: string }) {
  return (
    <section aria-labelledby="clientes-titulo" className="border-y border-white/10">
      <div className={cn(CAIXA, GRADE, "py-10 lg:items-center lg:py-12")}>
        <h2 id="clientes-titulo" className="max-w-[30ch] text-[15px] leading-snug text-neutro-300 lg:col-span-3">{titulo}</h2>
        <ul className="mt-6 grid grid-cols-6 gap-2 sm:grid-cols-8 sm:gap-3 lg:col-span-9 lg:mt-0 lg:grid-cols-12">
          {CLIENTES.map(([n, nome]) => (
            <li key={n}>
              <img src={`/landing/cliente-${String(n).padStart(2, "0")}.webp`} alt={nome} width={424} height={424} loading="lazy" decoding="async"
                className="aspect-square h-auto w-full rounded-[10px]" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// Passos com o número grande (lista ordenada de verdade)
export function Passos({ itens }: { itens: Item[] }) {
  return (
    <ol className={cn("mt-14 grid gap-12 lg:mt-20 lg:gap-8", itens.length >= 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3")}>
      {itens.map((p, i) => (
        <li key={`${i}-${p.titulo}`} className="min-w-0 border-t border-white/15 pt-6">
          <span aria-hidden className="block font-display text-[56px] font-semibold leading-none tabular-nums text-menta-400 lg:text-[72px]">{i + 1}</span>
          <h3 className="mt-6 break-words text-[22px] font-semibold leading-snug lg:text-[24px]">{p.titulo}</h3>
          {p.texto && <p className="mt-3 max-w-[40ch] text-[16px] leading-[1.6] text-neutro-300">{p.texto}</p>}
        </li>
      ))}
    </ol>
  );
}

// Falas literais dos depoimentos em vídeo da página de cases da Wise Makers, transcritas em 10/12/2026. Os tempos são os
// do roteiro do vídeo (docs/ux/roteiro-video-cliente.pdf). Só o nome da empresa vai na legenda, porque os nomes de
// quem fala vieram da transcrição automática e ainda não foram conferidos; o do João Vitor já estava na página.
export const FALAS = {
  limite: { texto: "Nós já víamos de uma crescente nos últimos anos, mas nós enxergávamos que nós chegamos num limite nosso, onde precisávamos trazer novas pessoas, implementar novos processos, novas ferramentas, novas estratégias para alcançar novos resultados.", quem: "João Vitor, sócio e gerente comercial do Grupo Protectpool" }, // Protectpool 0:47
  capacidade: { texto: "A gente via que a empresa tinha capacidade de atender mais demandas do que estava atendendo no momento.", quem: "Chamego Bandeiras" }, // Chamego 2:06
  especialista: { texto: "Quando começamos a enfrentar essas dificuldades, esses desafios, a gente procurou algum especialista que pudesse nos dar o norte e nos indicar qual seria o melhor caminho a tomar nessa situação.", quem: "Fusion Alumínios" }, // Fusion 1:03
  diagnostico: { texto: "No início do trabalho foi realizado um diagnóstico completo e nós identificamos algumas necessidades e oportunidades.", quem: "João Vitor, sócio e gerente comercial do Grupo Protectpool" }, // Protectpool 1:22
  ferramentas: { texto: "A entrada da Wise Makers, o Igor, que nos ajudou a enxergar ferramentas que a gente tinha disponível e a gente não sabia usar.", quem: "Florart's Decor" }, // Florart's 3:05
  recorde: { texto: "Nesses 18 meses de trabalho com a Wise, nós tivemos um recorde de faturamento, recorde de lucro e um trabalho muito mais forte.", quem: "Florart's Decor" }, // Florart's 4:27
  renovando: { texto: "Finalizado seis meses de trabalho com a Wise Makers, em tese, esse mês encerraríamos o trabalho. Mas nós já estamos renovando.", quem: "João Vitor, sócio e gerente comercial do Grupo Protectpool" }, // Protectpool 4:33
  indicaria: { texto: "Eu indicaria a Wise para uma empresa que quer estruturar a casa e organizar o comercial.", quem: "Florart's Decor" }, // Florart's 5:46
} as const;
export type Fala = { texto: string; quem: string };

// Fala de cliente: a aspa pendurada na margem, o texto no corpo da seção e a empresa embaixo
export function Citacao({ fala, grande = false, className }: { fala: Fala; grande?: boolean; className?: string }) {
  return (
    <figure className={cn("min-w-0", className)}>
      <blockquote className={cn("font-display font-semibold tracking-[-0.015em]", grande ? "text-[26px] leading-[1.2] sm:text-[32px] lg:text-[40px]" : "text-[19px] leading-[1.4] lg:text-[21px]")}>
        <span aria-hidden className="text-menta-400">“</span>{fala.texto}<span aria-hidden className="text-menta-400">”</span>
      </blockquote>
      <figcaption className="mt-4 text-[15px] text-neutro-300">{fala.quem}</figcaption>
    </figure>
  );
}

// Quem é a Wise Makers: a foto do encontro presencial, o texto e os números do site em tamanho grande. O rótulo do
// portal não aparece como sobretítulo (o título já diz quem é); fica só como descrição para leitor de tela.
export function QuemSomos({ titulo, rotulo, texto, numeros }: { titulo: string; rotulo?: string; texto?: string; numeros: Item[] }) {
  return (
    <div className={cn(GRADE, "grid items-center gap-y-10")}>
      <img src="/landing/evento.webp" srcSet="/landing/evento.webp 1200w, /landing/evento-2400.webp 2400w" sizes="(min-width: 1024px) 50vw, 100vw" width={2400} height={1742} loading="lazy" decoding="async"
        alt="Equipe da Wise Makers com dezenas de profissionais de vendas de clientes num encontro presencial"
        className="aspect-[4/3] h-auto w-full rounded-[20px] object-cover lg:col-span-6" />
      <div className="min-w-0 lg:col-span-5 lg:col-start-8">
        <h2 id="quem-titulo" aria-description={rotulo || undefined} className="break-words font-display text-[30px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[36px] lg:text-[42px]">{titulo}</h2>
        {texto && <p className="mt-5 text-[17px] leading-[1.6] text-neutro-300">{texto}</p>}
      </div>
      {numeros.length > 0 && (
        <dl className="grid gap-8 border-t border-white/10 pt-10 sm:grid-cols-3 lg:col-span-12 lg:mt-6 lg:gap-x-8">
          {numeros.map((n, i) => (
            <div key={`${i}-${n.titulo}`} className="min-w-0">
              <dt className="sr-only">{n.texto}</dt>
              <dd className="font-display text-[56px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-menta-400 lg:text-[80px]">{n.titulo}</dd>
              <dd aria-hidden className="mt-3 max-w-[26ch] text-[17px] leading-snug">{n.texto}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

// O momento da empresa: cada ponto do texto ao lado da fala de um cliente que viveu o mesmo
const FALAS_MOMENTO: Fala[] = [FALAS.limite, FALAS.capacidade, FALAS.especialista];
export function MomentoEmpresa({ itens }: { itens: Item[] }) {
  return (
    <ol className="mt-14 border-t border-white/10 lg:mt-20">
      {itens.map((x, i) => (
        <li key={`${i}-${x.titulo}`} className={cn(GRADE, "grid gap-y-8 border-b border-white/10 py-10 lg:py-14")}>
          <div className="min-w-0 lg:col-span-5">
            <h3 className="break-words text-[22px] font-semibold leading-snug lg:text-[26px]">{x.titulo}</h3>
            {x.texto && <p className="mt-3 max-w-[46ch] text-[16px] leading-[1.6] text-neutro-300 lg:text-[17px]">{x.texto}</p>}
          </div>
          {FALAS_MOMENTO[i] && <Citacao fala={FALAS_MOMENTO[i]} className="lg:col-span-6 lg:col-start-7" />}
        </li>
      ))}
    </ol>
  );
}

// O que tem no portal da empresa, em linhas finas, ao lado da tela do portal
export function ItensHub({ itens }: { itens: Item[] }) {
  return (
    <ul className="border-t border-white/10">
      {itens.map((x, i) => (
        <li key={`${i}-${x.titulo}`} className="grid grid-cols-[1.75rem_1fr] gap-x-3 border-b border-white/10 py-5">
          <Check aria-hidden className="mt-1 h-5 w-5 text-menta-400" />
          <div className="min-w-0">
            <h3 className="break-words text-[18px] font-semibold leading-snug">{x.titulo}</h3>
            {x.texto && <p className="mt-1.5 text-[15px] leading-[1.55] text-neutro-300">{x.texto}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

// Por que é de graça: os pontos numa coluna e, ao lado, a fala de quem renovou com a Wise
export function PorQueGratis({ itens }: { itens: Item[] }) {
  return (
    <div className={cn(GRADE, "mt-14 grid gap-y-12 lg:mt-20")}>
      <ul className="border-t border-white/10 lg:col-span-7">
        {itens.map((x, i) => (
          <li key={`${i}-${x.titulo}`} className="border-b border-white/10 py-7">
            <h3 className="break-words text-[20px] font-semibold leading-snug lg:text-[22px]">{x.titulo}</h3>
            {x.texto && <p className="mt-2 max-w-[52ch] text-[16px] leading-[1.6] text-neutro-300">{x.texto}</p>}
          </li>
        ))}
      </ul>
      <div className="lg:col-span-4 lg:col-start-9 lg:pt-7">
        <Citacao fala={FALAS.renovando} />
      </div>
    </div>
  );
}

// Os cinco pilares da matriz em linhas, e os cinco critérios embaixo
export function LinhasPilares() {
  return (
    <>
      <ol className="mt-14 border-t border-white/10 lg:mt-20">
        {PILARES.map((p, i) => (
          <li key={p.chave} className={cn(GRADE, "grid grid-cols-[2.5rem_1fr] gap-x-4 gap-y-2 border-b border-white/10 py-6 lg:items-baseline lg:py-8")}>
            <span aria-hidden className="text-[15px] tabular-nums text-neutro-300 lg:col-span-1">{i + 1}</span>
            <h3 className="min-w-0 break-words text-[20px] font-semibold leading-snug lg:col-span-4 lg:col-start-2 lg:text-[24px]">{p.nome}</h3>
            <p className="col-start-2 text-[16px] leading-[1.6] text-neutro-300 lg:col-span-6 lg:col-start-7 lg:text-[17px]">{p.dica}</p>
          </li>
        ))}
      </ol>
      <div className={cn(GRADE, "mt-10")}>
        <p className="text-[15px] text-neutro-300 lg:col-span-4 lg:col-start-2">Cada pilar é visto por cinco critérios</p>
        <ul className="mt-4 flex flex-wrap gap-2 lg:col-span-6 lg:col-start-7 lg:mt-0">
          {CRITERIOS.map((c) => (
            <li key={c.chave} className="rounded-full border border-white/15 px-3 py-1.5 text-[14px]">{c.nome}</li>
          ))}
        </ul>
      </div>
    </>
  );
}

// O recibo que zera: os valores de referência do diagnóstico e do Hub, a soma riscada e o "pra você"
export function Recibo({ valores, perfil }: { valores: Valores; perfil: string }) {
  const linhas = [
    { titulo: "Reunião de diagnóstico e plano de ação", texto: `Cerca de 2 horas, online ou presencial, com a equipe da Wise Makers, pela Matriz de Governança Comercial 5x5, e o plano de ação de 3 meses. Para empresas ${perfil}.`, valor: reais(valores.diagnostico) },
    { titulo: "Acesso ao portal", texto: "Plano em tarefas, Método Wise em 22 etapas, mais de 20 horas de aulas, calculadoras, planilhas e checklists.", valor: reais(valores.hub) },
  ];
  return (
    <div className="rounded-[20px] bg-card p-6 sm:p-8 lg:p-10">
      <ul>
        {linhas.map((h) => (
          <li key={h.titulo} className="grid grid-cols-[1fr_auto] gap-x-6 border-b border-dashed border-white/15 pb-6 pt-1 [&+&]:pt-6">
            <span className="min-w-0">
              <span className="block text-[17px] font-semibold leading-snug">{h.titulo}</span>
              <span className="mt-2 block text-[15px] leading-[1.55] text-neutro-300">{h.texto}</span>
            </span>
            <span className="text-[17px] tabular-nums text-neutro-300">{h.valor}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-4 pt-6 text-[16px] text-neutro-300">
        Valor de referência
        <span className="tabular-nums line-through decoration-neutro-500">{reais(valores.total)}</span>
      </p>
      <p className="mt-6 flex items-end justify-between gap-4 border-t border-white/10 pt-6">
        <span className="text-[17px] font-semibold">Pra você</span>
        <span className="font-display text-[56px] font-semibold leading-none tabular-nums text-menta-400 lg:text-[72px]">R$&nbsp;0</span>
      </p>
    </div>
  );
}

// Formatos pra seguir com a Wise depois do diagnóstico, do preço mais alto ao mais baixo (ancoragem): os avulsos
// vêm primeiro, compactos, e a consultoria contínua fecha a seção em destaque, com quanto ela economiza por mês.
// O item com planos é o destaque; os outros são as âncoras. "ponte" é a frase que liga os avulsos ao destaque.
export function Formatos({ itens, nota, ponte, acao }: { itens: Item[]; nota?: string; ponte?: string; acao?: ReactNode }) {
  if (!itens.length) return null;
  const principal = itens.find((i) => i.planos?.length) ?? itens[itens.length - 1];
  const ancoras = itens.filter((i) => i !== principal);
  return (
    <>
      {ancoras.length > 0 && (
        <ul className={cn("mt-14 grid gap-6 lg:mt-20 lg:gap-8", ancoras.length > 1 && "md:grid-cols-2")}>
          {ancoras.map((o, i) => (
            <li key={`${i}-${o.titulo}`} className="flex min-w-0 flex-col rounded-[20px] border border-white/10 p-7 sm:p-8">
              {o.destaque && <p className="text-[15px] text-neutro-300">{o.destaque}</p>}
              <h3 className="mt-2 break-words font-display text-[26px] font-semibold leading-tight tracking-[-0.02em]">{o.titulo}</h3>
              <Preco item={o} />
              {o.texto && <p className="mt-4 text-[15px] leading-[1.6] text-neutro-300">{o.texto}</p>}
              {o.pontos && o.pontos.length > 0 && <Pontos pontos={o.pontos} discreto className="mt-5 border-t border-white/10 pt-5 text-[15px]" />}
            </li>
          ))}
        </ul>
      )}
      {ponte && ancoras.length > 0 && (
        <p className="mt-14 flex items-center gap-4 text-[17px] font-semibold lg:mt-16 lg:text-[19px]">
          <span aria-hidden className="h-px w-8 shrink-0 bg-menta-500/70 sm:w-14" />
          <span className="min-w-0">{ponte}</span>
        </p>
      )}
      <article className={cn("rounded-[24px] bg-card p-7 ring-1 ring-inset ring-menta-500/50 sm:p-10 lg:grid lg:grid-cols-12 lg:gap-x-8 lg:p-14", ancoras.length ? "mt-8" : "mt-14 lg:mt-20")}>
        <div className="min-w-0 lg:col-span-7">
          {principal.destaque && <p className="text-[15px] font-semibold text-menta-300">{principal.destaque}</p>}
          <h3 className="mt-3 break-words font-display text-[34px] font-semibold leading-[1.05] tracking-[-0.025em] sm:text-[44px] lg:text-[52px]">{principal.titulo}</h3>
          {principal.texto && <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.6] text-neutro-300 lg:text-[19px]">{principal.texto}</p>}
          <Preco item={principal} grande />
          {principal.planos && principal.planos.length > 0 && (
            <ul className="mt-8 space-y-4">
              {principal.planos.map((x) => (
                <li key={x.titulo} className="min-w-0 rounded-[16px] border border-white/10 p-5 sm:p-6">
                  <p className="text-[15px] leading-snug text-neutro-300">{x.titulo}</p>
                  <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
                    <span className="font-display text-[36px] font-semibold tabular-nums tracking-[-0.02em] sm:text-[44px]">{x.preco}</span>
                    {x.unidade && <span className="text-[16px] text-neutro-300">{x.unidade}</span>}
                  </p>
                  {x.ganho && <p className="mt-2 text-[15px] font-semibold leading-snug text-menta-300">{x.ganho}</p>}
                </li>
              ))}
            </ul>
          )}
          {acao && <div className="mt-8">{acao}</div>}
        </div>
        {principal.pontos && principal.pontos.length > 0 && (
          <div className="mt-10 min-w-0 border-t border-white/10 pt-8 lg:col-span-5 lg:mt-0 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <p className="text-[15px] text-neutro-300">O que entra todo mês</p>
            <Pontos pontos={principal.pontos} className="mt-5 text-[17px]" />
          </div>
        )}
      </article>
      {nota && <p className="mt-12 max-w-[60ch] border-l-2 border-menta-500/60 pl-4 text-[17px] leading-snug">{nota}</p>}
    </>
  );
}

function Preco({ item, grande = false }: { item: Item; grande?: boolean }) {
  if (!item.preco) return null;
  return (
    <div className={grande ? "mt-8" : "mt-4"}>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className={cn("font-display font-semibold tabular-nums tracking-[-0.02em]", grande ? "text-[44px] sm:text-[56px]" : "text-[30px] sm:text-[34px]")}>{item.preco}</span>
        {item.unidade && <span className="text-[16px] text-neutro-300">{item.unidade}</span>}
      </p>
      {item.condicao && <p className="mt-2 text-[15px] leading-snug text-neutro-300">{item.condicao}</p>}
    </div>
  );
}

function Pontos({ pontos, className, discreto = false }: { pontos: string[]; className?: string; discreto?: boolean }) {
  return (
    <ul className={cn(discreto ? "space-y-2.5 text-neutro-300" : "space-y-3.5", className)}>
      {pontos.map((t) => (
        <li key={t} className="flex gap-3 leading-snug"><Check aria-hidden className={cn("mt-0.5 h-5 w-5 shrink-0", discreto ? "text-neutro-500" : "text-menta-400")} />{t}</li>
      ))}
    </ul>
  );
}

// Cases: a média grande à esquerda e o ranking com barras finas, do banco
export function RankingCases({ cases, nota }: { cases: ResumoCases; nota?: string }) {
  if (!cases.itens.length) return null;
  const itens = [...cases.itens].sort((a, b) => Number(b.crescimento) - Number(a.crescimento));
  const maior = Math.max(...itens.map((c) => Math.abs(Number(c.crescimento))), 1);
  return (
    <div className="mt-14 grid gap-12 lg:mt-20 lg:grid-cols-12 lg:gap-x-8">
      <div className="lg:col-span-4">
        {cases.media !== null && (
          <>
            <p className="font-display text-[88px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-menta-400 lg:text-[120px]">
              {cases.media > 0 ? "+" : ""}{cases.media}%
            </p>
            <p className="mt-4 text-[19px] font-semibold leading-snug">de faturamento em média nos cases ao lado</p>
          </>
        )}
        {nota && <p className="mt-4 max-w-[40ch] text-[15px] leading-[1.55] text-neutro-300">{nota}</p>}
      </div>
      <ol className="border-t border-white/10 lg:col-span-8">
        {itens.map((c) => (
          <li key={c.empresa} className="grid grid-cols-[1fr_auto] gap-x-6 border-b border-white/10 py-5">
            <span className="min-w-0">
              <span className="block break-words text-[17px] font-semibold leading-snug">{c.empresa}</span>
              <span className="mt-1 block break-words text-[15px] text-neutro-300">{c.segmento}, {c.periodo}</span>
            </span>
            <span className="text-[22px] font-semibold tabular-nums leading-none">{percentualCase(Number(c.crescimento))}</span>
            <span aria-hidden className="col-span-2 mt-4 block h-1 rounded-full bg-white/[0.07]">
              <span className="block h-1 rounded-full bg-neutro-300" style={{ width: `${(Math.abs(Number(c.crescimento)) / maior) * 100}%` }} />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Prova da marca: exemplos diretos de clientes (sem contar quantas empresas), os depoimentos em vídeo e a fala de quem
// viveu o processo. Os números que não estão no banco (lucro e mês recorde) vêm da página de cases da Wise de 09/12/2026.
const PROVAS_FIXAS = [
  { numero: "3x", texto: "o lucro da Florart's Decor em 2026, sobre 2025" },
  { numero: "+105%", texto: "de faturamento na Fusion Alumínios em novembro de 2025, sobre novembro de 2024" },
];

export function Depoimentos({ cabeca, cases }: { cabeca: ReactNode; cases: ResumoCases }) {
  const [aberto, setAberto] = useState<Depoimento | null>(null);
  const maiores = [...cases.itens].sort((a, b) => Number(b.crescimento) - Number(a.crescimento)).slice(0, 2);
  const provas = [
    ...maiores.map((c) => ({ numero: percentualCase(Number(c.crescimento)), texto: `de faturamento na ${c.empresa}, de ${c.periodo}` })),
    ...PROVAS_FIXAS,
  ];
  return (
    <>
      {cabeca}
      <dl className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 border-t border-white/10 pt-10 lg:mt-20 lg:grid-cols-4 lg:gap-x-8">
        {provas.map((x) => (
          <div key={x.texto} className="min-w-0">
            <dt className="sr-only">{x.texto}</dt>
            <dd className="font-display text-[40px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:text-[52px] lg:text-[60px]">{x.numero}</dd>
            <dd aria-hidden className="mt-3 max-w-[24ch] text-[15px] leading-snug text-neutro-300">{x.texto}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-[13px] text-neutro-300">Faturamento de cada empresa no período com a Wise contra os mesmos meses do ano anterior, pelas planilhas dos próprios clientes.</p>

      <ul className="mt-16 grid gap-12 md:grid-cols-2 md:gap-8 lg:mt-24">
        {DEPOIMENTOS.map((d) => (
          <li key={d.video} className="min-w-0">
            <button type="button" onClick={() => setAberto(d)} aria-label={`Assistir ao depoimento ${d.caso?.nome ?? "da " + d.empresa}`}
              className="group relative block w-full overflow-hidden rounded-[24px] bg-card text-left">
              <img src={d.capa} alt="" width={360} height={640} loading="lazy" decoding="async"
                className="aspect-[4/5] lg:aspect-square h-auto w-full object-cover object-[50%_22%]" />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-neutro-1000/90 via-neutro-1000/40 to-transparent" />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 sm:p-8">
                <span className="min-w-0">
                  <span className="block font-display text-[44px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-puro sm:text-[56px]">{d.numero}</span>
                  <span className="mt-2 block text-[15px] text-puro/80">{d.legenda}</span>
                </span>
                <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-puro text-primary-foreground transition-transform duration-150 ease-out group-hover:scale-105 group-active:scale-95 motion-reduce:transition-none">
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                </span>
              </span>
            </button>
            <div className="mt-6 sm:px-2">
              <h3 className="text-[19px] font-semibold">{d.empresa}</h3>
              <p className="mt-1 text-[14px] text-neutro-300">{d.segmento}</p>
              <p className="mt-4 text-[16px] leading-[1.6]">{d.texto}</p>
              {d.detalhe && <p className="mt-2 text-[15px] leading-snug text-neutro-300">{d.detalhe}</p>}
              {d.caso && <LinkCaso caso={d.caso} nome={d.caso.nome} />}
            </div>
          </li>
        ))}
      </ul>

      <div className={cn(GRADE, "mt-20 lg:mt-28")}>
        <Citacao fala={FALAS.recorde} grande className="lg:col-span-9 lg:col-start-2" />
      </div>

      <Dialog open={!!aberto} onOpenChange={(v) => !v && setAberto(null)}>
        <DialogContent className="w-[min(400px,calc(100vw-2rem))] max-w-none gap-0 overflow-hidden rounded-[14px] border-white/10 bg-neutro-1000 p-0">
          <div className="px-4 py-3 pr-12">
            <DialogTitle className="text-sm font-semibold">Depoimento {aberto?.empresa}</DialogTitle>
            <DialogDescription className="text-xs text-neutro-300">{aberto?.numero} {aberto?.legenda}</DialogDescription>
          </div>
          {aberto && (
            <iframe src={`https://www.youtube-nocookie.com/embed/${aberto.video}?autoplay=1&rel=0&playsinline=1`} title={`Depoimento ${aberto.empresa}`}
              className="aspect-[9/16] max-h-[78vh] w-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// Comparação em tabela aberta: só linhas horizontais, a última coluna em destaque
export function TabelaLadoALado({ legenda, colunas, linhas, marcas, custo }: {
  legenda: string; colunas: string[]; linhas: Item[]; marcas: boolean[]; custo: { rotulo: string; valores: ReactNode[] };
}) {
  const ultima = colunas.length - 1;
  return (
    <table className="mt-14 w-full table-fixed text-left lg:mt-20">
      <caption className="sr-only">{legenda}</caption>
      <thead>
        <tr className="border-b border-white/15">
          <th scope="col" className="py-4 pr-3"><span className="sr-only">O que entra</span></th>
          {colunas.map((c, i) => (
            <th key={c} scope="col" className={cn("w-[4.5rem] px-0.5 py-4 text-center align-bottom text-[12px] font-normal leading-snug sm:w-36 sm:text-[15px] lg:w-48", i === ultima ? "font-semibold text-menta-300" : "text-neutro-300")}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((l, n) => (
          <tr key={`${n}-${l.titulo}`} className="border-b border-white/10">
            <th scope="row" className="break-words py-5 pr-3 text-[15px] font-normal leading-snug sm:text-[17px]">{l.titulo}</th>
            {marcas.map((v, k) => (
              <td key={k} className="px-0.5 py-5 text-center">
                {v ? <Check className={cn("mx-auto h-5 w-5", k === ultima ? "text-menta-400" : "text-foreground")} aria-label="Sim" />
                  : <X className="mx-auto h-5 w-5 text-neutro-500" aria-label="Não" />}
              </td>
            ))}
          </tr>
        ))}
        <tr>
          <th scope="row" className="py-6 pr-3 text-[15px] font-semibold sm:text-[17px]">{custo.rotulo}</th>
          {custo.valores.map((v, k) => (
            <td key={k} className={cn("px-1 py-6 text-center tabular-nums", k === custo.valores.length - 1 ? "font-display text-[22px] font-semibold text-menta-400 sm:text-[32px]" : "text-[14px] text-neutro-300 sm:text-[16px]")}>{v}</td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

// Perguntas frequentes: o título fica parado à esquerda enquanto as perguntas rolam à direita
export function Perguntas({ titulo, rotulo, perguntas }: { titulo: string; rotulo?: string; perguntas: Pergunta[] }) {
  return (
    <div className={GRADE}>
      <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
        <h2 className="max-w-[16ch] break-words font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[40px] lg:text-[44px]">{titulo}</h2>
        {rotulo && <p className="mt-4 text-[15px] text-neutro-300">{rotulo}</p>}
      </div>
      <div className="mt-12 border-t border-white/10 lg:col-span-7 lg:col-start-6 lg:mt-0">
        {perguntas.map((q, i) => (
          <details key={`${i}-${q.pergunta}`} className="group border-b border-white/10 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-6 py-5 text-[17px] font-semibold leading-snug transition-colors duration-150 hover:text-menta-300 lg:text-[19px]">
              <span className="min-w-0 break-words">{q.pergunta}</span>
              <Plus aria-hidden className="h-5 w-5 shrink-0 text-neutro-300 transition-transform duration-200 ease-out group-open:rotate-45 motion-reduce:transition-none" />
            </summary>
            <p className="max-w-[64ch] whitespace-pre-line pb-6 text-[16px] leading-[1.65] text-neutro-300 lg:text-[17px]">{q.resposta}</p>
            {q.links && q.links.length > 0 && (
              <ul className="-mt-2 flex flex-wrap gap-3 pb-7">
                {q.links.map((l) => (
                  <li key={l.url}>
                    <a href={l.url} target="_blank" rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 px-4 text-[15px] font-semibold transition-colors duration-150 hover:border-menta-400 hover:text-menta-300">
                      <IconeLink tipo={l.tipo} />{l.rotulo}<span className="sr-only"> (abre em outra aba)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}

// Fotos da equipe: uma grande e duas menores ao lado, nunca três iguais
const FOTOS = {
  grande: { src: "/landing/equipe.webp", alt: "Equipe da Wise Makers reunida no palco de uma imersão", legenda: "O time da Wise Makers", posicao: "object-center", w: 900, h: 600 },
  menores: [
    { src: "/landing/igor-retrato.webp", alt: "Igor, diretor da Wise Makers", legenda: "Igor, diretor da Wise Makers", posicao: "object-[50%_22%]", w: 900, h: 1350 },
    { src: "/landing/aula-bant.webp", alt: "Consultor da Wise Makers dando aula sobre qualificação de leads com a metodologia BANT", legenda: "Aula da imersão: qualificação de leads", posicao: "object-center", w: 900, h: 600 },
  ],
};
export function FotosEquipe() {
  const foto = (f: typeof FOTOS.grande, classe: string) => (
    <figure className="min-w-0">
      <img src={f.src} alt={f.alt} width={f.w} height={f.h} loading="lazy" decoding="async"
        className={cn("h-auto w-full rounded-[20px] object-cover", f.posicao, classe)} />
      <figcaption className="mt-3 text-[14px] text-neutro-300">{f.legenda}</figcaption>
    </figure>
  );
  return (
    <div className="mt-14 grid gap-8 lg:mt-20 lg:grid-cols-12">
      <div className="lg:col-span-8">{foto(FOTOS.grande, "aspect-[3/2]")}</div>
      <div className="grid gap-8 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1 lg:content-between">
        {FOTOS.menores.map((f) => <div key={f.src}>{foto(f, "aspect-[16/10]")}</div>)}
      </div>
    </div>
  );
}

// Campo do formulário desta página: rótulo maior e campos de 48 px, com o mesmo id de erro de antes
export function CampoCliente({ id, rotulo, erro, children, className }: { id: string; rotulo: string; erro?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id} className="text-[15px] font-normal text-neutro-100">{rotulo}</Label>
      {children}
      {erro && <p id={`${id}-erro`} className="text-[14px] text-destructive">{erro}</p>}
    </div>
  );
}

// Ícones dos links da Wise Makers: o lucide desta versão não traz Instagram nem YouTube, então os dois são desenhados no mesmo traço
function IconeLink({ tipo }: { tipo: LinkPergunta["tipo"] }) {
  const classe = "h-[18px] w-[18px] shrink-0";
  if (tipo === "site") return <Globe aria-hidden className={classe} />;
  if (tipo === "whatsapp") return <MessageCircle aria-hidden className={classe} />;
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={classe}>
      {tipo === "instagram" ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <path d="M17.5 6.5h.01" />
        </>
      ) : (
        <>
          <rect x="2" y="5" width="20" height="14" rx="4" />
          <path d="m10 9 5 3-5 3z" />
        </>
      )}
    </svg>
  );
}
