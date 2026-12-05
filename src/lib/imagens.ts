import { supabase } from "@/integrations/supabase/client";

// Endereço da logo ou do banner de uma empresa (05/12/2026).
// Caminho com "/" na frente é arquivo do próprio site (public/comunidade/<empresa>/), colhido do site da empresa pela Wise.
// Os outros caminhos ficam no balde público "logos", na pasta da empresa (o que a empresa sobe pelo portal).
export function urlImagemEmpresa(caminho: string | null | undefined): string | null {
  if (!caminho) return null;
  if (caminho.startsWith("/")) return caminho;
  return supabase.storage.from("logos").getPublicUrl(caminho).data.publicUrl;
}
