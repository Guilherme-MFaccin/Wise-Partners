import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Link2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CadastrarEmpresa } from "@/components/comum/CadastrarEmpresa";
import Catalogo from "@/pages/parceiro/catalogo/Catalogo";

// Comunidade para o time da Wise (28/11/2026): a mesma vitrine que as empresas veem, para apresentar a um cliente.
// O consultor copia o link já filtrado (o cliente abre com o acesso dele) ou cadastra a empresa do cliente.
export default function VitrineInterna() {
  const [params] = useSearchParams();
  const [copiado, setCopiado] = useState(false);
  const [cadastro, setCadastro] = useState(false);
  const link = `${window.location.origin}/parceiro/catalogo${params.toString() ? `?${params.toString()}` : ""}`;
  return (
    <>
      <Catalogo interno acoes={
        <>
          <Button variant="outline" onClick={() => navigator.clipboard?.writeText(link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1600); }).catch(() => {})}>
            {copiado ? <Check className="text-menta-400" /> : <Link2 />}{copiado ? "Link copiado" : "Copiar link para o cliente"}
          </Button>
          <Button onClick={() => setCadastro(true)}><UserPlus /> Cadastrar empresa</Button>
        </>
      } />
      <CadastrarEmpresa aberto={cadastro} fechar={() => setCadastro(false)} />
    </>
  );
}
