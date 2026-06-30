import { NextResponse } from "next/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { isDirector } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { saveGoogleConnection } from "@/lib/google-calendar";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";

export async function GET(request: Request) {
  const user = await getCurrentStaffUser();
  const settingsUrl = new URL("/settings/integrations", request.url);
  if (!isDirector(user.role)) {
    settingsUrl.searchParams.set("google_error", "Only a Director can connect Google Calendar.");
    return NextResponse.redirect(settingsUrl);
  }

  const code = new URL(request.url).searchParams.get("code");
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!code || !clientId || !clientSecret || !redirectUri) {
    settingsUrl.searchParams.set("google_error", "Google Calendar connection failed.");
    return NextResponse.redirect(settingsUrl);
  }

  try {
    const tokenResponse = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenResponse.ok) throw new Error("Token exchange failed");
    const tokenJson = (await tokenResponse.json()) as { access_token: string; refresh_token?: string };
    if (!tokenJson.refresh_token) {
      throw new Error("Google did not return a refresh token. Disconnect any prior grant and try again.");
    }

    const userInfoResponse = await fetch(USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const userInfo = userInfoResponse.ok ? ((await userInfoResponse.json()) as { email?: string }) : {};

    await saveGoogleConnection({
      refreshToken: tokenJson.refresh_token,
      accountEmail: userInfo.email ?? "unknown",
      actorId: user.id,
    });

    await logAudit({
      actorId: user.id,
      action: "updated",
      resourceType: "integration_settings",
      resourceName: "google_calendar",
      newValue: { connected: true, accountEmail: userInfo.email },
    });

    settingsUrl.searchParams.set("google_connected", "1");
    return NextResponse.redirect(settingsUrl);
  } catch (error) {
    console.error("Google Calendar OAuth callback failed", error);
    settingsUrl.searchParams.set(
      "google_error",
      error instanceof Error ? error.message : "Google Calendar connection failed.",
    );
    return NextResponse.redirect(settingsUrl);
  }
}
