import { useState } from "react";
import { Loader2, Mail, MessageCircle, Phone } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { RESULTADOS, contatoDoPedido, useAcessoHub, useMarcarPedido, usePedidos, type Pedido } from "@/components/catalogo/dados";
import { dataHora, somenteDigitos } from "@/lib/formato";
import { toastErro } from "@/lib/erros";

// Pedidos recebidos pela Comunidade, com o contato de quem pediu. Os que a empresa fez ficam em Contratações (26/12/2026).
export default function Pedidos() {
  const { perfil } = useAuth();
  const pid = perfil?.parceiro_id ?? null;
  const acesso = useAcessoHub();
  const recebidos = usePedidos({ ofertanteId: pid });
  return (
    <div className="mx-auto max-w-2xl space-y-8 lg:mx-0">
      <Cabecalho titulo="Pedidos recebidos" descricao="Quem quer falar com a sua empresa?" />
      {acesso.data && !acesso.data.ofertar ? <Vazio titulo="Sem permissão">Só empresas que oferecem na Comunidade recebem pedidos.</Vazio> : (
        <section aria-label="Pedidos recebidos">
          {recebidos.isLoading ? <Carregando /> : recebidos.error ? <ErroCarga erro={recebidos.error} /> : (recebidos.data ?? []).length === 0
            ? <Vazio titulo="Nenhum pedido recebido">Quem se interessa pela sua empresa fala primeiro com a Wise. Quando houver um pedido de proposta para você, ele aparece na aba RFP.</Vazio>
            : <ul className="space-y-3">{recebidos.data!.map((p) => <Recebido key={p.id} p={p} />)}</ul>}
        </section>
      )}
    </div>
  );
}

function Recebido({ p }: { p: Pedido }) {
  const marcar = useMarcarPedido();
  const [contato, setContato] = useState<Awaited<ReturnType<typeof contatoDoPedido>> | undefined>(undefined);
  const [carregando, setCarregando] = useState(false);
  async function verContato() {
    setCarregando(true);
    try { setContato(await contatoDoPedido(p.id)); } catch (e) { toastErro(e); } finally { setCarregando(false); }
  }
  const fone = somenteDigitos(contato?.telefone ?? "");
  return (
    <li className="rounded-[14px] border border-white/10 bg-card p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-semibold">{p.solicitante_nome || p.solicitante?.nome_fantasia} pediu: {p.titulo_oferta}</p>
          <p className="text-xs text-neutro-300"><span className="font-mono">{p.protocolo}</span> · {dataHora(p.created_at)}</p>
          {p.mensagem && <p className="mt-2 text-sm">"{p.mensagem}"</p>}
        </div>
        <Pilula tom={p.resultado === "fechado" ? "menta" : "neutro"} className="self-start">{RESULTADOS[p.resultado]}</Pilula>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {contato === undefined ? (
          <Button size="sm" variant="outline" disabled={carregando} onClick={verContato}>{carregando && <Loader2 className="animate-spin" />}Ver o contato</Button>
        ) : contato ? (
          <>
            <span className="text-sm">{contato.nome ?? "Contato"}</span>
            {contato.email && <Button asChild size="sm" variant="outline"><a href={`mailto:${contato.email}`}><Mail /> {contato.email}</a></Button>}
            {fone && <Button asChild size="sm" variant="outline"><a href={`https://wa.me/${fone.length <= 11 ? "55" + fone : fone}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a></Button>}
            {contato.telefone && !fone && <span className="inline-flex items-center gap-1 text-sm"><Phone className="h-4 w-4" />{contato.telefone}</span>}
          </>
        ) : <span className="text-sm text-neutro-300">Contato indisponível.</span>}
        <span className="flex flex-wrap gap-2 sm:ml-auto">
          <Button size="sm" variant={p.resultado === "fechado" ? "default" : "outline"} disabled={marcar.isPending} onClick={() => marcar.mutate({ id: p.id, resultado: p.resultado === "fechado" ? "enviado" : "fechado" })}>Fechou negócio</Button>
          <Button size="sm" variant={p.resultado === "nao_avancou" ? "default" : "ghost"} disabled={marcar.isPending} onClick={() => marcar.mutate({ id: p.id, resultado: p.resultado === "nao_avancou" ? "enviado" : "nao_avancou" })}>Não avançou</Button>
        </span>
      </div>
    </li>
  );
}
