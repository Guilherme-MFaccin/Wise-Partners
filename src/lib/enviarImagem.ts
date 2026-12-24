import { supabase } from "@/integrations/supabase/client";

// Imagem que a empresa manda pelo portal (27/12/2026). Foto de celular passa de 5 MB: antes de subir, ela é reduzida no próprio navegador,
// para a página abrir rápido no telefone de quem visita. Vai para o balde público logos, na pasta da empresa.
const TIPOS = /^image\/(png|jpeg|webp|svg\+xml)$/;
const MAXIMO = 15 * 1024 * 1024;

async function reduzir(f: File, lado: number): Promise<{ corpo: Blob; ext: string }> {
  const original = { corpo: f as Blob, ext: f.type === "image/svg+xml" ? "svg" : f.type.split("/")[1].replace("jpeg", "jpg") };
  if (f.type === "image/svg+xml") return original;
  try {
    const img = await createImageBitmap(f);
    const escala = Math.min(1, lado / Math.max(img.width, img.height));
    const tela = document.createElement("canvas");
    tela.width = Math.round(img.width * escala);
    tela.height = Math.round(img.height * escala);
    tela.getContext("2d")!.drawImage(img, 0, 0, tela.width, tela.height);
    const b = await new Promise<Blob | null>((r) => tela.toBlob(r, "image/webp", 0.86));
    return b && b.type === "image/webp" && b.size < f.size ? { corpo: b, ext: "webp" } : original;
  } catch {
    return original;
  }
}

export async function enviarImagemEmpresa(parceiroId: string, f: File, nome: string, lado = 1600): Promise<string> {
  if (!TIPOS.test(f.type)) throw new Error("Use uma imagem PNG, JPG, WebP ou SVG.");
  if (f.size > MAXIMO) throw new Error("A imagem passa de 15 MB. Escolha uma menor.");
  const { corpo, ext } = await reduzir(f, lado);
  const caminho = `${parceiroId}/${nome}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("logos").upload(caminho, corpo, { contentType: corpo.type || f.type, upsert: true });
  if (error) throw error;
  return caminho;
}

// Vídeo ou PDF da página na Comunidade. Vídeo longo fica melhor no YouTube: aqui entra o arquivo curto, como o de um reel.
const ARQUIVOS: Record<string, { ext: string; mb: number }> = {
  "video/mp4": { ext: "mp4", mb: 50 }, "video/webm": { ext: "webm", mb: 50 }, "video/quicktime": { ext: "mov", mb: 50 }, "application/pdf": { ext: "pdf", mb: 20 },
};

export async function enviarArquivoEmpresa(parceiroId: string, f: File): Promise<string> {
  const tipo = ARQUIVOS[f.type];
  if (!tipo) throw new Error("Use um vídeo MP4, WebM ou MOV, ou um PDF.");
  if (f.size > tipo.mb * 1024 * 1024) throw new Error(tipo.ext === "pdf" ? "O PDF passa de 20 MB. Mande um menor ou cole o link." : "O vídeo passa de 50 MB. Suba no YouTube e cole o link.");
  const caminho = `${parceiroId}/pagina-arquivo-${Date.now()}.${tipo.ext}`;
  const { error } = await supabase.storage.from("logos").upload(caminho, f, { contentType: f.type, upsert: true });
  if (error) throw error;
  return caminho;
}
