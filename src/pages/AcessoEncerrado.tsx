import { useAuth } from "@/hooks/useAuth";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { data } from "@/lib/formato";
import { FimDaConsultoria } from "@/components/acordo/FimDaConsultoria";
import { useMinhaConsultoria } from "@/components/acordo/dados";

// Acesso com prazo (21/12/2026, migração 89): depois do último dia a área da empresa fecha e a renovação é com a Wise Makers.
export default function AcessoEncerrado({ ate }: { ate: string }) {
  const { sair, session } = useAuth();
  // Acabou junto com a consultoria: a pessoa vê o que a empresa fez e como continuar
  const fim = useMinhaConsultoria().data;
  if (fim?.encerrada) return <FimDaConsultoria c={fim} />;
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-center">
      <div className="max-w-md space-y-4">
        <Logo className="mx-auto h-8" />
        <h1 className="text-xl font-bold">O seu acesso terminou em {data(ate)}</h1>
        <p className="text-sm text-muted-foreground">
          O acesso de {session?.user.email} ao Portal Wise Partners valia até {data(ate)}. Para continuar usando o plano, as tarefas e a Formação, fale com a Wise Makers e renove o acesso.
        </p>
        <Button variant="secondary" onClick={() => sair()}>Sair</Button>
      </div>
    </div>
  );
}
