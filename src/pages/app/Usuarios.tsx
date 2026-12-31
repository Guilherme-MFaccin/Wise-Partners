import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Eye, Loader2, MoreHorizontal, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { useLinkExemplo } from "@/components/paginas/dados";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConvidarUsuarioDialog } from "@/components/usuarios/ConvidarUsuarioDialog";
import { EditarUsuarioDialog, type UsuarioLinha } from "@/components/usuarios/EditarUsuarioDialog";
import { RedefinirSenhaDialog } from "@/components/usuarios/RedefinirSenhaDialog";
import { ok, toastErro } from "@/lib/erros";
import { data, dataHora, haQuanto } from "@/lib/formato";
import { PAPEIS, rotulo } from "@/lib/rotulos";
import { useVerComo } from "@/lib/verComo";
import { cn } from "@/lib/utils";

// Pergunta da tela: quem tem acesso ao portal, e o que cada pessoa vê?
// Uma lista só (01/2027): o time da Wise e as pessoas das empresas, com o Ver como na própria linha.
const Conta = z.object({
  perfil_id: z.string(), nome: z.string().nullable(), pessoa_nome: z.string().nullable(), pessoa_cargo: z.string().nullable(), email: z.string(), papel: z.string(), tipo: z.string(),
  detalhe: z.string().nullable(), ativo: z.boolean(), responsavel: z.boolean(), diretor: z.boolean(), financeiro: z.boolean(), consultoria: z.boolean(), empresa_grupo_id: z.string().nullable(),
  parceiro_id: z.string().nullable(), empresa: z.string().nullable(), logo_caminho: z.string().nullable(), acesso_ate: z.string().nullable(), ultimo_acesso: z.string().nullable(),
  demonstracao: z.boolean(), pode_ver_como: z.boolean(),
});
type Conta = z.infer<typeof Conta>;
type Historico = { id: number; registro_id: string; campo: string; valor_anterior: string | null; valor_novo: string | null; autor_id: string | null; created_at: string };

const CAMPOS: Record<string, string> = {
  criado: "Acesso criado", senha: "Senha", email: "E-mail", papel: "Papel", ativo: "Ativo", is_diretor: "Diretor", is_financeiro: "Financeiro", atende_consultoria: "Consultor",
  is_responsavel_parceiro: "Conta principal da empresa", parceiro_id: "Empresa",
};
const daWise = (c: Conta) => c.papel !== "parceiro";
const FILTROS: { id: string; nome: string; vale: (c: Conta) => boolean }[] = [
  { id: "todas", nome: "Todas", vale: (c) => !c.demonstracao },
  { id: "wise", nome: "Time da Wise", vale: (c) => !c.demonstracao && daWise(c) },
  { id: "parceiros", nome: "Parceiros", vale: (c) => !c.demonstracao && c.tipo === "parceiro" },
  { id: "clientes", nome: "Clientes de parceiros", vale: (c) => !c.demonstracao && c.tipo === "cliente_parceiro" },
  { id: "nunca", nome: "Nunca entraram", vale: (c) => !c.demonstracao && c.ativo && !c.ultimo_acesso },
  { id: "demonstracao", nome: "Demonstração", vale: (c) => c.demonstracao },
];
const nomeDe = (c: Conta) => c.pessoa_nome || c.nome || c.email;
const papelDe = (c: Conta) => (daWise(c) ? [rotulo(PAPEIS, c.papel), c.diretor && "Diretor", c.financeiro && "Financeiro", c.consultoria && "Consultor"].filter(Boolean).join(", ")
  : c.tipo === "cliente_parceiro" ? "Cliente de parceiro" : c.tipo === "empresa" ? "Empresa na consultoria" : c.detalhe ? `Parceiro, ${c.detalhe.replace(/^Em /, "em ")}` : "Parceiro");

export default function Usuarios() {
  const { isAdmin, isParcerias, perfil } = useAuth();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const verComo = useVerComo();
  const exemplo = useLinkExemplo();
  const [editando, setEditando] = useState<UsuarioLinha | null>(null);
  const [senhaDe, setSenhaDe] = useState<{ id: string; nome: string; email: string } | null>(null);
  const empresaNova = params.get("empresa");
  const [criando, setCriando] = useState(!!empresaNova);
  const mudar = (chave: string, v: string | null) => { const p = new URLSearchParams(params); if (v) p.set(chave, v); else p.delete(chave); setParams(p, { replace: true }); };

  const contas = useQuery({
    queryKey: ["usuarios", "contas"], enabled: isParcerias,
    queryFn: async () => {
      const { data: r, error } = await supabase.rpc("contas_do_portal" as any);
      if (error) throw error;
      return z.array(Conta).parse(r);
    },
  });
  const aba = params.get("aba") === "historico" ? "historico" : "contas";
  const historico = useQuery({
    queryKey: ["usuarios", "historico"], enabled: isParcerias && aba === "historico",
    queryFn: async () => ok<any>(await supabase.from("historico").select("id, registro_id, campo, valor_anterior, valor_novo, autor_id, created_at")
      .eq("tabela", "perfis").order("created_at", { ascending: false }).limit(300)) as Historico[],
  });
  const recarregar = () => qc.invalidateQueries({ queryKey: ["usuarios"] });
  const acesso = useMutation({
    mutationFn: async (c: Conta) => {
      const { error } = isAdmin ? await supabase.from("perfis").update({ ativo: !c.ativo }).eq("id", c.perfil_id)
        : await supabase.rpc("definir_acesso_usuario_parceiro", { p_perfil: c.perfil_id, p_ativo: !c.ativo });
      if (error) throw error;
      return c;
    },
    onSuccess: (c) => { toast.success(c.ativo ? `${nomeDe(c)} não entra mais no portal.` : `${nomeDe(c)} voltou a ter acesso.`); recarregar(); },
    onError: (e) => toastErro(e),
  });

  const lista = useMemo(() => contas.data ?? [], [contas.data]);
  const pessoas = useMemo(() => new Map(lista.map((c) => [c.perfil_id, nomeDe(c)])), [lista]);
  const empresas = useMemo(() => new Map(lista.filter((c) => c.parceiro_id).map((c) => [c.parceiro_id!, c.empresa ?? ""])), [lista]);
  if (!isParcerias) return <div><Cabecalho titulo="Usuários" /><Vazio titulo="Sem permissão">Só a Gestão cuida dos acessos.</Vazio></div>;

  const filtro = FILTROS.find((f) => f.id === params.get("ver")) ?? FILTROS[0];
  const busca = params.get("busca") ?? "", termo = busca.trim().toLowerCase();
  const vistas = lista.filter((c) => filtro.vale(c) && (!termo || [c.nome, c.pessoa_nome, c.email, c.empresa].some((t) => t?.toLowerCase().includes(termo))));
  const valor = (campo: string, v: string | null) => v === null ? "vazio" : campo === "papel" ? rotulo(PAPEIS, v) : v === "true" ? "sim" : v === "false" ? "não" : campo === "parceiro_id" ? empresas.get(v) ?? "outra empresa" : v;

  return (
    <div>
      <Cabecalho titulo="Usuários" descricao="Quem tem acesso ao portal, e o que cada pessoa vê?"
        acoes={<Button onClick={() => setCriando(true)}><UserPlus /> Criar acesso</Button>} />
      <Tabs value={aba} onValueChange={(v) => mudar("aba", v === "historico" ? v : null)}>
        <TabsList className="mb-5">
          <TabsTrigger value="contas">Contas</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="contas" className="mt-0">
          {contas.error ? <ErroCarga erro={contas.error} aoTentar={() => contas.refetch()} /> : contas.isLoading ? <Carregando texto="Carregando as contas" /> : (
            <>
              <Input type="search" value={busca} onChange={(e) => mudar("busca", e.target.value || null)} placeholder="Buscar pessoa, e-mail ou empresa" aria-label="Buscar conta" className="min-h-11 sm:max-w-md" />
              <div role="group" aria-label="Quais contas" className="relative -mx-4 my-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                {FILTROS.map((f) => {
                  const n = lista.filter(f.vale).length;
                  if (!n && f.id !== "todas") return null;
                  return (
                    <button key={f.id} type="button" aria-pressed={f === filtro} onClick={() => mudar("ver", f.id === "todas" ? null : f.id)}
                      className={cn("pressionavel flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        f === filtro ? "border-transparent bg-foreground text-background" : "border-border bg-card hover:bg-muted/60")}>
                      {f.nome}<span className="tabular-nums opacity-70">{n}</span>
                    </button>
                  );
                })}
              </div>
              {!vistas.length ? <Vazio titulo="Nenhuma conta aqui">{termo ? "Mude a busca ou o filtro." : "Quando houver uma conta deste tipo, ela aparece aqui."}</Vazio> : (
                <ul className="sombra-cartao divide-y divide-border overflow-hidden rounded-[18px] border border-border bg-card">
                  {vistas.map((c) => {
                    const eu = c.perfil_id === perfil?.id, mexe = !eu && (isAdmin || !daWise(c));
                    return (
                      <li key={c.perfil_id} className="flex items-center gap-3 px-4 py-3 sm:gap-4">
                        <AvatarEmpresa nome={c.empresa ?? nomeDe(c)} caminho={c.logo_caminho} className={cn("rounded-[12px]", !c.ativo && "opacity-50")} />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="min-w-0 break-words font-semibold">{nomeDe(c)}</span>
                            {!c.ativo && <Pilula tom="perigo">Desativada</Pilula>}
                          </p>
                          <p className="break-words text-sm text-muted-foreground">{[c.empresa, c.pessoa_cargo ?? (c.responsavel ? "conta principal" : null)].filter(Boolean).join(", ")}</p>
                          <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">{c.email}</p>
                          <p className="mt-0.5 text-[0.8125rem] text-muted-foreground sm:hidden">{papelDe(c)}. {c.ultimo_acesso ? `Entrou ${haQuanto(c.ultimo_acesso)}` : "Nunca entrou"}</p>
                        </div>
                        <div className="hidden w-52 shrink-0 text-sm sm:block">
                          <p>{papelDe(c)}</p>
                          <p className={cn("text-[0.8125rem]", c.ultimo_acesso ? "text-muted-foreground" : "font-medium text-warning")}>{c.ultimo_acesso ? `Entrou ${haQuanto(c.ultimo_acesso)}` : "Nunca entrou"}</p>
                          {c.acesso_ate && <p className="text-[0.8125rem] text-muted-foreground">Acesso até {data(c.acesso_ate)}</p>}
                        </div>
                        <div className="flex shrink-0 items-center justify-end gap-1 md:w-44">
                          {c.pode_ver_como && (
                            <Button variant="outline" className="min-h-11 px-3" disabled={!!verComo.abrindo} onClick={() => void verComo.abrir(c.perfil_id)} aria-label={`Ver como ${nomeDe(c)}`}>
                              {verComo.abrindo === c.perfil_id ? <Loader2 className="animate-spin" aria-hidden /> : <Eye aria-hidden />}<span className="hidden md:inline">Ver como</span>
                            </Button>
                          )}
                          {(mexe || isAdmin) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label={`Ações de ${nomeDe(c)}`}><MoreHorizontal aria-hidden /></Button></DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {isAdmin && <DropdownMenuItem onSelect={() => setEditando({
                                  id: c.perfil_id, nome: c.nome ?? "", email: c.email, papel: c.papel, empresa_grupo_id: c.empresa_grupo_id, parceiro_id: c.parceiro_id,
                                  is_diretor: c.diretor, is_financeiro: c.financeiro, atende_consultoria: c.consultoria, is_responsavel_parceiro: c.responsavel, ativo: c.ativo,
                                })}>Editar</DropdownMenuItem>}
                                {mexe && c.ativo && <DropdownMenuItem onSelect={() => setSenhaDe({ id: c.perfil_id, nome: nomeDe(c), email: c.email })}>Nova senha provisória</DropdownMenuItem>}
                                {mexe && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => acesso.mutate(c)} className={cn(c.ativo && "text-destructive focus:text-destructive")}>{c.ativo ? "Desativar" : "Reativar"}</DropdownMenuItem></>}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                O que você fizer no Ver como vale como se fosse a pessoa, e cada uso fica no histórico. Páginas que abrem sem conta:{" "}
                <a className="font-medium text-foreground underline underline-offset-4" href="/parceiros" target="_blank" rel="noreferrer">a do programa</a>
                {exemplo.data && <> e <a className="font-medium text-foreground underline underline-offset-4" href={`/c/${exemplo.data}`} target="_blank" rel="noreferrer">a do link de um parceiro</a></>}.
              </p>
            </>
          )}
        </TabsContent>
        <TabsContent value="historico" className="mt-0">
          {historico.error ? <ErroCarga erro={historico.error} aoTentar={() => historico.refetch()} /> : historico.isLoading ? <Carregando texto="Carregando o histórico" /> : !historico.data?.length ? <Vazio titulo="Sem registros ainda" /> : (
            <ul className="sombra-cartao divide-y divide-border overflow-hidden rounded-[18px] border border-border bg-card">
              {historico.data.map((h) => (
                <li key={h.id} className="px-4 py-3 text-sm">
                  <p className="break-words">
                    <span className="font-semibold">{pessoas.get(h.registro_id) ?? "Conta apagada"}</span>
                    <span className="text-muted-foreground">. {CAMPOS[h.campo] ?? h.campo}: </span>
                    {h.campo === "criado" || h.campo === "senha" ? h.valor_novo : <>de {valor(h.campo, h.valor_anterior)} para {valor(h.campo, h.valor_novo)}</>}
                  </p>
                  <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{dataHora(h.created_at)}, por {h.autor_id ? pessoas.get(h.autor_id) ?? "alguém que saiu" : "portal"}</p>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
      <ConvidarUsuarioDialog aberto={criando} empresa={empresaNova} onClose={() => { setCriando(false); if (empresaNova) mudar("empresa", null); }} onConvidado={recarregar} />
      <EditarUsuarioDialog usuario={editando} onClose={() => setEditando(null)} onSalvo={recarregar} />
      <RedefinirSenhaDialog usuario={senhaDe} onClose={() => { setSenhaDe(null); recarregar(); }} />
    </div>
  );
}
