import { cn } from "@/lib/utils";

export function AnnouncementBanner({
  title,
  body,
  priority,
}: {
  title: string;
  body: string;
  priority: "urgent" | "normal" | "info";
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border-l-4 px-4 py-3.5 shadow-sm lg:rounded-md lg:border lg:border-l lg:py-3 lg:shadow-none",
        {
          "border-danger bg-danger/10 lg:border-danger/30": priority === "urgent",
          "border-veltron-gold bg-accent lg:border-veltron-gold/30": priority === "normal",
          "border-border bg-muted/40": priority === "info",
        },
      )}
    >
      <div className="text-sm font-bold text-foreground lg:font-semibold">{title}</div>
      <p className="mt-0.5 text-sm text-text-muted">{body}</p>
    </div>
  );
}
