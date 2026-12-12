import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ExternalLink, Plus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Segmentado } from "@/components/comum/Visoes";
import { Button } from "@/components/ui/button";
import { rotasHub } from "@/lib/hub/rotas";
import { SemPermissao } from "@/components/hub/formacao/Partes";
import { AbaConteudos } from "@/components/hub/formacao/gestao/AbaConteudos";
import { AbaTrilhas } from "@/components/hub/formacao/gestao/AbaTrilhas";
import { AbaMetodo } from "@/components/hub/formacao/gestao/AbaMetodo";
import { AbaAutoavaliacoes } from "@/components/hub/formacao/gestao/AbaAutoavaliacoes";

type Aba = "conteudos" | "trilhas" | "metodo" | "autoavaliacoes";
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "conteudos", rotulo: "Conteúdos" },
  { id: "trilhas", rotulo: "Trilhas" },
  { id: "metodo", rotulo: "Método" },
  { id: "autoavaliacoes", rotulo: "Autoavaliações" },
];
const BOTAO_NOVO: Partial<Record<Aba, string>> = { conteudos: "Novo conteúdo", trilhas: "Nova trilha", metodo: "Nova etapa" };

// Gestão da Formação (antigo Wise Hub): conteúdos, trilhas, etapas do Método Wise e autoavaliações das Ferramentas.
// Só a Gestão (admin e parcerias) grava; o banco confere pela RLS.
export default function Conteudos() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const aba = (ABAS.some((a) => a.id === params.get("aba")) ? params.get("aba") : "conteudos") as Aba;
  const [novo, setNovo] = useState(false);
  const r = rotasHub(true);

  const trocar = (a: Aba) => {
    setNovo(false);
    setParams((p) => { const n = new URLSearchParams(p); if (a === "conteudos") n.delete("aba"); else n.set("aba", a); return n; }, { replace: true });
  };

  const cabecalho = (
    <Cabecalho titulo="Conteúdos da formação" descricao="O que as empresas encontram para aprender e usar?"
      acoes={isParcerias ? (
        <>
          <Button asChild variant="outline"><Link to={r.aulas}><ExternalLink aria-hidden /> Ver como a empresa</Link></Button>
          {BOTAO_NOVO[aba] && <Button onClick={() => setNovo(true)}><Plus aria-hidden /> {BOTAO_NOVO[aba]}</Button>}
        </>
      ) : undefined} />
  );

  if (!isParcerias) {
    return (
      <div>
        {cabecalho}
        <SemPermissao titulo="Só a Gestão cuida dos conteúdos">
          Você pode ver a formação como as empresas veem.
          <div className="mt-4"><Button asChild variant="outline"><Link to={r.aulas}>Abrir a formação</Link></Button></div>
        </SemPermissao>
      </div>
    );
  }

  const props = { novo, onNovo: () => setNovo(true), onNovoFeito: () => setNovo(false) };
  return (
    <div>
      {cabecalho}
      <Segmentado opcoes={ABAS} valor={aba} onChange={trocar} rotulo="Partes da formação" className="mb-6 grid w-full grid-cols-2 sm:flex sm:w-fit" />
      <div role="tabpanel" aria-label={ABAS.find((a) => a.id === aba)!.rotulo}>
        {aba === "conteudos" && <AbaConteudos {...props} />}
        {aba === "trilhas" && <AbaTrilhas {...props} />}
        {aba === "metodo" && <AbaMetodo {...props} />}
        {aba === "autoavaliacoes" && <AbaAutoavaliacoes />}
      </div>
    </div>
  );
}
