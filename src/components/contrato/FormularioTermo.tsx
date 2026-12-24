import { useState, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mascaraCnpj, UFS } from "@/lib/landing";
import { numeroBr } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { fraseGanho, type CampoTermo, type DadosTermo, type Ganho, type TipoGanho } from "./termos";

// O que a empresa preenche antes de aceitar (27/12/2026): quem ela é, quem assina e quanto a Wise ganha quando indica um cliente a ela.
// Não pede CPF nem conta bancária: a conta só é pedida quando houver comissão a pagar.

type Erros = Partial<Record<CampoTermo, string>>;
export const idCampo = (c: CampoTermo) => `termo-${c}`;

const lista = "h-11 w-full rounded-[10px] border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm";

function Erro({ campo, erros }: { campo: CampoTermo; erros: Erros }) {
  return erros[campo] ? <p id={`${idCampo(campo)}-erro`} className="mt-1.5 text-sm text-destructive">{erros[campo]}</p> : null;
}

function Campo({ campo, rotulo, erros, className, children }: { campo: CampoTermo; rotulo: string; erros: Erros; className?: string; children: ReactNode }) {
  return <div className={className}><Label htmlFor={idCampo(campo)} className="mb-1.5 block">{rotulo}</Label>{children}<Erro campo={campo} erros={erros} /></div>;
}

const ligar = (campo: CampoTermo, erros: Erros) => ({
  id: idCampo(campo), "aria-invalid": !!erros[campo] || undefined, "aria-describedby": erros[campo] ? `${idCampo(campo)}-erro` : undefined,
});

export function CamposEmpresa({ d, mudar, erros }: { d: DadosTermo; mudar: (p: Partial<DadosTermo>) => void; erros: Erros }) {
  const br = d.pais === "BR";
  const texto = (campo: "razao_social" | "endereco" | "cidade" | "nome" | "cargo", max: number, extra?: Record<string, string>) =>
    <Input {...ligar(campo, erros)} maxLength={max} value={d[campo] ?? ""} onChange={(e) => mudar({ [campo]: e.target.value })} className="h-11" {...extra} />;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
      <Campo campo="documento" rotulo={br ? "CNPJ" : "Registro da empresa"} erros={erros} className="sm:col-span-2">
        <Input {...ligar("documento", erros)} inputMode={br ? "numeric" : "text"} autoComplete="off" maxLength={br ? 18 : 40} className="h-11 tabular-nums"
          value={br ? mascaraCnpj(d.documento ?? "") : d.documento ?? ""} onChange={(e) => mudar({ documento: e.target.value })} />
        <button type="button" onClick={() => mudar({ pais: br ? "outro" : "BR", documento: "", uf: "" })}
          className="mt-1 inline-flex min-h-8 items-center text-[0.8125rem] text-muted-foreground underline underline-offset-4 pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {br ? "É de outro país" : "É do Brasil"}
        </button>
      </Campo>
      <Campo campo="razao_social" rotulo="Razão social" erros={erros} className="sm:col-span-4">{texto("razao_social", 160, { autoComplete: "organization" })}</Campo>
      <Campo campo="endereco" rotulo="Endereço" erros={erros} className="sm:col-span-6">{texto("endereco", 240, { autoComplete: "street-address", placeholder: "Rua, número e bairro" })}</Campo>
      <Campo campo="cidade" rotulo="Cidade" erros={erros} className="sm:col-span-4">{texto("cidade", 80, { autoComplete: "address-level2" })}</Campo>
      <Campo campo="uf" rotulo={br ? "Estado" : "País"} erros={erros} className="sm:col-span-2">
        {br ? (
          <select {...ligar("uf", erros)} value={d.uf ?? ""} onChange={(e) => mudar({ uf: e.target.value })} className={lista}>
            <option value="">Escolha</option>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        ) : <Input {...ligar("uf", erros)} maxLength={60} autoComplete="country-name" value={d.uf ?? ""} onChange={(e) => mudar({ uf: e.target.value })} className="h-11" />}
      </Campo>
      <Campo campo="nome" rotulo="Seu nome completo" erros={erros} className="sm:col-span-4">{texto("nome", 120, { autoComplete: "name" })}</Campo>
      <Campo campo="cargo" rotulo="Seu cargo" erros={erros} className="sm:col-span-2">{texto("cargo", 80, { autoComplete: "organization-title" })}</Campo>
    </div>
  );
}

const FORMAS: { tipo: TipoGanho; titulo: string; detalhe: string }[] = [
  { tipo: "mensalidade", titulo: "Mensalidade", detalhe: "Uma parte de cada mensalidade" },
  { tipo: "primeira", titulo: "Primeira mensalidade", detalhe: "Uma parte dela, uma vez só" },
  { tipo: "projeto", titulo: "Projeto ou venda única", detalhe: "Uma parte do valor vendido" },
  { tipo: "fixo", titulo: "Valor fixo", detalhe: "Um valor por cliente fechado" },
  { tipo: "outro", titulo: "Outra forma", detalhe: "Você descreve" },
];

// Aceita "12,5" enquanto a pessoa digita e guarda o número
function CampoNumero({ valor, aoMudar, antes, depois, rotulo, id, erro, descrito, inteiro, largura = "w-32" }: {
  valor: number | null | undefined; aoMudar: (v: number | undefined) => void; antes?: string; depois?: string; rotulo: string; id: string; erro?: boolean; descrito?: string; inteiro?: boolean; largura?: string;
}) {
  const [txt, setTxt] = useState(valor ? numeroBr(valor) : "");
  return (
    <span className={cn("relative inline-flex items-center", largura)}>
      {antes && <span className="pointer-events-none absolute left-3 text-sm text-muted-foreground" aria-hidden>{antes}</span>}
      <Input id={id} aria-label={rotulo} aria-invalid={erro || undefined} aria-describedby={descrito} inputMode={inteiro ? "numeric" : "decimal"} value={txt}
        className={cn("h-11 tabular-nums", antes && "pl-9", depois && (depois.length > 1 ? "pr-20" : "pr-9"))}
        onChange={(e) => {
          const t = e.target.value.replace(inteiro ? /\D/g : /[^\d.,]/g, "");
          setTxt(t);
          const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t);
          aoMudar(t && Number.isFinite(n) ? n : undefined);
        }} />
      {depois && <span className="pointer-events-none absolute right-3 text-sm text-muted-foreground" aria-hidden>{depois}</span>}
    </span>
  );
}

export function QuadroGanho({ ganho, mudar, erros }: { ganho: Ganho[]; mudar: (g: Ganho[]) => void; erros: Erros }) {
  const [limite, setLimite] = useState(() => !!ganho.find((g) => g.tipo === "mensalidade")?.parcelas);
  const alternar = (tipo: TipoGanho, ligado: boolean) =>
    mudar(FORMAS.map((f) => f.tipo === tipo ? (ligado ? { tipo, ...(tipo === "mensalidade" ? { parcelas: null } : {}) } as Ganho : null) : ganho.find((g) => g.tipo === f.tipo) ?? null).filter((g): g is Ganho => !!g));
  const editar = (tipo: TipoGanho, p: Partial<Ganho>) => mudar(ganho.map((g) => (g.tipo === tipo ? { ...g, ...p } : g)));
  const prontas = ganho.filter((g) => g.pct || g.valor || g.texto?.trim());
  return (
    <div>
      <div id={idCampo("ganho")} tabIndex={-1} role="group" aria-label="Formas de ganho da Wise" aria-describedby={erros.ganho ? `${idCampo("ganho")}-erro` : undefined} className="divide-y divide-border overflow-hidden rounded-[14px] border border-border outline-none">
        {FORMAS.map((f) => {
          const g = ganho.find((x) => x.tipo === f.tipo);
          const campo = `ganho-${f.tipo}` as CampoTermo;
          const erro = erros[campo];
          const comum = { id: idCampo(campo), erro: !!erro, descrito: erro ? `${idCampo(campo)}-erro` : undefined };
          return (
            <div key={f.tipo} className={cn("transition-colors duration-100", g && "bg-menta-500/[0.07]")}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5">
                <Checkbox checked={!!g} onCheckedChange={(v) => { if (f.tipo === "mensalidade") setLimite(false); alternar(f.tipo, !!v); }} aria-label={f.titulo} />
                <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2"><span className="block text-[0.9375rem] font-medium">{f.titulo}</span><span className="block text-[0.8125rem] text-muted-foreground">{f.detalhe}</span></span>
              </label>
              {g && (
                <div className="px-4 pb-4 sm:pl-11">
                  {(f.tipo === "primeira" || f.tipo === "projeto") && <CampoNumero {...comum} rotulo={`Percentual da Wise, ${f.titulo.toLowerCase()}`} depois="%" valor={g.pct} aoMudar={(v) => editar(f.tipo, { pct: v })} />}
                  {f.tipo === "mensalidade" && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
                      <CampoNumero {...comum} rotulo="Percentual da Wise em cada mensalidade" depois="%" valor={g.pct} aoMudar={(v) => editar(f.tipo, { pct: v })} />
                      <select aria-label="Por quanto tempo" value={limite ? "parcelas" : "sempre"} className={cn(lista, "w-full min-w-0 sm:w-60")}
                        onChange={(e) => { const v = e.target.value === "parcelas"; setLimite(v); editar(f.tipo, { parcelas: v ? undefined : null }); }}>
                        <option value="sempre">Enquanto o cliente pagar</option>
                        <option value="parcelas">Por um número de parcelas</option>
                      </select>
                      {limite && <CampoNumero id="termo-parcelas" inteiro rotulo="Número de parcelas" depois="parcelas" largura="w-36" erro={!!erro && !!g.pct} descrito={comum.descrito} valor={g.parcelas} aoMudar={(v) => editar(f.tipo, { parcelas: v })} />}
                    </div>
                  )}
                  {f.tipo === "fixo" && <CampoNumero {...comum} rotulo="Valor fixo por cliente fechado" antes="R$" largura="w-44" valor={g.valor} aoMudar={(v) => editar(f.tipo, { valor: v })} />}
                  {f.tipo === "outro" && <Textarea id={comum.id} aria-label="Descreva a outra forma" aria-invalid={comum.erro || undefined} aria-describedby={comum.descrito} rows={2} maxLength={400} value={g.texto ?? ""} onChange={(e) => editar(f.tipo, { texto: e.target.value })} placeholder="Como a Wise ganha nesse caso" />}
                  <Erro campo={campo} erros={erros} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Erro campo="ganho" erros={erros} />
      <p aria-live="polite" className={cn("text-[0.9375rem]", prontas.length > 0 && "mt-3")}>
        {prontas.length > 0 && <>A Wise ganha <b className="font-semibold">{prontas.map(fraseGanho).join(" e ")}</b>.</>}
      </p>
    </div>
  );
}
