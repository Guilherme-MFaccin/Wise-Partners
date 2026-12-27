import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Vazio } from "@/components/comum/Estados";
import { ParceiroBusca } from "@/components/comum/ParceiroBusca";
import { TextoPronto } from "@/components/kit/TextoPronto";
import { invalidarParceiro } from "@/components/parceiros/dados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toastErro } from "@/lib/erros";
import { dataHora, hojeISO, semTravessao } from "@/lib/formato";
import { MODELOS, faltando, modeloDe, montarPedido, type CampoModelo, type ContextoEmpresa, type Registro } from "@/lib/preparar";
import { ETAPAS_INDICACAO, TIPOS_CONTATO } from "@/lib/rotulos";
import { cn } from "@/lib/utils";

// Pergunta da tela: o que eu preciso contar ao Claude para ele trabalhar com o contexto inteiro?
// Não chama inteligência artificial: junta o formulário com o que o portal sabe (src/lib/preparar.ts). Abre já preenchida a partir de uma
// conversa de WhatsApp (?conversa=), de uma reunião do Read AI (?reuniao=) ou da ficha de uma empresa (?empresa=).
type Origem = { registro: Registro; empresa: string | null; campos: Record<string, string> } | null;

function useOrigem(conversa: string | null, reuniao: string | null) {
  return useQuery({
    queryKey: ["preparar", "origem", conversa, reuniao],
    enabled: !!(conversa || reuniao),
    staleTime: Infinity,
    queryFn: async (): Promise<Origem> => {
      if (reuniao) {
        const { data, error } = await supabase.from("leituras_ia").select("titulo, texto, parceiro_id, ocorrida_em").eq("id", reuniao).maybeSingle();
        if (error) throw error;
        const l = data as { titulo: string | null; texto: string | null; parceiro_id: string | null; ocorrida_em: string | null } | null;
        if (!l?.texto) return null;
        const pessoas = /^Participantes: (.+)$/m.exec(l.texto)?.[1] ?? "";
        return {
          registro: { titulo: `Transcrição da reunião${l.titulo ? `: ${l.titulo}` : ""}`, texto: l.texto }, empresa: l.parceiro_id,
          campos: { tipo: "Reunião online", quando: l.ocorrida_em?.slice(0, 10) ?? "", pessoas },
        };
      }
      const [m, g] = await Promise.all([
        supabase.from("whatsapp_mensagens" as any).select("autor, de_mim, tipo, texto, enviada_em").eq("grupo_jid", conversa!).order("enviada_em", { ascending: false }).limit(40),
        supabase.from("whatsapp_grupos" as any).select("nome, parceiro_id").eq("jid", conversa!).maybeSingle(),
      ]);
      if (m.error) throw m.error;
      if (g.error) throw g.error;
      const linhas = (m.data ?? []) as unknown as { autor: string | null; de_mim: boolean; tipo: string; texto: string; enviada_em: string }[];
      const grupo = g.data as unknown as { nome: string | null; parceiro_id: string | null } | null;
      if (!linhas.length) return null;
      return {
        registro: {
          titulo: `Últimas mensagens${grupo?.nome ? ` de ${grupo.nome}` : ""}`,
          texto: linhas.reverse().map((x) => `[${dataHora(x.enviada_em)}] ${x.de_mim ? "Wise" : x.autor ?? "Alguém"}: ${x.texto || `(${x.tipo})`}`).join("\n"),
        },
        empresa: grupo?.parceiro_id ?? null,
        campos: { tipo: "WhatsApp", quando: linhas[linhas.length - 1].enviada_em.slice(0, 10) },
      };
    },
  });
}

function useContexto(empresa: string | null) {
  return useQuery({
    queryKey: ["preparar", "contexto", empresa],
    enabled: !!empresa,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("contexto_para_claude" as any, { p_parceiro: empresa });
      if (error) throw error;
      return data as unknown as ContextoEmpresa | null;
    },
  });
}

// O contato também fica na ficha da empresa, com o próximo passo, sem passar por leitura nenhuma
function useGuardar(aoGuardar: () => void) {
  const { perfil } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ empresa, campos, registro, reuniao }: { empresa: string; campos: Record<string, string>; registro: Registro | null; reuniao: string | null }) => {
      const texto = [campos.ocorrido, campos.combinado && `Combinado: ${campos.combinado}`].filter((x) => x?.trim()).join("\n\n");
      const { error } = await supabase.from("pontos_contato").insert({
        parceiro_id: empresa, tipo: Object.entries(TIPOS_CONTATO).find(([, v]) => v === campos.tipo)?.[0] ?? "outro",
        data: new Date(`${campos.quando || hojeISO()}T12:00:00`).toISOString(), participantes: campos.pessoas?.trim() || null,
        texto: semTravessao([texto, registro?.texto].filter(Boolean).join("\n\n")) || null, resumo: texto && registro ? { resumo: semTravessao(texto) } : null, anexos: [], autor_id: perfil?.id,
      });
      if (error) throw error;
      if (campos.passo?.trim() && campos.passo_data) {
        const r = await supabase.from("proximos_passos").insert({ parceiro_id: empresa, descricao: semTravessao(campos.passo.trim()), data: campos.passo_data });
        if (r.error) throw r.error;
      }
      if (reuniao) {
        const r = await supabase.from("leituras_ia").update({ aplicada_em: new Date().toISOString(), estado: "aplicada", parceiro_id: empresa } as any).eq("id", reuniao);
        if (r.error) throw r.error;
      }
      invalidarParceiro(qc, empresa);
      for (const k of ["conversas", "tarefas-lista", "preparar"]) qc.invalidateQueries({ queryKey: [k] });
    },
    onSuccess: () => { toast.success("Guardado na ficha da empresa."); aoGuardar(); },
    onError: toastErro,
  });
}

function CampoForm({ c, valor, aoMudar }: { c: CampoModelo; valor: string; aoMudar: (v: string) => void }) {
  const id = `p-${c.id}`;
  return (
    <div className={cn("min-w-0 space-y-1.5", "col-span-2", c.meia && "sm:col-span-1")}>
      <Label htmlFor={id}>{c.rotulo}{c.obrigatorio && <span className="font-normal text-muted-foreground"> (obrigatório)</span>}</Label>
      {c.tipo === "texto" ? <Textarea id={id} rows={c.obrigatorio ? 5 : 3} value={valor} placeholder={c.exemplo} onChange={(e) => aoMudar(e.target.value)} />
        : c.tipo === "opcoes" ? (
          <Select value={valor} onValueChange={aoMudar}>
            <SelectTrigger id={id}><SelectValue placeholder="Escolha" /></SelectTrigger>
            <SelectContent>{c.opcoes?.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
        ) : <Input id={id} type={c.tipo === "data" ? "date" : "text"} value={valor} placeholder={c.exemplo} onChange={(e) => aoMudar(e.target.value)} />}
    </div>
  );
}

export default function Preparar() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const conversa = params.get("conversa"), reuniao = params.get("reuniao");
  const modelo = modeloDe(params.get("modelo"));
  const [campos, setCampos] = useState<Record<string, string>>({ quando: hojeISO() });
  const [guardado, setGuardado] = useState(false);
  const origem = useOrigem(conversa, reuniao);
  const empresa = params.get("empresa") ?? origem.data?.empresa ?? null;
  const contexto = useContexto(modelo.empresa === "sim" ? empresa : null);
  const guardar = useGuardar(() => setGuardado(true));
  useEffect(() => { if (origem.data) setCampos((c) => ({ ...c, ...origem.data!.campos })); }, [origem.data]);

  const mudar = (chave: string, v: string | null) => {
    const p = new URLSearchParams(params);
    if (v) p.set(chave, v); else p.delete(chave);
    setParams(p, { replace: true });
    setGuardado(false);
  };
  const registro = modelo.empresa === "sim" ? origem.data?.registro ?? null : null;
  const falta = faltando(modelo, campos, !!empresa, registro);
  const texto = useMemo(() => montarPedido(modelo, campos, {
    contexto: modelo.empresa === "sim" ? contexto.data : null, registro, nomes: { tipo: TIPOS_CONTATO, etapa: ETAPAS_INDICACAO },
  }), [modelo, campos, contexto.data, registro]);

  if (!isParcerias) return <div><Cabecalho titulo="Preparar para o Claude" /><Vazio titulo="Sem permissão">Só a Gestão prepara textos com os dados das empresas.</Vazio></div>;
  return (
    <div>
      <Cabecalho titulo="Preparar para o Claude" descricao="O que o Claude precisa saber para trabalhar com o contexto inteiro?" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
        <div className="min-w-0 space-y-6">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Sobre o que é</legend>
            <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
              {MODELOS.map((m) => (
                <button key={m.id} type="button" aria-pressed={m.id === modelo.id} onClick={() => mudar("modelo", m.id)}
                  className={cn("pressionavel flex min-h-14 flex-col justify-center rounded-[14px] border px-4 py-3 text-left last:col-span-2 xl:last:col-span-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    m.id === modelo.id ? "border-menta-500 bg-menta-500/10" : "border-border bg-card hover:bg-muted/60")}>
                  <span className="block text-[0.9375rem] font-medium leading-snug">{m.nome}</span>
                  <span className="mt-0.5 hidden text-[0.8125rem] leading-snug text-muted-foreground sm:block">{m.detalhe}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="sombra-cartao rounded-[22px] border border-border bg-card p-4 sm:p-6">
            {modelo.empresa === "sim" && (
              <div className="mb-4 space-y-1.5">
                <p className="text-sm font-medium" id="p-empresa">{modelo.rotuloEmpresa ?? "Empresa"} <span className="font-normal text-muted-foreground">(obrigatório)</span></p>
                <div role="group" aria-labelledby="p-empresa"><ParceiroBusca valor={empresa} onChange={(id) => mudar("empresa", id)} placeholder="Buscar empresa" className="min-h-11" /></div>
                {contexto.error && <p role="alert" className="text-sm text-destructive">O que o portal sabe da empresa não carregou. <button type="button" className="underline underline-offset-4" onClick={() => contexto.refetch()}>Tentar de novo</button></p>}
                {contexto.data && <p className="text-[0.8125rem] text-muted-foreground">O texto já leva a etapa, as tarefas, as pessoas e os últimos contatos.</p>}
              </div>
            )}
            {(conversa || reuniao) && modelo.empresa === "sim" && (
              <p role="status" className="mb-4 rounded-[14px] bg-muted px-4 py-3 text-sm">
                {origem.isLoading ? "Buscando o que foi dito." : origem.error ? "Não deu para buscar o que foi dito. Atualize a página para tentar de novo."
                  : registro ? `${registro.titulo} já está no texto.` : "Não há texto guardado desta conversa. Conte o que aconteceu."}
              </p>
            )}
            <div className="grid grid-cols-2 gap-x-3 gap-y-4">
              {modelo.campos.map((c) => <CampoForm key={`${modelo.id}-${c.id}`} c={c} valor={campos[c.id] ?? ""} aoMudar={(v) => { setCampos((x) => ({ ...x, [c.id]: v })); setGuardado(false); }} />)}
            </div>
          </div>
        </div>

        <TextoPronto titulo="Texto pronto" texto={texto} falta={falta} rotulo="Copiar para o Claude" className="lg:sticky lg:top-20">
          {modelo.id === "contato" && (
            <>
              <Button variant="outline" className="min-h-11 w-full" disabled={falta.length > 0 || guardar.isPending || guardado}
                onClick={() => empresa && guardar.mutate({ empresa, campos, registro, reuniao })}>
                {guardar.isPending ? <Loader2 className="animate-spin" /> : <Save aria-hidden />} {guardado ? "Guardado na ficha" : "Guardar também na ficha"}
              </Button>
              {campos.passo?.trim() && !campos.passo_data && <p className="mt-2 text-[0.8125rem] text-muted-foreground">Sem data, o próximo passo não entra na ficha.</p>}
            </>
          )}
        </TextoPronto>
      </div>
    </div>
  );
}
