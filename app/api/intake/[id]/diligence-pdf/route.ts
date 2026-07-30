import { createElement, type ReactElement } from "react";
import { NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { hasAccess } from "@/lib/permissions";
import { DiligenceReportDocument } from "@/lib/pdf/diligence-report";
import type { Engagement, EngagementDiligenceDomain } from "@/types";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentStaffUser();
  if (!hasAccess(user.role, "intake")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: engagementRow } = await supabase.from("engagements").select("*").eq("id", id).maybeSingle();
  if (!engagementRow) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const engagement = engagementRow as Engagement;

  const { data: domainsRaw } = await supabase
    .from("engagement_diligence_domains")
    .select("*")
    .eq("engagement_id", id);
  const domains = (domainsRaw ?? []) as EngagementDiligenceDomain[];

  const assessorIds = [...new Set(domains.map((d) => d.assessed_by).filter(Boolean))] as string[];
  const { data: assessors } = assessorIds.length
    ? await supabase.from("users").select("id, full_name").in("id", assessorIds)
    : { data: [] as { id: string; full_name: string }[] };
  const assessorNames = new Map((assessors ?? []).map((a) => [a.id, a.full_name]));

  const buffer = await renderToBuffer(
    createElement(DiligenceReportDocument, { engagement, domains, assessorNames }) as ReactElement<DocumentProps>,
  );

  const filename = `${engagement.ref_number}-diligence-summary.pdf`.replace(/[^\w.-]/g, "_");
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
