import Image from "next/image";
import { cn } from "@/lib/utils";

/** The approved mark, cropped out of public/veltron-logo.png (see
 * scripts/generate-pwa-icons.js) — square, transparent, safe on any background. */
export function VeltronMark({ className }: { className?: string }) {
  return (
    <div className={cn("relative aspect-square h-8 w-8", className)}>
      <Image src="/veltron-mark.png" alt="" fill priority className="object-contain" sizes="64px" />
    </div>
  );
}

export function VeltronLogo({ className }: { className?: string }) {
  return (
    <div className={cn("relative h-16 w-64", className)}>
      <Image
        src="/veltron-logo.png"
        alt="Veltron Partners"
        fill
        priority
        className="object-contain"
        sizes="256px"
      />
    </div>
  );
}
