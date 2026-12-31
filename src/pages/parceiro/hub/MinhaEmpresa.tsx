import { ExternalLink } from "lucide-react";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { useAuth } from "@/hooks/useAuth";
import { rotuloFaixa } from "@/lib/diagnostico";
import { data, formatarCnpj } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EscolhasDaEmpresa } from "@/components/acordo/Escolhas";
import { useDadosEmpresa, useMarcaAtual, type DadosEmpresa } from "@/components/hub/empresa/dados";
import { CartaoParceria } from "@/components/hub/empresa/Parceria";
import { EsqueletoCartoes, SemAcesso } from "@/components/hub/empresa/Partes";
import { CartaoConsultor } from "@/components/hub/jornada/Consultor";

// Minha empresa (antigo Wise Hub, 11/12/2026; refeita em 16/12/2026).
// Pergunta da tela: "O que a Wise já sabe da empresa, e quem está com vocês?"
// Ordem: quem acompanha (consultor com foto, e-mail e WhatsApp) e quem trouxe, os dados de cadastro, a parceria (16/12/2026:
// o que o parceiro que trouxe a empresa faz e por que trabalha com a Wise) e a ficha que a Wise
// compilou do diagnóstico, das respostas e do relatório (migração 74). A autoavaliação saiu: o cliente não responde nada
// além do que a Wise pediu no Levantamento.
// Estados: carregando (esqueleto), erro (tentar de novo), sem permissão (conta sem empresa), parcial (cadastro incompleto
// ou ficha ainda não preenchida: aviso no lugar).

export default function MinhaEmpresa() {
  const { perfil } = useAuth();
  const dadosQ = useDadosEmpresa();
  const marcaQ = useMarcaAtual();
  const d = dadosQ.data;

  const cabecalho = <Cabecalho titulo="Minha empresa" descricao={`O que a Wise já sabe de ${d?.nome ?? "a empresa"}, e quem está com vocês?`} />;

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (dadosQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (dadosQ.error) return <>{cabecalho}<ErroCarga erro={dadosQ.error} aoTentar={() => dadosQ.refetch()} /></>;
  if (!d) return <>{cabecalho}<SemAcesso /></>;

  return (
    <div className="space-y-5">
      {cabecalho}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-12">
        <QuemEsta d={d} className="lg:col-span-7" />
        <DadosCadastro d={d} className="lg:col-span-5" />
      </div>
      <CartaoParceria marca={marcaQ.data} detalhado />
      <EscolhasDaEmpresa consultoria />
      <Ficha d={d} />
    </div>
  );
}

const cartao = "sombra-cartao rounded-[14px] border border-border bg-card p-5 sm:p-6";

// ------------------------------------------------------------------ quem acompanha e quem trouxe
function QuemEsta({ d, className }: { d: DadosEmpresa; className?: string }) {
  return (
    <section aria-labelledby="quem-titulo" className={cn(cartao, "space-y-5", className)}>
      <h2 id="quem-titulo" className="text-[1.0625rem] font-semibold">Quem está com vocês</h2>
      <div>
        <h3 className="text-xs font-medium text-muted-foreground">Quem acompanha</h3>
        {d.consultor?.nome
          ? <CartaoConsultor consultor={d.consultor} empresa={d.nome} className="mt-3" />
          : <p className="mt-1 text-sm text-muted-foreground">O plano foi montado a partir das suas respostas, sem consultor. As aulas e as ferramentas da Formação ajudam em cada tarefa.</p>}
      </div>
      <div className="border-t border-border pt-4">
        <h3 className="text-xs font-medium text-muted-foreground">Quem trouxe</h3>
        {d.origem ? (
          <div className="mt-2 flex items-center gap-3">
            <AvatarEmpresa nome={d.origem.nome} caminho={d.origem.logo_caminho} tamanho="md" />
            <div className="min-w-0">
              <p className="font-semibold">{d.origem.nome}</p>
              <p className="text-sm text-muted-foreground">Parceiro da Wise Makers que indicou a empresa</p>
            </div>
          </div>
        ) : <p className="mt-1 text-sm text-muted-foreground">A empresa chegou direto pela Wise Makers.</p>}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ dados de cadastro (só o que existe)
function Campo({ rotulo, children, className }: { rotulo: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function DadosCadastro({ d, className }: { d: DadosEmpresa; className?: string }) {
  const site = d.site?.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const faixa = d.faturamento_faixa ? rotuloFaixa(d.faturamento_faixa) : null;
  return (
    <section aria-labelledby="dados-titulo" className={cn(cartao, className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="dados-titulo" className="text-[1.0625rem] font-semibold">Cadastro</h2>
        {d.caminho && <Pilula tom={d.caminho === "lead" ? "menta" : "neutro"}>{d.caminho === "lead" ? "Consultoria" : "Plano pelo formulário"}</Pilula>}
      </div>
      {d.parcial && <p className="mt-3 rounded-[10px] bg-warning/10 px-3 py-2 text-sm text-warning">Parte dos dados do cadastro não carregou. O resto da tela funciona normalmente.</p>}
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Campo rotulo="Nome">{d.nome}</Campo>
        {d.cnpj && <Campo rotulo="CNPJ">{formatarCnpj(d.cnpj)}</Campo>}
        {d.cidade && <Campo rotulo="Cidade">{d.cidade}</Campo>}
        {d.segmento && <Campo rotulo="Segmento">{d.segmento}</Campo>}
        {faixa && <Campo rotulo="Faturamento por mês">{faixa}</Campo>}
        {d.vendedores != null && <Campo rotulo="Pessoas que vendem">{String(d.vendedores)}</Campo>}
        {site && (
          <Campo rotulo="Site" className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
            <a href={d.site!} target="_blank" rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1 rounded-[4px] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="truncate">{site}</span><ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only"> (abre em outra aba)</span>
            </a>
          </Campo>
        )}
      </dl>
      {d.contato && (
        <div className="mt-5 border-t border-border pt-4">
          <h3 className="text-xs font-medium text-muted-foreground">Contato principal</h3>
          <p className="mt-1 font-medium">{d.contato.nome}{d.contato.cargo && <span className="font-normal text-muted-foreground">, {d.contato.cargo}</span>}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {d.contato.email && <span className="break-all">{d.contato.email}</span>}
            {d.contato.whatsapp && <span className="tabular-nums">{d.contato.whatsapp}</span>}
          </p>
        </div>
      )}
      {d.desde && <p className="mt-4 text-xs text-muted-foreground">No portal desde {data(d.desde)}</p>}
    </section>
  );
}

// ------------------------------------------------------------------ ficha compilada pela Wise
function Ficha({ d }: { d: DadosEmpresa }) {
  const secoes = d.ficha?.secoes?.filter((s) => s.itens.length) ?? [];
  if (!secoes.length) {
    return (
      <section className="rounded-[14px] border border-dashed border-border p-6">
        <h2 className="font-semibold">A ficha da empresa ainda está sendo montada</h2>
        <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">
          Depois da conversa de diagnóstico, a Wise reúne aqui o que aprendeu sobre a empresa: o que vende, como vende, a equipe e as ferramentas.
        </p>
      </section>
    );
  }
  return (
    <section aria-labelledby="ficha-titulo" className="space-y-4">
      <div>
        <h2 id="ficha-titulo" className="text-lg font-semibold leading-tight">O que a Wise já sabe da empresa</h2>
        {d.ficha?.fonte && (
          <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">
            Fonte: {d.ficha.fonte}{d.ficha.atualizado_em ? `. Atualizado em ${data(d.ficha.atualizado_em)}` : ""}. Se algo estiver errado, avise o consultor.
          </p>
        )}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {secoes.map((s) => (
          <section key={s.titulo} aria-label={s.titulo} className={cartao}>
            <h3 className="font-semibold">{s.titulo}</h3>
            <dl className="mt-3 divide-y divide-border text-sm">
              {s.itens.map((i) => (
                <div key={i.rotulo} className="grid gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-muted-foreground">{i.rotulo}</dt>
                  <dd className="font-medium leading-snug [overflow-wrap:anywhere]">{i.valor}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </section>
  );
}
