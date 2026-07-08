import { redirect } from "next/navigation";

// proxy.ts redirects every unauthenticated or incompletely-onboarded request
// away from "/" before it reaches this component — anything that actually
// renders here is a fully authenticated, 2FA-verified staff member.
export default function Home() {
  redirect("/dashboard");
}
