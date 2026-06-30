"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { isDirector } from "@/lib/permissions";

export type BrandFormState = { error?: string; success?: string } | undefined;

export async function saveBrandSettings(
  _prevState: BrandFormState,
  formData: FormData,
): Promise<BrandFormState> {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) return { error: "Only directors can update brand settings." };

  const supabase = await createClient();

  const socialRaw = (formData.get("footer_social_links") ?? "").toString().trim();
  let footer_social_links: Array<{ label: string; url: string }> = [];
  if (socialRaw) {
    for (const line of socialRaw.split("\n")) {
      const parts = line.trim().split("|");
      if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
        footer_social_links.push({ label: parts[0].trim(), url: parts[1].trim() });
      }
    }
  }

  const payload = {
    logo_url: (formData.get("logo_url") ?? "").toString().trim() || null,
    primary_color: (formData.get("primary_color") ?? "#8B6914").toString().trim() || "#8B6914",
    footer_company_name: (formData.get("footer_company_name") ?? "").toString().trim() || null,
    footer_address: (formData.get("footer_address") ?? "").toString().trim() || null,
    footer_phone: (formData.get("footer_phone") ?? "").toString().trim() || null,
    footer_website: (formData.get("footer_website") ?? "").toString().trim() || null,
    footer_social_links,
    sms_signature: (formData.get("sms_signature") ?? "").toString().trim() || null,
    updated_by: user.id,
  };

  // Single-row table — always upsert on the one existing row
  const { data: existing } = await supabase.from("company_branding").select("id").maybeSingle();
  if (existing) {
    await supabase.from("company_branding").update(payload).eq("id", existing.id);
  } else {
    await supabase.from("company_branding").insert(payload);
  }

  revalidatePath("/settings/brand");
  return { success: "Brand settings saved." };
}

export type FeeFormState = { error?: string; success?: string } | undefined;

const feeSchema = z.object({
  fee_small: z.coerce.number().int().positive(),
  fee_medium: z.coerce.number().int().positive(),
  fee_large: z.coerce.number().int().positive(),
});

export async function saveOnboardingFees(
  _prevState: FeeFormState,
  formData: FormData,
): Promise<FeeFormState> {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) return { error: "Only directors can update fee settings." };

  const parsed = feeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the values." };

  const supabase = await createClient();
  const payload = {
    fee_small_kobo: parsed.data.fee_small * 100,
    fee_medium_kobo: parsed.data.fee_medium * 100,
    fee_large_kobo: parsed.data.fee_large * 100,
    updated_by: user.id,
  };

  const { data: existing } = await supabase.from("onboarding_fee_config").select("id").maybeSingle();
  if (existing) {
    await supabase.from("onboarding_fee_config").update(payload).eq("id", existing.id);
  } else {
    await supabase.from("onboarding_fee_config").insert(payload);
  }

  revalidatePath("/settings/brand");
  return { success: "Fee tiers saved." };
}
