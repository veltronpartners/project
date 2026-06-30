import { NextResponse } from "next/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { isDirector } from "@/lib/permissions";
import { GOOGLE_CALENDAR_SCOPE } from "@/lib/google-calendar";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

export async function GET() {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) {
    return NextResponse.json({ error: "Only a Director can connect Google Calendar." }, { status: 403 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!clientId || !redirectUri) {
    return NextResponse.json({ error: "Google Calendar is not configured." }, { status: 500 });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_CALENDAR_SCOPE,
    access_type: "offline",
    prompt: "consent",
  });

  return NextResponse.redirect(`${AUTH_URL}?${params.toString()}`);
}
