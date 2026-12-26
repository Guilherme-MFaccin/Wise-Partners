import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useRotasHub } from "@/lib/hub/rotas";
import { useTarefasEmpresa } from "./dados";

/** Aulas e ferramentas da empresa cliente (26/12/2026): são as mesmas das tarefas, só que soltas, para quem quer achar rápido */
export function MesmasDasTarefas({ oque }: { oque: "aulas" | "ferramentas" }) {
  const r = useRotasHub();
  // Só para quem já tem tarefas: sem plano, não há onde seguir
  if (!useTarefasEmpresa().data?.length) return null;
  return (
    <div className="mb-8 flex flex-col gap-3 rounded-[20px] bg-primary/[0.09] p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-6">
      <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed">
        <strong className="font-semibold">Não há nada novo aqui.</strong> São as mesmas {oque} que já estão dentro das suas tarefas, juntas num lugar só para você rever quando quiser. Para seguir o plano, vá pelas tarefas.
      </p>
      <Link to={r.tarefas} className="pressionavel inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-full bg-primary px-5 text-[0.9375rem] font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:self-auto">
        Ir para as tarefas<ChevronRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
