import { Link, useNavigate } from "react-router-dom";
import { BookOpen, ChevronRight, ClipboardList, FileText, GraduationCap, Inbox, LogOut, MessageCircle, Palette, Store, UserCircle, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { SeloNivelParceiro } from "@/components/comum/Selos";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { usePedidos } from "@/components/catalogo/dados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { linkDoContato } from "@/lib/whatsapp";
import { useInicio } from "@/components/app-parceiro/dados";
import { useCaminhoSelect } from "@/components/portal/CaminhoSelect";
import { useMeuParceiro } from "@/components/portal/dados";
import { useMeuNivel } from "@/components/portal/dadosV2";
import { useTemRfp } from "@/components/rfp/funil";
import { nomeNivel } from "@/lib/rotulos";

// Parceria (25/12/2026): tudo o que não é do dia a dia, numa lista só, como a tela de perfil do banco.
export default function Parceria() {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  const q = useMeuParceiro();
  const p = q.data;
  const comercial = p?.tipo_parceria === "comercial";
  const { data: inicio } = useInicio();
  const { data: rfp } = useTemRfp();
  const pedidosQ = usePedidos({ ofertanteId: perfil?.parceiro_id ?? null });
  const { data: caminho } = useCaminhoSelect(perfil?.parceiro_id, comercial);

  if (q.isLoading) return <div className="mx-auto max-w-2xl lg:mx-0"><EsqueletoTela blocos={["h-32", "h-56", "h-56"]} rotulo="Carregando a parceria" /></div>;
  if (q.error || !p) return <ErroCarga erro={q.error ?? "Parceria não encontrada."} aoTentar={() => q.refetch()} />;
  const conversa = linkDoContato(inicio?.contato, `Oi! Aqui é ${perfil?.nome?.split(" ")[0] ?? ""}, da ${p.nome_fantasia}.`);
  const curso = !caminho?.aplica ? "Aprenda a apresentar a Wise" : caminho.prova.feito ? "Concluído, com certificado" : `${caminho.curso.feitos} de ${caminho.curso.total} aulas`;
  const contar = (n: number) => n > 0 ? <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold tabular-nums text-primary-foreground" aria-label={`${n} novos`}>{n}</span> : undefined;

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <Cabecalho titulo="Parceria" descricao="Em que nível a sua empresa está e onde fica cada coisa?" />
      <div className="space-y-6">
        <section aria-label="Sua empresa" className="rounded-[22px] border border-border bg-card p-5">
          <div className="flex items-center gap-4">
            <AvatarEmpresa nome={p.nome_fantasia} caminho={p.logo_caminho ?? null} tamanho="lg" className="rounded-[14px]" />
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-lg font-semibold leading-snug">{p.nome_fantasia}</h2>
              <div className="mt-1.5">{comercial ? <SeloNivelParceiro p={p} /> : <span className="text-sm text-muted-foreground">Parceria institucional</span>}</div>
            </div>
          </div>
          {comercial && p.select_desde && <ProximoNivel />}
          <Link to="/parceiro/regras" className="pressionavel mt-4 flex min-h-11 items-center justify-between rounded-[12px] bg-muted px-4 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {comercial ? "O que cada nível dá" : "Regras da parceria"} <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </Link>
        </section>

        <GrupoLinhas titulo="Aprender">
          <Linha icone={GraduationCap} titulo="Curso Como vender a Wise" detalhe={curso} to="/parceiro/capacitacao" />
          <Linha icone={BookOpen} titulo="Aulas e ferramentas" detalhe="Gestão comercial, para você e para o seu cliente" to="/parceiro/formacao" />
        </GrupoLinhas>

        <GrupoLinhas titulo="Minha empresa">
          <Linha icone={Store} titulo="Minha página" detalhe="Como as outras empresas veem a sua" to="/parceiro/ficha" />
          <Linha icone={Palette} titulo="Logo e cores" detalhe="O que o seu cliente vê ao abrir o link" to="/parceiro/marca" />
          <Linha icone={Users} titulo="Comunidade" detalhe="As empresas parceiras da Wise" to="/parceiro/catalogo" />
          {!!pedidosQ.data?.length && <Linha icone={Inbox} titulo="Pedidos recebidos" direita={contar(pedidosQ.data.filter((x) => x.resultado === "enviado").length)} to="/parceiro/pedidos" />}
          {rfp && <Linha icone={ClipboardList} titulo="RFP" detalhe="A sua participação" to="/parceiro/rfp" />}
        </GrupoLinhas>

        <GrupoLinhas titulo="Você">
          {conversa && <Linha icone={MessageCircle} titulo={`Falar com ${inicio!.contato!.nome.split(" ")[0]}`} detalhe="Seu contato na Wise" href={conversa} />}
          <Linha icone={UserCircle} titulo="Minha conta" detalhe="Senha, foto e aparência" to="/parceiro/conta" />
          <Linha icone={FileText} titulo="Termos de serviço" to="/parceiro/contrato" />
          <Linha icone={LogOut} titulo="Sair" seta={false} onClick={async () => { await sair(); navigate("/login"); }} />
        </GrupoLinhas>
      </div>
    </div>
  );
}

function ProximoNivel() {
  const { data: m } = useMeuNivel();
  if (!m) return null;
  const falta = m.acima ? Object.values(m.acima.grupos).flatMap((g) => g.faltante ?? []) : [];
  return (
    <p className="mt-4 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
      {!m.acima ? "Elite é o nível mais alto do programa."
        : falta.length === 0 ? <>Tudo pronto para o <b className="font-semibold text-foreground">{nomeNivel("comercial", m.acima.nivel)}</b>. A mudança aparece em até um dia.</>
        : <>Para o <b className="font-semibold text-foreground">{nomeNivel("comercial", m.acima.nivel)}</b>, falta: {falta.map((f) => f.charAt(0).toLowerCase() + f.slice(1)).join("; ")}.</>}
    </p>
  );
}
