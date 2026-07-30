import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { DirectorDashboard } from "@/components/dashboard/roles/DirectorDashboard";
import { EngagementLeadDashboard } from "@/components/dashboard/roles/EngagementLeadDashboard";
import { PartnershipsLeadDashboard } from "@/components/dashboard/roles/PartnershipsLeadDashboard";
import { FinanceDashboard } from "@/components/dashboard/roles/FinanceDashboard";
import { GovernanceRiskDashboard } from "@/components/dashboard/roles/GovernanceRiskDashboard";
import { CPODashboard } from "@/components/dashboard/roles/CPODashboard";
import { SecretaryDashboard } from "@/components/dashboard/roles/SecretaryDashboard";
import { StaffDashboard } from "@/components/dashboard/roles/StaffDashboard";

export default async function DashboardPage() {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  return (
    <div className="space-y-6">
      {user.role === "director" && <DirectorDashboard userId={user.id} supabase={supabase} />}
      {user.role === "veltron_lead" && <EngagementLeadDashboard userId={user.id} supabase={supabase} />}
      {user.role === "partnerships_officer" && <PartnershipsLeadDashboard supabase={supabase} />}
      {user.role === "finance_officer" && <FinanceDashboard userId={user.id} supabase={supabase} />}
      {user.role === "compliance_officer" && <GovernanceRiskDashboard userId={user.id} supabase={supabase} />}
      {user.role === "cpo" && <CPODashboard userId={user.id} supabase={supabase} />}
      {user.role === "secretary" && <SecretaryDashboard userId={user.id} supabase={supabase} />}
      {user.role === "staff" && <StaffDashboard userId={user.id} supabase={supabase} />}
    </div>
  );
}
