import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok } from "@/lib/erros";
import { data } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { baixarCertificadoPdf, useProgresso, type Certificado, type Trilha } from "@/components/capacitacao-parceiro/dados";

export function ListaCertificados({ certificados, parceiro, mostrarPessoa }: { certificados: Certificado[]; parceiro?: string; mostrarPessoa?: boolean }) {
  return (
    <ul className="mt-3 divide-y divide-white/5">
      {certificados.map((c) => (
        <li key={c.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{mostrarPessoa ? c.nome_pessoa : c.titulo_trilha}</p>
            <p className="text-xs text-muted-foreground">
              {mostrarPessoa && <>{c.titulo_trilha} · </>}Versão {c.versao} · emitido em {data(c.emitido_em)} · código {c.codigo}
              {!c.ativo && " · inativo"}
            </p>
          </div>
          <Button size="sm" variant="outline" className="shrink-0" onClick={() => baixarCertificadoPdf(c, parceiro)}><Download /> Baixar PDF</Button>
        </li>
      ))}
    </ul>
  );
}

// Equipe da empresa (só o responsável): progresso de cada pessoa por trilha e certificados
export function Equipe({ trilhas, modulos, parceiro }: { trilhas: Trilha[]; modulos: { id: string; trilha_id: string }[]; parceiro?: string }) {
  const { perfil } = useAuth();
  const empresaQ = useProgresso("empresa");
  const pessoasQ = useQuery({
    enabled: !!perfil?.parceiro_id,
    queryKey: ["portal-usuarios-capacitacao", perfil?.parceiro_id],
    queryFn: async () => ok<any>(await supabase.from("perfis").select("id, nome, email, ativo")
      .eq("parceiro_id", perfil!.parceiro_id).order("nome")) as { id: string; nome: string; email: string; ativo: boolean }[],
  });
  const linhas = useMemo(() => {
    const prog = empresaQ.data?.progresso ?? [];
    const certs = empresaQ.data?.certificados ?? [];
    return (pessoasQ.data ?? []).filter((p) => p.ativo).map((p) => ({
      pessoa: p,
      porTrilha: trilhas.map((t) => {
        const ids = new Set(modulos.filter((m) => m.trilha_id === t.id).map((m) => m.id));
        const feitos = prog.filter((g) => g.perfil_id === p.id && ids.has(g.modulo_id)).length;
        const cert = certs.find((c) => c.perfil_id === p.id && c.trilha_id === t.id);
        return { trilha: t, total: ids.size, feitos, cert };
      }),
    }));
  }, [empresaQ.data, pessoasQ.data, trilhas, modulos]);

  if (empresaQ.isLoading || pessoasQ.isLoading) return <Carregando />;
  if (empresaQ.error || pessoasQ.error) return <ErroCarga erro={empresaQ.error || pessoasQ.error} />;
  const certs = (empresaQ.data?.certificados ?? []).filter((c) => c.ativo);
  // Quem trabalha sem outra pessoa no portal não precisa de um quadro da equipe com o próprio nome
  if (linhas.length < 2 && !certs.some((c) => c.perfil_id !== perfil?.id)) return null;

  return (
    <section className="rounded-[14px] border border-white/10 bg-card p-4 sm:p-5">
      <h2 className="font-semibold">Equipe</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Progresso das pessoas da empresa. Uma pessoa certificada no curso Como vender a Wise Makers já conta para o nível Select.
      </p>
      <ul className="mt-4 space-y-3">
        {linhas.map(({ pessoa, porTrilha }) => (
          <li key={pessoa.id} className="rounded-[10px] border border-white/10 p-3">
            <p className="text-sm font-semibold">{pessoa.nome}</p>
            <p className="truncate text-xs text-muted-foreground">{pessoa.email}</p>
            <ul className="mt-2 space-y-1.5">
              {porTrilha.map(({ trilha, total, feitos, cert }) => (
                <li key={trilha.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="min-w-0 flex-1">{trilha.titulo}</span>
                  <span className="text-xs text-muted-foreground">{feitos} de {total} módulos</span>
                  {cert ? <Pilula tom="menta">Certificado v{cert.versao}</Pilula> : feitos > 0 ? <Pilula tom="info">Em andamento</Pilula> : <Pilula>Não iniciada</Pilula>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {certs.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold">Certificados da empresa ({certs.length})</h3>
          <ListaCertificados certificados={certs} parceiro={parceiro} mostrarPessoa />
        </>
      )}
    </section>
  );
}
