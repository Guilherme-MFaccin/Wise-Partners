import { CalendarDays, Check, ClipboardList, Coins, Eye, EyeOff, Handshake, Receipt, Store, UserRound } from "lucide-react";
import { PASSOS_CLIENTE } from "@/components/app-parceiro/jornada";
import { VISOES } from "@/components/resultados/dados";
import { LISTA_PROCESSOS } from "@/components/rfp/processos";
import { cn } from "@/lib/utils";
import { BRILHO, CHEIO, depois, DO_LADO, ENTRA, F, Lado, P, Palco, Pilula, S, T, Texto, type Explicacao } from "./pecas";

// Consultoria: o batimento da empresa
function Consultoria() {
  return (
    <>
      <Palco tom="noite" className="px-6 pb-7 pt-14 sm:px-10">
        {([["Usando o plano", "M0 30 H60 L72 8 L86 52 L98 30 H150 L162 8 L176 52 L188 30 H240 L252 8 L266 52 L278 30 H400", BRILHO], ["Parou", "M0 30 H60 L72 14 L86 44 L98 30 H400", "text-puro/60"]] as const).map(([nome, d, cor]) => (
          <div key={nome} className="grid grid-cols-[6.5rem_1fr] items-center gap-4 border-b border-puro/15 py-3 last:border-0 sm:grid-cols-[8rem_1fr]">
            <span className="text-sm font-semibold">{nome}</span>
            <svg viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden className={cn("h-14 w-full", cor)}><path d={d} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" pathLength={1} className="[stroke-dasharray:1] motion-safe:animate-[tracar_1.4s_ease-out_both]" /></svg>
          </div>
        ))}
      </Palco>
      <Texto>
        <T>Aqui se mede ritmo, não tamanho</T>
        <P>O que conta é se a empresa está usando o plano. Quem ficou <F>mais de 14 dias sem mexer em nada</F> passa para "Parou" e sobe para o alto.</P>
        <P>Empresa parada raramente avisa. Ligue antes que vire desistência e pergunte por uma tarefa só: a próxima.</P>
        <S className="mt-7">Duas origens, para não estranhar</S>
        <P className="mt-1"><F>Consultoria:</F> fez o diagnóstico em reunião e tem consultor. <F>Formulário guiado:</F> respondeu sozinha e recebeu o plano direto no portal.</P>
      </Texto>
    </>
  );
}

// Clientes indicados, pela Wise: duas telas, um quadro
function Clientes() {
  const cols = PASSOS_CLIENTE.slice(2, 5);
  const quadro = (nome: string, dela: string, escuro?: boolean) => (
    <div className={cn("rounded-[16px] p-3.5", escuro ? "bg-[rgb(var(--faixa-fundo))] text-puro" : "bg-card ring-1 ring-border")}>
      <p className="text-sm font-semibold">{nome}</p><p className={cn("text-xs", escuro ? "text-puro/75" : "text-muted-foreground")}>{dela}</p>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {cols.map((c, i) => <div key={c.id} className={cn("min-h-[5.5rem] rounded-[8px] p-1.5", escuro ? "bg-puro/10" : "bg-muted")}><p className="text-xs leading-tight">{c.marco}</p>{i === 2 && <span style={depois(300)} className={cn(DO_LADO, "mt-2 block h-8 rounded-[6px]", escuro ? "bg-[rgb(var(--faixa-brilho))]" : "bg-primary")} />}</div>)}
      </div>
    </div>
  );
  return (
    <>
      <Palco tom="claro" className="grid gap-3 px-5 pb-6 pt-14 sm:grid-cols-2 sm:gap-5 sm:px-8">{quadro("Você vê", "Os clientes de todos os parceiros", true)}{quadro("O parceiro vê", "O mesmo quadro, só com os dele")}</Palco>
      <Texto>
        <T>O parceiro está olhando este cartão agora</T>
        <P>Quando você registra uma conversa na página do cliente, o cartão muda de coluna aqui <F>e no portal de quem indicou</F>, ao mesmo tempo. Você não arrasta nada.</P>
        <blockquote className="mt-6 border-l-2 border-menta-500 pl-4 text-lg font-medium leading-snug tracking-[-0.014em]">"E aquele cliente que eu indiquei?"</blockquote>
        <P>Essa pergunta só chega quando o quadro ficou parado. Registrar cada contato responde antes de ela ser feita.</P>
      </Texto>
    </>
  );
}

// Um cliente: a folha do calendário
function Cliente() {
  return (
    <Lado colunas="md:grid-cols-[0.85fr_1fr]" cena={
      <Palco tom="menta" className="grid min-h-[16rem] place-items-center p-6">
        <div className="w-44 -rotate-3 overflow-hidden rounded-[18px] bg-card text-center text-foreground shadow-[var(--sombra-flutuante)]">
          <p className="flex items-center justify-center gap-2 bg-[rgb(var(--verde-wise))] py-2.5 text-sm font-semibold text-puro"><CalendarDays className="size-4" aria-hidden />Próximo passo</p>
          <p aria-hidden className="py-4 font-display text-7xl font-bold leading-none tracking-[-0.04em]">?</p>
          <p className="border-t border-dashed border-foreground/25 px-3 py-2.5 text-sm text-muted-foreground">Quem faz, e até quando</p>
        </div>
      </Palco>
    }>
      <T>Não feche esta página com a data em branco</T>
      <P>Aqui está tudo sobre a empresa que o parceiro trouxe: o que já foi dito, os dados que ela mandou e o que falta.</P>
      <P>Leia, converse, registre. E antes de sair, marque <F>o próximo passo e o dia dele</F>. Cliente sem próximo passo esfria sem ninguém perceber.</P>
      <P>Se tiver poucos minutos, use nesta ordem: histórico, etapa, tarefas.</P>
    </Lado>
  );
}

// RFP da Wise: quem enxerga o quê, em tabela
function Rfp() {
  const linhas: [string, boolean, boolean, boolean][] = [["O que o cliente pediu", true, true, true], ["Todos os que concorrem", true, true, false], ["A proposta de cada um", true, true, false], ["A própria conversa", true, true, true], ["As notas internas", true, false, false]];
  const V = ({ v, quem }: { v: boolean; quem: string }) => <td className="py-3 text-center"><span className="sr-only">{quem} {v ? "vê" : "não vê"}</span>{v ? <Eye className="mx-auto size-5 text-menta-400" aria-hidden /> : <EyeOff className="mx-auto size-5 text-muted-foreground/60" aria-hidden />}</td>;
  return (
    <>
      <Texto className="pr-16">
        <T>Um pedido, três plateias</T>
        <P>RFP é a sigla em inglês para pedido de proposta. Abra um quando o cliente precisa de algo que a Wise não faz, e chame empresas da Comunidade para concorrer.</P>
      </Texto>
      <div className="px-3 sm:px-8">
        <table className="w-full text-[0.9375rem]">
          <thead><tr className="align-bottom text-sm font-semibold"><th className="w-[40%] pb-3 text-left font-normal text-muted-foreground max-sm:pl-3">Quem vê</th>
            <th className="rounded-t-[14px] bg-[rgb(var(--verde-wise))] px-1 pb-2 pt-3 font-semibold text-puro"><ClipboardList className="mx-auto mb-1 size-5" aria-hidden />Wise</th>
            <th className="px-1 pb-2 pt-3 font-semibold"><UserRound className="mx-auto mb-1 size-5" aria-hidden />Cliente</th><th className="px-1 pb-2 pt-3 font-semibold"><Store className="mx-auto mb-1 size-5" aria-hidden />Fornecedor</th></tr></thead>
          <tbody>{linhas.map(([x, w, c, fo]) => <tr key={x} className="border-t border-border"><th scope="row" className="py-3 text-left font-medium leading-snug max-sm:pl-3">{x}</th><V v={w} quem="Wise" /><V v={c} quem="Cliente" /><V v={fo} quem="Fornecedor" /></tr>)}</tbody>
        </table>
      </div>
      <Texto>
        <S>As colunas do quadro mudam com o que se vende</S>
        <P className="mt-1">Comprar um sistema não é como contratar uma pessoa. Escolha o tipo no alto do quadro:</P>
        <p className="mt-3 flex flex-wrap gap-1.5">{LISTA_PROCESSOS.map((p) => <Pilula key={p.id}>{p.nome}</Pilula>)}</p>
      </Texto>
    </>
  );
}

// Um pedido de RFP: raias de corrida
function Pedido() {
  const raias = ["78%", "46%", "22%"];
  return (
    <>
      <Palco tom="brisa" rotulo="Três fornecedores em raias, cada um em um ponto diferente do caminho até a escolha" className="px-5 pb-6 pt-14 sm:px-9">
        <div className="relative space-y-2 pr-12">
          {raias.map((w, i) => (
            <div key={w} className="relative h-12 rounded-full bg-card/80 ring-1 ring-border"><div style={{ width: w, ...depois(i * 130) }} className={cn(DO_LADO, "flex h-full items-center justify-end rounded-full bg-[rgb(var(--verde-wise))] pr-1.5")}><Store className="size-9 rounded-full bg-puro p-2 text-[rgb(var(--verde-wise))]" /></div></div>
          ))}
          <span className="absolute inset-y-0 right-0 flex w-9 flex-col items-center justify-center rounded-[10px] bg-primary text-primary-foreground"><Check className="size-5" /></span>
        </div>
        <div className="mt-3 flex justify-between pr-12 text-xs font-medium"><span>Convite</span><span>Conversa</span><span>Proposta</span><span>Escolha</span></div>
      </Palco>
      <Texto>
        <T>Cada fornecedor corre na sua raia</T>
        <P>É normal um estar na proposta e outro ainda no convite. O que trava a escolha é ninguém contar que andou.</P>
        <P>Falou com o cliente? <F>Registre o que ele disse</F> e atualize a raia de cada empresa.</P>
        <p className="mt-5 flex items-start gap-3 rounded-[14px] bg-muted p-4 text-[0.9375rem] leading-relaxed"><Eye className="mt-0.5 size-5 shrink-0" aria-hidden /><span>O que você marcar como <strong className="font-semibold">visível</strong> aparece para o cliente. O resto fica só entre nós.</span></p>
      </Texto>
    </>
  );
}

// Comissões da Wise: de quem é a vez
function Comissoes() {
  const vez = [[Handshake, "O cliente", "fecha e paga", "Aguardando"], [Coins, "O portal", "libera quando o pagamento compensa", "A pagar"], [Receipt, "O parceiro", "manda a nota fiscal", "Nota recebida"], [Check, "O Financeiro", "confere, paga e registra", "Paga"]] as const;
  return (
    <div className="grid md:grid-cols-[1.05fr_1fr]">
      <ol className="bg-[rgb(var(--faixa-fundo))] px-6 pb-7 pt-8 text-puro sm:px-8">
        {vez.map(([I, quem, faz, estado], i) => (
          <li key={quem} style={depois(i * 110)} className={cn(ENTRA)}>
            <div className="flex items-center gap-4"><span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-full", i === 3 ? CHEIO : "bg-puro/12 ring-1 ring-puro/25")}><I className="size-5" /></span>
              <p className="min-w-0 flex-1 text-[0.9375rem] leading-snug"><strong className="block font-semibold">{quem}</strong><span className="text-puro/85">{faz}</span></p></div>
            <p className="ml-[1.375rem] flex items-center gap-3 border-l border-puro/30 py-2.5 pl-6 text-sm"><span className={cn("font-semibold", BRILHO)}>{estado}</span></p>
          </li>
        ))}
      </ol>
      <Texto className="self-center">
        <T className="pr-8">Sempre falta alguém fazer alguma coisa</T>
        <P>Cada comissão espera por uma pessoa. O nome em verde é o estado que você vê na lista, e diz <F>de quem é a vez</F>.</P>
        <P>O parceiro acompanha cada mudança no portal dele. Se a nota ainda não veio, lembre antes que ele pergunte pelo dinheiro.</P>
        <P>Nenhuma comissão é paga sem o pagamento do cliente ter compensado.</P>
      </Texto>
    </div>
  );
}

// Resultados: seis perguntas, uma por visão
function Resultados() {
  return (
    <>
      <Palco tom="papel" className="border-b border-border px-6 pb-6 pt-14 sm:px-10">
        <svg viewBox="0 0 520 96" role="img" aria-label="O caminho que afina: parceiros, clientes, contratos e comissão paga" className="w-full">
          <path d="M0 4 C130 4 150 24 260 32 S420 42 520 42 V54 C420 54 370 56 260 64 S130 92 0 92 Z" className="fill-chart-1/25" /><path d="M0 24 C130 24 170 38 260 41 S420 46 520 46 V50 C420 50 350 52 260 55 S130 72 0 72 Z" className="fill-chart-1" />
        </svg>
        <p className="mt-1 flex justify-between text-xs font-semibold sm:text-sm"><span>Parceiro entra</span><span>Indica</span><span>Cliente fecha</span><span>Comissão</span></p>
      </Palco>
      <Texto>
        <T>Escolha a pergunta antes de olhar o número</T>
        <P>O painel segue o dinheiro do começo ao fim. Cada visão no alto da tela responde a uma pergunta diferente:</P>
        <dl className="mt-6">
          {VISOES.map((v) => <div key={v.id} className="grid gap-0.5 border-t border-border py-3 sm:grid-cols-[11rem_1fr] sm:gap-6"><dt className="font-semibold">{v.rotulo}</dt><dd className="text-[0.9375rem] leading-snug text-muted-foreground">{v.pergunta}</dd></div>)}
        </dl>
        <P className="border-t border-border pt-4"><F>Desconfiou de um número?</F> Toque nele. Abre a lista de quem está dentro da conta. As contas de demonstração nunca entram.</P>
      </Texto>
    </>
  );
}

export const NEGOCIO: Record<string, Explicacao> = {
  "wise-consultoria": { largura: "m", Corpo: Consultoria }, "wise-clientes": { largura: "m", Corpo: Clientes }, "wise-cliente": { largura: "g", Corpo: Cliente }, "wise-rfp": { largura: "m", Corpo: Rfp },
  "wise-pedido": { largura: "m", Corpo: Pedido }, "wise-comissoes": { largura: "g", Corpo: Comissoes }, "wise-resultados": { largura: "m", Corpo: Resultados },
};
