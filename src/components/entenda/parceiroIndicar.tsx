import { Award, Check, FileText, Fingerprint, Link2, Lock, MapPin, MessageCircle, Moon, Phone, Pin, Receipt, ScrollText, Send, Sun, UserRound } from "lucide-react";
import { PASSOS_CLIENTE } from "@/components/app-parceiro/jornada";
import { cn } from "@/lib/utils";
import { BRILHO, CHEIO, depois, DO_LADO, ENTRA, F, Lado, P, Palco, Riscos, T, Texto, type Explicacao } from "./pecas";

const FUNDO = "bg-[rgb(var(--faixa-fundo))]";

// O programa de parceria visto por quem indica
// Tornar-se parceiro: o menu cresce, nada sai dele
function TornarSe() {
  const item = "flex h-10 items-center rounded-[10px] px-3 text-sm font-medium";
  return (
    <Lado colunas="md:grid-cols-[0.85fr_1fr]" cena={
      <Palco tom="claro" className="px-7 pb-8 pt-12">
        <p className="text-xs text-muted-foreground">Continua no menu</p>
        <ul className="mt-2 space-y-1.5">{["Tarefas", "Meu plano", "Levantamento"].map((x) => <li key={x} className={cn(item, "bg-card ring-1 ring-border")}>{x}</li>)}</ul>
        <p className="mt-5 text-xs text-muted-foreground">Entra junto</p>
        <ul className="mt-2 space-y-1.5">{["Indicar", "Clientes indicados", "Comunidade"].map((x, i) => <li key={x} style={depois(200 + i * 120)} className={cn(DO_LADO, item, FUNDO, "text-puro")}>{x}</li>)}</ul>
      </Palco>
    }>
      <T>Cliente e parceiro, na mesma conta</T>
      <P>Você conhece uma empresa que precisa vender mais? Apresente à Wise. Ela conduz a venda e o trabalho, e a sua empresa recebe o que está combinado nos termos.</P>
      <P>Para começar, faltam duas coisas:</P>
      <ul className="mt-4 space-y-3 text-[0.9375rem] leading-relaxed">
        <li className="flex gap-3"><ScrollText className="mt-0.5 size-5 shrink-0" aria-hidden /><span><F>Aceitar os termos.</F> <span className="text-muted-foreground">Aqui mesmo, sem imprimir.</span></span></li>
        <li className="flex gap-3"><Award className="mt-0.5 size-5 shrink-0" aria-hidden /><span><F>Passar na prova.</F> <span className="text-muted-foreground">Uma pessoa da empresa basta.</span></span></li>
      </ul>
      <P>A sua consultoria segue igual.</P>
    </Lado>
  );
}

// Termos do parceiro: o documento com anotações na margem
function Termos({ publico }: { publico: string }) {
  if (publico === "empresa") return <DoisContratos />;
  const notas: [string, string][] = [["Quanto rende", "A comissão de cada tipo de venda, por nível."], ["Quanto tempo é seu", "Cada indicação fica registrada no seu nome por 180 dias, contados da última interação."], ["Quem faz o quê", "Você apresenta. A Wise vende, entrega e cuida."], ["Se quiser sair", "Aviso de 30 dias. Sem meta e sem exclusividade."]];
  return (
    <>
      <Texto className="pb-6 pr-16"><T>Quatro respostas que valem a leitura</T><P>Os termos vêm antes de tudo porque são eles que protegem você. Procure por estas partes:</P></Texto>
      <div className="relative mx-5 overflow-hidden rounded-t-[12px] border border-b-0 border-border bg-card shadow-[var(--sombra-flutuante)] sm:mx-8">
        {notas.map(([t, d], i) => (
          <div key={t} className="grid grid-cols-[3.5rem_1fr] border-b border-border last:border-0 sm:grid-cols-[1fr_1.7fr]">
            <span aria-hidden className="border-r border-border p-4"><Riscos w={["100%", "85%", "94%", "60%"]} /></span>
            <p style={depois(i * 110)} className={cn(DO_LADO, "p-4 text-[0.9375rem] leading-snug")}><mark className="rounded-[4px] bg-menta-500/30 px-1.5 py-0.5 font-semibold text-foreground">{t}</mark><span className="mt-1.5 block text-muted-foreground">{d}</span></p>
          </div>
        ))}
      </div>
      <p className={cn("flex items-center gap-4 px-6 py-5 text-[0.9375rem] leading-snug text-puro sm:px-8", FUNDO)}><Fingerprint className={cn("size-8 shrink-0", BRILHO)} strokeWidth={1.5} aria-hidden />O aceite é aqui mesmo. Logo depois, você já pode passar o contato de um cliente.</p>
    </>
  );
}
// Termos da empresa atendida: dois papéis que não se tocam
function DoisContratos() {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 bg-muted px-5 pt-16 sm:gap-8 sm:px-12">
        <div className="rounded-t-[10px] bg-card p-4 ring-1 ring-border"><Lock className="size-5 text-muted-foreground" aria-hidden /><p className="mt-3 font-semibold leading-snug">A sua consultoria</p><p className="mt-1 text-sm leading-snug text-muted-foreground">Não muda uma vírgula.</p><Riscos w={["100%", "80%"]} className="mt-5" /></div>
        <div style={depois(180)} className={cn(ENTRA, "rounded-t-[10px] p-4 text-puro", FUNDO)}><FileText className={cn("size-5", BRILHO)} aria-hidden /><p className="mt-3 font-semibold leading-snug">A parceria</p><p className="mt-1 text-sm leading-snug text-puro/85">É o que você lê aqui.</p><Riscos cor="bg-puro/30" w={["100%", "80%"]} className="mt-5" /></div>
      </div>
      <Texto>
        <T>São dois acordos separados</T>
        <P>Este vale para quando a sua empresa <F>indica outra</F> para a Wise Makers. Diz quanto a indicação rende, por quanto tempo ela fica no seu nome e o que cada lado faz.</P>
        <P>Se não aceitar, nada acontece com o trabalho que já está em andamento. Se aceitar, falta só a prova da Formação para abrir as abas de parceiro.</P>
      </Texto>
    </>
  );
}

// Formação: a bifurcação
function Formacao() {
  return (
    <div className={cn(FUNDO, "text-puro")}>
      <Texto className="pb-4 pr-16 sm:px-10"><T className="text-[2rem]">Você já conhece a Wise Makers?</T></Texto>
      <div className="grid gap-3 px-6 sm:grid-cols-2 sm:px-10">
        <div className={cn("rounded-[18px] p-5", CHEIO)}><p className="font-display text-2xl font-bold">Sim</p><p className="mt-2 text-[0.9375rem] leading-relaxed">Vá direto para a prova. Ela é a primeira coisa da página.</p></div>
        <div className="rounded-[18px] bg-puro/10 p-5 ring-1 ring-puro/20"><p className="font-display text-2xl font-bold">Ainda não</p><p className="mt-2 text-[0.9375rem] leading-relaxed text-puro/85">Veja as aulas em vídeo, na ordem que quiser, e volte para a prova.</p></div>
      </div>
      <svg viewBox="0 0 400 60" aria-hidden className="mt-2 h-14 w-full text-puro/40"><path d="M100 0 C100 40 200 20 200 60 M300 0 C300 40 200 20 200 60" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
      <div className="flex flex-col items-center gap-4 px-6 pb-9 text-center sm:px-10">
        <span aria-hidden className={cn("grid size-16 place-items-center rounded-full", CHEIO)}><Award className="size-8" strokeWidth={1.6} /></span>
        <p className="max-w-[46ch] text-[0.9375rem] leading-relaxed text-puro/85">Com <strong className="font-semibold text-puro">70% de acertos</strong>, o certificado é seu e a sua empresa recebe o link da própria página. Não passou? Tente de novo.</p>
      </div>
    </div>
  );
}

// Indicar: quem dá o primeiro passo
function Indicar() {
  return (
    <>
      <Texto className="pb-6 pr-16"><T>Quem vai dar o primeiro passo?</T><P>É a única escolha desta tela. Os dois caminhos registram o cliente no seu nome.</P></Texto>
      <div className="grid sm:grid-cols-2">
        <section className="bg-menta-500/15 p-6 sm:p-8">
          <span aria-hidden className={cn("grid h-24 place-items-center rounded-[16px] text-puro", FUNDO)}><span className={cn(DO_LADO, "flex items-center gap-2 rounded-full bg-puro/15 px-4 py-2 text-sm font-medium")}><Link2 className="size-4" />a sua página</span></span>
          <h3 className="mt-5 font-display text-xl font-bold tracking-[-0.02em]">O cliente</h3><p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">Mande a sua página. Ele lê, se interessa e se cadastra sozinho. Bom para grupos e para quem você não quer pressionar.</p>
        </section>
        <section className="bg-muted p-6 sm:p-8">
          <span aria-hidden className="grid h-24 content-center gap-2 rounded-[16px] bg-card px-5 ring-1 ring-border"><span className="flex items-center gap-2.5"><UserRound className="size-4" /><Riscos w={["7rem"]} /></span><span className="flex items-center gap-2.5"><Phone className="size-4" /><Riscos w={["5rem"]} /></span></span>
          <h3 className="mt-5 font-display text-xl font-bold tracking-[-0.02em]">A Wise</h3><p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">Passe o nome e o telefone. A Wise procura a empresa em seu nome em até 2 dias úteis. Avise a pessoa antes: ela atende melhor.</p>
        </section>
      </div>
      <Texto className="pt-5"><P className="mt-0">Depois disso, você não precisa cobrar notícia de ninguém. Cada passo aparece em <F>Clientes indicados</F>.</P></Texto>
    </>
  );
}

// Clientes indicados: a linha do metrô, com as nove estações de verdade
function Clientes() {
  return (
    <div className="grid md:grid-cols-[1fr_1.1fr]">
      <Texto className="md:order-2 md:self-center md:pt-14">
        <T>Estes não são os clientes da sua empresa</T>
        <P>São as empresas que <F>você apresentou à Wise</F>, e o ponto do caminho em que cada uma está.</P>
        <P>Você não move nenhum cartão. A Wise registra o que acontece, e ele anda.</P>
        <p className="mt-6 flex items-start gap-3 rounded-[14px] bg-warning/10 p-4 text-[0.9375rem] leading-relaxed"><MessageCircle className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden /><span>Viu <strong className="font-semibold">"Responda"</strong> em um cartão? Falta uma informação que só você tem.</span></p>
      </Texto>
      <ol className="bg-menta-500/15 px-7 py-8 md:py-10">
        {PASSOS_CLIENTE.map((p, i) => (
          <li key={p.id} className="relative flex gap-4 pb-4 last:pb-0">
            {i < PASSOS_CLIENTE.length - 1 && <span aria-hidden className="absolute bottom-0 left-[9px] top-2 w-1.5 bg-foreground" />}
            <span aria-hidden className={cn("relative mt-0.5 size-6 shrink-0 rounded-full border-[5px] border-foreground", i === 0 || i === 8 ? "bg-primary" : "bg-card")} />
            <span className={cn("leading-7", i === 0 || i === 8 ? "font-semibold" : "text-[0.9375rem]")}>{p.titulo}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Um cliente indicado: o empurrão que só o parceiro consegue dar
function UmCliente() {
  return (
    <>
      <Palco tom="papel" className="border-b border-border px-5 pb-8 pt-16 sm:px-10">
        <div className="ml-auto max-w-[20rem] rounded-[20px] rounded-br-[6px] bg-[rgb(var(--faixa-fundo))] p-4 text-puro">
          <p className="text-[0.9375rem] leading-snug">Uma mensagem já escrita para esse momento do cliente, no seu nome.</p>
          <p className="mt-3 flex justify-end"><span className={cn("inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold", CHEIO)}><Send className="size-4" aria-hidden />Mandar</span></p>
        </div>
      </Palco>
      <Texto>
        <T>Um recado seu abre mais portas que três da Wise</T>
        <P>O cliente confia em você. Quando ele some, é a sua mensagem que ele responde. Por isso ela já vem pronta: toque em Mandar, escolha o contato no WhatsApp e mude o que quiser.</P>
        <P>O resto da tela conta a história até aqui: quando ele entrou, com quem a Wise falou, o que já foi entregue e qual é o próximo passo.</P>
        <P>Quando a empresa aceita o acordo da consultoria, o diagnóstico e o plano dela também abrem para você.</P>
      </Texto>
    </>
  );
}

// O plano do cliente: uma folha que os dois leem, com a caneta só do lado da Wise
function PlanoDoCliente() {
  const linha = "h-2.5 rounded-full bg-foreground/15";
  return (
    <Lado colunas="md:grid-cols-[1fr_0.9fr]" cena={
      <Palco tom="papel" className="px-8 pb-10 pt-14">
        <div className="mx-auto max-w-[15rem] -rotate-2 rounded-[14px] bg-card p-5 shadow-lg ring-1 ring-border">
          <p className="text-sm font-semibold">O plano</p>
          {["Mês 1", "Mês 2", "Mês 3"].map((m, i) => (
            <div key={m} className="mt-4"><p className="text-xs text-muted-foreground">{m}</p><span aria-hidden style={depois(150 + i * 140)} className={cn(DO_LADO, linha, "mt-1.5 block", ["w-full", "w-4/5", "w-3/5"][i])} /><span aria-hidden className={cn(linha, "mt-1.5 block w-2/3")} /></div>
          ))}
        </div>
        <ul className="mx-auto mt-6 flex max-w-[17rem] justify-between text-center text-xs font-medium">{["A empresa lê", "Você lê", "A Wise escreve"].map((x, i) => <li key={x} className={cn("rounded-full px-2.5 py-1.5", i === 2 ? cn(FUNDO, "text-puro") : "bg-card ring-1 ring-border")}>{x}</li>)}</ul>
      </Palco>
    }>
      <T>A mesma folha, três leitores</T>
      <P>Este é o plano que a empresa segue. Ele sai da reunião de diagnóstico, dura 6 meses e tem as tarefas nos 3 primeiros.</P>
      <P>Você lê tudo e não muda nada. Viu algo que não bate com a realidade do cliente? <F>Conte ao seu gerente de parcerias.</F></P>
      <P>O que está aqui é da empresa. Trate como conversa reservada.</P>
    </Lado>
  );
}

// Comissões do parceiro: três potes
function Comissoes() {
  const potes = [["A caminho", "O cliente fechou. Falta o pagamento dele compensar.", "28%"], ["Liberado", "É a sua vez: mande a nota fiscal, ou a fatura se a empresa for de fora do Brasil.", "62%"], ["Já recebido", "Caiu na conta da sua empresa.", "88%"]] as const;
  return (
    <>
      <Texto className="pb-2 pr-16"><T>O dinheiro passa por três potes</T></Texto>
      <ol className="grid gap-6 px-6 pb-8 pt-4 sm:grid-cols-3 sm:gap-5 sm:px-8">
        {potes.map(([t, d, h], i) => (
          <li key={t} className="grid grid-cols-[5rem_1fr] items-center gap-4 sm:block">
            <span aria-hidden className={cn("relative block h-24 overflow-hidden rounded-b-[22px] rounded-t-[6px] border-2 border-t-0 sm:h-36", i === 1 ? "border-menta-500" : "border-foreground/30")}><span style={{ height: h, ...depois(i * 160) }} className={cn(ENTRA, "absolute inset-x-0 bottom-0", ["bg-foreground/15", "bg-primary", FUNDO][i])} />{i === 1 && <Receipt className="absolute bottom-3 left-1/2 size-6 -translate-x-1/2 text-primary-foreground" />}{i === 2 && <Check className="absolute bottom-3 left-1/2 size-6 -translate-x-1/2 text-puro" />}</span>
            <span><span className="block font-semibold sm:mt-3">{t}</span><span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{d}</span></span>
          </li>
        ))}
      </ol>
      <p className="border-t border-border px-6 py-5 text-[0.9375rem] leading-relaxed text-muted-foreground sm:px-8">Só o pote do meio depende de você. Quanto antes a nota chegar, antes o Financeiro paga.</p>
    </>
  );
}

// Nível e regras: a escada, com os requisitos nos degraus
function Regras() {
  const degraus: [string, string, string][] = [["Aspirante", "Aceite os termos", "Já pode passar contatos e está na Comunidade."], ["Select", "Passe na prova", "Libera o link e a sua página."], ["Premium", "Um cliente indicado faz a primeira reunião", "A Wise passa a indicar a sua empresa."], ["Elite", "5 contratos fechados e 50 empresas na carteira", "Dá direito ao Base Ativa."]];
  return (
    <>
      <Texto className="pb-4 pr-16"><T>Ninguém pede para subir. A empresa sobe</T><P>Assim que o requisito se completa, o nível muda sozinho. O que cada degrau pede e o que ele dá:</P></Texto>
      <ol className="flex flex-col-reverse gap-1.5 px-5 pb-7 sm:grid sm:grid-cols-4 sm:items-end sm:gap-0 sm:px-0 sm:pb-0">
        {degraus.map(([n, pede, da], i) => (
          <li key={n} style={depois(i * 110)} className={cn(ENTRA, "rounded-[14px] p-4 sm:rounded-none sm:p-5", ["bg-muted sm:min-h-[12rem]", "bg-menta-500/20 sm:min-h-[15rem]", "bg-primary text-primary-foreground sm:min-h-[18rem]", cn(FUNDO, "text-puro sm:min-h-[21rem]")][i])}>
            <span className="font-display text-xl font-bold tracking-[-0.02em]">{n}</span><span className="mt-2 block text-sm font-semibold leading-snug">{pede}</span><span className="mt-2 block text-sm leading-snug">{da}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

// O que a Wise faz: a lista de sinais
function WiseMakers() {
  const sinais = ["Tem dois ou mais vendedores", "Fatura a partir de R$ 300 mil por mês", "Vende produto, e não só serviço", "Sente que a área comercial depende de improviso"];
  return (
    <>
      <Palco tom="menta" className="px-6 pb-8 pt-14 sm:px-10">
        <p className="text-sm font-medium">A empresa que você tem em mente</p>
        <ul className="mt-4 space-y-2.5">
          {sinais.map((s, i) => <li key={s} className="flex items-center gap-3.5 text-lg font-semibold leading-snug tracking-[-0.014em]"><span aria-hidden style={depois(i * 140)} className={cn(ENTRA, "grid size-7 shrink-0 place-items-center rounded-[8px] text-puro", FUNDO)}><Check className="size-4" strokeWidth={3} /></span>{s}</li>)}
        </ul>
      </Palco>
      <Texto>
        <T>Marcou os quatro? Vale uma conversa</T>
        <P>A Wise Makers organiza a área comercial de empresas que precisam vender mais, com método, rotina e gente treinada. Esta página resume isso para você contar com as suas palavras.</P>
        <P><F>Não combina:</F> varejo de preço baixo e giro alto. Dizer isso ao seu contato também ajuda, e poupa o tempo dos dois.</P>
      </Texto>
    </>
  );
}

// Minha conta: o crachá
function Conta({ publico }: { publico: string }) {
  return (
    <Lado colunas="md:grid-cols-[0.8fr_1fr]" cena={
      <Palco tom="claro" rotulo="Um crachá com foto e nome, metade claro e metade escuro" className="grid min-h-[17rem] place-items-center p-6 pt-0">
        <div className="flex flex-col items-center"><span className="h-10 w-5 bg-menta-500/60" /><div className="relative w-44 overflow-hidden rounded-[18px] bg-puro shadow-[var(--sombra-flutuante)]">
          <span className={cn("absolute inset-y-0 right-0 w-1/2", FUNDO)} />
          <div className="relative flex flex-col items-center px-4 pb-4 pt-6"><span className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground"><UserRound className="size-8" /></span><span className="mt-4 h-2.5 w-24 rounded-full bg-chart-1" /><span className="mt-2 h-2 w-16 rounded-full bg-chart-1/50" /><span className="mt-6 flex w-full justify-around"><Sun className="size-5 text-[rgb(var(--faixa-fundo))]" /><Moon className="size-5 text-puro" /></span></div>
        </div></div>
      </Palco>
    }>
      <T>Esta conta é sua, não da empresa</T>
      <P>{publico === "empresa" ? "O nome e a foto aparecem para a Wise e para o seu time, ao lado de cada tarefa que você cuida. Quem divide tarefas com você deve ter a própria conta." : "O nome e a foto aparecem para a Wise e para quem trabalha com você, ao lado de cada cliente que você indicou."}</P>
      <P><F>Confira o e-mail e o telefone hoje.</F> No dia em que esquecer a senha, é por eles que você volta a entrar.</P>
      <P>Prefere a tela escura à noite? A aparência também muda aqui.</P>
    </Lado>
  );
}

// Avisos: a pilha da tela bloqueada
function Avisos() {
  return (
    <div className={cn(FUNDO, "text-puro")}>
      <div className="px-6 pt-14 sm:px-12">
        <ul className="mx-auto max-w-sm space-y-2">
          {([[MapPin, "Um cliente avançou"], [FileText, "Uma proposta chegou"], [MessageCircle, "Falta uma resposta sua"]] as const).map(([I, t], i) => (
            <li key={t} style={depois(i * 130)} className={cn(ENTRA, "flex items-center gap-3 rounded-[18px] p-3 text-[0.9375rem] font-medium", i === 2 ? "bg-puro text-[rgb(var(--faixa-fundo))]" : "bg-puro/15")}><span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-[10px]", CHEIO)}><I className="size-[1.125rem]" /></span>{t}</li>
          ))}
        </ul>
      </div>
      <Texto><T>O que mudou enquanto você estava fora</T><p className="mt-3 text-[0.9375rem] leading-relaxed text-puro/85">Toque em um aviso e você cai no lugar certo. O número no sino, no alto da tela, conta só os novos.</p><p className="mt-3 text-[0.9375rem] leading-relaxed text-puro/85">Está com pressa? Procure os que pedem uma resposta sua. Os outros podem esperar.</p></Texto>
    </div>
  );
}

// Comunicados: o mural
function Comunicados() {
  return (
    <>
      <Palco tom="papel" className="border-b border-border px-5 pb-10 pt-16 sm:px-10">
        <div className="grid grid-cols-3 gap-3 sm:gap-6">
          {([["Mudança no programa", "-rotate-2 bg-menta-500/30"], ["Convite", "rotate-1 bg-card"], ["Material novo", "-rotate-1 bg-chart-2/25"]] as const).map(([t, c], i) => (
            <div key={t} style={depois(i * 110)} className={ENTRA}><div className={cn("relative min-h-[7.5rem] rounded-[4px] p-3 pt-6 text-sm font-semibold leading-snug shadow-[var(--sombra-cartao)] ring-1 ring-border sm:p-4 sm:pt-7", c)}><Pin aria-hidden className="absolute -top-2 left-1/2 size-5 -translate-x-1/2 fill-current" />{t}</div></div>
          ))}
        </div>
      </Palco>
      <Texto>
        <T>O mural da Wise para os parceiros</T>
        <P>Os Avisos falam da sua empresa. Aqui é diferente: o recado é o mesmo para muita gente.</P>
        <p className="mt-5 flex items-center gap-3 text-[0.9375rem]"><span className={cn("inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-puro", FUNDO)}><Check className="size-4" aria-hidden />Li</span><span className="leading-snug text-muted-foreground">Alguns pedem que você confirme a leitura. Leia esses primeiro.</span></p>
      </Texto>
    </>
  );
}

export const INDICAR: Record<string, Explicacao> = {
  "tornar-se-parceiro": { largura: "g", Corpo: TornarSe }, termos: { largura: "m", Corpo: Termos }, formacao: { largura: "m", Corpo: Formacao }, indicar: { largura: "m", Corpo: Indicar }, clientes: { largura: "g", Corpo: Clientes },
  "um-cliente": { largura: "p", Corpo: UmCliente }, "plano-do-cliente": { largura: "m", Corpo: PlanoDoCliente }, comissoes: { largura: "m", Corpo: Comissoes }, regras: { largura: "g", Corpo: Regras }, "wise-makers": { largura: "p", Corpo: WiseMakers },
  conta: { largura: "g", Corpo: Conta }, avisos: { largura: "p", Corpo: Avisos }, comunicados: { largura: "p", Corpo: Comunicados },
};
