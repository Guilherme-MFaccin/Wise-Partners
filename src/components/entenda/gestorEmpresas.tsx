import { BadgeCheck, BellRing, Blocks, BookOpen, Building2, Calculator, Check, Copy, Eye, Image, ListChecks, Lock, MessageCircle, Quote, Search, TriangleAlert, UserRound, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";
import { CHEIO, depois, DO_LADO, ENTRA, F, Lado, P, Palco, Pessoa, Riscos, S, T, Texto, type Explicacao } from "./pecas";

// Vitrine: o filtro vai dentro do link
function Vitrine() {
  return (
    <>
      <Palco tom="menta" className="px-5 pb-9 pt-14 sm:px-9">
        <div className="mx-auto max-w-md space-y-3">
          <p className="flex min-h-12 items-center gap-2.5 rounded-full bg-card px-5 text-foreground shadow-[var(--sombra-flutuante)]"><Search className="size-5 text-muted-foreground" aria-hidden />organizar os leads</p>
          <p aria-hidden className="mx-auto h-6 w-px bg-primary-foreground/50" />
          <p style={depois(250)} className={cn(ENTRA, "flex min-h-12 items-center gap-2.5 rounded-[14px] bg-[rgb(var(--verde-wise))] px-4 text-sm text-puro")}><Copy className="size-4 shrink-0" aria-hidden /><span className="min-w-0 truncate">link da Comunidade <span className={cn("rounded px-1.5 py-0.5 font-semibold", CHEIO)}>organizar os leads</span></span></p>
        </div>
      </Palco>
      <Texto>
        <T>Mande a busca pronta, e não a loja inteira</T>
        <P>Procure pela dor do cliente, do jeito que ele fala. Quando a lista ficar boa, <F>copie o link</F>: ele abre para o cliente já com o mesmo filtro, só com quem resolve aquilo.</P>
        <P>A Vitrine é igual à que as empresas veem. Se o cliente quiser propostas, o passo seguinte é abrir um RFP.</P>
      </Texto>
    </>
  );
}

// Página de uma empresa, pela Wise: para quem o botão manda
function PaginaEmpresa() {
  const casos = [["Quem olha é parceiro", ["O gerente de parcerias dele"]], ["Quem olha é cliente da Wise", ["O consultor dele", "O gerente de parcerias"]]] as const;
  return (
    <Texto className="sm:p-10">
      <T className="pr-10">Quem se interessa cai no WhatsApp da Wise</T>
      <P>Esta é a página que parceiros e clientes veem. O botão nunca leva direto à empresa. Para quem leva depende de quem tocou:</P>
      <div className="mt-7 space-y-4">
        {casos.map(([quem, para]) => (
          <div key={quem} className="grid items-center gap-3 rounded-[18px] bg-muted p-4 sm:grid-cols-[1fr_4rem_1.2fr]">
            <p className="flex items-center gap-3 text-[0.9375rem] font-medium"><Pessoa className="size-9" />{quem}</p>
            <span aria-hidden className="mx-auto h-px w-full bg-foreground/30 max-sm:hidden" />
            <ul className="space-y-2">{para.map((x) => <li key={x} className="flex items-center gap-2.5 rounded-full bg-[rgb(var(--verde-wise))] py-1.5 pl-1.5 pr-4 text-sm font-medium text-puro"><span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-full", CHEIO)}><MessageCircle className="size-4" /></span>{x}</li>)}</ul>
          </div>
        ))}
      </div>
      <P>Por isso, uma conta sem gerente é uma porta sem maçaneta. Confira o responsável na <F>Lista</F>.</P>
    </Texto>
  );
}

// Lista: a linha que falta alguém
function Lista() {
  return (
    <>
      <Palco tom="claro" rotulo="Uma lista de empresas em que uma linha está sem responsável" className="px-4 pb-7 pt-14 sm:px-8">
        <div className="overflow-hidden rounded-[14px] bg-card ring-1 ring-border">
          {["75%", "55%", "68%", "48%"].map((w, i) => (
            <div key={w} className={cn("grid grid-cols-[2rem_1fr_7.5rem] items-center gap-3 border-b border-border px-4 py-3 last:border-0 sm:grid-cols-[2rem_1fr_6rem_9rem]", i === 2 && "bg-warning/10")}>
              <Building2 className="size-5 text-muted-foreground" /><Riscos w={[w]} cor="bg-foreground/30" />
              <span className="hidden h-5 w-16 rounded-full bg-foreground/10 sm:block" />
              {i === 2 ? <span className="flex items-center gap-1.5 text-xs font-semibold text-warning"><TriangleAlert className="size-4 shrink-0" />Sem responsável</span>
                : <span className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-menta-500/25"><UserRound className="size-3.5" /></span><Riscos w={["3.5rem"]} /></span>}
            </div>
          ))}
        </div>
      </Palco>
      <Texto>
        <T>Procure as linhas incompletas</T>
        <P>São as mesmas empresas da Vitrine, agora para trabalhar: tipo, nível, quem cuida e o que falta em cada uma. O cliente que um parceiro indicou também está aqui, como <F>Na consultoria</F>.</P>
        <P>Comece por quem está <F>sem responsável</F>. É para o WhatsApp dele que vão os botões do portal daquela empresa. Sem ele, ninguém recebe o chamado.</P>
      </Texto>
    </>
  );
}

// Ficha: a pasta da empresa, lida antes e escrita depois
function Ficha() {
  const abas = ["Resumo", "Conversas", "Termos", "Parceria"];
  return (
    <>
      <Palco tom="brisa" rotulo="Uma pasta com as divisórias Resumo, Conversas, Termos e Parceria" className="px-5 pt-14 sm:px-10">
        <div className="relative h-44">
          {abas.map((a, i) => (
            <div key={a} style={{ top: i * 26, ...depois(i * 90) }} className={cn(ENTRA, "absolute inset-x-0 h-44")}>
              <span style={{ marginLeft: `${i * 23}%` }} className={cn("block w-fit rounded-t-[10px] px-3 py-1 text-xs font-semibold sm:px-4", i === 3 ? "bg-[rgb(var(--verde-wise))] text-puro" : "bg-card ring-1 ring-border")}>{a}</span>
              <span className={cn("block h-full rounded-[12px]", i === 3 ? "bg-[rgb(var(--verde-wise))]" : "bg-card ring-1 ring-border")} />
            </div>
          ))}
        </div>
      </Palco>
      <Texto>
        <T>A memória da parceria mora aqui</T>
        <P>Outra pessoa pode assumir esta empresa amanhã. O que não estiver na ficha, ela não vai saber.</P>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="border-t-2 border-foreground pt-3"><S>Antes de falar com a empresa</S><p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">Leia o último contato e o que ficou combinado. Leva um minuto.</p></div>
          <div className="border-t-2 border-menta-500 pt-3"><S>Logo depois de falar</S><p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">Registre o que aconteceu, o próximo passo e uma data.</p></div>
        </div>
        <P className="border-t border-border pt-4">A empresa quer aparecer na Comunidade? A resposta é dela. Se vier por conversa, registre em <F>Parceria</F>, com o nome de quem respondeu.</P>
      </Texto>
    </>
  );
}

// Membros: a página com buracos
function Membros() {
  const vaga = "grid place-items-center rounded-[10px] border-2 border-dashed border-foreground/40 text-xs font-medium text-muted-foreground";
  return (
    <Lado colunas="md:grid-cols-[1fr_1.05fr]" cena={
      <Palco tom="papel" className="grid place-items-center border-border px-6 pb-8 pt-12 max-md:border-b md:border-r">
        <div className="w-full max-w-[15rem] space-y-3 rounded-[18px] bg-card p-3 shadow-[var(--sombra-flutuante)] ring-1 ring-border">
          <div className={cn(vaga, "h-20")}><span className="flex items-center gap-1.5"><Image className="size-4" aria-hidden />falta o banner</span></div>
          <div className="flex items-center gap-3"><span className={cn(vaga, "size-12 text-[0]")}><Building2 className="size-5" aria-hidden /></span><Riscos w={["6rem", "4rem"]} cor="bg-foreground/35" /></div>
          <Riscos w={["100%", "94%", "60%"]} />
          <div className={cn(vaga, "h-14")}><span className="flex items-center gap-1.5"><Quote className="size-4" aria-hidden />falta uma prova</span></div>
        </div>
      </Palco>
    }>
      <T>Todo buraco na página é um motivo para ligar</T>
      <P>A lista mostra quem aparece na Comunidade e o que cada empresa já preencheu.</P>
      <P>Quem visita uma página pela metade vai embora sem perguntar nada. Ajude a empresa a completar, nesta ordem: <F>logo e banner</F>, depois <F>o que ela resolve</F>, depois <F>um caso real</F>.</P>
    </Lado>
  );
}

// Clientes do grupo: o mesmo cliente, com um crachá novo
function ClientesGrupo() {
  return (
    <>
      <div className="grid grid-cols-2">
        <div className="flex h-44 flex-col items-center justify-end gap-3 bg-muted pb-6"><Pessoa icone={Building2} className="size-14" /><span className="text-sm font-medium">Comprou da Wise</span></div>
        <div className="flex h-44 flex-col items-center justify-end gap-3 bg-[rgb(var(--faixa-fundo))] pb-6 text-puro">
          <span className="relative"><Pessoa icone={Building2} className="size-14" /><span style={depois(220)} className={cn(ENTRA, "absolute -bottom-1.5 -right-2.5 grid size-7 place-items-center rounded-full ring-2 ring-[rgb(var(--faixa-fundo))]", CHEIO)}><BadgeCheck className="size-4" aria-hidden /></span></span>
          <span className="text-sm font-medium">Pode indicar</span>
        </div>
      </div>
      <Texto>
        <T>Quem já compra é quem melhor indica</T>
        <P>Todo cliente da Wise entra no portal como parceiro, no nível <F>Aspirante</F>, com o selo Cliente da Wise. Ninguém precisa se cadastrar de novo.</P>
        <P>Aceitando os termos, já pode passar um contato. Passando na prova, vira <F>Select</F> e recebe o link da própria página.</P>
        <P>Use a lista para achar quem ainda não entrou e fazer o convite.</P>
      </Texto>
    </>
  );
}

// Comunicados da Wise: uma transmissão
function Comunicados() {
  return (
    <div className="bg-[rgb(var(--faixa-fundo))] text-puro">
      <div role="img" aria-label="Um recado sai da Wise e chega a várias pessoas; algumas já leram" className="relative h-52 overflow-hidden">
        {[90, 170, 250, 330].map((d, i) => <span key={d} style={{ width: d * 2, height: d * 2, ...depois(i * 130) }} className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full border border-puro/20 motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-backwards motion-safe:duration-700" />)}
        <span className={cn("absolute bottom-4 left-1/2 grid size-14 -translate-x-1/2 place-items-center rounded-full", CHEIO)}><BellRing className="size-6" /></span>
        {[["18%", "46%", 1], ["31%", "14%", 0], ["49%", "4%", 1], ["67%", "16%", 1], ["80%", "50%", 0]].map(([l, t, lido]) => (
          <span key={String(l)} style={{ left: l as string, top: t as string }} className="absolute grid size-10 -translate-x-1/2 place-items-center rounded-full bg-puro/15 ring-1 ring-puro/25"><UserRound className="size-5" />
            {lido === 1 && <span className={cn("absolute -bottom-1 -right-1 grid size-[1.125rem] place-items-center rounded-full", CHEIO)}><Check className="size-3" strokeWidth={3} /></span>}</span>
        ))}
      </div>
      <Texto>
        <T>Escreva uma vez, saiba quem leu</T>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-puro/85">O recado chega no sino do portal de cada parceiro. Dá para mandar a todos ou só a um nível, um tipo ou uma categoria.</p>
        <p className="mt-5 border-l-2 border-[rgb(var(--faixa-brilho))] pl-4 text-[0.9375rem] leading-relaxed">Peça confirmação de leitura só quando a pessoa precisar mesmo saber, como numa mudança de regra. Pedir sempre é o mesmo que não pedir.</p>
      </Texto>
    </div>
  );
}

// Aulas, pela Wise: uma aula, dois lugares
function Aulas() {
  return (
    <>
      <Texto className="pb-0 pr-16"><T>A mesma aula chega à empresa por dois caminhos</T></Texto>
      <svg viewBox="0 0 400 120" role="img" aria-label="Uma aula se divide em dois caminhos" className="mt-4 w-full text-foreground/30">
        <path d="M200 58 C200 100 100 70 100 120 M200 58 C200 100 300 70 300 120" fill="none" stroke="currentColor" strokeWidth="2" />
        <rect x="158" y="10" width="84" height="50" rx="12" className="fill-[rgb(var(--verde-wise))]" /><path d="M193 24 L213 35 L193 46 Z" className="fill-puro" />
      </svg>
      <div className="grid grid-cols-2 gap-3 px-5 pb-7 sm:gap-5 sm:px-8">
        <div className="rounded-[18px] bg-muted p-4"><BookOpen className="size-6" aria-hidden /><S className="mt-3">Na aba Aulas</S><p className="mt-1 text-sm leading-relaxed text-muted-foreground">A empresa procura e vê quando quiser. É aberta a todas.</p></div>
        <div className="rounded-[18px] bg-menta-500/15 p-4"><ListChecks className="size-6" aria-hidden /><S className="mt-3">Dentro da tarefa</S><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Entra sozinha no plano, quando combina com o assunto.</p></div>
        <P className="col-span-2 mt-2">Veja as aulas antes de recomendar. Dizer qual delas, e por quê, funciona melhor do que mandar o link da biblioteca.</P>
      </div>
    </>
  );
}

// Ferramentas, pela Wise: a mesa da reunião vista de cima
function Ferramentas() {
  return (
    <Lado direita cena={
      <Palco tom="noite" rotulo="Uma mesa de reunião vista de cima, com a calculadora entre a Wise e o cliente" className="grid min-h-[17rem] place-items-center p-6">
        <div className="flex flex-col items-center gap-3">
          <span className="flex items-center gap-2 text-sm font-medium"><Pessoa className="size-10" />Cliente</span>
          <div className="grid h-32 w-52 place-items-center rounded-[28px] bg-puro/12 ring-1 ring-puro/25"><span className={cn("grid size-16 -rotate-6 place-items-center rounded-[16px]", CHEIO)}><Calculator className="size-8" strokeWidth={1.6} /></span></div>
          <span className="flex items-center gap-2 text-sm font-medium"><Pessoa className="size-10" />Você</span>
        </div>
      </Palco>
    }>
      <T>Faça a conta com o cliente, não para ele</T>
      <P>Número que chega pronto vira discussão. Número que a pessoa ajudou a montar vira decisão.</P>
      <P>Abra a ferramenta na reunião, pergunte cada campo em voz alta e leiam o resultado juntos. São as mesmas que a empresa tem no portal dela, então ela pode refazer depois.</P>
    </Lado>
  );
}

// Conteúdos: publicar é um interruptor
function Conteudos() {
  return (
    <Texto className="pt-12 sm:p-10">
      <div role="img" aria-label="Um interruptor entre rascunho e publicado" className="flex items-center justify-center gap-4">
        <span className="text-sm font-medium text-muted-foreground">Rascunho</span>
        <span className="relative h-16 w-32 rounded-full bg-primary"><span style={depois(200)} className={cn(DO_LADO, "absolute right-1.5 top-1.5 grid size-[3.25rem] place-items-center rounded-full bg-puro text-[rgb(var(--verde-wise))] shadow-[var(--sombra-flutuante)]")}><Eye className="size-6" /></span></span>
        <span className="text-sm font-semibold">No ar</span>
      </div>
      <T className="mt-9 text-center">Publicou, todo mundo vê</T>
      <P className="mx-auto text-center">Não há uma segunda aprovação. O que você publica aparece na hora para todas as empresas, na aba Aulas e dentro das tarefas.</P>
      <ul className="mt-7 space-y-3 border-t border-border pt-5 text-[0.9375rem] leading-relaxed">
        <li><F>Antes de publicar,</F> <span className="text-muted-foreground">leia como se fosse o dono de uma loja, sem termos da casa.</span></li>
        <li><F>De tempos em tempos,</F> <span className="text-muted-foreground">tire do ar o que envelheceu. Um modelo desatualizado atrapalha mais do que a falta dele.</span></li>
      </ul>
    </Texto>
  );
}

// Roteiro e prompts: vale só daqui para a frente
function Roteiro() {
  return (
    <>
      <Palco tom="claro" className="px-6 pb-7 pt-14 sm:px-10">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center text-center">
          <div><div aria-hidden className="mx-auto w-20 space-y-1.5 opacity-60">{[0, 1, 2].map((i) => <span key={i} className="flex h-9 items-center justify-center rounded-[8px] bg-card ring-1 ring-border"><Lock className="size-4" /></span>)}</div><p className="mt-3 text-sm font-medium">Planos já publicados</p><p className="text-sm text-muted-foreground">ficam como estão</p></div>
          <div className="flex h-full flex-col items-center"><span aria-hidden className="w-0.5 flex-1 bg-menta-500" /><span className="my-2 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Você muda aqui</span><span aria-hidden className="w-0.5 flex-1 bg-menta-500" /></div>
          <div><div aria-hidden className="mx-auto w-20 space-y-1.5">{[0, 1, 2].map((i) => <span key={i} style={depois(i * 110)} className={cn(DO_LADO, "flex h-9 items-center rounded-[8px] bg-[rgb(var(--verde-wise))] px-3")}><Riscos w={["2.5rem"]} cor="bg-puro/70" /></span>)}</div><p className="mt-3 text-sm font-medium">Próximos planos</p><p className="text-sm text-muted-foreground">usam o texto novo</p></div>
        </div>
      </Palco>
      <Texto>
        <T>A receita do diagnóstico e do plano</T>
        <dl className="mt-5 space-y-4">
          <div><dt className="font-semibold">Roteiro</dt><dd className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted-foreground">O que perguntar à empresa na reunião de diagnóstico.</dd></div>
          <div><dt className="font-semibold">Prompts</dt><dd className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted-foreground">As instruções que vão no texto copiado para o Claude. Dizem como as respostas viram o plano. O consultor cola o resultado no portal, revisa e publica.</dd></div>
        </dl>
      </Texto>
    </>
  );
}

// Minuta: versões empilhadas
function Minuta() {
  return (
    <Lado colunas="md:grid-cols-[0.9fr_1fr]" cena={
      <Palco tom="brisa" rotulo="Folhas do contrato empilhadas, com a versão atual por cima" className="grid min-h-[17rem] place-items-center p-6">
        <div className="relative h-52 w-40">
          <div className="absolute inset-0 -translate-x-4 translate-y-3 -rotate-6 rounded-[8px] bg-card opacity-60 ring-1 ring-border" /><div className="absolute inset-0 -translate-x-2 translate-y-1.5 -rotate-3 rounded-[8px] bg-card opacity-80 ring-1 ring-border" />
          <div className="absolute inset-0 rounded-[8px] bg-card p-4 shadow-[var(--sombra-flutuante)] ring-1 ring-border"><Riscos w={["60%"]} cor="bg-foreground/60" /><Riscos w={["100%", "94%", "98%", "70%"]} className="mt-4" /><Riscos w={["100%", "88%", "52%"]} className="mt-4" />
            <span className="absolute -bottom-2 -right-3 rotate-[-4deg] rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">em vigor</span></div>
        </div>
      </Palco>
    }>
      <T>Um texto só, igual para todos</T>
      <P>É o que a empresa lê antes de aceitar. O aceite é feito no próprio portal e aparece na ficha dela.</P>
      <P>Precisa mudar uma linha? <F>Nasce uma versão nova</F>, que vale para os próximos aceites. Quem já aceitou continua com o texto que leu.</P>
    </Lado>
  );
}

// Usuários: a lente do Ver como
function Usuarios() {
  return (
    <>
      <Palco tom="noite" rotulo="O seu portal ao fundo e, por cima, o portal como outra pessoa o vê" className="h-60 sm:h-64">
        <div className="absolute left-[8%] top-8 h-52 w-[58%] rounded-[14px] bg-puro/10 p-4 ring-1 ring-puro/20"><Riscos w={["30%"]} cor="bg-puro/50" /><div className="mt-4 grid grid-cols-3 gap-2">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="h-12 rounded-[8px] bg-puro/12" />)}</div></div>
        <div style={depois(180)} className={cn(ENTRA, "absolute bottom-6 right-[8%] w-[56%] rounded-[14px] bg-card p-4 text-foreground shadow-[var(--sombra-flutuante)]")}>
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold", CHEIO)}><Eye className="size-4" />Ver como</span>
          <div className="mt-3 flex items-center gap-3"><Pessoa className="size-10" /><Riscos w={["6rem", "4rem"]} cor="bg-foreground/35" /></div><span className="mt-3 block h-9 rounded-[8px] bg-menta-500/20" />
        </div>
      </Palco>
      <Texto>
        <T>Na dúvida, entre como a pessoa e olhe</T>
        <P>O <F>Ver como</F> abre o portal exatamente do jeito que aquela pessoa vê, em outra aba. Resolve a maior parte dos "não aparece para mim".</P>
        <p className="mt-5 flex gap-3 rounded-[14px] bg-warning/10 p-4 text-[0.9375rem] leading-relaxed"><TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden /><span>O que você fizer ali vale como se fosse ela, e cada uso fica no histórico. Olhe à vontade, mas mexa com cuidado.</span></p>
        <S className="mt-7">Alguém saiu da empresa?</S>
        <P className="mt-1">Desative a conta e crie outra para quem entrou. Passar a senha adiante apaga a história de quem fez o quê.</P>
      </Texto>
    </>
  );
}

// Bastidores: peças de montar
function Bastidores() {
  return (
    <Texto className="pt-14 sm:p-10">
      <div aria-hidden className="mb-8 grid grid-cols-6 gap-2">{["col-span-2 bg-primary", "col-span-3 bg-[rgb(var(--verde-wise))]", "bg-muted", "bg-chart-2/40", "col-span-2 bg-muted", "col-span-3 bg-menta-500/25"].map((c) => <span key={c} className={cn("h-12 rounded-[12px]", c)} />)}</div>
      <T>Para quem constrói o portal</T>
      <ul className="mt-5 space-y-4 text-[0.9375rem] leading-relaxed">
        <li className="flex gap-3"><Blocks className="mt-0.5 size-5 shrink-0" aria-hidden /><span><F>Vitrine:</F> <span className="text-muted-foreground">cada peça de tela, com um exemplo que funciona. Procure aqui antes de criar outra.</span></span></li>
        <li className="flex gap-3"><Workflow className="mt-0.5 size-5 shrink-0" aria-hidden /><span><F>Modelo e processos:</F> <span className="text-muted-foreground">o caminho que cada empresa percorre no programa, do cadastro à comissão.</span></span></li>
      </ul>
    </Texto>
  );
}

export const EMPRESAS: Record<string, Explicacao> = {
  "wise-vitrine": { largura: "m", Corpo: Vitrine }, "wise-pagina-empresa": { largura: "m", Corpo: PaginaEmpresa }, "wise-lista": { largura: "m", Corpo: Lista },
  "wise-ficha": { largura: "m", Corpo: Ficha }, "wise-membros": { largura: "g", Corpo: Membros }, "wise-clientes-grupo": { largura: "p", Corpo: ClientesGrupo },
  "wise-comunicados": { largura: "m", Corpo: Comunicados }, "wise-aulas": { largura: "m", Corpo: Aulas }, "wise-ferramentas": { largura: "g", Corpo: Ferramentas },
  "wise-conteudos": { largura: "p", Corpo: Conteudos }, "wise-roteiro": { largura: "m", Corpo: Roteiro }, "wise-minuta": { largura: "g", Corpo: Minuta },
  "wise-usuarios": { largura: "m", Corpo: Usuarios }, "wise-bastidores": { largura: "p", Corpo: Bastidores },
};
