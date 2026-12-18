// Telas que aparecem no lugar do cadastro da página do link do parceiro (/c/:codigo), desde 18/12/2026:
// acima de R$ 300 mil (consultor, agenda e diagnóstico adiantado), e-mail que já tinha cadastro e "Continuar de onde parei".
import { useEffect, useState, type FormEvent, type RefObject } from "react";
import { CalendarClock, CheckCircle2, Loader2, Mail, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CampoCliente } from "@/components/landing/cliente/Pecas";
import { enviarCliente } from "@/lib/landing";

/** Tela estreita (ou toque): usa o seletor nativo do sistema. */
export function useEhCelular() {
  const consulta = "(max-width: 639px), (pointer: coarse)";
  const [sim, setSim] = useState(() => typeof window !== "undefined" && window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const f = () => setSim(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return sim;
}

export function TelaConsultor({ refFoco, nome, agenda, aoAgendar, aoAdiantar }: {
  refFoco: RefObject<HTMLParagraphElement>; nome: string; agenda: string | null; aoAgendar: () => void; aoAdiantar: () => void;
}) {
  return (
    <div className="space-y-5">
      <p ref={refFoco} tabIndex={-1} role="status" className="flex items-center gap-2 text-[21px] font-semibold outline-none">
        <CheckCircle2 className="h-6 w-6 shrink-0 text-menta-400" aria-hidden />Recebemos{nome ? `, ${nome}` : ""}.
      </p>
      <p className="text-base leading-relaxed">Sua empresa se encaixa no Diagnóstico Comercial 360 completo com um consultor da Wise Makers.</p>
      {agenda ? (
        <Button asChild size="lg" className="h-12 w-full rounded-full text-base">
          <a href={agenda} target="_blank" rel="noopener noreferrer" onClick={aoAgendar}><CalendarClock className="mr-2 h-5 w-5" aria-hidden />Escolher o horário da reunião</a>
        </Button>
      ) : (
        <div className="flex items-start gap-3 rounded-[14px] border border-white/10 p-4">
          <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />
          <p className="text-base leading-relaxed">A Wise te chama no WhatsApp que você informou em até 24 horas úteis para marcar a reunião. Responda por lá, por favor.</p>
        </div>
      )}
      <div className="space-y-3 border-t border-white/10 pt-5">
        <p className="text-[15px] leading-snug text-neutro-300">
          Quer ganhar tempo? Você pode adiantar o diagnóstico agora. O consultor chega à reunião com as suas respostas. É opcional.
        </p>
        <Button type="button" variant="outline" size="lg" className="h-12 w-full rounded-full text-base" onClick={aoAdiantar}>Adiantar o diagnóstico</Button>
      </div>
    </div>
  );
}

export function TelaRetomada({ refFoco, email, whatsapp, aoVoltar }: {
  refFoco: RefObject<HTMLParagraphElement>; email: string | null; whatsapp: string | null; aoVoltar: () => void;
}) {
  const algum = !!(email || whatsapp);
  return (
    <div className="space-y-5">
      <p ref={refFoco} tabIndex={-1} role="status" className="flex items-center gap-2 text-[21px] font-semibold outline-none">
        <CheckCircle2 className="h-6 w-6 shrink-0 text-menta-400" aria-hidden />Você já começou o diagnóstico.
      </p>
      <p className="text-base leading-relaxed">
        {algum ? "Mandamos o link para continuar exatamente de onde você parou:" : "Se este e-mail tiver um cadastro, o link para continuar de onde parou chega em instantes."}
      </p>
      {algum && (
        <ul className="space-y-2">
          {email && <li className="flex items-center gap-3 text-base"><Mail className="h-5 w-5 shrink-0 text-menta-400" aria-hidden />{email}</li>}
          {whatsapp && <li className="flex items-center gap-3 text-base"><MessageCircle className="h-5 w-5 shrink-0 text-menta-400" aria-hidden />WhatsApp com {whatsapp}</li>}
        </ul>
      )}
      <p className="text-[15px] leading-snug text-neutro-300">As suas respostas estão salvas. Se não chegar em alguns minutos, confira a caixa de spam ou fale com quem te mandou o link.</p>
      <Button type="button" variant="outline" className="h-11 rounded-full" onClick={aoVoltar}>Voltar</Button>
    </div>
  );
}

export function FormRetomar({ refFoco, codigo, aoVoltar, aoEnviado }: {
  refFoco: RefObject<HTMLParagraphElement>; codigo: string; aoVoltar: () => void;
  aoEnviado: (r: { email: string | null; whatsapp: string | null }) => void;
}) {
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErro("Informe o e-mail do cadastro."); return; }
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      const r = await enviarCliente<{ encontrado: boolean; email?: string; whatsapp?: string; email_ok?: boolean }>({ acao: "retomar", email: email.trim().toLowerCase(), codigo });
      aoEnviado({ email: r.encontrado ? r.email ?? null : null, whatsapp: r.encontrado ? r.whatsapp ?? null : null });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }
  return (
    <form onSubmit={enviar} noValidate className="space-y-5">
      <p ref={refFoco} tabIndex={-1} className="text-[21px] font-semibold outline-none">Continuar de onde parei</p>
      <p className="text-base leading-relaxed">Informe o e-mail do cadastro. Mandamos o link para ele e para o seu WhatsApp, e o diagnóstico abre na etapa em que você parou.</p>
      <CampoCliente id="email-retomar" rotulo="E-mail do cadastro" erro={erro ?? undefined}>
        <Input id="email-retomar" type="email" inputMode="email" autoComplete="email" className="h-12 border-white/40 text-base" value={email}
          onChange={(e) => setEmail(e.target.value)} aria-invalid={!!erro} aria-describedby={erro ? "email-retomar-erro" : undefined} />
      </CampoCliente>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" size="lg" className="h-12 flex-1 rounded-full text-base" disabled={enviando}>
          {enviando ? <><Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden />Enviando…</> : "Mandar o link"}
        </Button>
        <Button type="button" variant="outline" size="lg" className="h-12 rounded-full text-base" onClick={aoVoltar}>Voltar</Button>
      </div>
    </form>
  );
}
