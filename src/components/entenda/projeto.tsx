import { ArrowRight, Check, FolderOpen, GripHorizontal, HeartHandshake, KeyRound, MessageCircle, PackageCheck, Percent, Play, PlayCircle, TrendingUp, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRILHO, Cartao, CHEIO, depois, DO_LADO, ENTRA, F, Lado, P, Palco, Pessoa, Riscos, S, T, Texto, type Explicacao } from "./pecas";

const FUNDO = "bg-[rgb(var(--faixa-fundo))]";

// As telas do trabalho com a Wise, vistas pela empresa atendida
// Objetivos: a régua, e os dois jeitos de provar
function Objetivos() {
  return (
    <>
      <Palco tom="brisa" rotulo="Uma régua que vai de onde a empresa está hoje até a meta" className="px-7 pb-8 pt-24 sm:px-12">
        <div className="relative">
          <span style={depois(150)} className={cn(DO_LADO, "absolute -top-9 left-[38%] -translate-x-1/2 rounded-full bg-foreground px-3 py-1 text-xs font-semibold text-background")}>Hoje</span>
          <span className="absolute -top-9 right-0 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Meta</span>
          <div className="relative h-5 rounded-full bg-card ring-1 ring-border"><span className="absolute inset-y-0 left-0 w-[38%] rounded-full bg-foreground" /></div>
          <div className="mt-2 flex justify-between px-1">{Array.from({ length: 21 }, (_, i) => <span key={i} className={cn("w-px bg-foreground/40", i % 5 ? "h-2" : "h-4")} />)}</div>
        </div>
      </Palco>
      <Texto>
        <T>Um objetivo só vale se der para medir</T>
        <P>Os objetivos já vêm prontos do seu plano. Embaixo de cada um estão as provas de que ele está acontecendo, e elas são de dois tipos:</P>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="border-l-2 border-menta-500 pl-4"><TrendingUp className="size-6" aria-hidden /><S className="mt-2">Um número que anda</S><p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">Você escreve quanto está hoje.</p></div>
          <div className="border-l-2 border-foreground/40 pl-4"><PackageCheck className="size-6" aria-hidden /><S className="mt-2">Uma entrega que fica pronta</S><p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">Você diz se já está feita ou ainda não.</p></div>
        </div>
        <P className="mt-6">Chegou a hora de medir? O portal avisa. Se um número ficar para trás, melhor saber logo: é na conversa com a Wise que se decide o que mudar.</P>
      </Texto>
    </>
  );
}

// Cronograma: as barras, com a legenda em cima delas
function Cronograma() {
  const barra = "relative h-9 rounded-[10px]";
  return (
    <>
      <Texto className="pb-5 pr-16"><T>Tudo o que está à esquerda da linha já devia estar pronto</T></Texto>
      <Palco tom="papel" rotulo="Barras de tarefas no tempo, com uma linha marcando o dia de hoje" className="border-y border-border px-5 py-8 sm:px-8">
        <div className="relative space-y-3 pt-7">
          <span className="absolute bottom-0 left-[46%] top-0 z-[1] w-0.5 bg-foreground" /><span className="absolute left-[46%] top-0 z-[2] -translate-x-1/2 rounded-full bg-foreground px-2.5 py-0.5 text-xs font-semibold text-background">hoje</span>
          <div className={cn(barra, "mr-[62%] flex items-center justify-end bg-foreground pr-2.5 text-background")}><Check className="size-4" /></div>
          <div className={cn(barra, "ml-[12%] mr-[58%] border-2 border-warning bg-warning/20")} />
          <div className={cn(barra, "ml-[34%] mr-[36%] bg-menta-500/30")}><span className="absolute inset-y-0 left-0 w-2/5 rounded-[10px] bg-primary" /></div>
          <div style={depois(300)} className={cn(barra, DO_LADO, "ml-[62%] flex items-center justify-center bg-card shadow-[var(--sombra-flutuante)] ring-1 ring-border")}><GripHorizontal className="size-5 text-muted-foreground" /></div>
        </div>
      </Palco>
      <Texto>
        <ul className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {([["bg-foreground", "Feita"], ["border-2 border-warning bg-warning/20", "Passou do prazo"], ["bg-primary", "Em andamento"], ["bg-card ring-1 ring-foreground/40", "Ainda vai começar"]] as const).map(([c, t]) => <li key={t} className="flex items-center gap-2.5"><span aria-hidden className={cn("h-3.5 w-7 rounded-[4px]", c)} />{t}</li>)}
        </ul>
        <P className="mt-5">São as mesmas tarefas da aba Tarefas, agora vistas no tempo. Precisa mudar uma data? <F>No computador, arraste a barra. No celular, toque nela.</F></P>
        <P>A data combinada no plano continua marcada, para todos saberem o que mudou.</P>
      </Texto>
    </>
  );
}

// Resultados da empresa: antes e depois, e quem enxerga
function Resultados() {
  return (
    <Lado colunas="md:grid-cols-[1.05fr_1fr]" cena={
      <Palco tom="noite" rotulo="Barras de vendas antes e depois do começo do plano" className="flex flex-col justify-end px-6 pb-7 pt-10">
        <div className="flex min-h-44 flex-1 items-end gap-1.5">
          {[34, 40, 31, 38, 35, 41].map((h, i) => <span key={i} style={{ height: `${h}%` }} className="flex-1 rounded-t-[5px] bg-puro/30" />)}
          <span className="mx-1.5 h-full border-l-2 border-dashed border-puro/60" />
          {[44, 52, 50, 63, 74, 86].map((h, i) => <span key={i} style={{ height: `${h}%`, ...depois(150 + i * 60) }} className={cn(ENTRA, "flex-1 rounded-t-[5px] bg-[rgb(var(--faixa-brilho))]")} />)}
        </div>
        <div className="mt-3 flex justify-between gap-2 text-sm font-medium"><span className="text-puro/85">Antes do plano</span><span className={BRILHO}>Depois do plano</span></div>
      </Palco>
    }>
      <T>O antes e o depois, com as suas vendas</T>
      <P>Mande a planilha dos <F>12 meses anteriores</F> ao plano. Depois, a de cada mês que fechar. As contas quem faz é o portal.</P>
      <P>Cada mês ruim também entra. Sem ele, não dá para saber o que funcionou.</P>
      <S className="mt-7">Quem vê os valores</S>
      <ul className="mt-2.5 space-y-2.5 text-[0.9375rem] leading-snug">
        <li className="flex gap-3"><KeyRound className="mt-0.5 size-5 shrink-0" aria-hidden />A conta principal da empresa e a Wise</li>
        <li className="flex gap-3 text-muted-foreground"><Percent className="mt-0.5 size-5 shrink-0" aria-hidden />O parceiro que indicou vocês vê só o crescimento em percentual, e só se a empresa deixar</li>
      </ul>
    </Lado>
  );
}

// Relatório: a folha A4 desmontada
function Relatorio() {
  return (
    <>
      <Palco tom="claro" rotulo="Uma folha de relatório montada com três partes do portal" className="px-6 pt-14">
        <div className="mx-auto w-56 rounded-t-[8px] bg-puro p-5 pb-0 shadow-[var(--sombra-flutuante)] sm:w-64">
          <Riscos cor={FUNDO} w={["55%"]} /><Riscos cor="bg-[rgb(var(--faixa-fundo)/0.25)]" w={["35%"]} className="mt-2" />
          {["Resultados", "Objetivos", "Cronograma"].map((x, i) => (
            <div key={x} style={depois(120 + i * 140)} className={cn(DO_LADO, "mt-3 flex h-12 items-center justify-between rounded-[6px] bg-[rgb(var(--faixa-fundo)/0.1)] px-3 text-xs font-semibold text-[rgb(var(--faixa-fundo))] last:rounded-b-none")}>{x}<ArrowRight className="size-3.5 rotate-180" /></div>
          ))}
        </div>
      </Palco>
      <Texto>
        <T>O projeto inteiro em um papel</T>
        <P>Três abas do portal viram um documento só, sempre com os números de hoje. Serve para quem não entra aqui: um sócio, o contador, o banco.</P>
        <P><F>Vai mostrar em uma reunião?</F> Baixe no mesmo dia. O PDF que você salvou não muda depois.</P>
      </Texto>
    </>
  );
}

// Início da empresa: o vídeo parado no ponto em que ficou, com a fita marcando o lugar (31/12/2026)
function Inicio() {
  const depoisDele = ["O passo a passo da tarefa", "Quanto do plano já andou", "As próximas tarefas"];
  return (
    <>
      <Palco tom="brisa" className="px-6 pb-9 pt-10 sm:px-12">
        <div className="mx-auto max-w-md">
          <div style={depois(0)} className={cn(ENTRA, "relative aspect-[2/1] rounded-[14px]", FUNDO)}>
            <span aria-hidden className="absolute left-1/2 top-[42%] flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-puro/20 text-puro"><Play className="ml-0.5 size-6 fill-current" /></span>
            <span aria-hidden className="absolute inset-x-5 bottom-5 h-1.5 rounded-full bg-puro/25"><span className="block h-full w-[62%] rounded-full bg-puro" /></span>
            <span style={depois(180)} className={cn(DO_LADO, "absolute bottom-[1.125rem] left-[calc(1.25rem+(100%-2.5rem)*0.62)] flex -translate-x-1/2 flex-col items-center")}>
              <span className="whitespace-nowrap rounded-[8px] bg-puro px-2.5 py-1 text-xs font-semibold text-[rgb(var(--faixa-fundo))]">Você parou aqui</span><span aria-hidden className="h-4 w-0.5 bg-puro" />
            </span>
          </div>
          <ol className="mt-4 divide-y divide-border rounded-[14px] bg-card px-4 ring-1 ring-border">
            {depoisDele.map((x, i) => <li key={x} style={depois(260 + i * 90)} className={cn(ENTRA, "py-2.5 text-sm font-medium")}>{x}</li>)}
          </ol>
        </div>
      </Palco>
      <Texto>
        <T>Volte de onde você parou</T>
        <P>A primeira coisa da tela é a tarefa que está em Fazendo no quadro. Se ela tem vídeo, ele abre no minuto em que você saiu, em qualquer aparelho.</P>
        <P>Quando nenhuma está em Fazendo, aparece a próxima do plano, com o botão para começar. Alguns vídeos ficam no Google Drive, que não avisa onde você parou: nesses, anote o minuto no campo logo abaixo do vídeo.</P>
        <P>Descendo a tela, você vê o passo a passo, quanto do plano já andou e as próximas tarefas.</P>
      </Texto>
    </>
  );
}

// Levantamento: a bandeja
function Levantamento() {
  return (
    <Lado direita cena={
      <Palco tom="claro" rotulo="Uma pasta que recebe os documentos pedidos, um de cada vez" className="grid min-h-[17rem] place-items-end justify-center px-6 pt-10">
        <div className="relative w-56">
          <div className="absolute inset-x-6 bottom-24 h-32 rounded-[10px] bg-card p-3 ring-1 ring-border"><Riscos w={["50%", "90%"]} /></div>
          <div style={depois(200)} className={cn(ENTRA, "absolute inset-x-10 bottom-32 h-32 -rotate-3 rounded-[10px] bg-card p-3 shadow-[var(--sombra-flutuante)] ring-1 ring-border")}><Riscos w={["65%", "85%"]} cor="bg-foreground/35" /></div>
          <div className={cn("relative h-36 rounded-t-[14px] p-4 text-puro", FUNDO)}><span className={cn("absolute -top-4 left-0 h-6 w-24 rounded-t-[12px]", FUNDO)} /><FolderOpen className="size-7" strokeWidth={1.6} /></div>
        </div>
      </Palco>
    }>
      <T>Mande do jeito que está</T>
      <P>É a lista do que a Wise pediu para conhecer a sua empresa. <F>Não precisa arrumar nada antes:</F> foto de caderno, planilha antiga e texto escrito aqui mesmo servem.</P>
      <P>Um item por vez. Depois de conferir, a Wise marca como certo ou pede um ajuste.</P>
      <p className="mt-6 rounded-[14px] bg-menta-500/15 p-4 text-[0.9375rem] leading-relaxed"><strong className="font-semibold">Não tem aquela informação?</strong> Marque "Não tem". Saber o que ainda não é medido também faz parte do diagnóstico.</p>
    </Lado>
  );
}

// Equipe da empresa: a roda da reunião
function Equipe() {
  return (
    <>
      <Palco tom="noite" className="px-6 pb-8 pt-14 sm:px-10">
        <ul className="mx-auto max-w-md space-y-3.5">
          {([["Em dia", 86, false], ["Começou agora", 34, false], ["Parou", 12, true]] as const).map(([t, w, parou], i) => (
            <li key={t} className="flex items-center gap-4"><span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-full", parou ? CHEIO : "bg-puro/12 ring-1 ring-puro/25")}><UserRound className="size-5" /></span>
              <span className="min-w-0 flex-1"><span className="flex justify-between text-sm font-medium">{t}{parou && <span className={cn("font-semibold", BRILHO)}>comece por aqui</span>}</span><span aria-hidden className="mt-1.5 block h-2 rounded-full bg-puro/15"><span style={{ width: `${w}%`, ...depois(i * 120) }} className={cn(DO_LADO, "block h-full rounded-full", parou ? "bg-[rgb(var(--faixa-brilho))]" : "bg-puro/80")} /></span></span></li>
          ))}
        </ul>
      </Palco>
      <Texto>
        <T>A pergunta da reunião é "quem precisa de ajuda?"</T>
        <P>Só a liderança vê esta aba. Ela mostra quem tem conta, o que cada pessoa já fez e o que está parado.</P>
        <P>Tarefa parada quase sempre é dúvida, falta de tempo ou falta de acesso. Pergunte qual das três antes de cobrar.</P>
      </Texto>
    </>
  );
}

// Minha empresa: quem está em volta
function MinhaEmpresa({ publico }: { publico: string }) {
  return (
    <Texto className="pt-14 sm:px-10">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center text-sm sm:gap-4">
        <div className="flex flex-col items-center gap-2"><Pessoa icone={MessageCircle} /><span><strong className="block font-semibold">Consultor</strong>tira as dúvidas</span></div>
        <div className={cn("grid size-32 place-content-center rounded-full text-puro ring-8 ring-menta-500/25 sm:size-36", FUNDO)}><span className="font-display text-xl font-bold leading-tight">A sua<br />empresa</span></div>
        <div className="flex flex-col items-center gap-2"><Pessoa icone={HeartHandshake} /><span><strong className="block font-semibold">{publico === "empresa" ? "Parceiro" : "Gerente"}</strong>{publico === "empresa" ? "apresentou vocês" : "cuida da parceria"}</span></div>
      </div>
      <T className="mt-9 text-center">É com estes dados que a Wise trabalha</T>
      <P className="mx-auto text-center">Nome, segmento, tamanho do time: o plano foi escrito a partir do que está aqui. Se algo mudou, uma tarefa pode deixar de fazer sentido.</P>
      <P className="mx-auto text-center"><F>Viu um erro?</F> Avise o consultor pelo botão do WhatsApp. Ele corrige e confere se o plano muda junto.</P>
    </Texto>
  );
}

// Aulas da empresa atendida: a aula já está dentro da tarefa
function AulasDaEmpresa() {
  return (
    <>
      <Palco tom="menta" className="px-6 pb-9 pt-16 sm:px-12">
        <div aria-hidden className="mx-auto max-w-sm rounded-[18px] bg-card p-4 text-foreground shadow-[var(--sombra-flutuante)]">
          <div className="flex items-center gap-3"><span className="size-5 rounded-full border-2 border-foreground/40" /><span className="text-sm font-semibold">Uma tarefa sua</span></div>
          <div style={depois(260)} className={cn(ENTRA, "mt-3 flex items-center gap-3 rounded-[12px] p-3 text-puro", FUNDO)}><PlayCircle className={cn("size-9 shrink-0", BRILHO)} strokeWidth={1.5} /><span className="text-sm font-medium">A aula que ensina a fazer</span></div>
        </div>
      </Palco>
      <Texto>
        <T>Você não precisa estudar tudo isto</T>
        <P>As aulas que importam agora já estão dentro das suas tarefas, na ordem certa. Quem segue as tarefas não perde nenhuma.</P>
        <P>Esta aba serve para duas coisas: <F>rever</F> um assunto que ficou confuso e <F>mostrar</F> uma aula a alguém do seu time.</P>
      </Texto>
    </>
  );
}

// Tarefas (parceiro com consultoria e empresa atendida): um cartão só, aberto por dentro
function Tarefas() {
  const partes: [string, string][] = [["O que fazer", "Uma ação só, que cabe na semana."], ["Quem cuida", "Uma pessoa. Tarefa de todos não é de ninguém."], ["Até quando", "As que vencem antes vêm primeiro."], ["Como fazer", "O passo a passo e, quando existe, a aula."]];
  return (
    <>
      <Texto className="pb-5 pr-16"><T>O que cabe em um cartão</T></Texto>
      <div className="bg-muted px-5 py-7 sm:px-8">
        <Cartao className="p-0">
          <ol className="divide-y divide-border">
            {partes.map(([t, d], i) => (
              <li key={t} style={depois(i * 90)} className={cn(ENTRA, "grid gap-x-6 px-4 py-3.5 sm:grid-cols-[8.5rem_1fr] sm:px-5")}><span className={cn("font-semibold", i === 0 && "text-lg leading-6 tracking-[-0.014em]")}>{t}</span><span className="text-[0.9375rem] leading-relaxed text-muted-foreground">{d}</span></li>
            ))}
          </ol>
          <p className={cn("flex items-center gap-3 rounded-b-[14px] px-5 py-4 text-sm font-medium text-puro", FUNDO)}><span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full", CHEIO)}><Check className="size-4" strokeWidth={3} /></span>Terminou? Marque aqui. A Wise vê na hora.</p>
        </Cartao>
      </div>
      <Texto><P className="mt-0"><F>Travou no meio?</F> Não deixe a tarefa parada em silêncio. Chame o consultor: destravar é parte do trabalho dele.</P></Texto>
    </>
  );
}

// Meu plano: a montanha
function Plano() {
  return (
    <>
      <Palco tom="brisa" className="h-60 sm:h-72">
        <svg viewBox="0 8 560 248" preserveAspectRatio="xMidYMin slice" role="img" aria-label="Um caminho que sobe a montanha, com uma parada em cada mês" className="absolute inset-0 size-full">
          <path d="M0 280 L120 170 L190 215 L330 60 L430 170 L480 135 L560 210 V280 Z" className="fill-menta-500/25" /><path d="M0 280 L110 215 L230 240 L330 60 L450 280 Z" className="fill-[rgb(var(--faixa-fundo))]" />
          <path d="M96 262 C190 268 270 246 250 218 C232 192 330 190 316 154 C306 128 330 104 330 66" fill="none" strokeWidth="4" strokeLinecap="round" pathLength={1} className="stroke-[rgb(var(--faixa-brilho))] [stroke-dasharray:1] motion-safe:animate-[tracar_1.6s_ease-out_both]" />
          <path d="M330 60 V24 L362 34 L330 44" className="fill-[rgb(var(--faixa-brilho))] stroke-foreground" strokeWidth="2" />
          {[[96, 262], [252, 222], [317, 156]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" className="fill-puro stroke-[rgb(var(--faixa-fundo))]" strokeWidth="3" />)}
        </svg>
      </Palco>
      <Texto>
        <T>O plano diz por quê. As tarefas dizem o quê</T>
        <P>Ele nasceu do diagnóstico da sua empresa: mostra <F>o que encontramos</F>, <F>o que decidimos</F> e a ordem do trabalho, com uma parada em cada mês.</P>
        <P>Leia uma vez, inteiro e com os sócios. Depois disso, viva nas Tarefas e volte aqui quando alguém perguntar "por que estamos fazendo isso?".</P>
      </Texto>
    </>
  );
}

export const PROJETO: Record<string, Explicacao> = {
  objetivos: { largura: "m", Corpo: Objetivos }, cronograma: { largura: "m", Corpo: Cronograma }, "resultados-empresa": { largura: "g", Corpo: Resultados }, relatorio: { largura: "p", Corpo: Relatorio },
  inicio: { largura: "p", Corpo: Inicio }, levantamento: { largura: "g", Corpo: Levantamento }, equipe: { largura: "p", Corpo: Equipe }, "minha-empresa": { largura: "p", Corpo: MinhaEmpresa },
  "aulas-da-empresa": { largura: "p", Corpo: AulasDaEmpresa }, tarefas: { largura: "p", Corpo: Tarefas }, plano: { largura: "m", Corpo: Plano },
};
