import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, ChevronLeft, ChevronRight, Search, Smartphone, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pilula } from "@/components/comum/Selos";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { cn } from "@/lib/utils";
import { FotoGrupo } from "./FotoGrupo";
import { ProcurarNoCelularDialog } from "./Procurar";
import { telefone, useEmpresasMensagens, type ContatoDaEmpresa, type Conversa, type EmpresaMensagens } from "./dados";

// Mensagens por empresa (05/12/2026): primeiro a empresa, depois a conversa. Na empresa aparecem o grupo e cada contato com a
// conversa particular (o responsável primeiro). Contato sem conversa no portal: procurar no celular e ligar.

type Props = {
  conversas: Conversa[]; fotos: Map<string, string | null> | undefined; selecionado: string | null;
  aoEscolher: (jid: string) => void; vistas: Record<string, string>; quando: (d: string | null) => string;
};

const semSufixo = (nome: string) => nome.replace(/\s*\|\s*wise\s+partners\s*$/i, "");
const novidadeDe = (c: Conversa, vistas: Record<string, string>, selecionado: string | null) =>
  !!c.ultima_em && !c.ultima_de_mim && (!vistas[c.jid] || vistas[c.jid] < c.ultima_em) && c.jid !== selecionado;
const responsavel = (k: ContatoDaEmpresa) => k.principal || k.papeis?.includes("responsavel_parceria");

function Linha({ foto, titulo, detalhe, quando, novidade, ativo, onClick, pessoa, children }: {
  foto?: string | null; titulo: string; detalhe: React.ReactNode; quando?: string; novidade?: boolean; ativo?: boolean;
  onClick?: () => void; pessoa?: boolean; children?: React.ReactNode;
}) {
  const conteudo = (
    <>
      <FotoGrupo url={foto} nome={titulo} pessoa={pessoa} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn("flex min-w-0 items-center gap-1.5", novidade ? "font-semibold" : "font-medium")}>
            {!pessoa && <Users className="size-3.5 shrink-0 text-muted-foreground" aria-label="Grupo" />}
            <span className="truncate">{titulo}</span>
          </span>
          {quando && <span className={cn("shrink-0 text-xs tabular-nums", novidade ? "font-semibold text-menta-200" : "text-muted-foreground")}>{quando}</span>}
        </span>
        <span className="flex items-center gap-2">
          <span className="line-clamp-1 min-w-0 flex-1 text-[0.8125rem] text-muted-foreground">{detalhe}</span>
          {novidade && <span className="size-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Mensagem nova</span></span>}
        </span>
      </span>
      {children}
    </>
  );
  if (!onClick) return <div className="flex items-center gap-3 px-3 py-3">{conteudo}</div>;
  return (
    <button type="button" onClick={onClick} aria-current={ativo ? "true" : undefined}
      className={cn("flex w-full items-center gap-3 px-3 py-3 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none",
        ativo && "bg-muted")}>
      {conteudo}
    </button>
  );
}

const Secao = ({ children }: { children: React.ReactNode }) => (
  <p className="px-3 pb-1 pt-4 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{children}</p>
);

function Empresa({ empresa, conversas, voltar, procurar, ...p }: Props & {
  empresa: EmpresaMensagens; voltar: () => void; procurar: (termo: string) => void;
}) {
  const daEmpresa = conversas.filter((c) => c.parceiro_id === empresa.parceiro_id);
  const grupos = daEmpresa.filter((c) => c.tipo === "grupo");
  const porJid = new Map(daEmpresa.map((c) => [c.jid, c]));
  const usadas = new Set<string>();
  const contatos = empresa.contatos.map((k) => {
    const c = (k.jid && porJid.get(k.jid)) || daEmpresa.find((x) => x.tipo === "pessoa" && x.contato_id === k.id) || null;
    if (c) usadas.add(c.jid);
    return { k, c };
  });
  const outras = daEmpresa.filter((c) => c.tipo === "pessoa" && !usadas.has(c.jid));
  const previa = (c: Conversa) => (c.ultima_texto ? `${c.ultima_de_mim ? "Você: " : c.tipo === "grupo" ? `${c.ultima_autor ?? "Alguém"}: ` : ""}${c.ultima_texto}` : "Sem mensagens ainda");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-1 border-b px-1 py-2">
        <Button variant="ghost" size="sm" onClick={voltar} className="shrink-0"><ChevronLeft /> Empresas</Button>
        <span className="min-w-0 flex-1 truncate text-center font-semibold">{empresa.nome}</span>
        <Button asChild variant="ghost" size="sm" className="shrink-0"><Link to={`/app/parceiros/${empresa.parceiro_id}`}>Ficha</Link></Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
        <Secao>Grupo</Secao>
        {grupos.length ? grupos.map((c) => (
          <Linha key={c.jid} foto={p.fotos?.get(c.jid)} titulo={semSufixo(c.nome)} detalhe={previa(c)} quando={p.quando(c.ultima_em)}
            novidade={novidadeDe(c, p.vistas, p.selecionado)} ativo={c.jid === p.selecionado} onClick={() => p.aoEscolher(c.jid)} />
        )) : <p className="px-3 py-2 text-sm text-muted-foreground">Nenhum grupo ligado a esta empresa. Crie o grupo em Novo grupo ou ligue um na ficha.</p>}

        <Secao>Conversa particular</Secao>
        {contatos.map(({ k, c }) => c ? (
          <Linha key={k.id} pessoa titulo={k.nome} quando={p.quando(c.ultima_em)} novidade={novidadeDe(c, p.vistas, p.selecionado)}
            ativo={c.jid === p.selecionado} onClick={() => p.aoEscolher(c.jid)}
            detalhe={<>{responsavel(k) && <Pilula tom="menta" className="mr-1.5 align-middle">Responsável</Pilula>}{previa(c)}</>} />
        ) : (
          <Linha key={k.id} pessoa titulo={k.nome}
            detalhe={<>{responsavel(k) && <Pilula tom="menta" className="mr-1.5 align-middle">Responsável</Pilula>}{[k.cargo, k.numero ? telefone(k.numero) : "sem número", "sem conversa no portal"].filter(Boolean).join(" · ")}</>}>
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => procurar(k.numero ?? k.nome)} aria-label={`Procurar ${k.nome} no celular`}>
              <Smartphone /> <span className="hidden sm:inline">Procurar</span>
            </Button>
          </Linha>
        ))}
        {outras.map((c) => (
          <Linha key={c.jid} pessoa titulo={c.contato_nome ?? c.nome} detalhe={previa(c)} quando={p.quando(c.ultima_em)}
            novidade={novidadeDe(c, p.vistas, p.selecionado)} ativo={c.jid === p.selecionado} onClick={() => p.aoEscolher(c.jid)} />
        ))}
        {!contatos.length && !outras.length && <p className="px-3 py-2 text-sm text-muted-foreground">Nenhum contato cadastrado nesta empresa.</p>}
        <div className="px-3 pt-4">
          <Button variant="ghost" size="sm" onClick={() => procurar("")}><Smartphone /> Procurar outra conversa no celular</Button>
        </div>
      </div>
    </div>
  );
}

export function ListaEmpresas(p: Props) {
  const q = useEmpresasMensagens(true);
  const [busca, setBusca] = useState("");
  const [aberta, setAberta] = useState<string | null>(null);
  const [procura, setProcura] = useState<{ termo: string; parceiro: string } | null>(null);

  // Empresas com conversa ligada primeiro (a mais recente no topo), depois as outras em ordem alfabética
  const lista = useMemo(() => {
    const ultima = new Map<string, { em: string | null; n: number; novidade: boolean; grupo: boolean }>();
    for (const c of p.conversas) {
      if (!c.parceiro_id || c.situacao) continue;
      const u = ultima.get(c.parceiro_id) ?? { em: null, n: 0, novidade: false, grupo: false };
      u.n++;
      u.grupo ||= c.tipo === "grupo";
      u.novidade ||= novidadeDe(c, p.vistas, p.selecionado);
      if (c.ultima_em && (!u.em || c.ultima_em > u.em)) u.em = c.ultima_em;
      ultima.set(c.parceiro_id, u);
    }
    return (q.data ?? []).map((e) => ({ e, u: ultima.get(e.parceiro_id) ?? null }))
      .sort((a, b) => (b.u?.em ?? "").localeCompare(a.u?.em ?? "") || (b.u ? 1 : 0) - (a.u ? 1 : 0) || a.e.nome.localeCompare(b.e.nome, "pt-BR"));
  }, [q.data, p.conversas, p.vistas, p.selecionado]);

  const termo = busca.trim().toLowerCase();
  const filtrada = lista.filter(({ e }) => !termo || e.nome.toLowerCase().includes(termo) || e.contatos.some((k) => k.nome.toLowerCase().includes(termo)));
  const empresa = aberta ? (q.data ?? []).find((e) => e.parceiro_id === aberta) ?? null : null;

  const dialogo = (
    <ProcurarNoCelularDialog aberto={!!procura} onOpenChange={(v) => { if (!v) setProcura(null); }}
      termoInicial={procura?.termo ?? ""} parceiroId={procura?.parceiro ?? null} aoLigar={() => q.refetch()} />
  );

  if (empresa) {
    return (
      <>
        <Empresa {...p} empresa={empresa} voltar={() => setAberta(null)} procurar={(t) => setProcura({ termo: t, parceiro: empresa.parceiro_id })} />
        {dialogo}
      </>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b px-3 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar empresa ou contato" aria-label="Buscar empresa" className="pl-9" />
        </div>
      </div>
      {q.isLoading ? <Carregando texto="Carregando as empresas" />
        : q.error ? <div className="p-3"><ErroCarga erro={q.error} aoTentar={() => q.refetch()} /></div>
        : (
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Empresas">
            {filtrada.map(({ e, u }) => {
              const responsavelK = e.contatos.find(responsavel) ?? e.contatos[0];
              return (
                <li key={e.parceiro_id}>
                  <button type="button" onClick={() => setAberta(e.parceiro_id)}
                    className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none">
                    <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><Building2 className="size-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("truncate", u?.novidade ? "font-semibold" : "font-medium")}>{e.nome}</span>
                        <span className={cn("shrink-0 text-xs tabular-nums", u?.novidade ? "font-semibold text-menta-200" : "text-muted-foreground")}>{p.quando(u?.em ?? null)}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="line-clamp-1 min-w-0 flex-1 text-[0.8125rem] text-muted-foreground">
                          {[u ? `${u.n} ${u.n === 1 ? "conversa" : "conversas"}${u.grupo ? ", com grupo" : ""}` : "Sem conversa ligada", responsavelK?.nome].filter(Boolean).join(" · ")}
                        </span>
                        {u?.novidade && <span className="size-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Mensagem nova</span></span>}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              );
            })}
            {!filtrada.length && (
              <li className="p-6 text-center text-sm text-muted-foreground">{termo ? `Nenhuma empresa com "${busca}".` : "Nenhuma empresa no programa ainda."}</li>
            )}
          </ul>
        )}
      {dialogo}
    </div>
  );
}
