import { useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Pencil, Plus, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Chips } from "@/components/comum/Chips";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toastErro } from "@/lib/erros";
import { rotasHub } from "@/lib/hub/rotas";
import { duracao, rotuloTipo, useConteudos, type Conteudo } from "../dados";
import { CapaConteudo, EsqueletoLinhas } from "../Partes";
import { ConteudoDialog } from "./ConteudoDialog";

type Situacao = "todos" | "publicados" | "rascunhos";

// Aba Conteúdos da Gestão: todos os conteúdos (publicados e rascunhos), publicar com um toque e editar.
export function AbaConteudos({ novo, onNovo, onNovoFeito }: { novo: boolean; onNovo: () => void; onNovoFeito: () => void }) {
  const q = useConteudos(true);
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<Situacao>("todos");
  const [editando, setEditando] = useState<Conteudo | null>(null);
  const termo = useDeferredValue(busca).trim().toLowerCase();
  const lista = useMemo(() => q.data ?? [], [q.data]);
  const temas = useMemo(() => [...new Set(lista.map((c) => c.tema).filter(Boolean) as string[])].sort(), [lista]);
  const proximaOrdem = useMemo(() => lista.reduce((m, c) => Math.max(m, c.ordem), 0) + 1, [lista]);
  const r = rotasHub(true);

  const publicar = useMutation({
    mutationFn: async ({ id, publicado }: { id: string; publicado: boolean }) => {
      const { error } = await supabase.from("formacao_conteudos" as any).update({ publicado }).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, publicado }) => {
      const chave = ["formacao", "conteudos", true];
      await qc.cancelQueries({ queryKey: chave });
      const antes = qc.getQueryData<Conteudo[]>(chave);
      qc.setQueryData<Conteudo[]>(chave, (l) => l?.map((c) => (c.id === id ? { ...c, publicado } : c)));
      return { antes };
    },
    onSuccess: (_d, v) => toast.success(v.publicado ? "Publicado. As empresas já veem." : "Despublicado. Saiu da biblioteca."),
    onError: (e, _v, ctx) => { if (ctx?.antes) qc.setQueryData(["formacao", "conteudos", true], ctx.antes); toastErro(e); },
    onSettled: () => qc.invalidateQueries({ queryKey: ["formacao"] }),
  });

  const nPub = lista.filter((c) => c.publicado).length;
  const filtrados = lista.filter((c) => {
    if (situacao === "publicados" && !c.publicado) return false;
    if (situacao === "rascunhos" && c.publicado) return false;
    if (termo && ![c.titulo, c.slug, c.codigo, c.tema, rotuloTipo(c.tipo)].filter(Boolean).join(" ").toLowerCase().includes(termo)) return false;
    return true;
  });

  const aberto = novo || !!editando;
  const fechar = () => { setEditando(null); onNovoFeito(); };

  if (q.isLoading) return <EsqueletoLinhas n={6} />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;

  return (
    <div className="space-y-4">
      {lista.length === 0 ? (
        <Vazio titulo="Nenhum conteúdo ainda">
          Cadastre a primeira aula, playbook ou planilha. Ela nasce como rascunho e só aparece para as empresas quando você publicar.
          <div className="mt-4"><Button onClick={onNovo}><Plus aria-hidden /> Novo conteúdo</Button></div>
        </Vazio>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por título, código ou tema"
                aria-label="Buscar conteúdos" className="pl-9" />
            </div>
            <Chips<Situacao> rotulo="Filtrar por situação" valor={situacao} onChange={setSituacao}
              opcoes={[{ id: "todos", rotulo: "Todos", n: lista.length }, { id: "publicados", rotulo: "Publicados", n: nPub }, { id: "rascunhos", rotulo: "Rascunhos", n: lista.length - nPub }]} />
          </div>

          {filtrados.length === 0 ? (
            <Vazio titulo="Nada com esses filtros">Tente outra palavra ou mostre todos.</Vazio>
          ) : (
            <ul className="divide-y divide-white/10 overflow-hidden rounded-[14px] border border-white/10 bg-card sombra-cartao">
              {filtrados.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4">
                  <CapaConteudo c={c} className="hidden w-24 shrink-0 sm:block" />
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => setEditando(c)}
                      className="block max-w-full truncate rounded-[4px] text-left text-[0.9375rem] font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {c.titulo}
                    </button>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {[rotuloTipo(c.tipo), c.codigo, c.tema, duracao(c.minutos)].filter(Boolean).join(" · ")}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {c.publicado ? <Pilula tom="menta">Publicado</Pilula> : <Pilula>Rascunho</Pilula>}
                      {c.destaque && <Pilula tom="info">Destaque</Pilula>}
                      {!c.video_url && !c.corpo && !c.arquivo_url && !c.link_url && <Pilula tom="alerta">Sem material</Pilula>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                    <Switch checked={c.publicado} aria-label={c.publicado ? `Despublicar ${c.titulo}` : `Publicar ${c.titulo}`}
                      onCheckedChange={(v) => publicar.mutate({ id: c.id, publicado: v })} />
                    {c.publicado && (
                      <Button asChild variant="ghost" size="icon" className="hidden sm:inline-flex">
                        <a href={r.conteudo(c.slug)} target="_blank" rel="noreferrer" aria-label={`Ver ${c.titulo} como a empresa vê`} title="Ver como a empresa vê">
                          <ExternalLink aria-hidden />
                        </a>
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" aria-label={`Editar ${c.titulo}`} title="Editar" onClick={() => setEditando(c)}><Pencil aria-hidden /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <ConteudoDialog aberto={aberto} conteudo={editando} temas={temas} proximaOrdem={proximaOrdem} onFechar={fechar} />
    </div>
  );
}

export function BotaoNovo({ rotulo, onClick }: { rotulo: string; onClick: () => void }) {
  return <Button onClick={onClick}><Plus aria-hidden /> {rotulo}</Button>;
}
