import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { nomeNivel } from "@/lib/rotulos";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { SeloNivel } from "@/components/comum/Selos";
import { useMeuNivel } from "@/components/portal/dadosV2";

// Meu nível (28/11/2026, resposta R2): o nível, o que ele libera e uma frase com o próximo passo.
// Sem requisitos por grupo, observação nem revisão trimestral (o nível só sobe sozinho; descer é decisão da Wise).
export default function Nivel() {
  const q = useMeuNivel();
  if (q.isLoading) return <Carregando />;
  if (q.error || !q.data) return <ErroCarga erro={q.error ?? "Nível não encontrado."} />;
  const n = q.data;

  if (n.tipo !== "comercial") {
    return (
      <div className="space-y-6">
        <Cabecalho titulo="Meu nível" />
        <section className="rounded-[14px] border border-white/10 bg-card p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nível atual</p>
          <div className="mt-2"><SeloNivel tipo={n.tipo} nivel={n.nivel} className="text-sm" /></div>
          <p className="mt-3 text-sm text-muted-foreground">
            Na parceria institucional, o nível segue o que foi combinado no termo de parceria. Converse com o seu responsável na Wise sobre os próximos passos.
          </p>
        </section>
      </div>
    );
  }

  const nomeAcima = n.acima ? nomeNivel("comercial", n.acima.nivel) : null;
  // Uma frase para subir: o requisito de resultado do nível acima (o que mais pesa no FO-19), ou o primeiro que falta
  const grupos = n.acima ? Object.values(n.acima.grupos ?? {}) : [];
  const falta = grupos.find((g) => !g.cumprido);
  const frase = !n.acima ? null
    : n.acima.cumpre ? `Vocês já cumprem o que o ${nomeAcima} pede. A subida é registrada pela Wise.`
    : (n.acima.grupos?.resultado && !n.acima.grupos.resultado.cumprido ? n.acima.grupos.resultado.descricao : falta?.descricao) || `Fale com o seu responsável na Wise sobre o caminho até o ${nomeAcima}.`;

  return (
    <div className="space-y-6">
      <Cabecalho titulo="Meu nível" descricao="Em que nível a sua empresa está, o que ele libera e qual é o próximo passo?" />

      <section className="rounded-[14px] border border-white/10 bg-card p-4 sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Seu nível</p>
        <div className="mt-2">{n.nivel ? <SeloNivel tipo="comercial" nivel={n.nivel} className="px-3 py-1 text-sm" /> : <span className="text-sm">A definir</span>}</div>
        <h2 className="mt-5 font-semibold">O que ele libera</h2>
        {n.entregas?.length ? (
          <ul className="mt-2 space-y-2 text-sm">
            {n.entregas.map((e) => <li key={e} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-menta-400" aria-hidden />{e}</li>)}
            {n.wise_hub && <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-menta-400" aria-hidden />Acesso ao Wise Hub</li>}
          </ul>
        ) : <p className="mt-2 text-sm text-muted-foreground">As entregas do nível aparecem aqui depois da assinatura.</p>}
      </section>

      {frase ? (
        <section className="flex gap-3 rounded-[14px] border border-menta-500/30 bg-menta-500/5 p-4 sm:p-5">
          <ArrowUpRight className="mt-0.5 h-5 w-5 shrink-0 text-menta-400" aria-hidden />
          <div>
            <h2 className="font-semibold">Para chegar ao {nomeAcima}</h2>
            <p className="mt-1 text-sm">{frase}</p>
          </div>
        </section>
      ) : n.nivel === "A" ? (
        <div className="flex gap-3 rounded-[14px] border border-menta-500/30 bg-menta-500/5 p-4 text-sm">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-menta-400" aria-hidden />
          <p>Vocês estão no nível mais alto do programa.</p>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        As regras completas estão em <Link to="/parceiro/regras" className="text-menta-400 hover:underline">Regras</Link>.
      </p>
    </div>
  );
}
