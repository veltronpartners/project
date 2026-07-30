import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import {
  DILIGENCE_DOMAINS,
  DOMAIN_LABELS,
  DIMENSION_LABELS,
  DILIGENCE_RATING_LABELS,
  computeDimensionScores,
  computeHealthScore,
  healthScoreBand,
  legalGateBlocked,
} from "@/lib/vcore";
import type { Engagement, EngagementDiligenceDomain } from "@/types";

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, fontFamily: "Helvetica", color: "#1a1a1a" },
  header: { marginBottom: 16, borderBottom: "2pt solid #C9A227", paddingBottom: 10 },
  brand: { fontSize: 9, color: "#8a7a4a", marginBottom: 2, letterSpacing: 1 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  subtitle: { fontSize: 10, color: "#666", marginTop: 2 },
  scoreBox: {
    marginTop: 14,
    marginBottom: 14,
    padding: 12,
    backgroundColor: "#FBF6E9",
    borderRadius: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  scoreLabel: { fontSize: 11, fontFamily: "Helvetica-Bold" },
  scoreValue: { fontSize: 20, fontFamily: "Helvetica-Bold" },
  sectionTitle: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 16, marginBottom: 8 },
  tableRow: { flexDirection: "row", borderBottom: "0.5pt solid #ddd", paddingVertical: 5 },
  tableHeaderRow: { flexDirection: "row", borderBottom: "1pt solid #333", paddingVertical: 5 },
  th: { fontFamily: "Helvetica-Bold" },
  colDomain: { width: "16%" },
  colScore: { width: "10%", textAlign: "center" },
  colFlag: { width: "12%", textAlign: "center" },
  colAssessor: { width: "20%" },
  colFindings: { width: "42%" },
  redFlag: { color: "#B91C1C", fontFamily: "Helvetica-Bold" },
  dimGrid: { flexDirection: "row", flexWrap: "wrap" },
  dimItem: { width: "50%", flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, paddingRight: 8 },
  dimValue: { fontFamily: "Helvetica-Bold" },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    fontSize: 8,
    color: "#999",
    textAlign: "center",
    borderTop: "0.5pt solid #ddd",
    paddingTop: 6,
  },
});

export function DiligenceReportDocument({
  engagement,
  domains,
  assessorNames,
}: {
  engagement: Engagement;
  domains: EngagementDiligenceDomain[];
  assessorNames: Map<string, string>;
}) {
  const byDomain = new Map(domains.map((d) => [d.domain, d]));
  const domainScores = Object.fromEntries(DILIGENCE_DOMAINS.map((d) => [d, byDomain.get(d)?.score ?? null]));
  const dimensionScores = computeDimensionScores(domainScores);
  const healthScore = computeHealthScore(domainScores);
  const legalBlocked = legalGateBlocked(domains.map((d) => ({ domain: d.domain, red_flag: d.red_flag })));

  return (
    <Document title={`${engagement.company_name} — Diligence Summary`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.brand}>VELTRON PARTNERS</Text>
          <Text style={styles.title}>V-CORE Diligence Summary Sheet</Text>
          <Text style={styles.subtitle}>
            {engagement.company_name} · {engagement.ref_number} · Generated {new Date().toLocaleDateString()}
          </Text>
        </View>

        <View style={styles.scoreBox}>
          <View>
            <Text style={styles.scoreLabel}>Business Health Score</Text>
            {legalBlocked && (
              <Text style={{ fontSize: 8, color: "#B91C1C", marginTop: 2 }}>
                Legal red flag on file — Accept is blocked regardless of score
              </Text>
            )}
          </View>
          <Text style={styles.scoreValue}>
            {healthScore !== null ? `${healthScore} — ${healthScoreBand(healthScore)}` : "Incomplete"}
          </Text>
        </View>

        {engagement.diligence_rating && (
          <Text style={{ marginBottom: 10 }}>
            Diligence rating: {DILIGENCE_RATING_LABELS[engagement.diligence_rating]}
          </Text>
        )}

        <Text style={styles.sectionTitle}>Domain Scores</Text>
        <View>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.colDomain, styles.th]}>Domain</Text>
            <Text style={[styles.colScore, styles.th]}>Score (1-5)</Text>
            <Text style={[styles.colFlag, styles.th]}>Red Flag</Text>
            <Text style={[styles.colAssessor, styles.th]}>Assessed By</Text>
            <Text style={[styles.colFindings, styles.th]}>Findings</Text>
          </View>
          {DILIGENCE_DOMAINS.map((domain) => {
            const row = byDomain.get(domain);
            return (
              <View style={styles.tableRow} key={domain}>
                <Text style={styles.colDomain}>{DOMAIN_LABELS[domain]}</Text>
                <Text style={styles.colScore}>{row?.score ?? "—"}</Text>
                <Text style={row?.red_flag ? [styles.colFlag, styles.redFlag] : styles.colFlag}>
                  {row?.red_flag ? "Yes" : "No"}
                </Text>
                <Text style={styles.colAssessor}>
                  {row?.assessed_by ? (assessorNames.get(row.assessed_by) ?? "—") : "—"}
                </Text>
                <Text style={styles.colFindings}>{row?.findings ?? "—"}</Text>
              </View>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>V-CORE Dimension Breakdown</Text>
        <View style={styles.dimGrid}>
          {Object.entries(DIMENSION_LABELS).map(([key, label]) => {
            const value = dimensionScores[key as keyof typeof dimensionScores];
            return (
              <View style={styles.dimItem} key={key}>
                <Text>{label}</Text>
                <Text style={styles.dimValue}>{value !== null ? Math.round(value * 10) / 10 : "—"}</Text>
              </View>
            );
          })}
        </View>

        <Text style={styles.footer} fixed>
          Veltron Partners — Confidential. Generated automatically from V-CORE diligence data on{" "}
          {new Date().toLocaleString()}.
        </Text>
      </Page>
    </Document>
  );
}
