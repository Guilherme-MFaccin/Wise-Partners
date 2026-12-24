import { useState } from "react";
import { BookOpen, FileText, MessageCircle, Send, UserPlus } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { LinkCopiavel } from "@/components/kit/LinkCopiavel";
import { BotaoEsconderValores, Dinheiro } from "@/components/kit/Dinheiro";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Escolha } from "@/components/kit/Escolha";
import { Dialog, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Folha } from "@/components/kit/Folha";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { LinhaDoTempo } from "@/components/kit/LinhaDoTempo";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { LembreteWhatsApp } from "@/components/kit/LembreteWhatsApp";
import { TextoNoLugar, TrocarImagem } from "@/components/kit/NoLugar";
import { Faixa, QuadroMenu } from "@/components/kit/Quadro";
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
      <Exemplo nome="QuadroMenu e Faixa"><div className="space-y-3"><QuadroMenu to="#" rotulo="Item do menu" icone={Send} imagem="indicar" ativo /><Faixa imagem="indicar">Uma coisa para a pessoa não esquecer</Faixa></div></Exemplo>
      <Exemplo nome="SuperficieMarca"><SuperficieMarca nome="Empresa" cores={{ cor_principal: "#2563EB" }} className="p-6"><p className="font-display text-3xl font-bold">Com a cor da empresa</p></SuperficieMarca></Exemplo>
      <Exemplo nome="TextoNoLugar e TrocarImagem"><div className="space-y-4"><TextoNoLugar editar valor={texto} aoSalvar={setTexto} max={80} rotulo="Texto de exemplo" /><TrocarImagem rotulo="Trocar a imagem" aoEscolher={async () => undefined} /></div></Exemplo>
      <Exemplo nome="LembreteWhatsApp"><LembreteWhatsApp nome="Cliente" titulo="Lembre o cliente de seguir com a Wise" texto="Olá, como está a avaliação da proposta?" /></Exemplo>
      <Exemplo nome="EsqueletoTela"><EsqueletoTela blocos={["h-16", "h-24"]} /></Exemplo>
    </div>
  );
}

function Exemplo({ nome, children }: { nome: string; children: React.ReactNode }) {
  return <section aria-label={nome}><h2 className="mb-3 text-sm text-muted-foreground">{nome}</h2>{children}</section>;
}
