import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ParceiroBusca, useParceirosResumo } from "@/components/comum/ParceiroBusca";
import { toastErro } from "@/lib/erros";
import { ORIGENS_PARCEIRO, rotulo } from "@/lib/rotulos";
import { Campo, Info, Secao } from "../ui";
import { invalidarParceiro, nomePerfil, perfisInternos, usePerfis, type Parceiro } from "../dados";

const NENHUMA = "__nenhuma";

const PROPOSTA: { chave: "valor_desejado" | "oferta_valor" | "entrega_valor" | "valor_criado"; rotulo: string; dica: string }[] = [
  { chave: "valor_desejado", rotulo: "O que o parceiro quer ganhar", dica: "Objetivos do parceiro com a parceria." },
  { chave: "oferta_valor", rotulo: "O que a Wise oferece", dica: "Oferta da Wise para este parceiro." },
  { chave: "entrega_valor", rotulo: "Como o valor é entregue", dica: "Rotina, canais e responsáveis pela entrega." },
  { chave: "valor_criado", rotulo: "Valor criado para cada lado e para o cliente", dica: "Resultado esperado para o parceiro, a Wise e o cliente." },
];

type Form = {
  valor_desejado: string; oferta_valor: string; entrega_valor: string; valor_criado: string;
  origem_tipo: string; origem_detalhe: string; origem_parceiro_id: string | null; origem_perfil_id: string;
  aceita_cruzamento_contrato: boolean;
  anonimo_ranking: boolean;
};

function doParceiro(p: Parceiro): Form {
  return {
    valor_desejado: p.valor_desejado ?? "", oferta_valor: p.oferta_valor ?? "", entrega_valor: p.entrega_valor ?? "", valor_criado: p.valor_criado ?? "",
    origem_tipo: p.origem_tipo ?? "", origem_detalhe: p.origem_detalhe ?? "", origem_parceiro_id: p.origem_parceiro_id,
    origem_perfil_id: p.origem_perfil_id ?? "",
    aceita_cruzamento_contrato: !!p.aceita_cruzamento_contrato,
    anonimo_ranking: !!p.anonimo_ranking,
  };
}

// Parceria (29/11/2026): a proposta de valor em 4 pontos e de onde o parceiro veio. Modelo de atuação e horas combinadas saíram.
export function AbaNossaParceria({ parceiro: p }: { parceiro: Parceiro }) {
  const { isParcerias } = useAuth();
  const qc = useQueryClient();
  const { data: perfis = [] } = usePerfis();
  const { data: parceiros = [] } = useParceirosResumo();
  const [f, setF] = useState<Form>(() => doParceiro(p));
  const [salvando, setSalvando] = useState(false);
  useEffect(() => setF(doParceiro(p)), [p]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const mudou = JSON.stringify(f) !== JSON.stringify(doParceiro(p));

  async function salvar() {
    setSalvando(true);
    const { error } = await supabase.from("parceiros").update({
      valor_desejado: f.valor_desejado.trim() || null,
      oferta_valor: f.oferta_valor.trim() || null,
      entrega_valor: f.entrega_valor.trim() || null,
      valor_criado: f.valor_criado.trim() || null,
      origem_tipo: f.origem_tipo || null,
      origem_detalhe: f.origem_detalhe.trim() || null,
      origem_parceiro_id: f.origem_tipo === "indicacao_parceiro" ? f.origem_parceiro_id : null,
      origem_perfil_id: f.origem_tipo === "indicacao_interna" ? f.origem_perfil_id || null : null,
      aceita_cruzamento_contrato: f.aceita_cruzamento_contrato,
      anonimo_ranking: f.anonimo_ranking,
    }).eq("id", p.id);
    setSalvando(false);
    if (error) return toastErro(error);
    toast.success("Parceria salva.");
    invalidarParceiro(qc, p.id);
  }

  if (!isParcerias) return <Leitura p={p} perfis={perfis} parceiros={parceiros} />;

  return (
    <div className="space-y-4">
      <Secao titulo="Proposta de valor" descricao="Os quatro pontos combinados no primeiro encontro do onboarding.">
        <div className="grid gap-4 md:grid-cols-2">
          {PROPOSTA.map((c) => (
            <Campo key={c.chave} rotulo={c.rotulo} dica={c.dica}>
              <Textarea rows={3} value={f[c.chave]} onChange={(e) => set(c.chave, e.target.value)} />
            </Campo>
          ))}
        </div>
      </Secao>

      <Secao titulo="Origem do parceiro">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Origem do parceiro">
            <Select value={f.origem_tipo || NENHUMA} onValueChange={(v) => set("origem_tipo", v === NENHUMA ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NENHUMA}>Não informada</SelectItem>
                {Object.entries(ORIGENS_PARCEIRO).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </Campo>
          {f.origem_tipo === "indicacao_parceiro" && (
            <Campo rotulo="Parceiro que indicou">
              <ParceiroBusca valor={f.origem_parceiro_id} onChange={(v) => set("origem_parceiro_id", v)} placeholder="Escolha o parceiro" />
            </Campo>
          )}
          {f.origem_tipo === "indicacao_interna" && (
            <Campo rotulo="Pessoa da Wise que indicou">
              <Select value={f.origem_perfil_id || NENHUMA} onValueChange={(v) => set("origem_perfil_id", v === NENHUMA ? "" : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUMA}>Não informada</SelectItem>
                  {perfisInternos(perfis).map((x) => <SelectItem key={x.id} value={x.id}>{x.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </Campo>
          )}
          <Campo rotulo="Detalhe da origem" className={f.origem_tipo === "indicacao_parceiro" || f.origem_tipo === "indicacao_interna" ? "sm:col-span-2" : ""}>
            <Input value={f.origem_detalhe} onChange={(e) => set("origem_detalhe", e.target.value)} placeholder="Ex.: nome do evento, campanha" />
          </Campo>
        </div>
      </Secao>

      <div className="sticky bottom-[calc(var(--barra-app,0px)+0.5rem)] flex justify-start sm:justify-end">
        <Button onClick={salvar} disabled={!mudou || salvando}>
          {salvando ? <Loader2 className="animate-spin" /> : <Save />} Salvar
        </Button>
      </div>
    </div>
  );
}

function Leitura({ p, perfis, parceiros }: { p: Parceiro; perfis: any[]; parceiros: { id: string; nome_fantasia: string }[] }) {
  const origemParceiro = parceiros.find((x) => x.id === p.origem_parceiro_id);
  return (
    <div className="space-y-4">
      <Secao titulo="Proposta de valor">
        <div className="grid gap-4 md:grid-cols-2">
          {PROPOSTA.map((c) => (
            <Info key={c.chave} rotulo={c.rotulo}>{p[c.chave] ? <span className="whitespace-pre-wrap">{p[c.chave]}</span> : null}</Info>
          ))}
        </div>
      </Secao>
      <Secao titulo="Origem do parceiro">
        <div className="grid gap-4 sm:grid-cols-2">
          <Info rotulo="Origem do parceiro">{rotulo(ORIGENS_PARCEIRO, p.origem_tipo)}</Info>
          {p.origem_parceiro_id && (
            <Info rotulo="Parceiro que indicou">
              <Link to={`/app/parceiros/${p.origem_parceiro_id}`} className="text-menta-400 hover:underline">{origemParceiro?.nome_fantasia ?? "Abrir ficha"}</Link>
            </Info>
          )}
          {p.origem_perfil_id && <Info rotulo="Pessoa da Wise que indicou">{nomePerfil(perfis, p.origem_perfil_id)}</Info>}
          <Info rotulo="Detalhe da origem">{p.origem_detalhe}</Info>
        </div>
      </Secao>
    </div>
  );
}
