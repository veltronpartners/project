import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  approved: "bg-success/15 text-success",
  done: "bg-success/15 text-success",
  completed: "bg-success/15 text-success",
  in_progress: "bg-veltron-gold-muted text-veltron-charcoal",
  open: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  pending: "bg-muted text-text-muted",
  under_review: "bg-warning/15 text-warning",
  declined: "bg-danger/15 text-danger",
  overdue: "bg-danger/15 text-danger",
  superseded: "bg-muted text-text-muted",
};

export function TaskCard({
  title,
  dueDate,
  status,
}: {
  title: string;
  dueDate: string | null;
  status: string;
}) {
  const overdue = status === "overdue";
  const badgeClass = STATUS_STYLES[status] ?? "bg-muted text-text-muted";

  return (
    <div
      className={cn(
        "group flex items-center gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-all duration-200 active:scale-[0.98]",
        "lg:rounded-xl lg:p-3 lg:hover:-translate-y-0.5 lg:hover:shadow-md lg:active:scale-100",
      )}
    >
      <span
        className={cn(
          "h-2 w-2 shrink-0 rounded-full transition-transform lg:group-hover:scale-125",
          overdue ? "bg-danger" : "bg-veltron-gold",
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground lg:font-medium">{title}</p>
        <div className="mt-1 flex items-center gap-2">
          <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize", badgeClass)}>
            {status.replace("_", " ")}
          </span>
          <span className={cn("text-xs", overdue ? "font-semibold text-danger" : "text-text-muted")}>
            {dueDate ? new Date(dueDate).toLocaleDateString() : "No due date"}
          </span>
        </div>
      </div>
    </div>
  );
}
