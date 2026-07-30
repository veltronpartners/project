import { VeltronMark } from "@/components/shared/VeltronLogo";
import { NotificationBell } from "@/components/shared/NotificationBell";
import { DarkModeToggle } from "@/components/shared/DarkModeToggle";
import { BackButton } from "@/components/layout/BackButton";

export function MobileHeader() {
  return (
    <header className="flex items-center justify-between border-b border-border bg-card/90 px-2 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 backdrop-blur-lg lg:hidden">
      <div className="flex items-center gap-1">
        <BackButton />
        <VeltronMark className="h-7 w-8" />
        <span className="font-display text-lg font-bold text-foreground">Veltron</span>
      </div>
      <div className="flex items-center gap-1">
        <DarkModeToggle />
        <NotificationBell />
      </div>
    </header>
  );
}
