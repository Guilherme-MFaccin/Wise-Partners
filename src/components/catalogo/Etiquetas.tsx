import { useMemo, useState } from "react";
import { Check, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCategoriasLista, useMapaCategorias } from "@/components/catalogo/dados";
import { AREAS_CATEGORIA, infoCategoria } from "@/lib/areasCategoria";
import { cn } from "@/lib/utils";

const MAXIMO = 10;

// Em que buscas da Comunidade a empresa aparece (27/12/2026). Ela pode estar em várias ao mesmo tempo: quem procura ERP e quem procura
// CRM acha a mesma empresa. As etiquetas só aparecem na edição.
export function Etiquetas({ atuais, aoSalvar }: { atuais: string[]; aoSalvar: (nomes: string[]) => void }) {
  const [aberto, setAberto] = useState(false);
  const [marcadas, setMarcadas] = useState(atuais);
  const lista = useCategoriasLista();
  const mapa = useMapaCategorias().data;
  const grupos = useMemo(() => {
    const nomes = [...new Set([...(lista.data ?? []).filter((c) => c.tipo === "comercial").map((c) => c.nome), ...atuais])];
    return AREAS_CATEGORIA.map((a) => ({ ...a, nomes: nomes.filter((n) => infoCategoria(mapa, n).area === a.id).sort((x, y) => infoCategoria(mapa, x).curto.localeCompare(infoCategoria(mapa, y).curto, "pt-BR")) })).filter((g) => g.nomes.length);
  }, [lista.data, mapa, atuais]);
  const cheio = marcadas.length >= MAXIMO;
  return (
    <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-border pt-5">
      <p className="min-w-0 flex-1 basis-60 text-[0.9375rem] text-muted-foreground">Quem busca por <span className="font-semibold text-foreground">{atuais.map((n) => infoCategoria(mapa, n).curto).join(", ").replace(/, ([^,]*)$/, " ou $1") || "nenhuma etiqueta"}</span> acha a sua empresa.</p>
      <Button variant="outline" onClick={() => { setMarcadas(atuais); setAberto(true); }}><Tags aria-hidden />Mudar as etiquetas</Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="grid max-h-[90svh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Em que buscas a sua empresa aparece?</DialogTitle>
            <DialogDescription>Marque tudo o que vocês fazem, até {MAXIMO}. A empresa aparece em todas ao mesmo tempo.</DialogDescription>
          </DialogHeader>
          <div className="-mx-2 space-y-6 overflow-y-auto px-2 py-1">
            {grupos.map((g) => (
              <fieldset key={g.id}>
                <legend className="mb-2.5 text-sm font-semibold text-muted-foreground">{g.rotulo}</legend>
                <div className="flex flex-wrap gap-2">
                  {g.nomes.map((n) => {
                    const sim = marcadas.includes(n);
                    return (
                      <button key={n} type="button" role="checkbox" aria-checked={sim} disabled={!sim && cheio} onClick={() => setMarcadas((m) => (sim ? m.filter((x) => x !== n) : [...m, n]))}
                        className={cn("pressionavel inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-[0.9375rem] disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11",
                          sim ? "border-menta-500 bg-menta-500/15 font-semibold" : "border-border hover:border-foreground/30")}>
                        {sim && <Check className="size-4 text-menta-400" aria-hidden />}{infoCategoria(mapa, n).curto}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
          <DialogFooter className="items-center gap-2">
            <p role="status" className="mr-auto text-sm text-muted-foreground">{marcadas.length ? `${marcadas.length} de ${MAXIMO}` : "Deixe pelo menos uma marcada."}</p>
            <Button variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button disabled={!marcadas.length} onClick={() => { aoSalvar(marcadas); setAberto(false); }}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
