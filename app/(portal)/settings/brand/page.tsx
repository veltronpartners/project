import { redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { isDirector } from "@/lib/permissions";
import { getCompanyBranding } from "@/lib/branding";
import { createClient } from "@/lib/supabase/server";
import { BrandForm } from "./brand-form";
import { FeeForm } from "./fee-form";

export default async function BrandSettingsPage() {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) redirect("/settings");

  const supabase = await createClient();
  const [branding, { data: feeConfig }] = await Promise.all([
    getCompanyBranding(),
    supabase.from("onboarding_fee_config").select("fee_small_kobo, fee_medium_kobo, fee_large_kobo").maybeSingle(),
  ]);

  return (
    <div className="max-w-2xl space-y-10">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Brand & Fees</h1>
        <p className="mt-1 text-sm text-text-muted">
          Company branding for outbound emails, and onboarding fee tiers by company size.
        </p>
      </div>

      {branding.logo_url && (
        <div className="rounded-md border border-border bg-muted/40 p-4 text-center">
          <p className="mb-2 text-xs text-text-muted">Current logo preview</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={branding.logo_url} alt="Company logo" className="mx-auto max-h-16 object-contain" />
        </div>
      )}

      <BrandForm branding={branding} />

      <div className="border-t border-border pt-8">
        <h2 className="font-heading text-lg font-semibold">Onboarding fee tiers</h2>
        <p className="mt-1 text-sm text-text-muted">
          Set the fee amounts (in Naira) for small, medium, and large companies. Applied when a form link is
          generated with &quot;Require fee&quot; enabled and a company size selected.
        </p>
        <div className="mt-4">
          <FeeForm feeConfig={feeConfig} />
        </div>
      </div>
    </div>
  );
}
