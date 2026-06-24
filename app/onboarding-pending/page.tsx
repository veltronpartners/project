import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";

export default async function OnboardingPendingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: staffRow } = await supabase.from("users").select("full_name").eq("id", user.id).maybeSingle();
  if (!staffRow) redirect("/partner/dashboard");

  const { data: profile } = await supabase
    .from("staff_profiles")
    .select("onboarding_complete")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile || profile.onboarding_complete) redirect("/dashboard");

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">Almost there, {staffRow.full_name}</h1>
        <p className="text-sm text-text-muted">
          Your account isn't active yet — check your email for your onboarding link to set up your account and
          choose your password. If you can't find it, ask HR or your Director to resend it.
        </p>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
      </div>
    </div>
  );
}
