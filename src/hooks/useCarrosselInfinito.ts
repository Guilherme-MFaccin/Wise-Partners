import { useEffect, useRef, type RefObject } from "react";

// Carrossel infinito sobre a rolagem nativa (18/12/2026): o dedo arrasta como em qualquer lista, o mouse também, e o fim
// emenda no começo. A lista vem repetida em cópias iguais (a do meio é a original; as outras com aria-hidden), e quando
// a rolagem para, a posição volta ou avança exatamente uma cópia, sem nada mudar na tela.
// Com `segundosPorVolta`, a faixa anda sozinha (uma cópia inteira nesse tempo) e para enquanto alguém mexe, com o
// mouse por cima, com `pausado`, fora da tela, com a aba escondida e com "reduzir movimento".
// Quando a lista cabe inteira (sem rolagem, ou cópias escondidas no desktop), o gancho não faz nada.
export function useCarrosselInfinito<T extends HTMLElement>(
  ref: RefObject<T>,
  porCopia: number,
  { segundosPorVolta, pausado = false }: { segundosPorVolta?: number; pausado?: boolean } = {},
) {
  const pausadoRef = useRef(pausado);
  pausadoRef.current = pausado;

  useEffect(() => {
    const el = ref.current;
    if (!el || porCopia < 1) return;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)");
    let pos = 0;              // posição contínua da faixa automática (scrollLeft arredonda em alguns navegadores)
    let ultimoToque = 0;      // última rolagem feita por alguém, e não pela faixa
    let segurando = false;    // dedo ou botão do mouse pressionado
    let sobre = false;        // mouse por cima
    let visivel = true;
    let ocioso: number | undefined;
    let quadro: number | undefined;
    let antes = 0;

    const filhos = () => el.children as HTMLCollectionOf<HTMLElement>;
    // Largura de uma cópia: do primeiro item de uma cópia ao primeiro da seguinte (inclui os espaços)
    const largura = () => {
      const f = filhos();
      if (f.length < porCopia * 2 || f[0].offsetParent === null || el.scrollWidth <= el.clientWidth + 1) return 0;
      return f[porCopia].offsetLeft - f[0].offsetLeft;
    };
    // Faixa central onde a posição fica: uma cópia de largura, centrada no conteúdo, com folga para os dois lados
    const limites = (w: number) => {
      const copias = filhos().length / porCopia;
      const meio = (copias * w - el.clientWidth) / 2;
      return [meio - w / 2, meio + w / 2] as const;
    };
    const normalizar = () => {
      const w = largura();
      if (!w) return;
      const [ini, fim] = limites(w);
      let x = el.scrollLeft;
      while (x < ini) x += w;
      while (x >= fim) x -= w;
      if (Math.abs(x - el.scrollLeft) > 0.5) el.scrollLeft = x;
      pos = x;
    };
    const posicionar = () => {
      const w = largura();
      if (!w) return;
      el.scrollLeft = w * Math.floor(filhos().length / porCopia / 2);
      normalizar();
    };

    const aoRolar = () => {
      if (Math.abs(el.scrollLeft - pos) > 2) ultimoToque = performance.now();
      window.clearTimeout(ocioso);
      ocioso = window.setTimeout(() => { if (!segurando) normalizar(); }, 160);
    };

    // Arrastar com o mouse (o toque já rola sozinho). O ímã das paradas sai durante o arraste e volta no fim.
    let inicioX = 0, inicioRolagem = 0, arrastou = false, mouse = false;
    const aoPressionar = (e: PointerEvent) => {
      segurando = true;
      ultimoToque = performance.now();
      if (e.pointerType !== "mouse" || e.button !== 0 || !largura()) return;
      mouse = true; arrastou = false;
      inicioX = e.clientX; inicioRolagem = el.scrollLeft;
    };
    const aoMover = (e: PointerEvent) => {
      if (!mouse) return;
      const dx = e.clientX - inicioX;
      if (!arrastou && Math.abs(dx) > 5) {
        arrastou = true;
        el.style.scrollSnapType = "none";
        el.style.cursor = "grabbing";
        try { el.setPointerCapture(e.pointerId); } catch { /* segue sem captura */ }
      }
      if (arrastou) { el.scrollLeft = inicioRolagem - dx; ultimoToque = performance.now(); }
    };
    const aoSoltar = () => {
      segurando = false;
      ultimoToque = performance.now();
      if (!mouse) return;
      mouse = false;
      el.style.cursor = "";
      if (arrastou) {
        // O clique que vem depois de um arraste não abre o vídeo
        el.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
        window.setTimeout(() => { el.style.scrollSnapType = ""; normalizar(); }, 0);
      }
    };
    const aoRodar = () => { ultimoToque = performance.now(); };
    const aoEntrar = (e: PointerEvent) => { if (e.pointerType === "mouse") sobre = true; };
    const aoSair = (e: PointerEvent) => { if (e.pointerType === "mouse") sobre = false; };

    const passo = (agora: number) => {
      const dt = Math.min(agora - antes, 64) / 1000;
      antes = agora;
      const w = largura();
      const parado = !w || pausadoRef.current || reduzir.matches || !visivel || document.hidden || segurando || sobre
        || agora - ultimoToque < 1500;
      if (w && !parado) {
        pos += (w / segundosPorVolta!) * dt;
        const [, fim] = limites(w);
        if (pos >= fim) pos -= w;
        el.scrollLeft = pos;
      } else if (w && !segurando && agora - ultimoToque >= 1500) {
        pos = el.scrollLeft;
      }
      quadro = requestAnimationFrame(passo);
    };

    const vigia = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; });
    vigia.observe(el);
    const tamanho = new ResizeObserver(() => { if (!segurando) normalizar(); });
    tamanho.observe(el);

    posicionar();
    // As imagens podem mudar a largura depois do primeiro desenho
    const tardio = window.setTimeout(posicionar, 400);

    el.addEventListener("scroll", aoRolar, { passive: true });
    el.addEventListener("pointerdown", aoPressionar);
    el.addEventListener("pointermove", aoMover);
    el.addEventListener("pointerup", aoSoltar);
    el.addEventListener("pointercancel", aoSoltar);
    el.addEventListener("pointerenter", aoEntrar);
    el.addEventListener("pointerleave", aoSair);
    el.addEventListener("wheel", aoRodar, { passive: true });
    if (segundosPorVolta) { antes = performance.now(); quadro = requestAnimationFrame(passo); }

    return () => {
      window.clearTimeout(ocioso);
      window.clearTimeout(tardio);
      if (quadro) cancelAnimationFrame(quadro);
      vigia.disconnect();
      tamanho.disconnect();
      el.removeEventListener("scroll", aoRolar);
      el.removeEventListener("pointerdown", aoPressionar);
      el.removeEventListener("pointermove", aoMover);
      el.removeEventListener("pointerup", aoSoltar);
      el.removeEventListener("pointercancel", aoSoltar);
      el.removeEventListener("pointerenter", aoEntrar);
      el.removeEventListener("pointerleave", aoSair);
      el.removeEventListener("wheel", aoRodar);
    };
  }, [ref, porCopia, segundosPorVolta]);
}
