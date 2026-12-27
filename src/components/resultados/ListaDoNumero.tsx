import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ErroCarga } from "@/components/comum/Estados";
import { Bloco } from "@/components/kit/Esqueleto";
import { Folha } from "@/components/kit/Folha";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { diaCurto, moeda } from "@/lib/formato";
import { plural, tituloDaLista, useLista, type Dias } from "./dados";

// O que existe por trás de um número: as empresas, os clientes, as tarefas ou os valores que entraram na conta. A regra é a mesma do número,
// então o total daqui sempre bate com o da tela. Cada linha abre a página dela.
export function ListaDoNumero({ chave, item, dias, aoFechar }: { chave: string | null; item: string | null; dias: Dias; aoFechar: () => void }) {
  const q = useLista(chave, item, dias);
  const linhas = q.data ?? [];
  return (
    <Dialog open={!!chave} onOpenChange={(v) => !v && aoFechar()}>
      <Folha className="sm:max-w-xl">
        <DialogTitle className="pr-8 text-xl font-semibold tracking-[-0.017em]">{chave ? tituloDaLista(chave, item) : ""}</DialogTitle>
        <DialogDescription>{q.isLoading ? "Buscando a lista" : q.error ? "A lista não abriu" : linhas.length ? `${plural(linhas.length, "item", "itens")} nesta conta. Toque para abrir.` : "Nada entrou nesta conta."}</DialogDescription>
        {q.isLoading ? <Bloco className="h-48" />
          : q.error ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
          : linhas.length > 0 && (
            <GrupoLinhas>
              {linhas.map((l) => (
                <Linha key={l.id} to={l.link} titulo={l.titulo} detalhe={l.detalhe} direita={(l.valor !== null || l.quando) && (
                  <span className="block text-sm">
                    {l.valor !== null && <span className="block font-semibold tabular-nums">{moeda(l.valor)}</span>}
                    {l.quando && <span className="block text-muted-foreground">{diaCurto(l.quando)}</span>}
                  </span>
                )} />
              ))}
            </GrupoLinhas>
          )}
      </Folha>
    </Dialog>
  );
}
