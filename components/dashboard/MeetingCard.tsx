export function MeetingCard({
  title,
  date,
}: {
  title: string;
  date: string;
}) {
  return (
    <div className="rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-all duration-200 active:scale-[0.98] lg:rounded-xl lg:p-3 lg:hover:-translate-y-0.5 lg:hover:shadow-md lg:active:scale-100">
      <div className="text-sm font-semibold text-foreground lg:font-medium">{title}</div>
      <div className="mt-0.5 text-xs text-text-muted">
        {new Date(date).toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        })}
      </div>
    </div>
  );
}
