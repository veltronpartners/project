export function EmptyState({ message }: { message: string }) {
  return (
    <p className="rounded-2xl bg-muted/40 px-5 py-8 text-center text-sm font-medium text-text-muted lg:rounded-md lg:border lg:border-dashed lg:border-border lg:px-4 lg:py-6 lg:font-normal">
      {message}
    </p>
  );
}
