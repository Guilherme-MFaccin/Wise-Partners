import { EscolhasDaEmpresa } from "@/components/acordo/Escolhas";
import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, Inbox, LogOut, MessageCircle, Palette, ShieldCheck, Store, UserCircle, UsersRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { ErroCarga } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { SuperficieMarca } from "@/components/catalogo/SuperficieMarca";
import { usePedidos } from "@/components/catalogo/dados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { linkDoContato } from "@/lib/whatsapp";
import { useInicio } from "@/components/app-parceiro/dados";
import { NoTopo } from "@/components/layout/TopoDaTela";
import { useMeuParceiro } from "@/components/portal/dados";
import { useMeuNivel } from "@/components/portal/dadosV2";
import { nomeNivel } from "@/lib/rotulos";
import { definirTituloTela } from "@/lib/tituloTela";

// Empresa (27/12/2026): a capa é da empresa, com o nome dela como a maior palavra da tela e o nível logo abaixo. O resto é uma lista.
// O endereço continua /parceiro/parceria, porque /parceiro/empresa é da empresa cliente.
export default function Parceria() {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  const q = useMeuParceiro();
  const p = q.data;
  const comercial = p?.tipo_parceria === "comercial";
  const { data: inicio } = useInicio();
  const pedidosQ = usePedidos({ ofertanteId: perfil?.parceiro_id ?? null });
  useEffect(() => definirTituloTela("Empresa"), []);

  if (q.isLoading) return <EsqueletoTela blocos={["h-72", "h-56", "h-56"]} rotulo="Carregando a empresa" />;
  if (q.error || !p) return <ErroCarga erro={q.error ?? "Empresa não encontrada."} aoTentar={() => q.refetch()} />;
  const conversa = linkDoContato(inicio?.contato, `Olá! Aqui é ${perfil?.nome?.split(" ")[0] ?? ""}, da ${p.nome_fantasia}.`);
  const novos = pedidosQ.data?.filter((x) => x.resultado === "enviado").length ?? 0;
  const nivel = !comercial ? "Parceria institucional" : p.select_desde ? nomeNivel("comercial", p.nivel) : "Aspirante";

  return (
    <div>
      <NoTopo>
      <SuperficieMarca nome={p.nome_fantasia} cores={p} imagem={p.banner_caminho} reserva="/landing/equipe.webp" wise>
        <div className="flex flex-col justify-center p-5 pb-7 sm:min-h-[22rem] sm:w-[68%] sm:p-10">
          <AvatarEmpresa nome={p.nome_fantasia} caminho={p.logo_caminho ?? null} tamanho="lg" className="size-20 rounded-[20px] sm:size-24 sm:rounded-[24px]" />
          <h1 className="mt-5 break-words font-display text-[2.75rem] font-bold leading-[1] tracking-[-0.034em] sm:text-6xl lg:text-7xl">{p.nome_fantasia}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            {/* O próprio nível abre as regras: a seta e o sublinhado claro dizem que dá para tocar */}
            <Link to="/parceiro/regras" className="group pressionavel -mx-2 flex min-h-11 items-center gap-2.5 rounded-[14px] px-2 font-display text-2xl font-bold tracking-[-0.02em] transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-3xl">
              <ShieldCheck className="size-8 shrink-0 text-menta-400" strokeWidth={2.2} aria-hidden />
              <span><span className="sr-only">Nível: </span><span className="underline decoration-foreground/35 decoration-2 underline-offset-[0.3em] transition-colors group-hover:decoration-foreground">{nivel}</span><span className="sr-only">. {comercial ? "Ver o que cada nível dá e como chegar ao próximo" : "Ver as regras da parceria"}</span></span>
              <ChevronRight className="-ml-1 size-6 shrink-0 text-foreground/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" strokeWidth={2.5} aria-hidden />
            </Link>
          </div>
          {comercial && p.select_desde && <ProximoNivel />}
          {comercial && !p.select_desde && <p className="mt-3 max-w-[46ch] text-[0.9375rem] leading-relaxed text-foreground/80">Passe na prova para virar Select e receber o seu link.</p>}
          {p.cliente_grupo && <p className="mt-3 text-[0.9375rem] font-medium">Cliente da Wise</p>}
          <Link to="/parceiro/ficha" className="pressionavel mt-6 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full bg-foreground/15 px-5 text-[0.9375rem] font-semibold backdrop-blur-md transition-colors hover:bg-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Completar a página da empresa<ChevronRight className="size-4" aria-hidden /></Link>
        </div>
      </SuperficieMarca>
      </NoTopo>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
        <GrupoLinhas titulo="A sua empresa">
          <Linha icone={Palette} titulo="Identidade visual da empresa" detalhe="Logo, banner e cores" to="/parceiro/marca" />
          <Linha icone={Store} titulo="Página na Comunidade" detalhe="Como as outras empresas veem a sua" to="/parceiro/ficha" />
          {perfil?.is_responsavel_parceiro && <Linha icone={UsersRound} titulo="Contas da empresa" detalhe="Quem acessa e quantas indicações fez" to="/parceiro/contas" />}
          {!!pedidosQ.data?.length && <Linha icone={Inbox} titulo="Pedidos recebidos" to="/parceiro/pedidos"
            direita={novos > 0 ? <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold tabular-nums text-primary-foreground" aria-label={novos === 1 ? "1 novo" : `${novos} novos`}>{novos}</span> : undefined} />}
        </GrupoLinhas>
        <GrupoLinhas titulo="Você">
          {conversa && <Linha icone={MessageCircle} titulo="Falar com meu gerente de parcerias" href={conversa} />}
          <Linha icone={UserCircle} titulo="Minha conta" detalhe="E-mail, telefone, senha e foto" to="/parceiro/conta" />
          <Linha icone={LogOut} titulo="Sair" seta={false} onClick={async () => { await sair(); navigate("/login"); }} />
        </GrupoLinhas>
        <EscolhasDaEmpresa />
      </div>
    </div>
  );
}

function ProximoNivel() {
  const { data: m } = useMeuNivel();
  if (!m) return null;
  const falta = m.acima ? Object.values(m.acima.grupos).flatMap((g) => g.faltante ?? []) : [];
  return (
    <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-foreground/80">
      {!m.acima ? "Elite é o nível mais alto do programa."
        : falta.length === 0 ? <>Tudo pronto para o <b className="font-semibold text-foreground">{nomeNivel("comercial", m.acima.nivel)}</b>. A mudança aparece em até um dia.</>
        : <>Para o <b className="font-semibold text-foreground">{nomeNivel("comercial", m.acima.nivel)}</b>, falta: {falta.map((f) => f.charAt(0).toLowerCase() + f.slice(1)).join("; ")}.</>}
    </p>
  );
}
