import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toastErro } from "@/lib/erros";
import { Button } from "@/components/ui/button";
import { ComoFazerAnuncio } from "@/components/portal/EtapasOnboarding";
import { Dinheiro } from "@/components/kit/Dinheiro";
import { BotaoContato } from "./FalarComWise";
import type { Contato, Passo } from "./dados";

// Uma coisa por vez: o banco escolhe o que mais importa agora e o Início mostra só ela, com o único botão cheio da tela.
export function ProximoPasso({ passo, contato, empresa }: { passo: Passo; contato: Contato; empresa: string }) {
  switch (passo.chave) {
    case "contar":
      return (
        <Cartao titulo={`Como está a venda para ${passo.cliente}?`}
          texto={`A Wise apresentou este cliente a você. Conte em que pé está, leva um toque.${passo.mais > 0 ? ` Depois ${passo.mais === 1 ? "falta mais um" : `faltam mais ${passo.mais}`}.` : ""}`}>
          <Button asChild size="lg"><Link to={`/parceiro/clientes/${passo.id}?contar=1`}>Contar como está</Link></Button>
        </Cartao>
      );
    case "nota":
      return (
        <Cartao titulo={<>Mande a nota fiscal{passo.valor != null && <> de <Dinheiro valor={passo.valor} /></>}</>}
          texto={`A comissão de ${passo.cliente} foi liberada. Com a nota (ou a fatura, fora do Brasil), a Wise faz o pagamento.`}>
          <BotaoContato size="lg" contato={contato} rotulo="Mandar a nota" texto={`Oi! Aqui é da ${empresa}. Segue a nota fiscal da comissão de ${passo.cliente}.`} />
          <Button asChild size="lg" variant="ghost"><Link to="/parceiro/ganhos">Ver a comissão</Link></Button>
        </Cartao>
      );
    case "mandar_link":
      return (
        <Cartao titulo="Mande o seu link para um cliente" texto="Escolha um cliente que quer vender mais. Ele faz o diagnóstico gratuito e fica registrado como seu.">
          <Button asChild size="lg"><Link to="/parceiro/indicar">Mandar o link</Link></Button>
          <JaFiz etapa="link_enviado" rotulo="Já mandei" />
        </Cartao>
      );
    case "anuncio":
      return (
        <Cartao titulo="Conte a novidade aos seus clientes" texto="Um post simples dizendo que a sua empresa é parceira da Wise. O texto já está pronto para copiar.">
          <ComoFazerAnuncio rotulo="Ver o texto pronto" cheio />
          <JaFiz etapa="anuncio" rotulo="Já publiquei" />
        </Cartao>
      );
    default:
      return (
        <Cartao titulo={passo.andamento > 0 ? "Quem mais pode vender melhor?" : "Indique o seu próximo cliente"}
          texto="Pense num cliente que reclama de vendas. Mandar o link leva menos de um minuto.">
          <Button asChild size="lg"><Link to="/parceiro/indicar">Indicar um cliente</Link></Button>
        </Cartao>
      );
  }
}

function Cartao({ titulo, texto, children }: { titulo: ReactNode; texto: string; children: ReactNode }) {
  return (
    <section aria-labelledby="t-proximo" className="rounded-[22px] border border-menta-500/40 bg-card p-5">
      <p className="text-[0.8125rem] font-medium text-muted-foreground">Próximo passo</p>
      <h2 id="t-proximo" className="mt-1 text-balance break-words text-xl font-semibold leading-snug tracking-[-0.015em]">{titulo}</h2>
      <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{texto}</p>
      <div className="mt-5 flex flex-col gap-2 [&>*]:w-full">{children}</div>
    </section>
  );
}

// Dois passos que o portal não consegue ver: a pessoa diz que já fez (marcas_onboarding)
function JaFiz({ etapa, rotulo }: { etapa: "link_enviado" | "anuncio"; rotulo: string }) {
  const { perfil } = useAuth();
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("marcas_onboarding" as any).insert({ parceiro_id: perfil!.parceiro_id, etapa });
      if (error && error.code !== "23505") throw error;
    },
    onSuccess: () => {
      toast.success("Anotado.");
      qc.invalidateQueries({ queryKey: ["app-parceiro"] });
      qc.invalidateQueries({ queryKey: ["etapas-onboarding"] });
    },
    onError: toastErro,
  });
  return <Button size="lg" variant="ghost" disabled={m.isPending} onClick={() => m.mutate()}>{m.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />} {rotulo}</Button>;
}
