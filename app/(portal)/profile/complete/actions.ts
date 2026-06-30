"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffUser } from "@/lib/auth/dal";

export type CompleteProfileState = { error?: string } | undefined;

export async function completeProfile(
  _prevState: CompleteProfileState,
  formData: FormData,
): Promise<CompleteProfileState> {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();
  const admin = createAdminClient();

  const username = (formData.get("username") ?? "").toString().trim().toLowerCase();
  const phone = (formData.get("phone") ?? "").toString().trim();

  if (!username || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    return { error: "Username is required (letters, numbers, dots, hyphens, underscores only)." };
  }
  if (!phone) {
    return { error: "Phone number is required." };
  }

  // Check username uniqueness (allow keeping their own)
  const { data: existing } = await supabase
    .from("users")
    .select("id")
    .eq("username", username)
    .neq("id", user.id)
    .maybeSingle();
  if (existing) return { error: "That username is already taken — choose another." };

  // Avatar upload
  const avatarFile = formData.get("avatar");
  let avatarUrl: string | null = null;
  if (avatarFile instanceof File && avatarFile.size > 0) {
    if (avatarFile.size > 10 * 1024 * 1024) return { error: "Photo must be 10 MB or smaller." };
    const ext = avatarFile.name.split(".").pop() ?? "jpg";
    const avatarPath = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { data: avatarData, error: avatarErr } = await admin.storage
      .from("profiles")
      .upload(avatarPath, avatarFile, { contentType: avatarFile.type || "image/jpeg", upsert: true });
    if (avatarErr) return { error: "Photo upload failed: " + avatarErr.message };
    const { data: { publicUrl } } = admin.storage.from("profiles").getPublicUrl(avatarData.path);
    avatarUrl = publicUrl;
  }

  const updatePayload: Record<string, unknown> = {
    username,
    phone,
    profile_complete: true,
  };
  if (avatarUrl) updatePayload.avatar_url = avatarUrl;

  const { error: updateErr } = await supabase
    .from("users")
    .update(updatePayload)
    .eq("id", user.id);
  if (updateErr) return { error: "Couldn't save your profile: " + updateErr.message };

  revalidatePath("/dashboard");
  redirect("/dashboard");
}
