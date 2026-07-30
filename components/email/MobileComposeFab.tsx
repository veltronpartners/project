"use client";

import { Pencil } from "lucide-react";

export function MobileComposeFab() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("veltron:open-compose"))}
      className={[
        "fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-veltron-gold shadow-lg",
        "transition-transform active:scale-95 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:hidden",
      ].join(" ")}
      aria-label="Compose"
    >
      <Pencil className="h-6 w-6 text-veltron-charcoal" />
    </button>
  );
}
