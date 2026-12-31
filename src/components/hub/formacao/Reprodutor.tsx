import { useEffect, useRef, useState, type FormEvent } from "react";
import { ExternalLink, PlayCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { anotaNaMao, comInicio, inicioDoVideo, lerAviso, lerTempo, origemDoVideo, tempoEscrito, videoVisto } from "@/lib/hub/video";
import { cn } from "@/lib/utils";
import { embedVideo, useGuardarPosicao, type Progresso } from "./dados";

// Vídeo do conteúdo: YouTube, Vimeo, Loom e Google Drive tocam aqui mesmo; outros links abrem em nova aba.
// Vídeo em retrato (insights curtos) fica estreito e centralizado.
// 31/12/2026: com `conteudo`, o vídeo abre no segundo em que a pessoa parou e guarda a posição enquanto toca (migração 112). Só monte depois
// que o progresso carregou: o ponto de partida é lido uma vez, para o vídeo não recomeçar no meio.
type Props = { link: string; titulo: string; retrato?: boolean; conteudo?: string; progresso?: Pick<Progresso, "segundos" | "duracao_seg" | "concluido_em">; guarda?: { aoAvancar: (s: number, d: number | null, ja?: boolean) => void; aoTerminar: () => void }; className?: string };

export function Reprodutor(p: Props) {
  // Outro vídeo é outro player
  return <Player key={`${p.conteudo ?? ""}|${p.link}`} {...p} />;
}

function Player({ link, titulo, retrato, conteudo, progresso, guarda, className }: Props) {
  // guarda: quem registra a posição quando a aula não é da Formação (as do método, migração 115)
  const segue = !!conteudo || !!guarda;
  const embed = embedVideo(link);
  const origem = embed ? origemDoVideo(embed) : "outro";
  const [inicio, setInicio] = useState(() => (segue ? inicioDoVideo(progresso) : 0));
  const [volta, setVolta] = useState(0); // cada "ver do começo" monta o player de novo
  const [tocou, setTocou] = useState(false);
  const quadro = useRef<HTMLIFrameElement>(null);
  const daFormacao = useGuardarPosicao(conteudo);
  const { anotar } = daFormacao;
  const { aoAvancar, aoTerminar } = guarda ?? daFormacao;
  const acompanha = segue && (origem === "youtube" || origem === "vimeo");

  useEffect(() => {
    if (!acompanha) return;
    let tocando = false;
    let respondeu = false;
    const dizer = (m: object) => quadro.current?.contentWindow?.postMessage(JSON.stringify(m), "*");
    // O YouTube só começa a contar depois de ser chamado, e pode ainda não estar de pé na primeira vez
    const chamar = origem === "youtube" ? window.setInterval(() => { if (respondeu) window.clearInterval(chamar); else dizer({ event: "listening", id: "aula", channel: "widget" }); }, 400) : 0;
    function ouvir(e: MessageEvent) {
      if (!quadro.current || e.source !== quadro.current.contentWindow) return;
      respondeu = true;
      const a = lerAviso(origem, e.data);
      if (!a) return;
      if (a.tipo === "pronto") {
        if (origem === "vimeo") ["pause", "ended", "timeupdate"].forEach((value) => dizer({ method: "addEventListener", value }));
        return;
      }
      if (a.tipo === "tocando") { tocando = true; setTocou(true); }
      if (a.tipo === "tempo" && !tocando) return;
      if (a.segundos !== null && (a.tipo !== "pausa" || tocando)) aoAvancar(a.segundos, a.duracao, a.tipo === "pausa");
      if (a.tipo === "pausa") tocando = false;
      if (a.tipo === "fim" && tocando) { tocando = false; aoTerminar(); }
    }
    window.addEventListener("message", ouvir);
    return () => { window.clearInterval(chamar); window.removeEventListener("message", ouvir); };
  }, [acompanha, origem, volta, aoAvancar, aoTerminar]);

  if (!embed) {
    return (
      <div className={cn("flex flex-col items-start gap-3 rounded-[14px] border border-white/10 bg-card p-5 sm:flex-row sm:items-center sm:justify-between", className)}>
        <div className="flex items-center gap-3">
          <PlayCircle className="h-6 w-6 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-sm">O vídeo desta aula abre na plataforma em que está hospedado.</p>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <a href={link} target="_blank" rel="noreferrer noopener"><ExternalLink aria-hidden /> Assistir em nova aba</a>
        </Button>
      </div>
    );
  }
  const doComeco = () => { setInicio(0); setTocou(false); setVolta((n) => n + 1); };
  const visto = segue && videoVisto(progresso) && !inicio;
  return (
    <div className={cn(retrato ? "mx-auto w-full max-w-[22rem]" : "w-full max-w-4xl", className)}>
      <div className={cn("overflow-hidden rounded-[14px] bg-muted", retrato ? "aspect-[9/16]" : "aspect-video")}>
        <iframe key={volta} ref={quadro} src={comInicio(embed, inicio, window.location.origin)} title={`Vídeo: ${titulo}`} className="h-full w-full" loading="lazy"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      </div>
      {segue && !tocou && (inicio > 0 || visto) && (
        <p className="mt-1 flex min-h-11 flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          {inicio > 0
            ? <><span>Você parou em <strong className="font-semibold tabular-nums text-foreground">{tempoEscrito(inicio)}</strong>{progresso?.duracao_seg ? <span className="tabular-nums"> de {tempoEscrito(progresso.duracao_seg)}</span> : null}. O vídeo já abre nesse ponto.</span>
              <button type="button" onClick={doComeco} className="min-h-11 rounded-[6px] font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Ver do começo</button></>
            : <span>Esta aula já está concluída. Reveja quando quiser.</span>}
        </p>
      )}
      {conteudo && anotaNaMao(origem) && <AnotarMinuto anotar={anotar} />}
    </div>
  );
}

// O Google Drive e o Loom não contam ao portal onde a pessoa parou: ela escreve o minuto que está vendo no vídeo
function AnotarMinuto({ anotar }: { anotar: (s: number) => Promise<boolean> }) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(false);
  async function guardar(e: FormEvent) {
    e.preventDefault();
    const s = lerTempo(texto);
    if (s === null) { setErro(true); return; }
    setEnviando(true);
    const deu = await anotar(s);
    setEnviando(false);
    if (deu) { toast.success(`Guardado. Da próxima vez, o vídeo abre em ${tempoEscrito(s)}.`); setTexto(""); } else toast.error("Não deu para guardar agora. Tente de novo.");
  }
  return (
    <form onSubmit={guardar} className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <label htmlFor="minuto-video" className="text-muted-foreground">Vai parar no meio? Anote o minuto que aparece no vídeo:</label>
      <span className="flex items-center gap-2">
        <Input id="minuto-video" value={texto} onChange={(e) => { setTexto(e.target.value); setErro(false); }} placeholder="12:30" autoComplete="off" maxLength={8}
          aria-invalid={erro} aria-describedby={erro ? "minuto-erro" : undefined} className="w-24 tabular-nums" />
        <Button type="submit" variant="outline" disabled={!texto.trim() || enviando}>Guardar</Button>
      </span>
      {erro && <p id="minuto-erro" role="alert" className="w-full text-xs text-red-300">Escreva como no vídeo: 12:30 ou 1:04:10.</p>}
    </form>
  );
}
