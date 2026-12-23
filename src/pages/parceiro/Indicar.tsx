import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Loader2, MessageCircle, Pencil, QrCode, Store, UserPlus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Bloco, EsqueletoTela } from "@/components/kit/Esqueleto";
import { Folha } from "@/components/kit/Folha";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { linkWhatsApp } from "@/lib/whatsapp";
import { useLinkAfiliado } from "@/components/app-parceiro/dados";
import { CaminhoSelect } from "@/components/portal/CaminhoSelect";
import { useMeuParceiro } from "@/components/portal/dados";

// Indicar (25/12/2026): duas escolhas. Mandar o link com a mensagem já escrita, ou registrar o cliente para a Wise ligar.
// Logo e cores foram para Parceria.
export default function Indicar() {
  const { perfil } = useAuth();
  const q = useMeuParceiro();
  const p = q.data;
  // 23/12/2026: na parceria comercial, o link só existe no nível Select; antes disso a tela mostra o que falta
  const semLink = p?.tipo_parceria === "comercial" && !p.select_desde;
  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <Cabecalho titulo="Indicar" descricao={semLink ? "O que falta para receber o seu link?" : "Como você quer indicar?"} />
      {q.isLoading ? <EsqueletoTela blocos={["h-72", "h-32"]} rotulo="Carregando" />
        : q.error || !p ? <ErroCarga erro={q.error ?? "Empresa não encontrada."} aoTentar={() => q.refetch()} />
        : (
          <div className="space-y-5">
            {semLink ? <CaminhoSelect parceiroId={perfil!.parceiro_id!} titulo="Libere o seu link" /> : <MandarLink empresa={p.nome_fantasia} cliente={p.tipo_parceria === "cliente"} />}
            <GrupoLinhas>
              <Linha icone={UserPlus} titulo="Registrar um cliente" detalhe="Você passa o contato e a Wise fala com ele" to="/parceiro/indicar/registrar" />
              <Linha icone={Store} titulo="O que a Wise faz" detalhe="Para explicar ao cliente com as suas palavras" to="/parceiro/wise-makers" />
            </GrupoLinhas>
          </div>
        )}
    </div>
  );
}

function MandarLink({ empresa, cliente }: { empresa: string; cliente: boolean }) {
  const q = useLinkAfiliado();
  const link = q.data;
  const [texto, setTexto] = useState("");
  const [editando, setEditando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [qr, setQr] = useState(false);
  useEffect(() => {
    if (!link) return;
    setTexto(cliente
      ? `Oi! Conheço o trabalho da Wise Makers e acho que pode ajudar a sua empresa a vender melhor. Eles fazem um diagnóstico comercial gratuito, com um plano de ação no fim. É só entrar por aqui: ${link}`
      : `Oi! A ${empresa} é parceira da Wise Makers e, por isso, os nossos clientes podem fazer um diagnóstico comercial gratuito, com um plano de ação para vender melhor. É só entrar por aqui: ${link}`);
  }, [link, empresa, cliente]);

  if (q.isLoading) return <Bloco className="h-72" />;
  if (q.error || !link) return <ErroCarga erro={q.error ?? "Link indisponível."} aoTentar={() => q.refetch()} />;
  const semLinkNoTexto = !texto.includes(link);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link!);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch { toast.error("Não foi possível copiar agora. Tente de novo."); }
  }

  return (
    <section aria-labelledby="t-mandar" className="rounded-[22px] border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="t-mandar" className="text-lg font-semibold">Mandar o seu link</h2>
        <Button variant="ghost" size="sm" className="-mr-2" aria-expanded={editando} onClick={() => setEditando((v) => !v)}>{editando ? <Check aria-hidden /> : <Pencil aria-hidden />} {editando ? "Pronto" : "Mudar"}</Button>
      </div>
      {editando ? (
        <>
          <Textarea aria-label="Mensagem para o cliente" rows={6} className="mt-3 rounded-[14px] leading-relaxed" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
          {semLinkNoTexto && <p role="status" className="mt-2 text-sm text-warning">O link saiu da mensagem. Sem ele, o cliente não fica registrado como seu.</p>}
        </>
      ) : <p className="mt-3 break-words rounded-[16px] rounded-tl-[4px] bg-muted px-4 py-3 text-[0.9375rem] leading-relaxed">{texto}</p>}
      <Button asChild size="lg" className="mt-5 h-12 w-full text-base"><a href={linkWhatsApp(texto)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden /> Mandar no WhatsApp<span className="sr-only"> (abre em outra aba)</span></a></Button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button size="lg" variant="outline" className="px-3" onClick={copiar}>{copiado ? <Check aria-hidden /> : <Copy aria-hidden />}<span aria-live="polite">{copiado ? "Copiado" : "Copiar link"}</span></Button>
        <Button size="lg" variant="outline" className="px-3" onClick={() => setQr(true)}><QrCode aria-hidden /> QR Code</Button>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Quem se cadastrar pelo link fica registrado como seu cliente.</p>
      <DialogoQr link={link} aberto={qr} onClose={() => setQr(false)} />
    </section>
  );
}

function DialogoQr({ link, aberto, onClose }: { link: string; aberto: boolean; onClose: () => void }) {
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    import("qrcode").then((m) => m.toDataURL(link, { margin: 1, width: 640, errorCorrectionLevel: "M" }))
      .then((u) => vivo && setImg(u)).catch(() => vivo && toast.error("Não foi possível gerar o QR Code."));
    return () => { vivo = false; };
  }, [aberto, link]);
  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onClose()}>
      <Folha className="sm:max-w-sm">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Mostre para o cliente</DialogTitle>
          <DialogDescription>Ele aponta a câmera do celular e entra pelo seu link.</DialogDescription>
        </DialogHeader>
        <div className="mx-auto grid aspect-square w-full max-w-64 place-items-center rounded-[18px] bg-puro p-3">
          {img ? <img src={img} alt="QR Code do seu link" className="size-full" /> : <Loader2 className="animate-spin text-neutral-500" aria-label="Gerando o QR Code" />}
        </div>
        {img && <Button asChild size="lg" variant="outline" className="w-full"><a href={img} download="qr-code-wise-partners.png">Baixar a imagem</a></Button>}
      </Folha>
    </Dialog>
  );
}
