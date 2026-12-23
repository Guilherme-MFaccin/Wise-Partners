import { useState } from "react";
import { BookOpen, FileText, MessageCircle, Send, UserPlus } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Atalho, Atalhos } from "@/components/kit/Atalho";
import { BotaoEsconderValores, Dinheiro } from "@/components/kit/Dinheiro";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Escolha } from "@/components/kit/Escolha";
import { Dialog, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Folha } from "@/components/kit/Folha";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { LinhaDoTempo } from "@/components/kit/LinhaDoTempo";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";

// Vitrine do kit: cada componente de src/components/kit com um exemplo. Procure aqui antes de criar outro.
export default function Vitrine() {
  const [v, setV] = useState("a");
  return (
    <div className="mx-auto max-w-2xl space-y-10">
      <Cabecalho titulo="Vitrine de componentes" descricao="Que peças já existem para montar uma tela nova?" />
      <Exemplo nome="Atalhos e Atalho"><Atalhos>
        <Atalho icone={Send} rotulo="Mandar link" to="#" /><Atalho icone={UserPlus} rotulo="Registrar" to="#" /><Atalho icone={BookOpen} rotulo="Aulas" to="#" /><Atalho icone={MessageCircle} rotulo="Falar" to="#" />
      </Atalhos></Exemplo>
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
      <Exemplo nome="EsqueletoTela"><EsqueletoTela blocos={["h-16", "h-24"]} /></Exemplo>
    </div>
  );
}

function Exemplo({ nome, children }: { nome: string; children: React.ReactNode }) {
  return <section aria-label={nome}><h2 className="mb-3 text-sm text-muted-foreground">{nome}</h2>{children}</section>;
}
