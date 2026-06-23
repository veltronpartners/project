"use client";

import { setCandidateOutcome } from "../../actions";
import { Button } from "@/components/ui/button";

export function CandidateOutcomeActions({
  candidateId,
  jobOpeningId,
}: {
  candidateId: string;
  jobOpeningId: string;
}) {
  return (
    <div className="flex gap-2">
      <Button type="button" size="sm" onClick={() => setCandidateOutcome(candidateId, jobOpeningId, "hired")}>
        Mark Hired
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={() => setCandidateOutcome(candidateId, jobOpeningId, "rejected")}>
        Reject
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setCandidateOutcome(candidateId, jobOpeningId, "withdrawn")}>
        Withdrawn
      </Button>
    </div>
  );
}
