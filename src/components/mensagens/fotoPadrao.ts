import { supabase } from "@/integrations/supabase/client";

// Foto padrão dos grupos do programa (04/12/2026, versão provisória até a Gestão aprovar o modelo a partir das fotos atuais).
// Desenhada no navegador, 640 x 640. O WhatsApp corta a foto do grupo em círculo: tudo que importa fica dentro dele.
// É uma peça da marca, igual nos dois temas do portal; por isso as cores são as da marca, não os tokens da tela.
const MARCA = { fundo: "#101012", fundo2: "#1c1c20", menta: "#00e193", branco: "#ffffff", cinza: "#adadb3" };
const FONTE = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const LADO = 640;

function carregar(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

export const iniciaisDe = (nome: string) =>
  nome.split(/\s+/).filter((p) => p.length > 2 || /^[A-Z0-9]/.test(p)).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || nome.slice(0, 2).toUpperCase();

function retangulo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Desenha a foto e devolve o PNG. `logoCaminho`: logo da empresa no balde público "logos" (sem logo, vão as iniciais)
export async function gerarFotoPadrao({ empresa, logoCaminho }: { empresa: string; logoCaminho?: string | null }): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = LADO;
  canvas.height = LADO;
  const ctx = canvas.getContext("2d")!;

  // Fundo escuro da marca com um brilho menta discreto no alto
  ctx.fillStyle = MARCA.fundo;
  ctx.fillRect(0, 0, LADO, LADO);
  const brilho = ctx.createRadialGradient(LADO / 2, 120, 20, LADO / 2, 120, 420);
  brilho.addColorStop(0, "rgba(0, 225, 147, 0.28)");
  brilho.addColorStop(1, "rgba(0, 225, 147, 0)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, LADO, LADO);

  // Cartão branco com o logo da empresa (ou as iniciais)
  const caixa = 280;
  const cx = (LADO - caixa) / 2;
  const cy = 118;
  const logo = logoCaminho ? await carregar(supabase.storage.from("logos").getPublicUrl(logoCaminho).data.publicUrl) : null;
  if (logo) {
    ctx.fillStyle = MARCA.branco;
    retangulo(ctx, cx, cy, caixa, caixa, 44);
    ctx.fill();
    const margem = 36;
    const escala = Math.min((caixa - margem * 2) / logo.width, (caixa - margem * 2) / logo.height);
    const w = logo.width * escala;
    const h = logo.height * escala;
    ctx.drawImage(logo, cx + (caixa - w) / 2, cy + (caixa - h) / 2, w, h);
  } else {
    ctx.fillStyle = MARCA.fundo2;
    retangulo(ctx, cx, cy, caixa, caixa, 44);
    ctx.fill();
    ctx.strokeStyle = "rgba(0, 225, 147, 0.5)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = MARCA.menta;
    ctx.font = `700 120px ${FONTE}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(iniciaisDe(empresa), LADO / 2, cy + caixa / 2 + 6);
  }

  // Assinatura do programa
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = MARCA.branco;
  ctx.font = `700 46px ${FONTE}`;
  ctx.fillText("Wise Partners", LADO / 2, 490);
  ctx.fillStyle = MARCA.menta;
  retangulo(ctx, LADO / 2 - 28, 514, 56, 6, 3);
  ctx.fill();

  return new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui gerar a imagem."))), "image/png"));
}
