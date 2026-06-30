"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { isDirector } from "@/lib/permissions";

export type BrandFormState = { error?: string; success?: string } | undefined;

export type BrandAssetKind = "logo" | "banner" | "pdf";

const ASSET_RULES: Record<BrandAssetKind, { maxBytes: number; isValidType: (type: string) => boolean; errorLabel: string }> = {
  logo: { maxBytes: 5 * 1024 * 1024, isValidType: (t) => t.startsWith("image/"), errorLabel: "an image" },
  banner: { maxBytes: 5 * 1024 * 1024, isValidType: (t) => t.startsWith("image/"), errorLabel: "an image" },
  pdf: { maxBytes: 25 * 1024 * 1024, isValidType: (t) => t === "application/pdf", errorLabel: "a PDF" },
};

/** Upload a brand asset (logo, footer banner, or company profile PDF) to the
 *  public "email-assets" bucket — these are embedded in or linked from
 *  outbound emails, so they need to be publicly fetchable URLs. */
export async function uploadBrandAsset(formData: FormData): Promise<{ url: string } | { error: string }> {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) return { error: "Only directors can upload brand assets." };

  const kind = (formData.get("kind") ?? "").toString() as BrandAssetKind;
  const rule = ASSET_RULES[kind];
  if (!rule) return { error: "Unknown asset type." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "No file provided." };
  if (file.size > rule.maxBytes) return { error: `File must be ${Math.round(rule.maxBytes / (1024 * 1024))}MB or smaller.` };
  if (!rule.isValidType(file.type)) return { error: `Please upload ${rule.errorLabel} file.` };

  const admin = createAdminClient();
  const ext = file.name.split(".").pop() ?? (kind === "pdf" ? "pdf" : "png");
  const path = `brand/${kind}-${Date.now()}.${ext}`;
  const { data, error } = await admin.storage.from("email-assets").upload(path, file, { contentType: file.type, upsert: false });
  if (error || !data) return { error: "Upload failed: " + (error?.message ?? "") };

  const { data: { publicUrl } } = admin.storage.from("email-assets").getPublicUrl(data.path);
  return { url: publicUrl };
}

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
    footer_banner_url: (formData.get("footer_banner_url") ?? "").toString().trim() || null,
    footer_pdf_url: (formData.get("footer_pdf_url") ?? "").toString().trim() || null,
    footer_pdf_label: (formData.get("footer_pdf_label") ?? "Company Profile").toString().trim() || "Company Profile",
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
