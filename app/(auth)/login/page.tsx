import { AuthShell } from "@/components/shared/AuthShell";
import { LoginForm } from "@/components/shared/LoginForm";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  return (
    <AuthShell
      title="Sign in"
      description="Internal portal — Veltron Partners staff only."
      footer={
        <>
          <span>Forgot your password? Contact a Director to reset it.</span>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <a href="/downloads/veltron-staff-app.apk" download>
              Download the Veltron Staff app (Android)
            </a>
          </Button>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
