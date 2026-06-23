import { redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { canEdit } from "@/lib/permissions";
import { JobOpeningForm } from "./job-opening-form";

export default async function NewJobOpeningPage() {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "recruitment")) redirect("/recruitment");

  const supabase = await createClient();
  const { data: managers } = await supabase
    .from("users")
    .select("id, full_name")
    .in("role", ["director", "veltron_lead", "hr_officer"])
    .order("full_name");

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-heading text-2xl font-semibold">New Role</h1>
      <JobOpeningForm managers={managers ?? []} />
    </div>
  );
}
