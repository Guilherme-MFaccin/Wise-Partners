import { useState, type ReactNode } from "react";
import { TextoLegal } from "@/components/comum/TextoLegal";
import { Folha } from "@/components/kit/Folha";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAcordoTextos } from "@/hooks/useAcordoTextos";

/** Uma caixa do cadastro: a marcação em cima, a explicação curta e o texto inteiro embaixo, fora da área que marca a caixa. */
export function CaixaAceite({ id, marcado, mudar, rotulo, detalhe, leitura, erro }: {
  id: string; marcado: boolean; mudar: (v: boolean) => void; rotulo: ReactNode; detalhe?: ReactNode; leitura?: ReactNode; erro?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-[15px] leading-snug">
        <Checkbox id={id} checked={marcado} onCheckedChange={(v) => mudar(v === true)} className="mt-0.5 rounded-[4px] border-white/60"
          aria-invalid={!!erro} aria-describedby={erro ? `${id}-erro` : detalhe ? `${id}-detalhe` : undefined} />
        <span>{rotulo}</span>
      </label>
      {(detalhe || leitura) && (
        <div className="pl-7 text-[14px] leading-snug text-neutro-300">
          {detalhe && <p id={`${id}-detalhe`}>{detalhe}</p>}
          {leitura}
        </div>
      )}
      {erro && <p id={`${id}-erro`} role="alert" className="mt-1 pl-7 text-[14px] text-destructive">{erro}</p>}
    </div>
  );
}

/** Botão em forma de link que abre o texto do acordo ou do convite da pesquisa, como está no banco. */
export function LerTexto({ qual, children }: { qual: "consultoria" | "pesquisa"; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const { data, isError, isFetching, refetch } = useAcordoTextos(aberto);
  const t = data?.[qual];
  const titulo = t?.titulo ?? (qual === "consultoria" ? "Acordo da consultoria" : "Convite para a pesquisa");
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex min-h-11 items-center rounded-sm text-[14px] text-menta-300 underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{children}</button>
      </DialogTrigger>
      <Folha className="sm:max-w-2xl sm:p-8" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogTitle className="pr-10 text-[1.75rem] leading-tight tracking-tight">{titulo}</DialogTitle>
        <DialogDescription className={t ? "text-[0.9375rem] leading-relaxed" : "sr-only"}>{t?.resumo ?? "Texto completo"}</DialogDescription>
        {t ? <TextoLegal comTitulo={false} texto={`## ${t.titulo}\n\n${t.texto}`} />
          : isError && !isFetching ? (
            <div role="alert" className="space-y-3 text-[15px]">
              <p>Não conseguimos abrir o texto agora. Pode ser a conexão.</p>
              <Button type="button" variant="outline" className="h-11" onClick={() => refetch()}>Tentar de novo</Button>
            </div>
          ) : <div role="status" aria-label="Carregando o texto" className="space-y-3">{["w-2/3", "w-full", "w-11/12", "w-4/5"].map((w) => <Skeleton key={w} className={`h-4 ${w}`} />)}</div>}
      </Folha>
    </Dialog>
  );
}
