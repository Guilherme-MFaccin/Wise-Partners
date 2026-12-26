import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { nomeNivel, rotulo, STATUS_ATIVIDADE } from "@/lib/rotulos";

// Selo de nível (28/11/2026): o preto com dourado saiu. Elite em menta cheio, Premium em menta claro, Select em neutro,
// sempre com o escudo, igual ao selo da Comunidade.
const CORES_NIVEL: Record<string, string> = {
  A: "bg-menta-500 text-primary-foreground",
  B: "bg-menta-500/15 text-menta-400",
  C: "bg-white/10 text-foreground",
};

// Selo do parceiro com a regra de 23/12/2026: na parceria comercial, Select só depois dos termos e da prova.
// Antes disso, quem já aceitou os termos é Aspirante e quem ainda está em conversa não tem selo.
// O cliente da Wise já entra como Aspirante, mesmo antes de aceitar (26/12/2026).
export function SeloNivelParceiro({ p, className }: {
  p: { tipo_parceria?: string | null; nivel?: string | null; select_desde?: string | null; data_assinatura?: string | null; cliente_grupo?: boolean | null }; className?: string;
}) {
  if (p.tipo_parceria === "comercial" && !p.select_desde)
    return p.data_assinatura || p.cliente_grupo ? <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-foreground", className)}><ShieldCheck className="h-3.5 w-3.5" aria-hidden />Aspirante</span> : null;
  return p.nivel ? <SeloNivel tipo={p.tipo_parceria} nivel={p.nivel} className={className} /> : null;
}

export function SeloNivel({ tipo, nivel, className }: { tipo?: string | null; nivel?: string | null; className?: string }) {
  if (!nivel) return <Pilula className={className}>Sem nível</Pilula>;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", CORES_NIVEL[nivel], className)}>
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />{nomeNivel(tipo, nivel)}
    </span>
  );
}

type Tom = "neutro" | "menta" | "alerta" | "perigo" | "info";
const TONS: Record<Tom, string> = {
  neutro: "bg-white/10 text-neutro-100",
  menta: "bg-menta-500/15 text-menta-300",
  alerta: "bg-warning/15 text-warning",
  perigo: "bg-destructive/15 text-red-300",
  info: "bg-sky-500/15 text-sky-300",
};

export function Pilula({ children, tom = "neutro", className }: { children: React.ReactNode; tom?: Tom; className?: string }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", TONS[tom], className)}>
      {children}
    </span>
  );
}

const TOM_STATUS: Record<string, Tom> = { ativo: "menta", morno: "alerta", dormente: "perigo", pausado: "neutro" };
export function SeloStatus({ status }: { status?: string | null }) {
  if (!status) return null;
  return <Pilula tom={TOM_STATUS[status] ?? "neutro"}>{rotulo(STATUS_ATIVIDADE, status)}</Pilula>;
}

const TOM_ESTADO: Record<string, Tom> = {
  pendente: "neutro", enviada: "info", validada: "menta", recusada: "perigo", atrasada: "alerta",
  aguardando_fechamento: "neutro", aguardando_compensacao: "info", a_pagar: "alerta", nf_recebida: "info", paga: "menta", cancelada: "neutro",
  fila: "neutro", em_ciclo: "menta", concluido: "info", suspenso: "alerta",
  nova: "info", em_contato: "neutro", reuniao: "info", dados: "info", plano: "info", proposta: "alerta", negociacao: "alerta", nutricao: "neutro", fechada: "menta", perdida: "perigo",
  rascunho: "neutro", publicado: "menta", encerrado: "neutro",
  aberto: "neutro", feito: "menta", vencido: "perigo",
};
export function SeloEstado({ estado, mapa }: { estado?: string | null; mapa: Record<string, string> }) {
  if (!estado) return null;
  return <Pilula tom={TOM_ESTADO[estado] ?? "neutro"}>{rotulo(mapa, estado)}</Pilula>;
}
