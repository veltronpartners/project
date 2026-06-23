import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { canEdit } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { CandidateNoteForm } from "./candidate-note-form";
import { CandidateOutcomeActions } from "./candidate-outcome-actions";
import type { Candidate, CandidateNote, JobOpening } from "@/types";

const STAGE_LABELS = ["", "Sourcing", "Shortlisting", "Interviewing/Assessment", "Negotiation", "Offer", "Close"];

export default async function CandidatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: candidateRow } = await supabase.from("candidates").select("*").eq("id", id).maybeSingle();
  if (!candidateRow) notFound();
  const candidate = candidateRow as Candidate;

  const [{ data: opening }, { data: notes }, { data: authors }] = await Promise.all([
    supabase.from("job_openings").select("*").eq("id", candidate.job_opening_id).maybeSingle(),
    supabase.from("candidate_notes").select("*").eq("candidate_id", id).order("created_at", { ascending: false }),
    supabase.from("users").select("id, full_name"),
  ]);

  const noteRows = (notes ?? []) as CandidateNote[];
  const nameById = new Map((authors ?? []).map((a) => [a.id, a.full_name]));
  const editable = canEdit(user.role, "recruitment");

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-2 text-sm text-text-muted">
        <Link href="/recruitment" className="hover:underline">
          Recruitment
        </Link>
        <span>/</span>
        <Link href={`/recruitment/${candidate.job_opening_id}`} className="hover:underline">
          {(opening as JobOpening | null)?.title ?? "Role"}
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold">{candidate.full_name}</h1>
          <p className="text-sm text-text-muted">
            {candidate.ref_number} · {candidate.email ?? "No email"} · {candidate.phone ?? "No phone"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {candidate.outcome ? (
            <Badge variant="outline" className="capitalize">
              {candidate.outcome}
            </Badge>
          ) : (
            <Badge variant="outline">{STAGE_LABELS[candidate.current_stage]}</Badge>
          )}
        </div>
      </div>

      {editable && !candidate.outcome && (
        <CandidateOutcomeActions candidateId={candidate.id} jobOpeningId={candidate.job_opening_id} />
      )}

      <section className="space-y-3">
        <h3 className="font-heading text-sm font-semibold">Notes &amp; feedback</h3>
        {editable && (
          <CandidateNoteForm candidateId={candidate.id} jobOpeningId={candidate.job_opening_id} stage={candidate.current_stage} />
        )}
        {noteRows.length === 0 ? (
          <EmptyState message="No notes yet." />
        ) : (
          <div className="space-y-2">
            {noteRows.map((n) => (
              <div key={n.id} className="rounded-md border border-border p-3 text-sm">
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span>
                    {nameById.get(n.author_id ?? "") ?? "—"} · {STAGE_LABELS[n.stage]}
                  </span>
                  <span>{new Date(n.created_at).toLocaleDateString()}</span>
                </div>
                <p className="mt-1">{n.note_text}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
