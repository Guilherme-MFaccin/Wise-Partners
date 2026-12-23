import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { moeda } from "@/lib/formato";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ClipboardList, Lock, Sparkles, Users } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useMeuParceiro } from "@/components/portal/dados";
import { DialogoParceria } from "@/components/catalogo/Componentes";
import { AulasWise } from "@/components/comum/AulasWise";

// O que a Wise faz (28/11/2026): página para a empresa entender a Wise Makers em um minuto e indicar com segurança.
// Promessa, o que o cliente recebe, para quem é, resultados, a jornada com a comissão e as aulas do minicurso em texto.
const FATOS = [
  { icone: Users, numero: "40+", texto: "indústrias e empresas B2B com o comercial estruturado" },
  { icone: Sparkles, numero: "R$ 5 mil", texto: "é o valor de referência do diagnóstico, sem custo para o seu cliente" },
  { icone: ClipboardList, numero: "6 meses", texto: "de plano de ação, com prioridades e indicadores" },
];
const RECEBE = [
  { titulo: "Reunião de diagnóstico", texto: "Cerca de 2 horas, online, pela Matriz de Governança Comercial 5x5: posicionamento, aquisição, conversão, retenção e governança do time." },
  { titulo: "Plano de ação para 6 meses", texto: "O que priorizar, quem faz e como medir. Chega por e-mail em até 2 dias úteis." },
  { titulo: "Acesso ao Wise Hub", texto: "Imersão de mais de 20 horas em quatro módulos, treinamentos curtos, calculadoras, planilhas e checklists." },
];
const PERFIL = ["Tem dois ou mais vendedores", "Fatura a partir de R$ 300 mil por mês", "Precisa estruturar o comercial (metas, funil, rotina)", "Vende produto, não só serviço", "Não é varejo de ticket baixo e giro alto"];
const CASES = [["Florart's Decor", "+89%"], ["Maringá Portas", "+44%"], ["Fusion Alumínios", "+26%"], ["Protectpool", "+21%"]] as const;

type Jornada = { diagnostico: number; preco_mes1: number; preco_mes1_tabela: number; preco_mes2: number; preco_continuidade: number; preco_semanal?: number; pct_pontual: number | null; pct_continuo: number };

// Jornada da consultoria (proposta comercial de 26/11/2026), com os preços e a comissão vindos do banco
function JornadaComPrecos({ indicar }: { indicar: boolean }) {
  const q = useQuery({
    queryKey: ["jornada-wise"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("jornada_wise" as any);
      if (error) throw error;
      return data as Jornada | null;
    },
  });
  if (q.isLoading) return <div className="h-40 rounded-[14px] border border-white/10 bg-card motion-safe:animate-pulse" aria-busy="true" aria-label="Carregando a jornada" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const j = q.data;
  if (!j) return null;
  const pct = (v: number | null) => `${Number(v ?? 0).toLocaleString("pt-BR")}%`;
  const etapas = [
    { n: 0, titulo: "Diagnóstico gratuito", texto: `Reunião de cerca de 2 horas, plano para 6 meses e Wise Hub. Valor de referência ${moeda(j.diagnostico)}, sem custo.`, ganho: null },
    { n: 1, titulo: "Projeto de 1 mês", texto: `Escopo fechado, 4 sessões semanais: ferramentas, equipe treinada e perspectiva de 12 meses. ${moeda(j.preco_mes1)}.`, ganho: pct(j.pct_pontual) },
    { n: 2, titulo: "Projeto de 2 meses", texto: `Escopo fechado, 8 sessões: soma metas, comissão e bônus, playbook e reativação da base. ${moeda(j.preco_mes2)} pelos 2 meses.`, ganho: pct(j.pct_pontual) },
    { n: 3, titulo: "Projeto contínuo", texto: `Desde o primeiro mês: reuniões quinzenais por ${moeda(j.preco_continuidade)} ou semanais por ${moeda(j.preco_semanal ?? 7500)} por mês.`, ganho: `${pct(j.pct_continuo)} da 1ª mensalidade` },
  ];
  return (
    <section aria-labelledby="jornada" className="space-y-3">
      <h2 id="jornada" className="text-lg font-semibold">Se a empresa indicada quiser ir além</h2>
      <p className="max-w-[68ch] text-sm text-neutro-300">O diagnóstico não obriga a nada. Depois dele, a empresa escolhe um projeto de escopo fechado, de 1 ou 2 meses, ou o projeto contínuo, que pode começar já no primeiro mês.</p>
      <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {etapas.map((e) => (
          <li key={e.n} className={`flex min-w-0 flex-col rounded-[14px] border p-5 ${e.n === 0 ? "border-dashed border-menta-500/50" : "border-white/10 bg-card"}`}>
            <span className="text-[28px] font-bold leading-none tabular-nums text-menta-400">{e.n}</span>
            <p className="mt-3 font-semibold">{e.titulo}</p>
            <p className="mt-2 text-sm text-neutro-300">{e.texto}</p>
            {indicar && e.ganho && <p className="mt-auto pt-3 text-sm"><span className="text-neutro-300">Sua comissão: </span><span className="font-semibold tabular-nums">{e.ganho}</span></p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function ConhecerWise() {
  const acesso = useAcessoHub();
  const parceiroQ = useMeuParceiro();
  const [parceria, setParceria] = useState(false);
  const cab = <Cabecalho titulo="O que a Wise faz" descricao="O que a Wise Makers entrega ao seu cliente, para quem é, e como indicar?" />;
  if (acesso.isLoading) {
    return (
      <div className="space-y-8">{cab}
        <div className="grid gap-4 sm:grid-cols-3" aria-busy="true" aria-label="Carregando">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-32 rounded-[14px] border border-white/10 bg-card motion-safe:animate-pulse" />)}
        </div>
        <div className="h-56 rounded-[14px] border border-white/10 bg-card motion-safe:animate-pulse" />
      </div>
    );
  }
  if (acesso.error) return <div>{cab}<ErroCarga erro={acesso.error} aoTentar={() => acesso.refetch()} /></div>;
  const indicar = !!acesso.data?.indicar;
  const a = acesso.data;
  // Parceiro do programa ainda sem o Select: o link depende do curso e da prova
  const semSelect = !!a?.parceiro_programa && parceiroQ.data?.tipo_parceria === "comercial" && !parceiroQ.data.select_desde;
  const naFila = !!a?.pedido_parceria && ["fila", "contatado", "reuniao_marcada"].includes(a.pedido_parceria);

  return (
    <div className="space-y-10">
      {cab}
      <section className="rounded-[22px] border border-menta-500/30 bg-card p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-menta-400">Wise Makers · Grupo Tríade</p>
        <h2 className="mt-2 max-w-[24ch] text-balance text-[1.75rem] font-bold leading-[1.15] tracking-[-0.022em] sm:text-[2.25rem]">
          A consultoria que estrutura o comercial de indústrias e empresas B2B.
        </h2>
        <p className="mt-3 max-w-[60ch] text-muted-foreground">
          Por você, o seu cliente faz um diagnóstico comercial gratuito e sai com um plano para vender mais nos próximos seis meses.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {indicar ? <Button asChild><Link to="/parceiro/indicar">{semSelect ? "Ver como liberar o meu link" : "Copiar o meu link"}<ArrowRight className="ml-1.5 h-4 w-4" aria-hidden /></Link></Button>
            : a?.vinculo_cliente !== "a_confirmar" && !naFila && <Button variant="outline" onClick={() => setParceria(true)}>Quero ser parceiro</Button>}
        </div>
        {!indicar && (
          <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {a?.vinculo_cliente === "a_confirmar" ? "O seu link sai assim que a Wise confirmar que a sua empresa é cliente do grupo."
              : naFila ? "O seu pedido para ser parceiro já está com a Wise, que fala com você pelo WhatsApp."
              : "O link de indicação é de clientes do Grupo Tríade e de parceiros do programa."}
          </p>
        )}
      </section>

      <section aria-label="A Wise Makers em números" className="grid gap-4 sm:grid-cols-3">
        {FATOS.map((f) => (
          <div key={f.numero} className="rounded-[18px] border border-white/10 bg-card p-5">
            <f.icone className="h-5 w-5 text-menta-400" aria-hidden />
            <p className="mt-3 text-[1.75rem] font-bold leading-none tabular-nums">{f.numero}</p>
            <p className="mt-2 text-sm text-muted-foreground">{f.texto}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="t-recebe">
        <h2 id="t-recebe" className="text-[1.375rem] font-semibold tracking-[-0.019em]">O que o seu cliente recebe, sem custo</h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {RECEBE.map((r, i) => (
            <li key={r.titulo} className="rounded-[18px] border border-white/10 bg-card p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-menta-500/15 text-sm font-bold tabular-nums text-menta-400">{i + 1}</span>
              <p className="mt-3 font-semibold">{r.titulo}</p>
              <p className="mt-1 text-sm text-muted-foreground">{r.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[18px] border border-white/10 bg-card p-5">
          <h2 className="text-lg font-semibold">Para quem é</h2>
          <p className="mt-1 text-sm text-muted-foreground">A reunião com a equipe da Wise é para empresas com este perfil. As demais fazem o autodiagnóstico online e recebem o Wise Hub.</p>
          <ul className="mt-3 space-y-2">{PERFIL.map((x) => <li key={x} className="flex gap-2 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-menta-400" aria-hidden />{x}</li>)}</ul>
        </div>
        <div className="rounded-[18px] border border-white/10 bg-card p-5">
          <h2 className="text-lg font-semibold">Resultados de clientes</h2>
          <p className="mt-1 text-sm text-muted-foreground">Vendas nos meses com a Wise, comparadas aos mesmos meses do ano anterior.</p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            {CASES.map(([n, v]) => (
              <div key={n} className="rounded-[14px] border border-white/10 p-3">
                <dd className="text-[1.5rem] font-bold leading-none tabular-nums text-menta-400">{v}</dd>
                <dt className="mt-1 text-sm text-muted-foreground">{n}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <JornadaComPrecos indicar={indicar} />

      <section aria-labelledby="t-aulas">
        <h2 id="t-aulas" className="text-[1.375rem] font-semibold tracking-[-0.019em]">Aulas: como apresentar a Wise</h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">Seis aulas curtas, em texto. Leia aqui ou faça o minicurso com certificado em Capacitação.</p>
        <AulasWise />
      </section>
      <DialogoParceria aberto={parceria} fechar={() => setParceria(false)} />
    </div>
  );
}
