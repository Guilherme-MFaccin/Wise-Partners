import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Download, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { carregarModelo } from "@/components/contrato/modelo";
import { LeitorContrato } from "@/components/contrato/Leitor";
import { lerDocx, marcadoresDoModelo, minutaPadrao, rotuloMarcador, type TipoContrato } from "@/lib/contrato";
import { baixarBlob } from "@/lib/pdf";
import { data as fmtData } from "@/lib/formato";
import { toastErro } from "@/lib/erros";

// Contrato padrão (05/12/2026): a minuta inteira, comercial e institucional, para ler, revisar e mandar à empresa antes de o
// Quadro de Identificação estar pronto. É o mesmo modelo que gera o contrato na ficha; as partes em destaque são as que o
// Quadro preenche em cada contrato.

const TIPOS: { id: TipoContrato; rotulo: string }[] = [
  { id: "comercial", rotulo: "Comercial" },
  { id: "institucional", rotulo: "Institucional" },
];

export default function ContratoPadrao() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const tipo: TipoContrato = params.get("tipo") === "institucional" ? "institucional" : "comercial";
  const [baixando, setBaixando] = useState<"word" | "pdf" | null>(null);

  const q = useQuery({
    queryKey: ["contrato-padrao", tipo],
    enabled: isParcerias,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const m = await carregarModelo(tipo, { planoB: true });
      return { ...m, blocos: lerDocx(m.modelo), campos: marcadoresDoModelo(m.modelo).map((k) => rotuloMarcador(tipo, k)).filter(Boolean) as string[] };
    },
  });
  const campos = useMemo(() => [...new Set(q.data?.campos ?? [])], [q.data]);

  async function baixar(formato: "word" | "pdf") {
    if (!q.data) return;
    setBaixando(formato);
    try {
      const { docx, pdf } = await minutaPadrao(tipo, q.data.modelo);
      const nome = `minuta-padrao-${tipo}`;
      if (formato === "word") baixarBlob(new Blob([docx], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), `${nome}.docx`);
      else baixarBlob(new Blob([pdf], { type: "application/pdf" }), `${nome}.pdf`);
    } catch (e) {
      toastErro(e);
    } finally {
      setBaixando(null);
    }
  }

  const titulo = "Contrato padrão";
  if (!isParcerias) return <div><Cabecalho titulo={titulo} /><Vazio titulo="Sem permissão">Só a Gestão vê a minuta padrão do contrato.</Vazio></div>;

  const pronto = q.isSuccess;
  return (
    <div>
      <Cabecalho titulo={titulo}
        descricao="O que a empresa assina para entrar no programa? A minuta inteira, como sai do portal. As partes em destaque mudam em cada contrato e vêm do Quadro de Identificação da ficha."
        acoes={
          <>
            <Button variant="secondary" onClick={() => baixar("word")} disabled={!pronto || baixando !== null}>
              {baixando === "word" ? <Loader2 className="animate-spin" /> : <Download />} Word
            </Button>
            <Button onClick={() => baixar("pdf")} disabled={!pronto || baixando !== null}>
              {baixando === "pdf" ? <Loader2 className="animate-spin" /> : <Download />} PDF
            </Button>
          </>
        } />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmentado opcoes={TIPOS} valor={tipo} rotulo="Tipo de contrato" className="sm:w-80"
          onChange={(t) => setParams((p) => { const n = new URLSearchParams(p); n.set("tipo", t); return n; }, { replace: true })} />
        {q.data && (
          <p className="text-sm text-muted-foreground">
            {q.data.origem === "cadastrado" ? `Modelo vigente, versão ${q.data.versao}${q.data.desde ? `, desde ${fmtData(q.data.desde)}` : ""}` : "Modelo oficial que acompanha o portal"}
          </p>
        )}
      </div>

      {q.isLoading && <Carregando texto="Abrindo a minuta" />}
      {q.error && <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />}
      {q.data?.aviso && (
        <p role="status" className="mb-4 rounded-[14px] bg-warning/10 p-3 text-sm text-warning">{q.data.aviso}</p>
      )}
      {pronto && q.data.blocos.every((b) => b.tipo === "p" && !b.texto.trim()) && (
        <Vazio titulo="O modelo está vazio">O arquivo do modelo não tem texto. Confira o Word cadastrado.</Vazio>
      )}

      {pronto && q.data.blocos.length > 0 && (
        <LeitorContrato blocos={q.data.blocos} tipo={tipo} rotulo={`Minuta do contrato ${tipo}`}
          lateral={
            <div className="rounded-[14px] border bg-card p-4 text-sm">
              <p className="font-semibold">Muda em cada contrato</p>
              <p className="mt-1 text-muted-foreground">{campos.length} campos, preenchidos pelo Quadro de Identificação na ficha da empresa.</p>
              <Link to="/app/parceiros" className="mt-3 inline-flex min-h-8 items-center gap-1 font-medium text-primary hover:underline">
                Gerar para uma empresa <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            </div>
          } />
      )}
    </div>
  );
}
