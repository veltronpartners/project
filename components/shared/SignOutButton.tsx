"use client";

import { useState } from "react";
import { signOut } from "@/lib/auth/actions";

/** Hard browser navigation after sign-out, not a Next.js redirect --
 * guarantees no leftover JS state (Supabase realtime connections, component
 * state, etc.) from the previous session survives into the next login on
 * the same device/browser. */
export function SignOutButton({ redirectTo }: { redirectTo: string }) {
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    await signOut();
    window.location.href = redirectTo;
  }

  return (
    <button type="button" className="w-full text-left" onClick={handleClick} disabled={pending}>
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
