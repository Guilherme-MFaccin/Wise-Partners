import { useId } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toastErro } from "@/lib/erros";
import { data } from "@/lib/formato";
import { useAcordo, useEscolherComunidade, useMinhaComunidade, useResponderAcordo } from "./dados";

// O aviso do primeiro acesso do parceiro: a página já está no ar, e a empresa diz se pode ficar
export function AvisoComunidade() {
  const { data: c } = useMinhaComunidade();
  const escolher = useEscolherComunidade();
  if (!c || c.respondido || c.demonstracao || !c.administra) return null;
  const responder = (sim: boolean) => escolher.mutate(sim, { onSuccess: () => toast.success(sim ? "Combinado. A página fica no ar." : "Pronto. A empresa não aparece mais na Comunidade."), onError: toastErro });
  return (
    <section aria-labelledby="aviso-comunidade" className="mb-6 rounded-[18px] border border-border bg-card p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <h2 id="aviso-comunidade" className="font-semibold">A sua empresa pode aparecer na Comunidade?</h2>
        <p className="mt-1 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          {c.publicada ? <>Preparamos uma página para outras empresas encontrarem vocês. <Link to={`/parceiro/catalogo/${c.id}`} className="font-medium text-foreground underline underline-offset-4">Ver a página</Link>.</> : "Outras empresas do Wise Partners encontram a sua pelo nome e pelo que ela faz."} Dá para mudar depois, em Empresa.
        </p>
      </div>
      <div className="mt-4 flex shrink-0 flex-wrap gap-2 sm:mt-0">
        <Button className="h-11" disabled={escolher.isPending} onClick={() => responder(true)}>Pode aparecer</Button>
        <Button className="h-11" variant="secondary" disabled={escolher.isPending} onClick={() => responder(false)}>Prefiro não aparecer</Button>
      </div>
    </section>
  );
}

// As mesmas escolhas, para mudar depois. A pesquisa só existe para a empresa em consultoria
export function EscolhasDaEmpresa({ consultoria = false, className }: { consultoria?: boolean; className?: string }) {
  const comunidadeQ = useMinhaComunidade();
  const acordoQ = useAcordo(consultoria);
  const escolher = useEscolherComunidade();
  const responder = useResponderAcordo();
  const c = comunidadeQ.data;
  const a = consultoria ? acordoQ.data : null;
  if (!c?.administra) return null;
  return (
    <section aria-label="As suas escolhas" className={className}>
      <h2 className="mb-2 px-1 text-[0.9375rem] font-semibold">As suas escolhas</h2>
      <div className="divide-y divide-border overflow-hidden rounded-[18px] border border-border bg-card">
        <Chave titulo="Aparecer na Comunidade" detalhe="Outras empresas encontram a sua página." ligada={c.aparece} ocupada={escolher.isPending}
          mudar={(v) => escolher.mutate(v, { onSuccess: () => toast.success(v ? "A página está no ar." : "A empresa não aparece mais na Comunidade."), onError: toastErro })} />
        {a && <Chave titulo="Participar da pesquisa" detalhe={`${a.textos.pesquisa.resumo} A consultoria é a mesma com ou sem a pesquisa.`} ligada={!!a.pesquisa?.aceitou} ocupada={responder.isPending}
          mudar={(v) => responder.mutate({ pesquisa: v }, { onSuccess: () => toast.success(v ? "Obrigado por participar." : "Pronto. A empresa saiu da pesquisa."), onError: toastErro })} />}
        {a?.aceito_em && <Dobras className="!rounded-none !border-0"><Dobra titulo={`Acordo da consultoria, aceito em ${data(a.aceito_em)}`}><TextoLegal texto={`## ${a.textos.consultoria.titulo}\n\n${a.textos.consultoria.texto}`} comTitulo={false} /></Dobra></Dobras>}
      </div>
    </section>
  );
}

function Chave({ titulo, detalhe, ligada, ocupada, mudar }: { titulo: string; detalhe: string; ligada: boolean; ocupada: boolean; mudar: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-4 px-4 py-3.5">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer"><span className="block text-[0.9375rem] font-medium">{titulo}</span><span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{detalhe}</span></label>
      <Switch id={id} checked={ligada} disabled={ocupada} onCheckedChange={mudar} />
    </div>
  );
}
