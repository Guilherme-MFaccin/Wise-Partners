import { useState } from "react";
import { CalendarCheck, Check, MessagesSquare, NotebookPen, UserRound, UsersRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Escolha } from "@/components/kit/Escolha";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { PASSOS, TIPOS_CANAL, diaNoCartao, horaCurta, type IdPasso } from "@/lib/baseAtiva";
import { data, numeroBr } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { Campo, FolhaAcao, RemarcarEncontro, pessoas } from "./Dialogos";
import { useMudarBaseAtiva, type Ciclo, type Encontro } from "./dados";

// O que se sabe do programa, em linhas que abrem para editar. Da base do parceiro só entram totais.
type Parte = "responsavel" | "base" | "canal" | "evento" | "observacao";

export function DadosDoPrograma({ c }: { c: Ciclo }) {
  const [parte, setParte] = useState<Parte | null>(null);
  const abrir = (p: Parte) => (c.pode_editar ? () => setParte(p) : undefined);
  const vazio = c.pode_editar ? "Preencher" : "Não informado";
  const grupos = [c.grupo_a, c.grupo_b, c.grupo_c];
  const temGrupos = grupos.some((g) => g !== null);
  const evento = c.evento_data ?? c.evento_previsto;
  return (
    <>
      <GrupoLinhas titulo="Dados do programa">
        <Linha icone={UserRound} titulo="Responsável no parceiro" onClick={abrir("responsavel")} detalhe={c.responsavel_nome ?? (c.contato ? `${c.contato.nome}, contato do cadastro` : vazio)} />
        <Linha icone={UsersRound} titulo="Base de clientes" onClick={abrir("base")}
          detalhe={c.base_total === null && !temGrupos ? vazio : [c.base_total !== null && `${numeroBr(c.base_total)} no total`, temGrupos && `A ${grupos[0] ?? 0}, B ${grupos[1] ?? 0}, C ${grupos[2] ?? 0}`].filter(Boolean).join(". ")} />
        <Linha icone={MessagesSquare} titulo="Canal" onClick={abrir("canal")}
          detalhe={c.canal_tipo || c.canal_nome ? [c.canal_nome ?? TIPOS_CANAL[c.canal_tipo!], c.canal_pessoas !== null && pessoas(c.canal_pessoas)].filter(Boolean).join(", ") : vazio} />
        <Linha icone={CalendarCheck} titulo="Evento" onClick={abrir("evento")}
          detalhe={evento || c.evento_local ? [evento && data(evento), c.evento_local, c.evento_data === null && c.evento_inscritos !== null && `${numeroBr(c.evento_inscritos)} inscritos`, c.evento_data !== null && c.evento_presentes !== null && `${pessoas(c.evento_presentes)} no dia`].filter(Boolean).join(", ") : vazio} />
        <Linha icone={NotebookPen} titulo="Observação" onClick={abrir("observacao")} detalhe={c.observacao ? <span className="line-clamp-3">{c.observacao}</span> : vazio} />
      </GrupoLinhas>
      {parte && <EditarParte key={parte} parte={parte} c={c} fechar={() => setParte(null)} />}
    </>
  );
}

const TITULOS: Record<Parte, string> = { responsavel: "Responsável no parceiro", base: "Base de clientes", canal: "Canal", evento: "Evento", observacao: "Observação" };
const CAMPOS: Record<Parte, (keyof Ciclo)[]> = {
  responsavel: ["responsavel_nome", "responsavel_whatsapp"], base: ["base_total", "grupo_a", "grupo_b", "grupo_c"], canal: ["canal_tipo", "canal_nome", "canal_link", "canal_pessoas"],
  evento: ["evento_previsto", "evento_formato", "evento_local", "evento_inscritos"], observacao: ["observacao"],
};

function EditarParte({ parte, c, fechar }: { parte: Parte; c: Ciclo; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const [f, setF] = useState<Record<string, string>>(() => Object.fromEntries(CAMPOS[parte].map((k) => [k, c[k] === null ? "" : String(c[k])])));
  const por = (k: string) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const numero = (k: string, rotulo: string) => (
    <Campo rotulo={rotulo}>{(id) => <Input id={id} inputMode="numeric" className="h-12" value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value.replace(/\D/g, "").slice(0, 7) }))} />}</Campo>
  );
  const soma = Number(f.grupo_a || 0) + Number(f.grupo_b || 0) + Number(f.grupo_c || 0);
  const passou = parte === "base" && f.base_total !== "" && soma > Number(f.base_total);
  const concluido = c.coluna === "concluido";
  return (
    <FolhaAcao titulo={TITULOS[parte]} acao="Salvar" pendente={mudar.isPending} bloqueado={passou} fechar={fechar}
      descricao={parte === "base" ? "Só os totais. A lista de clientes fica com o parceiro." : parte === "observacao" ? "Só o time da Wise vê." : undefined}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_salvar", p_ciclo: c.id, p_dados: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null])) }, aviso: "Salvo." }, { onSuccess: fechar })}>
      {parte === "responsavel" && <>
        <Campo rotulo="Nome">{(id) => <Input id={id} maxLength={120} autoComplete="off" className="h-12" value={f.responsavel_nome} onChange={por("responsavel_nome")} />}</Campo>
        <Campo rotulo="WhatsApp com DDD">{(id) => <Input id={id} type="tel" maxLength={20} autoComplete="off" className="h-12" value={f.responsavel_whatsapp} onChange={por("responsavel_whatsapp")} />}</Campo>
      </>}
      {parte === "base" && <>
        {numero("base_total", "Clientes no total")}
        <div className="grid grid-cols-3 gap-3">{numero("grupo_a", "Grupo A")}{numero("grupo_b", "Grupo B")}{numero("grupo_c", "Grupo C")}</div>
        <p role={passou ? "alert" : undefined} className={cn("text-sm", passou ? "font-medium text-destructive" : "text-muted-foreground")}>
          {passou ? "A, B e C somam mais do que o total." : f.base_total !== "" && soma > 0 && soma < Number(f.base_total) ? `Faltam ${numeroBr(Number(f.base_total) - soma)} para classificar.` : "A é quem mais vale para o parceiro. O critério é dele."}
        </p>
      </>}
      {parte === "canal" && <>
        <Escolha rotulo="Tipo de canal" valor={f.canal_tipo} aoMudar={(v) => setF((x) => ({ ...x, canal_tipo: v }))} opcoes={Object.entries(TIPOS_CANAL).map(([valor, titulo]) => ({ valor, titulo }))} />
        <Campo rotulo="Nome do canal">{(id) => <Input id={id} maxLength={120} className="h-12" value={f.canal_nome} onChange={por("canal_nome")} />}</Campo>
        <Campo rotulo="Link do convite">{(id) => <Input id={id} type="url" inputMode="url" placeholder="https://" maxLength={500} className="h-12" value={f.canal_link} onChange={por("canal_link")} />}</Campo>
        {numero("canal_pessoas", "Pessoas no canal")}
      </>}
      {parte === "evento" && <>
        {!concluido && <Campo rotulo="Dia">{(id) => <Input id={id} type="date" className="h-12" value={f.evento_previsto} onChange={por("evento_previsto")} />}</Campo>}
        <Escolha rotulo="Formato" valor={f.evento_formato} aoMudar={(v) => setF((x) => ({ ...x, evento_formato: v }))} opcoes={[{ valor: "presencial", titulo: "Presencial", detalhe: "O melhor caminho" }, { valor: "online", titulo: "Online" }]} />
        <Campo rotulo="Lugar">{(id) => <Input id={id} maxLength={200} className="h-12" value={f.evento_local} onChange={por("evento_local")} />}</Campo>
        {numero("evento_inscritos", "Inscritos até agora")}
      </>}
      {parte === "observacao" && <Campo rotulo="Observação">{(id) => <Textarea id={id} rows={6} maxLength={1000} value={f.observacao} onChange={por("observacao")} />}</Campo>}
    </FolhaAcao>
  );
}

export function Encontros({ c }: { c: Ciclo }) {
  const [aberto, setAberto] = useState<Encontro | null>(null);
  const [marcar, setMarcar] = useState<Encontro | null>(null);
  if (!c.encontros.length) return null;
  const atual = c.coluna;
  return (
    <>
      <GrupoLinhas titulo="Encontros">
        {c.encontros.map((e) => {
          const agora = atual === `e${e.numero}`;
          return (
            <Linha key={e.numero} onClick={c.pode_editar ? () => (e.realizado || atual === "concluido" ? setAberto(e) : c.coluna === "pausado" || c.coluna === "encerrado" ? setAberto(e) : setMarcar(e)) : undefined}
              frente={<span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums", e.realizado ? "bg-menta-500 text-primary-foreground" : agora ? "ring-2 ring-inset ring-menta-500" : "bg-muted text-muted-foreground")}>{e.realizado ? <Check className="size-4" strokeWidth={3} /> : e.numero}</span>}
              titulo={PASSOS[`e${e.numero}` as IdPasso].titulo}
              detalhe={<>{e.realizado ? `Feito em ${data(e.data)}` : e.data ? diaNoCartao(e.data, e.hora) : "Sem dia marcado"}{e.observacao && <span className="line-clamp-2">{e.observacao}</span>}</>} />
          );
        })}
      </GrupoLinhas>
      {marcar && <RemarcarEncontro id={c.id} numero={marcar.numero} dia={marcar.data} hora={marcar.hora} fechar={() => setMarcar(null)} />}
      {aberto && <Anotar c={c} e={aberto} fechar={() => setAberto(null)} />}
    </>
  );
}

function Anotar({ c, e, fechar }: { c: Ciclo; e: Encontro; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const [texto, setTexto] = useState(e.observacao ?? "");
  return (
    <FolhaAcao titulo={`Encontro ${e.numero}: ${PASSOS[`e${e.numero}` as IdPasso].titulo}`} acao="Salvar anotação" pendente={mudar.isPending} fechar={fechar}
      descricao={e.realizado ? `Feito em ${data(e.data)}${e.hora ? `, às ${horaCurta(e.hora)}` : ""}.` : "Ainda não aconteceu."}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_encontro", p_ciclo: c.id, p_numero: e.numero, p_acao: "anotar", p_observacao: texto.trim() || null }, aviso: "Anotação salva." }, { onSuccess: fechar })}>
      <Campo rotulo="O que ficou combinado" ajuda="Entra no texto para o Claude dos próximos passos. Sem nomes de clientes do parceiro.">
        {(id, a) => <Textarea id={id} aria-describedby={a} rows={6} maxLength={2000} value={texto} onChange={(x) => setTexto(x.target.value)} />}
      </Campo>
    </FolhaAcao>
  );
}
