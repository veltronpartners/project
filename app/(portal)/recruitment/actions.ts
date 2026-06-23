"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";
import { canEdit } from "@/lib/permissions";
import { createNotification } from "@/lib/notifications";

export type FormState = { error?: string } | undefined;

function emptyToNull(value: FormDataEntryValue | null) {
  const str = value?.toString() ?? "";
  return str.length > 0 ? str : null;
}

const jobOpeningSchema = z.object({
  title: z.string().min(1, "Title is required"),
  department: z.string().optional(),
  hiring_manager_id: z.string().optional(),
  headcount: z.coerce.number().int().min(1).default(1),
  description: z.string().optional(),
  target_close_date: z.string().optional(),
});

export async function createJobOpening(_prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "recruitment")) {
    return { error: "You don't have permission to create a role." };
  }

  const parsed = jobOpeningSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_openings")
    .insert({
      title: parsed.data.title,
      department: emptyToNull(formData.get("department")),
      hiring_manager_id: emptyToNull(formData.get("hiring_manager_id")) ?? user.id,
      headcount: parsed.data.headcount,
      description: emptyToNull(formData.get("description")),
      target_close_date: emptyToNull(formData.get("target_close_date")),
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !data) return { error: "Couldn't create the role: " + (error?.message ?? "") };

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "job_opening",
    resourceId: data.id,
    resourceName: parsed.data.title,
  });

  revalidatePath("/recruitment");
  redirect(`/recruitment/${data.id}`);
}

export async function updateJobOpeningStatus(id: string, status: string) {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "recruitment")) return;

  const supabase = await createClient();
  await supabase.from("job_openings").update({ status }).eq("id", id);

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "job_opening",
    resourceId: id,
    newValue: { status },
  });

  revalidatePath("/recruitment");
  revalidatePath(`/recruitment/${id}`);
}

const candidateSchema = z.object({
  full_name: z.string().min(1, "Name is required"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  source: z.string().optional(),
});

export async function addCandidate(jobOpeningId: string, _prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "recruitment")) {
    return { error: "You don't have permission to add a candidate." };
  }

  const parsed = candidateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("candidates").insert({
    job_opening_id: jobOpeningId,
    full_name: parsed.data.full_name,
    email: emptyToNull(formData.get("email")),
    phone: emptyToNull(formData.get("phone")),
    source: emptyToNull(formData.get("source")),
    created_by: user.id,
  });
  if (error) return { error: "Couldn't add the candidate: " + error.message };

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "candidate",
    resourceName: parsed.data.full_name,
  });

  revalidatePath(`/recruitment/${jobOpeningId}`);
  return undefined;
}

export async function moveCandidateStage(candidateId: string, jobOpeningId: string, stage: number) {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "recruitment")) return;

  const supabase = await createClient();
  await supabase.from("candidates").update({ current_stage: stage }).eq("id", candidateId);

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "candidate",
    resourceId: candidateId,
    newValue: { current_stage: stage },
  });

  revalidatePath(`/recruitment/${jobOpeningId}`);
  revalidatePath(`/recruitment/candidates/${candidateId}`);
}

export async function setCandidateOutcome(candidateId: string, jobOpeningId: string, outcome: "hired" | "rejected" | "withdrawn") {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "recruitment")) return;

  const supabase = await createClient();
  await supabase.from("candidates").update({ outcome, current_stage: 6 }).eq("id", candidateId);

  if (outcome === "hired") {
    const { data: jobOpening } = await supabase.from("job_openings").select("title, created_by").eq("id", jobOpeningId).maybeSingle();
    if (jobOpening?.created_by) {
      await createNotification({
        userId: jobOpening.created_by,
        type: "task_due",
        title: `Candidate hired for ${jobOpening.title}`,
        link: `/recruitment/${jobOpeningId}`,
      });
    }
  }

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "candidate",
    resourceId: candidateId,
    newValue: { outcome },
  });

  revalidatePath(`/recruitment/${jobOpeningId}`);
  revalidatePath(`/recruitment/candidates/${candidateId}`);
}

export async function addCandidateNote(candidateId: string, jobOpeningId: string, stage: number, _prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "recruitment")) return { error: "You don't have permission to add notes." };

  const noteText = (formData.get("note_text") ?? "").toString().trim();
  if (!noteText) return { error: "Note can't be empty." };

  const supabase = await createClient();
  const { error } = await supabase.from("candidate_notes").insert({
    candidate_id: candidateId,
    stage,
    author_id: user.id,
    note_text: noteText,
  });
  if (error) return { error: "Couldn't add the note: " + error.message };

  revalidatePath(`/recruitment/candidates/${candidateId}`);
  return undefined;
}
