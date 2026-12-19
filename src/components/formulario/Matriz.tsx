// As 5 frases de cada pilar (Diagnóstico 360). Nota de 1 a 5 ou "Não sei" (fica fora das médias).
// Nota 4 ou 5 abre o pedido de exemplo, com ditado. No celular, uma frase por vez.
import { useEffect, useId, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { BotaoDitado } from "@/components/formulario/Campos";
import { BotaoGuia } from "@/components/formulario/Guia";
import { chaveFrase, notaFrase, type Etapa, type Questionario, type Resposta, type Respostas } from "@shared/diagnostico360";

type Mudar = (id: string, r: Resposta | null) => void;

function Frase({ cfg, etapa, angulo, resp, mudar, indice }: { cfg: Questionario; etapa: Etapa; angulo: string; resp: Respostas; mudar: Mudar; indice: number }) {
  const base = useId();
  const chave = chaveFrase(etapa.pilar!, angulo);
  const r = resp[chave];
  const nota = notaFrase(resp, etapa.pilar!, angulo);
  const nome = cfg.angulos.find((a) => a.chave === angulo)?.nome ?? angulo;
  const set = (v: number) => mudar(chave, nota === v ? null : { v, em: new Date().toISOString(), x: v >= 4 ? r?.x : undefined });
  return (
    <div className="space-y-3 rounded-[18px] border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <p className="text-[13px] text-neutro-300">Frase {indice} de 5, ângulo {nome}</p>
      <p id={`${base}-f`} className="text-[17px] font-semibold leading-snug text-neutro-100">{etapa.frases?.[angulo]}</p>
      <div role="radiogroup" aria-labelledby={`${base}-f`} className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {cfg.escala.map((e) => {
          const ativo = nota === e.nota;
          return (
            <button key={e.nota} type="button" role="radio" aria-checked={ativo} onClick={() => set(e.nota)}
              className={cn("flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-[12px] border px-1 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                ativo ? "border-primary bg-primary text-primary-foreground" : "border-white/25 hover:border-white/50")}>
              <span className="text-[19px] font-semibold tabular-nums">{e.nota}</span>
              <span className="text-[12px] leading-tight">{e.rotulo}</span>
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={nota === 0} onClick={() => set(0)}
          className={cn("flex min-h-16 items-center justify-center rounded-[12px] border px-1 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            nota === 0 ? "border-primary bg-primary text-primary-foreground" : "border-dashed border-white/30 hover:border-white/50")}>
          {nota === 0 && <Check className="mr-1 h-4 w-4" aria-hidden />}Não sei
        </button>
      </div>
      {nota !== null && nota >= 4 && (
        <div className="space-y-2">
          <label htmlFor={`${base}-x`} className="text-[15px] font-semibold">Dê um exemplo de quando isso aconteceu</label>
          <Textarea id={`${base}-x`} rows={2} className="min-h-20 border-white/40 text-base" placeholder="Uma ou duas frases bastam"
            value={r?.x ?? ""} onChange={(e) => mudar(chave, { ...r!, x: e.target.value.slice(0, 1000), em: new Date().toISOString() })} />
          <BotaoDitado rotulo="exemplo" aoTexto={(t) => mudar(chave, { ...r!, x: ((r?.x ? r.x + " " : "") + t).slice(0, 1000), em: new Date().toISOString() })} />
        </div>
      )}
    </div>
  );
}

export function MatrizPilar({ cfg, etapa, resp, mudar, celular }: { cfg: Questionario; etapa: Etapa; resp: Respostas; mudar: Mudar; celular: boolean }) {
  const angs = cfg.angulos.map((a) => a.chave);
  const primeiraSem = angs.findIndex((a) => notaFrase(resp, etapa.pilar!, a) === null);
  const [atual, setAtual] = useState(primeiraSem < 0 ? 0 : primeiraSem);
  useEffect(() => { setAtual(primeiraSem < 0 ? 0 : primeiraSem); }, [etapa.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const feitas = angs.filter((a) => notaFrase(resp, etapa.pilar!, a) !== null).length;

  return (
    <section aria-label={`Frases do pilar ${etapa.titulo}`} className="space-y-4">
      <div className="space-y-2 rounded-[18px] border border-primary/40 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <h3 className="min-w-0 flex-1 text-[19px] font-semibold">As 5 frases do pilar</h3>
          <BotaoGuia rotulo="Como dar a nota" titulo={`As 5 frases de ${etapa.titulo}`} guia={etapa.guia_frases}
            frases={cfg.angulos.map((a) => ({ nome: a.nome, texto: etapa.frases?.[a.chave] ?? "", criterio: etapa.guia_frases?.criterios?.[a.chave] }))} />
        </div>
        <p className="max-w-[62ch] text-[15px] leading-relaxed text-neutro-100">{cfg.regra_frases}</p>
        <p className="text-[14px] text-neutro-300">{cfg.escala.map((e) => `${e.nota} ${e.rotulo.toLowerCase()}`).join(", ")}.</p>
      </div>
      {celular ? (
        <>
          <Frase cfg={cfg} etapa={etapa} angulo={angs[atual]} resp={resp} mudar={mudar} indice={atual + 1} />
          <div className="flex items-center justify-between gap-2">
            <Button type="button" variant="outline" className="h-11 rounded-full" disabled={atual === 0} onClick={() => setAtual(atual - 1)}>Frase anterior</Button>
            <span className="text-[14px] tabular-nums text-neutro-300" aria-live="polite">{feitas} de 5</span>
            <Button type="button" variant="outline" className="h-11 rounded-full" disabled={atual === angs.length - 1} onClick={() => setAtual(atual + 1)}>Próxima frase</Button>
          </div>
        </>
      ) : (
        angs.map((a, i) => <Frase key={a} cfg={cfg} etapa={etapa} angulo={a} resp={resp} mudar={mudar} indice={i + 1} />)
      )}
    </section>
  );
}
