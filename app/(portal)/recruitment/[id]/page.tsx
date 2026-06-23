import { notFound } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { canEdit } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { CandidateKanban } from "@/components/recruitment/CandidateKanban";
import { AddCandidateForm } from "./add-candidate-form";
import { JobOpeningStatusSelect } from "./job-opening-status-select";
import type { Candidate, JobOpening } from "@/types";

export default async function JobOpeningPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: opening } = await supabase.from("job_openings").select("*").eq("id", id).maybeSingle();
  if (!opening) notFound();

  const { data: candidates } = await supabase
    .from("candidates")
    .select("*")
    .eq("job_opening_id", id)
    .order("created_at", { ascending: false });
  const rows = (candidates ?? []) as Candidate[];

  const editable = canEdit(user.role, "recruitment");
  const job = opening as JobOpening;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold">{job.title}</h1>
          <p className="text-sm text-text-muted">
            {job.ref_number} · {job.department ?? "No department"} · Headcount {job.headcount}
          </p>
        </div>
        <JobOpeningStatusSelect jobOpeningId={id} status={job.status} disabled={!editable} />
      </div>

      {job.description && <p className="max-w-2xl text-sm leading-6 text-text-muted">{job.description}</p>}

      {editable && <AddCandidateForm jobOpeningId={id} />}

      {rows.length === 0 ? (
        <EmptyState message="No candidates added yet." />
      ) : (
        <CandidateKanban jobOpeningId={id} candidates={rows} editable={editable} />
      )}
    </div>
  );
}
