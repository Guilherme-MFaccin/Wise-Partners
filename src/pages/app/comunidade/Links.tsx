import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { AulasWise } from "@/components/comum/AulasWise";
import { Button } from "@/components/ui/button";

// Links importantes do time (28/11/2026): as páginas para mandar a clientes e parceiros e a formação Como vender a Wise Makers
const LINKS = [
  { rotulo: "Página do portal", detalhe: "Para qualquer empresa conhecer o Wise Partners e se cadastrar.", caminho: "/parceiros" },
  { rotulo: "Cadastro direto", detalhe: "Abre a página já no formulário de cadastro.", caminho: "/parceiros#cadastro" },
  { rotulo: "Campanha de parceiros CRM e ERP", detalhe: "Para empresas de software de gestão que querem ser parceiras.", caminho: "/parceiros/crm-erp" },
  { rotulo: "Comunidade", detalhe: "Para o cliente que já tem acesso ver as empresas e falar com elas.", caminho: "/parceiro/catalogo" },
];

function Linha({ rotulo, detalhe, caminho }: { rotulo: string; detalhe: string; caminho: string }) {
  const [ok, setOk] = useState(false);
  const url = `${window.location.origin}${caminho}`;
  return (
    <li className="flex flex-col gap-3 rounded-[14px] border border-white/10 bg-card p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{rotulo}</p>
        <p className="text-sm text-muted-foreground">{detalhe}</p>
      </div>
      <div className="flex gap-1">
        <Button variant="outline" size="sm" onClick={() => navigator.clipboard?.writeText(url).then(() => { setOk(true); setTimeout(() => setOk(false), 1600); }).catch(() => {})}>
          {ok ? <Check className="text-menta-400" /> : <Copy />}{ok ? "Copiado" : "Copiar"}
        </Button>
        <Button asChild variant="ghost" size="sm"><a href={caminho} target="_blank" rel="noopener noreferrer"><ExternalLink /> Abrir</a></Button>
      </div>
    </li>
  );
}

export default function LinksImportantes() {
  return (
    <div>
      <Cabecalho titulo="Links importantes" descricao="O que mandar para um cliente ou um parceiro, e como explicar a Wise Makers?" />
      <ul className="space-y-3">{LINKS.map((l) => <Linha key={l.caminho} {...l} />)}</ul>
      <section aria-labelledby="t-formacao" className="mt-10">
        <h2 id="t-formacao" className="text-[1.375rem] font-semibold tracking-[-0.019em]">Formação: como vender a Wise Makers</h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">As mesmas aulas que os parceiros fazem, para ler em poucos minutos.</p>
        <AulasWise />
      </section>
    </div>
  );
}
