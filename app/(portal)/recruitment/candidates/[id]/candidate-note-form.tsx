"use client";

import { useActionState } from "react";
import { addCandidateNote, type FormState } from "../../actions";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

export function CandidateNoteForm({
  candidateId,
  jobOpeningId,
  stage,
}: {
  candidateId: string;
  jobOpeningId: string;
  stage: number;
}) {
  const action = addCandidateNote.bind(null, candidateId, jobOpeningId, stage);
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);

  return (
    <form action={formAction} className="space-y-2">
      <Textarea name="note_text" rows={2} placeholder="Interview feedback or other notes…" />
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? "Adding…" : "Add note"}
      </Button>
    </form>
  );
}
