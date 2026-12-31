import { CalendarDays, Check, Coins, Eye, Handshake, KeyRound, Receipt, ShoppingBag, Store } from "lucide-react";
import { PASSOS_CLIENTE } from "@/components/app-parceiro/jornada";
import { LISTA_PROCESSOS } from "@/components/rfp/processos";
import { cn } from "@/lib/utils";
import { BRILHO, CHEIO, depois, DO_LADO, ENTRA, F, Lado, P, Palco, Pilula, S, T, Texto, type Explicacao } from "./pecas";

// Consultoria: a chave do portal, da fila até a entrega
function Consultoria() {
  const passos = [["Na fila", "A empresa foi indicada e tem 10 dias úteis para marcar a reunião."], ["Marcada", "A reunião tem dia. No fim das vagas, ela já segura a dela."], ["Usada", "O diagnóstico foi concluído e a empresa aceitou a pesquisa."]] as const;
  return (
    <>
      <Palco tom="noite" className="px-6 pb-8 pt-14 sm:px-10">
        <div className="relative grid grid-cols-3 border-t-4 border-puro/30">
          {passos.map(([nome], i) => (
            <div key={nome} style={depois(i * 130)} className={cn(ENTRA, "flex flex-col items-center")}>
              <span aria-hidden className="h-6 w-0.5 bg-puro/30" />
              <span className={cn("grid size-16 place-items-center rounded-full", i === 0 ? "border-2 border-dashed border-puro/50 text-puro/60" : i === 1 ? "bg-puro text-[rgb(var(--verde-wise))]" : "bg-menta-500 text-[rgb(var(--verde-wise))]")}><KeyRound className="size-7" aria-hidden /></span>
              <span className="mt-3 text-sm font-semibold">{nome}</span>
            </div>
          ))}
        </div>
      </Palco>
      <Texto>
        <T>A vaga só é usada quando o diagnóstico acontece</T>
        <dl className="mt-5 divide-y divide-border border-y border-border">
          {passos.map(([nome, texto]) => <div key={nome} className="grid gap-1 py-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4"><dt className="font-semibold">{nome}</dt><dd className="text-[0.9375rem] leading-relaxed text-muted-foreground">{texto}</dd></div>)}
        </dl>
        <P>O prazo passou e ninguém marcou? Ligue. Se a empresa ainda quer, clique em <F>Dar mais 10 dias úteis</F>. Quem recusa a pesquisa faz a consultoria igual, sem ocupar vaga.</P>
        <S className="mt-7">Quem já tem a área no portal</S>
        <P className="mt-1">A segunda lista mostra se a empresa usa o plano. Mais de 14 dias sem mexer em nada, ela passa para "Parou" e sobe para o alto. Ligue e pergunte por uma tarefa só: a próxima.</P>
      </Texto>
    </>
  );
}

// Um cliente da consultoria: o mural das tarefas, mês a mês. Cada quadrado é uma tarefa
function ClienteDaConsultoria() {
  const meses = [[12, 12], [10, 4], [8, 0]]; // as tarefas ficam nos 3 primeiros meses; o acesso dura 6
  return (
    <>
      <Palco tom="menta" className="px-6 pb-7 pt-14 sm:px-10">
        <div role="img" aria-label="Três meses de plano: o primeiro com todas as tarefas feitas, o segundo pela metade e o terceiro por fazer" className="grid grid-cols-3 gap-5 sm:gap-10">
          {meses.map(([total, feitas], m) => (
            <div key={m}>
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                {Array.from({ length: total }, (_, i) => <span key={i} style={depois(m * 160 + i * 25)} className={cn(ENTRA, "aspect-square rounded-[5px]", i < feitas ? "bg-[rgb(var(--verde-wise))]" : "bg-card ring-1 ring-foreground/15")} />)}
              </div>
              <p className="mt-3 text-sm font-semibold">Mês {m + 1}</p>
            </div>
          ))}
        </div>
      </Palco>
      <Texto>
        <T>Cada quadrado é uma tarefa. O plano é encher o mural</T>
        <P>O <F>Resumo</F> diz quanto já foi feito, o que a empresa precisa fazer agora e se ela está chegando aos objetivos. Para a maioria das conversas, ele basta.</P>
        <P>As tarefas ficam nos 3 primeiros meses. O portal continua aberto por 6, para a empresa terminar com calma.</P>
        <P>Quer o detalhe? O <F>Cronograma</F> mostra cada tarefa na semana dela, e os <F>Resultados</F> comparam as vendas de antes e de depois. O <F>Relatório</F> junta tudo em uma folha para a reunião com os sócios.</P>
        <P className="border-t border-border pt-4">São as mesmas telas que o cliente vê. O que você mudar aqui muda no portal dele. No alto está o dia em que o acesso termina, e <F>Prorrogar</F> dá mais tempo.</P>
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
        <P>Quando você registra uma conversa na página do cliente, o cartão muda de coluna aqui <F>e no portal de quem indicou</F>, ao mesmo tempo. O logo pequeno no cartão diz quem é. Você não arrasta nada.</P>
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
      <P>No alto está a etapa em que a empresa se encontra e o que falta para ela avançar. O que já foi dito e o que sabemos dela ficam fechados embaixo: abra se precisar.</P>
      <P>Leia, converse, registre. E antes de sair, marque <F>o próximo passo e o dia dele</F>. Cliente sem próximo passo esfria sem ninguém perceber.</P>
      <P><F>Tem mais de uma unidade?</F> Adicione cada uma. Ela ganha página, reunião e vaga próprias.</P>
      <P>Perder a venda não encerra a consultoria: o cliente segue com o plano e o portal até o fim do prazo.</P>
    </Lado>
  );
}

// RFP da Wise: os dois lados da mesa, com a Wise no meio
function Rfp() {
  const lados = [
    { icone: ShoppingBag, titulo: "Quem pede", texto: "Um cartão por cliente. As etapas são as da escolha dele, e servem para todo pedido.", etapas: ["Levantamento", "Convites", "Demonstrações", "Decisão"] },
    { icone: Store, titulo: "Quem resolve", texto: "Um cartão por empresa que concorre. As etapas são as da venda dela, e mudam com o que se vende.", etapas: ["Convite", "Conversa", "Proposta", "Contratado"] },
  ];
  const ve: [string, string][] = [["A Wise", "tudo, com as notas internas"], ["O cliente", "todas as empresas e as propostas"], ["A empresa", "só o pedido e a própria conversa"]];
  return (
    <>
      <Texto className="pr-16">
        <T>Um pedido, dois lados da mesa</T>
        <P>RFP é a sigla em inglês para pedido de proposta. Um cliente precisa de algo que a Wise não faz, e parceiros <F>Premium e Elite</F> concorrem para entregar.</P>
      </Texto>
      <div className="grid gap-3 px-5 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch sm:gap-0 sm:px-8">
        {lados.map(({ icone: Icone, titulo, texto, etapas }, i) => (
          <section key={titulo} className={cn("rounded-[18px] p-5", i ? "order-3 bg-menta-500/15" : "order-1 bg-muted")}>
            <h3 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.014em]"><Icone className="size-5 text-menta-400" aria-hidden />{titulo}</h3>
            <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{texto}</p>
            <ol className="mt-4 space-y-1.5">{etapas.map((e, n) => <li key={e} style={depois(150 + n * 90)} className={cn(DO_LADO, "rounded-[10px] bg-card px-3 py-2 text-sm font-medium")}>{e}</li>)}</ol>
          </section>
        ))}
        <p className="order-2 grid place-items-center sm:-mx-4 sm:w-24"><span className="z-10 grid size-20 place-items-center rounded-full bg-[rgb(var(--verde-wise))] text-center text-sm font-semibold leading-tight text-puro ring-4 ring-background">A Wise no meio</span></p>
      </div>
      <Texto>
        <S>O que cada um enxerga</S>
        <dl className="mt-3 divide-y divide-border border-y border-border text-[0.9375rem]">{ve.map(([q, x]) => <div key={q} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 py-3"><dt className="font-medium">{q}</dt><dd className="text-muted-foreground">vê {x}</dd></div>)}</dl>
        <P className="mt-5">Em Quem resolve, escolha o tipo de solução no alto do quadro:</P>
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
        <P>Para pôr mais alguém na corrida, a lista mostra todos os parceiros, mas só dá para escolher quem é <F>Premium ou Elite</F>.</P>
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
        <P>Há dois lados. Em <F>A pagar</F>, a Wise deve ao parceiro. Em <F>A receber</F>, o parceiro deve à Wise, porque ela apresentou o cliente. Os dois trazem a mensagem pronta para copiar.</P>
        <P>O parceiro acompanha cada mudança no portal dele. Se a nota ainda não veio, lembre antes que ele pergunte pelo dinheiro.</P>
        <P>Nenhuma comissão é paga sem o pagamento do cliente ter compensado.</P>
      </Texto>
    </div>
  );
}

// Resultados: a leitura de cima para baixo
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
        <T>Leia de cima para baixo e pare quando tiver a resposta</T>
        <P>A primeira frase já responde se o programa está dando resultado. Os quatro números embaixo dela mudam com o <F>período</F> que você escolher.</P>
        <P>Depois vem o caminho desde o primeiro dia: quantas empresas entraram, quantas podem indicar e até onde os clientes delas chegaram. <F>Onde a barra encolhe muito é onde vale agir.</F></P>
        <P className="border-t border-border pt-4"><F>Desconfiou de um número?</F> Toque nele. Abre a lista de quem está dentro da conta. As contas de demonstração nunca entram.</P>
      </Texto>
    </>
  );
}

export const NEGOCIO: Record<string, Explicacao> = {
  "wise-consultoria": { largura: "m", Corpo: Consultoria }, "wise-cliente-consultoria": { largura: "m", Corpo: ClienteDaConsultoria }, "wise-clientes": { largura: "m", Corpo: Clientes }, "wise-cliente": { largura: "g", Corpo: Cliente }, "wise-rfp": { largura: "m", Corpo: Rfp },
  "wise-pedido": { largura: "m", Corpo: Pedido }, "wise-comissoes": { largura: "g", Corpo: Comissoes }, "wise-resultados": { largura: "m", Corpo: Resultados },
};
