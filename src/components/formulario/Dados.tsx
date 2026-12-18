// Etapa "Envie seus dados": 11 itens, cada um com três saídas (enviar agora, mandar depois, não existe).
// Nunca trava o plano. O relatório de pedidos é lido aqui no navegador: só os indicadores calculados são guardados.
import { useId, useState } from "react";
import Papa from "papaparse";
import { Check, ChevronDown, FileUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { urlEnvio } from "@/lib/formulario/api";
import { calcular, pedidosDasLinhas, type Calculo } from "@/lib/formulario/pedidos";
import { brl, type Etapa, type ItemDados, type Resposta, type Respostas } from "@shared/diagnostico360";

type Mudar = (id: string, r: Resposta | null) => void;
const SAIDAS = [{ v: "enviado", r: "Enviar agora" }, { v: "depois", r: "Mando depois" }, { v: "nao_existe", r: "Não existe" }];
const agora = () => new Date().toISOString();

/** Envia um arquivo para a pasta privada do cadastro e devolve o caminho guardado. */
export async function enviarArquivo(id: string, chave: string, item: string, f: File): Promise<string | null> {
  if (f.size > 50 * 1024 * 1024) throw new Error("O arquivo passa de 50 MB. Divida em partes ou mande depois.");
  const u = await urlEnvio(id, chave, item, f.name);
  const { error } = await supabase.storage.from("formulario-dados").uploadToSignedUrl(u.caminho, u.token, f, { contentType: f.type || undefined });
  if (error) throw new Error("Não deu para enviar o arquivo. Tente de novo.");
  return u.caminho;
}

function ResumoPedidos({ c }: { c: Calculo }) {
  const linhas: [string, string][] = [
    ["Pedidos lidos", `${c.pedidos.toLocaleString("pt-BR")} de ${c.clientes.toLocaleString("pt-BR")} clientes`],
    ["Faturamento médio por mês (12 meses)", brl(c.fat_mensal_12m)],
    ["Ticket médio", brl(c.ticket_medio)],
    ["Os 10 maiores clientes", `${Math.round(c.top10_pct)}% do faturamento`],
    ...(c.intervalo_recompra_dias ? [["Intervalo médio de recompra", `${c.intervalo_recompra_dias} dias`] as [string, string]] : []),
    ...(c.valiosos_parados ? [["Bons clientes parados há mais de 180 dias", String(c.valiosos_parados)] as [string, string]] : []),
  ];
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {linhas.map(([r, v]) => (
        <div key={r} className="rounded-[12px] border border-white/10 p-3">
          <dt className="text-[13px] text-neutro-300">{r}</dt>
          <dd className="text-[17px] font-semibold tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Item({ it, r, mudar, id, chave }: { it: ItemDados; r?: Resposta; mudar: Mudar; id: string; chave: string }) {
  const base = useId();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const saida = typeof r?.v === "string" ? r.v : null;
  const set = (p: Partial<Resposta>) => mudar(it.id, { ...(r ?? {}), ...p, em: agora() } as Resposta);

  async function arquivo(f: File) {
    setErro(null); setEnviando(true);
    try {
      let calc: Calculo | null | undefined;
      if (it.tipo === "pedidos" && /\.(csv|txt)$/i.test(f.name)) {
        const texto = await f.text();
        const lido = Papa.parse<string[]>(texto, { skipEmptyLines: true });
        const { pedidos, faltam } = pedidosDasLinhas(lido.data);
        if (faltam.length) setErro(`Não achamos a coluna de ${faltam.join(", ")}. O arquivo foi guardado mesmo assim, e a Wise lê na mão.`);
        calc = calcular(pedidos);
      }
      const caminho = await enviarArquivo(id, chave, it.id, f);
      set({ v: "enviado", anexos: [...(r?.anexos ?? []), ...(caminho ? [caminho] : [])], ...(calc ? { calc } : {}) });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para enviar o arquivo.");
    } finally { setEnviando(false); }
  }

  return (
    <li className="space-y-3 rounded-[18px] border border-white/10 p-4">
      <div className="space-y-1">
        <p id={`${base}-t`} className="text-[16px] font-semibold leading-snug">{it.texto}{it.essencial && <span className="ml-2 text-[13px] font-normal text-neutro-300">principal</span>}</p>
        {it.ajuda && <p className="max-w-[62ch] text-[14px] leading-snug text-neutro-300">{it.ajuda}</p>}
      </div>
      {it.tipo === "teste100" ? (
        <div className="space-y-2">
          <label className="flex max-w-xs items-center gap-3 text-[15px]">
            <span className="relative flex-1">
              <Input inputMode="numeric" aria-labelledby={`${base}-t`} className="h-12 border-white/40 pr-24 text-base" value={typeof r?.v === "number" ? r.v : ""}
                onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); mudar(it.id, e.target.value ? { v: Math.min(100, n), em: agora() } : null); }} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutro-300" aria-hidden>de 100</span>
            </span>
          </label>
          <div className="flex gap-2">
            {SAIDAS.slice(1).map((s) => (
              <button key={s.v} type="button" aria-pressed={r?.v === s.v} onClick={() => mudar(it.id, r?.v === s.v ? null : { v: s.v, em: agora() })}
                className={cn("min-h-11 rounded-full border px-4 text-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", r?.v === s.v ? "border-primary bg-primary text-primary-foreground" : "border-white/25")}>{s.r}</button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div role="radiogroup" aria-labelledby={`${base}-t`} className="flex flex-wrap gap-2">
            {SAIDAS.map((s) => {
              const ativo = saida === s.v;
              return (
                <button key={s.v} type="button" role="radio" aria-checked={ativo} onClick={() => set({ v: s.v })}
                  className={cn("inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    ativo ? "border-primary bg-primary text-primary-foreground" : "border-white/25 hover:border-white/50")}>
                  {ativo && <Check className="h-4 w-4" aria-hidden />}{s.r}
                </button>
              );
            })}
          </div>
          {saida === "enviado" && (
            <div className="space-y-3">
              <label className={cn("inline-flex min-h-11 cursor-pointer items-center rounded-full border border-white/25 px-4 text-[15px] hover:border-white/50 focus-within:ring-2 focus-within:ring-ring", enviando && "opacity-60")}>
                <FileUp className="mr-2 h-4 w-4" aria-hidden />{enviando ? "Enviando…" : r?.anexos?.length ? "Enviar outro arquivo" : "Escolher arquivo"}
                <input type="file" className="sr-only" disabled={enviando} accept={it.tipo === "pedidos" ? ".csv,.txt,.xlsx,.xls" : undefined}
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void arquivo(f); }} />
              </label>
              {!!r?.anexos?.length && <p className="text-[14px] text-neutro-300">{r.anexos.length} {r.anexos.length === 1 ? "arquivo guardado" : "arquivos guardados"}.</p>}
              {it.tipo === "pedidos" && <p className="text-[14px] text-neutro-300">Em CSV, os indicadores aparecem aqui na hora. Excel também é aceito e a Wise lê depois.</p>}
              {r?.calc && <ResumoPedidos c={r.calc as Calculo} />}
            </div>
          )}
          {saida === "depois" && <p className="text-[14px] text-neutro-300">Combinado. Mandamos um lembrete em 7 dias com o link desta etapa.</p>}
        </>
      )}
      {erro && <p role="alert" className="text-[14px] text-destructive">{erro}</p>}
    </li>
  );
}

export function EtapaDados({ etapa, resp, mudar, id, chave }: { etapa: Etapa; resp: Respostas; mudar: Mudar; id: string; chave: string }) {
  const [guia, setGuia] = useState(false);
  return (
    <div className="space-y-5">
      {etapa.privacidade && <p className="max-w-[62ch] text-[14px] leading-relaxed text-neutro-300">{etapa.privacidade}</p>}
      <ul className="space-y-3">
        {(etapa.itens ?? []).map((it) => <Item key={it.id} it={it} r={resp[it.id]} mudar={mudar} id={id} chave={chave} />)}
      </ul>
      {!!etapa.guia?.length && (
        <div className="rounded-[18px] border border-white/10">
          <button type="button" aria-expanded={guia} onClick={() => setGuia(!guia)}
            className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Como tirar o relatório de pedidos do seu sistema
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", guia && "rotate-180")} aria-hidden />
          </button>
          {guia && (
            <dl className="space-y-3 px-4 pb-4">
              {etapa.guia.map((g) => (
                <div key={g.sistema}><dt className="text-[15px] font-semibold">{g.sistema}</dt><dd className="text-[14px] leading-snug text-neutro-300">{g.passos}</dd></div>
              ))}
            </dl>
          )}
        </div>
      )}
    </div>
  );
}
