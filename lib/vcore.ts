// V-CORE™ diligence engine (Expansion Brief §4.2). All scoring math lives
// here and nowhere else — assessors enter only the seven domain scores;
// everything downstream (dimension scores, the Business Health Score™, the
// band, and the legal gate) is derived, never hand-entered.

export const DILIGENCE_DOMAINS = ["legal", "financial", "operations", "hr", "technology", "governance", "market"] as const;
export type DiligenceDomain = (typeof DILIGENCE_DOMAINS)[number];

export const DOMAIN_LABELS: Record<DiligenceDomain, string> = {
  legal: "Legal",
  financial: "Financial",
  operations: "Operations",
  hr: "HR",
  technology: "Technology",
  governance: "Governance",
  market: "Market",
};

const DIMENSIONS = [
  "vision_leadership",
  "commercial_performance",
  "operations",
  "risk_governance",
  "financial_health",
  "organizational_capability",
  "market_position",
  "execution_capacity",
] as const;
type Dimension = (typeof DIMENSIONS)[number];

export const DIMENSION_LABELS: Record<Dimension, string> = {
  vision_leadership: "Vision & Leadership",
  commercial_performance: "Commercial Performance",
  operations: "Operations",
  risk_governance: "Risk & Governance",
  financial_health: "Financial Health",
  organizational_capability: "Organizational Capability",
  market_position: "Market Position",
  execution_capacity: "Execution Capacity",
};

// Fixed weights from the brief (§4.2) — sum to 100%, never editable.
const DIMENSION_WEIGHTS: Record<Dimension, number> = {
  vision_leadership: 0.15,
  commercial_performance: 0.15,
  operations: 0.15,
  risk_governance: 0.15,
  financial_health: 0.15,
  organizational_capability: 0.1,
  market_position: 0.1,
  execution_capacity: 0.05,
};

/**
 * The brief defines seven diligence domains and eight V-CORE dimensions but
 * doesn't specify how one maps to the other. This is that mapping — each
 * dimension draws from the domain(s) that most directly evidence it, several
 * domains feeding more than one dimension. It's a plain data table, not a
 * schema commitment, so it can be revised without a migration.
 */
const DIMENSION_INPUTS: Record<Dimension, Partial<Record<DiligenceDomain, number>>> = {
  vision_leadership: { governance: 1 },
  commercial_performance: { market: 0.5, financial: 0.5 },
  operations: { operations: 1 },
  risk_governance: { legal: 0.5, governance: 0.5 },
  financial_health: { financial: 1 },
  organizational_capability: { hr: 1 },
  market_position: { market: 1 },
  execution_capacity: { technology: 0.5, operations: 0.5 },
};

export type DomainScores = Partial<Record<DiligenceDomain, number | null>>;

function toHundred(score1to5: number): number {
  return ((score1to5 - 1) / 4) * 100;
}

export function isDiligenceComplete(domainScores: DomainScores): boolean {
  return DILIGENCE_DOMAINS.every((d) => typeof domainScores[d] === "number");
}

/** Computes each of the eight dimension scores (0-100) from domain scores. Any dimension whose inputs aren't all scored yet returns null. */
export function computeDimensionScores(domainScores: DomainScores): Record<Dimension, number | null> {
  const result = {} as Record<Dimension, number | null>;
  for (const dim of DIMENSIONS) {
    const inputs = DIMENSION_INPUTS[dim];
    const domains = Object.keys(inputs) as DiligenceDomain[];
    if (!domains.every((d) => typeof domainScores[d] === "number")) {
      result[dim] = null;
      continue;
    }
    result[dim] = domains.reduce((sum, d) => sum + toHundred(domainScores[d] as number) * (inputs[d] ?? 0), 0);
  }
  return result;
}

/** The Business Health Score™ (0-100) — null until every domain is scored. */
export function computeHealthScore(domainScores: DomainScores): number | null {
  if (!isDiligenceComplete(domainScores)) return null;
  const dimensionScores = computeDimensionScores(domainScores);
  const total = DIMENSIONS.reduce((sum, dim) => sum + (dimensionScores[dim] ?? 0) * DIMENSION_WEIGHTS[dim], 0);
  return Math.round(total * 100) / 100;
}

export function healthScoreBand(healthScore: number): "Institutional" | "Advanced" | "Established" | "Developing" {
  if (healthScore >= 90) return "Institutional";
  if (healthScore >= 75) return "Advanced";
  if (healthScore >= 60) return "Established";
  return "Developing";
}

/** Legal is a gate, not a score (brief §4.2): a legal red flag blocks Accept
 * and Accept with Conditions regardless of the Health Score. */
export function legalGateBlocked(domains: { domain: DiligenceDomain; red_flag: boolean }[]): boolean {
  return domains.some((d) => d.domain === "legal" && d.red_flag);
}

export const DILIGENCE_RATINGS = ["accept", "accept_with_conditions", "defer", "decline"] as const;
export type DiligenceRating = (typeof DILIGENCE_RATINGS)[number];

export const DILIGENCE_RATING_LABELS: Record<DiligenceRating, string> = {
  accept: "Accept",
  accept_with_conditions: "Accept with Conditions",
  defer: "Defer",
  decline: "Decline",
};

/** Ratings a caller may legally submit given the current gate state. */
export function allowedDiligenceRatings(legalRedFlag: boolean): DiligenceRating[] {
  if (legalRedFlag) return ["defer", "decline"];
  return [...DILIGENCE_RATINGS];
}
