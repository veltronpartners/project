import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendMeetingReminder } from "@/app/(portal)/meetings/notifications";
import { listChangedEvents } from "@/lib/google-calendar";
import type { Meeting } from "@/types";

export const maxDuration = 60;

const REMINDER_INTERVALS_MINUTES = [1440, 180, 90, 5];
const TICK_WINDOW_MS = 5 * 60_000;

async function sendDueReminders() {
  const admin = createAdminClient();
  const now = Date.now();
  let sent = 0;

  for (const intervalMinutes of REMINDER_INTERVALS_MINUTES) {
    const windowStart = new Date(now + intervalMinutes * 60_000).toISOString();
    const windowEnd = new Date(now + intervalMinutes * 60_000 + TICK_WINDOW_MS).toISOString();

    const { data: dueMeetings } = await admin
      .from("meetings")
      .select("*")
      .eq("status", "scheduled")
      .gte("date", windowStart)
      .lt("date", windowEnd);

    for (const meeting of (dueMeetings ?? []) as Meeting[]) {
      const { error: dedupError } = await admin
        .from("meeting_reminder_log")
        .insert({ meeting_id: meeting.id, interval_minutes: intervalMinutes });
      if (dedupError) continue; // unique violation -- already sent for this interval

      await sendMeetingReminder(meeting, intervalMinutes);
      sent += 1;
    }
  }

  return sent;
}

function eventStartIso(event: { start?: { dateTime?: string; date?: string } }) {
  return event.start?.dateTime ?? (event.start?.date ? new Date(event.start.date).toISOString() : null);
}

function eventDurationMinutes(event: {
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}) {
  const start = event.start?.dateTime ?? event.start?.date;
  const end = event.end?.dateTime ?? event.end?.date;
  if (!start || !end) return null;
  const diffMs = new Date(end).getTime() - new Date(start).getTime();
  return diffMs > 0 ? Math.round(diffMs / 60_000) : null;
}

async function syncFromGoogle() {
  const admin = createAdminClient();
  const changed = await listChangedEvents();
  let synced = 0;

  for (const event of changed) {
    const { data: meeting } = await admin
      .from("meetings")
      .select("*")
      .eq("google_calendar_event_id", event.id)
      .maybeSingle();
    if (!meeting) continue; // no matching portal meeting -- don't auto-import

    const googleUpdatedAt = event.updated ? new Date(event.updated).getTime() : 0;
    const portalUpdatedAt = new Date((meeting as Meeting).updated_at ?? 0).getTime();
    if (googleUpdatedAt <= portalUpdatedAt) continue; // portal is newer or equal -- last-writer-wins

    if (event.status === "cancelled") {
      await admin.from("meetings").update({ status: "cancelled" }).eq("id", meeting.id);
      synced += 1;
      continue;
    }

    const startIso = eventStartIso(event);
    const update: Record<string, unknown> = {};
    if (event.summary) update.title = event.summary;
    if (event.location) update.location = event.location;
    if (event.description) update.agenda = event.description;
    if (startIso) update.date = startIso;
    const duration = eventDurationMinutes(event);
    if (duration) update.duration_minutes = duration;

    if (Object.keys(update).length > 0) {
      await admin.from("meetings").update(update).eq("id", meeting.id);
      synced += 1;
    }
  }

  return synced;
}

async function handleTick() {
  const sent = await sendDueReminders();
  const synced = await syncFromGoogle();
  return NextResponse.json({ ok: true, remindersSent: sent, googleEventsSynced: synced });
}

function isAuthorized(request: Request) {
  const authHeader = request.headers.get("authorization");
  return authHeader === `Bearer ${process.env.MEETING_CRON_SECRET}`;
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return await handleTick();
  } catch (error) {
    console.error("Meeting reminder tick failed", error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Tick failed" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return POST(request);
}
