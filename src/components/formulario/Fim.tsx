// Fim do questionário v2: a prévia do retrato antes do acesso e a entrada sem senha (código por e-mail e WhatsApp).
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { comparacao, concluirV2, enviarCodigo, trocarEmailV2, type CarregadoV2 } from "@/lib/formulario/api";
import { Alertas, Grade5x5, MiniRetrato, RadarRetrato } from "@/components/formulario/Graficos";
import {
  alertasCoerencia, frasesRespondidas, metaEscada, miniRetrato, retrato, revisoes, ajustesDeRevisao, tresPontos,
  type Etapa, type Questionario, type Respostas, type Revisao,
} from "@shared/diagnostico360";

/** Junta as revisões do mesmo pilar e ângulo (uma nota pode ter mais de um motivo). */
export function agrupar(rv: Revisao[]) {
  const m = new Map<string, { chave: string; pilar: string; angulo: string; nota: number; teto: number; motivos: string[] }>();
  for (const x of rv) {
    const k = `${x.pilar}.${x.angulo}`;
    const g = m.get(k) ?? { chave: k, pilar: x.pilar, angulo: x.angulo, nota: x.nota, teto: x.teto, motivos: [] };
    g.motivos.push(x.motivo);
    m.set(k, g);
  }
  return [...m.values()];
}

const cartao = "rounded-[20px] border border-white/10 bg-white/[0.03] p-4 sm:p-6";

export function Previa({ cfg, resp, faixa, id, chave, faltam, irPara, irParaPergunta }: {
  cfg: Questionario; resp: Respostas; faixa: string; id: string; chave: string;
  faltam: { etapa: Etapa; quantas: number }[]; irPara: (etapaId: string) => void; irParaPergunta: (p: string) => void;
}) {
  const rv = revisoes(cfg, resp);
  const ret = retrato(cfg, resp, ajustesDeRevisao(rv));
  const n = frasesRespondidas(cfg, resp);
  const pontos = n === 25 ? tresPontos(cfg, resp, faixa) : [];
  const escada = metaEscada(resp, faixa);
  const [comp, setComp] = useState<{ disponivel: boolean; n: number; pilares?: Record<string, number> } | null>(null);
  useEffect(() => { comparacao(id, chave).then(setComp).catch(() => setComp(null)); }, [id, chave]);
  const nomeAngulo = (a: string) => cfg.angulos.find((x) => x.chave === a)?.nome ?? a;
  const nomePilar = (p: string) => ret.pilares.find((x) => x.chave === p)?.nome ?? p;

  return (
    <div className="space-y-5">
      {faltam.length > 0 && (
        <div className={cartao}>
          <h3 className="text-[17px] font-semibold">Ainda faltam algumas respostas principais</h3>
          <p className="mt-1 text-[15px] text-neutro-300">O plano sai mesmo assim, mas fica mais preciso com elas.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {faltam.map((f) => (
              <li key={f.etapa.id}>
                <button type="button" onClick={() => irPara(f.etapa.id)} className="min-h-11 rounded-full border border-white/25 px-4 text-[15px] hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {f.etapa.curto ?? f.etapa.titulo}: {f.quantas === -1 ? "frases" : `${f.quantas} ${f.quantas === 1 ? "pergunta" : "perguntas"}`}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={`${cartao} grid gap-6`}>
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold">Média por pilar</h3>
          <p className="mt-1 text-[14px] text-neutro-300">{n} de 25 frases. Nota geral {ret.geral ?? "sem nota"} de 5{ret.naoSei ? `, ${ret.naoSei} "Não sei" fora da média` : ""}.</p>
          <RadarRetrato retrato={ret} />
        </div>
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold">As 25 frases</h3>
          <p className="mb-3 mt-1 text-[14px] text-neutro-300">Quanto mais escura a casa, mais aquilo acontece hoje.</p>
          <Grade5x5 cfg={cfg} retrato={ret} />
        </div>
      </div>

      {comp?.disponivel && comp.pilares && (
        <div className={cartao}>
          <h3 className="text-[17px] font-semibold">Comparação com empresas parecidas</h3>
          <p className="mt-1 text-[14px] text-neutro-300">Média de {comp.n} empresas da mesma faixa de faturamento que fizeram o diagnóstico.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {ret.pilares.map((p) => (
              <li key={p.chave} className="flex justify-between gap-3 text-[15px]">
                <span>{p.nome}</span>
                <span className="tabular-nums">{p.media ?? "sem nota"} <span className="text-neutro-300">contra {comp.pilares![p.chave] ?? "sem dado"}</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {rv.length > 0 && (
        <div className={cartao}>
          <h3 className="text-[17px] font-semibold">O que você disse e o que os dados mostram</h3>
          <p className="mt-1 text-[14px] text-neutro-300">Nestas frases a nota foi alta, mas outra resposta sua mostra que ainda não acontece sempre. No plano, a nota conta como até 3.</p>
          <ul className="mt-3 space-y-2">
            {agrupar(rv).map((g) => (
              <li key={g.chave} className="text-[15px] leading-snug">
                <span className="font-semibold">{nomePilar(g.pilar)}, {nomeAngulo(g.angulo)}:</span> nota {g.nota}. {g.motivos.join(" ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      {pontos.length > 0 && (
        <div className={cartao}>
          <h3 className="text-[17px] font-semibold">Os 3 pontos que mais travam a venda hoje</h3>
          <ol className="mt-3 space-y-3">
            {pontos.map((p) => (
              <li key={p.ordem} className="space-y-1">
                <p className="text-[16px] font-semibold">{p.ordem}. {p.titulo}</p>
                <p className="text-[15px] leading-snug text-neutro-300">{p.sintoma}</p>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[14px] text-neutro-300">O plano completo mostra a causa provável, os números e o que fazer em 90 dias.</p>
        </div>
      )}

      {escada && (
        <div className={cartao}>
          <h3 className="text-[17px] font-semibold">Meta em escada</h3>
          <p className="mt-1 text-[15px] leading-snug">{escada.leitura}</p>
          {escada.hipotese && <p className="mt-1 text-[14px] text-neutro-300">Hipótese: a conta usa a faixa do cadastro ou uma estimativa. Com o faturamento exato, ela fica mais precisa.</p>}
        </div>
      )}

      <MiniRetrato itens={miniRetrato(resp, faixa)} />
      <Alertas alertas={alertasCoerencia(resp, faixa)} irPara={irParaPergunta} />
    </div>
  );
}

// ---------- acesso ----------
export function Acesso({ dados, id, chave, aoConcluir }: { dados: CarregadoV2; id: string; chave: string; aoConcluir: (r: { lead?: boolean; conta?: string; email?: string }) => void }) {
  const navigate = useNavigate();
  const [situacao, setSituacao] = useState(dados.situacao_email);
  const [emailCurto, setEmailCurto] = useState(dados.email_curto);
  const [modo, setModo] = useState<"codigo" | "senha">(dados.situacao_email === "cliente" ? "senha" : "codigo");
  const [enviado, setEnviado] = useState<{ email: string | null; whatsapp: string | null } | null>(null);
  const [codigo, setCodigo] = useState("");
  const [senha, setSenha] = useState("");
  const [novoEmail, setNovoEmail] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function pedirCodigo() {
    setErro(null); setOcupado(true);
    try {
      const r = await enviarCodigo(id, chave);
      if (!r.email && !r.whatsapp) setErro("Não conseguimos mandar o código agora. Crie uma senha para entrar.");
      setEnviado(r);
    } catch (e) { setErro(e instanceof Error ? e.message : "Não conseguimos mandar o código."); }
    finally { setOcupado(false); }
  }

  async function trocar(e: FormEvent) {
    e.preventDefault(); setErro(null); setOcupado(true);
    try {
      const r = await trocarEmailV2(id, chave, novoEmail.trim());
      setSituacao(r.situacao); setEmailCurto(r.email);
      if (r.situacao === "cliente") setModo("senha");
    } catch (e2) { setErro(e2 instanceof Error ? e2.message : "Não deu para trocar o e-mail."); }
    finally { setOcupado(false); }
  }

  async function concluir(e: FormEvent) {
    e.preventDefault(); setErro(null); setOcupado(true);
    try {
      const r = await concluirV2(id, chave, modo === "codigo" ? { codigo } : { senha });
      if (r.lead) { aoConcluir(r); return; }
      if (r.token_hash) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: r.token_hash, type: "magiclink" });
        if (!error) { navigate("/parceiro", { replace: true }); return; }
      } else if (senha && r.email && r.conta !== "confirmar") {
        const { error } = await supabase.auth.signInWithPassword({ email: r.email, password: senha });
        if (!error) { navigate("/parceiro", { replace: true }); return; }
      }
      aoConcluir(r);
    } catch (e2) { setErro(e2 instanceof Error ? e2.message : "Não deu para concluir. Tente de novo."); }
    finally { setOcupado(false); }
  }

  if (situacao === "outra") {
    return (
      <form onSubmit={trocar} className={`${cartao} max-w-xl space-y-4`}>
        <h3 className="text-[19px] font-semibold">Este e-mail já está em outra conta do portal</h3>
        <p className="text-[15px] leading-relaxed text-neutro-300">O e-mail {emailCurto} está registrado numa conta que não é de cliente de parceiro. Use outro e-mail para receber o plano.</p>
        <label className="block space-y-2">
          <span className="text-[15px] font-semibold">Outro e-mail</span>
          <Input type="email" autoComplete="email" required className="h-12 border-white/40 text-base" value={novoEmail} onChange={(e) => setNovoEmail(e.target.value)} />
        </label>
        {erro && <p role="alert" className="text-[14px] text-destructive">{erro}</p>}
        <Button type="submit" className="h-12 rounded-full px-6" disabled={ocupado}>{ocupado && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}Usar este e-mail</Button>
      </form>
    );
  }

  return (
    <form onSubmit={concluir} className={`${cartao} max-w-xl space-y-5`}>
      {situacao === "cliente" ? (
        <>
          <h3 className="text-[19px] font-semibold">Você já tem conta no portal</h3>
          <p className="text-[15px] leading-relaxed text-neutro-300">O diagnóstico novo vai para a conta de {emailCurto}. Entre com a senha da conta ou com um código.</p>
        </>
      ) : (
        <>
          <h3 className="text-[19px] font-semibold">Seu acesso ao plano</h3>
          <p className="text-[15px] leading-relaxed text-neutro-300">Mandamos um código de 6 números para {emailCurto}{dados.whatsapp_curto ? ` e para o WhatsApp de ${dados.whatsapp_curto}` : ""}. Não precisa criar senha.</p>
        </>
      )}

      {modo === "codigo" ? (
        enviado ? (
          <div className="space-y-3">
            <p className="text-[15px]">Código enviado{enviado.email ? ` para ${enviado.email}` : ""}{enviado.email && enviado.whatsapp ? " e" : ""}{enviado.whatsapp ? ` para o WhatsApp de ${enviado.whatsapp}` : ""}. Vale por 15 minutos.</p>
            <label className="block space-y-2">
              <span className="text-[15px] font-semibold">Código</span>
              <Input inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="h-12 max-w-[12rem] border-white/40 text-center text-[22px] tracking-[0.3em] tabular-nums"
                value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} />
            </label>
            <button type="button" className="min-h-11 text-[14px] underline underline-offset-4" onClick={pedirCodigo} disabled={ocupado}>Mandar outro código</button>
          </div>
        ) : (
          <Button type="button" className="h-12 rounded-full px-6" onClick={pedirCodigo} disabled={ocupado}>{ocupado && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}Mandar o código</Button>
        )
      ) : (
        <label className="block space-y-2">
          <span className="text-[15px] font-semibold">{situacao === "cliente" ? "Senha da conta" : "Crie uma senha (8 caracteres ou mais)"}</span>
          <Input type="password" autoComplete={situacao === "cliente" ? "current-password" : "new-password"} minLength={situacao === "cliente" ? 1 : 8} maxLength={72} required
            className="h-12 border-white/40 text-base" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
      )}

      {erro && <p role="alert" className="text-[14px] text-destructive">{erro}</p>}

      <div className="flex flex-wrap items-center gap-3">
        {(modo === "senha" || enviado) && (
          <Button type="submit" className="h-12 rounded-full px-6" disabled={ocupado || (modo === "codigo" && codigo.length !== 6)}>
            {ocupado && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}Ver meu plano
          </Button>
        )}
        <button type="button" className="min-h-11 text-[14px] underline underline-offset-4" onClick={() => { setErro(null); setModo(modo === "codigo" ? "senha" : "codigo"); }}>
          {modo === "codigo" ? (situacao === "cliente" ? "Entrar com a senha da conta" : "Prefiro criar uma senha") : "Entrar com código"}
        </button>
      </div>
    </form>
  );
}
