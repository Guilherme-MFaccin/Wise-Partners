import { useEffect, useMemo, useState } from "react";
import { fraseGanho } from "@/components/contrato/termos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, Download, FileText, Loader2, Mail, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Carregando } from "@/components/comum/Estados";
import { toastErro } from "@/lib/erros";
import { data as fmtData, dataHora, hojeISO } from "@/lib/formato";
import { ETAPAS_PERDA } from "@/lib/rotulos";
import { camposVisiveis, gerarMinuta, validarQuadro, type DadosQuadro, type TipoContrato } from "@/lib/contrato";
import { convidarUsuario } from "@/lib/convite";
import { gerarSenha } from "@/lib/senha";
import { CredenciaisCriadas } from "@/components/usuarios/SenhaProvisoria";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { carregarModelo } from "./modelo";

// Aba "Contrato" da ficha (História 4), só para parceiros: Quadro de Identificação, minuta em Word e PDF e contrato assinado.
// A etapa e as perdas ficam no seletor do cabeçalho da ficha (29/11/2026); a aprovação do Diretor saiu.

function Secao({ titulo, children, acoes }: { titulo: string; children: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <section className="rounded-[14px] border border-white/10 bg-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{titulo}</h3>
        {acoes}
      </div>
      {children}
    </section>
  );
}

async function baixarDoStorage(bucket: string, caminho: string) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(caminho, 300);
  if (error) return toastErro(error);
  window.open(data.signedUrl, "_blank", "noopener");
}

export function AbaContrato({ parceiroId }: { parceiroId: string }) {
  const { perfil, isParcerias, veComissao } = useAuth();
  const qc = useQueryClient();

  const { data: ctx, isLoading } = useQuery({
    queryKey: ["contrato", parceiroId],
    queryFn: async () => {
      const [p, quadros, contratos, assinados, cats, contatos, termos] = await Promise.all([
        supabase.from("parceiros").select("*, responsavel:perfis!parceiros_responsavel_id_fkey(nome)").eq("id", parceiroId).single(),
        supabase.from("quadros_identificacao").select("*").eq("parceiro_id", parceiroId).order("versao", { ascending: false }),
        supabase.from("contratos_gerados").select("*").eq("parceiro_id", parceiroId).order("versao", { ascending: false }),
        supabase.from("documentos").select("*").eq("parceiro_id", parceiroId).eq("tipo", "contrato_assinado").order("created_at", { ascending: false }),
        supabase.from("parceiro_categorias").select("principal, categoria:categorias(nome)").eq("parceiro_id", parceiroId),
        supabase.from("parceiro_contatos").select("papeis, principal, contato:contatos(id, nome, email)").eq("parceiro_id", parceiroId),
        supabase.from("termos_aceites" as any).select("id, nome, email, versao, aceito_em, ip, dados").eq("parceiro_id", parceiroId).order("versao", { ascending: false }),
      ]);
      if (p.error) throw p.error;
      let instrumento: any = null;
      if (veComissao) {
        instrumento = (await supabase.from("parceiros_instrumento").select("*").eq("parceiro_id", parceiroId).maybeSingle()).data;
      }
      return {
        parceiro: p.data as any,
        quadros: (quadros.data ?? []) as any[],
        contratos: (contratos.data ?? []) as any[],
        assinados: (assinados.data ?? []) as any[],
        categorias: (cats.data ?? []) as any[],
        contatos: (contatos.data ?? []) as any[],
        termos: (termos.data ?? []) as any[],
        instrumento,
      };
    },
  });

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ["contrato", parceiroId] });
    qc.invalidateQueries({ queryKey: ["parceiro", parceiroId] });
    qc.invalidateQueries({ queryKey: ["timeline", parceiroId] });
  };

  if (isLoading || !ctx) return <Carregando />;
  const { parceiro } = ctx;
  // A aprovação do Diretor saiu (29/11/2026): o contrato segue direto. A etapa muda pelo seletor do cabeçalho da ficha.
  const aprovado = true;
  const tipo: TipoContrato = parceiro.tipo_parceria === "institucional" ? "institucional" : "comercial";

  // Termos de serviço (07/12/2026): a parceria começa com o aceite no portal. O contrato com Quadro fica como opção, recolhido,
  // para os casos que pedem um contrato assinado à parte (um órgão público, por exemplo).
  const temContrato = ctx.quadros.length > 0 || ctx.assinados.length > 0;
  return (
    <div className="space-y-4">
      <TermosAceitos parceiro={parceiro} aceites={ctx.termos} contatos={ctx.contatos} podeEditar={isParcerias} />
      {(isParcerias || temContrato) && (
        <details open={temContrato} className="group rounded-[14px] border border-white/10 bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-[14px] p-4 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-base font-semibold">Contrato sob medida</span>
              <span className="block text-sm text-muted-foreground">Opcional. Só quando a empresa precisa de um contrato assinado à parte, além dos termos.</span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="space-y-4 px-4 pb-4 sm:px-5 sm:pb-5">
            <Quadro tipo={tipo} ctx={ctx} podeEditar={isParcerias} nomeWise={perfil?.nome ?? ""} onMudou={invalidar} />
            <ContratoAssinado parceiro={parceiro} assinados={ctx.assinados} aprovado={aprovado} podeEditar={isParcerias} onMudou={invalidar} />
          </div>
        </details>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
function dadosIniciais(tipo: TipoContrato, ctx: any, nomeWise: string): DadosQuadro {
  const p = ctx.parceiro;
  const principal = ctx.categorias.find((c: any) => c.principal)?.categoria?.nome ?? "";
  const respParceiro = ctx.contatos.find((c: any) => (c.papeis ?? []).includes("responsavel_parceria"))?.contato?.nome
    ?? ctx.contatos.find((c: any) => c.principal)?.contato?.nome ?? "";
  const base = {
    cnpj: p.cnpj ?? "",
    endereco: p.endereco ?? [p.cidade, p.uf].filter(Boolean).join("/"),
    responsavel_wise: p.responsavel?.nome ?? nomeWise,
    data_inicio: hojeISO(),
  };
  if (tipo === "institucional") {
    return {
      ...base,
      nome_instituicao: p.razao_social ?? p.nome_fantasia,
      natureza_juridica: p.natureza_juridica ?? "",
      perfil: p.perfil_institucional ?? "",
      nivel: p.nivel ?? "",
      empresas_convocadas_icp: p.carteira_icp != null ? String(p.carteira_icp) : "",
      instrumento_modo: "sem",
      prazo_modo: "indeterminado",
      cadencia: "Mensal",
      responsavel_instituicao: respParceiro,
      representante: "",
      contrapartidas_instituicao: "",
      contrapartidas_wise: "",
      calendario: "",
    };
  }
  const ins = ctx.instrumento;
  return {
    ...base,
    razao_social: p.razao_social ?? p.nome_fantasia,
    nivel: p.nivel ?? "",
    carteira_icp: p.carteira_icp != null ? String(p.carteira_icp) : "",
    categoria_prateleira: principal,
    comissao_modo: ins?.programa_proprio ? "instrumento" : ins?.comissao_pct != null ? "percentual" : "",
    instrumento_parceiro: ins?.programa_proprio ? [ins.instrumento_nome, ins.comissao_pct != null ? `${ins.comissao_pct}% sobre ${ins.comissao_base ?? ""}` : null].filter(Boolean).join(", ") : "",
    comissao_parceiro_percentual: ins?.comissao_pct != null ? String(ins.comissao_pct) : "",
    comissao_parceiro_base: ins?.comissao_base ?? "",
    comissao_parceiro_condicao: ins?.comissao_condicao ?? "",
    exigencias_solucao: [ins?.exigencias, ins?.exigencias_solucao].filter(Boolean).join(". Solução: ") || "Não há",
    base_ativa_modo: p.nivel === "A" ? "fila" : "nao_se_aplica",
    ba_primeiro_encontro: "",
    ba_previsao: "",
    responsavel_parceiro: respParceiro,
  };
}

function Quadro({ tipo, ctx, podeEditar, nomeWise, onMudou }: { tipo: TipoContrato; ctx: any; podeEditar: boolean; nomeWise: string; onMudou: () => void }) {
  const ultimo = ctx.quadros[0];
  const inicial = useMemo<DadosQuadro>(
    () => (ultimo && ultimo.tipo_contrato === tipo ? { ...dadosIniciais(tipo, ctx, nomeWise), ...ultimo.dados } : dadosIniciais(tipo, ctx, nomeWise)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ultimo?.id, tipo],
  );
  const [d, setD] = useState<DadosQuadro>(inicial);
  useEffect(() => setD(inicial), [inicial]);
  const [gerando, setGerando] = useState(false);
  const faltando = validarQuadro(tipo, d);
  const alterado = JSON.stringify(d) !== JSON.stringify(ultimo?.dados ?? null);

  async function salvarQuadro(): Promise<any> {
    if (!alterado && ultimo) return ultimo;
    const versao = (ultimo?.versao ?? 0) + 1;
    const { data, error } = await supabase.from("quadros_identificacao")
      .insert({ parceiro_id: ctx.parceiro.id, tipo_contrato: tipo, dados: d, versao }).select().single();
    if (error) throw error;
    return data;
  }

  const salvar = useMutation({
    mutationFn: salvarQuadro,
    onSuccess: () => { toast.success("Quadro de Identificação salvo"); onMudou(); },
    onError: toastErro,
  });

  async function gerar() {
    if (faltando.length) {
      toast.error(`Falta preencher: ${faltando.join("; ")}`);
      return;
    }
    setGerando(true);
    try {
      const quadro = await salvarQuadro();
      const { modelo, modeloId } = await carregarModelo(tipo);
      const { docx, pdf } = await gerarMinuta(tipo, d, modelo, hojeISO());
      const versao = (ctx.contratos[0]?.versao ?? 0) + 1;
      const base = `${ctx.parceiro.id}/contratos/v${versao}-minuta-${tipo}`;
      const tipoDocx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      const up1 = await supabase.storage.from("documentos").upload(`${base}.docx`, new Blob([docx], { type: tipoDocx }), { upsert: true, contentType: tipoDocx });
      if (up1.error) throw up1.error;
      const up2 = await supabase.storage.from("documentos").upload(`${base}.pdf`, new Blob([pdf], { type: "application/pdf" }), { upsert: true, contentType: "application/pdf" });
      if (up2.error) throw up2.error;
      const ins = await supabase.from("contratos_gerados").insert({
        parceiro_id: ctx.parceiro.id, quadro_id: quadro.id, modelo_id: modeloId, caminho_docx: `${base}.docx`, caminho_pdf: `${base}.pdf`, versao,
      });
      if (ins.error) throw ins.error;
      await supabase.from("documentos").insert([
        { parceiro_id: ctx.parceiro.id, tipo: "minuta", nome: `Minuta v${versao} (Word)`, versao, caminho: `${base}.docx` },
        { parceiro_id: ctx.parceiro.id, tipo: "minuta", nome: `Minuta v${versao} (PDF)`, versao, caminho: `${base}.pdf` },
      ]);
      toast.success(`Minuta v${versao} gerada em Word e PDF`);
      onMudou();
    } catch (e) {
      toastErro(e);
    } finally {
      setGerando(false);
    }
  }

  const campos = camposVisiveis(tipo, d);
  return (
    <Secao
      titulo={`Quadro de Identificação (${tipo === "comercial" ? "Parceria Comercial" : "Parceria Institucional"})`}
      acoes={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {ultimo && <span>Versão {ultimo.versao} de {fmtData(ultimo.created_at)}</span>}
          <Link to={`/app/contrato/minuta?tipo=${tipo}`} className="inline-flex items-center gap-1 font-medium text-primary hover:underline"><FileText className="size-3.5" aria-hidden />Ver a minuta padrão</Link>
        </span>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {campos.map((c) => {
          const vazio = c.obrigatorio?.(d) && String(d[c.chave] ?? "").trim() === "";
          const set = (v: string) => setD((x) => ({ ...x, [c.chave]: v }));
          return (
            <div key={c.chave} className={cn("space-y-1.5", c.tipo === "texto_longo" && "sm:col-span-2")}>
              <Label className={cn(vazio && "text-warning")}>{c.rotulo}{c.obrigatorio?.(d) ? " *" : ""}</Label>
              {c.tipo === "opcao" ? (
                <Select value={d[c.chave] ?? ""} onValueChange={set} disabled={!podeEditar}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{c.opcoes!.map((o) => <SelectItem key={o.valor} value={o.valor}>{o.rotulo}</SelectItem>)}</SelectContent>
                </Select>
              ) : c.tipo === "texto_longo" ? (
                <Textarea value={d[c.chave] ?? ""} onChange={(e) => set(e.target.value)} rows={3} disabled={!podeEditar} />
              ) : (
                <Input type={c.tipo === "data" ? "date" : c.tipo === "numero" ? "number" : "text"} value={d[c.chave] ?? ""}
                  onChange={(e) => set(e.target.value)} disabled={!podeEditar} />
              )}
              {c.ajuda && <p className="text-xs text-muted-foreground">{c.ajuda}</p>}
            </div>
          );
        })}
      </div>
      {faltando.length > 0 && (
        <p className="mt-4 rounded-[8px] border border-warning/30 bg-warning/10 p-3 text-sm text-warning">Falta para gerar a minuta: {faltando.join("; ")}.</p>
      )}
      {podeEditar && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => salvar.mutate()} disabled={!alterado || salvar.isPending}>Salvar Quadro</Button>
          <Button onClick={gerar} disabled={gerando}>
            {gerando ? <Loader2 className="animate-spin" /> : <FileText />} Gerar minuta em Word e PDF
          </Button>
        </div>
      )}

      {ctx.contratos.length > 0 && (
        <div className="mt-5 border-t border-white/10 pt-4">
          <p className="mb-2 text-sm font-semibold">Minutas geradas</p>
          <ul className="space-y-2">
            {ctx.contratos.map((c: any) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-white/5 px-3 py-2 text-sm">
                <span>Versão {c.versao} · {dataHora(c.created_at)}{c.modelo_id ? "" : " · modelo padrão"}</span>
                <span className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => baixarDoStorage("documentos", c.caminho_docx)}><Download /> Word</Button>
                  {c.caminho_pdf && <Button size="sm" variant="ghost" onClick={() => baixarDoStorage("documentos", c.caminho_pdf)}><Download /> PDF</Button>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Secao>
  );
}

// ---------------------------------------------------------------------------
function ContratoAssinado({ parceiro, assinados, aprovado, podeEditar, onMudou }: {
  parceiro: any; assinados: any[]; aprovado: boolean; podeEditar: boolean; onMudou: () => void;
}) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [dataAss, setDataAss] = useState<string>(parceiro.data_assinatura ?? hojeISO());
  const [enviando, setEnviando] = useState(false);
  async function anexar() {
    if (!arquivo) return toast.error("Escolha o PDF assinado no Autentique.");
    setEnviando(true);
    try {
      const nome = arquivo.name.replace(/[^\w.-]+/g, "_");
      const caminho = `${parceiro.id}/contratos/${crypto.randomUUID()}-${nome}`;
      const up = await supabase.storage.from("documentos").upload(caminho, arquivo, { contentType: arquivo.type || "application/pdf" });
      if (up.error) throw up.error;
      const doc = await supabase.from("documentos").insert({
        parceiro_id: parceiro.id, tipo: "contrato_assinado", nome: "Contrato assinado", versao: assinados.length + 1, caminho, visivel_parceiro: true,
      });
      if (doc.error) throw doc.error;
      const upd = await supabase.from("parceiros").update({ data_assinatura: dataAss }).eq("id", parceiro.id);
      if (upd.error) throw upd.error;
      toast.success("Contrato assinado anexado");
      setArquivo(null);
      onMudou();
    } catch (e) {
      toastErro(e);
    } finally {
      setEnviando(false);
    }
  }

  const onboarding = useMutation({
    mutationFn: async () => {
      if (parceiro.etapa !== "fechamento") {
        const f = await supabase.from("parceiros").update({ etapa: "fechamento" }).eq("id", parceiro.id);
        if (f.error) throw f.error;
      }
      const { error } = await supabase.from("parceiros").update({ etapa: "onboarding" }).eq("id", parceiro.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Onboarding iniciado: tarefas do nível criadas com prazo de 2 dias úteis"); onMudou(); },
    onError: toastErro,
  });

  return (
    <Secao titulo="Contrato assinado e onboarding">
      <p className="mb-3 text-sm text-muted-foreground">A assinatura acontece no Autentique, fora do portal. Anexe aqui o PDF assinado; a parceria começa na data informada.</p>
      {assinados.length > 0 && (
        <ul className="mb-4 space-y-2">
          {assinados.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-white/5 px-3 py-2 text-sm">
              <span>{d.nome} v{d.versao} · anexado em {fmtData(d.created_at)}</span>
              <Button size="sm" variant="ghost" onClick={() => baixarDoStorage("documentos", d.caminho)}><Download /> Baixar</Button>
            </li>
          ))}
        </ul>
      )}
      {parceiro.data_assinatura && <p className="mb-3 text-sm">Data de assinatura: <strong>{fmtData(parceiro.data_assinatura)}</strong></p>}

      {podeEditar && (
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label>PDF assinado</Label>
            <Input type="file" accept="application/pdf" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          </div>
          <div className="space-y-1.5">
            <Label>Data de assinatura</Label>
            <Input type="date" value={dataAss} onChange={(e) => setDataAss(e.target.value)} />
          </div>
          <Button onClick={anexar} disabled={enviando || !arquivo || !aprovado}>
            {enviando ? <Loader2 className="animate-spin" /> : <Upload />} Anexar
          </Button>
        </div>
      )}

      {podeEditar && parceiro.data_assinatura && aprovado && !["onboarding", "parceria_ativa"].includes(parceiro.etapa) && !ETAPAS_PERDA.includes(parceiro.etapa) && (
        <div className="mt-4 border-t border-white/10 pt-4">
          <Button onClick={() => onboarding.mutate()} disabled={onboarding.isPending}>Iniciar onboarding</Button>
          <p className="mt-2 text-xs text-muted-foreground">Cria as tarefas do nível com prazo de 2 dias úteis, as contrapartidas e, no Elite, a entrada na fila do Base Ativa.</p>
        </div>
      )}

    </Secao>
  );
}

// ---------------------------------------------------------------------------
// Termos de serviço: quem aceitou, quando e qual versão. O acesso ao portal sai daqui, antes do aceite.
function TermosAceitos({ parceiro, aceites, contatos, podeEditar }: { parceiro: any; aceites: any[]; contatos: any[]; podeEditar: boolean }) {
  const comEmail = contatos.filter((c) => c.contato?.email);
  const [convidado, setConvidado] = useState<string>(
    comEmail.find((c) => (c.papeis ?? []).includes("responsavel_parceria"))?.contato?.id ?? comEmail[0]?.contato?.id ?? "",
  );
  const [convidando, setConvidando] = useState(false);
  const [acessoCriado, setAcessoCriado] = useState<{ email: string; senha: string } | null>(null);

  async function convidar() {
    const c = comEmail.find((x) => x.contato.id === convidado)?.contato;
    if (!c) return toast.error("Cadastre um contato com e-mail na aba Contatos.");
    setConvidando(true);
    try {
      const senha = gerarSenha();
      const email = c.email.trim().toLowerCase();
      await convidarUsuario({ email, nome: c.nome, papel: "parceiro", parceiro_id: parceiro.id, is_responsavel_parceiro: true, senha });
      toast.success(`Acesso criado para ${email}`);
      setAcessoCriado({ email, senha });
    } catch (e) {
      toastErro(e);
    } finally {
      setConvidando(false);
    }
  }

  const perdida = ETAPAS_PERDA.includes(parceiro.etapa);
  const a = aceites[0];
  return (
    <Secao titulo="Termos de serviço" acoes={<Button asChild variant="ghost" size="sm"><Link to="/app/contrato">Ler os termos</Link></Button>}>
      {a ? (
        <p className="text-sm">
          Aceitos por <strong>{a.nome}</strong> ({a.email}) em {dataHora(a.aceito_em)}, versão {a.versao}{a.ip ? `, do IP ${a.ip}` : ""}.
          {aceites.length > 1 && <span className="text-muted-foreground"> Versões anteriores aceitas: {aceites.slice(1).map((x) => x.versao).join(", ")}.</span>}
          {a.dados?.ganho?.length > 0 && <span className="mt-1.5 block">Quando a Wise indica, ela ganha <strong>{a.dados.ganho.map(fraseGanho).join("; ")}</strong>.</span>}
        </p>
      ) : parceiro.data_assinatura ? (
        <p className="text-sm text-muted-foreground">A parceria começou em {fmtData(parceiro.data_assinatura)} com contrato assinado fora do portal. Os termos não são pedidos.</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Ainda não aceitou. No primeiro acesso ao portal, a empresa lê os termos e toca em Aceito os termos de serviço; nesse momento a
          parceria e o onboarding começam. O nível Select e o link de afiliado vêm depois, com a prova.
        </p>
      )}
      {podeEditar && !perdida && (
        <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
          <p className="text-sm font-semibold">Acesso ao portal do parceiro</p>
          {comEmail.length === 0 ? (
            <p className="text-sm text-muted-foreground">Cadastre o responsável do parceiro, com e-mail, na aba Contatos.</p>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={convidado} onValueChange={setConvidado}>
                <SelectTrigger className="sm:w-80"><SelectValue placeholder="Escolha o contato" /></SelectTrigger>
                <SelectContent>
                  {comEmail.map((c) => <SelectItem key={c.contato.id} value={c.contato.id}>{c.contato.nome} ({c.contato.email})</SelectItem>)}
                </SelectContent>
              </Select>
              <Button variant="secondary" onClick={convidar} disabled={convidando}>
                {convidando ? <Loader2 className="animate-spin" /> : <Mail />} Criar acesso
              </Button>
            </div>
          )}
          {acessoCriado && (
            <div className="max-w-md pt-2">
              <CredenciaisCriadas email={acessoCriado.email} senha={acessoCriado.senha} />
            </div>
          )}
        </div>
      )}
    </Secao>
  );
}
