import { getCurrentStaffUser } from "@/lib/auth/dal";
import { ProfileCompleteForm } from "./profile-complete-form";

export default async function ProfileCompletePage() {
  const user = await getCurrentStaffUser();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-lg space-y-6">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal dark:text-white">
            Complete your profile
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            Before you continue, please set up a few required details for your staff account.
            This only takes a minute and won&apos;t be asked again.
          </p>
        </div>

        <div className="rounded-md border border-veltron-gold/30 bg-veltron-gold-muted/40 px-4 py-3 text-sm">
          Logged in as <span className="font-semibold">{user.full_name}</span>
          {(user as { staff_id?: string }).staff_id && (
            <> · Staff ID: <span className="font-semibold">{(user as { staff_id?: string }).staff_id}</span></>
          )}
        </div>

        <ProfileCompleteForm currentPhone={(user as { phone?: string }).phone ?? ""} />
      </div>
    </div>
  );
}
