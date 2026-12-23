import type { ComponentPropsWithoutRef } from "react";
import { DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// Conteúdo de um diálogo que, no celular, sobe da borda de baixo e fica ao alcance do polegar; no computador, abre no centro.
// Use no lugar de DialogContent, dentro de Dialog.
export function Folha({ className, ...resto }: ComponentPropsWithoutRef<typeof DialogContent>) {
  return (
    <DialogContent {...resto}
      className={cn(
        "max-h-[92dvh] overflow-y-auto overscroll-contain sm:max-w-md",
        "max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-[24px] max-sm:border-x-0 max-sm:border-b-0",
        "max-sm:pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] max-sm:duration-300 max-sm:ease-folha",
        "max-sm:data-[state=open]:slide-in-from-left-0 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=open]:zoom-in-100",
        "max-sm:data-[state=closed]:slide-out-to-left-0 max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=closed]:zoom-out-100",
        className,
      )} />
  );
}
