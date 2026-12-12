import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileUp, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Campo } from "@/components/parceiros/ui";
import { toastErro } from "@/lib/erros";
import { semTravessao } from "@/lib/formato";
import { NIVEIS, TIPOS_CONTEUDO, caminhoNoBucket, embedVideo, urlPublica, type Conteudo } from "../dados";
import { CapaConteudo } from "../Partes";
import { SLUG_VALIDO, enviarArquivo, inteiroOpcional, linkOpcional, paraSlug, useInvalidarFormacao } from "./comum";

const SEM = "__sem";

type Form = {
  titulo: string; slug: string; codigo: string; tipo: string; subtitulo: string; descricao: string; corpo: string; tema: string; nivel: string;
  minutos: string; capa_caminho: string | null; capa_url: string; video_url: string; formato_video: string; arquivo_url: string; link_url: string;
  publicado: boolean; destaque: boolean; ordem: string;
};

function inicial(c: Conteudo | null, proximaOrdem: number): Form {
  return {
    titulo: c?.titulo ?? "", slug: c?.slug ?? "", codigo: c?.codigo ?? "", tipo: c?.tipo ?? "aula", subtitulo: c?.subtitulo ?? "",
    descricao: c?.descricao ?? "", corpo: c?.corpo ?? "", tema: c?.tema ?? "", nivel: c?.nivel ?? SEM, minutos: c?.minutos != null ? String(c.minutos) : "",
    capa_caminho: c?.capa_caminho ?? null, capa_url: c?.capa_url ?? "", video_url: c?.video_url ?? "", formato_video: c?.formato_video ?? "paisagem",
    arquivo_url: c?.arquivo_url ?? "", link_url: c?.link_url ?? "", publicado: c?.publicado ?? false, destaque: c?.destaque ?? false,
    ordem: String(c?.ordem ?? proximaOrdem),
  };
}

// Criar e editar conteúdo da Formação, com envio de capa e arquivo para o bucket "formacao".
// Conteúdo novo nasce como rascunho: só aparece para as empresas depois de publicado.
export function ConteudoDialog({ aberto, conteudo, temas, proximaOrdem, onFechar }: {
  aberto: boolean; conteudo: Conteudo | null; temas: string[]; proximaOrdem: number; onFechar: () => void;
}) {
  const invalidar = useInvalidarFormacao();
  const [f, setF] = useState<Form>(() => inicial(conteudo, proximaOrdem));
  const [slugTocado, setSlugTocado] = useState(false);
  const [enviando, setEnviando] = useState<"capa" | "arquivo" | null>(null);
  const [apagar, setApagar] = useState(false);
  const capaRef = useRef<HTMLInputElement>(null);
  const arqRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (aberto) {
      setF(inicial(conteudo, proximaOrdem));
      setSlugTocado(!!conteudo);
    }
  }, [aberto, conteudo, proximaOrdem]);

  const muda = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  async function enviar(tipo: "capa" | "arquivo", arquivo: File | undefined) {
    if (!arquivo) return;
    const limite = tipo === "capa" ? 5 : 50;
    if (arquivo.size > limite * 1024 * 1024) { toast.error(`O arquivo passa de ${limite} MB.`); return; }
    if (tipo === "capa" && !arquivo.type.startsWith("image/")) { toast.error("A capa precisa ser uma imagem (JPG, PNG ou WebP)."); return; }
    setEnviando(tipo);
    try {
      const base = f.slug || paraSlug(f.titulo);
      if (tipo === "capa") {
        const caminho = await enviarArquivo("capas", base, arquivo);
        setF((x) => ({ ...x, capa_caminho: caminho, capa_url: "" }));
      } else {
        const caminho = await enviarArquivo("arquivos", base, arquivo);
        muda("arquivo_url", urlPublica(caminho));
      }
      toast.success(tipo === "capa" ? "Capa enviada. Salve para aplicar." : "Arquivo enviado. Salve para aplicar.");
    } catch (e) {
      toastErro(e);
    } finally {
      setEnviando(null);
    }
  }

  const salvar = useMutation({
    mutationFn: async () => {
      const titulo = semTravessao(f.titulo.trim());
      if (titulo.length < 2 || titulo.length > 160) throw new Error("O título precisa ter de 2 a 160 caracteres.");
      const slug = f.slug.trim();
      if (!SLUG_VALIDO.test(slug)) throw new Error("Endereço: use de 2 a 80 letras minúsculas, números e hífens.");
      const dados = {
        titulo, slug, codigo: f.codigo.trim().toUpperCase() || null, tipo: f.tipo,
        subtitulo: semTravessao(f.subtitulo.trim()) || null, descricao: semTravessao(f.descricao.trim()) || null,
        corpo: f.corpo.trim() ? semTravessao(f.corpo.trim()) : null, tema: f.tema.trim() || null, nivel: f.nivel === SEM ? null : f.nivel,
        minutos: inteiroOpcional(f.minutos, "Duração", 0, 1000), capa_caminho: f.capa_caminho,
        capa_url: f.capa_caminho ? null : linkOpcional(f.capa_url, "Link da capa"),
        video_url: linkOpcional(f.video_url, "Vídeo"), formato_video: f.formato_video,
        arquivo_url: linkOpcional(f.arquivo_url, "Arquivo"), link_url: linkOpcional(f.link_url, "Link do material"),
        publicado: f.publicado, destaque: f.destaque, ordem: inteiroOpcional(f.ordem, "Ordem", -100000, 100000) ?? 0,
      };
      const t = supabase.from("formacao_conteudos" as any);
      const { error } = conteudo ? await t.update(dados).eq("id", conteudo.id) : await t.insert(dados);
      if (error) throw error.code === "23505" ? new Error("Já existe um conteúdo com esse endereço ou código.") : error;
    },
    onSuccess: () => {
      toast.success(conteudo ? "Conteúdo salvo." : f.publicado ? "Conteúdo criado e publicado." : "Conteúdo criado como rascunho.");
      invalidar();
      onFechar();
    },
    onError: toastErro,
  });

  const excluir = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("formacao_conteudos" as any).delete().eq("id", conteudo!.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Conteúdo excluído."); invalidar(); setApagar(false); onFechar(); },
    onError: toastErro,
  });

  const videoAviso = f.video_url.trim() && /^https:\/\//.test(f.video_url.trim()) && !embedVideo(f.video_url.trim())
    ? "Este link não toca dentro do portal: abre em nova aba. YouTube, Vimeo e Loom tocam aqui."
    : undefined;
  const arquivoNoBucket = caminhoNoBucket(f.arquivo_url);

  return (
    <>
      <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] max-w-2xl overflow-y-auto rounded-[14px] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{conteudo ? "Editar conteúdo" : "Novo conteúdo"}</DialogTitle>
            <DialogDescription>Aulas, playbooks, planilhas e insights que as empresas encontram na Formação.</DialogDescription>
          </DialogHeader>
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Identificação</legend>
              <Campo rotulo="Título" obrigatorio className="sm:col-span-2">
                <Input value={f.titulo} maxLength={160} required
                  onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, titulo: v, slug: slugTocado ? x.slug : paraSlug(v) })); }} />
              </Campo>
              <Campo rotulo="Endereço" obrigatorio dica="Aparece no link: letras minúsculas, números e hífens.">
                <Input value={f.slug} onChange={(e) => { setSlugTocado(true); muda("slug", e.target.value.toLowerCase()); }} pattern="[a-z0-9\-]{2,80}" />
              </Campo>
              <Campo rotulo="Código" dica="Opcional, como A01.">
                <Input value={f.codigo} onChange={(e) => muda("codigo", e.target.value)} maxLength={12} />
              </Campo>
              <Campo rotulo="Tipo">
                <Select value={f.tipo} onValueChange={(v) => muda("tipo", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(TIPOS_CONTEUDO).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </Campo>
              <Campo rotulo="Tema" dica="Agrupa no filtro da biblioteca.">
                <Input value={f.tema} onChange={(e) => muda("tema", e.target.value)} list="formacao-temas" />
                <datalist id="formacao-temas">{temas.map((t) => <option key={t} value={t} />)}</datalist>
              </Campo>
              <Campo rotulo="Nível">
                <Select value={f.nivel} onValueChange={(v) => muda("nivel", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM}>Sem nível</SelectItem>
                    {Object.entries(NIVEIS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo rotulo="Duração em minutos">
                <Input inputMode="numeric" value={f.minutos} onChange={(e) => muda("minutos", e.target.value.replace(/\D/g, ""))} />
              </Campo>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="sr-only">Texto</legend>
              <Campo rotulo="Subtítulo" dica="Uma linha no cartão da biblioteca.">
                <Input value={f.subtitulo} onChange={(e) => muda("subtitulo", e.target.value)} maxLength={140} />
              </Campo>
              <Campo rotulo="Descrição" dica="Aparece no topo da página do conteúdo.">
                <Textarea rows={2} value={f.descricao} onChange={(e) => muda("descricao", e.target.value)} />
              </Campo>
              <Campo rotulo="Texto do conteúdo" dica='Linha em branco separa parágrafos. "## " faz um subtítulo e "- " faz um item de lista.'>
                <Textarea rows={6} value={f.corpo} onChange={(e) => muda("corpo", e.target.value)} />
              </Campo>
            </fieldset>

            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Vídeo, arquivo e link</legend>
              <Campo rotulo="Vídeo" dica={videoAviso ?? "Link do YouTube, Vimeo ou Loom."} className="sm:col-span-2">
                <Input type="url" placeholder="https://" value={f.video_url} onChange={(e) => muda("video_url", e.target.value)} />
              </Campo>
              {f.video_url.trim() && (
                <Campo rotulo="Formato do vídeo">
                  <Select value={f.formato_video} onValueChange={(v) => muda("formato_video", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="paisagem">Deitado (16:9)</SelectItem>
                      <SelectItem value="retrato">Em pé (9:16)</SelectItem>
                    </SelectContent>
                  </Select>
                </Campo>
              )}
              <Campo rotulo="Link do material" dica="Abre em nova aba, como uma planilha no Google." className={f.video_url.trim() ? "" : "sm:col-span-2"}>
                <Input type="url" placeholder="https://" value={f.link_url} onChange={(e) => muda("link_url", e.target.value)} />
              </Campo>
              <Campo rotulo="Arquivo para baixar" className="sm:col-span-2"
                dica={arquivoNoBucket ? `Enviado: ${arquivoNoBucket.split("/").pop()}` : "Envie um arquivo de até 50 MB ou cole um link https."}>
                <div className="flex gap-2">
                  <Input type="url" placeholder="https://" value={f.arquivo_url} onChange={(e) => muda("arquivo_url", e.target.value)} className="min-w-0 flex-1" />
                  {f.arquivo_url && (
                    <Button type="button" variant="ghost" size="icon" aria-label="Tirar o arquivo" onClick={() => muda("arquivo_url", "")}><X aria-hidden /></Button>
                  )}
                  <Button type="button" variant="outline" onClick={() => arqRef.current?.click()} disabled={!!enviando}>
                    {enviando === "arquivo" ? <Loader2 className="animate-spin" aria-hidden /> : <FileUp aria-hidden />} Enviar
                  </Button>
                  <input ref={arqRef} type="file" className="hidden" onChange={(e) => { enviar("arquivo", e.target.files?.[0]); e.target.value = ""; }} />
                </div>
              </Campo>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-neutro-300">Capa</legend>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <CapaConteudo className="w-full shrink-0 sm:w-48"
                  c={{ tipo: f.tipo as Conteudo["tipo"], codigo: f.codigo || null, capa_caminho: f.capa_caminho, capa_url: /^https:\/\//.test(f.capa_url) ? f.capa_url : null, titulo: f.titulo }} />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => capaRef.current?.click()} disabled={!!enviando}>
                      {enviando === "capa" ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />} {f.capa_caminho ? "Trocar a capa" : "Enviar capa"}
                    </Button>
                    {(f.capa_caminho || f.capa_url) && (
                      <Button type="button" variant="ghost" onClick={() => setF((x) => ({ ...x, capa_caminho: null, capa_url: "" }))}>Tirar a capa</Button>
                    )}
                    <input ref={capaRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                      onChange={(e) => { enviar("capa", e.target.files?.[0]); e.target.value = ""; }} />
                  </div>
                  <p className="text-xs text-muted-foreground">Imagem deitada (16:9), até 5 MB. Sem capa, o cartão mostra o ícone do tipo e o código.</p>
                  {!f.capa_caminho && (
                    <Input type="url" placeholder="Ou cole o link da imagem (https://)" aria-label="Link da capa" value={f.capa_url}
                      onChange={(e) => muda("capa_url", e.target.value)} />
                  )}
                </div>
              </div>
            </fieldset>

            <fieldset className="grid gap-3 rounded-[10px] border border-white/10 p-3 sm:grid-cols-3">
              <legend className="sr-only">Publicação</legend>
              <Interruptor id="pub" rotulo="Publicado" dica="Aparece para as empresas." valor={f.publicado} onChange={(v) => muda("publicado", v)} />
              <Interruptor id="dest" rotulo="Destaque" dica="Sugerido para quem começa." valor={f.destaque} onChange={(v) => muda("destaque", v)} />
              <Campo rotulo="Ordem" dica="Menor vem antes.">
                <Input inputMode="numeric" value={f.ordem} onChange={(e) => muda("ordem", e.target.value.replace(/[^\d-]/g, ""))} />
              </Campo>
            </fieldset>

            <DialogFooter className="gap-2 sm:justify-between">
              {conteudo ? (
                <Button type="button" variant="ghost" className="text-red-300 hover:text-red-300" onClick={() => setApagar(true)}>
                  <Trash2 aria-hidden /> Excluir
                </Button>
              ) : <span />}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
                <Button type="submit" disabled={salvar.isPending || !!enviando || f.titulo.trim().length < 2}>
                  {salvar.isPending && <Loader2 className="animate-spin" aria-hidden />} {conteudo ? "Salvar" : "Criar conteúdo"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={apagar} onOpenChange={setApagar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{conteudo?.titulo}"?</AlertDialogTitle>
            <AlertDialogDescription>
              O conteúdo sai das trilhas e o progresso de quem já fez some. Para tirar do ar sem perder nada, despublique.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); excluir.mutate(); }} disabled={excluir.isPending}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function Interruptor({ id, rotulo, dica, valor, onChange }: { id: string; rotulo: string; dica?: string; valor: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-semibold">{rotulo}</span>
        {dica && <span className="block text-xs text-muted-foreground">{dica}</span>}
      </label>
      <Switch id={id} checked={valor} onCheckedChange={onChange} />
    </div>
  );
}
