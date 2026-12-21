import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Check, Copy, Printer, SearchX } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { dataExtenso } from "@/lib/formato";
import { duracao } from "@/components/hub/formacao/dados";

type Verificacao = { origem: "formacao" | "parceiro"; nome: string; trilha: string; emitido_em: string; minutos: number; versao?: number };

// Página pública que confere um certificado pelo código, para qualquer visitante (verificar_certificado, migração 91):
// o da Formação das empresas e o da trilha do parceiro (Como vender a Wise Makers).
// Fica no escuro como as outras páginas públicas; ao imprimir, troca para o tema claro e cabe numa folha A4 deitada.
export default function Certificado() {
  const { codigo = "" } = useParams();
  const cod = codigo.trim().toUpperCase();
  const valido = /^[A-Z0-9]{6,20}$/.test(cod);
  const q = useQuery({
    queryKey: ["certificado-publico", cod],
    enabled: valido,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("verificar_certificado" as any, { p_codigo: cod });
      if (!error) return (data ?? null) as Verificacao | null;
      // Sem a migração 91 aplicada, confere só a Formação, como antes
      if (!/verificar_certificado|PGRST202|function/i.test(`${error.code ?? ""} ${error.message ?? ""}`)) throw error;
      const antigo = await supabase.rpc("formacao_verificar_certificado" as any, { p_codigo: cod });
      if (antigo.error) throw antigo.error;
      return antigo.data ? ({ origem: "formacao", ...(antigo.data as object) } as Verificacao) : null;
    },
  });
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
  useEffect(() => {
    document.title = q.data ? `Certificado de ${q.data.nome} | Wise Makers` : "Verificação de certificado | Wise Makers";
  }, [q.data]);

  // Impressão no tema claro (tokens de :root), voltando ao escuro depois
  useEffect(() => {
    const raiz = document.documentElement;
    let estava = false;
    const antes = () => { estava = raiz.classList.contains("dark"); raiz.classList.remove("dark"); };
    const depois = () => { if (estava) raiz.classList.add("dark"); };
    window.addEventListener("beforeprint", antes);
    window.addEventListener("afterprint", depois);
    return () => { window.removeEventListener("beforeprint", antes); window.removeEventListener("afterprint", depois); };
  }, []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não deu para copiar. Copie o endereço na barra do navegador.");
    }
  }

  const invalido = !valido || (q.isSuccess && !q.data);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground print:min-h-0 print:bg-card">
      <style>{"@page { size: A4 landscape; margin: 12mm; }"}</style>
      <header className="border-b border-white/10 print:hidden">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="Wise Makers, página inicial"><Logo className="h-7" /></Link>
          <span className="text-[0.8125rem] font-medium text-muted-foreground">Verificação de certificado</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14 print:max-w-none print:p-0">
        {valido && q.isLoading && (
          <div className="aspect-[1.414] w-full animate-pulse rounded-[20px] bg-card" aria-busy="true" aria-label="Conferindo o certificado" />
        )}

        {q.isError && (
          <div role="alert" className="mx-auto max-w-md space-y-3 text-center">
            <p className="text-lg font-semibold">Não conseguimos conferir agora</p>
            <p className="text-sm text-muted-foreground">A verificação está fora do ar por um momento. Tente de novo em instantes.</p>
            <Button variant="outline" onClick={() => q.refetch()}>Tentar de novo</Button>
          </div>
        )}

        {invalido && (
          <div className="mx-auto max-w-md space-y-4 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-muted-foreground" aria-hidden>
              <SearchX className="h-6 w-6" />
            </span>
            <h1 className="font-display text-[1.75rem] font-bold leading-tight tracking-[-0.02em]">Certificado não encontrado</h1>
            <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
              Nenhum certificado da Wise Makers tem o código <span className="break-all font-semibold tabular-nums text-foreground">{cod || "informado"}</span>.
              Confira se o código foi digitado igual ao que está no certificado, com letras e números.
            </p>
            <Button asChild variant="outline"><Link to="/">Conhecer a Wise Makers</Link></Button>
          </div>
        )}

        {q.data && (
          <>
            <article aria-label="Certificado"
              className="relative overflow-hidden rounded-[20px] border border-white/10 bg-card px-6 py-10 text-center sm:px-14 sm:py-16 print:rounded-none print:border-2 print:px-16 print:py-14 print:shadow-none">
              <div className="absolute inset-x-0 top-0 h-1.5 bg-menta-500" aria-hidden />
              <div className="flex justify-center"><Logo className="h-8 sm:h-9" /></div>
              <p className="mt-8 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:mt-10">Certificado de conclusão</p>
              <p className="mt-6 text-[0.9375rem] text-muted-foreground">Certificamos que</p>
              <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.1] tracking-[-0.024em] sm:text-[2.75rem] print:text-[2.75rem]">{q.data.nome}</h1>
              <p className="mt-5 text-[0.9375rem] text-muted-foreground">concluiu a trilha</p>
              <p className="mx-auto mt-2 max-w-[32ch] text-[1.25rem] font-semibold leading-snug sm:text-[1.5rem]">{q.data.trilha}</p>
              <p className="mt-3 text-[0.9375rem] text-muted-foreground">
                {q.data.origem === "parceiro"
                  ? `do Programa Wise Partners${q.data.versao ? `, versão ${q.data.versao}` : ""}.`
                  : `da formação da Wise Makers${duracao(q.data.minutos) ? `, com ${duracao(q.data.minutos)} de conteúdo` : ""}.`}
              </p>

              <dl className="mx-auto mt-10 grid max-w-xl grid-cols-1 gap-4 border-t border-white/10 pt-6 text-left sm:grid-cols-2 sm:text-center">
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Emitido em</dt>
                  <dd className="mt-0.5 font-semibold">{dataExtenso(q.data.emitido_em)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Código de verificação</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums tracking-[0.06em]">{cod}</dd>
                </div>
              </dl>
              <p className="mt-6 hidden text-xs text-muted-foreground print:block">Confira em {window.location.origin}/certificado/{cod}</p>
            </article>

            <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row sm:justify-between print:hidden">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <BadgeCheck className="h-5 w-5 shrink-0 text-menta-400" aria-hidden />
                Certificado válido, conferido agora pela Wise Makers.
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={copiar}>{copiado ? <Check aria-hidden /> : <Copy aria-hidden />} {copiado ? "Copiado" : "Copiar link"}</Button>
                <Button onClick={() => window.print()}><Printer aria-hidden /> Imprimir</Button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
