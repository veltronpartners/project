import { notFound } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isOwnRecord } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NotesForm } from "./notes-form";
import { EditMeetingButton } from "./edit-button";
import { cancelMeeting } from "../actions";
import type { Meeting } from "@/types";

const DELETE_ROLES = ["director", "secretary"];

export default async function MeetingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: meetingRow } = await supabase.from("meetings").select("*").eq("id", id).maybeSingle();
  if (!meetingRow) notFound();
  const meeting = meetingRow as Meeting;

  const attendeeIds = meeting.attendees ?? [];
  const [
    { data: attendees },
    { data: contactAttendeeRows },
    { data: users },
    { data: contacts },
    { data: portfolios },
  ] = await Promise.all([
    attendeeIds.length
      ? supabase.from("users").select("id, full_name").in("id", attendeeIds)
      : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
    supabase.from("meeting_contact_attendees").select("contact_id, contacts(full_name)").eq("meeting_id", id),
    supabase
      .from("users")
      .select("id, full_name, email")
      .eq("is_active", true)
      .neq("email", "system@veltronpartners.com")
      .order("full_name"),
    supabase
      .from("contacts")
      .select("id, full_name, organisation, contact_type")
      .eq("status", "active")
      .order("full_name"),
    supabase.from("portfolio_companies").select("id, name").order("name"),
  ]);

  const editable = isOwnRecord(user.role, "calendar", meeting.organiser_id, user.id);
  const canDelete = DELETE_ROLES.includes(user.role) || meeting.organiser_id === user.id;
  const contactAttendeeNames = (contactAttendeeRows ?? [])
    .map((row) => (row.contacts as unknown as { full_name: string } | null)?.full_name)
    .filter(Boolean);
  const contactAttendeeIds = (contactAttendeeRows ?? []).map((row) => row.contact_id);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold">{meeting.title}</h1>
          <p className="text-sm text-text-muted">
            {new Date(meeting.date).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="capitalize">
            {meeting.status}
          </Badge>
          {editable && (
            <EditMeetingButton
              meeting={{ ...meeting, contact_attendees: contactAttendeeIds }}
              users={users ?? []}
              contacts={contacts ?? []}
              portfolios={portfolios ?? []}
              canDelete={canDelete}
            />
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-4 rounded-md border border-border p-4 text-sm">
        <div>
          <dt className="text-text-muted">Type</dt>
          <dd>{meeting.meeting_type ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-text-muted">Location</dt>
          <dd>{meeting.location ?? "—"}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-text-muted">Attendees</dt>
          <dd>{[...(attendees ?? []).map((a) => a.full_name), ...contactAttendeeNames].join(", ") || "—"}</dd>
        </div>
      </dl>

      {meeting.agenda && (
        <section className="space-y-1">
          <h3 className="font-heading text-sm font-semibold">Agenda</h3>
          <p className="text-sm text-foreground">{meeting.agenda}</p>
        </section>
      )}

      {editable && meeting.status !== "cancelled" && <NotesForm meeting={meeting} />}

      {editable && meeting.status === "scheduled" && (
        <form action={cancelMeeting.bind(null, id)}>
          <Button type="submit" variant="outline">
            Cancel meeting
          </Button>
        </form>
      )}
    </div>
  );
}
