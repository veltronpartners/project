"use client";

import Link from "next/link";
import { moveCandidateStage } from "@/app/(portal)/recruitment/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Candidate } from "@/types";

const STAGES = [
  { n: 1, label: "Sourcing" },
  { n: 2, label: "Shortlisting" },
  { n: 3, label: "Interviewing/Assessment" },
  { n: 4, label: "Negotiation" },
  { n: 5, label: "Offer" },
  { n: 6, label: "Close" },
];

export function CandidateKanban({
  jobOpeningId,
  candidates,
  editable,
}: {
  jobOpeningId: string;
  candidates: Candidate[];
  editable: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 overflow-x-auto sm:grid-cols-2 lg:grid-cols-6">
      {STAGES.map((stage) => {
        const inStage = candidates.filter((c) => c.current_stage === stage.n && !c.outcome);
        return (
          <div key={stage.n} className="min-w-[180px] space-y-2 rounded-md border border-border bg-muted/20 p-2">
            <p className="px-1 text-xs font-semibold uppercase tracking-wide text-text-muted">
              {stage.label} ({inStage.length})
            </p>
            <div className="space-y-2">
              {inStage.map((c) => (
                <div key={c.id} className="space-y-2 rounded-md border border-border bg-card p-2 text-sm">
                  <Link href={`/recruitment/candidates/${c.id}`} className="font-medium hover:underline">
                    {c.full_name}
                  </Link>
                  {editable && (
                    <Select value={String(c.current_stage)} onValueChange={(v) => moveCandidateStage(c.id, jobOpeningId, Number(v))}>
                      <SelectTrigger className="h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STAGES.map((s) => (
                          <SelectItem key={s.n} value={String(s.n)}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
