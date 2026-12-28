import { useState } from "react";
import { Building2, Calculator, Check, CircleHelp, Eye, EyeOff, Flag, Image, KeyRound, Search, SlidersHorizontal, UserRound, Users, X } from "lucide-react";
import { CALCULADORAS } from "@/components/hub/ferramentas/calculadoras";
import { LISTA_PROCESSOS } from "@/components/rfp/processos";
import { cn } from "@/lib/utils";
import { BRILHO, CHEIO, depois, DO_LADO, ENTRA, F, Lado, P, Palco, Pessoa, Pilula, Riscos, S, T, Texto, type Explicacao } from "./pecas";

const FUNDO = "bg-[rgb(var(--faixa-fundo))]";

// A empresa do parceiro, a Comunidade e as compras
// Comunidade: a rua de lojas
function Comunidade() {
  return (
    <>
      <Palco tom="brisa" className="px-5 pt-14 sm:px-10">
        <p className="mx-auto flex min-h-12 max-w-md items-center gap-3 rounded-full bg-card px-5 text-[0.9375rem] shadow-[var(--sombra-flutuante)]"><Search className="size-5 text-muted-foreground" aria-hidden />organizar os leads</p>
        <div aria-hidden className="mt-7 grid grid-cols-4 items-end gap-2 sm:gap-4">
          {[0, 1, 2, 3].map((i) => { const acesa = i === 1; return (
            <div key={i} className={cn("rounded-t-[10px]", acesa ? cn(FUNDO, "h-32") : "h-24 bg-card opacity-60 ring-1 ring-border")}>
              <span className="grid h-5 grid-cols-4 overflow-hidden rounded-t-[10px]">{[0, 1, 2, 3].map((k) => <span key={k} className={cn("rounded-b-full", k % 2 ? "bg-puro/90" : acesa ? "bg-[rgb(var(--faixa-brilho))]" : "bg-foreground/25")} />)}</span>
              <span className={cn("mx-2 mt-3 block h-9 rounded-[6px]", acesa ? cn(ENTRA, "bg-[rgb(var(--faixa-brilho))]") : "bg-foreground/10")} />
            </div>); })}
        </div>
      </Palco>
      <Texto>
        <T>Procure pelo problema, não pelo produto</T>
        <P>Escreva o que está atrapalhando, do jeito que você falaria. "Organizar os leads" encontra mais do que o nome de um sistema.</P>
        <P>Aqui estão todas as empresas do Wise Partners, a sua também. Serve quando <F>você</F> precisa de alguém e quando <F>um cliente seu</F> precisa.</P>
        <P className="flex items-start gap-3"><SlidersHorizontal className="mt-1 size-4 shrink-0" aria-hidden /><span>Os filtros afinam a lista. Recolha depois de usar, para sobrar espaço para as empresas.</span></P>
      </Texto>
    </>
  );
}

// Página de uma empresa: o triângulo
function PaginaDeEmpresa() {
  return (
    <Lado direita colunas="md:grid-cols-[1fr_1.1fr]" cena={
      <Palco tom="noite" className="grid min-h-[17rem] place-items-center p-6">
        <div role="img" aria-label="Você fala com a Wise e a Wise fala com a empresa. Não há caminho direto" className="relative h-52 w-60">
          <svg viewBox="0 0 240 208" className="absolute inset-0 size-full" aria-hidden><path d="M36 160 L120 40 L204 160" fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="stroke-[rgb(var(--faixa-brilho))] [stroke-dasharray:1] motion-safe:animate-[tracar_1.1s_ease-out_both]" /><path d="M64 164 H176" strokeWidth="3" strokeDasharray="4 9" className="stroke-puro/40" /></svg>
          <span className={cn("absolute left-1/2 top-0 grid size-20 -translate-x-1/2 place-items-center rounded-full font-semibold", CHEIO)}>Wise</span>
          <span className="absolute bottom-3 left-0 grid size-[4.5rem] place-items-center rounded-full bg-puro text-sm font-semibold text-[rgb(var(--faixa-fundo))]">Você</span><span className="absolute bottom-3 right-0 grid size-[4.5rem] place-items-center rounded-full bg-puro text-sm font-semibold text-[rgb(var(--faixa-fundo))]">Empresa</span>
        </div>
      </Palco>
    }>
      <T>Gostou? Fale com a Wise</T>
      <P>O botão do WhatsApp chama quem cuida da sua conta, e não a empresa. É de propósito.</P>
      <P>A Wise já conhece o seu negócio. Ela explica o que você precisa, pede a proposta e fica por perto <F>se algo não sair como combinado</F>.</P>
      <P>Antes de chamar, veja na página o que a empresa já entregou e para quem.</P>
    </Lado>
  );
}

// Contratações: três propostas lado a lado
function Contratacoes({ publico }: { publico: string }) {
  return (
    <>
      <Texto className="pb-5 pr-16"><T>Aqui a sua empresa é quem escolhe</T></Texto>
      <Palco tom="claro" rotulo="Três propostas lado a lado, comparadas nas mesmas linhas" className="px-5 pb-7 pt-6 sm:px-8">
        <div className="grid grid-cols-[4.5rem_repeat(3,1fr)] items-center gap-x-2 text-xs sm:grid-cols-[6rem_repeat(3,1fr)] sm:gap-x-3 sm:text-sm">
          <span />{[0, 1, 2].map((i) => <span key={i} className={cn("grid h-14 place-items-center rounded-t-[12px]", i === 1 ? cn(FUNDO, "text-puro") : "bg-card")}><Building2 className="size-5" /></span>)}
          {["Preço", "Prazo", "Suporte"].map((l, r) => [<span key={l} className="font-medium text-muted-foreground">{l}</span>, ...[0, 1, 2].map((i) => <span key={`${l}${i}`} className={cn("grid h-11 place-items-center border-t border-foreground/10", i === 1 ? cn(FUNDO, "text-puro") : "bg-card", r === 2 && "rounded-b-[12px]")}><span className={cn("h-2 rounded-full", i === 1 ? "bg-[rgb(var(--faixa-brilho))]" : "bg-foreground/25", ["w-1/2", "w-2/3", "w-1/3"][(i + r) % 3])} /></span>)])}
        </div>
      </Palco>
      <Texto>
        <P className="mt-0">Precisa de um sistema, uma agência ou um serviço? Conte à Wise o problema. Ela chama quem atende, organiza as conversas e põe as propostas <F>nas mesmas linhas</F>, para comparar de verdade.</P>
        <P>{publico === "empresa" ? "Tire as dúvidas com o consultor antes de decidir. A escolha é sempre da sua empresa." : <>Não confunda com a aba <F>RFP</F>. Lá é o contrário: a sua empresa é quem vende.</>}</P>
      </Texto>
    </>
  );
}

// Uma contratação: as perguntas de quem vai assinar
function UmaContratacao() {
  const q = ["O que está incluído, e o que se paga à parte?", "Quem da empresa deles vai cuidar de nós?", "Em quanto tempo começa a funcionar?", "Se não der certo, como saímos?"];
  return (
    <Texto className="pt-12 sm:p-10">
      <T className="pr-10 text-[2rem]">Antes do sim, quatro perguntas</T>
      <ul className="mt-6">
        {q.map((x, i) => <li key={x} style={depois(i * 90)} className={cn(ENTRA, "flex gap-4 border-t border-border py-4 text-lg font-medium leading-snug tracking-[-0.014em]")}><CircleHelp className="mt-0.5 size-6 shrink-0 text-menta-400" strokeWidth={1.7} aria-hidden />{x}</li>)}
      </ul>
      <p className={cn("mt-3 rounded-[18px] p-5 text-[0.9375rem] leading-relaxed text-puro", FUNDO)}>Esta tela guarda as respostas: o que você pediu, quem concorre e o ponto de cada conversa. A Wise ajuda a comparar. <strong className="font-semibold">Quem decide é você.</strong></p>
    </Texto>
  );
}

// RFP do parceiro: o convite que se abre
function Rfp() {
  const p = LISTA_PROCESSOS.filter((x) => ["sistema", "vaga"].includes(x.id));
  return (
    <>
      <Palco tom="noite" className="h-56 sm:h-60">
        <div role="img" aria-label="Um envelope aberto com um convite para apresentar uma proposta" className="absolute bottom-0 left-1/2 h-44 w-72 -translate-x-1/2">
          <span className="absolute inset-x-0 bottom-0 h-32 rounded-t-[10px] bg-puro/25" />
          <div style={depois(200)} className={cn(ENTRA, "absolute inset-x-5 bottom-0 h-44 rounded-t-[8px] bg-puro p-5 text-center text-[rgb(var(--faixa-fundo))]")}><p className="font-display text-lg font-bold leading-tight">Um cliente quer ouvir a sua proposta</p></div>
          <svg viewBox="0 0 288 100" className="absolute inset-x-0 bottom-0 h-24 w-full" preserveAspectRatio="none"><path d="M0 0 L144 62 L288 0 V100 H0 Z" className="fill-[rgb(var(--faixa-brilho))]" /></svg>
        </div>
      </Palco>
      <Texto>
        <T>Aqui a sua empresa é quem vende</T>
        <P>RFP é a sigla em inglês para pedido de proposta. Um cliente procura uma solução, a Wise convida a sua empresa, e o convite vira um cartão neste quadro.</P>
        <S className="mt-7">As colunas seguem o que você vende</S>
        <div className="mt-3 space-y-3">{p.map((x) => <div key={x.id}><p className="text-sm text-muted-foreground">{x.nome}</p><p className="mt-1.5 flex flex-wrap gap-1">{x.etapas.map((e, i) => <Pilula key={`${e.chave}${i}`} className={i === 0 ? cn(FUNDO, "text-puro") : ""}>{e.curto}</Pilula>)}</p></div>)}</div>
        <P className="mt-6"><F>Quer mais convites?</F> Complete a sua página na Comunidade. É nela que a Wise olha antes de chamar alguém.</P>
      </Texto>
    </>
  );
}

// Um pedido, para quem vende: as três perguntas de cada etapa
function UmPedido() {
  const l = [["O que já chegou", "bg-foreground/10", "O que você tem na mão agora."], ["O que falta", "bg-menta-500/25", "O que combinar com o cliente nesta semana."], ["O que faz passar", cn(FUNDO, "text-puro"), "O fato que leva o cartão para a próxima coluna."]];
  return (
    <>
      <div className="flex flex-col pt-14">
        {l.map(([t, c, d], i) => (
          <div key={t} style={depois(i * 130)} className={cn(DO_LADO, "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 rounded-r-full py-4 pl-6 pr-10 sm:pl-8", ["mr-[22%]", "mr-[11%]", "mr-0 rounded-r-none"][i], c)}><span className="font-display text-xl font-bold tracking-[-0.02em]">{t}</span><span className="text-sm leading-snug">{d}</span></div>
        ))}
      </div>
      <Texto>
        <T>Toda etapa responde às mesmas três perguntas</T>
        <P>Leia as três antes de falar com o cliente. Elas evitam o erro mais comum, que é mandar o preço antes de entender o problema.</P>
        <P>Combinou algo com ele? <F>Conte à Wise.</F> É ela quem conversa com os dois lados e ajuda a decisão a sair.</P>
      </Texto>
    </>
  );
}

// Empresa: a fachada
function Empresa() {
  return (
    <>
      <Palco tom="brisa" className="px-6 pt-14">
        <div className="mx-auto max-w-sm">
          <div className="flex items-end gap-3"><p className={cn("flex-1 rounded-t-[12px] px-4 py-3 text-center text-sm font-semibold text-puro", FUNDO)}>Identidade visual</p><span className="flex flex-col items-start"><span className="flex items-center gap-1.5 rounded-r-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"><Flag className="size-3.5" aria-hidden />Nível</span><span aria-hidden className="h-8 w-1 bg-foreground/50" /></span></div>
          <div aria-hidden className="grid h-6 grid-cols-8 overflow-hidden">{Array.from({ length: 8 }, (_, i) => <span key={i} className={cn("rounded-b-full", i % 2 ? "bg-puro" : "bg-primary")} />)}</div>
          <div className="grid grid-cols-[1.5fr_1fr] gap-4 bg-card p-4 pb-0"><div className="mb-4 grid h-28 place-items-center rounded-[8px] bg-menta-500/20 px-2 text-center text-sm font-semibold">Página na Comunidade</div><div className="flex h-32 flex-col items-center justify-end rounded-t-[8px] bg-foreground/10 pb-3 text-sm font-semibold"><Users className="mb-1.5 size-6" aria-hidden />Contas</div></div>
        </div>
      </Palco>
      <Texto>
        <T>A sua loja dentro do programa</T>
        <P><F>A placa</F> é a identidade visual: logo, banner e cores. <F>A vitrine</F> é a página que as outras empresas veem. <F>Pela porta</F> entram as pessoas que usam o portal. E <F>a bandeira</F> mostra o seu nível.</P>
        <P>Comece pela placa: sem logo, a vitrine fica vazia.</P>
      </Texto>
    </>
  );
}

// Página na Comunidade: edite no lugar, ligue e desligue. O exemplo funciona
function Ficha() {
  const [ligadas, setLigadas] = useState([true, true, false]);
  const secoes = ["O que fazemos", "Para quem", "Oferta especial"];
  return (
    <Lado colunas="md:grid-cols-[1.05fr_1fr]" cena={
      <Palco tom="papel" className="border-border px-5 py-10 max-md:border-b md:border-r">
        <div className="mx-auto max-w-xs overflow-hidden rounded-[16px] bg-card shadow-[var(--sombra-flutuante)] ring-1 ring-border">
          <span className={cn("grid h-14 place-items-center text-puro", FUNDO)}><Image className="size-5" aria-hidden /></span>
          <ul className="p-2">
            {secoes.map((s, i) => (
              <li key={s}><button type="button" aria-pressed={ligadas[i]} onClick={() => setLigadas((v) => v.map((x, k) => (k === i ? !x : x)))} className="pressionavel flex min-h-[3.25rem] w-full items-center gap-3 rounded-[10px] px-3 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className={cn("min-w-0 flex-1", !ligadas[i] && "text-muted-foreground")}><span className={cn("block text-sm font-semibold", !ligadas[i] && "line-through")}>{s}</span>{ligadas[i] && <Riscos w={["85%"]} className="mt-1.5" />}</span>
                {ligadas[i] ? <Eye className="size-5" aria-hidden /> : <EyeOff className="size-5 text-muted-foreground" aria-hidden />}
              </button></li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">Toque em uma parte para experimentar</p>
      </Palco>
    }>
      <T>Escreva em cima da própria página</T>
      <P>Não há formulário. Toque em um texto ou em uma imagem e mude ali mesmo, vendo como fica.</P>
      <P>Sem nada bom para pôr em uma parte? <F>Esconda.</F> Uma página curta e verdadeira convence mais do que uma longa e vazia.</P>
      <P>O que mais pesa para quem visita é um resultado que você possa provar.</P>
    </Lado>
  );
}

// Identidade visual: toque na cor e veja onde ela aparece
const CORES = [["Primeira", "bg-chart-1"], ["Segunda", "bg-chart-2"], ["Terceira", "bg-chart-3"], ["Quarta", "bg-chart-4"]] as const;
function Marca() {
  const [i, setI] = useState(0);
  const cor = CORES[i][1];
  return (
    <>
      <Palco tom="claro" className="px-6 pb-7 pt-14">
        <div aria-hidden className="mx-auto grid max-w-md grid-cols-[1.4fr_1fr] gap-4">
          <div className="overflow-hidden rounded-[14px] bg-card ring-1 ring-border"><span className={cn("block h-16 transition-colors duration-300", cor)} /><span className="-mt-5 ml-3 block size-10 rounded-[10px] border-4 border-card bg-foreground" /><Riscos w={["60%", "85%"]} className="p-3" /></div>
          <div className="rounded-[14px] bg-card p-3 ring-1 ring-border"><Riscos w={["80%", "100%", "55%"]} /><span className={cn("mt-6 block h-9 rounded-full transition-colors duration-300", cor)} /></div>
          <span className="text-center text-xs text-muted-foreground">Comunidade</span><span className="text-center text-xs text-muted-foreground">Página do cliente</span>
        </div>
        <div role="group" aria-label="Experimente uma cor" className="mt-4 flex justify-center gap-1">
          {CORES.map(([n, c], k) => <button key={n} type="button" aria-label={`${n} cor de exemplo`} aria-pressed={k === i} onClick={() => setI(k)} className="pressionavel grid size-12 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className={cn("size-8 rounded-full ring-offset-2 ring-offset-muted", c, k === i && "ring-2 ring-foreground")} /></button>)}
        </div>
      </Palco>
      <Texto>
        <T>Mude uma vez, muda em dois lugares</T>
        <P>O logo, o banner e as cores vestem a página que você manda aos clientes e a sua página na Comunidade. Toque nas cores acima para ver.</P>
        <P>Escolheu um tom difícil de ler? O portal ajusta sozinho. Para o logo, prefira o arquivo com <F>fundo transparente</F>: ele fica bem no claro e no escuro.</P>
      </Texto>
    </>
  );
}

// Contas: uma chave para cada um
function Contas() {
  return (
    <>
      <div className="grid grid-cols-2">
        <div className="flex flex-col items-center bg-muted px-4 pb-6 pt-16 text-center"><span aria-hidden className="relative flex"><Pessoa className="size-10" /><Pessoa className="-ml-3 size-10" /><Pessoa className="-ml-3 size-10" /></span><KeyRound className="mt-3 size-8 text-muted-foreground" strokeWidth={1.6} aria-hidden /><p className="mt-3 flex items-start gap-1.5 text-left text-sm font-semibold"><X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />Uma só para todos</p></div>
        <div className="flex flex-col items-center bg-menta-500/20 px-4 pb-6 pt-16 text-center"><span aria-hidden className="flex gap-2.5">{[0, 1, 2].map((i) => <span key={i} style={depois(i * 110)} className={cn(ENTRA, "flex flex-col items-center gap-3")}><Pessoa className="size-10" /><KeyRound className="size-6" strokeWidth={1.8} /></span>)}</span><p className="mt-4 flex items-start gap-1.5 text-left text-sm font-semibold"><Check className="mt-0.5 size-4 shrink-0" aria-hidden />Cada um com a sua</p></div>
      </div>
      <Texto>
        <T>De quem foi aquela indicação?</T>
        <P>Com uma conta por pessoa, o portal responde: cada cliente fica no nome de quem indicou, mesmo que essa pessoa mude de função.</P>
        <P>Só quem administra a empresa abre esta tela. Ali estão todas as contas e quantas indicações vieram de cada uma.</P>
      </Texto>
    </>
  );
}

// Pedidos recebidos: mudou de endereço
function Pedidos() {
  return (
    <Texto className="pt-20 sm:p-10 sm:pt-20">
      <div role="img" aria-label="O interesse de um cliente passa pela Wise antes de chegar à aba RFP" className="mb-8 flex items-center">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-muted"><UserRound className="size-6" /></span><span className="h-0.5 flex-1 bg-foreground/25" />
        <span className={cn("grid h-14 shrink-0 place-items-center rounded-full px-6 font-semibold text-puro", FUNDO)}>Wise</span><span className="h-0.5 flex-1 bg-menta-500" /><span className="grid h-14 shrink-0 place-items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground">RFP</span>
      </div>
      <T>Os pedidos novos chegam por outro caminho</T>
      <P>Esta tela guarda os contatos que a sua empresa já recebeu direto pela Comunidade.</P>
      <P>Hoje, quem se interessa fala primeiro com a Wise. Ela entende o que o cliente precisa e só então chama a sua empresa, com o pedido já explicado. <F>Procure por eles na aba RFP.</F></P>
    </Texto>
  );
}

// Aulas do parceiro: escolha pela dor
function Aulas() {
  return (
    <Lado direita colunas="md:grid-cols-2" cena={
      <Palco tom="menta" className="flex flex-col justify-center gap-3 px-6 py-16">
        <div className="rounded-[18px] bg-card p-5 text-foreground"><p className="text-sm text-muted-foreground">Aulas</p><p className="mt-0.5 font-display text-xl font-bold leading-tight tracking-[-0.02em]">Para a sua empresa vender melhor</p></div>
        <div className="rounded-[18px] border-2 border-primary-foreground/40 p-5"><p className="text-sm">Formação</p><p className="mt-0.5 font-display text-xl font-bold leading-tight tracking-[-0.02em]">Para indicar a Wise e ter o certificado</p></div>
      </Palco>
    }>
      <T>Você está na primeira</T>
      <P>As duas abas têm vídeo, mas servem para coisas diferentes. Esta é para o seu próprio negócio.</P>
      <P>Não siga a ordem da lista. Pense no que mais apertou nesta semana e comece por essa aula.</P>
      <P><F>Uma aula, uma mudança.</F> Aplique antes de ver a próxima.</P>
    </Lado>
  );
}

// Ferramentas: as seis perguntas de verdade
function Ferramentas() {
  return (
    <>
      <Texto className="pb-5 pr-16"><T>Seis perguntas que dão para responder com uma conta</T></Texto>
      <ul className="grid gap-px bg-border sm:grid-cols-2">
        {CALCULADORAS.map((c, i) => <li key={c.tipo} className={cn("flex min-h-[6.5rem] items-end p-5 text-[0.9375rem] font-medium leading-snug sm:px-8", i === 0 || i === 3 || i === 4 ? "bg-card" : "bg-muted")}>{c.pergunta}</li>)}
      </ul>
      <div className={cn("flex items-start gap-5 p-6 text-puro sm:px-8", FUNDO)}>
        <Calculator className={cn("mt-1 size-9 shrink-0", BRILHO)} strokeWidth={1.5} aria-hidden />
        <p className="text-[0.9375rem] leading-relaxed text-puro/85"><strong className="font-semibold text-puro">Não sabe um número exato? Use o melhor palpite.</strong> O resultado muda na hora, então dá para testar. O último cálculo fica salvo para quando você voltar.</p>
      </div>
    </>
  );
}

export const EMPRESA: Record<string, Explicacao> = {
  comunidade: { largura: "m", Corpo: Comunidade }, "pagina-de-empresa": { largura: "g", Corpo: PaginaDeEmpresa }, contratacoes: { largura: "m", Corpo: Contratacoes }, "uma-contratacao": { largura: "p", Corpo: UmaContratacao },
  rfp: { largura: "m", Corpo: Rfp }, "um-pedido": { largura: "m", Corpo: UmPedido }, empresa: { largura: "p", Corpo: Empresa }, ficha: { largura: "g", Corpo: Ficha }, marca: { largura: "p", Corpo: Marca },
  contas: { largura: "p", Corpo: Contas }, pedidos: { largura: "p", Corpo: Pedidos }, aulas: { largura: "g", Corpo: Aulas }, ferramentas: { largura: "m", Corpo: Ferramentas },
};
