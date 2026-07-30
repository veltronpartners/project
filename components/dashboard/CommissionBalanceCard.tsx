import Link from "next/link";
import { Percent } from "lucide-react";

export function CommissionBalanceCard({ balance, currency }: { balance: number; currency: string }) {
  return (
    <Link
      href="/commissions"
      className="group flex items-center justify-between gap-3 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-foreground/5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:ring-veltron-gold/30"
    >
      <div>
        <p className="text-xs font-medium text-text-muted">Commission balance</p>
        <p className="font-heading text-2xl font-bold tracking-tight">
          {currency} {balance.toLocaleString()}
        </p>
      </div>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-veltron-gold-muted text-veltron-charcoal transition-transform group-hover:scale-110">
        <Percent className="h-5 w-5" strokeWidth={2.25} />
      </span>
    </Link>
  );
}
