import { Link, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Check } from "lucide-react";
import { toast } from "sonner";
import { Vazio } from "@/components/comum/Estados";
import { Reprodutor } from "@/components/hub/formacao/Reprodutor";
import { chamar, useAula, useGravar, useGuardarAula } from "@/components/carteira/dados";
import { CampoTexto, CARTAO, Secao, TelaDaCarteira } from "@/components/carteira/pecas";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { Button } from "@/components/ui/button";
import { minutosDaAula } from "@/lib/carteira";
import { cn } from "@/lib/utils";
import { Materiais, Topicos, Voltar } from "./Passo";

// Uma aula do método (31/12/2026, migração 115). Pergunta: "O que eu levo desta aula para o meu cliente?". O vídeo fica no Vimeo da Wise; a aula abre
// no segundo em que a pessoa parou, e a anotação é só dela.
export default function Aula() {
  const { codigo } = useParams();
  const q = useAula(codigo);
  const guarda = useGuardarAula(codigo);
  const estudar = useGravar((p: object) => chamar("metodo_estudar", { p_codigo: codigo, p }));
  const a = q.data;
  const primeiro = a?.passos[0];
  return (
    <div>
      <Voltar to={primeiro ? `/app/consultoria/metodo/${primeiro.n}` : "/app/consultoria/metodo?ver=aulas"} rotulo={primeiro?.titulo ?? "Todas as aulas"} />
      <TelaDaCarteira titulo={a?.titulo ?? "Aula"} descricao={a ? `${a.fase_nome}, ${minutosDaAula(a.segundos)}` : undefined} consulta={q} blocos={["h-80", "h-40"]}>
        {!a ? <Vazio titulo="Aula não encontrada">Volte ao Método e escolha outra.</Vazio> : (
          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-6">
              <Reprodutor key={a.codigo} link={`https://vimeo.com/${a.vimeo_id}${a.vimeo_h ? `/${a.vimeo_h}` : ""}`} titulo={a.titulo} guarda={guarda} progresso={{ segundos: a.parou, duracao_seg: a.segundos, concluido_em: a.visto ? "sim" : null }} />
              <p className="-mt-3 text-sm text-muted-foreground">O vídeo não abriu? <a className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4" href={`https://vimeo.com/${a.vimeo_id}${a.vimeo_h ? `/${a.vimeo_h}` : ""}`} target="_blank" rel="noreferrer">Ver no Vimeo<span className="sr-only"> (abre em outra aba)</span></a></p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button variant={a.visto ? "outline" : "default"} className="h-11" disabled={estudar.isPending} onClick={() => estudar.mutate({ visto: !a.visto }, { onSuccess: () => toast.success(a.visto ? "Aula voltou para a sua lista." : "Aula marcada como vista.") })}><Check aria-hidden /> {a.visto ? "Vista. Desmarcar" : "Marcar como vista"}</Button>
                <nav aria-label="Outras aulas" className="flex gap-2">
                  {a.anterior && <Button asChild variant="ghost" className="h-11"><Link to={`/app/consultoria/metodo/aula/${a.anterior}`}><ChevronLeft aria-hidden /> Anterior</Link></Button>}
                  {a.proxima && <Button asChild variant="ghost" className="h-11"><Link to={`/app/consultoria/metodo/aula/${a.proxima}`}>Próxima <ChevronRight aria-hidden /></Link></Button>}
                </nav>
              </div>
              <section className={cn(CARTAO, "p-5 sm:p-6")}>
                <h2 className="text-[1.0625rem] font-semibold">Em resumo</h2><p className="mt-1.5 max-w-[68ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{a.resumo}</p>
                {a.conteudo.ideias.length > 0 && <Topicos itens={a.conteudo.ideias} />}
              </section>
              {a.conteudo.faca.length > 0 && <section className={cn(CARTAO, "p-5 sm:p-6")}><h2 className="text-[1.0625rem] font-semibold">Faça com o cliente</h2><Topicos itens={a.conteudo.faca} /></section>}
            </div>
            <div className="space-y-6">
              <CampoTexto key={a.codigo} rotulo="Minha anotação" ajuda="Só você vê" valor={a.nota} max={4000} exemplo="O que levar desta aula para um cliente" aoSalvar={(nota) => estudar.mutate({ nota })} />
              {a.conteudo.materiais.length > 0 && <Secao titulo="Modelos para usar"><Materiais itens={a.conteudo.materiais} /></Secao>}
              <Dobras>
                {a.conteudo.quando_usar && <Dobra titulo="Quando usar">{a.conteudo.quando_usar}</Dobra>}
                {a.conteudo.perguntas.length > 0 && <Dobra titulo="Perguntas para o cliente"><Topicos itens={a.conteudo.perguntas} /></Dobra>}
                {a.conteudo.entregaveis.length > 0 && <Dobra titulo="O que deixar pronto"><Topicos itens={a.conteudo.entregaveis} /></Dobra>}
                {a.conteudo.erros.length > 0 && <Dobra titulo="Erros comuns"><Topicos itens={a.conteudo.erros} /></Dobra>}
                {a.conteudo.numeros.length > 0 && <Dobra titulo="Números ditos na aula"><p>São referências do instrutor. Não apresente ao cliente como estatística sem ter a fonte.</p><Topicos itens={a.conteudo.numeros.map((n) => n.regra)} /></Dobra>}
              </Dobras>
              {a.passos.length > 0 && <Secao titulo="Usada em"><ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">{a.passos.map((p) => <li key={p.n}><Link className="flex min-h-12 items-center px-4 py-2 text-[0.9375rem] font-medium hover:bg-muted/60" to={`/app/consultoria/metodo/${p.n}`}>{p.titulo}</Link></li>)}</ul></Secao>}
            </div>
          </div>
        )}
      </TelaDaCarteira>
    </div>
  );
}
