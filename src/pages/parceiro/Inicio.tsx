import { lazy, Suspense } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useQuery } from "@tanstack/react-query";
import { EtapasOnboarding, useEtapasOnboarding } from "@/components/portal/EtapasOnboarding";
import { ClipboardList, GraduationCap, Handshake, Mail, Store } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok } from "@/lib/erros";
import { data } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { SeloNivelParceiro } from "@/components/comum/Selos";
import { CaminhoSelect } from "@/components/portal/CaminhoSelect";
import { LinkAfiliado } from "@/components/portal/LinkAfiliado";
import { useMeuParceiro } from "@/components/portal/dados";
import { useTermosParceiro } from "@/components/contrato/termos";
import { TelaAceitarTermos } from "@/pages/parceiro/Contrato";
import { useTemRfp } from "@/components/rfp/funil";

const InicioEmpresa = lazy(() => import("@/pages/parceiro/hub/Inicio"));

// 11/12/2026: a empresa que veio pelo link de um parceiro (antigo Wise Hub) tem um Início próprio, com o plano e as tarefas
export default function Inicio() {
  const hub = useAcessoHub();
  if (hub.isLoading) return <Carregando />;
  if (hub.data?.cliente_hub) return <Suspense fallback={<Carregando />}><InicioEmpresa /></Suspense>;
  return <InicioParceiro />;
}

function InicioParceiro() {
  const { perfil } = useAuth();
  const parceiroQ = useMeuParceiro();
  const p = parceiroQ.data;
  const rfpQ = useTemRfp();
  // Termos ainda não aceitos: a primeira tela são os termos de serviço com o botão de aceite (07/12/2026)
  const termosQ = useTermosParceiro(!!perfil?.parceiro_id && !!parceiroQ.data && parceiroQ.data.tipo_parceria !== "cliente");

  const responsavelQ = useQuery({
    enabled: !!p?.responsavel_id,
    queryKey: ["portal-responsavel", p?.responsavel_id],
    queryFn: async () => ok<any>(await supabase.from("perfis").select("nome, email").eq("id", p!.responsavel_id).maybeSingle()) as { nome: string; email: string } | null,
  });
  const indicacoesQ = useQuery({
    enabled: !!perfil?.parceiro_id,
    queryKey: ["portal-indicacoes-contagem", perfil?.parceiro_id],
    queryFn: async () => {
      const { count, error } = await supabase.from("indicacoes").select("id", { count: "exact", head: true }).eq("parceiro_id", perfil!.parceiro_id);
      if (error) throw error;
      return count ?? 0;
    },
  });

  if (parceiroQ.isLoading || termosQ.isLoading || rfpQ.isLoading) return <Carregando />;
  if (parceiroQ.error || !p) return <ErroCarga erro={parceiroQ.error ?? "Parceria não encontrada."} />;

  const assinado = !!p.data_assinatura;
  // 11/12/2026: o antigo Wise Hub está dentro do portal (Formação), livre para todas as empresas; o atalho fica depois da assinatura
  const mostraHub = assinado;
  // 23/12/2026: na parceria comercial, o Select e o link só vêm com os termos, o curso e a prova; até lá, o Início mostra o caminho
  const emFormacao = p.tipo_parceria === "comercial" && assinado && !p.select_desde;

  // Empresa só cliente: a área dela é o Catálogo de parceiros (FO-19); com um RFP aberto, o RFP vem primeiro (09/12/2026)
  if (p.tipo_parceria === "cliente") return <Navigate to={rfpQ.data ? "/parceiro/rfp" : "/parceiro/catalogo"} replace />;
  if (termosQ.data?.precisa) return <TelaAceitarTermos t={termosQ.data} />;

  return (
    <div className="space-y-6">
      <Cabecalho titulo={`Olá, ${perfil?.nome?.split(" ")[0] ?? ""}`} descricao={emFormacao ? `O que falta para ${p.nome_fantasia} virar parceira Select e receber o link de afiliado?`
        : `O que ${p.nome_fantasia} tem para fazer agora no Wise Partners?`}
        acoes={mostraHub && !emFormacao && (
          <Button asChild>
            <Link to="/parceiro/formacao"><GraduationCap /> Aulas e ferramentas</Link>
          </Button>
        )} />

      {!assinado && (
        <div className="rounded-[14px] border border-menta-500/30 bg-menta-500/5 p-4 text-sm">
          A parceria ainda está em conversa. As entregas da Wise começam depois do aceite dos termos de serviço.
        </div>
      )}

      {termosQ.data?.nova_versao && (
        <div className="flex flex-col gap-3 rounded-[14px] border border-primary/30 bg-primary/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span>Os termos de serviço do programa têm uma versão nova. Leia e aceite quando puder.</span>
          <Button asChild variant="outline" size="sm" className="sm:shrink-0"><Link to="/parceiro/contrato">Ler os termos</Link></Button>
        </div>
      )}

      {emFormacao && <CaminhoSelect parceiroId={p.id} />}
      {p.tipo_parceria === "comercial" && !!p.select_desde && <LinkAfiliado />}

      <section className="grid gap-4 rounded-[14px] border border-white/10 bg-card p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
        <Info titulo="Parceria">{p.nome_fantasia}</Info>
        <Info titulo="Nível">{p.tipo_parceria === "comercial" ? <SeloNivelParceiro p={p} /> : "Parceria institucional"}</Info>
        <Info titulo="Início">{assinado ? data(p.data_assinatura) : "Após o aceite dos termos"}</Info>
        <div className="sm:col-span-2 lg:col-span-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Responsável na Wise</p>
          {responsavelQ.data ? (
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold">{responsavelQ.data.nome}</span>
              <a href={`mailto:${responsavelQ.data.email}`} className="inline-flex items-center gap-1 break-all text-sm text-menta-400 hover:underline">
                <Mail className="h-4 w-4 shrink-0" /> {responsavelQ.data.email}
              </a>
            </p>
          ) : <p className="mt-1 text-sm text-muted-foreground">A definir</p>}
        </div>
      </section>

      {rfpQ.data && (
        <Link to="/parceiro/rfp" className="pressionavel flex items-center gap-3 rounded-[14px] border border-menta-500/30 bg-menta-500/5 p-4 text-sm hover:bg-menta-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ClipboardList className="size-5 shrink-0 text-menta-500" aria-hidden />
          <span className="min-w-0"><span className="block font-semibold">A sua empresa está num RFP</span><span className="block text-muted-foreground">Veja o que o cliente precisa e como está a sua participação.</span></span>
        </Link>
      )}

      {/* No caminho até o Select, o cartão de cima já diz o próximo passo; a lista completa volta depois dele */}
      {!emFormacao && <PrimeirosPassos parceiroId={perfil!.parceiro_id!} />}

      <section className="grid gap-3 sm:grid-cols-2">
        <Contador to="/parceiro/indicacoes" icone={Handshake} titulo="Indicações" valor={String(indicacoesQ.data ?? 0)} detalhe="feitas e recebidas" />
        <Contador to="/parceiro/ficha" icone={Store} titulo="Minha página" valor="Na Comunidade" detalhe="como as empresas veem a sua" />
      </section>

    </div>
  );
}

function Info({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{titulo}</p>
      <div className="mt-1 font-semibold">{children}</div>
    </div>
  );
}


function Contador({ to, icone: Icone, titulo, valor, detalhe }: { to: string; icone: any; titulo: string; valor: string; detalhe: string }) {
  return (
    <Link to={to} className="rounded-[14px] border border-white/10 bg-card p-4 transition-colors hover:border-menta-500/40">
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Icone className="h-4 w-4 text-menta-400" /> {titulo}</p>
      <p className="mt-1 text-2xl font-bold">{valor}</p>
      <p className="text-xs text-muted-foreground">{detalhe}</p>
    </Link>
  );
}

// Primeiros passos no Início (28/11/2026, resposta R3): a lista aparece até tudo estar feito e depois some
function PrimeirosPassos({ parceiroId }: { parceiroId: string }) {
  const q = useEtapasOnboarding(parceiroId);
  const etapas = q.data ?? [];
  if (q.isLoading || q.error || etapas.length === 0 || etapas.every((e) => e.feita)) return null;
  const feitas = etapas.filter((e) => e.feita).length;
  return (
    <section className="rounded-[14px] border border-menta-500/30 bg-card p-4 sm:p-5" aria-labelledby="t-passos">
      <h2 id="t-passos" className="font-semibold">Primeiros passos</h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">{feitas} de {etapas.length} feitos. A parceria fica ativa no primeiro cliente que se cadastra pelo seu link.</p>
      <EtapasOnboarding parceiroId={parceiroId} area="parceiro" podeMarcar />
    </section>
  );
}
