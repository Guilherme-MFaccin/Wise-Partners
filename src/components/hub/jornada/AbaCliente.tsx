import { useId, useState } from "react";
import { Check, ImageDown, KeyRound, ListPlus, Loader2, MessageSquareWarning, Pencil, Plus, RotateCcw, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { data as dataCurta, hojeISO, semTravessao } from "@/lib/formato";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { siglaConta } from "@/lib/hub/contas";
import { cn } from "@/lib/utils";
import {
  agrupar, useAcessoClienteDoLead, useBuscarLogo, useConferirDado, useCriarAcessoCliente, useDadosPedidos, useListaPadrao, useRemoverItem, useSalvarItem,
  type DadoPedido, type NovoItem,
} from "./dados";
import { ArquivosDoItem, SeloStatusDado } from "./ListaDados";
import { EsqueletoCartoes } from "@/components/hub/empresa/Partes";

// Aba Cliente do lead (13/12/2026): a conta do cliente no portal e a lista de dados pedidos.
// Pergunta: "O cliente já tem acesso ao portal, e o que ele mandou dos dados que a Wise pediu?"
// A equipe cria o acesso (e-mail e senha provisória), monta a lista (padrão do roteiro ou item a item) e confere cada envio.

export function AbaCliente({ indicacaoId, cliente, podeEditar }: { indicacaoId: string; cliente: string; podeEditar: boolean }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="order-2 min-w-0 lg:order-1"><DadosDoLead indicacaoId={indicacaoId} cliente={cliente} podeEditar={podeEditar} /></div>
      <aside className="order-1 min-w-0 lg:order-2"><AcessoPortal indicacaoId={indicacaoId} cliente={cliente} podeEditar={podeEditar} /></aside>
    </div>
  );
}

// ------------------------------------------------------------------ acesso ao portal
// 22/12/2026 (migração 90): a primeira conta é a principal (com o nome da empresa, vê a Equipe e as tarefas de todas);
// as seguintes são contas de unidade, com o nome "<Cidade> <Empresa>" para cada uma ser reconhecida no quadro pelas
// 7 primeiras letras. Toda conta nasce com a logo da empresa como foto.
// 01/2027 (migração 113): o prazo é da consultoria, 6 meses depois do começo do plano, e vale para todas as contas. A data por conta é opcional.

function AcessoPortal({ indicacaoId, cliente, podeEditar }: { indicacaoId: string; cliente: string; podeEditar: boolean }) {
  const id = useId();
  const q = useAcessoClienteDoLead(indicacaoId);
  const criar = useCriarAcessoCliente();
  const buscarLogo = useBuscarLogo();
  const [abrir, setAbrir] = useState(false);
  const [nome, setNome] = useState("");
  const [unidade, setUnidade] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [ate, setAte] = useState("");
  const contas = q.data?.contas ?? [];
  const empresa = q.data?.empresa?.trim() || cliente;
  const temPrincipal = contas.some((c) => c.principal);
  const principal = !temPrincipal;
  const nomeConta = principal ? (nome.trim() || empresa) : unidade.trim() ? `${unidade.trim()} ${empresa}` : "";
  const mostrarForm = podeEditar && (abrir || (!q.isLoading && !contas.length));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const dataOk = !ate || ate >= hojeISO();

  function limpar() { setAbrir(false); setNome(""); setUnidade(""); setEmail(""); setSenha(""); setAte(""); }

  return (
    <section aria-labelledby={`${id}-t`} className={cn(CLASSE_CARD, "space-y-4 p-4")}>
      <div className="flex items-start gap-3">
        <AvatarEmpresa nome={empresa} caminho={q.data?.logo_caminho ?? null} tamanho="md" />
        <div className="min-w-0">
          <h2 id={`${id}-t`} className="font-semibold">Acesso ao portal</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Com a conta, {cliente} acompanha o diagnóstico, manda os dados pedidos e vê o plano quando ele for publicado.
          </p>
        </div>
      </div>
      {podeEditar && q.data?.empresa_id && !q.data.logo_caminho && (
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1">Sem logo ainda. As contas usam a logo da empresa como foto.</span>
          <Button type="button" variant="outline" size="sm" disabled={buscarLogo.isPending}
            onClick={() => buscarLogo.mutate(q.data!.empresa_id!, {
              onSuccess: (r) => toast[r.situacao === "achou" ? "success" : "info"](
                r.situacao === "achou" ? "Logo encontrada no site e aplicada às contas."
                  : r.situacao === "sem_site" ? "A empresa não tem site cadastrado nem e-mail com domínio próprio."
                  : r.situacao === "site_fora" ? `O site ${r.site ?? ""} não respondeu.`
                  : "Não achamos uma logo no site. Peça o arquivo ao cliente."),
            })}>
            {buscarLogo.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <ImageDown aria-hidden />}Buscar no site
          </Button>
        </div>
      )}
      {q.isLoading ? <div className="h-16 animate-pulse rounded-[10px] bg-muted motion-reduce:animate-none" aria-busy="true" aria-label="Carregando" />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : contas.length > 0 && (
          <ul className="divide-y divide-border text-sm">
            {contas.map((c) => (
              <li key={c.id} className="py-2.5 first:pt-0 last:pb-0">
                <p className="truncate font-medium">{c.nome}</p>
                <p className="truncate text-xs text-muted-foreground">{c.email}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {c.principal ? <Pilula tom="menta">Principal</Pilula> : <Pilula>Unidade</Pilula>}
                  {!c.ativo && <Pilula tom="perigo">Desativada</Pilula>}
                  {c.acesso_ate && <Pilula tom={c.acesso_ate < hojeISO() ? "perigo" : "neutro"}>Até {dataCurta(c.acesso_ate)}</Pilula>}
                  {c.ultimo_acesso ? <Pilula tom="menta">Entrou em {dataCurta(c.ultimo_acesso)}</Pilula> : <Pilula>Ainda não entrou</Pilula>}
                  {c.senha_provisoria && <Pilula tom="alerta">Senha provisória</Pilula>}
                </div>
              </li>
            ))}
          </ul>
        )}

      {mostrarForm ? (
        <form className="space-y-3 border-t border-border pt-4 first:border-t-0 first:pt-0" onSubmit={(e) => {
          e.preventDefault();
          criar.mutate({ indicacaoId, nome: nomeConta, email: email.trim().toLowerCase(), senha, principal, ate: ate || null }, {
            onSuccess: () => { toast.success(`Acesso de ${nomeConta} criado. Passe o e-mail e a senha provisória para quem vai usar.`); limpar(); },
          });
        }}>
          <div>
            <h3 className="text-sm font-semibold">{principal ? "Conta principal" : "Conta de unidade"}</h3>
            <p className="text-xs text-muted-foreground">
              {principal ? "Vê a Equipe e as tarefas de todas as contas da empresa." : "Vê e conclui só as tarefas dela e as da empresa toda."}
            </p>
          </div>
          {principal ? (
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-nome`}>Nome da conta</Label>
              <Input id={`${id}-nome`} value={nome} placeholder={empresa} maxLength={120} autoComplete="off" onChange={(e) => setNome(semTravessao(e.target.value))} />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-unidade`}>Cidade ou unidade</Label>
              <Input id={`${id}-unidade`} value={unidade} placeholder="Ex.: Sarandi" maxLength={60} autoComplete="off" onChange={(e) => setUnidade(semTravessao(e.target.value))} />
              <p className="text-xs text-muted-foreground">
                {nomeConta ? <>A conta se chama <span className="text-foreground">{nomeConta}</span> e aparece como <span className="text-foreground">{siglaConta(nomeConta)}</span> no quadro.</>
                  : "O que diferencia esta conta das outras. Vem antes do nome da empresa."}
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-email`}>E-mail (é o login)</Label>
            <Input id={`${id}-email`} type="email" inputMode="email" value={email} autoComplete="off" onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-senha`}>Senha provisória</Label>
              <Input id={`${id}-senha`} value={senha} minLength={6} autoComplete="new-password" onChange={(e) => setSenha(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-ate`}>Encerrar antes, em <span className="font-normal text-muted-foreground">(opcional)</span></Label>
              <Input id={`${id}-ate`} type="date" value={ate} min={hojeISO()} onChange={(e) => setAte(e.target.value)} aria-invalid={!dataOk} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Senha com pelo menos 6 caracteres; no primeiro acesso, o portal pede a troca. Sem data, a conta vale durante a consultoria: 6 meses a partir da publicação do plano.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!nomeConta || !emailOk || senha.length < 6 || !dataOk || criar.isPending}>
              {criar.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <KeyRound aria-hidden />}Criar acesso
            </Button>
            {contas.length > 0 && <Button type="button" variant="ghost" onClick={limpar}>Cancelar</Button>}
          </div>
        </form>
      ) : podeEditar && contas.length > 0 && (
        <Button variant="outline" size="sm" onClick={() => setAbrir(true)}><UserPlus aria-hidden />{temPrincipal ? "Criar conta de unidade" : "Criar conta principal"}</Button>
      )}
      {!podeEditar && !contas.length && !q.isLoading && <p className="text-sm text-muted-foreground">O cliente ainda não tem conta no portal.</p>}
    </section>
  );
}

// ------------------------------------------------------------------ dados pedidos
function DadosDoLead({ indicacaoId, cliente, podeEditar }: { indicacaoId: string; cliente: string; podeEditar: boolean }) {
  const q = useDadosPedidos(indicacaoId);
  const padrao = useListaPadrao();
  const [novo, setNovo] = useState(false);
  const itens = q.data ?? [];
  const n = (s: DadoPedido["status"][]) => itens.filter((i) => s.includes(i.status)).length;
  const grupos = agrupar(itens);

  return (
    <section aria-labelledby="dados-lead" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 id="dados-lead" className="text-lg font-semibold leading-tight">Dados pedidos</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">
            O que {cliente} vê na aba Diagnóstico do portal. A cada envio, quem cuida do lead é avisado no sino.
          </p>
        </div>
        {podeEditar && itens.length > 0 && <Button variant="outline" size="sm" className="shrink-0" onClick={() => setNovo(true)}><Plus aria-hidden />Adicionar item</Button>}
      </div>

      {q.isLoading ? <EsqueletoCartoes linhas={2} />
        : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : !itens.length ? (
          <div className="rounded-[14px] border border-dashed border-border p-6">
            <h3 className="font-semibold">Nenhum item pedido ainda</h3>
            <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">
              Quando o lead chega em Coleta de dados, a lista padrão do roteiro entra sozinha. Dá para usar a lista padrão agora ou montar item a item.
            </p>
            {podeEditar && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => padrao.mutate(indicacaoId, { onSuccess: (k) => toast.success(k ? `${k} itens na lista.` : "O roteiro ativo não tem bloco de dados.") })} disabled={padrao.isPending}>
                  {padrao.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <ListPlus aria-hidden />}Usar a lista padrão
                </Button>
                <Button variant="outline" onClick={() => setNovo(true)}><Plus aria-hidden />Adicionar item</Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Contagem rotulo="Faltam" valor={n(["pendente"])} />
              <Contagem rotulo="Para conferir" valor={n(["enviado", "nao_tem"])} destaque={n(["enviado", "nao_tem"]) > 0} />
              <Contagem rotulo="Pedido ajuste" valor={n(["ajustar"])} />
              <Contagem rotulo="Conferidos" valor={n(["recebido"])} />
            </dl>
            {grupos.map((g) => (
              <section key={g.nome ?? "sem-grupo"} aria-label={g.nome ?? "Itens"} className={cn(CLASSE_CARD, "p-4")}>
                {(g.nome || grupos.length > 1) && <h3 className="mb-3 font-semibold">{g.nome ?? "Outros"}</h3>}
                <ul className="divide-y divide-border">
                  {g.itens.map((i) => <ItemWise key={i.id} item={i} podeEditar={podeEditar} grupos={grupos.map((x) => x.nome).filter(Boolean) as string[]} />)}
                </ul>
              </section>
            ))}
          </>
        )}

      {novo && podeEditar && (
        <FormItem indicacaoId={indicacaoId} grupos={grupos.map((x) => x.nome).filter(Boolean) as string[]}
          ordem={(itens.at(-1)?.ordem ?? 0) + 1} aoFechar={() => setNovo(false)} />
      )}
    </section>
  );
}

function Contagem({ rotulo, valor, destaque }: { rotulo: string; valor: number; destaque?: boolean }) {
  return (
    <div className={cn("rounded-[10px] px-3 py-2", destaque ? "bg-primary/10" : "bg-muted/50")}>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="text-lg font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

function ItemWise({ item, podeEditar, grupos }: { item: DadoPedido; podeEditar: boolean; grupos: string[] }) {
  const id = useId();
  const conferir = useConferirDado();
  const remover = useRemoverItem();
  const [ajuste, setAjuste] = useState(false);
  const [comentario, setComentario] = useState(item.comentario_wise ?? "");
  const [editando, setEditando] = useState(false);
  const [apagar, setApagar] = useState(false);
  const chegou = item.status === "enviado" || item.status === "nao_tem";

  if (editando) {
    return <li className="py-3"><FormItem indicacaoId={item.indicacao_id} item={item} grupos={grupos} aoFechar={() => setEditando(false)} /></li>;
  }
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium leading-snug">{item.titulo}</p>
          {item.ajuda && <p className="mt-0.5 text-xs text-muted-foreground">{item.ajuda}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {item.essencial && <Pilula tom="alerta">Essencial</Pilula>}
          <SeloStatusDado status={item.status} />
        </div>
      </div>
      {(item.resposta || item.arquivos.length > 0) && (
        <div className="mt-2 space-y-2 rounded-[10px] bg-muted/50 p-3">
          {item.resposta && <p className="whitespace-pre-line text-sm">{item.status === "nao_tem" ? `Não tem: ${item.resposta}` : item.resposta}</p>}
          <ArquivosDoItem arquivos={item.arquivos} />
          {item.enviado_em && <p className="text-xs text-muted-foreground">Enviado em {dataCurta(item.enviado_em)}</p>}
        </div>
      )}
      {item.status === "ajustar" && item.comentario_wise && !ajuste && (
        <p className="mt-2 text-sm"><span className="text-muted-foreground">Ajuste pedido: </span>{item.comentario_wise}</p>
      )}
      {ajuste ? (
        <form className="mt-3 space-y-2" onSubmit={(e) => {
          e.preventDefault();
          conferir.mutate({ id: item.id, status: "ajustar", comentario }, { onSuccess: () => { setAjuste(false); toast.success("Ajuste pedido. A empresa foi avisada."); } });
        }}>
          <Label htmlFor={`${id}-aj`}>O que falta ou precisa mudar</Label>
          <Textarea id={`${id}-aj`} rows={2} maxLength={2000} value={comentario} autoFocus onChange={(e) => setComentario(semTravessao(e.target.value))}
            placeholder="Por exemplo: faltou o ano de 2025, mande separado por vendedor" />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={!comentario.trim() || conferir.isPending}>Pedir ajuste</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAjuste(false)}>Cancelar</Button>
          </div>
        </form>
      ) : podeEditar && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {item.status !== "recebido" && (
            <Button size="sm" variant={chegou ? "default" : "outline"} disabled={conferir.isPending}
              onClick={() => conferir.mutate({ id: item.id, status: "recebido" }, { onSuccess: () => toast.success("Marcado como conferido.") })}>
              <Check aria-hidden />Conferido
            </Button>
          )}
          {item.status !== "ajustar" && item.status !== "pendente" && (
            <Button size="sm" variant="outline" onClick={() => setAjuste(true)}><MessageSquareWarning aria-hidden />Pedir ajuste</Button>
          )}
          {item.status !== "pendente" && (
            <Button size="sm" variant="ghost" disabled={conferir.isPending} onClick={() => conferir.mutate({ id: item.id, status: "pendente" })}>
              <RotateCcw aria-hidden />Voltar a faltar
            </Button>
          )}
          <span className="ml-auto flex gap-1">
            <Button size="icon" variant="ghost" aria-label={`Editar ${item.titulo}`} onClick={() => setEditando(true)}><Pencil aria-hidden /></Button>
            <Button size="icon" variant="ghost" aria-label={`Tirar ${item.titulo} da lista`} onClick={() => setApagar(true)}><Trash2 aria-hidden /></Button>
          </span>
        </div>
      )}
      <AlertDialog open={apagar} onOpenChange={setApagar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tirar este item da lista?</AlertDialogTitle>
            <AlertDialogDescription>
              {item.arquivos.length ? `A resposta e ${item.arquivos.length === 1 ? "o arquivo enviado" : `os ${item.arquivos.length} arquivos enviados`} também saem. ` : ""}A empresa deixa de ver o item.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter</AlertDialogCancel>
            <AlertDialogAction onClick={() => remover.mutate(item)}>Tirar da lista</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function FormItem({ indicacaoId, item, grupos, ordem, aoFechar }: {
  indicacaoId: string; item?: DadoPedido; grupos: string[]; ordem?: number; aoFechar: () => void;
}) {
  const id = useId();
  const salvar = useSalvarItem();
  const [v, setV] = useState<NovoItem>({ grupo: item?.grupo ?? grupos.at(-1) ?? null, titulo: item?.titulo ?? "", ajuda: item?.ajuda ?? "", essencial: item?.essencial ?? false });
  return (
    <form className={cn(CLASSE_CARD, "space-y-3 p-4")} onSubmit={(e) => {
      e.preventDefault();
      salvar.mutate({ indicacaoId, id: item?.id, ordem, item: { ...v, grupo: v.grupo?.trim() || null, titulo: v.titulo.trim(), ajuda: v.ajuda?.trim() || null } },
        { onSuccess: () => { toast.success(item ? "Item atualizado." : "Item adicionado. A empresa já vê no portal."); aoFechar(); } });
    }}>
      <h3 className="font-semibold">{item ? "Editar item" : "Novo item"}</h3>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-t`}>O que a empresa precisa mandar</Label>
          <Input id={`${id}-t`} value={v.titulo} maxLength={300} autoFocus onChange={(e) => setV({ ...v, titulo: semTravessao(e.target.value) })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-g`}>Grupo</Label>
          <Input id={`${id}-g`} list={`${id}-gl`} value={v.grupo ?? ""} maxLength={80} placeholder="Por exemplo: Vendas"
            onChange={(e) => setV({ ...v, grupo: semTravessao(e.target.value) })} />
          <datalist id={`${id}-gl`}>{grupos.map((g) => <option key={g} value={g} />)}</datalist>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-a`}>Explicação para a empresa (opcional)</Label>
        <Textarea id={`${id}-a`} rows={2} maxLength={1000} value={v.ajuda ?? ""} onChange={(e) => setV({ ...v, ajuda: semTravessao(e.target.value) })}
          placeholder="Período, formato, de onde tirar" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={v.essencial} onCheckedChange={(c) => setV({ ...v, essencial: c === true })} />Essencial para montar o plano
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={!v.titulo.trim() || salvar.isPending}>{salvar.isPending && <Loader2 className="animate-spin" aria-hidden />}Salvar</Button>
        <Button type="button" variant="ghost" onClick={aoFechar}>Cancelar</Button>
      </div>
    </form>
  );
}
