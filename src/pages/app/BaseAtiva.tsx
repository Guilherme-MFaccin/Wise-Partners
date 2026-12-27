import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { ComecarCiclo, IncluirEmpresa, PararCiclo, RegistrarEvento, TirarDoQuadro, pessoas } from "@/components/base-ativa/Dialogos";
import { useMudarBaseAtiva, usePertoDoElite, useQuadroBaseAtiva, type Cartao } from "@/components/base-ativa/dados";
import { Aviso } from "@/components/kit/Aviso";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Bloco, EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { CartaoMovel, QuadroMovel, type ColunaMovel } from "@/components/kit/QuadroMovel";
import { COLUNAS_BASE_ATIVA, PASSOS, diaNoCartao, ehEncontro, prontos, type IdPasso } from "@/lib/baseAtiva";
import { data, diaCurto } from "@/lib/formato";

// Base Ativa (01/2027): o programa inteiro num quadro. Cada coluna é um passo, do aceite da proposta ao evento, e cada cartão abre a página
// do ciclo, com o que fazer agora. Conceito em docs/base-ativa/CONCEITO.md.
type Folha = { tipo: "incluir" } | { tipo: "comecar"; c: Cartao; destino: IdPasso } | { tipo: "evento" | "pausar" | "apagar"; c: Cartao };

export default function BaseAtiva() {
  const quadro = useQuadroBaseAtiva();
  const mudar = useMudarBaseAtiva();
  const navegar = useNavigate();
  const [folha, setFolha] = useState<Folha | null>(null);
  const fechar = () => setFolha(null);
  const edita = quadro.data?.pode_editar ?? false;
  const inicia = quadro.data?.pode_iniciar ?? false;
  const ciclos = quadro.data?.ciclos ?? [];
  const doQuadro = ciclos.filter((c) => c.coluna !== "pausado" && c.coluna !== "encerrado");
  const pausados = ciclos.filter((c) => c.coluna === "pausado");
  const encerrados = ciclos.filter((c) => c.coluna === "encerrado");
  const emCiclo = doQuadro.filter((c) => ehEncontro(c.coluna) || c.coluna === "evento");

  function mover(c: Cartao, para: string) {
    const destino = para as IdPasso;
    const antes = c.coluna === "proposta" || c.coluna === "fila";
    if (destino === "concluido") {
      if (antes) toast.info("Comece o ciclo antes de registrar o evento.");
      else setFolha({ tipo: "evento", c });
      return;
    }
    if (antes && destino !== "proposta" && destino !== "fila") {
      if (inicia) setFolha({ tipo: "comecar", c, destino });
      else toast.info("Só um administrador começa um ciclo.");
      return;
    }
    const de = c.coluna;
    const ir = (coluna: string, volta?: string) => mudar.mutate({
      mudanca: { rpc: "base_ativa_mover", p_ciclo: c.id, p_coluna: coluna },
      aviso: volta ? `${c.nome} em ${PASSOS[coluna as IdPasso].titulo}.` : "Mudança desfeita.",
      desfazer: volta && !(destino === "proposta" || destino === "fila") ? () => ir(volta) : undefined,
    });
    ir(destino, de);
  }

  const colunas: ColunaMovel<Cartao>[] = COLUNAS_BASE_ATIVA.map((id) => ({
    id, titulo: PASSOS[id].marco, itens: doQuadro.filter((c) => c.coluna === id), ajuda: <Ajuda id={id} />,
  }));

  return (
    <div>
      <Cabecalho titulo="Base Ativa" descricao="Em que passo está cada empresa e o que falta para o próximo encontro?"
        acoes={edita ? <Button onClick={() => setFolha({ tipo: "incluir" })}><Plus aria-hidden /> Incluir empresa</Button> : undefined} />

      {quadro.isPending ? <EsqueletoTela blocos={["h-[26rem]", "h-48"]} rotulo="Carregando o quadro" />
        : quadro.isError ? <ErroCarga erro={quadro.error} aoTentar={() => quadro.refetch()} />
        : (
          <div className="space-y-10">
            {ciclos.length === 0
              ? edita ? <Aviso titulo="Ninguém no programa ainda" botao="Incluir empresa" aoTocar={() => setFolha({ tipo: "incluir" })}>Quem chega ao nível Elite entra na fila sozinho. Você também pode incluir uma empresa que recebeu a proposta.</Aviso>
                : <p className="rounded-[18px] border border-border bg-card p-6 text-[0.9375rem] text-muted-foreground">Ninguém no programa ainda.</p>
              : <QuadroMovel rotulo="Empresas por passo do Base Ativa" colunas={colunas} chave={(c) => c.id} nome={(c) => c.nome} podeMover={(c) => c.coluna !== "concluido"}
                  aoMover={edita ? mover : undefined}
                  cartao={(c) => <CartaoCiclo c={c} menu={edita ? <Menu c={c} inicia={inicia} mover={mover} abrir={setFolha} /> : undefined} />} />}

            {pausados.length > 0 && (
              <GrupoLinhas titulo="Pausados">
                {pausados.map((c) => (
                  <Linha key={c.id} to={`/app/base-ativa/${c.id}`} frente={<AvatarEmpresa nome={c.nome} caminho={c.logo} className="!border-border" />} titulo={c.nome}
                    detalhe={[c.pausado_em && `Desde ${data(c.pausado_em)}`, c.pausa_motivo].filter(Boolean).join(". ") || "Sem motivo anotado"} />
                ))}
              </GrupoLinhas>
            )}

            <Perto />

            {encerrados.length > 0 && (
              <Dobras><Dobra titulo={`Encerrados sem evento (${encerrados.length})`}>
                <ul className="space-y-1">{encerrados.map((c) => (
                  <li key={c.id}><Link to={`/app/base-ativa/${c.id}`} className="inline-flex min-h-11 items-center font-medium text-foreground underline-offset-4 hover:underline">{c.nome}</Link>{c.encerrado_em && `, ${data(c.encerrado_em)}`}</li>
                ))}</ul>
              </Dobra></Dobras>
            )}
          </div>
        )}

      {folha?.tipo === "incluir" && <IncluirEmpresa fechar={fechar} aoIncluir={(id) => navegar(`/app/base-ativa/${id}`)} />}
      {folha?.tipo === "comecar" && <ComecarCiclo id={folha.c.id} nome={folha.c.nome} destino={folha.destino} outros={emCiclo.map((c) => c.nome)} fechar={fechar} />}
      {folha?.tipo === "evento" && <RegistrarEvento id={folha.c.id} previsto={folha.c.evento_previsto} fechar={fechar} />}
      {folha?.tipo === "pausar" && <PararCiclo id={folha.c.id} nome={folha.c.nome} fechar={fechar} />}
      {folha?.tipo === "apagar" && <TirarDoQuadro id={folha.c.id} nome={folha.c.nome} fechar={fechar} />}
    </div>
  );
}

function Ajuda({ id }: { id: IdPasso }) {
  const p = PASSOS[id];
  return (
    <div className="text-sm leading-relaxed">
      <p>{p.objetivo}</p>
      {p.entregas.length > 0 && <><p className="mt-3 font-semibold">O que sai pronto</p><ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">{p.entregas.map((e) => <li key={e.chave}>{e.titulo}</li>)}</ul></>}
    </div>
  );
}

function fraseDoCartao(c: Cartao) {
  switch (c.coluna) {
    case "proposta": return c.proposta_em ? `Proposta feita em ${diaCurto(c.proposta_em)}` : "Proposta feita";
    case "fila": return c.previsao_inicio ? `Previsão: ${diaCurto(c.previsao_inicio)}` : c.posicao === 1 ? "Próxima a começar" : `Na posição ${c.posicao}`;
    case "evento": return c.evento_previsto ? `Evento ${diaNoCartao(c.evento_previsto)}` : "Evento sem data";
    case "concluido": return c.evento_presentes !== null ? `Evento com ${pessoas(c.evento_presentes)}` : `Evento em ${data(c.evento_data)}`;
    default: return `Encontro ${c.coluna[1]}: ${c.encontro_data ? diaNoCartao(c.encontro_data, c.encontro_hora) : "sem dia marcado"}`;
  }
}

function CartaoCiclo({ c, menu }: { c: Cartao; menu?: React.ReactNode }) {
  const passo = c.coluna as IdPasso;
  const total = PASSOS[passo].entregas.length;
  const ok = prontos(passo, c.entregas);
  return (
    <CartaoMovel menu={menu} aviso={c.atrasado} feito={passo === "concluido"}
      rodape={passo === "concluido" ? (c.manutencao_em ? `Encontro do mês: ${diaCurto(c.manutencao_em)}` : undefined) : total > 0 ? `${ok} de ${total} ${total === 1 ? "entrega pronta" : "entregas prontas"}` : undefined}
      corpo={
        <Link to={`/app/base-ativa/${c.id}`} draggable={false} className="block rounded-[18px] p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <AvatarEmpresa nome={c.nome} caminho={c.logo} className="!border-border p-0.5" />
          <span className="mt-2.5 line-clamp-3 break-words text-base font-semibold leading-tight tracking-[-0.012em]">{c.nome}</span>
          <span className="mt-1 block text-sm leading-snug text-muted-foreground">{fraseDoCartao(c)}</span>
          {c.atrasado && <span className="mt-2 inline-block rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold text-background">{passo === "evento" ? "Registrar o evento" : "O dia já passou"}</span>}
        </Link>
      } />
  );
}

function Menu({ c, inicia, mover, abrir }: { c: Cartao; inicia: boolean; mover: (c: Cartao, para: string) => void; abrir: (f: Folha) => void }) {
  const antes = c.coluna === "proposta" || c.coluna === "fila";
  const semEncontro = antes || c.coluna === "e1";
  const destinos = c.coluna === "concluido" ? [] : COLUNAS_BASE_ATIVA.filter((id) => id !== c.coluna
    && ((id !== "proposta" && id !== "fila") || semEncontro) && (id === "proposta" || id === "fila" || !antes || inicia) && !(id === "concluido" && antes));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 rounded-full text-muted-foreground" aria-label={`Ações de ${c.nome}`}><MoreHorizontal aria-hidden /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[min(28rem,70dvh)] w-60 overflow-y-auto">
        {destinos.length > 0 && <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Mudar para</DropdownMenuLabel>}
        {destinos.map((id) => <DropdownMenuItem key={id} className="min-h-10" onSelect={() => mover(c, id)}>{ehEncontro(id) ? `${id[1]}. ` : ""}{PASSOS[id].titulo}</DropdownMenuItem>)}
        {destinos.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem className="min-h-10" asChild><Link to={`/app/parceiros/${c.parceiro_id}`}>Ver o cadastro</Link></DropdownMenuItem>
        {!antes && c.coluna !== "concluido" && <DropdownMenuItem className="min-h-10" onSelect={() => abrir({ tipo: "pausar", c })}>Pausar</DropdownMenuItem>}
        {antes && c.origem !== "elite" && <DropdownMenuItem className="min-h-10 text-destructive focus:text-destructive" onSelect={() => abrir({ tipo: "apagar", c })}>Apagar do quadro</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Perto() {
  const perto = usePertoDoElite();
  if (perto.isPending) return <Bloco className="h-48" />;
  if (perto.isError) return <ErroCarga erro={perto.error} aoTentar={() => perto.refetch()} />;
  const { parceiros, meta_contratos: mc, meta_carteira: mb } = perto.data;
  if (!parceiros.length) return null;
  return (
    <section>
      <GrupoLinhas titulo="Mais perto do Elite">
        {parceiros.map((p) => (
          <Linha key={p.id} to={`/app/parceiros/${p.id}`} frente={<AvatarEmpresa nome={p.nome} caminho={p.logo} className="!border-border" />} titulo={p.nome}
            detalhe={`${p.contratos} de ${mc} contratos. ${p.carteira === null ? "Carteira não informada" : p.carteira >= mb ? "Carteira completa" : `${p.carteira} de ${mb} empresas no perfil`}.`} />
        ))}
      </GrupoLinhas>
      <p className="mt-2 px-1 text-[0.8125rem] leading-snug text-muted-foreground">O Elite pede {mc} clientes indicados que fecharam com a Wise e uma carteira com {mb} empresas no perfil. Ao chegar lá, a empresa entra na fila sozinha.</p>
    </section>
  );
}
