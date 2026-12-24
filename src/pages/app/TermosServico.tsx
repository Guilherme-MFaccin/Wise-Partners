import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { useTermosVigentes } from "@/components/contrato/termos";
import { data as fmtData, dataHora } from "@/lib/formato";

// Cadastros, Termos de serviço (07/12/2026): os termos que as empresas aceitam no portal para a parceria começar, no lugar do
// contrato com Quadro de Identificação. Quem já aceitou, quando e qual versão; o link público para mandar antes do acesso.

type Aceite = { id: string; nome: string; email: string; versao: number; aceito_em: string; parceiro: { id: string; nome_fantasia: string } | null };

export default function TermosServico() {
  const { isParcerias } = useAuth();
  const termosQ = useTermosVigentes();
  const aceitesQ = useQuery({
    queryKey: ["termos-aceites"],
    enabled: !!isParcerias,
    queryFn: async () => {
      const { data, error } = await supabase.from("termos_aceites" as any)
        .select("id, nome, email, versao, aceito_em, parceiro:parceiros(id, nome_fantasia)").order("aceito_em", { ascending: false }).limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as Aceite[];
    },
  });
  const titulo = "Termos de serviço";
  if (!isParcerias) return <div><Cabecalho titulo={titulo} /><Vazio titulo="Sem permissão">Só a Gestão acompanha os aceites dos termos.</Vazio></div>;

  const link = `${window.location.origin}/parceiros/termo`;
  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link dos termos copiado");
    } catch {
      toast.error("Não deu para copiar. O link é " + link);
    }
  }

  return (
    <div className="space-y-6">
      <Cabecalho titulo={titulo}
        descricao="Que termos as empresas aceitam no portal para a parceria começar, e quem já aceitou?"
        acoes={<div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={copiar}><Copy aria-hidden /> Copiar o link</Button>
          <Button asChild variant="outline"><a href="/parceiros/termo" target="_blank" rel="noreferrer"><ExternalLink aria-hidden /> Página pública</a></Button>
        </div>} />

      <p className="max-w-[72ch] text-sm text-muted-foreground">
        A empresa recebe o acesso ao portal e, no primeiro login, lê os termos e toca em Aceito os termos de serviço. No aceite, a parceria
        começa: data de início e onboarding. O nível Select e o link de afiliado vêm depois, quando alguém da empresa passa na prova.
        No aceite, a empresa preenche os dados dela e quanto a Wise ganha quando indica um cliente. Empresa de outro país informa o registro de lá.
      </p>

      <section aria-labelledby="t-aceites" className="rounded-[18px] border bg-card p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="t-aceites" className="text-[1.0625rem] font-semibold">Quem já aceitou</h2>
          {aceitesQ.data && <span className="text-sm tabular-nums text-muted-foreground">{aceitesQ.data.length}</span>}
        </div>
        {aceitesQ.isLoading ? <Carregando />
          : aceitesQ.error ? <ErroCarga erro={aceitesQ.error} aoTentar={() => aceitesQ.refetch()} />
          : !aceitesQ.data?.length ? <p className="mt-2 text-sm text-muted-foreground">Nenhuma empresa aceitou ainda. O aceite aparece aqui na hora.</p>
          : (
            <ul className="mt-3 divide-y">
              {aceitesQ.data.map((a) => (
                <li key={a.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    {a.parceiro ? <Link to={`/app/parceiros/${a.parceiro.id}?aba=contrato`} className="font-medium hover:underline">{a.parceiro.nome_fantasia}</Link> : <span className="font-medium">Empresa removida</span>}
                    <p className="truncate text-sm text-muted-foreground">{a.nome} · {a.email}</p>
                  </div>
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{dataHora(a.aceito_em)} · versão {a.versao}</span>
                </li>
              ))}
            </ul>
          )}
      </section>

      <section aria-label="Texto dos termos em vigor" className="rounded-[18px] border bg-card p-5 sm:p-6">
        {termosQ.isLoading ? <Carregando texto="Abrindo os termos" />
          : termosQ.error || !termosQ.data ? <ErroCarga erro={termosQ.error ?? "Termos não encontrados."} aoTentar={() => termosQ.refetch()} />
          : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">Versão {termosQ.data.versao}, em vigor desde {fmtData(termosQ.data.vigente_desde)}.</p>
              <TextoLegal texto={termosQ.data.texto} />
            </>
          )}
      </section>
    </div>
  );
}
