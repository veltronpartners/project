"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";
import { canEdit } from "@/lib/permissions";
import { sendSms, sendEmail, sendWhatsapp } from "@/lib/pathwave";
import { getCompanyBranding } from "@/lib/branding";
import { buildBrandedEmailHtml, appendSmsSignature } from "@/lib/email/template";

export type FormState = { error?: string } | undefined;

function emptyToNull(value: FormDataEntryValue | null) {
  const str = value?.toString() ?? "";
  return str.length > 0 ? str : null;
}

const contactSchema = z.object({
  full_name: z.string().min(1, "Name is required"),
  organisation: z.string().optional(),
  role_title: z.string().optional(),
  contact_type: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  linkedin_url: z.string().optional(),
  website: z.string().optional(),
  notes: z.string().optional(),
});

export async function createContact(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "contacts")) {
    return { error: "You don't have permission to add a contact." };
  }

  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .insert({
      full_name: parsed.data.full_name,
      organisation: emptyToNull(formData.get("organisation")),
      role_title: emptyToNull(formData.get("role_title")),
      contact_type: emptyToNull(formData.get("contact_type")),
      email: emptyToNull(formData.get("email")),
      phone: emptyToNull(formData.get("phone")),
      linkedin_url: emptyToNull(formData.get("linkedin_url")),
      website: emptyToNull(formData.get("website")),
      portfolio_id: emptyToNull(formData.get("portfolio_id")),
      notes: emptyToNull(formData.get("notes")),
      added_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: "Couldn't add the contact. " + (error?.message ?? "") };
  }

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "contact",
    resourceId: data.id,
    resourceName: parsed.data.full_name,
    newValue: parsed.data,
  });

  revalidatePath("/contacts");
  redirect(`/contacts/${data.id}`);
}

export async function updateContact(
  id: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "contacts")) {
    return { error: "You don't have permission to edit this contact." };
  }

  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };
  }

  const supabase = await createClient();
  const update = {
    full_name: parsed.data.full_name,
    organisation: emptyToNull(formData.get("organisation")),
    role_title: emptyToNull(formData.get("role_title")),
    contact_type: emptyToNull(formData.get("contact_type")),
    email: emptyToNull(formData.get("email")),
    phone: emptyToNull(formData.get("phone")),
    linkedin_url: emptyToNull(formData.get("linkedin_url")),
    website: emptyToNull(formData.get("website")),
    notes: emptyToNull(formData.get("notes")),
    last_contact: new Date().toISOString().slice(0, 10),
  };

  const { error } = await supabase.from("contacts").update(update).eq("id", id);
  if (error) return { error: error.message };

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "contact",
    resourceId: id,
    resourceName: parsed.data.full_name,
    newValue: update,
  });

  revalidatePath(`/contacts/${id}`);
  return undefined;
}

export async function archiveContact(id: string) {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "contacts")) return;

  const supabase = await createClient();
  await supabase.from("contacts").update({ status: "archived" }).eq("id", id);

  await logAudit({
    actorId: user.id,
    action: "archived",
    resourceType: "contact",
    resourceId: id,
  });

  revalidatePath("/contacts");
  revalidatePath(`/contacts/${id}`);
}

export type CampaignState = { error?: string; sent?: number; failed?: number } | undefined;

const CAMPAIGN_ROLES = ["director", "secretary"];

export async function sendCampaign(
  _prevState: CampaignState,
  formData: FormData,
): Promise<CampaignState> {
  const user = await getCurrentStaffUser();
  if (!CAMPAIGN_ROLES.includes(user.role)) {
    return { error: "Only Directors and the Secretary can send campaigns." };
  }

  const channel = (formData.get("channel") ?? "").toString() as "sms" | "email" | "whatsapp";
  const subject = (formData.get("subject") ?? "").toString().trim();
  const message = (formData.get("message") ?? "").toString().trim();
  const contactIds = formData.getAll("contact_ids").map(String);

  const messageHasContent =
    channel === "email"
      ? message.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim().length > 0 || /<img\b/i.test(message)
      : message.length > 0;

  if (!["sms", "email", "whatsapp"].includes(channel)) return { error: "Choose a channel." };
  if (!messageHasContent) return { error: "Message is required." };
  if (channel === "email" && !subject) return { error: "Subject is required for email." };
  if (contactIds.length === 0) return { error: "No contacts selected." };

  const supabase = await createClient();
  const { data: contacts } = await supabase.from("contacts").select("id, email, phone").in("id", contactIds);

  // Load branding once and apply to all emails/SMS in this campaign
  // `message` is rich-text HTML from the campaign editor when channel is email.
  const branding = await getCompanyBranding();
  const brandedHtml = channel === "email" ? buildBrandedEmailHtml(branding, { body: message, isHtml: true }) : null;

  let sent = 0;
  let failed = 0;
  for (const contact of contacts ?? []) {
    const destination = channel === "email" ? contact.email : contact.phone;
    if (!destination) {
      failed++;
      await supabase.from("contact_campaign_sends").insert({
        contact_id: contact.id,
        channel,
        subject: channel === "email" ? subject : null,
        message,
        status: "failed",
        error: `No ${channel === "email" ? "email" : "phone"} on file`,
        sent_by: user.id,
      });
      continue;
    }

    const outboundMessage =
      channel === "email"
        ? message
        : appendSmsSignature(message, branding.sms_signature);

    const result =
      channel === "email"
        ? await sendEmail(destination, subject, brandedHtml ?? message)
        : channel === "whatsapp"
          ? await sendWhatsapp(destination, outboundMessage)
          : await sendSms(destination, outboundMessage);

    if (result.ok) sent++;
    else failed++;

    await supabase.from("contact_campaign_sends").insert({
      contact_id: contact.id,
      channel,
      subject: channel === "email" ? subject : null,
      message,
      status: result.ok ? "sent" : "failed",
      error: result.ok ? null : result.error,
      sent_by: user.id,
    });
  }

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "contact_campaign",
    resourceName: `${channel} campaign to ${contactIds.length} contact(s)`,
    newValue: { channel, sent, failed },
  });

  revalidatePath("/contacts");
  return { sent, failed };
}
