import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Escolha } from "@/components/kit/Escolha";
import { Folha } from "@/components/kit/Folha";
import { ParceiroBusca } from "@/components/comum/ParceiroBusca";
import { hojeISO, numeroBr, data as dataBr } from "@/lib/formato";
import { MINIMO_EVENTO, MOTIVOS_FALTA, PASSOS, type IdPasso } from "@/lib/baseAtiva";
import { useMudarBaseAtiva } from "./dados";

// As folhas do Base Ativa: cada uma pede só o que falta para dar o próximo passo. O estado nasce quando a folha abre, por isso quem usa
// monta a folha só quando precisa dela.

export function somarDias(d: string, dias: number) {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + dias);
  return x.toISOString().slice(0, 10);
}
/** A próxima terça-feira: a manhã reservada para o programa de parcerias */
export function proximaTerca(de = hojeISO()) {
  const semana = new Date(`${de}T12:00:00Z`).getUTCDay();
  return somarDias(de, ((2 - semana + 7) % 7) || 7);
}

export function FolhaAcao({ titulo, descricao, acao, pendente, bloqueado, perigo, fechar, aoConfirmar, children }: {
  titulo: string; descricao?: ReactNode; acao: string; pendente: boolean; bloqueado?: boolean; perigo?: boolean; fechar: () => void; aoConfirmar: () => void; children?: ReactNode;
}) {
  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!pendente && !bloqueado) aoConfirmar();
  }
  return (
    <Dialog open onOpenChange={(v) => !v && fechar()}>
      <Folha {...(descricao ? {} : { "aria-describedby": undefined })}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl tracking-[-0.018em]">{titulo}</DialogTitle>
          {descricao && <DialogDescription className="text-[0.9375rem] leading-relaxed">{descricao}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={enviar} className="space-y-4">
          {children}
          <Button type="submit" size="lg" variant={perigo ? "destructive" : "default"} disabled={pendente || bloqueado} className="h-12 w-full text-base">
            {pendente && <Loader2 className="animate-spin" aria-hidden />}{acao}
          </Button>
        </form>
      </Folha>
    </Dialog>
  );
}

export function Campo({ rotulo, ajuda, children }: { rotulo: string; ajuda?: ReactNode; children: (id: string, ajudaId?: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="text-sm">{rotulo}</Label>
      {children(id, ajuda ? `${id}-a` : undefined)}
      {ajuda && <p id={`${id}-a`} className="text-[0.8125rem] leading-snug text-muted-foreground">{ajuda}</p>}
    </div>
  );
}

export function DiaEHora({ dia, hora, aoMudar, rotulo = "Dia", min, max }: { dia: string; hora: string; aoMudar: (dia: string, hora: string) => void; rotulo?: string; min?: string; max?: string }) {
  return (
    <div className="grid grid-cols-[1fr_7.5rem] gap-3">
      <Campo rotulo={rotulo}>{(id) => <Input id={id} type="date" required min={min} max={max} value={dia} onChange={(e) => aoMudar(e.target.value, hora)} className="h-12" />}</Campo>
      <Campo rotulo="Horário">{(id) => <Input id={id} type="time" value={hora} onChange={(e) => aoMudar(dia, e.target.value)} className="h-12" />}</Campo>
    </div>
  );
}

export function IncluirEmpresa({ fechar, aoIncluir }: { fechar: () => void; aoIncluir?: (id: string) => void }) {
  const mudar = useMudarBaseAtiva();
  const [parceiro, setParceiro] = useState<string | null>(null);
  const [coluna, setColuna] = useState("proposta");
  const [quando, setQuando] = useState(hojeISO());
  return (
    <FolhaAcao titulo="Incluir empresa" descricao="Quem chega ao nível Elite entra na fila sozinho. Aqui você inclui quem recebeu a proposta do programa." acao="Incluir" pendente={mudar.isPending} bloqueado={!parceiro} fechar={fechar}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_incluir", p_parceiro: parceiro!, p_coluna: coluna, p_data: coluna === "proposta" ? quando || null : null, p_observacao: null }, aviso: "Empresa incluída no Base Ativa." },
        { onSuccess: (id) => { fechar(); if (typeof id === "string") aoIncluir?.(id); } })}>
      <div className="space-y-1.5"><p className="text-sm font-medium">Empresa</p><ParceiroBusca valor={parceiro} onChange={setParceiro} placeholder="Buscar empresa" className="h-12 rounded-[12px]" /></div>
      <Escolha rotulo="Situação" valor={coluna} aoMudar={setColuna} opcoes={[
        { valor: "proposta", titulo: "Recebeu a proposta", detalhe: "Ainda não confirmou" }, { valor: "fila", titulo: "Já confirmou", detalhe: "Espera o primeiro encontro" }]} />
      {coluna === "proposta" && <Campo rotulo="Dia da proposta">{(id) => <Input id={id} type="date" max={hojeISO()} value={quando} onChange={(e) => setQuando(e.target.value)} className="h-12" />}</Campo>}
    </FolhaAcao>
  );
}

export function ComecarCiclo({ id, nome, destino, outros, fechar }: { id: string; nome: string; destino: IdPasso; outros: string[]; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const [q, setQ] = useState({ dia: proximaTerca(), hora: "09:00" });
  const primeiro = destino === "e1";
  return (
    <FolhaAcao titulo={primeiro ? `Começar com ${nome}` : `${nome}: ${PASSOS[destino].titulo}`} acao={primeiro ? "Começar o ciclo" : "Continuar daqui"} pendente={mudar.isPending} bloqueado={!q.dia} fechar={fechar}
      descricao={primeiro ? "Os seis encontros são marcados de uma vez, um a cada duas semanas. Dá para mudar cada data depois." : "Os encontros anteriores ficam como feitos. Use isto quando o ciclo começou antes de estar aqui."}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_mover", p_ciclo: id, p_coluna: destino, p_data: q.dia, p_hora: q.hora || null }, aviso: primeiro ? "Ciclo começou. A tarefa do primeiro encontro foi criada." : "Ciclo no quadro." }, { onSuccess: fechar })}>
      <DiaEHora rotulo={destino === "evento" ? "Dia do evento" : primeiro ? "Primeiro encontro" : "Este encontro"} dia={q.dia} hora={q.hora} aoMudar={(dia, hora) => setQ({ dia, hora })} />
      {outros.length > 0 && (
        <p className="rounded-[14px] bg-muted px-4 py-3 text-sm leading-relaxed">
          {outros.join(", ")} {outros.length === 1 ? "já está" : "já estão"} em ciclo. Cada ciclo pede cerca de 3 horas por mês, e na agenda de hoje cabe um por vez.
        </p>
      )}
    </FolhaAcao>
  );
}

export function RegistrarEvento({ id, previsto, fechar }: { id: string; previsto: string | null; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const hoje = hojeISO();
  const [dia, setDia] = useState(previsto && previsto <= hoje ? previsto : hoje);
  const [presentes, setPresentes] = useState("");
  const [texto, setTexto] = useState("");
  const n = presentes === "" ? null : Number(presentes);
  return (
    <FolhaAcao titulo="Registrar o evento" descricao="O ciclo termina aqui. O certificado do responsável é registrado, o encontro do mês fica marcado e a revisão fica para daqui a 6 meses."
      acao="Concluir o ciclo" pendente={mudar.isPending} bloqueado={!dia || n === null || !Number.isInteger(n) || n < 0} fechar={fechar}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_evento", p_ciclo: id, p_data: dia, p_presentes: n!, p_descricao: texto.trim() || null }, aviso: "Evento registrado. Ciclo concluído." }, { onSuccess: fechar })}>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Dia do evento">{(i) => <Input id={i} type="date" required max={hoje} value={dia} onChange={(e) => setDia(e.target.value)} className="h-12" />}</Campo>
        <Campo rotulo="Pessoas presentes">{(i) => <Input id={i} inputMode="numeric" required value={presentes} onChange={(e) => setPresentes(e.target.value.replace(/\D/g, "").slice(0, 5))} className="h-12" />}</Campo>
      </div>
      {n !== null && n < MINIMO_EVENTO && <p role="status" className="rounded-[14px] bg-muted px-4 py-3 text-sm leading-relaxed">O mínimo do programa é de {MINIMO_EVENTO} pessoas. Se o parceiro topar, marque outra data em vez de concluir.</p>}
      <Campo rotulo="Como foi (opcional)">{(i) => <Textarea id={i} rows={3} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} />}</Campo>
    </FolhaAcao>
  );
}

export function EncontroFeito({ id, numero, dia, nota, fechar }: { id: string; numero: number; dia: string | null; nota: string | null; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const hoje = hojeISO();
  const [quando, setQuando] = useState(dia && dia <= hoje ? dia : hoje);
  const [texto, setTexto] = useState(nota ?? "");
  const p = PASSOS[`e${numero}` as IdPasso];
  return (
    <FolhaAcao titulo={`Encontro ${numero}: ${p.titulo}`} acao="Marcar como feito" pendente={mudar.isPending} bloqueado={!quando} fechar={fechar}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_encontro", p_ciclo: id, p_numero: numero, p_acao: "feito", p_data: quando, p_observacao: texto.trim() || null },
        aviso: numero < 6 ? `Encontro ${numero} feito. Agora é ${PASSOS[`e${numero + 1}` as IdPasso].titulo}.` : "Os seis encontros foram feitos. Agora é o evento." }, { onSuccess: fechar })}>
      <Campo rotulo="Dia em que aconteceu">{(i) => <Input id={i} type="date" required max={hoje} value={quando} onChange={(e) => setQuando(e.target.value)} className="h-12" />}</Campo>
      <Campo rotulo="O que ficou combinado (opcional)" ajuda="Entra no texto para o Claude do próximo passo. Sem nomes de clientes do parceiro.">
        {(i, a) => <Textarea id={i} aria-describedby={a} rows={4} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} />}
      </Campo>
    </FolhaAcao>
  );
}

export function RemarcarEncontro({ id, numero, dia, hora, faltou, fechar }: { id: string; numero: number; dia: string | null; hora: string | null; faltou?: boolean; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const hoje = hojeISO();
  const [q, setQ] = useState({ dia: faltou || !dia || dia < hoje ? proximaTerca() : dia, hora: hora ?? "09:00" });
  const [motivo, setMotivo] = useState("indisponibilidade_parceiro");
  const [juntos, setJuntos] = useState("sim");
  return (
    <FolhaAcao titulo={faltou ? "O encontro não aconteceu" : `Marcar o encontro ${numero}`} descricao={faltou ? "Se o parceiro faltar duas vezes seguidas, o ciclo é pausado sozinho." : undefined}
      acao={faltou ? "Registrar e marcar de novo" : "Salvar"} pendente={mudar.isPending} bloqueado={!q.dia} fechar={fechar}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_encontro", p_ciclo: id, p_numero: numero, p_acao: faltou ? "faltou" : "remarcar", p_data: q.dia, p_hora: q.hora || null, p_seguintes: juntos === "sim", ...(faltou ? { p_motivo: motivo } : {}) },
        aviso: `Encontro ${numero} marcado para ${dataBr(q.dia)}.` }, { onSuccess: fechar })}>
      {faltou && <Escolha rotulo="Por quê" valor={motivo} aoMudar={setMotivo} opcoes={Object.entries(MOTIVOS_FALTA).map(([valor, titulo]) => ({ valor, titulo }))} />}
      <DiaEHora rotulo={faltou ? "Novo dia" : "Dia"} min={hoje} dia={q.dia} hora={q.hora} aoMudar={(d, h) => setQ({ dia: d, hora: h })} />
      {numero < 6 && <Escolha rotulo="Os encontros seguintes" valor={juntos} aoMudar={setJuntos} opcoes={[
        { valor: "sim", titulo: "Mudar os próximos também", detalhe: "Um a cada duas semanas" }, { valor: "nao", titulo: "Mudar só este" }]} />}
    </FolhaAcao>
  );
}

export function EncontroDoMes({ id, marcado, fechar }: { id: string; marcado: string | null; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const hoje = hojeISO();
  const [feito, setFeito] = useState(marcado && marcado <= hoje ? marcado : hoje);
  const [proximo, setProximo] = useState(proximaTerca(somarDias(hoje, 24)));
  return (
    <FolhaAcao titulo="Encontro do mês" descricao="Registre o que aconteceu e já deixe o próximo marcado." acao="Salvar" pendente={mudar.isPending} bloqueado={!feito || !proximo} fechar={fechar}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_manutencao", p_ciclo: id, p_feito: feito, p_proximo: proximo }, aviso: `Próximo encontro em ${dataBr(proximo)}.` }, { onSuccess: fechar })}>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Aconteceu em">{(i) => <Input id={i} type="date" required max={hoje} value={feito} onChange={(e) => setFeito(e.target.value)} className="h-12" />}</Campo>
        <Campo rotulo="Próximo">{(i) => <Input id={i} type="date" required min={hoje} value={proximo} onChange={(e) => setProximo(e.target.value)} className="h-12" />}</Campo>
      </div>
    </FolhaAcao>
  );
}

export function PararCiclo({ id, nome, encerrar, fechar }: { id: string; nome: string; encerrar?: boolean; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const [motivo, setMotivo] = useState("");
  return (
    <FolhaAcao titulo={encerrar ? `Encerrar o ciclo de ${nome}` : `Pausar o ciclo de ${nome}`} perigo={encerrar} acao={encerrar ? "Encerrar" : "Pausar"} pendente={mudar.isPending} fechar={fechar}
      descricao={encerrar ? "O ciclo sai do quadro sem evento e sem certificado. O histórico fica guardado, e dá para retomar depois." : "Os encontros param e a vez fica livre para a próxima empresa da fila. Para voltar, use Retomar."}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: encerrar ? "base_ativa_encerrar" : "base_ativa_pausar", p_ciclo: id, p_motivo: motivo.trim() || null }, aviso: encerrar ? "Ciclo encerrado." : "Ciclo pausado." }, { onSuccess: fechar })}>
      <Campo rotulo="Motivo (opcional)">{(i) => <Textarea id={i} rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />}</Campo>
    </FolhaAcao>
  );
}

export function RetomarCiclo({ id, nome, evento, fechar }: { id: string; nome: string; evento: boolean; fechar: () => void }) {
  const mudar = useMudarBaseAtiva();
  const [q, setQ] = useState({ dia: proximaTerca(), hora: "09:00" });
  return (
    <FolhaAcao titulo={`Retomar com ${nome}`} descricao={evento ? "Escolha a nova data do evento." : "O ciclo volta do ponto em que parou, com um encontro a cada duas semanas a partir deste dia."} acao="Retomar" pendente={mudar.isPending} bloqueado={!q.dia} fechar={fechar}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_retomar", p_ciclo: id, p_data: q.dia, p_hora: q.hora || null }, aviso: "Ciclo retomado." }, { onSuccess: fechar })}>
      <DiaEHora min={hojeISO()} rotulo={evento ? "Dia do evento" : "Próximo encontro"} dia={q.dia} hora={q.hora} aoMudar={(dia, hora) => setQ({ dia, hora })} />
    </FolhaAcao>
  );
}

export function TirarDoQuadro({ id, nome, fechar, aoTirar }: { id: string; nome: string; fechar: () => void; aoTirar?: () => void }) {
  const mudar = useMudarBaseAtiva();
  return (
    <FolhaAcao titulo={`Apagar ${nome} do Base Ativa?`} descricao="A proposta sai do quadro. O cadastro da empresa continua como está." acao="Apagar" perigo pendente={mudar.isPending} fechar={fechar}
      aoConfirmar={() => mudar.mutate({ mudanca: { rpc: "base_ativa_excluir", p_ciclo: id }, aviso: "Empresa fora do Base Ativa." }, { onSuccess: () => { fechar(); aoTirar?.(); } })} />
  );
}

export const pessoas = (n: number) => `${numeroBr(n)} ${n === 1 ? "pessoa" : "pessoas"}`;
