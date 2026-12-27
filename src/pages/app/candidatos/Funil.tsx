import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AprovarCadastro, modoDe, useEmpresasDoGrupo } from "@/components/cadastros/AprovarCadastro";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { DetalheCadastro, type CadastroCompleto } from "@/components/config/DetalheCadastro";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { CartaoMovel, QuadroMovel } from "@/components/kit/QuadroMovel";
import { BotaoGrupo, useGruposDasEmpresas } from "@/components/mensagens/BotaoGrupo";
import { NovoParceiroDialog } from "@/components/parceiros/NovoParceiroDialog";
import { useTrocaEtapa } from "@/components/parceiros/SeletorEtapa";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toastErro } from "@/lib/erros";
import { data, haQuanto, hojeISO } from "@/lib/formato";
import { MODELOS_FUNIL, ORDEM_MODELOS, colunaNoModelo, mover, type ColunaFunil, type EntradaFunil, type EtapaEntrada, type ModeloFunil } from "@/lib/funil";
import { numeroWhatsApp } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

// Pergunta da tela: quem está entrando no programa, em que pé está e o que falta para cada empresa seguir?
// Um quadro por tipo de empresa (src/lib/funil.ts). Até o acesso, a Wise move o cartão; depois, ele anda com o que a empresa faz no portal.
const Linha = z.object({
  tipo: z.enum(["cadastro", "empresa"]), id: z.string(), nome: z.string(), logo_caminho: z.string().nullable(), modelo: z.enum(["parceiro", "instituicao", "cliente", "comunidade"]),
  coluna: z.string(), etapa: z.string(), situacao: z.enum(["andando", "pausa", "saiu"]), desde: z.string().nullable(), contato: z.string().nullable(), email: z.string().nullable(),
  whatsapp: z.string().nullable(), campanha: z.string().nullable(), responsavel: z.string().nullable(), passo: z.string().nullable(), passo_data: z.string().nullable(),
  nutricao_ate: z.string().nullable(), motivo_perda: z.string().nullable(), conta_criada: z.boolean(), pode_apagar: z.boolean(),
});
const CHAVE = ["parceiros", "funil-entrada"];
const haDias = (d: string | null) => (d ? (Date.now() - Date.parse(d)) / 86_400_000 : 0);

function useFunil(ligado: boolean) {
  return useQuery({
    queryKey: CHAVE, enabled: ligado,
    queryFn: async () => {
      const { data: r, error } = await supabase.rpc("funil_entrada" as any);
      if (error) throw error;
      return z.array(Linha).parse(r) as EntradaFunil[];
    },
  });
}
function useCadastro(id: string | null) {
  return useQuery({
    queryKey: ["cadastro", id], enabled: !!id,
    queryFn: async () => {
      const { data: c, error } = await supabase.from("cadastros_landing").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return c as unknown as (CadastroCompleto & { status: string; observacao: string | null }) | null;
    },
  });
}

function Ajuda({ e }: { e: EtapaEntrada }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      <p><strong className="block font-semibold">O que já aconteceu</strong>{e.chegou}</p>
      <p><strong className="block font-semibold">{e.fim ? "E agora" : "O que falta"}</strong>{e.falta}</p>
      {e.passa && <p className="text-muted-foreground">Passa para a próxima quando {e.passa}.{e.fixa ? " O portal move sozinho." : ""}</p>}
      {e.fim && <p className="text-muted-foreground">Sai do quadro depois de 45 dias.</p>}
    </div>
  );
}

function mensagemPara(x: EntradaFunil, quem: string) {
  const nome = x.contato?.trim().split(/\s+/)[0];
  const ola = `Olá${nome ? `, ${nome}` : ""}! Aqui é ${quem}, da Wise Makers.`;
  if (x.tipo === "empresa") return ola;
  return x.modelo === "parceiro" ? `${ola} Vi que a ${x.nome} se cadastrou no Wise Partners. Posso explicar em poucos minutos como funciona?`
    : `${ola} Recebi o cadastro da ${x.nome} no Wise Partners. Vou conferir e já mando o acesso.`;
}

export default function Funil() {
  const { isParcerias, perfil } = useAuth();
  const [params, setParams] = useSearchParams();
  const navegar = useNavigate();
  const qc = useQueryClient();
  const q = useFunil(isParcerias);
  const grupoWise = useEmpresasDoGrupo();
  const [novo, setNovo] = useState(false);
  const [busca, setBusca] = useState("");
  const [aprovar, setAprovar] = useState<CadastroCompleto | null>(null);
  const [apagar, setApagar] = useState<EntradaFunil | null>(null);
  const aberto = params.get("id");
  const cadastro = useCadastro(aberto);
  // Mudança já feita na tela e ainda não confirmada pelo banco: o cartão muda na hora e volta se a regra recusar
  const [movidos, setMovidos] = useState<Record<string, ColunaFunil>>({});
  useEffect(() => setMovidos({}), [q.data]);
  const [indo, setIndo] = useState<ColunaFunil>("chegou");
  const troca = useTrocaEtapa((id, etapa) => setMovidos((m) => { const n = { ...m }; if (etapa) n[id] = indo; else delete n[id]; return n; }));

  const modelo = (ORDEM_MODELOS.find((m) => m === params.get("tipo")) ?? "parceiro") as ModeloFunil;
  const todas = useMemo(() => q.data ?? [], [q.data]);
  const grupos = useGruposDasEmpresas(useMemo(() => todas.filter((x) => x.tipo === "empresa" && x.situacao === "andando").map((x) => x.id), [todas]), isParcerias);
  const termo = busca.trim().toLowerCase();
  const doModelo = todas.filter((x) => x.modelo === modelo && (!termo || [x.nome, x.contato, x.email].some((t) => t?.toLowerCase().includes(termo))));
  const etapas = MODELOS_FUNIL[modelo].etapas;
  const andando = doModelo.filter((x) => x.situacao === "andando");
  const pausa = doModelo.filter((x) => x.situacao === "pausa"), saiu = doModelo.filter((x) => x.situacao === "saiu");
  const quantos = (m: ModeloFunil) => todas.filter((x) => x.modelo === m && x.situacao === "andando" && x.coluna === "chegou").length;

  const mudarParam = (chave: string, v: string | null) => { const p = new URLSearchParams(params); if (v) p.set(chave, v); else p.delete(chave); setParams(p, { replace: true }); };
  const recarregar = () => { for (const k of [CHAVE, ["cadastro"], ["config", "landing"]]) qc.invalidateQueries({ queryKey: k }); };

  const noCadastro = useMutation({
    mutationFn: async ({ id, campos }: { id: string; campos: { status?: string; observacao?: string | null } }) => {
      const { error } = await supabase.from("cadastros_landing").update({ ...campos, atualizado_em: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onError: (e) => { setMovidos({}); toastErro(e); },
    onSettled: recarregar,
  });
  const remover = useMutation({
    mutationFn: async (x: EntradaFunil) => {
      const { error } = await supabase.rpc((x.tipo === "cadastro" ? "cadastro_apagar" : "empresa_apagar") as any, { p_id: x.id });
      if (error) throw error;
    },
    onSuccess: (_, x) => { toast.success(`${x.nome} foi apagada.`); setApagar(null); recarregar(); qc.invalidateQueries({ queryKey: ["parceiros"] }); },
    onError: (e) => { setApagar(null); toastErro(e); },
  });

  async function abrirAprovacao(x: EntradaFunil) {
    if (x.tipo === "empresa") return navegar(`/app/usuarios?empresa=${x.id}`);
    const { data: c, error } = await supabase.from("cadastros_landing").select("*").eq("id", x.id).maybeSingle();
    if (error || !c) return toastErro(error ?? new Error("Cadastro não encontrado."));
    setAprovar(c as unknown as CadastroCompleto);
  }
  const escolherEtapa = (x: EntradaFunil, etapa: string) => troca.escolher({ id: x.id, etapa: x.etapa, nome_fantasia: x.nome, motivo_perda: x.motivo_perda }, etapa);
  function levar(x: EntradaFunil, destino: string) {
    const m = mover(x, destino as ColunaFunil);
    if (m.faz === "nada") return toast.message(m.motivo);
    if (m.faz === "aprovar") return void abrirAprovacao(x);
    if (m.faz === "situacao") { setMovidos((v) => ({ ...v, [x.id]: destino as ColunaFunil })); return noCadastro.mutate({ id: x.id, campos: { status: m.situacao } }); }
    setIndo(destino as ColunaFunil);
    escolherEtapa(x, m.etapa);
  }
  const semInteresse = (x: EntradaFunil) => (x.tipo === "cadastro" ? noCadastro.mutate({ id: x.id, campos: { status: "descartado" } }) : escolherEtapa(x, "sem_interesse"));
  const voltar = (x: EntradaFunil) => (x.tipo === "cadastro" ? noCadastro.mutate({ id: x.id, campos: { status: "contatado" } }) : (setIndo("chamado"), escolherEtapa(x, "contato_feito")));
  const quem = perfil?.nome?.trim().split(/\s+/)[0] ?? "a equipe";
  const whats = (x: EntradaFunil) => { const n = numeroWhatsApp(x.whatsapp); return n ? `https://wa.me/${n}?text=${encodeURIComponent(mensagemPara(x, quem))}` : null; };
  const aoChamar = (x: EntradaFunil) => { if (x.tipo === "cadastro" && x.etapa === "fila") noCadastro.mutate({ id: x.id, campos: { status: "contatado" } }); };

  function Menu({ x }: { x: EntradaFunil }) {
    const naMao = !etapas.find((e) => e.id === colunaNoModelo(x.modelo, x.coluna))?.fixa;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-9 rounded-full" aria-label={`Ações de ${x.nome}`}><MoreHorizontal aria-hidden /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          {x.situacao !== "andando" ? <DropdownMenuItem onSelect={() => voltar(x)}>Voltar para o quadro</DropdownMenuItem> : naMao && (
            <>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Mover para</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {etapas.filter((e) => !e.fixa && e.id !== colunaNoModelo(x.modelo, x.coluna)).map((e) => <DropdownMenuItem key={e.id} onSelect={() => levar(x, e.id)}>{e.titulo}</DropdownMenuItem>)}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem onSelect={() => void abrirAprovacao(x)}>Criar o acesso</DropdownMenuItem>
            </>
          )}
          {x.tipo === "empresa" && x.situacao === "andando" && <DropdownMenuItem asChild><Link to={`/app/preparar?empresa=${x.id}`}>Preparar para o Claude</Link></DropdownMenuItem>}
          {x.situacao === "andando" && (
            <>
              <DropdownMenuSeparator />
              {x.tipo === "empresa" && naMao && <DropdownMenuItem onSelect={() => escolherEtapa(x, "nutricao")}>Deixar para depois</DropdownMenuItem>}
              {naMao && <DropdownMenuItem onSelect={() => semInteresse(x)}>Sem interesse</DropdownMenuItem>}
            </>
          )}
          {x.pode_apagar && <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setApagar(x)}>Apagar</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  function Cartao({ x, solto }: { x: EntradaFunil; solto?: boolean }) {
    const atrasado = !!x.passo_data && x.passo_data < hojeISO();
    const grupo = grupos.data?.get(x.id) ?? [];
    const link = whats(x);
    const miolo = (
      <>
        <AvatarEmpresa nome={x.nome} caminho={x.logo_caminho} className="rounded-[12px]" />
        <span className="mt-2.5 line-clamp-2 break-words pr-1 text-[0.9375rem] font-semibold leading-tight tracking-[-0.012em]">{x.nome}</span>
        {x.contato && <span className="mt-0.5 block truncate text-[0.8125rem] text-muted-foreground">{x.contato}</span>}
        <span className="mt-1.5 block text-[0.8125rem] leading-snug text-muted-foreground">{x.desde ? `Aqui ${haQuanto(x.desde)}` : "Sem data"}</span>
        {x.passo && <span className={cn("mt-1.5 line-clamp-2 text-[0.8125rem] leading-snug", atrasado && "font-medium text-warning")}>{x.passo}{x.passo_data ? `, até ${data(x.passo_data)}` : ""}</span>}
      </>
    );
    const classe = "block w-full rounded-[18px] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
    return (
      <CartaoMovel aviso={x.coluna === "chegou" && haDias(x.desde) > 2} menu={solto ? undefined : <Menu x={x} />}
        corpo={x.tipo === "empresa" ? <Link to={`/app/parceiros/${x.id}`} draggable={false} className={classe}>{miolo}</Link>
          : <button type="button" onClick={() => mudarParam("id", x.id)} className={classe}>{miolo}</button>}
        rodape={solto ? undefined : grupo.length ? <BotaoGrupo grupos={grupo} />
          : link ? <a href={link} target="_blank" rel="noreferrer" onClick={() => aoChamar(x)} className="flex min-h-9 items-center gap-1.5 rounded-[8px] font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MessageCircle className="size-4" aria-hidden /> Chamar no WhatsApp</a> : undefined} />
    );
  }

  const Fora = ({ x, texto }: { x: EntradaFunil; texto: string }) => (
    <li className="flex items-center gap-3 py-2.5">
      <AvatarEmpresa nome={x.nome} caminho={x.logo_caminho} tamanho="sm" />
      <span className="min-w-0 flex-1"><span className="block truncate font-medium text-foreground">{x.nome}</span><span className="block truncate text-[0.8125rem]">{texto}</span></span>
      <Menu x={x} />
    </li>
  );

  if (!isParcerias) return <div><Cabecalho titulo="Funil" /><Vazio titulo="Sem permissão">Só a Gestão acompanha a entrada das empresas.</Vazio></div>;
  const det = aberto ? cadastro.data ?? null : null;
  return (
    <div>
      <Cabecalho titulo="Funil" descricao="Quem está entrando no programa, e o que falta para cada empresa seguir?"
        acoes={<Button onClick={() => setNovo(true)}><Plus /> Incluir empresa</Button>} />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Tipo de empresa" className="relative -mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {ORDEM_MODELOS.map((m) => {
            const n = quantos(m), ativo = m === modelo;
            return (
              <button key={m} type="button" aria-pressed={ativo} onClick={() => mudarParam("tipo", m === "parceiro" ? null : m)}
                className={cn("pressionavel flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  ativo ? "border-transparent bg-foreground text-background" : "border-border bg-card hover:bg-muted/60")}>
                {MODELOS_FUNIL[m].nome}{n > 0 && <span className="tabular-nums opacity-70">{n}<span className="sr-only"> para chamar</span></span>}
              </button>
            );
          })}
        </div>
        <Input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar empresa ou contato" aria-label="Buscar no funil" className="min-h-11 lg:w-72" />
      </div>
      {q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} /> : q.isLoading ? <Carregando texto="Carregando o funil" /> : (
        <>
          <p className="mb-4 text-[0.9375rem] text-muted-foreground">{MODELOS_FUNIL[modelo].explica}.</p>
          {!andando.length && <p role="status" className="mb-4 rounded-[14px] bg-muted px-4 py-3 text-sm">{termo ? `Ninguém com "${busca.trim()}" neste quadro.` : "Ninguém entrando por aqui agora. Quem se cadastrar pela página aparece na primeira coluna."}</p>}
          <QuadroMovel rotulo={`Funil: ${MODELOS_FUNIL[modelo].nome}`} chave={(x) => x.id} nome={(x) => x.nome}
            podeMover={(x) => !etapas.find((e) => e.id === colunaNoModelo(x.modelo, x.coluna))?.fixa} aoMover={levar}
            colunas={etapas.map((e) => ({ id: e.id, titulo: e.titulo, fixa: e.fixa && e.id !== "acesso", ajuda: <Ajuda e={e} />, itens: andando.filter((x) => (movidos[x.id] ?? colunaNoModelo(x.modelo, x.coluna)) === e.id) }))}
            cartao={(x, solto) => <Cartao x={x} solto={solto} />} />
          {(pausa.length > 0 || saiu.length > 0) && (
            <Dobras className="mt-6">
              {pausa.length > 0 && <Dobra titulo={`Para depois (${pausa.length})`}><ul className="divide-y divide-border">{pausa.map((x) => <Fora key={x.id} x={x} texto={x.nutricao_ate ? `Volta em ${data(x.nutricao_ate)}` : "Sem data para voltar"} />)}</ul></Dobra>}
              {saiu.length > 0 && <Dobra titulo={`Sem interesse (${saiu.length})`}><ul className="divide-y divide-border">{saiu.map((x) => <Fora key={x.id} x={x} texto={x.motivo_perda ?? `Saiu ${haQuanto(x.desde)}`} />)}</ul></Dobra>}
            </Dobras>
          )}
        </>
      )}

      <DetalheCadastro c={det} fechar={() => mudarParam("id", null)} grupo={(ids) => (ids ?? []).map((id) => grupoWise.data?.find((g) => g.id === id)?.nome).filter(Boolean).join(" e ")}
        acoes={det && ["fila", "contatado", "reuniao_marcada"].includes(det.status) ? (
          <>
            <Button className="min-h-11 w-full" onClick={() => { setAprovar(det); mudarParam("id", null); }}>{modoDe(det) === "parceiro" ? "Aprovar e criar o acesso" : "Criar o acesso"}</Button>
            <div className="space-y-1.5">
              <Label htmlFor="det-obs">Observação</Label>
              <Textarea id="det-obs" key={det.id} defaultValue={det.observacao ?? ""} rows={2}
                onBlur={(e) => e.target.value !== (det.observacao ?? "") && noCadastro.mutate({ id: det.id, campos: { observacao: e.target.value.trim() || null } })} />
            </div>
          </>
        ) : undefined} />
      <AprovarCadastro cadastro={aprovar} fechar={() => setAprovar(null)} aoAprovar={() => { recarregar(); qc.invalidateQueries({ queryKey: ["parceiros"] }); }} />
      <AlertDialog open={!!apagar} onOpenChange={(v) => !v && setApagar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar {apagar?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              {apagar?.tipo === "cadastro" ? "O cadastro some do portal e não volta." : "A ficha, os contatos, as tarefas e a conta desta empresa somem do portal e não voltam."} Se ela só não quer agora, escolha Sem interesse.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={remover.isPending} onClick={(e) => { e.preventDefault(); if (apagar) remover.mutate(apagar); }}>Apagar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {troca.dialogos}
      <NovoParceiroDialog aberto={novo} onOpenChange={setNovo} />
    </div>
  );
}
