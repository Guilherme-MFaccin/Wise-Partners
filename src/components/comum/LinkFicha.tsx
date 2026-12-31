import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { podeAbrir } from "@/lib/navegacao";

// O nome da empresa leva à ficha só para quem pode abrir a ficha (Gestão). Para o Time do grupo e o Financeiro, é só o nome.
export function LinkFicha({ id, className, children }: { id: string | null | undefined; className?: string; children: ReactNode }) {
  const { perfil } = useAuth();
  const para = `/app/parceiros/${id}`;
  return id && podeAbrir(perfil, para) ? <Link to={para} className={className}>{children}</Link> : <>{children}</>;
}
