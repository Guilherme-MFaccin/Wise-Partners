import { Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EmpresaCadastrada } from "@/hooks/useConferirCnpj";
import { linkDoContato } from "@/lib/whatsapp";

// As duas peças da conferência do CNPJ, iguais no cadastro do cliente e no do parceiro.

/** Linha de ajuda sob o campo do CNPJ. Fica sempre na tela, para o leitor de telas anunciar a mudança. */
export function AjudaCnpj({ id, conferindo, semRazao }: { id: string; conferindo: boolean; semRazao: boolean }) {
  return (
    <p id={id} role="status" className="text-[14px] leading-snug text-neutro-300 empty:hidden">
      {conferindo ? <><Loader2 className="mr-1.5 inline size-3.5 motion-safe:animate-spin" aria-hidden />Conferindo o CNPJ</>
        : semRazao ? "Não encontramos o nome da empresa por este CNPJ. Escreva você mesmo." : null}
    </p>
  );
}

/** A empresa já está no portal: em vez de um cadastro novo, o caminho é pedir o acesso ao gerente. */
export function AvisoJaCadastrada({ situacao, cnpj }: { situacao: EmpresaCadastrada; cnpj: string }) {
  const { gerente } = situacao;
  const link = linkDoContato({ telefone: situacao.whatsapp ?? null, email: null },
    `Olá${gerente ? `, ${gerente}` : ""}. A minha empresa, de CNPJ ${cnpj}, já tem cadastro no Wise Partners. Preciso do meu login e da minha senha.`);
  return (
    <section role="alert" aria-labelledby="ja-cadastrada" className="rounded-[18px] border border-menta-500/40 bg-menta-500/10 p-5">
      <h3 id="ja-cadastrada" className="text-[19px] font-semibold leading-snug">Esta empresa já tem cadastro</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-neutro-100">
        {link ? <>Peça o seu login e a sua senha {gerente ? `a ${gerente}, gerente de parcerias da Wise Makers` : "à Wise Makers"}.</>
          : "Peça o seu login e a sua senha à Wise Makers pelo e-mail contato@wisemakers.com.br."}
      </p>
      {link && (
        <Button asChild size="lg" className="mt-4 h-12 w-full rounded-full text-base sm:w-auto">
          <a href={link} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />Pedir no WhatsApp<span className="sr-only"> (abre em outra aba)</span></a>
        </Button>
      )}
    </section>
  );
}
