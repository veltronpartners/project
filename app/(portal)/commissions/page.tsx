import { redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { hasAccess } from "@/lib/permissions";
import { FOUNDING_STAFF_ROLES, FOUNDING_ROLE_LABELS } from "@/lib/commissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  getAvailableBalance,
  approveCommissionSplit,
  rejectCommissionSplit,
  financeApproveWithdrawal,
  financeRejectWithdrawal,
  directorApproveWithdrawal,
  directorRejectWithdrawal,
} from "./actions";
import { CommissionSplitForm } from "./CommissionSplitForm";
import { WithdrawalRequestForm } from "./WithdrawalRequestForm";
import { ApproveRejectButtons } from "./ApproveRejectButtons";
import type { CommissionSplit, CommissionSplitShare, CommissionWithdrawal, Role } from "@/types";

const SPLIT_STATUS_STYLES: Record<string, string> = {
  pending_approval: "bg-warning/15 text-warning",
  approved: "bg-success/15 text-success",
  rejected: "bg-danger/15 text-danger",
};

const WITHDRAWAL_STATUS_STYLES: Record<string, string> = {
  pending_finance: "bg-warning/15 text-warning",
  pending_director: "bg-veltron-gold-muted text-veltron-charcoal",
  approved: "bg-success/15 text-success",
  rejected: "bg-danger/15 text-danger",
};

export default async function CommissionsPage() {
  const user = await getCurrentStaffUser();
  if (!hasAccess(user.role, "commissions")) redirect("/dashboard");

  const supabase = await createClient();
  const canCreateSplit = user.role === "director" || user.role === "finance_officer";
  const isDirector = user.role === "director";
  const isFinance = user.role === "finance_officer";

  const [{ data: splitsRaw }, { data: withdrawalsRaw }, { data: foundingStaffRaw }, balance] = await Promise.all([
    supabase.from("commission_splits").select("*").order("created_at", { ascending: false }),
    supabase.from("commission_withdrawals").select("*").order("created_at", { ascending: false }),
    supabase.from("users").select("id, full_name, role").in("role", FOUNDING_STAFF_ROLES).order("full_name"),
    getAvailableBalance(supabase, user.id),
  ]);

  const splits = (splitsRaw ?? []) as CommissionSplit[];
  const withdrawals = (withdrawalsRaw ?? []) as CommissionWithdrawal[];
  const foundingStaff = (foundingStaffRaw ?? []) as { id: string; full_name: string; role: Role }[];
  const currency = splits[0]?.currency ?? "NGN";

  const pendingSplits = splits.filter((s) => s.status === "pending_approval");
  const pendingFinanceWithdrawals = withdrawals.filter((w) => w.status === "pending_finance");
  const pendingDirectorWithdrawals = withdrawals.filter((w) => w.status === "pending_director");
  const myWithdrawals = withdrawals.filter((w) => w.user_id === user.id);

  const namesById = new Map(foundingStaff.map((p) => [p.id, p.full_name]));

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Commission Splits</h1>
      <p className="text-sm text-text-muted">
        Deal commissions shared among founding staff — Director, CPO, Risk & Compliance, Finance, and the General
        Secretary (Executive Office).
      </p>

      <div className="rounded-2xl border border-veltron-gold/30 bg-accent/20 p-4">
        <p className="text-xs font-medium text-text-muted">Your available balance</p>
        <p className="font-heading text-3xl font-bold">
          {currency} {balance.toLocaleString()}
        </p>
        <div className="mt-3">
          <WithdrawalRequestForm balance={balance} currency={currency} />
        </div>
      </div>

      {isDirector && (pendingSplits.length > 0 || pendingDirectorWithdrawals.length > 0) && (
        <section className="space-y-3">
          <h2 className="font-heading text-lg font-medium">Pending your approval</h2>
          {pendingSplits.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{s.title}</p>
                <p className="text-xs text-text-muted">
                  {s.currency} {s.total_amount.toLocaleString()} — submitted by {namesById.get(s.created_by) ?? "Finance"}
                </p>
              </div>
              <ApproveRejectButtons
                onApprove={() => approveCommissionSplit(s.id)}
                onReject={(reason) => rejectCommissionSplit(s.id, reason)}
              />
            </div>
          ))}
          {pendingDirectorWithdrawals.map((w) => (
            <div key={w.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {namesById.get(w.user_id) ?? "Staff"} — withdrawal request
                </p>
                <p className="text-xs text-text-muted">
                  {currency} {w.amount.toLocaleString()} — finance-reviewed, awaiting your final approval
                </p>
              </div>
              <ApproveRejectButtons
                approveLabel="Approve & debit"
                onApprove={() => directorApproveWithdrawal(w.id)}
                onReject={(reason) => directorRejectWithdrawal(w.id, reason)}
              />
            </div>
          ))}
        </section>
      )}

      {isFinance && pendingFinanceWithdrawals.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-heading text-lg font-medium">Pending your review</h2>
          {pendingFinanceWithdrawals.map((w) => (
            <div key={w.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {namesById.get(w.user_id) ?? "Staff"} — withdrawal request
                </p>
                <p className="text-xs text-text-muted">{currency} {w.amount.toLocaleString()}</p>
              </div>
              <ApproveRejectButtons
                approveLabel="Send to Director"
                onApprove={() => financeApproveWithdrawal(w.id)}
                onReject={(reason) => financeRejectWithdrawal(w.id, reason)}
              />
            </div>
          ))}
        </section>
      )}

      {canCreateSplit && (
        <CommissionSplitForm
          isDirector={isDirector}
          people={foundingStaff.map((p) => ({
            id: p.id,
            full_name: p.full_name,
            roleLabel: FOUNDING_ROLE_LABELS[p.role] ?? p.role,
          }))}
        />
      )}

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">Commission splits</h2>
        {splits.length === 0 ? (
          <EmptyState message="No commission splits recorded yet." />
        ) : (
          <div className="space-y-2">
            {splits.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{s.title}</p>
                  <p className="text-xs text-text-muted">{new Date(s.created_at).toLocaleDateString()}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm">{s.currency} {s.total_amount.toLocaleString()}</span>
                  <Badge className={cn("border-0 capitalize", SPLIT_STATUS_STYLES[s.status])}>
                    {s.status.replace("_", " ")}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">
          {isDirector || isFinance ? "Withdrawal requests" : "My withdrawal requests"}
        </h2>
        {(isDirector || isFinance ? withdrawals : myWithdrawals).length === 0 ? (
          <EmptyState message="No withdrawal requests yet." />
        ) : (
          <div className="space-y-2">
            {(isDirector || isFinance ? withdrawals : myWithdrawals).map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {(isDirector || isFinance) ? namesById.get(w.user_id) ?? "Staff" : "You"}
                  </p>
                  <p className="text-xs text-text-muted">{new Date(w.created_at).toLocaleDateString()}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm">{currency} {w.amount.toLocaleString()}</span>
                  <Badge className={cn("border-0 capitalize", WITHDRAWAL_STATUS_STYLES[w.status])}>
                    {w.status.replace("_", " ")}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
