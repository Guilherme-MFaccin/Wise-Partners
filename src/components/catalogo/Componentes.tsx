import { useEffect, useState } from "react";
import { urlImagemEmpresa } from "@/lib/imagens";
import { toast } from "sonner";
import { BadgePercent, CalendarDays, CheckCircle2, ExternalLink, Loader2, Lock } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { data, semTravessao } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { useCategoriasLista, usePedirParceria } from "./dados";

// Logo da empresa (bucket público "logos") ou as iniciais, quando não há logo ou a imagem não carrega
export function AvatarEmpresa({ nome, caminho, tamanho = "md", className }: { nome: string; caminho: string | null; tamanho?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  const url = !falhou ? urlImagemEmpresa(caminho) : null;
  const iniciais = nome.split(/\s+/).filter((p) => p.length > 2 || /^[A-Z0-9]/.test(p)).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || nome.slice(0, 2).toUpperCase();
  // xs e sm (07/12/2026): logo da empresa na lista e no cartão de tarefas; o canto acompanha o tamanho
  const lado = { xs: "h-5 w-5 rounded-[5px] text-[8px]", sm: "h-8 w-8 rounded-[8px] text-[10px]", md: "h-11 w-11 rounded-[10px] text-sm", lg: "h-14 w-14 rounded-[10px] text-base" }[tamanho];
  return url ? (
    <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFalhou(true)} className={cn("shrink-0 border border-white/10 bg-puro object-contain", lado, className)} />
  ) : (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center border border-white/10 bg-muted font-semibold text-foreground", lado, className)}>{iniciais}</span>
  );
}

// Capa da empresa (05/12/2026, migração 60): a imagem do site da empresa atrás da logo, no cartão e na página.
// Sem imagem (ou se ela falhar), um degradê com os tokens da marca, para os cartões manterem a mesma altura.
// Nenhuma empresa fica sem capa (06/12/2026): sem banner próprio, ou se ele não abrir, entra a imagem da área da categoria
// principal (public/comunidade/_areas/<area>.jpg). O degradê fica só para o caso de nenhuma imagem abrir.
export function CapaEmpresa({ caminho, area, className }: { caminho: string | null | undefined; area?: string | null; className?: string }) {
  const propria = urlImagemEmpresa(caminho);
  const fontes = [propria, `/comunidade/_areas/${area || "outros"}.jpg`].filter(Boolean) as string[];
  const [tentativa, setTentativa] = useState(0);
  const [carregou, setCarregou] = useState(false);
  const url = fontes[tentativa] ?? null;
  return (
    <div aria-hidden className={cn("relative overflow-hidden bg-[linear-gradient(135deg,hsl(var(--primary)/0.28),hsl(var(--muted))_70%)]", className)}>
      {url && (
        <img key={url} src={url} alt="" loading="lazy" decoding="async" onLoad={() => setCarregou(true)} onError={() => { setCarregou(false); setTentativa((t) => t + 1); }}
          className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none", carregou ? "opacity-100" : "opacity-0")} />
      )}
    </div>
  );
}

// Empresa da comunidade que quer ser parceira: o pedido entra na fila de candidatos (a conversa de entrada continua)
export function DialogoParceria({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const pedir = usePedirParceria();
  const cats = useCategoriasLista();
  const [f, setF] = useState({ categoria_id: "", clientes_ativos: "", aceite_termo_parceiro: false });
  const [tocado, setTocado] = useState(false);
  useEffect(() => { if (aberto) { setF({ categoria_id: "", clientes_ativos: "", aceite_termo_parceiro: false }); setTocado(false); } }, [aberto]);
  const erros = {
    categoria_id: !f.categoria_id ? "Escolha a categoria da sua empresa." : "",
    clientes_ativos: !/^\d{1,7}$/.test(f.clientes_ativos) ? "Informe um número aproximado." : "",
    aceite: !f.aceite_termo_parceiro ? "Aceite o termo de adesão para enviar o pedido." : "",
  };
  const valido = Object.values(erros).every((e) => !e);
  const opcoes = (cats.data ?? []).filter((c) => c.tipo === "comercial" || c.tipo === "institucional");
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Quero ser parceiro do programa</DialogTitle>
          <DialogDescription>A equipe da Wise fala com você pelo WhatsApp e marca uma conversa de entrada de 45 minutos. O seu acesso continua o mesmo.</DialogDescription>
        </DialogHeader>
        <form id="form-parceria" noValidate className="space-y-4" onSubmit={(e) => {
          e.preventDefault(); setTocado(true);
          if (valido) pedir.mutate(f, { onSuccess: () => { toast.success("Pedido enviado. A Wise fala com você pelo WhatsApp."); fechar(); } });
        }}>
          <div className="space-y-1.5">
            <Label htmlFor="par-cat">Categoria da sua empresa</Label>
            <Select value={f.categoria_id} onValueChange={(v) => setF((x) => ({ ...x, categoria_id: v }))}>
              <SelectTrigger id="par-cat" aria-invalid={tocado && !!erros.categoria_id} aria-describedby={tocado && erros.categoria_id ? "par-cat-erro" : undefined}><SelectValue placeholder="Escolha a categoria" /></SelectTrigger>
              <SelectContent>{opcoes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
            </Select>
            {tocado && erros.categoria_id && <p id="par-cat-erro" className="text-xs text-destructive">{erros.categoria_id}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="par-cli">Clientes ativos, mais ou menos</Label>
            <Input id="par-cli" inputMode="numeric" value={f.clientes_ativos} onChange={(e) => setF((x) => ({ ...x, clientes_ativos: e.target.value.replace(/\D/g, "").slice(0, 7) }))}
              aria-invalid={tocado && !!erros.clientes_ativos} aria-describedby={tocado && erros.clientes_ativos ? "par-cli-erro" : undefined} />
            {tocado && erros.clientes_ativos && <p id="par-cli-erro" className="text-xs text-destructive">{erros.clientes_ativos}</p>}
          </div>
          <label className="flex items-start gap-3 text-sm">
            <Checkbox checked={f.aceite_termo_parceiro} onCheckedChange={(v) => setF((x) => ({ ...x, aceite_termo_parceiro: v === true }))} className="mt-0.5" aria-invalid={tocado && !!erros.aceite} aria-describedby={tocado && erros.aceite ? "par-aceite-erro" : undefined} />
            <span>Li e aceito o <a href="/parceiros/termo" target="_blank" rel="noreferrer" className="text-menta-300 underline underline-offset-2">termo de adesão do programa<span className="sr-only"> (abre em outra aba)</span></a>.</span>
          </label>
          {tocado && erros.aceite && <p id="par-aceite-erro" className="text-xs text-destructive">{erros.aceite}</p>}
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={fechar}>Cancelar</Button>
          <Button type="submit" form="form-parceria" disabled={pedir.isPending}>{pedir.isPending && <Loader2 className="animate-spin" />}Enviar pedido</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
