import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt, decrypt } from "@/lib/encryption";
import type { Meeting } from "@/types";

export const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const EVENTS_BASE = "https://www.googleapis.com/calendar/v3/calendars";

type GoogleConfig = {
  access_token?: string;
  access_token_expires_at?: string;
  connected_calendar_id?: string;
  sync_token?: string;
  connected_by_email?: string;
};

type StoredConnection = {
  refreshToken: string;
  config: GoogleConfig;
};

/** Every function here no-ops (returns null/false, never throws) when
 *  nothing is connected yet -- callers in meetings/actions.ts always wrap
 *  these in try/catch anyway, but a clean no-op keeps that catch path rare. */
async function getStoredConnection(): Promise<StoredConnection | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("integration_settings")
    .select("encrypted_secret, config, is_connected")
    .eq("integration", "google_calendar")
    .maybeSingle();
  if (!data?.is_connected || !data.encrypted_secret) return null;
  return { refreshToken: decrypt(data.encrypted_secret), config: (data.config as GoogleConfig) ?? {} };
}

async function saveConfig(config: GoogleConfig) {
  const admin = createAdminClient();
  await admin
    .from("integration_settings")
    .update({ config, updated_at: new Date().toISOString() })
    .eq("integration", "google_calendar");
}

async function refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; expiresAt: string } | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!response.ok) return null;
  const json = (await response.json()) as { access_token: string; expires_in: number };
  return {
    accessToken: json.access_token,
    expiresAt: new Date(Date.now() + json.expires_in * 1000).toISOString(),
  };
}

async function getValidAccessToken(): Promise<{ accessToken: string; calendarId: string; connection: StoredConnection } | null> {
  const connection = await getStoredConnection();
  if (!connection) return null;

  const calendarId = connection.config.connected_calendar_id ?? "primary";
  const expiresAt = connection.config.access_token_expires_at;
  const stillValid = connection.config.access_token && expiresAt && new Date(expiresAt).getTime() - Date.now() > 60_000;
  if (stillValid) {
    return { accessToken: connection.config.access_token!, calendarId, connection };
  }

  const refreshed = await refreshAccessToken(connection.refreshToken);
  if (!refreshed) return null;

  const config: GoogleConfig = {
    ...connection.config,
    access_token: refreshed.accessToken,
    access_token_expires_at: refreshed.expiresAt,
  };
  await saveConfig(config);
  return { accessToken: refreshed.accessToken, calendarId, connection: { ...connection, config } };
}

function buildEventPayload(meeting: Meeting) {
  const start = new Date(meeting.date);
  const end = new Date(start.getTime() + (meeting.duration_minutes ?? 60) * 60_000);
  return {
    summary: meeting.title,
    description: meeting.agenda ?? undefined,
    location: meeting.location ?? undefined,
    start: { dateTime: start.toISOString() },
    end: { dateTime: end.toISOString() },
  };
}

/** Returns the new Google event id, or null if not connected / the push failed. */
export async function createGoogleEvent(meeting: Meeting): Promise<string | null> {
  const valid = await getValidAccessToken();
  if (!valid) return null;

  const response = await fetch(`${EVENTS_BASE}/${encodeURIComponent(valid.calendarId)}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${valid.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(buildEventPayload(meeting)),
  });
  if (!response.ok) return null;
  const json = (await response.json()) as { id: string };
  return json.id;
}

export async function updateGoogleEvent(eventId: string, meeting: Meeting): Promise<boolean> {
  const valid = await getValidAccessToken();
  if (!valid) return false;

  const response = await fetch(`${EVENTS_BASE}/${encodeURIComponent(valid.calendarId)}/events/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${valid.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(buildEventPayload(meeting)),
  });
  return response.ok;
}

export async function deleteGoogleEvent(eventId: string): Promise<boolean> {
  const valid = await getValidAccessToken();
  if (!valid) return false;

  const response = await fetch(`${EVENTS_BASE}/${encodeURIComponent(valid.calendarId)}/events/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${valid.accessToken}` },
  });
  // Google returns 410 if the event was already gone -- treat as success.
  return response.ok || response.status === 410 || response.status === 404;
}

export type ChangedGoogleEvent = {
  id: string;
  status: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  updated?: string;
};

/** Pull-sync: lists events changed since the stored sync_token. On the
 *  very first call (no sync_token yet) does a bounded initial listing and
 *  stores the returned nextSyncToken for future incremental calls. A 410
 *  response means the token expired server-side -- clears it so the next
 *  tick re-bootstraps from scratch. */
export async function listChangedEvents(): Promise<ChangedGoogleEvent[]> {
  const valid = await getValidAccessToken();
  if (!valid) return [];

  const params = new URLSearchParams({ singleEvents: "true", showDeleted: "true", maxResults: "250" });
  if (valid.connection.config.sync_token) {
    params.set("syncToken", valid.connection.config.sync_token);
  } else {
    params.set("timeMin", new Date().toISOString());
  }

  const response = await fetch(`${EVENTS_BASE}/${encodeURIComponent(valid.calendarId)}/events?${params.toString()}`, {
    headers: { Authorization: `Bearer ${valid.accessToken}` },
  });

  if (response.status === 410) {
    await saveConfig({ ...valid.connection.config, sync_token: undefined });
    return [];
  }
  if (!response.ok) return [];

  const json = (await response.json()) as { items: ChangedGoogleEvent[]; nextSyncToken?: string };
  if (json.nextSyncToken) {
    await saveConfig({ ...valid.connection.config, sync_token: json.nextSyncToken });
  }
  return json.items ?? [];
}

/** Stores the refresh token (encrypted) + connected account email from the
 *  OAuth callback. Called once per /authorize -> /callback round trip. */
export async function saveGoogleConnection(params: { refreshToken: string; accountEmail: string; actorId: string }) {
  const admin = createAdminClient();
  await admin.from("integration_settings").upsert(
    {
      integration: "google_calendar",
      encrypted_secret: encrypt(params.refreshToken),
      config: { connected_calendar_id: "primary", connected_by_email: params.accountEmail } satisfies GoogleConfig,
      is_connected: true,
      updated_by: params.actorId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "integration" },
  );
}

export async function disconnectGoogleCalendar() {
  const admin = createAdminClient();
  await admin
    .from("integration_settings")
    .update({ is_connected: false, encrypted_secret: null, config: null })
    .eq("integration", "google_calendar");
}

export async function getGoogleConnectionStatus(): Promise<{ connected: boolean; email: string | null }> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("integration_settings")
    .select("is_connected, config")
    .eq("integration", "google_calendar")
    .maybeSingle();
  return {
    connected: !!data?.is_connected,
    email: (data?.config as GoogleConfig | null)?.connected_by_email ?? null,
  };
}
