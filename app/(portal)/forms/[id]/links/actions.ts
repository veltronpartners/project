"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";
import { canEdit } from "@/lib/permissions";
import { generateLinkToken } from "@/lib/leads/link-flow";
import { getMailboxCredentials } from "@/app/(portal)/email/actions";
import { sendMail } from "@/lib/mail/smtp";

export type FormState = { error?: string; success?: string } | undefined;
export type SendEmailState = { error?: string; success?: boolean } | undefined;

const generateSchema = z.object({
  recipient_name: z.string().optional(),
  recipient_email: z.string().email().optional().or(z.literal("")),
  expires_in_days: z.coerce.number().int().min(1).max(90),
});

export async function generateFormLink(formId: string, _prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "intake")) return { error: "You don't have permission to generate form links." };

  const parsed = generateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const token = generateLinkToken();
  const expiresAt = new Date(Date.now() + parsed.data.expires_in_days * 24 * 60 * 60 * 1000);

  const supabase = await createClient();
  const { error } = await supabase.from("form_link_tokens").insert({
    form_id: formId,
    token,
    recipient_name: parsed.data.recipient_name || null,
    recipient_email: parsed.data.recipient_email || null,
    created_by: user.id,
    expires_at: expiresAt.toISOString(),
  });
  if (error) return { error: "Couldn't generate the link: " + error.message };

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "form_link_token",
    resourceName: parsed.data.recipient_email || parsed.data.recipient_name || "unnamed recipient",
  });

  revalidatePath(`/forms/${formId}/links`);
  return { success: token };
}

export async function revokeFormLink(linkId: string, formId: string) {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "intake")) return;

  const supabase = await createClient();
  await supabase.from("form_link_tokens").update({ status: "revoked" }).eq("id", linkId).eq("status", "active");

  await logAudit({ actorId: user.id, action: "updated", resourceType: "form_link_token", resourceId: linkId, newValue: { status: "revoked" } });
  revalidatePath(`/forms/${formId}/links`);
}

export async function sendFormLinkEmail(
  linkId: string,
  formId: string,
  fromMailbox: string,
  origin: string,
): Promise<SendEmailState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "intake")) return { error: "You don't have permission to send form links." };

  const supabase = await createClient();
  const [{ data: link }, { data: form }] = await Promise.all([
    supabase.from("form_link_tokens").select("*").eq("id", linkId).eq("form_id", formId).maybeSingle(),
    supabase.from("forms").select("title, description").eq("id", formId).maybeSingle(),
  ]);
  if (!link || !form) return { error: "Link not found." };
  if (!link.recipient_email) return { error: "This link has no recipient email on file." };
  if (link.status !== "active") return { error: "This link is no longer active." };

  const creds = await getMailboxCredentials(fromMailbox);
  if (!creds) return { error: "You don't have access to send from that mailbox." };

  const url = `${origin}/respond/${link.token}`;
  const greeting = link.recipient_name ? `Hi ${link.recipient_name},` : "Hi,";
  const html = `
    <div style="font-family: sans-serif; font-size: 14px; line-height: 1.6;">
      <p>${greeting}</p>
      <p>Thanks for your interest in partnering with Veltron Partners. Please take a few minutes to complete
      "${form.title}" so we can learn more about what you're looking for:</p>
      <p><a href="${url}" style="color:#9a7b2f;">${url}</a></p>
      <p>This link expires on ${new Date(link.expires_at).toLocaleDateString()}.</p>
      <p>Best,<br/>${user.full_name}<br/>Veltron Partners</p>
    </div>
  `;

  const result = await sendMail(creds, {
    to: link.recipient_email,
    subject: `Veltron Partners — ${form.title}`,
    html,
    fromName: user.full_name,
  });
  if (!result.ok) return { error: "Send failed: " + result.error };

  await supabase.from("form_link_tokens").update({ email_sent_at: new Date().toISOString() }).eq("id", linkId);

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "form_link_email",
    resourceId: linkId,
    resourceName: link.recipient_email,
  });

  revalidatePath(`/forms/${formId}/links`);
  return { success: true };
}
