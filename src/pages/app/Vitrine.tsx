import { Gantt, LegendaGantt } from "@/components/kit/Gantt";
import { useState } from "react";
import { AlertTriangle, BookOpen, FileText, Map, MessageCircle, Send, Stethoscope, UserPlus } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { LinkCopiavel } from "@/components/kit/LinkCopiavel";
import { BotaoEsconderValores, Dinheiro } from "@/components/kit/Dinheiro";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Escolha } from "@/components/kit/Escolha";
import { Dialog, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Folha } from "@/components/kit/Folha";
import { CartaoMais, CartaoServico } from "@/components/kit/CartaoServico";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { LinhaDoTempo } from "@/components/kit/LinhaDoTempo";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { LembreteWhatsApp } from "@/components/kit/LembreteWhatsApp";
import { TextoNoLugar, TrocarImagem } from "@/components/kit/NoLugar";
import { Anel } from "@/components/kit/Anel";
import { BarraDeEtapas } from "@/components/kit/BarraDeEtapas";
import { Barra, CampoTexto, Secao, SinalDoCliente } from "@/components/carteira/pecas";
import { Banner, QuadroMenu } from "@/components/kit/Quadro";
import { EntendaTela } from "@/components/kit/EntendaTela";
import { TODAS_AS_TELAS } from "@/lib/telas";
import { Partes } from "@/components/kit/Partes";
import { Kanban, CartaoKanban, AjudaDaColuna } from "@/components/kit/Kanban";
import { AjudaDaEtapa, Sequencia } from "@/components/kit/EtapaDoGuia";
import { etapaDoGuia } from "@/lib/guia";
import { QuadroMovel, CartaoMovel } from "@/components/kit/QuadroMovel";
import { TextoPronto } from "@/components/kit/TextoPronto";
import { TextoParaCopiar } from "@/components/kit/TextoParaCopiar";
import { Aviso } from "@/components/kit/Aviso";
import { BotaoI } from "@/components/kit/BotaoI";
import { SeloVenda } from "@/components/kit/SeloVenda";
import { VagasConsultoria } from "@/components/kit/VagasConsultoria";
import { Midia } from "@/components/kit/Midia";
import { LinhaDeEtapas } from "@/components/kit/LinhaDeEtapas";
import { FIGURAS, FiguraDaPergunta } from "@/components/curso/FigurasProva";
import { SuperficieMarca } from "@/components/catalogo/SuperficieMarca";

// Vitrine do kit: cada componente de src/components/kit com um exemplo. Procure aqui antes de criar outro.
export default function Vitrine() {
  const [v, setV] = useState("a");
  const [texto, setTexto] = useState("Toque aqui para trocar este texto");
  return (
    <div className="mx-auto max-w-2xl space-y-10">
      <Cabecalho titulo="Vitrine de componentes" descricao="Que peças já existem para montar uma tela nova?" />
      <Exemplo nome="LinkCopiavel"><LinkCopiavel link="https://partners.wisemakers.com.br/c/EXEMPLO" /></Exemplo>
      <Exemplo nome="Dinheiro e BotaoEsconderValores"><p className="flex items-center gap-2 text-2xl font-semibold"><Dinheiro valor={1234.56} /><BotaoEsconderValores /></p></Exemplo>
      <Exemplo nome="GrupoLinhas e Linha"><GrupoLinhas titulo="Grupo">
        <Linha icone={FileText} titulo="Linha que abre outra tela" detalhe="Com um detalhe embaixo" to="#" />
        <Linha titulo="Linha só de leitura" direita="hoje" />
      </GrupoLinhas></Exemplo>
      <Exemplo nome="LinhaDoTempo"><div className="rounded-[18px] border border-border bg-card p-5"><LinhaDoTempo rotulo="Exemplo" passos={[
        { chave: "1", titulo: "Já aconteceu", quando: "12 dez", estado: "feito" }, { chave: "2", titulo: "Acontece agora", detalhe: "O que está sendo feito.", estado: "atual" }, { chave: "3", titulo: "Vem depois", estado: "depois" },
      ]} /></div></Exemplo>
      <Exemplo nome="Escolha"><Escolha rotulo="Exemplo" valor={v} aoMudar={setV} opcoes={[{ valor: "a", titulo: "Primeira opção", detalhe: "Com detalhe" }, { valor: "b", titulo: "Segunda opção" }]} /></Exemplo>
      <Exemplo nome="Dobras e Dobra"><Dobras><Dobra titulo="Uma pergunta">A resposta só aparece para quem abre.</Dobra><Dobra titulo="Outra pergunta">Outra resposta.</Dobra></Dobras></Exemplo>
      <Exemplo nome="Folha"><Dialog><DialogTrigger asChild><Button variant="outline">Abrir a folha</Button></DialogTrigger><Folha><DialogTitle>Folha</DialogTitle><DialogDescription>No celular sobe de baixo; no computador abre no centro.</DialogDescription></Folha></Dialog></Exemplo>
      <Exemplo nome="QuadroMenu"><div className="space-y-3"><QuadroMenu to="#" rotulo="Item do menu" icone={Send} imagem="indicar" ativo /><QuadroMenu to="#" rotulo="Item passageiro" icone={FileText} imagem="curso" passageira /></div></Exemplo>
      <Exemplo nome="BarraDeEtapas"><BarraDeEtapas rotulo="Etapas" atual="b" etapas={[{ id: "a", titulo: "Pedido feito", marco: "Pedido", frase: "" }, { id: "b", titulo: "Em separação", marco: "Separação", frase: "O pedido está sendo separado" }, { id: "c", titulo: "Entregue", marco: "Entrega", frase: "" }]} /></Exemplo>
      <Exemplo nome="Anel"><Anel pct={64} rotulo="Exemplo de percentual" /></Exemplo>
      <Exemplo nome="Gantt"><ExemploGantt /></Exemplo>
      <Exemplo nome="Partes"><ExemploPartes /></Exemplo>
      <Exemplo nome="Banner"><Banner foto="/landing/evento.webp" titulo="Uma mensagem só, em destaque" texto="Uma frase que completa. É a primeira coisa de toda tela: o texto está em src/lib/telas.ts." acao={{ rotulo: "Uma ação", to: "#tela" }} /></Exemplo>
      <Exemplo nome="EntendaTela"><TodasAsExplicacoes /></Exemplo>
      <Exemplo nome="SeloVenda"><div className="flex flex-wrap gap-3"><SeloVenda estado="proposta" /><SeloVenda estado="fechou" /></div></Exemplo>
      <Exemplo nome="VagasConsultoria (e compacto)"><div className="space-y-3"><VagasConsultoria /><VagasConsultoria compacto /></div></Exemplo>
      <Exemplo nome="Aviso"><Aviso titulo="O que falta" botao="Fazer agora" para="#">Por que falta e o que acontece depois.</Aviso></Exemplo>
      <Exemplo nome="BotaoI"><p className="flex items-center gap-1 font-semibold">Um título <BotaoI sobre="Um título">Uma explicação curta, só para quem quer saber.</BotaoI></p></Exemplo>
      <Exemplo nome="AjudaDaEtapa (no i da coluna) e Sequencia"><p className="flex items-center gap-1 font-semibold">Já chamamos <BotaoI sobre="Já chamamos"><AjudaDaEtapa e={etapaDoGuia("novos-parceiros", "chamado")!} seguinte="Reunião marcada" para="/app/guia/novos-parceiros#chamado" /></BotaoI></p>
        <Sequencia toques={etapaDoGuia("novos-parceiros", "chamado")!.sequencia} /></Exemplo>
      <Exemplo nome="Kanban e CartaoKanban"><Kanban rotulo="Exemplo" colunas={[{ id: "a", titulo: "Primeira", itens: ["Empresa"], ajuda: "O que esta coluna espera." }, { id: "b", titulo: "Segunda", itens: [] }]} chave={(x) => x}
        cartao={(x) => <CartaoKanban to="#" nome={x} logo={null} frase="Uma frase curta" />} /></Exemplo>
      <Exemplo nome="Kanban com limite, AjudaDaColuna e CartaoKanban com acao"><Kanban rotulo="Exemplo com limite" limite={2} chave={(x) => x}
        colunas={[{ id: "a", titulo: "Muita gente", itens: ["Empresa Um", "Empresa Dois", "Empresa Três", "Empresa Quatro"], ajuda: <AjudaDaColuna linhas={[["O que é", "Quem acabou de chegar"], ["Para avançar", "Fazer o primeiro contato"]]} /> }, { id: "b", titulo: "Outra", itens: [] }]}
        cartao={(x) => <CartaoKanban nome={x} logo={null} frase="Uma frase curta" acao={<Button variant="outline" className="min-h-11 w-full">Atender</Button>} />} /></Exemplo>
      <Exemplo nome="QuadroMovel e CartaoMovel"><QuadroDeExemplo /></Exemplo>
      <Exemplo nome="TextoPronto"><TextoPronto titulo="Texto pronto" texto={"Um texto longo, pronto para colar em outro lugar.\n\nCom várias linhas."} falta={["o nome da empresa"]} /></Exemplo>
      <Exemplo nome="TextoParaCopiar"><TextoParaCopiar titulo="Mensagem para o parceiro" detalhe="Confirma o dia e diz o que preparar." texto="Olá, tudo certo para o nosso encontro?" /></Exemplo>
      <Exemplo nome="Midia (e EditarMidia na edição)"><div className="grid grid-cols-2 gap-4"><Midia titulo="Vídeo do YouTube" video="https://youtu.be/8YAQWHJV1cE" className="aspect-[16/10] rounded-[18px]" /><Midia titulo="Reel" video="https://www.instagram.com/reel/ABCDE12345/" className="aspect-[16/10] rounded-[18px]" /></div></Exemplo>
      <Exemplo nome="LinhaDeEtapas"><LinhaDeEtapas rotulo="Exemplo" passos={[{ chave: "1", titulo: "Convite", quando: "2 dez", estado: "feito" }, { chave: "2", titulo: "Conversa", estado: "atual" }, { chave: "3", titulo: "Proposta", estado: "depois" }]} /></Exemplo>
      <Exemplo nome="SuperficieMarca"><SuperficieMarca nome="Empresa" cores={{ cor_principal: "#2563EB" }} className="p-6"><p className="font-display text-3xl font-bold">Com a cor da empresa</p></SuperficieMarca></Exemplo>
      <Exemplo nome="TextoNoLugar e TrocarImagem"><div className="space-y-4"><TextoNoLugar editar valor={texto} aoSalvar={setTexto} max={80} rotulo="Texto de exemplo" /><TrocarImagem rotulo="Trocar a imagem" aoEscolher={async () => undefined} /></div></Exemplo>
      <Exemplo nome="LembreteWhatsApp"><LembreteWhatsApp nome="Cliente" titulo="Lembre o cliente de seguir com a Wise" texto="Olá, como está a avaliação da proposta?" /></Exemplo>
      <Exemplo nome="FiguraDaPergunta (prova do curso)"><FigurasDaProva /></Exemplo>
      <Exemplo nome="CartaoServico e CartaoMais"><div className="grid gap-4 sm:grid-cols-2">
        <CartaoServico to="/app/vitrine" nome="CRM" empresas={["Empresa Um", "Empresa Dois", "Empresa Três"].map((n) => ({ id: n, nome: n, logo: null }))} vazio="Ainda sem empresas." frase="Comparando as propostas" />
        <CartaoMais to="/app/vitrine" titulo="Contratar outro serviço" texto="Escolha uma empresa da Comunidade." />
      </div></Exemplo>
      <Exemplo nome="SinalDoCliente, Secao, Barra e CampoTexto (consultoria integral)"><Secao titulo="Uma seção" detalhe="Com uma linha que explica" acao={<Button variant="ghost" className="h-11">Ação</Button>}>
        <div className="space-y-4">
          <p className="flex flex-wrap gap-2">{(["parado", "atencao", "em_dia", "preparacao", "pausado", "encerrado"] as const).map((s) => <SinalDoCliente key={s} sinal={s} />)}</p>
          <Barra pct={40} rotulo="Exemplo de avanço" />
          <CampoTexto rotulo="Um campo" ajuda="Salva quando você sai dele" valor={texto} aoSalvar={setTexto} />
        </div></Secao></Exemplo>
      <Exemplo nome="EsqueletoTela"><EsqueletoTela blocos={["h-16", "h-24"]} /></Exemplo>
    </div>
  );
}

function ExemploGantt() {
  const [fim, setFim] = useState(["2027-01-04", "2027-01-15"]);
  return (
    <div className="space-y-3">
      <Gantt rotulo="Exemplo de cronograma" hoje="2027-01-12" escala="tudo" aoMudar={(id, a, b) => id === "b" && setFim([a, b])} grupos={[{ id: "1", titulo: "Mês 1", detalhe: "Exemplo", inicio: "2026-12-28", fim: "2027-01-27", itens: [
        { id: "a", titulo: "Tarefa feita", detalhe: "Quem faz", inicio: "2026-12-28", fim: "2027-01-03", estado: "feito", travada: true },
        { id: "b", titulo: "Tarefa que dá para mover", detalhe: "Quem faz", inicio: fim[0], fim: fim[1], estado: "fazendo", original: "2027-01-10", depende: ["a"] },
        { id: "c", titulo: "Tarefa atrasada", inicio: "2027-01-05", fim: "2027-01-10", estado: "atrasada", travada: true },
        { id: "d", titulo: "Tarefa que espera a outra", inicio: "2027-01-18", fim: "2027-01-25", estado: "a_fazer", depende: ["b"], travada: true },
      ] }]} />
      <LegendaGantt />
    </div>
  );
}

function ExemploPartes() {
  const [parte, setParte] = useState("plano");
  return (
    <Partes rotulo="Partes do plano" valor={parte} onChange={setParte} opcoes={[
      { id: "plano", rotulo: "O plano", texto: "O que fazer em cada mês", icone: Map },
      { id: "diagnostico", rotulo: "O diagnóstico", texto: "Por que as vendas travam hoje", icone: Stethoscope },
      { id: "riscos", rotulo: "Os riscos", texto: "O que pode atrapalhar o caminho", icone: AlertTriangle },
    ]} />
  );
}

function Exemplo({ nome, children }: { nome: string; children: React.ReactNode }) {
  return <section aria-label={nome}><h2 className="mb-3 text-sm text-muted-foreground">{nome}</h2>{children}</section>;
}

// As figuras da prova, com o botão que mostra como cada uma reflete uma alternativa marcada
const MARCADAS: Record<string, string> = {
  "o-que-faz": "Implanta o CRM", mcp: "Mercado, Conversão e Processo", "dois-ganhos": "A sua empresa ganha desconto nos projetos da Wise e prioridade na agenda dos consultores",
  "perfil-ideal": "Fábrica", "empresa-menor": "Não indicar: exemplo", "alem-do-tamanho": "Vende no varejo, com ticket baixo e giro alto, e quer abrir novas lojas",
  "uso-baixo": "Passar o contato para a Wise ligar sem avisar o cliente, porque", "conversa-servico": "Apresentar os preços dos projetos da Wise e perguntar", "onde-link": "No site da Wise Makers",
  "antes-do-link": "Preencher o formulário no lugar do cliente, com os dados", "depois-do-formulario": "Mandar a proposta comercial, porque", "caminho-180": "Você responde ao diagnóstico",
  "grupo-whatsapp": "Apresentar os projetos e os preços da Wise, para", protecao: "90 dias desde a primeira reunião", "comissao-pontual": "R$ 5.600", "comissao-continuo": "R$ 240 por mês, durante o primeiro ano",
  "select-premium": "Quando ele manda o link de indicação", elite: "5 contratos de clientes indicados e 50 empresas no perfil; o benefício é o Base Ativa",
};
function FigurasDaProva() {
  const [marcada, setMarcada] = useState(false);
  return (
    <div className="space-y-4">
      <Button variant="outline" aria-pressed={marcada} onClick={() => setMarcada(!marcada)}>Mostrar com uma alternativa marcada</Button>
      {Object.keys(FIGURAS).map((k) => <div key={k}><p className="mb-1.5 text-xs text-muted-foreground">{k}</p><FiguraDaPergunta chave={k} escolhida={marcada ? MARCADAS[k] : null} /></div>)}
    </div>
  );
}

function QuadroDeExemplo() {
  const [onde, setOnde] = useState<Record<string, string>>({ "Empresa Um": "a", "Empresa Dois": "a" });
  const nomes = Object.keys(onde);
  return (
    <QuadroMovel rotulo="Quadro que se arrasta" chave={(x) => x} nome={(x) => x} podeMover={() => true} aoMover={(x, coluna) => setOnde((o) => ({ ...o, [x]: coluna }))}
      colunas={[{ id: "a", titulo: "Antes", itens: nomes.filter((n) => onde[n] === "a") }, { id: "b", titulo: "Depois", itens: nomes.filter((n) => onde[n] === "b") }]}
      cartao={(x) => <CartaoMovel corpo={<p className="font-semibold">{x}</p>} />} />
  );
}

// Uma explicação por tela, todas diferentes: abra em sequência para conferir que nenhuma tem a cara da outra
function TodasAsExplicacoes() {
  return (
    <div className="space-y-5">
      {([["wise", "Time da Wise"], ["parceiro", "Parceiro"], ["empresa", "Empresa atendida"]] as const).map(([publico, titulo]) => (
        <div key={publico}>
          <p className="text-sm font-semibold">{titulo}</p>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {TODAS_AS_TELAS[publico].map((t) => <li key={t.rotas[0]} data-explica={`${publico}:${t.explica}`} className="flex items-center gap-2 text-sm"><EntendaTela tela={t} publico={publico} className="lg:w-11 lg:px-0 [&>span]:sr-only" />{t.nome}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}
