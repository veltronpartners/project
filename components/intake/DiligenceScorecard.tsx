import { DiligenceDomainRow } from "@/components/intake/DiligenceDomainRow";
import { DiligenceRatingForm } from "@/components/intake/DiligenceRatingForm";
import {
  DILIGENCE_DOMAINS,
  DIMENSION_LABELS,
  allowedDiligenceRatings,
  computeDimensionScores,
  computeHealthScore,
  healthScoreBand,
  isDiligenceComplete,
  legalGateBlocked,
  type DomainScores,
} from "@/lib/vcore";
import type { EngagementDiligenceDomain } from "@/types";

export function DiligenceScorecard({
  engagementId,
  domains,
  diligenceRating,
  readOnly,
}: {
  engagementId: string;
  domains: EngagementDiligenceDomain[];
  diligenceRating: string | null;
  readOnly: boolean;
}) {
  const byDomain = new Map(domains.map((d) => [d.domain, d]));
  const domainScores: DomainScores = Object.fromEntries(DILIGENCE_DOMAINS.map((d) => [d, byDomain.get(d)?.score ?? null]));

  const complete = isDiligenceComplete(domainScores);
  const healthScore = computeHealthScore(domainScores);
  const dimensionScores = computeDimensionScores(domainScores);
  const legalBlocked = legalGateBlocked(domains.map((d) => ({ domain: d.domain, red_flag: d.red_flag })));

  return (
    <section className="space-y-4">
      <h3 className="font-heading text-sm font-semibold">V-CORE™ diligence scorecard</h3>

      <div className="space-y-2">
        {DILIGENCE_DOMAINS.map((domain) => {
          const row = byDomain.get(domain);
          return (
            <DiligenceDomainRow
              key={domain}
              engagementId={engagementId}
              domain={domain}
              score={row?.score ?? null}
              redFlag={row?.red_flag ?? false}
              findings={row?.findings ?? null}
              readOnly={readOnly}
            />
          );
        })}
      </div>

      {legalBlocked && (
        <p className="rounded-md border border-danger/40 bg-danger/5 px-3 py-2 text-sm text-danger">
          Legal red flag on file — this engagement can only be Deferred or Declined, regardless of score.
        </p>
      )}

      <div className="rounded-md border border-border p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Business Health Score™</span>
          <span className="font-heading text-2xl font-semibold">
            {healthScore !== null ? `${healthScore} — ${healthScoreBand(healthScore)}` : "—"}
          </span>
        </div>
        {complete && (
          <a
            href={`/api/intake/${engagementId}/diligence-pdf`}
            className="mt-3 inline-block text-xs font-medium text-veltron-gold hover:underline"
          >
            Download diligence summary (PDF) →
          </a>
        )}
        {!complete && (
          <p className="mt-1 text-xs text-text-muted">
            {domains.filter((d) => d.score !== null).length} of {DILIGENCE_DOMAINS.length} domains scored — the Health
            Score computes automatically once all seven are in.
          </p>
        )}
        {complete && (
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-text-muted sm:grid-cols-4">
            {Object.entries(DIMENSION_LABELS).map(([key, label]) => (
              <div key={key} className="flex justify-between gap-2">
                <dt>{label}</dt>
                <dd className="font-medium text-foreground">
                  {Math.round((dimensionScores[key as keyof typeof dimensionScores] ?? 0) * 10) / 10}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {complete && !readOnly && (
        <DiligenceRatingForm
          engagementId={engagementId}
          allowedRatings={allowedDiligenceRatings(legalBlocked)}
          currentRating={diligenceRating}
        />
      )}
      {complete && readOnly && diligenceRating && (
        <p className="text-sm text-text-muted">Diligence rating: <span className="font-medium text-foreground">{diligenceRating.replace(/_/g, " ")}</span></p>
      )}
    </section>
  );
}
