import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import type { Contato } from "@/components/app-parceiro/dados";
import { Button } from "@/components/ui/button";
import { useMeusContatosWise, useRegistrarInteresse } from "@/components/catalogo/dados";
import { useAuth } from "@/hooks/useAuth";
import { linkDoContato } from "@/lib/whatsapp";

// Quem gostou de uma empresa da Comunidade fala com a Wise, não com a empresa (01/2027, migração 103). O botão abre o WhatsApp do gerente de
// parcerias que atende a conta; o cliente da Wise fala também com o consultor dele. O interesse fica registrado enquanto a conversa abre.
// previa: a própria empresa e o time da Wise veem os botões como quem visita, sem abrir conversa.
type Quem = "consultor" | "gerente";
const ROTULO: Record<Quem, string> = { consultor: "Falar com meu consultor da Wise", gerente: "Falar com o gerente de parcerias" };

export function FalarSobreEmpresa({ p, oferta, previa }: { p: { parceiro_id: string; nome: string }; oferta?: { oferta_id: string; titulo: string }; previa?: boolean }) {
  const { perfil } = useAuth();
  const q = useMeusContatosWise(!previa);
  const registrar = useRegistrarInteresse();
  const classe = "h-auto min-h-12 w-full whitespace-normal text-balance px-4 py-2.5 text-center text-[0.9375rem] tracking-tight leading-tight sm:w-auto lg:w-full";
  if (previa) return <Button size="lg" className={classe} onClick={() => toast.info("Quem se interessar fala com o gerente de parcerias da Wise por este botão.")}><MessageCircle aria-hidden />{ROTULO.gerente}</Button>;
  if (q.isLoading) return <Button size="lg" className={classe} disabled><MessageCircle aria-hidden />{ROTULO.gerente}</Button>;
  if (q.error) return <Button size="lg" variant="outline" className={classe} onClick={() => q.refetch()}>Não carregou. Tentar de novo</Button>;
  const pessoas = ([["consultor", q.data?.consultor], ["gerente", q.data?.gerente]] as [Quem, Contato | undefined][]).filter(([, c]) => c);
  if (!pessoas.length) return <p className="text-[0.9375rem]">Gostou? Fale com a Wise pelo grupo da sua empresa no WhatsApp.</p>;
  return (
    <>
      {pessoas.map(([quem, c], i) => {
        const texto = `Olá, ${c!.nome.split(" ")[0]}! Aqui é ${perfil?.nome ?? "da Comunidade"}. Vi ${p.nome} na Comunidade Wise Partners e quero ${oferta ? `a oferta "${oferta.titulo}"` : "receber uma proposta"}.`;
        return (
          <Button key={quem} asChild size="lg" variant={i === 0 ? "default" : "outline"} className={classe}>
            <a href={linkDoContato(c, texto)} target="_blank" rel="noreferrer" onClick={() => registrar.mutate({ parceiroId: p.parceiro_id, ofertaId: oferta?.oferta_id, com: quem })}>
              <MessageCircle aria-hidden />{ROTULO[quem]}<span className="sr-only">, {c!.nome} (abre o WhatsApp)</span>
            </a>
          </Button>
        );
      })}
    </>
  );
}
