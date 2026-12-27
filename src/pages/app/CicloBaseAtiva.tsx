import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, MessageCircle, MoreHorizontal } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { BannerDaTela } from "@/components/layout/TopoDaTela";
import { ComecarCiclo, EncontroDoMes, EncontroFeito, PararCiclo, RegistrarEvento, RemarcarEncontro, RetomarCiclo, TirarDoQuadro, pessoas } from "@/components/base-ativa/Dialogos";
import { DadosDoPrograma, Encontros } from "@/components/base-ativa/Programa";
import { TextoParaCopiar } from "@/components/kit/TextoParaCopiar";
import { contextoDe, encontroDe, passoDe, useCicloBaseAtiva, useMudarBaseAtiva, type Ciclo } from "@/components/base-ativa/dados";
import { Aviso } from "@/components/kit/Aviso";
import { BarraDeEtapas } from "@/components/kit/BarraDeEtapas";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { ETAPAS_CICLO, MINIMO_EVENTO, PASSOS, diaDoEncontro, ehEncontro, mensagemParceiro, prontos, textoParaClaude } from "@/lib/baseAtiva";
import { data, hojeISO } from "@/lib/formato";
import { numeroWhatsApp } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

// Página do ciclo (01/2027): o passo de agora em primeiro lugar, com o que fazer, a pauta, o que precisa sair pronto e os textos para
// copiar. Ao lado, os dados do programa e os seis encontros.
type Folha = "comecar" | "feito" | "remarcar" | "faltou" | "evento" | "mes" | "pausar" | "encerrar" | "retomar" | "apagar";

export default function CicloBaseAtiva() {
  const { id = "" } = useParams();
  const valido = z.string().uuid().safeParse(id).success;
  const q = useCicloBaseAtiva(id);
  return (
    <div>
      <Link to="/app/base-ativa" className="mb-3 inline-flex min-h-11 items-center gap-1 rounded-[10px] text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronLeft className="size-4" aria-hidden /> Base Ativa
      </Link>
      {valido && q.isPending ? <EsqueletoTela blocos={["h-16", "h-72", "h-56"]} rotulo="Carregando o ciclo" />
        : q.isError ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : q.data ? <Pagina key={q.data.id} c={q.data} />
        : <Aviso titulo="Este ciclo não existe mais" botao="Voltar para o quadro" para="/app/base-ativa">Ele pode ter sido apagado, ou o endereço está incompleto.</Aviso>}
    </div>
  );
}

function Pagina({ c }: { c: Ciclo }) {
  const navegar = useNavigate();
  const mudar = useMudarBaseAtiva();
  const [folha, setFolha] = useState<Folha | null>(null);
  const fechar = () => setFolha(null);
  const passo = passoDe(c);
  const p = PASSOS[passo];
  const e = encontroDe(c);
  const parado = c.coluna === "pausado" || c.coluna === "encerrado";
  const antes = passo === "proposta" || passo === "fila";
  const { mensagem, claude } = useMemo(() => { const x = contextoDe(c); return { mensagem: mensagemParceiro(x), claude: textoParaClaude(x) }; }, [c]);
  const zap = numeroWhatsApp(c.responsavel_whatsapp ?? c.contato?.whatsapp);
  const mover = (p_coluna: string, aviso: string) => mudar.mutate({ mudanca: { rpc: "base_ativa_mover", p_ciclo: c.id, p_coluna }, aviso });
  const anterior = ehEncontro(passo) && passo !== "e1" ? `e${Number(passo[1]) - 1}` : passo === "evento" ? "e6" : null;

  const banner = bannerDoPasso(c);

  return (
    <>
      <BannerDaTela foto="/banners/resultados.webp" baixo titulo={banner.titulo} texto={banner.texto} acao={{ rotulo: "Ver o que fazer", to: "#ba-agora" }} />
      <Cabecalho titulo={c.nome} descricao={passo === "concluido" ? "O que o ciclo entregou e quando é o próximo encontro?" : "O que fazer agora e o que precisa sair pronto?"}
        acoes={c.pode_editar ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" className="h-11"><MoreHorizontal aria-hidden /> Mais ações</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem className="min-h-10" asChild><Link to={`/app/parceiros/${c.parceiro_id}`}>Ver o cadastro da empresa</Link></DropdownMenuItem>
              {!parado && anterior && <DropdownMenuItem className="min-h-10" onSelect={() => mover(anterior, "O último encontro voltou a ficar por fazer.")}>Voltar um passo</DropdownMenuItem>}
              {passo === "fila" && <DropdownMenuItem className="min-h-10" onSelect={() => mover("proposta", "A empresa voltou para Proposta.")}>Voltar para Proposta</DropdownMenuItem>}
              {passo === "concluido" && c.pode_iniciar && <DropdownMenuItem className="min-h-10" onSelect={() => mover("evento", "Ciclo reaberto no passo do evento.")}>Reabrir o ciclo</DropdownMenuItem>}
              {!antes && !parado && passo !== "concluido" && <DropdownMenuItem className="min-h-10" onSelect={() => setFolha("pausar")}>Pausar o ciclo</DropdownMenuItem>}
              {!antes && passo !== "concluido" && c.coluna !== "encerrado" && <DropdownMenuItem className="min-h-10 text-destructive focus:text-destructive" onSelect={() => setFolha("encerrar")}>Encerrar sem evento</DropdownMenuItem>}
              {antes && !c.elite && <DropdownMenuItem className="min-h-10 text-destructive focus:text-destructive" onSelect={() => setFolha("apagar")}>Apagar do quadro</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : undefined} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-6">
        <div className="min-w-0 space-y-8">
          <section id="ba-agora" tabIndex={-1} aria-label="Passo de agora" className="scroll-mt-20 outline-none rounded-[22px] border border-border bg-card p-5 sm:p-7">
            {antes ? (
              <>
                <p className="text-sm font-medium text-muted-foreground">Antes de começar</p>
                <h2 className="mt-1 font-display text-[1.75rem] font-bold leading-[1.1] tracking-[-0.024em] sm:text-[2rem]">{passo === "fila" ? (c.posicao === 1 ? "Próxima a começar" : `Na fila, posição ${c.posicao}`) : "Proposta feita"}</h2>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{p.objetivo}{passo === "proposta" && c.proposta_em ? ` Proposta de ${data(c.proposta_em)}.` : ""}</p>
              </>
            ) : <BarraDeEtapas rotulo="Passos do ciclo" etapas={ETAPAS_CICLO} atual={passo} />}
            <Agora c={c} e={e} parado={parado} abrir={setFolha} mover={mover} pendente={mudar.isPending} />
          </section>

          {!parado && p.entregas.length > 0 && <Entregas c={c} entregas={p.entregas} />}

          <section aria-labelledby="ba-pauta">
            <h2 id="ba-pauta" className="mb-3 px-1 text-[1.375rem] font-semibold tracking-[-0.019em]">{antes ? "O que conversar" : passo === "evento" ? "O que acontece no evento" : passo === "concluido" ? "Pauta do encontro do mês" : "Pauta do encontro"}</h2>
            <ol className="space-y-3 rounded-[18px] border border-border bg-card p-5">
              {p.pauta.map((x, i) => (
                <li key={x} className="flex gap-3 text-[0.9375rem] leading-relaxed">
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[0.8125rem] font-semibold tabular-nums">{i + 1}</span><span className="min-w-0 pt-0.5">{x}</span>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="ba-textos">
            <h2 id="ba-textos" className="mb-3 px-1 text-[1.375rem] font-semibold tracking-[-0.019em]">Textos prontos</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <TextoParaCopiar titulo="Mensagem para o parceiro" detalhe="Confirma o dia e diz o que preparar." texto={mensagem}
                extra={zap && <Button variant="outline" className="h-11" asChild><a href={`https://wa.me/${zap}?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Abrir no WhatsApp<span className="sr-only"> (abre em outra aba)</span></a></Button>} />
              <TextoParaCopiar titulo="Pedido para o Claude" detalhe="Leva o passo, os números e as anotações. Volta com o material pronto." texto={claude} />
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-8"><DadosDoPrograma c={c} /><Encontros c={c} /></aside>
      </div>

      {folha === "comecar" && <ComecarCiclo id={c.id} nome={c.nome} destino="e1" outros={c.outros_em_ciclo} fechar={fechar} />}
      {folha === "feito" && e && <EncontroFeito id={c.id} numero={e.numero} dia={e.data} nota={e.observacao} fechar={fechar} />}
      {(folha === "remarcar" || folha === "faltou") && e && <RemarcarEncontro id={c.id} numero={e.numero} dia={e.data} hora={e.hora} faltou={folha === "faltou"} fechar={fechar} />}
      {folha === "evento" && <RegistrarEvento id={c.id} previsto={c.evento_previsto} fechar={fechar} />}
      {folha === "mes" && <EncontroDoMes id={c.id} marcado={c.manutencao_em} fechar={fechar} />}
      {(folha === "pausar" || folha === "encerrar") && <PararCiclo id={c.id} nome={c.nome} encerrar={folha === "encerrar"} fechar={fechar} />}
      {folha === "retomar" && <RetomarCiclo id={c.id} nome={c.nome} evento={passo === "evento"} fechar={fechar} />}
      {folha === "apagar" && <TirarDoQuadro id={c.id} nome={c.nome} fechar={fechar} aoTirar={() => navegar("/app/base-ativa")} />}
    </>
  );
}

// O banner conta a situação deste ciclo, em uma frase
function bannerDoPasso(c: Ciclo): { titulo: string; texto: string } {
  const passo = passoDe(c);
  const falta = PASSOS[passo].entregas.length - prontos(passo, c.entregas);
  if (c.coluna === "pausado") return { titulo: "Este ciclo está pausado", texto: "Para voltar do ponto em que parou, combine um novo dia com o parceiro." };
  if (c.coluna === "encerrado") return { titulo: "Este ciclo foi encerrado", texto: "O histórico continua aqui, e dá para retomar se o parceiro voltar." };
  if (passo === "proposta") return { titulo: "Falta a resposta da empresa", texto: "Retome a conversa com a mensagem pronta e passe para a fila quando ela confirmar." };
  if (passo === "fila") return { titulo: "Combine quem conduz e o primeiro dia", texto: "Com isso acertado, os seis encontros são marcados de uma vez." };
  if (passo === "concluido") return { titulo: "O canal está no ar. Agora é manter", texto: "Um encontro de 45 minutos por mês e uma revisão a cada 6 meses." };
  const acaba = passo === "evento" ? "para fechar o ciclo" : "para fechar este passo";
  return { titulo: falta === 0 ? "Tudo pronto neste passo" : falta === 1 ? `Falta 1 entrega ${acaba}` : `Faltam ${falta} entregas ${acaba}`, texto: passo === "evento" ? "O parceiro reúne a base e a Wise participa. Depois, registre quantas pessoas foram." : "A Wise conduz o método, e o parceiro executa entre um encontro e outro." };
}

// A data do passo e os botões que fazem o ciclo andar: um principal, no máximo dois ao lado
function Agora({ c, e, parado, abrir, mover, pendente }: { c: Ciclo; e: ReturnType<typeof encontroDe>; parado: boolean; abrir: (f: Folha) => void; mover: (coluna: string, aviso: string) => void; pendente: boolean }) {
  const passo = passoDe(c);
  const hoje = hojeISO();
  const principal = "h-12 w-full text-base sm:w-auto sm:px-7";
  const outro = "h-12 w-full text-base sm:w-auto";
  let quando = "", nota = "", botoes: React.ReactNode = null;
  if (parado) {
    quando = c.coluna === "encerrado" ? `Encerrado em ${data(c.encerrado_em)}` : c.pausado_em ? `Pausado desde ${data(c.pausado_em)}` : "Pausado";
    nota = c.pausa_motivo ?? "";
    botoes = c.pode_iniciar && <Button className={principal} onClick={() => abrir("retomar")}>Retomar</Button>;
  } else if (passo === "proposta") {
    botoes = <Button className={principal} disabled={pendente} onClick={() => mover("fila", "Empresa confirmada na fila.")}>Confirmou: passar para a fila</Button>;
  } else if (passo === "fila") {
    if (c.previsao_inicio) quando = `Previsão de início: ${data(c.previsao_inicio)}`;
    if (!c.pode_iniciar) nota = "Só um administrador começa um ciclo.";
    botoes = c.pode_iniciar && <Button className={principal} onClick={() => abrir("comecar")}>Começar o ciclo</Button>;
  } else if (e) {
    const passou = !!e.data && e.data < hoje;
    quando = e.data ? diaDoEncontro(e.data, e.hora) : "Sem dia marcado";
    nota = passou ? "O dia já passou. Como foi?" : e.faltas === 1 ? "O parceiro já faltou uma vez neste encontro. Na próxima falta, o ciclo é pausado." : "Uma hora, só com este parceiro.";
    botoes = <>
      <Button className={principal} variant={e.data && e.data <= hoje ? "default" : "outline"} onClick={() => abrir("feito")}>Encontro feito</Button>
      <Button variant={e.data ? "outline" : "default"} className={outro} onClick={() => abrir("remarcar")}>{e.data ? "Mudar o dia" : "Marcar o dia"}</Button>
      {e.data && e.data <= hoje && <Button variant="ghost" className={outro} onClick={() => abrir("faltou")}>Não aconteceu</Button>}
    </>;
  } else if (passo === "evento") {
    quando = c.evento_previsto ? diaDoEncontro(c.evento_previsto) : "Evento sem data";
    nota = c.evento_previsto ? [c.evento_local, `Meta: pelo menos ${MINIMO_EVENTO} pessoas presentes`].filter(Boolean).join(". ") + "." : "Abra Evento, em Dados do programa, para marcar o dia e o lugar.";
    botoes = <Button className={principal} onClick={() => abrir("evento")}>Registrar o evento</Button>;
  } else {
    quando = c.manutencao_em ? `Encontro do mês: ${diaDoEncontro(c.manutencao_em)}` : "Encontro do mês sem data";
    nota = [`Evento em ${data(c.evento_data)}${c.evento_presentes !== null ? ` com ${pessoas(c.evento_presentes)}` : ""}`, c.evento_descricao, c.certificado_responsavel && `Certificado de ${c.certificado_responsavel}`, c.revisao_em && `Revisão do ciclo em ${data(c.revisao_em)}`].filter(Boolean).join(". ") + ".";
    botoes = <Button className={principal} onClick={() => abrir("mes")}>Registrar o encontro do mês</Button>;
  }
  return (
    <div className={cn(quando || nota ? "mt-6 border-t border-border pt-5" : "mt-2")}>
      {quando && <p className="text-lg font-semibold leading-snug tracking-[-0.014em] first-letter:uppercase">{quando}</p>}
      {nota && <p className="mt-1 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{nota}</p>}
      {c.pode_editar && botoes && <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">{botoes}</div>}
    </div>
  );
}

function Entregas({ c, entregas }: { c: Ciclo; entregas: { chave: string; titulo: string }[] }) {
  const mudar = useMudarBaseAtiva();
  const feita = (k: string) => (mudar.isPending && mudar.variables?.mudanca.rpc === "base_ativa_entrega" && mudar.variables.mudanca.p_chave === k ? mudar.variables.mudanca.p_feita : !!c.entregas[k]);
  const n = entregas.filter((x) => feita(x.chave)).length;
  return (
    <section aria-labelledby="ba-entregas">
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 id="ba-entregas" className="text-[1.375rem] font-semibold tracking-[-0.019em]">O que precisa sair pronto</h2>
        <p className="shrink-0 text-sm tabular-nums text-muted-foreground" aria-live="polite">{n} de {entregas.length}</p>
      </div>
      <ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">
        {entregas.map((x) => {
          const ok = feita(x.chave);
          return (
            <li key={x.chave}>
              <label className={cn("flex min-h-[3.75rem] items-center gap-3.5 px-5 py-3 text-[0.9375rem] leading-snug", c.pode_editar && "cursor-pointer transition-colors duration-100 active:bg-muted")}>
                <Checkbox checked={ok} disabled={!c.pode_editar} className="size-6 rounded-full"
                  onCheckedChange={(v) => mudar.mutate({ mudanca: { rpc: "base_ativa_entrega", p_ciclo: c.id, p_chave: x.chave, p_feita: v === true } })} />
                <span className={cn("min-w-0", ok && "text-muted-foreground")}>{x.titulo}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
