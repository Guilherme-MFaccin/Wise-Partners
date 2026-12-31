import { useState } from "react";
import { AlarmClock, ArrowRight, Copy, Hand, Link2, Monitor, MousePointer2, Repeat2, Smartphone, UserRound } from "lucide-react";
import { ETAPAS_CICLO, MINIMO_EVENTO } from "@/lib/baseAtiva";
import { MODELOS_FUNIL, ORDEM_MODELOS } from "@/lib/funil";
import { MODELOS } from "@/lib/preparar";
import { cn } from "@/lib/utils";
import { BRILHO, Cartao, CHEIO, depois, DO_LADO, ENTRA, F, Lado, P, Palco, Pilula, Riscos, S, T, Texto, type Explicacao } from "./pecas";

// Tarefas: duas origens, dois jeitos de sair da lista
function Tarefas() {
  return (
    <>
      <Texto className="pb-5 pr-16 sm:pr-16"><T>Parte desta lista o portal escreve por você</T></Texto>
      <div className="grid gap-px bg-border sm:grid-cols-2">
        <section className="bg-[rgb(var(--faixa-fundo))] p-6 text-puro sm:p-8">
          <p className={cn("flex items-center gap-2 text-sm font-semibold", BRILHO)}><AlarmClock className="size-5" aria-hidden />O portal cria</p>
          <div className="mt-5 space-y-2.5" aria-hidden>
            {["Parceiro sem contato", "Lead parado", "Proposta sem retorno"].map((x, i) => (
              <div key={x} style={depois(120 + i * 110)} className={cn(ENTRA, "flex items-center gap-3 rounded-[12px] bg-puro/10 px-3.5 py-3 text-sm font-medium ring-1 ring-puro/15")}>
                <span className={cn("grid size-5 place-items-center rounded-full", CHEIO)}><Repeat2 className="size-3" /></span>{x}
              </div>
            ))}
          </div>
          <p className="mt-5 text-[0.9375rem] leading-relaxed text-puro/85">Nasce quando algo sai do combinado. <strong className="font-semibold text-puro">Some sozinha</strong> quando o caso se resolve: basta fazer o contato e registrar.</p>
        </section>
        <section className="bg-card p-6 sm:p-8">
          <p className="flex items-center gap-2 text-sm font-semibold"><Hand className="size-5" aria-hidden />Você cria</p>
          <div className="mt-5" aria-hidden>
            <Cartao className="p-4">
              <div className="flex items-start gap-3"><span className="mt-0.5 size-5 shrink-0 rounded-full border-2 border-foreground/40" /><Riscos w={["9rem", "6rem"]} className="mt-1.5" /></div>
              <div className="mt-4 flex flex-wrap gap-1.5"><Pilula>Responsável</Pilula><Pilula>Prazo</Pilula><Pilula>Como fazer</Pilula></div>
            </Cartao>
          </div>
          <p className="mt-5 text-[0.9375rem] leading-relaxed text-muted-foreground">Tem dono e prazo. <F>Só sai da lista com o seu toque</F> no círculo ao lado do título.</p>
        </section>
      </div>
      <Texto className="pt-5"><P className="mt-0"><F>Por onde começar:</F> as atrasadas, depois as que vencem hoje. Se uma tarefa não tem responsável, escolha um antes de qualquer outra coisa.</P></Texto>
    </>
  );
}

// Mensagens: uma conversa de verdade, em que a própria conversa explica a tela
function Mensagens() {
  const falas: [boolean, string][] = [
    [false, "De quem são as conversas daqui?"], [true, "Dos parceiros, dos clientes que eles indicaram e dos grupos de cada empresa."],
    [false, "E quem eu respondo primeiro?"], [true, "Toque no filtro Sem resposta: ficam só as conversas em que a última palavra foi da outra pessoa."],
    [false, "Preciso pegar o celular?"], [true, "Não. O que você escreve aqui sai pelo WhatsApp da Wise."],
  ];
  return (
    <>
      <Texto className="pb-4 pr-16"><T>Responder daqui é responder no WhatsApp</T></Texto>
      <Palco tom="papel" className="space-y-1.5 border-y border-border px-4 py-6 sm:px-8">
        {falas.map(([wise, t], i) => (
          <p key={t} style={depois(i * 140)} className={cn(ENTRA, "w-fit max-w-[82%] rounded-[18px] px-4 py-2.5 text-[0.9375rem] leading-snug shadow-[var(--sombra-cartao)]",
            wise ? "ml-auto rounded-br-[6px] bg-[rgb(var(--verde-wise))] text-puro" : "rounded-bl-[6px] bg-card", wise && i < 5 && "!mb-4")}>{t}</p>
        ))}
      </Palco>
      <Texto className="flex items-start gap-4 sm:items-center">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-muted"><Monitor className="size-7" strokeWidth={1.6} /></span>
        <P className="mt-0">Quem liga o portal ao WhatsApp é um programa no <F>computador do escritório</F>. Se ele for desligado, as mensagens param de chegar e um aviso aparece no alto da tela.</P>
      </Texto>
    </>
  );
}

// Conferir reuniões: a gravação que vira anotação
const ONDA = [22, 48, 34, 70, 92, 58, 40, 76, 100, 64, 30, 52, 84, 44, 26, 60, 38, 18];
function Reunioes() {
  return (
    <div className="bg-[rgb(var(--faixa-fundo))] text-puro">
      <div className="px-6 pb-2 pt-16 sm:px-10">
        <div role="img" aria-label="O som de uma reunião gravada vira uma anotação" className="flex items-center gap-4 sm:gap-6">
          <div className="flex h-24 flex-1 items-center gap-[3px] sm:gap-1.5">
            {ONDA.map((h, i) => <span key={i} style={{ height: `${h}%`, ...depois(i * 28) }} className="flex-1 rounded-full bg-[rgb(var(--faixa-brilho))] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-50 motion-safe:fill-mode-backwards motion-safe:duration-300" />)}
          </div>
          <ArrowRight className="size-6 shrink-0 text-puro/60" />
          <div style={depois(480)} className={cn(ENTRA, "w-28 shrink-0 rotate-2 rounded-[8px] bg-puro p-3 sm:w-36 sm:p-4")}>
            <Riscos cor="bg-[rgb(var(--faixa-fundo)/0.75)]" w={["70%"]} /><Riscos cor="bg-[rgb(var(--faixa-fundo)/0.25)]" w={["100%", "90%", "96%", "55%"]} className="mt-3" />
          </div>
        </div>
      </div>
      <Texto className="sm:px-10 sm:pb-10">
        <T className="text-[2rem]">A reunião já foi gravada. Falta decidir o destino dela</T>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-puro/85">O Read AI, o gravador de reuniões da Wise, manda para cá o texto do que foi dito. Cada reunião espera uma de duas decisões:</p>
        <dl className="mt-6 divide-y divide-puro/15 border-y border-puro/15">
          <div className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-5"><dt className={cn("font-semibold", BRILHO)}>É do programa</dt><dd className="text-[0.9375rem] leading-relaxed text-puro/85">Copie o texto para o Claude, confira a resposta e guarde na ficha da empresa, com a data e o próximo passo.</dd></div>
          <div className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-5"><dt className="font-semibold">Não é</dt><dd className="text-[0.9375rem] leading-relaxed text-puro/85">Descarte. A transcrição é apagada.</dd></div>
        </dl>
      </Texto>
    </div>
  );
}

// Preparar: o formulário vira texto
function Preparar() {
  return (
    <>
      <div role="img" aria-label="Os campos preenchidos de um lado viram um texto pronto do outro" className="grid grid-cols-[1fr_auto_1.15fr] items-center gap-3 bg-muted px-4 pb-7 pt-14 sm:gap-6 sm:px-10">
        <div className="space-y-2.5">
          {["O que aconteceu", "O que ficou combinado", "Próximo passo"].map((x) => (
            <div key={x} className="rounded-[10px] border border-input bg-card px-3 py-2"><p className="text-xs leading-tight text-muted-foreground">{x}</p><Riscos w={["80%"]} cor="bg-foreground/45" className="mt-2" /></div>
          ))}
        </div>
        <ArrowRight className="size-5 text-muted-foreground" />
        <div style={depois(260)} className={cn(DO_LADO, "rounded-[14px] bg-[rgb(var(--faixa-fundo))] p-4")}>
          <Riscos cor="bg-puro/35" w={["92%", "100%", "64%"]} /><Riscos cor="bg-[rgb(var(--faixa-brilho)/0.8)]" w={["88%", "52%"]} className="mt-3" /><Riscos cor="bg-puro/35" w={["100%", "74%"]} className="mt-3" />
          <span className={cn("mt-4 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold", CHEIO)}><Copy className="size-3.5" />Copiar</span>
        </div>
      </div>
      <Texto>
        <T>Você conta o que houve. O portal escreve o pedido</T>
        <P>Ele junta os seus campos com o que já sabe da empresa (a parte em verde, no desenho) e monta um texto para colar no Claude. Isso é regra, não é inteligência artificial, e <F>não custa nada</F>.</P>
        <S className="mt-7">São cinco assuntos. Escolha o seu:</S>
        <ul className="mt-3 divide-y divide-border">
          {MODELOS.map((m) => <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-2.5"><span className="font-medium">{m.nome}</span><span className="text-sm text-muted-foreground">{m.detalhe}</span></li>)}
        </ul>
      </Texto>
    </>
  );
}

// Funil: a fronteira entre o que a pessoa move e o que anda sozinho, com as colunas de verdade
function Funil() {
  const etapas = MODELOS_FUNIL.parceiro.etapas, corte = etapas.findIndex((e) => e.fixa);
  return (
    <>
      <Texto className="pb-6 pr-16">
        <T>Até o acesso, você empurra. Depois, a empresa anda</T>
        <P>Este é o caminho de quem vai indicar clientes. O cartão muda de mãos no meio dele:</P>
      </Texto>
      <div className="grid sm:grid-cols-2">
        <section className="bg-muted p-6 sm:p-8">
          <p className="flex items-center gap-2 text-sm font-semibold"><MousePointer2 className="size-5" aria-hidden />Você arrasta o cartão</p>
          <ol className="mt-4 space-y-2">
            {etapas.slice(0, corte).map((e, i) => <li key={e.id} style={{ marginLeft: `${i * 5}%` }}><Cartao className="w-fit px-3.5 py-2 text-sm font-medium">{e.titulo}</Cartao></li>)}
          </ol>
        </section>
        <section className="bg-[rgb(var(--faixa-fundo))] p-6 text-puro sm:p-8">
          <p className={cn("flex items-center gap-2 text-sm font-semibold", BRILHO)}><ArrowRight className="size-5" aria-hidden />O cartão anda sozinho</p>
          <ol className="mt-4 space-y-2">
            {etapas.slice(corte).map((e, i) => <li key={e.id} style={{ marginLeft: `${i * 5}%`, ...depois(150 + i * 130) }} className={cn(DO_LADO, "w-fit rounded-[14px] bg-puro/10 px-3.5 py-2 text-sm font-medium ring-1 ring-puro/20")}>{e.titulo}</li>)}
          </ol>
        </section>
      </div>
      <Texto>
        <S>Nem toda empresa segue este caminho</S>
        <P className="mt-1.5">Por isso há três quadros, no alto da tela. Escolher o quadro certo é escolher o que se espera da empresa.</P>
        <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {ORDEM_MODELOS.map((m) => <div key={m}><dt className="font-medium">{MODELOS_FUNIL[m].nome}</dt><dd className="text-sm leading-snug text-muted-foreground">{MODELOS_FUNIL[m].explica}</dd></div>)}
        </dl>
        <P className="mt-5">Os <F>termos aceitos</F> abrem a página da empresa na Comunidade. A <F>prova</F> libera o link para indicar. Um cartão que passou do tempo da etapa ganha um aviso, e o "i" da coluna diz o que fazer.</P>
      </Texto>
    </>
  );
}

// Base Ativa: a régua de doze semanas, com os seis encontros e o evento
function BaseAtiva() {
  const encontros = ETAPAS_CICLO.filter((e) => /^e\d$/.test(e.id));
  return (
    <>
      <Palco tom="menta" className="px-5 pb-8 pt-14 sm:px-10 sm:pt-12">
        <p className="font-display text-[4.5rem] font-bold leading-[0.85] tracking-[-0.05em] sm:text-[7rem]">12<span className="ml-2 text-2xl tracking-[-0.03em] sm:text-4xl">semanas</span></p>
        <div role="img" aria-label="Doze semanas, com um encontro a cada duas" className="mt-7 grid grid-cols-12 items-end gap-1.5 sm:gap-2.5">
          {Array.from({ length: 12 }, (_, s) => (
            <span key={s} className={cn("rounded-[6px] bg-primary-foreground", s % 2 === 0 ? "h-16 sm:h-20" : "h-5 opacity-35")} />
          ))}
        </div>
        <p className="mt-3 flex justify-between text-sm font-semibold"><span>1º encontro</span><span>Evento</span></p>
      </Palco>
      <Texto>
        <T>Seis encontros para o parceiro voltar a vender a quem já comprou dele</T>
        <P>É um serviço da Wise para o parceiro. Quem chega ao Elite entra sozinho, e você pode incluir quem recebeu a proposta. Cada barra alta é um encontro de uma hora, e cada coluna do quadro é um deles:</P>
        <ol className="mt-6 grid gap-x-8 sm:grid-cols-2">
          {encontros.map((e, i) => (
            <li key={e.id} className="flex gap-4 border-t border-border py-3">
              <span aria-hidden className="w-5 shrink-0 font-display text-xl font-bold leading-6 text-menta-400">{i + 1}</span>
              <span><span className="block font-medium leading-6">{e.titulo}</span><span className="block text-sm leading-snug text-muted-foreground">{e.frase}</span></span>
            </li>
          ))}
        </ol>
        <p className="mt-5 rounded-[14px] bg-menta-500/15 px-4 py-3.5 text-[0.9375rem] leading-relaxed">No fim, um evento com pelo menos <strong className="font-semibold">{MINIMO_EVENTO} clientes</strong> do parceiro. A lista de nomes fica com ele: a Wise só recebe os totais.</p>
      </Texto>
    </>
  );
}

// Campanhas: o que some entre abrir a página e se cadastrar
function Campanhas() {
  const faixas: [string, string, string][] = [["Abriram a página", "100%", "bg-chart-1/25"], ["Tocaram no botão", "62%", "bg-chart-1/50"], ["Se cadastraram", "34%", "bg-chart-1"]];
  return (
    <Lado colunas="md:grid-cols-[1.1fr_1fr]" direita cena={
      <Palco tom="papel" className="flex flex-col justify-center gap-0 px-6 py-16 max-md:border-b md:border-l border-border">
        {faixas.map(([nome, w, cor], i) => (
          <div key={nome}>
            <div style={{ width: w }} className={cn("mx-auto h-14 rounded-[12px]", cor)} aria-hidden />
            <p className="mt-1.5 text-center text-sm font-semibold">{nome}</p>
            {i < 2 && <p className="my-2 text-center text-xs text-muted-foreground">{i === 0 ? "aqui a página não convenceu" : "aqui o formulário afastou"}</p>}
          </div>
        ))}
      </Palco>
    }>
      <T className="max-md:pr-0">Olhe onde a faixa encolhe</T>
      <P>Todo anúncio perde gente no caminho. O que interessa é <F>em que ponto</F>. Encolheu no começo, mexa na página. Encolheu no fim, mexa no formulário.</P>
      <S className="mt-7">Sem link próprio, não há conta</S>
      <P className="mt-1.5">O portal só sabe de onde a pessoa veio pelo link. Monte um para cada anúncio, nesta mesma tela:</P>
      <p className="mt-3 flex flex-wrap items-center gap-1.5 text-sm font-medium"><Link2 className="size-4 shrink-0" aria-hidden /><span className="rounded-md bg-muted px-2 py-1">a página</span>+<span className="rounded-md bg-muted px-2 py-1">onde aparece</span>+<span className="rounded-md bg-menta-500/20 px-2 py-1">a campanha</span></p>
    </Lado>
  );
}

// Minha conta, da Wise: o botão que o cliente aperta toca no telefone desta pessoa
function Conta() {
  return (
    <>
      <Palco tom="brisa" className="px-6 pb-8 pt-14">
        <div role="img" aria-label="Uma empresa toca em falar com a Wise e o telefone que toca é o desta conta" className="mx-auto flex max-w-sm items-center justify-between">
          <div className="grid h-40 w-24 content-between rounded-[18px] bg-card p-2.5 ring-1 ring-border"><Riscos w={["70%", "100%", "85%"]} className="mt-2" /><span className="flex h-8 items-center justify-center rounded-full bg-[rgb(var(--verde-wise))] text-xs font-semibold text-puro">Falar</span></div>
          <span className="flex flex-1 items-center gap-1.5 px-3">{[0, 1, 2, 3, 4].map((i) => <span key={i} style={depois(i * 110)} className="size-2 flex-1 rounded-full bg-menta-400 motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-backwards" />)}</span>
          <div className="relative grid h-40 w-24 place-items-center rounded-[18px] bg-[rgb(var(--verde-wise))] text-puro">
            <span className="grid size-12 place-items-center rounded-full bg-puro/15"><UserRound className="size-6" /></span><Smartphone className="absolute -right-3 -top-3 size-9 rotate-12 rounded-full bg-primary p-2 text-primary-foreground" />
          </div>
        </div>
      </Palco>
      <Texto>
        <T>É o seu telefone que toca</T>
        <P>Quando uma empresa que você atende aperta o botão do WhatsApp, a conversa abre com o <F>número que está aqui</F>. Se ele estiver errado, a mensagem vai para outra pessoa ou para ninguém.</P>
        <P>O seu nome e a sua foto aparecem ao lado do botão. É assim que a empresa sabe com quem vai falar.</P>
      </Texto>
    </>
  );
}

// Avisos da Wise: aviso ou tarefa
function Avisos() {
  return (
    <>
      <Texto className="pb-5 pr-16"><T>Um aviso informa. Uma tarefa cobra</T></Texto>
      <div className="grid grid-cols-2 border-y border-border">
        <div className="p-5 sm:p-8">
          <div aria-hidden className="relative mx-auto h-24 w-full max-w-[10rem]">
            {[2, 1, 0].map((i) => <div key={i} style={{ top: i * 12, left: `${i * 5}%`, right: `${i * 5}%`, opacity: 1 - i * 0.3 }} className="absolute rounded-[12px] bg-card p-3 shadow-[var(--sombra-flutuante)] ring-1 ring-border"><Riscos w={["60%", "90%"]} /></div>)}
          </div>
          <S>Aviso</S><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Um cadastro novo, um aceite, uma resposta. Leu, acabou.</p>
        </div>
        <div className="border-l border-border bg-warning/10 p-5 sm:p-8">
          <div aria-hidden className="mx-auto grid h-24 w-full max-w-[10rem] place-items-start">
            <div className="w-full rounded-[12px] bg-card p-3 shadow-[var(--sombra-flutuante)] ring-1 ring-border"><span className="flex items-center gap-2"><span className="size-4 rounded-full border-2 border-foreground/40" /><Riscos w={["5rem"]} /></span><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-warning"><AlarmClock className="size-3.5" />Tem prazo</span></div>
          </div>
          <S>Tarefa</S><p className="mt-1 text-sm leading-relaxed text-muted-foreground">O que alguém da Wise precisa fazer. Fica na aba Tarefas até ser feito.</p>
        </div>
      </div>
      <Texto className="pt-5"><P className="mt-0">Aqui ficam só os avisos, do mais novo para o mais antigo. Toque em um deles para cair direto no assunto.</P></Texto>
    </>
  );
}

// Guia: do "i" da coluna até a parte dela no livro
function Guia() {
  const partes: [string, string][] = [["Quantos seguem", "a meta para a próxima etapa"], ["Quanto tempo", "o normal antes de se preocupar"], ["O que fazer", "na ordem, com quem faz"], ["O que dizer", "a sequência e a mensagem pronta"]];
  return (
    <>
      <Palco tom="papel" rotulo="O i de uma coluna abre um resumo, e o resumo abre a página inteira do Guia" className="px-6 pb-0 pt-14 sm:px-10">
        <div className="grid grid-cols-[auto_1fr] items-end gap-5 sm:gap-8">
          <div className="space-y-3 pb-8">
            <span className="grid size-14 place-items-center rounded-full bg-primary font-display text-3xl font-bold text-primary-foreground sm:size-16">i</span>
            <span aria-hidden className="mx-auto block h-10 w-0.5 bg-foreground/25" />
            <Cartao className="w-32 -rotate-3 sm:w-44"><span className="text-sm font-semibold">Resumo</span><Riscos className="mt-2" w={["90%", "70%", "80%"]} /><span className="mt-3 block rounded-[8px] bg-foreground py-1.5 text-center text-xs font-semibold text-background">Saiba mais</span></Cartao>
          </div>
          <div style={depois(250)} className={cn(ENTRA, "h-60 rounded-t-[18px] bg-card p-5 shadow-[var(--sombra-flutuante)] ring-1 ring-border sm:h-64 sm:p-6")}>
            <Riscos w={["35%"]} /><span className="mt-2 block h-4 w-2/3 rounded-full bg-foreground/70" /><Riscos className="mt-4" w={["100%", "92%"]} />
            <span className="mt-5 grid grid-cols-10 gap-1">{Array.from({ length: 20 }, (_, i) => <span key={i} className={cn("aspect-square rounded-full", i < 12 ? "bg-menta-500" : "bg-foreground/15")} />)}</span>
            <Riscos className="mt-5" w={["100%", "85%", "94%"]} />
          </div>
        </div>
      </Palco>
      <Texto>
        <T>O manual que abre na página certa</T>
        <P>Toque no "i" de qualquer coluna para o resumo. Em <F>Saiba mais</F>, o Guia abre direto naquela etapa. Daqui, você chega a qualquer processo do programa.</P>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">{partes.map(([a, b]) => <div key={a} className="border-t-2 border-menta-500 pt-3"><dt className="font-semibold leading-snug">{a}</dt><dd className="mt-0.5 text-sm leading-snug text-muted-foreground">{b}</dd></div>)}</dl>
        <P className="mt-6">Os números são metas, para você saber o que esperar. O que aconteceu de verdade está em Resultados.</P>
      </Texto>
    </>
  );
}

// Base de parceiros: três perguntas levam ao grupo. As respostas funcionam
const PERGUNTAS = [["Já trouxe uma venda?", "valor"], ["Indicou nos últimos 90 dias?", "frequência"], ["Conversou nas últimas 2 semanas?", "recência"]] as const;
function Base() {
  const [r, setR] = useState([false, true, true]);
  const [venda, indicou, falou] = r;
  const [grupo, fazer] = venda ? ["Já gerou venda", "Agradeça e peça a próxima indicação parecida."]
    : indicou ? ["Indicou uma vez", "Conte como está o cliente dele e combine o segundo."]
      : falou ? ["Em conversa", "Resolva a dúvida que falta e mande o acesso."] : ["Conversa parada", "Retome com uma pergunta simples."];
  return (
    <>
      <Palco tom="menta" className="px-6 pb-7 pt-14 sm:px-10">
        <p aria-live="polite" className="min-h-[7.5rem] sm:min-h-[6.5rem]"><span className="block text-sm font-medium">Este parceiro está em</span>
          <strong key={grupo} className="mt-1 block font-display text-4xl font-bold leading-none tracking-[-0.03em] animate-in fade-in duration-300 sm:text-5xl">{grupo}</strong><span className="mt-2.5 block text-[0.9375rem] font-medium leading-snug">{fazer}</span></p>
      </Palco>
      <ul className="divide-y divide-border border-b border-border">
        {PERGUNTAS.map(([p, nome], i) => (
          <li key={p} className="flex min-h-16 items-center gap-4 px-6 py-2 sm:px-10">
            <span id={`base-q${i}`} className="min-w-0 flex-1 text-[0.9375rem] font-medium leading-snug">{p} <span className="block text-xs font-normal text-muted-foreground">{nome}</span></span>
            <button type="button" id={`base-r${i}`} aria-labelledby={`base-q${i} base-r${i}`} onClick={() => setR((v) => v.map((x, k) => (k === i ? !x : x)))}
              className={cn("pressionavel h-11 w-16 shrink-0 rounded-full text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", r[i] ? "bg-foreground text-background" : "bg-foreground/[0.08]")}>{r[i] ? "Sim" : "Não"}</button>
          </li>
        ))}
      </ul>
      <Texto>
        <T>Três respostas dizem com quem falar</T>
        <P>Mude as respostas acima e veja o parceiro trocar de grupo. Na tela, o portal responde sozinho, com o que já está registrado.</P>
        <P>Quem já trouxe venda ou indica vem primeiro na fila. <F>Marcar conversas</F> cria uma tarefa por parceiro, em dias úteis, com o que pedir e o texto da mensagem.</P>
        <P>Concluiu a tarefa? A conversa conta como feita, e a próxima nasce no prazo do grupo.</P>
      </Texto>
    </>
  );
}

export const ROTINA: Record<string, Explicacao> = {
  "wise-base-parceiros": { largura: "m", Corpo: Base },
  "wise-tarefas": { largura: "m", Corpo: Tarefas }, "wise-mensagens": { largura: "m", Corpo: Mensagens }, "wise-reunioes": { largura: "m", Corpo: Reunioes },
  "wise-preparar": { largura: "m", Corpo: Preparar }, "wise-funil": { largura: "m", Corpo: Funil }, "wise-base-ativa": { largura: "m", Corpo: BaseAtiva },
  "wise-guia": { largura: "m", Corpo: Guia }, "wise-campanhas": { largura: "g", Corpo: Campanhas }, "wise-conta": { largura: "p", Corpo: Conta }, "wise-avisos": { largura: "p", Corpo: Avisos },
};
