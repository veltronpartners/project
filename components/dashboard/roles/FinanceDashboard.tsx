import Link from "next/link";
import { Wallet, Clock, Receipt, Users } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { CategoryBarChart } from "@/components/dashboard/charts/CategoryBarChart";
import { CommissionBalanceCard } from "@/components/dashboard/CommissionBalanceCard";
import { safe } from "@/lib/dashboard-helpers";
import { getAvailableBalance } from "@/app/(portal)/commissions/actions";
import type { createClient } from "@/lib/supabase/server";
import type { Expense, FinanceBudget } from "@/types";
import { cn } from "@/lib/utils";

const EXPENSE_THRESHOLD = 500;

export async function FinanceDashboard({
  userId,
  supabase,
}: {
  userId: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const [budgets, expenses, commissionBalance] = await Promise.all([
    safe<FinanceBudget[]>(supabase.from("finance_budgets").select("*").order("created_at", { ascending: false }), []),
    safe<Expense[]>(supabase.from("expenses").select("*").order("created_at", { ascending: false }), []),
    getAvailableBalance(supabase, userId),
  ]);

  const approvedBudgetTotal = budgets.filter((b) => b.approved).reduce((sum, b) => sum + (b.total_budget ?? 0), 0);
  const pendingBudgets = budgets.filter((b) => !b.approved).length;
  const pendingExpenses = expenses.filter((e) => e.status === "pending");
  const pendingExpenseTotal = pendingExpenses.reduce((sum, e) => sum + e.amount, 0);
  const needsTwoPerson = pendingExpenses.filter((e) => e.amount > EXPENSE_THRESHOLD).length;

  const currency = budgets[0]?.currency ?? expenses[0]?.currency ?? "NGN";
  const recentPending = pendingExpenses.slice(0, 8);

  const byCategory = new Map<string, number>();
  for (const e of pendingExpenses) {
    const key = e.category ?? "uncategorised";
    byCategory.set(key, (byCategory.get(key) ?? 0) + e.amount);
  }
  const categoryChartData = [...byCategory.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight lg:font-heading lg:text-2xl lg:font-semibold lg:tracking-normal">
        Financial Dashboard
      </h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard
          label="Approved budget"
          value={`${currency} ${approvedBudgetTotal.toLocaleString()}`}
          icon={Wallet}
          color="green"
        />
        <StatCard label="Budgets awaiting approval" value={pendingBudgets} icon={Clock} color="amber" />
        <StatCard label="Expenses awaiting approval" value={pendingExpenses.length} icon={Receipt} color="orange" />
        <StatCard label="Needs two-person approval" value={needsTwoPerson} icon={Users} color="red" />
      </div>

      <CommissionBalanceCard balance={commissionBalance} currency="NGN" />

      {categoryChartData.length > 0 && (
        <section>
          <h2 className="mb-3 font-heading text-lg font-medium">Pending expenses by category</h2>
          <div className="rounded-2xl bg-card p-3 shadow-sm ring-1 ring-foreground/5 lg:rounded-xl">
            <CategoryBarChart data={categoryChartData} valueLabel={`Amount (${currency})`} />
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">
          Pending expenses {pendingExpenses.length > 0 && `— ${currency} ${pendingExpenseTotal.toLocaleString()} total`}
        </h2>
        {recentPending.length === 0 ? (
          <EmptyState message="No expenses are waiting on approval." />
        ) : (
          <div className="space-y-2">
            {recentPending.map((e) => (
              <Link
                key={e.id}
                href={`/finance/expenses/${e.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-all duration-200 active:scale-[0.98] lg:rounded-xl lg:p-3 lg:hover:-translate-y-0.5 lg:hover:shadow-md lg:active:scale-100"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold lg:font-medium">{e.description}</p>
                  <p className="text-xs text-text-muted">
                    {e.category ?? "uncategorised"} · {e.date ? new Date(e.date).toLocaleDateString() : "—"}
                  </p>
                </div>
                <span className={cn("shrink-0 font-medium text-sm", e.amount > EXPENSE_THRESHOLD && "text-danger")}>
                  {e.currency} {e.amount.toLocaleString()}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {budgets.some((b) => !b.approved) && (
        <section>
          <h2 className="mb-3 font-heading text-lg font-medium">Budgets awaiting approval</h2>
          <div className="space-y-2">
            {budgets
              .filter((b) => !b.approved)
              .map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-shadow duration-200 lg:rounded-xl lg:p-3 lg:hover:shadow-md"
                >
                  <span className="text-sm font-semibold lg:font-medium">{b.name}</span>
                  <Badge variant="outline">
                    {b.currency} {b.total_budget?.toLocaleString() ?? "—"}
                  </Badge>
                </div>
              ))}
          </div>
        </section>
      )}
    </>
  );
}
