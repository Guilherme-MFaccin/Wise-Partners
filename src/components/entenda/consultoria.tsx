import { ArrowRight, CalendarDays, Check, CirclePlay, ClipboardList, Eye, FileText, LifeBuoy, ListTodo, Lock, MessageCircle, Mic, NotebookPen, Pause, Send, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRILHO, Cartao, CHEIO, depois, DO_LADO, ENTRA, F, Lado, P, Palco, Pessoa, Riscos, S, T, Texto, type Explicacao } from "./pecas";

// As explicações da consultoria integral (31/12/2026, migração 115). O método em si nunca é contado aqui: só o jeito de usar cada tela.

// Hoje: a fila do dia, com a reunião na frente
function Hoje() {
  const fila = [["Registrar a reunião que já passou", "O que não foi anotado hoje, amanhã ninguém lembra"], ["Mandar o resumo ao cliente", "Fecha o combinado por escrito"], ["Fazer as tarefas que são suas", "As atrasadas vêm antes"], ["Cobrar o que está com o cliente", "Antes da reunião, nunca nela"]];
  return (
    <Lado direita colunas="md:grid-cols-[1.15fr_1fr]" cena={
      <Palco tom="noite" className="grid content-center gap-2 px-6 py-10 max-md:pt-14 sm:px-9">
        <p className={cn("text-sm font-semibold", BRILHO)}>A ordem do dia</p>
        <ol className="space-y-2">{fila.map(([a, b], i) => (
          <li key={a} style={{ ...depois(i * 90), marginLeft: `${i * 0.6}rem` }} className={cn(DO_LADO, "rounded-[14px] bg-puro/10 px-4 py-3")}><span className="block text-[0.9375rem] font-semibold">{a}</span><span className="block text-sm text-puro/75">{b}</span></li>))}</ol>
      </Palco>
    }>
      <T>Você abre, faz o de cima e segue</T>
      <P>O portal olha a carteira inteira e põe na frente o que não pode esperar. A <F>próxima reunião</F> aparece com o quanto do preparo já andou.</P>
      <P>Tocou em um item, ele abre no lugar exato de resolver. Feito, ele sai da lista.</P>
    </Lado>
  );
}

// Clientes: três sinais, e o motivo escrito
function Clientes() {
  const sinais = [["bg-menta-500", "Em dia", "Tem próxima reunião e ninguém está devendo"], ["bg-warning", "Pede atenção", "Tarefa vencida, resumo sem mandar ou contrato perto do fim"], ["bg-destructive", "Parado", "Sem próxima reunião e sem movimento"]];
  return (
    <>
      <Texto className="pb-0 sm:p-10 sm:pb-0"><T className="pr-10">O sinal vem sempre com o motivo</T><P>Nenhuma cor é opinião. Cada uma sai de uma regra, e a frase no cartão diz qual foi.</P></Texto>
      <div className="grid gap-px px-6 pt-7 sm:grid-cols-3 sm:px-10">{sinais.map(([cor, nome, texto], i) => (
        <div key={nome} style={depois(i * 100)} className={cn(ENTRA, "py-4 sm:pr-6")}><span aria-hidden className={cn("block h-2.5 rounded-full", cor)} /><S className="mt-3">{nome}</S><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{texto}</p></div>))}</div>
      <Texto className="pt-2 sm:px-10"><div className="grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
        <p className="text-[0.9375rem] leading-relaxed text-muted-foreground"><F>Consultoria e CRM</F>: você conduz, com plano próprio para cada empresa. Abrem aqui.</p>
        <p className="text-[0.9375rem] leading-relaxed text-muted-foreground"><F>Clientes de parceiros</F>: seguem um plano pronto, com aulas gravadas. Abrem na Consultoria de parceiros.</p></div></Texto>
    </>
  );
}

// Um cliente: a parede entre o que é do consultor e o que o cliente vê
function UmCliente() {
  const lado = (titulo: string, itens: string[], claro: boolean) => (
    <div className={cn("p-5 sm:p-6", claro ? "bg-card" : "bg-[rgb(var(--faixa-fundo))] text-puro")}>
      <p className="flex items-center gap-2 text-[0.9375rem] font-semibold">{claro ? <Eye className="size-5" aria-hidden /> : <Lock className={cn("size-5", BRILHO)} aria-hidden />}{titulo}</p>
      <ul className="mt-3 space-y-2 text-sm">{itens.map((x) => <li key={x} className={cn("rounded-[10px] px-3 py-2", claro ? "bg-muted" : "bg-puro/10")}>{x}</li>)}</ul>
    </div>
  );
  return (
    <>
      <Palco tom="claro" className="px-4 pb-8 pt-14 sm:px-9"><div className="grid overflow-hidden rounded-[20px] shadow-[var(--sombra-flutuante)] ring-1 ring-border sm:grid-cols-2">
        {lado("Só o consultor", ["As suas tarefas e o preparo", "Alertas do diagnóstico", "Anotações e contexto", "As aulas de apoio"], false)}
        {lado("O cliente também vê", ["As tarefas dele", "As etapas, quando você liberar", "O resumo e as decisões", "Os números marcados para ele"], true)}</div></Palco>
      <Texto><T>Uma página, dois lados</T><P>Tudo do cliente mora aqui: o plano, as tarefas, as reuniões, o diagnóstico e os números. O <F>Resumo</F> diz como está e o que fazer agora.</P>
        <P>O plano e o diagnóstico só chegam ao cliente quando você toca em <F>Mostrar ao cliente</F>. Até lá, é rascunho seu.</P></Texto>
    </>
  );
}

// A reunião em três tempos, como uma faixa contínua
function AReuniao() {
  const tempos = [[NotebookPen, "Antes", "Faça o preparo, monte a pauta e confirme com o cliente."], [Mic, "Durante", "Siga a pauta e anote. Marque o que foi feito na sala."], [Send, "Depois", "Registre, crie as tarefas e mande o resumo no mesmo dia."]] as const;
  return (
    <>
      <Palco tom="menta" className="px-5 pb-10 pt-16 sm:px-10"><ol className="relative grid gap-4 sm:grid-cols-3">
        <span aria-hidden className="absolute left-6 top-6 h-[calc(100%-3rem)] w-0.5 bg-primary-foreground/30 sm:left-[16%] sm:h-0.5 sm:w-[68%]" />
        {tempos.map(([I, nome, texto], i) => <li key={nome} style={depois(i * 140)} className={cn(ENTRA, "relative flex gap-4 sm:block sm:text-center")}><span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-foreground text-primary sm:mx-auto"><I className="size-5" aria-hidden /></span><span className="sm:mt-3 sm:block"><span className="block text-lg font-semibold">{nome}</span><span className="block text-sm leading-relaxed">{texto}</span></span></li>)}
      </ol></Palco>
      <Texto><T>Reunião boa se ganha antes e se fecha depois</T><P>Para registrar, leve a transcrição ao Claude com o texto pronto e cole a resposta. Você confere, ajusta e grava.</P><P>Em <F>O que o cliente vê</F>, confira o assunto e a aula do Wise Hub que ele recebe antes. O que não deu tempo de fazer <F>passa sozinho para a próxima reunião</F>. Mudou o dia? Os prazos mudam junto.</P></Texto>
    </>
  );
}

// Método: do pedaço do trabalho à aula
function Metodo() {
  return (
    <Lado colunas="md:grid-cols-[1fr_1.1fr]" cena={
      <Palco tom="papel" rotulo="Uma etapa do trabalho leva às tarefas, e cada tarefa leva à aula certa" className="grid place-items-center border-border px-6 pb-8 pt-14 max-md:border-b md:border-r md:pt-8">
        <div className="w-full max-w-[17rem]">
          <Cartao className="flex items-center gap-3"><span className={cn("grid size-9 place-items-center rounded-full", CHEIO)}><ClipboardList className="size-4" /></span><span className="text-sm font-semibold">Etapa do trabalho</span></Cartao>
          <div className="ml-7 border-l-2 border-dashed border-foreground/25 pl-5 pt-4"><Cartao className="flex items-center gap-3"><ListTodo className="size-5" /><Riscos w={["7rem", "4.5rem"]} /></Cartao>
            <div className="ml-6 border-l-2 border-dashed border-foreground/25 pl-5 pt-4"><Cartao className="flex items-center gap-3 bg-[rgb(var(--verde-wise))] text-puro"><CirclePlay className="size-5" /><span className="text-sm font-semibold">Aula de apoio</span></Cartao></div></div>
        </div>
      </Palco>
    }>
      <T>Estude a parte que você vai usar</T>
      <P>Não precisa ver tudo antes de começar. Abra a etapa em que o seu cliente está e veja as aulas <F>daquela etapa</F>, antes da reunião.</P>
      <P className="flex gap-3 rounded-[14px] bg-muted p-4 text-foreground"><Lock className="mt-0.5 size-5 shrink-0" aria-hidden /><span>Este conteúdo é só dos consultores da Wise. Não mande link, vídeo nem resumo a cliente ou parceiro.</span></P>
    </Lado>
  );
}

// Uma etapa: quatro perguntas que ela responde
function UmaEtapa() {
  const q = [["O que eu preparo?", "As tarefas de antes da reunião"], ["O que fazemos na sala?", "As tarefas da reunião, na ordem"], ["O que fica pronto?", "O que precisa existir no fim"], ["Como eu sei que acabou?", "A lista “Está pronta quando”"]];
  return (
    <Texto className="sm:p-10"><T className="pr-10">Quatro respostas antes de entrar na sala</T>
      <dl className="mt-7 divide-y divide-border border-y border-border">{q.map(([a, b], i) => <div key={a} style={depois(i * 80)} className={cn(ENTRA, "grid gap-1 py-4 sm:grid-cols-[1.2fr_1fr] sm:items-baseline sm:gap-6")}><dt className="font-display text-xl font-bold tracking-[-0.018em]">{a}</dt><dd className="text-[0.9375rem] text-muted-foreground">{b}</dd></div>)}</dl>
      <P>Quando a etapa começa no plano de um cliente, essas tarefas vão para a página dele sozinhas. O que está marcado como <F>Sugestão</F> ainda não tem aula e espera a Diretoria confirmar.</P></Texto>
  );
}

// Uma aula: a barra que lembra o minuto
function UmaAula() {
  return (
    <>
      <Palco tom="noite" rotulo="Um vídeo que continua do minuto em que a pessoa parou, com uma anotação ao lado" className="px-6 pb-9 pt-16 sm:px-12">
        <div className="mx-auto max-w-md"><span className="mx-auto grid size-16 place-items-center rounded-full bg-puro/15"><Pause className="size-7" /></span>
          <div className="relative mt-8 h-1.5 rounded-full bg-puro/20"><span className="absolute inset-y-0 left-0 w-[58%] rounded-full bg-[rgb(var(--faixa-brilho))]" /><span className="absolute left-[58%] top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-puro shadow-lg" /></div>
          <p className={cn("ml-[58%] mt-3 w-max -translate-x-1/2 text-xs font-semibold", BRILHO)}>você parou aqui</p></div>
      </Palco>
      <Texto><T>Pare no meio. O portal guarda o minuto</T><P>Escreva em <F>Minha anotação</F> o que serve para um cliente seu. Só você lê, e ela fica aqui para a próxima vez.</P>
        <P>O número dito na aula é referência de quem ensina. Antes de levar a um cliente como dado, procure a fonte.</P></Texto>
    </>
  );
}

// Consultores: a mesa do diretor
function DaDiretoria() {
  return (
    <Lado direita cena={
      <Palco tom="brisa" rotulo="Três carteiras lado a lado, uma delas com um pedido de ajuda" className="grid content-center gap-3 px-6 py-10 max-md:pt-14">
        {[["55%", "30%", "15%"], ["80%", "20%", "0%"], ["40%", "20%", "40%"]].map((v, i) => <Cartao key={i} style={depois(i * 110)} className={cn(ENTRA, "flex items-center gap-3 p-4")}><Pessoa className="size-10" /><span className="flex h-2.5 flex-1 gap-0.5 overflow-hidden rounded-full"><span className="bg-menta-500" style={{ width: v[0] }} /><span className="bg-warning" style={{ width: v[1] }} /><span className="bg-destructive" style={{ width: v[2] }} /></span>{i === 2 && <LifeBuoy className="size-5 text-warning" />}</Cartao>)}
      </Palco>
    }>
      <T>Todos os clientes da Wise, em uma olhada</T>
      <P>No alto, quem <F>pediu a sua ajuda</F> e os clientes que pedem atenção em qualquer carteira, sempre com o motivo. Embaixo, cada consultor, com as reuniões feitas e o quanto do método já estudou.</P>
      <P>Abra um cliente para ver a consultoria inteira dele. Dá para deixar um recado que só o consultor lê.</P>
    </Lado>
  );
}

// Do lado do cliente: o combinado entre duas reuniões
function MinhaConsultoria() {
  return (
    <>
      <Palco tom="brisa" rotulo="Entre uma reunião e a próxima ficam as tarefas da empresa" className="px-5 pb-8 pt-16 sm:px-10">
        <div className="mx-auto grid max-w-lg grid-cols-[auto_1fr_auto] items-center gap-3">
          <Pessoa icone={UsersRound} className="size-14" /><div className="space-y-2">{["70%", "90%"].map((w, i) => <Cartao key={w} style={depois(150 + i * 130)} className={cn(ENTRA, "flex items-center gap-2.5 p-2.5")}><span className={cn("grid size-6 shrink-0 place-items-center rounded-full", i ? "border-2 border-foreground/25" : "bg-primary text-primary-foreground")}>{!i && <Check className="size-3.5" strokeWidth={3} />}</span><Riscos className="flex-1" w={[w]} /></Cartao>)}</div><Pessoa icone={CalendarDays} className="size-14" /></div>
      </Palco>
      <Texto><T>Chegue à reunião já sabendo do que ela trata</T>
        <P>No alto fica a <F>próxima reunião</F>: o assunto, a pauta e, quando houver, uma aula do Wise Hub para ver antes. Embaixo, o que a sua empresa combinou de fazer. Terminou? Marque como feita, e o consultor já fica sabendo.</P>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">{([[MessageCircle, "Travou?", "Deixe um recado na tarefa."], [NotebookPen, "Tem um assunto?", "Escreva, e ele entra na conversa."], [ArrowRight, "E depois?", "Etapas mostra o caminho inteiro."]] as const).map(([I, a, b]) => <li key={a} className="rounded-[14px] bg-muted p-4"><I className="size-5" aria-hidden /><S className="mt-2.5">{a}</S><p className="mt-0.5 text-sm text-muted-foreground">{b}</p></li>)}</ul></Texto>
    </>
  );
}

export const CONSULTORIA: Record<string, Explicacao> = {
  "wise-integral-hoje": { largura: "g", Corpo: Hoje }, "wise-integral-clientes": { largura: "g", Corpo: Clientes }, "wise-integral-cliente": { largura: "m", Corpo: UmCliente }, "wise-integral-reuniao": { largura: "m", Corpo: AReuniao },
  "wise-metodo": { largura: "g", Corpo: Metodo }, "wise-metodo-etapa": { largura: "m", Corpo: UmaEtapa }, "wise-metodo-aula": { largura: "p", Corpo: UmaAula }, "wise-consultores": { largura: "g", Corpo: DaDiretoria }, "minha-consultoria": { largura: "m", Corpo: MinhaConsultoria },
};
